import { handleApi } from '../server/app';
import { upstashRegistry } from '../server/registry';

declare const process: { env: Record<string, string | undefined> };

export const config = { runtime: 'edge' };

/**
 * Vercel Edge Function 入口：/api/* 全部落到这里。
 *
 * 班级注册表存在 Upstash Redis（免费额度足够一个班级用），
 * 班级业务数据仍然写在班长配置的 Gitee 仓库里。
 */
export default async function handler(request: Request): Promise<Response> {
  const env = process.env ?? {};
  // 健康检查不依赖注册表：缺少变量时也要能确认函数已部署
  if (new URL(request.url).pathname.replace(/\/$/, '') === '/api/health') {
    return new Response(JSON.stringify({ ok: true, time: new Date().toISOString() }), {
      status: 200,
      headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' },
    });
  }
  const url = env.UPSTASH_REDIS_REST_URL;
  const token = env.UPSTASH_REDIS_REST_TOKEN;
  if (!url || !token) {
    return new Response(
      JSON.stringify({
        code: 'NOT_CONFIGURED',
        message: '服务端缺少注册表配置：请设置 UPSTASH_REDIS_REST_URL 与 UPSTASH_REDIS_REST_TOKEN',
      }),
      { status: 503, headers: { 'Content-Type': 'application/json; charset=utf-8' } },
    );
  }
  return handleApi(request, { registry: upstashRegistry(url, token), env });
}
