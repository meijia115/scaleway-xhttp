/**
 * Cloudflare Worker 伪装网站脚本
 *
 * 使用方式（二选一）：
 * 1. 零配置模式：直接部署即可，访问根路径会返回一个简洁的静态个人技术笔记页。
 * 2. 反代 CF Pages 模式：在 Worker 的 Settings > Variables 中添加环境变量
 *    DECOY_HOST = 你的站点.pages.dev（不带 https://），即可把全站伪装成你的 Pages 网站。
 */

const DEFAULT_HTML = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Cloud Notes &amp; Infrastructure Log</title>
  <style>
    body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; max-width: 720px; margin: 48px auto; padding: 0 20px; color: #1f2937; line-height: 1.7; background: #fafafa; }
    header { border-bottom: 1px solid #e5e7eb; padding-bottom: 16px; margin-bottom: 28px; }
    h1 { font-size: 1.75rem; margin: 0 0 6px; }
    .meta { color: #6b7280; font-size: 0.9rem; }
    article { background: #fff; border: 1px solid #e5e7eb; border-radius: 8px; padding: 20px 24px; margin-bottom: 18px; }
    article h2 { font-size: 1.15rem; margin: 0 0 8px; }
    footer { margin-top: 40px; font-size: 0.85rem; color: #9ca3af; text-align: center; }
  </style>
</head>
<body>
  <header>
    <h1>Cloud Notes</h1>
    <div class="meta">Personal engineering notes on containers, networking, and edge caching.</div>
  </header>
  <main>
    <article>
      <h2>Tuning Go Services for Low-Memory Containers</h2>
      <p>Setting <code>GOMEMLIMIT</code> slightly below the cgroup ceiling prevents abrupt OOM kills while keeping garbage collection pauses predictable on constrained instances.</p>
    </article>
    <article>
      <h2>Edge Caching &amp; Origin Offloading</h2>
      <p>Serving static assets directly from edge PoPs reduces origin latency and keeps compute consumption well inside monthly free-tier quotas.</p>
    </article>
  </main>
  <footer>&copy; 2026 Cloud Notes. All rights reserved.</footer>
</body>
</html>`;

export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    // 模式 2：如果配置了 DECOY_HOST，则反代到你的 Cloudflare Pages 静态站
    if (env && env.DECOY_HOST) {
      const targetUrl = new URL(request.url);
      targetUrl.hostname = env.DECOY_HOST.replace(/^https?:\/\//, "").replace(/\/.*$/, "");
      return fetch(new Request(targetUrl, request));
    }

    // 模式 1：直接返回内置静态伪装页
    if (url.pathname === "/" || url.pathname === "/index.html") {
      return new Response(DEFAULT_HTML, {
        status: 200,
        headers: {
          "content-type": "text/html; charset=UTF-8",
          "cache-control": "public, max-age=3600",
        },
      });
    }

    if (url.pathname === "/robots.txt") {
      return new Response("User-agent: *\nAllow: /\n", {
        status: 200,
        headers: { "content-type": "text/plain; charset=UTF-8" },
      });
    }

    return new Response("404 Not Found", {
      status: 404,
      headers: { "content-type": "text/plain; charset=UTF-8" },
    });
  },
};
