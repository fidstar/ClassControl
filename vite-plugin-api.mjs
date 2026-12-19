import fs from 'node:fs';
import path from 'node:path';

/**
 * 本地开发用的 API 适配器：把 /api/* 交给 server/app.ts（Vite 负责转译 TS），
 * 注册表落到工作区内的 .data/registry.json，避免依赖 Upstash 才能跑起来。
 */
export function localApiPlugin() {
  const dataDir = path.resolve(process.cwd(), '.data');
  const file = path.join(dataDir, 'registry.json');

  const read = () => {
    try {
      return JSON.parse(fs.readFileSync(file, 'utf8'));
    } catch {
      return {};
    }
  };
  const write = (db) => {
    fs.mkdirSync(dataDir, { recursive: true });
    fs.writeFileSync(file, JSON.stringify(db, null, 2), 'utf8');
  };

  const registry = {
    async get(key) {
      const db = read();
      return Object.prototype.hasOwnProperty.call(db, key) ? db[key] : null;
    },
    async set(key, value) {
      const db = read();
      db[key] = value;
      write(db);
    },
    async del(key) {
      const db = read();
      delete db[key];
      write(db);
    },
  };

  const localStore = {
    async read(name) {
      try {
        return fs.readFileSync(path.join(dataDir, name), 'utf8');
      } catch {
        return null;
      }
    },
    async write(name, content) {
      fs.mkdirSync(dataDir, { recursive: true });
      fs.writeFileSync(path.join(dataDir, name), content, 'utf8');
    },
  };

  return {
    name: 'classcontrol-local-api',
    configureServer(server) {
      server.middlewares.use(async (req, res, next) => {
        if (!req.url || !req.url.startsWith('/api')) {
          next();
          return;
        }
        try {
          const { handleApi } = await server.ssrLoadModule('/server/app.ts');
          const chunks = [];
          if (req.method !== 'GET' && req.method !== 'HEAD') {
            for await (const chunk of req) chunks.push(chunk);
          }
          const headers = new Headers();
          Object.entries(req.headers).forEach(([key, value]) => {
            if (typeof value === 'string') headers.set(key, value);
            else if (Array.isArray(value)) headers.set(key, value.join(','));
          });
          const request = new Request(new URL(req.url, 'http://127.0.0.1'), {
            method: req.method,
            headers,
            ...(chunks.length ? { body: Buffer.concat(chunks) } : {}),
          });
          const response = await handleApi(request, { registry, localStore, env: process.env });
          res.statusCode = response.status;
          response.headers.forEach((value, key) => res.setHeader(key, value));
          res.end(Buffer.from(await response.arrayBuffer()));
        } catch (error) {
          res.statusCode = 500;
          res.setHeader('Content-Type', 'application/json; charset=utf-8');
          res.end(
            JSON.stringify({
              code: 'DEV_API_ERROR',
              message: error && error.message ? error.message : String(error),
            }),
          );
        }
      });
    },
  };
}
