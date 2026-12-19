import { createReadStream, existsSync, statSync } from 'node:fs';
import { createServer } from 'node:http';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { extname, join, normalize, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { handleApi } from './app';
import { upstashRegistry } from './registry';

/**
 * Node.js 20 生产入口：一个进程同时托管前端静态文件与 /api 接口。
 *
 * 面向不支持 Vercel Edge Function 的托管方式（例如 Trae 托管站点）。
 * 前端构建产物与本文件同级（默认 dist/），因此静态根目录就是本文件所在目录。
 */

const ROOT = fileURLToPath(new URL('.', import.meta.url));
const PORT = Number(process.env.PORT ?? 8000);
const MAX_BODY_BYTES = 4 * 1024 * 1024;

const MIME: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.gif': 'image/gif',
  '.ico': 'image/x-icon',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.ttf': 'font/ttf',
  '.txt': 'text/plain; charset=utf-8',
  '.map': 'application/json; charset=utf-8',
};

function json(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' },
  });
}

function apiDeps(): Parameters<typeof handleApi>[1] | Response {
  const url = process.env.UPSTASH_REDIS_REST_URL;
  const token = process.env.UPSTASH_REDIS_REST_TOKEN;
  if (!url || !token) {
    return json(503, {
      code: 'NOT_CONFIGURED',
      message: '服务端缺少注册表配置：请设置 UPSTASH_REDIS_REST_URL 与 UPSTASH_REDIS_REST_TOKEN',
    });
  }
  return { registry: upstashRegistry(url, token), env: process.env };
}

async function readBody(request: IncomingMessage): Promise<ArrayBuffer | null> {
  const chunks: Buffer[] = [];
  let size = 0;
  for await (const chunk of request) {
    const buffer = chunk as Buffer;
    size += buffer.length;
    if (size > MAX_BODY_BYTES) return null;
    chunks.push(buffer);
  }
  const merged = Buffer.concat(chunks);
  const view = new Uint8Array(merged.length);
  view.set(merged);
  return view.buffer;
}

async function toWebRequest(request: IncomingMessage): Promise<Request | Response> {
  const host = request.headers.host ?? `127.0.0.1:${PORT}`;
  const url = new URL(request.url ?? '/', `http://${host}`);
  const headers = new Headers();
  Object.entries(request.headers).forEach(([key, value]) => {
    if (typeof value === 'string') headers.set(key, value);
    else if (Array.isArray(value)) headers.set(key, value.join(','));
  });
  const method = (request.method ?? 'GET').toUpperCase();
  if (method === 'GET' || method === 'HEAD') {
    return new Request(url, { method, headers });
  }
  const body = await readBody(request);
  if (!body) return json(413, { code: 'TOO_LARGE', message: '请求体超过 4MB，请清理后重试' });
  return new Request(url, { method, headers, body });
}

function send(response: ServerResponse, result: Response): void {
  response.statusCode = result.status;
  result.headers.forEach((value, key) => {
    if (key.toLowerCase() !== 'content-length') response.setHeader(key, value);
  });
  void result.arrayBuffer().then((buffer) => {
    response.end(Buffer.from(buffer));
  });
}

/** 解析静态文件路径，越界一律返回 null */
function resolveFile(pathname: string): string | null {
  let decoded: string;
  try {
    decoded = decodeURIComponent(pathname);
  } catch {
    return null;
  }
  if (decoded.includes('\0')) return null;
  const target = resolve(ROOT, normalize(decoded).replace(/^([/\\])+/, ''));
  if (target !== ROOT && !target.startsWith(ROOT.endsWith(sep) ? ROOT : ROOT + sep)) return null;
  return target;
}

function serveStatic(response: ServerResponse, pathname: string, method: string): boolean {
  const indexPath = join(ROOT, 'index.html');
  let file = resolveFile(pathname);
  if (file && existsSync(file) && statSync(file).isFile()) {
    // 命中真实文件
  } else if (!extname(pathname)) {
    // 未命中且无扩展名：交给 SPA（HashRouter 下只有根路径会走到这里）
    file = indexPath;
  } else {
    return false;
  }
  if (!existsSync(file)) return false;

  const ext = extname(file).toLowerCase();
  const immutable = pathname.startsWith('/assets/');
  response.setHeader('Content-Type', MIME[ext] ?? 'application/octet-stream');
  response.setHeader('Cache-Control', immutable ? 'public, max-age=31536000, immutable' : 'no-store');
  if (method === 'HEAD') {
    response.statusCode = 200;
    response.end();
    return true;
  }
  response.statusCode = 200;
  createReadStream(file).pipe(response);
  return true;
}

const server = createServer((request, response) => {
  void (async () => {
    const pathname = new URL(request.url ?? '/', `http://${request.headers.host ?? 'localhost'}`).pathname;
    const method = (request.method ?? 'GET').toUpperCase();

    if (pathname === '/api' || pathname.startsWith('/api/')) {
      // 健康检查不需要注册表，便于托管平台在缺少变量时也能判断进程存活
      if (pathname === '/api/health') {
        send(response, json(200, { ok: true, time: new Date().toISOString() }));
        return;
      }
      const deps = apiDeps();
      if (deps instanceof Response) {
        send(response, deps);
        return;
      }
      const webRequest = await toWebRequest(request);
      if (webRequest instanceof Response) {
        send(response, webRequest);
        return;
      }
      send(response, await handleApi(webRequest, deps));
      return;
    }

    if (method === 'GET' || method === 'HEAD') {
      if (serveStatic(response, pathname, method)) return;
    }

    response.statusCode = 404;
    response.setHeader('Content-Type', 'text/plain; charset=utf-8');
    response.end('Not Found');
  })().catch((error: unknown) => {
    console.error('[server] 请求处理失败', error);
    if (!response.headersSent) {
      response.statusCode = 500;
      response.setHeader('Content-Type', 'application/json; charset=utf-8');
      response.end(JSON.stringify({ code: 'SERVER_ERROR', message: '服务端异常' }));
      return;
    }
    response.end();
  });
});

server.listen(PORT, '0.0.0.0', () => {
  console.log(`[server] 已启动，监听 0.0.0.0:${PORT}`);
});

['SIGTERM', 'SIGINT'].forEach((signal) => {
  process.on(signal, () => {
    server.close(() => process.exit(0));
  });
});
