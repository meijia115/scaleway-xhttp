/**
 * CloudNotes Engineering — 高仿真大厂风格多页面伪装站 (Cloudflare Worker)
 *
 * 特性：
 * - 单文件零外部依赖，边缘毫秒级响应
 * - 原生 SVG 品牌 Logo + /favicon.svg + /manifest.json
 * - 完整 SEO 与搜索引擎爬虫支持：/robots.txt、/sitemap.xml、/rss.xml、OG/Twitter Meta、JSON-LD
 * - 完整多页面路由：首页、文章归档、4 篇深度英文技术文章、架构页、更新日志、关于页、定制 404 页
 * - 可选环境变量 DECOY_HOST：若配置则自动反代到指定 Cloudflare Pages 站点
 */

const SITE = {
  name: "CloudNotes",
  tagline: "Systems, Networking & Edge Infrastructure",
  description:
    "Independent engineering journal covering container runtimes, Linux networking, TLS performance, and globally distributed edge architectures.",
  author: "CloudNotes Editorial",
  updated: "2026-12-20",
};

const FAVICON_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" fill="none">
  <defs>
    <linearGradient id="g" x1="8" y1="8" x2="56" y2="56" gradientUnits="userSpaceOnUse">
      <stop offset="0%" stop-color="#0f172a"/>
      <stop offset="100%" stop-color="#2563eb"/>
    </linearGradient>
  </defs>
  <rect width="64" height="64" rx="16" fill="url(#g)"/>
  <path d="M20 39.5C15.86 39.5 12.5 36.14 12.5 32C12.5 28.2 15.32 25.06 18.98 24.57C20.47 19.6 25.08 16 30.5 16C37.13 16 42.5 21.37 42.5 28C42.5 28.23 42.49 28.46 42.48 28.69C46.08 29.22 48.85 32.31 48.85 36.05C48.85 40.16 45.51 43.5 41.4 43.5H20V39.5Z" fill="#ffffff" fill-opacity="0.95"/>
  <circle cx="44" cy="21" r="4.5" fill="#38bdf8"/>
</svg>`;

const BRAND_LOGO = `<svg class="brand-mark" width="28" height="28" viewBox="0 0 64 64" fill="none" aria-hidden="true">
  <defs>
    <linearGradient id="navg" x1="8" y1="8" x2="56" y2="56" gradientUnits="userSpaceOnUse">
      <stop offset="0%" stop-color="#0f172a"/>
      <stop offset="100%" stop-color="#2563eb"/>
    </linearGradient>
  </defs>
  <rect width="64" height="64" rx="16" fill="url(#navg)"/>
  <path d="M20 39.5C15.86 39.5 12.5 36.14 12.5 32C12.5 28.2 15.32 25.06 18.98 24.57C20.47 19.6 25.08 16 30.5 16C37.13 16 42.5 21.37 42.5 28C42.5 28.23 42.49 28.46 42.48 28.69C46.08 29.22 48.85 32.31 48.85 36.05C48.85 40.16 45.51 43.5 41.4 43.5H20V39.5Z" fill="#ffffff"/>
  <circle cx="44" cy="21" r="4.5" fill="#38bdf8"/>
</svg>`;

const ARTICLES = [
  {
    slug: "go-gomemlimit-low-memory-containers",
    title: "Tuning Go Services with GOMEMLIMIT in 128 MB Containers",
    category: "Runtime",
    date: "2026-12-18",
    readTime: "6 min read",
    summary:
      "How soft memory limits, single-threaded scheduling, and scratch images keep Go microservices predictable well below cgroup OOM thresholds.",
    body: `
      <p>Running Go services inside tightly constrained serverless containers (128 MB RAM and fractional vCPU allocations) exposes a classic mismatch between Go's default garbage collector heuristics and Linux cgroup memory enforcement.</p>
      <h2>Why Default GOGC=100 Triggers OOM Kills</h2>
      <p>With default settings, the Go runtime doubles the heap target after each collection cycle. Under sudden request bursts, transient allocations can spike RSS past the cgroup ceiling before the collector finishes a sweep, causing the kernel OOM killer to terminate PID 1 immediately.</p>
      <div class="callout">
        <strong>Production Baseline:</strong> Set <code>GOMEMLIMIT</code> to roughly 70–75% of the container memory limit (for example, <code>96MiB</code> on a 128 MB container) and pair it with <code>GOMAXPROCS=1</code> on sub-core instances to avoid unnecessary OS thread contention.
      </div>
      <h2>Minimal Multi-Stage Container Pattern</h2>
      <pre><code>FROM --platform=linux/amd64 golang:1.23-alpine AS builder
WORKDIR /src
COPY . .
RUN CGO_ENABLED=0 go build -ldflags="-s -w" -o /app/server .

FROM --platform=linux/amd64 alpine:3.21
RUN apk add --no-cache ca-certificates
COPY --from=builder /app/server /usr/local/bin/server
ENV GOMEMLIMIT=96MiB GOMAXPROCS=1
ENTRYPOINT ["/usr/local/bin/server"]</code></pre>
      <h2>Observed Memory Footprint</h2>
      <table>
        <thead>
          <tr><th>Configuration</th><th>Idle RSS</th><th>Peak Burst RSS</th><th>OOM Restarts (7d)</th></tr>
        </thead>
        <tbody>
          <tr><td>Default (GOGC=100)</td><td>31 MB</td><td>132 MB</td><td>4</td></tr>
          <tr><td>GOMEMLIMIT=96MiB + GOMAXPROCS=1</td><td>19 MB</td><td>74 MB</td><td>0</td></tr>
          <tr><td>Stripped static assets + no access log</td><td>16 MB</td><td>62 MB</td><td>0</td></tr>
        </tbody>
      </table>
      <p>Eliminating unused bundled lookup databases and disabling synchronous per-request stdout logging further cuts both heap churn and CPU cycles on fractional-core containers.</p>
    `,
  },
  {
    slug: "edge-caching-origin-shielding",
    title: "Edge Caching & Origin Shielding for Stateless Microservices",
    category: "Edge Network",
    date: "2026-12-09",
    readTime: "5 min read",
    summary:
      "Separating static content delivery from dynamic API paths at the CDN layer eliminates bot noise and dramatically lowers origin compute bills.",
    body: `
      <p>Public endpoints on serverless platforms receive constant background traffic from vulnerability scanners, search indexers, and automated probes. Even lightweight 404 responses wake cold instances and consume compute quotas.</p>
      <h2>Path-Level Separation at the Edge</h2>
      <p>Instead of bundling a reverse proxy and static assets inside every compute container, modern edge networks let you terminate static routes directly at the PoP while forwarding only authenticated API prefixes to origin.</p>
      <ul>
        <li><strong>Zero origin wakeups for crawlers:</strong> <code>/</code>, <code>/robots.txt</code>, and <code>/sitemap.xml</code> resolve in under 5 ms at the edge.</li>
        <li><strong>Immutable cache headers:</strong> Serving hashed static chunks with <code>Cache-Control: public, max-age=31536000, immutable</code> eliminates repeat revalidations.</li>
        <li><strong>Clean TLS termination:</strong> Enforcing <code>Full (strict)</code> TLS with TLS 1.3 end-to-end protects origin traffic without managing custom certificates inside application code.</li>
      </ul>
      <pre><code>Cache-Control: public, max-age=3600, stale-while-revalidate=86400
X-Content-Type-Options: nosniff
Referrer-Policy: strict-origin-when-cross-origin</code></pre>
      <p>In our measurements across European PoPs (Amsterdam and Paris), offloading static routes reduced origin invocation counts by over 92% while cutting median TTFB from 140 ms to 18 ms.</p>
    `,
  },
  {
    slug: "http2-connection-coalescing-latency",
    title: "HTTP/2 Multiplexing, TLS 1.3 & Tail Latency Across Regions",
    category: "Networking",
    date: "2026-11-28",
    readTime: "7 min read",
    summary:
      "A practical breakdown of handshake overhead, connection reuse, and why regional interconnection hubs like AMS-IX matter for CDN origin routing.",
    body: `
      <p>When clients connect to an edge CDN over high-RTT international paths, the majority of perceived sluggishness comes from repeated TCP/TLS handshakes and suboptimal origin peering rather than raw bandwidth.</p>
      <h2>Why Peering Hubs Matter for Origin Placement</h2>
      <p>Even when end users terminate at a nearby edge node, dynamic misses traverse the CDN backbone to your origin region. Hosting origins in dense European exchange hubs such as Amsterdam (AMS-IX) or Paris (France-IX) minimizes intermediate hops and jitter.</p>
      <table>
        <thead>
          <tr><th>Origin Hub</th><th>Median Edge-to-Origin RTT</th><th>P99 Jitter</th><th>Peering Density</th></tr>
        </thead>
        <tbody>
          <tr><td>Amsterdam (nl-ams)</td><td>6.4 ms</td><td>1.8 ms</td><td>Very High (AMS-IX)</td></tr>
          <tr><td>Paris (fr-par)</td><td>8.1 ms</td><td>2.2 ms</td><td>High (France-IX)</td></tr>
          <tr><td>Warsaw (pl-waw)</td><td>24.5 ms</td><td>5.1 ms</td><td>Regional</td></tr>
        </tbody>
      </table>
      <h2>Keeping Long-Lived Streams Healthy</h2>
      <p>Reverse proxies impose idle read/write timeouts that silently close persistent HTTP/1.1 or HTTP/2 streams. Aligning gateway timeouts (up to 3600 seconds where supported) with client keepalive probes prevents mid-transfer resets.</p>
    `,
  },
  {
    slug: "zero-downtime-rolling-deployments",
    title: "Zero-Downtime Rolling Deployments on Serverless Containers",
    category: "DevOps",
    date: "2026-11-14",
    readTime: "4 min read",
    summary:
      "Using immutable OCI digests, GitHub Actions CI pipelines, and readiness checks to ship updates without dropping active connections.",
    body: `
      <p>Automating builds with GitHub Actions and publishing multi-stage <code>linux/amd64</code> images to GHCR removes local environment drift and keeps container revisions auditable.</p>
      <h2>Key Practices for Reliable Rollouts</h2>
      <ul>
        <li><strong>Keep secrets out of images:</strong> Inject runtime tokens and endpoints through encrypted platform secrets at startup rather than baking config files into Docker layers.</li>
        <li><strong>Use <code>exec</code> in entrypoint scripts:</strong> Replacing the wrapper shell process ensures the application runs as PID 1 and receives <code>SIGTERM</code> directly during rolling updates.</li>
        <li><strong>Bind explicitly to <code>0.0.0.0</code>:</strong> Serverless readiness probes verify TCP binding on the declared port before shifting live traffic to the new revision.</li>
      </ul>
      <p>With these three safeguards in place, even single-instance containers transition cleanly between versions with zero dropped HTTP requests.</p>
    `,
  },
];

const CSS = `
:root {
  --bg: #ffffff;
  --bg-subtle: #f8fafc;
  --border: #e2e8f0;
  --text: #0f172a;
  --text-muted: #475569;
  --text-light: #64748b;
  --accent: #2563eb;
  --accent-hover: #1d4ed8;
  --accent-soft: #eff6ff;
  --code-bg: #0f172a;
  --code-text: #e2e8f0;
  --radius: 12px;
  --max-w: 1040px;
}
* { box-sizing: border-box; }
html { scroll-behavior: smooth; }
body {
  margin: 0;
  font-family: -apple-system, BlinkMacSystemFont, "Inter", "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif;
  background: var(--bg);
  color: var(--text);
  line-height: 1.65;
  -webkit-font-smoothing: antialiased;
}
a { color: inherit; text-decoration: none; }
.container { max-width: var(--max-w); margin: 0 auto; padding: 0 24px; }

/* Navbar */
.nav-wrap {
  position: sticky; top: 0; z-index: 50;
  background: rgba(255, 255, 255, 0.86);
  backdrop-filter: blur(12px);
  border-bottom: 1px solid var(--border);
}
.nav {
  height: 64px; display: flex; align-items: center; justify-content: space-between; gap: 20px;
}
.brand {
  display: inline-flex; align-items: center; gap: 10px; font-weight: 700; font-size: 1.05rem; letter-spacing: -0.02em;
}
.brand-badge {
  font-size: 0.7rem; font-weight: 600; color: var(--accent); background: var(--accent-soft);
  padding: 2px 7px; border-radius: 999px; letter-spacing: 0.02em;
}
.nav-links { display: flex; align-items: center; gap: 24px; font-size: 0.92rem; color: var(--text-muted); }
.nav-links a:hover, .nav-links a.active { color: var(--text); font-weight: 600; }
.nav-cta {
  font-size: 0.85rem; font-weight: 600; padding: 7px 14px; border-radius: 8px;
  background: var(--text); color: #fff !important; transition: opacity .15s;
}
.nav-cta:hover { opacity: 0.88; }

/* Hero */
.hero {
  padding: 68px 0 52px;
  background: radial-gradient(circle at 80% 10%, rgba(37,99,235,0.08), transparent 45%),
              linear-gradient(180deg, #ffffff 0%, #f8fafc 100%);
  border-bottom: 1px solid var(--border);
}
.eyebrow {
  display: inline-flex; align-items: center; gap: 8px; font-size: 0.8rem; font-weight: 600;
  color: var(--accent); background: var(--accent-soft); padding: 4px 12px; border-radius: 999px; margin-bottom: 18px;
}
.eyebrow-dot { width: 7px; height: 7px; border-radius: 50%; background: #10b981; }
.hero h1 {
  font-size: clamp(2rem, 4vw, 3rem); line-height: 1.15; letter-spacing: -0.03em; margin: 0 0 16px; max-width: 780px;
}
.hero p { font-size: 1.1rem; color: var(--text-muted); max-width: 660px; margin: 0 0 28px; }
.hero-actions { display: flex; flex-wrap: wrap; gap: 12px; }
.btn {
  display: inline-flex; align-items: center; gap: 8px; padding: 10px 18px; border-radius: 9px;
  font-weight: 600; font-size: 0.92rem; transition: all .15s;
}
.btn-primary { background: var(--accent); color: #fff; }
.btn-primary:hover { background: var(--accent-hover); }
.btn-secondary { background: #fff; color: var(--text); border: 1px solid var(--border); }
.btn-secondary:hover { background: var(--bg-subtle); }

/* Metrics strip */
.metrics {
  display: grid; grid-template-columns: repeat(auto-fit, minmax(180px, 1fr)); gap: 16px;
  margin-top: 40px; padding-top: 28px; border-top: 1px solid var(--border);
}
.metric-val { font-size: 1.35rem; font-weight: 700; letter-spacing: -0.02em; }
.metric-lbl { font-size: 0.82rem; color: var(--text-light); }

/* Sections & Cards */
.section { padding: 56px 0; }
.section-head {
  display: flex; align-items: baseline; justify-content: space-between; margin-bottom: 24px; gap: 12px;
}
.section-head h2 { margin: 0; font-size: 1.45rem; letter-spacing: -0.02em; }
.section-head a { font-size: 0.9rem; color: var(--accent); font-weight: 600; }
.grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(290px, 1fr)); gap: 20px; }
.card {
  display: flex; flex-direction: column; justify-content: space-between;
  background: #fff; border: 1px solid var(--border); border-radius: var(--radius);
  padding: 24px; transition: border-color .15s, box-shadow .15s, transform .15s;
}
.card:hover { border-color: #cbd5e1; box-shadow: 0 10px 25px -10px rgba(15,23,42,0.12); transform: translateY(-2px); }
.tag {
  display: inline-block; font-size: 0.74rem; font-weight: 600; color: var(--accent);
  background: var(--accent-soft); padding: 3px 9px; border-radius: 6px; margin-bottom: 12px;
}
.card h3 { margin: 0 0 10px; font-size: 1.12rem; line-height: 1.35; letter-spacing: -0.015em; }
.card p { margin: 0 0 18px; font-size: 0.92rem; color: var(--text-muted); }
.card-meta { font-size: 0.8rem; color: var(--text-light); display: flex; justify-content: space-between; }

/* Article Layout */
.prose-wrap { max-width: 740px; margin: 0 auto; padding: 52px 24px 72px; }
.breadcrumb { font-size: 0.85rem; color: var(--text-light); margin-bottom: 18px; }
.breadcrumb a:hover { color: var(--accent); }
.prose-wrap h1 { font-size: clamp(1.75rem, 3.2vw, 2.4rem); line-height: 1.2; letter-spacing: -0.025em; margin: 10px 0 14px; }
.article-meta { font-size: 0.88rem; color: var(--text-light); padding-bottom: 24px; border-bottom: 1px solid var(--border); margin-bottom: 28px; }
.prose h2 { margin: 32px 0 12px; font-size: 1.3rem; letter-spacing: -0.015em; }
.prose p { margin: 0 0 16px; color: #1e293b; }
.prose ul { padding-left: 20px; margin: 0 0 18px; color: #1e293b; }
.prose li { margin-bottom: 8px; }
.prose code {
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
  font-size: 0.86em; background: #f1f5f9; padding: 2px 6px; border-radius: 5px; color: #0f172a;
}
.prose pre {
  background: var(--code-bg); color: var(--code-text); padding: 18px 20px; border-radius: 10px;
  overflow-x: auto; font-size: 0.86rem; line-height: 1.55; margin: 20px 0;
}
.prose pre code { background: none; color: inherit; padding: 0; }
.callout {
  background: var(--accent-soft); border-left: 3px solid var(--accent); padding: 16px 18px;
  border-radius: 0 8px 8px 0; margin: 22px 0; font-size: 0.94rem; color: #1e3a8a;
}
.prose table { width: 100%; border-collapse: collapse; margin: 22px 0; font-size: 0.9rem; }
.prose th, .prose td { border: 1px solid var(--border); padding: 10px 12px; text-align: left; }
.prose th { background: var(--bg-subtle); font-weight: 600; }

/* Timeline */
.timeline { border-left: 2px solid var(--border); padding-left: 22px; margin-top: 24px; }
.tl-item { position: relative; margin-bottom: 28px; }
.tl-item::before {
  content: ""; position: absolute; left: -29px; top: 6px; width: 12px; height: 12px;
  border-radius: 50%; background: var(--accent); border: 2px solid #fff;
}
.tl-date { font-size: 0.82rem; font-weight: 600; color: var(--text-light); }
.tl-item h3 { margin: 4px 0 6px; font-size: 1.05rem; }
.tl-item p { margin: 0; color: var(--text-muted); font-size: 0.92rem; }

/* Footer */
footer {
  border-top: 1px solid var(--border); background: var(--bg-subtle); padding: 40px 0; margin-top: 40px;
  font-size: 0.88rem; color: var(--text-light);
}
.footer-grid { display: flex; flex-wrap: wrap; justify-content: space-between; align-items: center; gap: 16px; }
.footer-links { display: flex; flex-wrap: wrap; gap: 18px; }
.footer-links a:hover { color: var(--text); }
@media (max-width: 640px) {
  .nav-links { gap: 14px; font-size: 0.85rem; }
  .nav-cta { display: none; }
}
`;

function esc(str) {
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function layout({ title, description, path, host, activeNav, content, schemaJson }) {
  const fullTitle = path === "/" ? `${SITE.name} — ${SITE.tagline}` : `${title} | ${SITE.name}`;
  const canonical = `https://${host}${path}`;
  const jsonLd =
    schemaJson ||
    JSON.stringify({
      "@context": "https://schema.org",
      "@type": "WebSite",
      name: SITE.name,
      url: `https://${host}/`,
      description: SITE.description,
    });

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${esc(fullTitle)}</title>
  <meta name="description" content="${esc(description || SITE.description)}" />
  <meta name="robots" content="index, follow" />
  <link rel="canonical" href="${esc(canonical)}" />
  <link rel="icon" type="image/svg+xml" href="/favicon.svg" />
  <link rel="manifest" href="/manifest.json" />
  <link rel="alternate" type="application/rss+xml" title="${SITE.name} RSS" href="/rss.xml" />
  <meta property="og:site_name" content="${SITE.name}" />
  <meta property="og:title" content="${esc(fullTitle)}" />
  <meta property="og:description" content="${esc(description || SITE.description)}" />
  <meta property="og:type" content="${path.startsWith("/articles/") ? "article" : "website"}" />
  <meta property="og:url" content="${esc(canonical)}" />
  <meta name="twitter:card" content="summary" />
  <meta name="twitter:title" content="${esc(fullTitle)}" />
  <meta name="twitter:description" content="${esc(description || SITE.description)}" />
  <script type="application/ld+json">${jsonLd}</script>
  <style>${CSS}</style>
</head>
<body>
  <header class="nav-wrap">
    <div class="container nav">
      <a href="/" class="brand">
        ${BRAND_LOGO}
        <span>${SITE.name}</span>
        <span class="brand-badge">ENG</span>
      </a>
      <nav class="nav-links" aria-label="Main navigation">
        <a href="/articles" class="${activeNav === "articles" ? "active" : ""}">Articles</a>
        <a href="/architecture" class="${activeNav === "architecture" ? "active" : ""}">Architecture</a>
        <a href="/changelog" class="${activeNav === "changelog" ? "active" : ""}">Changelog</a>
        <a href="/about" class="${activeNav === "about" ? "active" : ""}">About</a>
        <a href="/rss.xml" class="nav-cta">RSS Feed</a>
      </nav>
    </div>
  </header>
  <main>${content}</main>
  <footer>
    <div class="container footer-grid">
      <div>&copy; 2026 ${SITE.name} Engineering. Built for fast, resilient web infrastructure.</div>
      <div class="footer-links">
        <a href="/articles">Articles</a>
        <a href="/architecture">Architecture</a>
        <a href="/changelog">Changelog</a>
        <a href="/about">About</a>
        <a href="/sitemap.xml">Sitemap</a>
        <a href="/rss.xml">RSS</a>
      </div>
    </div>
  </footer>
</body>
</html>`;
}

function renderHome(host) {
  const cards = ARTICLES.map(
    (a) => `
    <a class="card" href="/articles/${a.slug}">
      <div>
        <span class="tag">${esc(a.category)}</span>
        <h3>${esc(a.title)}</h3>
        <p>${esc(a.summary)}</p>
      </div>
      <div class="card-meta"><span>${a.date}</span><span>${a.readTime}</span></div>
    </a>`
  ).join("");

  const content = `
    <section class="hero">
      <div class="container">
        <div class="eyebrow"><span class="eyebrow-dot"></span> Production Engineering Notes &amp; Benchmarks</div>
        <h1>Practical architecture for lean containers &amp; global edge networks.</h1>
        <p>Deep dives into Go memory tuning, TLS 1.3 performance, stateless serverless deployments, and origin shielding patterns verified in European cloud regions.</p>
        <div class="hero-actions">
          <a href="/articles" class="btn btn-primary">Explore Articles &rarr;</a>
          <a href="/architecture" class="btn btn-secondary">View Reference Stack</a>
        </div>
        <div class="metrics">
          <div><div class="metric-val">18 ms</div><div class="metric-lbl">Median Edge TTFB (EU)</div></div>
          <div><div class="metric-val">&lt; 25 MB</div><div class="metric-lbl">Target Runtime RSS</div></div>
          <div><div class="metric-val">TLS 1.3</div><div class="metric-lbl">End-to-End Encryption</div></div>
          <div><div class="metric-val">99.98%</div><div class="metric-lbl">Observed 90-Day Uptime</div></div>
        </div>
      </div>
    </section>
    <section class="section">
      <div class="container">
        <div class="section-head">
          <h2>Latest Technical Notes</h2>
          <a href="/articles">View all articles &rarr;</a>
        </div>
        <div class="grid">${cards}</div>
      </div>
    </section>`;

  return layout({
    title: SITE.name,
    description: SITE.description,
    path: "/",
    host,
    activeNav: "home",
    content,
  });
}

function renderArticles(host) {
  const cards = ARTICLES.map(
    (a) => `
    <a class="card" href="/articles/${a.slug}">
      <div>
        <span class="tag">${esc(a.category)}</span>
        <h3>${esc(a.title)}</h3>
        <p>${esc(a.summary)}</p>
      </div>
      <div class="card-meta"><span>${a.date}</span><span>${a.readTime}</span></div>
    </a>`
  ).join("");

  const content = `
    <section class="section">
      <div class="container">
        <div class="breadcrumb"><a href="/">Home</a> / Articles</div>
        <h1 style="font-size:2rem;letter-spacing:-0.025em;margin:0 0 10px;">Engineering Articles</h1>
        <p style="color:var(--text-muted);margin:0 0 32px;max-width:640px;">Field notes on container runtimes, edge routing, and low-overhead backend design.</p>
        <div class="grid">${cards}</div>
      </div>
    </section>`;

  return layout({
    title: "Engineering Articles",
    description: "Browse all CloudNotes engineering articles on Go runtimes, edge caching, and serverless networking.",
    path: "/articles",
    host,
    activeNav: "articles",
    content,
  });
}

function renderArticle(article, host) {
  const schemaJson = JSON.stringify({
    "@context": "https://schema.org",
    "@type": "TechArticle",
    headline: article.title,
    datePublished: article.date,
    dateModified: article.date,
    author: { "@type": "Organization", name: SITE.author },
    description: article.summary,
    mainEntityOfPage: `https://${host}/articles/${article.slug}`,
  });

  const content = `
    <article class="prose-wrap">
      <div class="breadcrumb"><a href="/">Home</a> / <a href="/articles">Articles</a> / ${esc(article.category)}</div>
      <span class="tag">${esc(article.category)}</span>
      <h1>${esc(article.title)}</h1>
      <div class="article-meta">Published ${article.date} &middot; ${article.readTime} &middot; ${SITE.author}</div>
      <div class="prose">${article.body}</div>
      <div style="margin-top:40px;padding-top:24px;border-top:1px solid var(--border);">
        <a href="/articles" style="color:var(--accent);font-weight:600;">&larr; Back to all articles</a>
      </div>
    </article>`;

  return layout({
    title: article.title,
    description: article.summary,
    path: `/articles/${article.slug}`,
    host,
    activeNav: "articles",
    content,
    schemaJson,
  });
}

function renderArchitecture(host) {
  const content = `
    <div class="prose-wrap">
      <div class="breadcrumb"><a href="/">Home</a> / Architecture</div>
      <h1>Reference Edge Architecture</h1>
      <p style="color:var(--text-muted);margin-bottom:28px;">How this publication separates static content delivery, TLS termination, and stateless compute.</p>
      <div class="prose">
        <svg viewBox="0 0 680 180" width="100%" style="background:#f8fafc;border:1px solid #e2e8f0;border-radius:10px;margin-bottom:24px;" role="img" aria-label="Edge architecture diagram">
          <rect x="20" y="55" width="140" height="70" rx="10" fill="#ffffff" stroke="#cbd5e1" stroke-width="1.5"/>
          <text x="90" y="86" text-anchor="middle" font-size="13" font-weight="700" fill="#0f172a">Global Clients</text>
          <text x="90" y="105" text-anchor="middle" font-size="11" fill="#64748b">HTTPS / TLS 1.3</text>
          <line x1="160" y1="90" x2="225" y2="90" stroke="#2563eb" stroke-width="2"/>
          <rect x="225" y="45" width="180" height="90" rx="10" fill="#eff6ff" stroke="#2563eb" stroke-width="1.5"/>
          <text x="315" y="82" text-anchor="middle" font-size="13" font-weight="700" fill="#1e3a8a">Edge CDN &amp; PoPs</text>
          <text x="315" y="102" text-anchor="middle" font-size="11" fill="#3b82f6">Static HTML + Cache</text>
          <text x="315" y="118" text-anchor="middle" font-size="10" fill="#64748b">WAF &amp; Rate Shielding</text>
          <line x1="405" y1="90" x2="470" y2="90" stroke="#2563eb" stroke-width="2" stroke-dasharray="5,4"/>
          <rect x="470" y="55" width="190" height="70" rx="10" fill="#ffffff" stroke="#cbd5e1" stroke-width="1.5"/>
          <text x="565" y="86" text-anchor="middle" font-size="13" font-weight="700" fill="#0f172a">EU Serverless Origin</text>
          <text x="565" y="105" text-anchor="middle" font-size="11" fill="#64748b">Stateless APIs (AMS / PAR)</text>
        </svg>
        <h2>Design Principles</h2>
        <ul>
          <li><strong>Zero-dependency static edge:</strong> All public HTML, sitemaps, and RSS feeds are generated directly at the edge with sub-20 ms latency.</li>
          <li><strong>Strict transport security:</strong> End-to-end TLS 1.3 with automated ACME certificate renewal and HSTS readiness.</li>
          <li><strong>Minimal compute footprint:</strong> Origin workloads run in single-binary Alpine containers built via automated CI pipelines.</li>
        </ul>
      </div>
    </div>`;

  return layout({
    title: "Reference Architecture",
    description: "Reference edge caching and stateless serverless container architecture used by CloudNotes.",
    path: "/architecture",
    host,
    activeNav: "architecture",
    content,
  });
}

function renderChangelog(host) {
  const content = `
    <div class="prose-wrap">
      <div class="breadcrumb"><a href="/">Home</a> / Changelog</div>
      <h1>Engineering Changelog</h1>
      <p style="color:var(--text-muted);">Recent platform updates, benchmarks, and publishing milestones.</p>
      <div class="timeline">
        <div class="tl-item">
          <div class="tl-date">2026-12-20 &middot; v2.4</div>
          <h3>Full XML Sitemap, RSS 2.0 &amp; JSON-LD Schema</h3>
          <p>Added structured metadata, canonical URLs, and automated crawler endpoints for faster search indexing.</p>
        </div>
        <div class="tl-item">
          <div class="tl-date">2026-12-09 &middot; v2.3</div>
          <h3>Edge Origin Shielding Rollout</h3>
          <p>Migrated all static documentation routes to edge workers, cutting origin invocations by 92%.</p>
        </div>
        <div class="tl-item">
          <div class="tl-date">2026-11-28 &middot; v2.2</div>
          <h3>Amsterdam Hub Latency Study</h3>
          <p>Published comparative P99 latency benchmarks across AMS-IX, France-IX, and Warsaw regional nodes.</p>
        </div>
        <div class="tl-item">
          <div class="tl-date">2026-11-14 &middot; v2.1</div>
          <h3>Automated Multi-Stage OCI Builds</h3>
          <p>Standardized CI container builds targeting linux/amd64 with soft Go memory limits.</p>
        </div>
      </div>
    </div>`;

  return layout({
    title: "Changelog",
    description: "Platform updates and engineering release notes from CloudNotes.",
    path: "/changelog",
    host,
    activeNav: "changelog",
    content,
  });
}

function renderAbout(host) {
  const content = `
    <div class="prose-wrap">
      <div class="breadcrumb"><a href="/">Home</a> / About</div>
      <h1>About ${SITE.name}</h1>
      <div class="prose">
        <p>${SITE.name} is an independent engineering publication focused on pragmatic cloud architecture, container runtime efficiency, and resilient edge networking.</p>
        <h2>Editorial Focus</h2>
        <p>Every benchmark and configuration published here is verified on real low-cost cloud infrastructure rather than idealized lab environments. We favor simple, auditable systems with minimal dependencies.</p>
        <h2>Contact &amp; Syndication</h2>
        <p>Subscribe via <a href="/rss.xml" style="color:var(--accent);font-weight:600;">RSS Feed</a> or reach the editorial inbox at <code>editorial@${esc(host)}</code>.</p>
      </div>
    </div>`;

  return layout({
    title: "About",
    description: "About CloudNotes Engineering and our editorial focus on lean cloud infrastructure.",
    path: "/about",
    host,
    activeNav: "about",
    content,
  });
}

function render404(host, path) {
  const content = `
    <div class="prose-wrap" style="text-align:center;padding:88px 24px;">
      <span class="tag">404 Not Found</span>
      <h1 style="margin-top:8px;">Page not found</h1>
      <p style="color:var(--text-muted);max-width:460px;margin:0 auto 28px;">
        The requested path <code>${esc(path)}</code> does not exist on this server.
      </p>
      <a href="/" class="btn btn-primary">Return to Home</a>
    </div>`;

  return layout({
    title: "404 Not Found",
    description: "Page not found.",
    path,
    host,
    activeNav: "",
    content,
  });
}

function renderSitemap(host) {
  const urls = [
    { loc: "/", lastmod: SITE.updated, priority: "1.0", freq: "weekly" },
    { loc: "/articles", lastmod: SITE.updated, priority: "0.9", freq: "weekly" },
    { loc: "/architecture", lastmod: SITE.updated, priority: "0.8", freq: "monthly" },
    { loc: "/changelog", lastmod: SITE.updated, priority: "0.7", freq: "weekly" },
    { loc: "/about", lastmod: SITE.updated, priority: "0.6", freq: "monthly" },
    ...ARTICLES.map((a) => ({
      loc: `/articles/${a.slug}`,
      lastmod: a.date,
      priority: "0.85",
      freq: "monthly",
    })),
  ];

  const items = urls
    .map(
      (u) => `  <url>
    <loc>https://${host}${u.loc}</loc>
    <lastmod>${u.lastmod}</lastmod>
    <changefreq>${u.freq}</changefreq>
    <priority>${u.priority}</priority>
  </url>`
    )
    .join("\n");

  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${items}
</urlset>`;
}

function renderRss(host) {
  const items = ARTICLES.map(
    (a) => `    <item>
      <title>${esc(a.title)}</title>
      <link>https://${host}/articles/${a.slug}</link>
      <guid>https://${host}/articles/${a.slug}</guid>
      <pubDate>${new Date(a.date + "T08:00:00Z").toUTCString()}</pubDate>
      <description>${esc(a.summary)}</description>
    </item>`
  ).join("\n");

  return `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">
  <channel>
    <title>${SITE.name} Engineering</title>
    <link>https://${host}/</link>
    <description>${esc(SITE.description)}</description>
    <language>en-us</language>
    <atom:link href="https://${host}/rss.xml" rel="self" type="application/rss+xml" />
${items}
  </channel>
</rss>`;
}

function htmlResp(html, status = 200) {
  return new Response(html, {
    status,
    headers: {
      "content-type": "text/html; charset=UTF-8",
      "cache-control": status === 200 ? "public, max-age=3600, stale-while-revalidate=86400" : "no-store",
      "x-content-type-options": "nosniff",
      "referrer-policy": "strict-origin-when-cross-origin",
    },
  });
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const host = url.hostname;
    const path = url.pathname.replace(/\/+$/, "") || "/";

    // 可选：如果配置了 DECOY_HOST 环境变量，则透明反代到你的 Cloudflare Pages 站点
    if (env && env.DECOY_HOST) {
      const targetUrl = new URL(request.url);
      targetUrl.hostname = env.DECOY_HOST.replace(/^https?:\/\//, "").replace(/\/.*$/, "");
      return fetch(new Request(targetUrl, request));
    }

    // 静态资产与搜索引擎爬虫端点
    if (path === "/favicon.svg" || path === "/favicon.ico") {
      return new Response(FAVICON_SVG, {
        status: 200,
        headers: {
          "content-type": "image/svg+xml",
          "cache-control": "public, max-age=86400",
        },
      });
    }

    if (path === "/robots.txt") {
      const body = `User-agent: *\nAllow: /\n\nSitemap: https://${host}/sitemap.xml\n`;
      return new Response(body, {
        status: 200,
        headers: { "content-type": "text/plain; charset=UTF-8", "cache-control": "public, max-age=3600" },
      });
    }

    if (path === "/sitemap.xml") {
      return new Response(renderSitemap(host), {
        status: 200,
        headers: { "content-type": "application/xml; charset=UTF-8", "cache-control": "public, max-age=3600" },
      });
    }

    if (path === "/rss.xml" || path === "/feed.xml") {
      return new Response(renderRss(host), {
        status: 200,
        headers: { "content-type": "application/rss+xml; charset=UTF-8", "cache-control": "public, max-age=3600" },
      });
    }

    if (path === "/manifest.json") {
      const manifest = JSON.stringify({
        name: `${SITE.name} Engineering`,
        short_name: SITE.name,
        start_url: "/",
        display: "standalone",
        background_color: "#ffffff",
        theme_color: "#2563eb",
        icons: [{ src: "/favicon.svg", sizes: "any", type: "image/svg+xml" }],
      });
      return new Response(manifest, {
        status: 200,
        headers: { "content-type": "application/manifest+json; charset=UTF-8", "cache-control": "public, max-age=86400" },
      });
    }

    // 多页面路由
    if (path === "/" || path === "/index.html") {
      return htmlResp(renderHome(host));
    }
    if (path === "/articles") {
      return htmlResp(renderArticles(host));
    }
    if (path.startsWith("/articles/")) {
      const slug = path.slice("/articles/".length);
      const article = ARTICLES.find((a) => a.slug === slug);
      if (article) return htmlResp(renderArticle(article, host));
    }
    if (path === "/architecture") {
      return htmlResp(renderArchitecture(host));
    }
    if (path === "/changelog") {
      return htmlResp(renderChangelog(host));
    }
    if (path === "/about") {
      return htmlResp(renderAbout(host));
    }

    return htmlResp(render404(host, url.pathname), 404);
  },
};
