const MAX_BODY_BYTES = 65536;
const ID_ALPHABET = "abcdefghjkmnpqrstuvwxyz23456789";

function esc(value) {
  return String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function generateId(len = 8) {
  const bytes = new Uint8Array(len);
  crypto.getRandomValues(bytes);
  let out = "";
  for (let i = 0; i < len; i++) {
    out += ID_ALPHABET[bytes[i] % ID_ALPHABET.length];
  }
  return out;
}

function secHeaders(contentType = "text/html; charset=utf-8") {
  return {
    "content-type": contentType,
    "x-content-type-options": "nosniff",
    "x-frame-options": "DENY",
    "referrer-policy": "no-referrer",
    "content-security-policy":
      "default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'; base-uri 'none'; form-action 'none'",
  };
}

function formatDate(unixSec) {
  const d = new Date(unixSec * 1000);
  return d.toISOString().replace("T", " ").replace(/\.\d+Z$/, " UTC");
}

function parseMs(str) {
  const m = String(str ?? "").match(/([0-9]+(?:\.[0-9]+)?)/);
  return m ? parseFloat(m[1]) : 0;
}

const BASE_CSS = `
:root {
  --bg: #f6f8fa;
  --surface: #ffffff;
  --surface-2: #f0f3f7;
  --border: #d8dee6;
  --text: #111827;
  --muted: #57657a;
  --accent: #0284c7;
  --ok: #059669;
  --warn: #d97706;
  --bad: #dc2626;
  --pre-bg: #f8fafc;
  --pre-text: #1e293b;
  --bar-bg: #e5eaf0;
  --mono: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
  --sans: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Inter, sans-serif;
}
html[data-theme="dark"] {
  --bg: #0b0f14;
  --surface: #121821;
  --surface-2: #171f2b;
  --border: #253041;
  --text: #e6edf3;
  --muted: #8b9bb0;
  --accent: #38bdf8;
  --ok: #34d399;
  --warn: #fbbf24;
  --bad: #f87171;
  --pre-bg: #0d121a;
  --pre-text: #cbd5e1;
  --bar-bg: #1d2736;
}
* { box-sizing: border-box; }
body {
  margin: 0;
  background: var(--bg);
  color: var(--text);
  font-family: var(--sans);
  font-size: 14px;
  line-height: 1.5;
  -webkit-font-smoothing: antialiased;
  transition: background 0.15s ease, color 0.15s ease;
}
.wrap {
  max-width: 920px;
  margin: 0 auto;
  padding: 28px 18px 56px;
}
header {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding-bottom: 18px;
  border-bottom: 1px solid var(--border);
  margin-bottom: 22px;
}
.brand {
  display: flex;
  flex-direction: column;
  gap: 2px;
}
.brand h1 {
  margin: 0;
  font-size: 18px;
  font-weight: 600;
  letter-spacing: -0.01em;
}
.brand .sub {
  font-size: 12px;
  color: var(--muted);
  font-family: var(--mono);
}
.actions {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}
.btn {
  appearance: none;
  background: var(--surface);
  color: var(--text);
  border: 1px solid var(--border);
  border-radius: 6px;
  padding: 6px 11px;
  font-size: 12px;
  font-family: var(--sans);
  text-decoration: none;
  cursor: pointer;
}
.btn:hover { border-color: var(--accent); color: var(--accent); }
.btn.primary {
  background: var(--accent);
  color: #ffffff;
  border-color: var(--accent);
}
.btn.primary:hover { filter: brightness(0.95); color: #ffffff; }
.share-wrap { position: relative; display: inline-block; }
.share-menu {
  position: absolute;
  right: 0;
  top: calc(100% + 6px);
  min-width: 180px;
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: 8px;
  box-shadow: 0 8px 24px rgba(15, 23, 42, 0.14);
  padding: 5px;
  display: none;
  z-index: 20;
}
.share-menu.open { display: grid; gap: 2px; }
.share-menu button, .share-menu a {
  appearance: none;
  background: transparent;
  border: 0;
  border-radius: 5px;
  padding: 7px 10px;
  text-align: left;
  font-size: 12px;
  font-family: var(--sans);
  color: var(--text);
  text-decoration: none;
  cursor: pointer;
  width: 100%;
}
.share-menu button:hover, .share-menu a:hover {
  background: var(--surface-2);
  color: var(--accent);
}
.cards {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(190px, 1fr));
  gap: 12px;
  margin-bottom: 18px;
}
.card {
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: 8px;
  padding: 14px 16px;
}
.card .label {
  font-size: 11px;
  text-transform: uppercase;
  letter-spacing: 0.06em;
  color: var(--muted);
  margin-bottom: 6px;
}
.card .value {
  font-family: var(--mono);
  font-size: 18px;
  font-weight: 600;
  color: var(--text);
}
.card .detail {
  font-size: 12px;
  color: var(--muted);
  margin-top: 3px;
  font-family: var(--mono);
}
section {
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: 8px;
  margin-bottom: 16px;
  overflow: hidden;
}
section h2 {
  margin: 0;
  padding: 11px 16px;
  font-size: 12px;
  font-weight: 600;
  text-transform: uppercase;
  letter-spacing: 0.06em;
  color: var(--muted);
  background: var(--surface-2);
  border-bottom: 1px solid var(--border);
}
.kv {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(280px, 1fr));
}
.kv-row {
  display: flex;
  justify-content: space-between;
  gap: 12px;
  padding: 9px 16px;
  border-bottom: 1px solid var(--border);
}
.kv-row .k { color: var(--muted); white-space: nowrap; }
.kv-row .v { font-family: var(--mono); text-align: right; word-break: break-word; }
.ok { color: var(--ok); }
.warn { color: var(--warn); }
.bad { color: var(--bad); }
.mono { font-family: var(--mono); }
table {
  width: 100%;
  border-collapse: collapse;
  font-family: var(--mono);
  font-size: 13px;
}
th, td {
  padding: 10px 16px;
  text-align: left;
  border-bottom: 1px solid var(--border);
}
th {
  color: var(--muted);
  font-size: 11px;
  font-weight: 500;
  text-transform: uppercase;
  letter-spacing: 0.05em;
}
tr:last-child td { border-bottom: 0; }
.bar-cell { width: 38%; }
.bar-bg {
  height: 7px;
  background: var(--bar-bg);
  border-radius: 999px;
  overflow: hidden;
}
.bar-fill {
  height: 100%;
  background: var(--accent);
  border-radius: 999px;
}
.bar-fill.fast { background: var(--ok); }
.bar-fill.mid { background: var(--warn); }
.bar-fill.slow { background: var(--bad); }
pre {
  margin: 0;
  padding: 16px;
  font-family: var(--mono);
  font-size: 12px;
  line-height: 1.55;
  overflow-x: auto;
  color: var(--pre-text);
  background: var(--pre-bg);
}
code.cmd {
  display: block;
  background: var(--pre-bg);
  border: 1px solid var(--border);
  border-radius: 6px;
  padding: 12px 14px;
  font-family: var(--mono);
  font-size: 13px;
  color: var(--accent);
  overflow-x: auto;
  white-space: nowrap;
}
footer {
  margin-top: 24px;
  padding-top: 14px;
  border-top: 1px solid var(--border);
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  gap: 8px;
  font-size: 12px;
  color: var(--muted);
}
footer a { color: var(--muted); text-decoration: none; }
footer a:hover { color: var(--accent); }
`;

const THEME_INIT_SCRIPT = `<script>
(function () {
  try {
    var saved = localStorage.getItem("bench-theme");
    if (saved === "dark") document.documentElement.setAttribute("data-theme", "dark");
  } catch (e) {}
})();
</script>`;

const THEME_TOGGLE_SCRIPT = `<script>
(function () {
  var btn = document.getElementById("themeBtn");
  function sync() {
    if (!btn) return;
    var isDark = document.documentElement.getAttribute("data-theme") === "dark";
    btn.textContent = isDark ? "Light" : "Night";
  }
  sync();
  btn && btn.addEventListener("click", function () {
    var isDark = document.documentElement.getAttribute("data-theme") === "dark";
    if (isDark) {
      document.documentElement.removeAttribute("data-theme");
      try { localStorage.setItem("bench-theme", "light"); } catch (e) {}
    } else {
      document.documentElement.setAttribute("data-theme", "dark");
      try { localStorage.setItem("bench-theme", "dark"); } catch (e) {}
    }
    sync();
  });
})();
</script>`;

function renderLanding(origin) {
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>bench-id report viewer</title>
<meta property="og:title" content="bench-id report viewer">
<meta property="og:description" content="Server benchmark viewer focused on Indonesia and Asia networks.">
<style>${BASE_CSS}</style>
${THEME_INIT_SCRIPT}
</head>
<body>
<div class="wrap">
  <header>
    <div class="brand">
      <h1>bench-id</h1>
      <div class="sub">Server benchmark viewer &middot; Indonesia &amp; Asia focus</div>
    </div>
    <div class="actions">
      <button class="btn" id="themeBtn" type="button">Night</button>
      <a class="btn" href="https://github.com/pimpithecat/bench-id" target="_blank" rel="noopener">GitHub</a>
    </div>
  </header>

  <section>
    <h2>Quick Run &amp; Share</h2>
    <div style="padding:16px;display:grid;gap:12px">
      <div>
        <div style="color:var(--muted);font-size:12px;margin-bottom:6px">Run benchmark and upload a shareable report:</div>
        <code class="cmd">curl -fsSL https://raw.githubusercontent.com/pimpithecat/bench-id/main/bench-indo.sh | bash -s -- --share</code>
      </div>
      <div>
        <div style="color:var(--muted);font-size:12px;margin-bottom:6px">Include multi-node Ookla tests:</div>
        <code class="cmd">curl -fsSL https://raw.githubusercontent.com/pimpithecat/bench-id/main/bench-indo.sh | bash -s -- --ookla --share</code>
      </div>
    </div>
  </section>

  <section>
    <h2>API Endpoint</h2>
    <div class="kv">
      <div class="kv-row"><span class="k">Upload Report</span><span class="v">POST ${esc(origin)}/api/reports</span></div>
      <div class="kv-row"><span class="k">HTML Report</span><span class="v">GET /r/&lt;id&gt;</span></div>
      <div class="kv-row"><span class="k">Raw Text</span><span class="v">GET /r/&lt;id&gt;/raw</span></div>
      <div class="kv-row"><span class="k">JSON Data</span><span class="v">GET /r/&lt;id&gt;/json</span></div>
    </div>
  </section>

  <footer>
    <span>bench-id &middot; Powered by Cloudflare Workers &amp; D1</span>
    <a href="https://github.com/pimpithecat/bench-id" target="_blank" rel="noopener">github.com/pimpithecat/bench-id</a>
  </footer>
</div>
${THEME_TOGGLE_SCRIPT}
</body>
</html>`;
}

function statusClass(val) {
  const s = String(val ?? "").toLowerCase();
  if (s === "enabled" || s === "online" || s === "synchronized") return "ok";
  if (s === "disabled" || s === "offline" || s === "not synced") return "bad";
  return "";
}

function renderKvGrid(items) {
  const rows = items
    .filter(([, v]) => v !== undefined && v !== null && String(v).trim() !== "")
    .map(([k, v, cls]) => `<div class="kv-row"><span class="k">${esc(k)}</span><span class="v ${cls || ""}">${esc(v)}</span></div>`)
    .join("");
  return `<div class="kv">${rows}</div>`;
}

function renderReport(row, origin) {
  let data = null;
  try {
    data = JSON.parse(row.payload);
  } catch {
    data = null;
  }

  const sys = data?.system || {};
  const io = data?.io || {};
  const latList = Array.isArray(data?.latency) ? data.latency : [];
  const speedList = Array.isArray(data?.speedtest) ? data.speedtest : [];
  const meta = data?.meta || {};
  const version = meta.version || row.version || "bench-id";
  const created = formatDate(row.created_at);
  const shareUrl = `${origin}/r/${row.id}`;
  const rawUrl = `${origin}/r/${row.id}/raw`;
  const jsonUrl = `${origin}/r/${row.id}/json`;

  const cfRow = speedList.find((s) => String(s.node || "").toLowerCase().includes("cloudflare")) || speedList[0];
  const ogDesc = [
    sys.cpu_cores ? `${sys.cpu_cores} cores` : "",
    sys.ram_total ? `${sys.ram_total} RAM` : "",
    io.average ? `I/O ${io.average}` : "",
    cfRow?.download ? `DL ${cfRow.download}` : "",
  ].filter(Boolean).join(" | ");

  const cardsHtml = data
    ? `<div class="cards">
        <div class="card">
          <div class="label">CPU</div>
          <div class="value">${esc(sys.cpu_cores || "N/A")} cores</div>
          <div class="detail">${esc(sys.cpu_model || "")}</div>
        </div>
        <div class="card">
          <div class="label">Memory</div>
          <div class="value">${esc(sys.ram_total || "N/A")}</div>
          <div class="detail">${esc(sys.ram_avail ? sys.ram_avail + " avail" : "")}</div>
        </div>
        <div class="card">
          <div class="label">Disk I/O Avg</div>
          <div class="value">${esc(io.average || "Skipped")}</div>
          <div class="detail">${esc(sys.disk_type || sys.disk_total || "")}</div>
        </div>
        <div class="card">
          <div class="label">Cloudflare Speed</div>
          <div class="value">${esc(cfRow?.download || "Skipped")}</div>
          <div class="detail">${esc(cfRow ? `Up ${cfRow.upload} · ${cfRow.latency}` : "")}</div>
        </div>
      </div>`
    : "";

  const sysSection = data
    ? `<section>
        <h2>System Info</h2>
        ${renderKvGrid([
          ["CPU Model", sys.cpu_model],
          ["CPU Cores", sys.cpu_cores ? (sys.cpu_freq ? `${sys.cpu_cores} @ ${sys.cpu_freq} MHz` : sys.cpu_cores) : ""],
          ["CPU Cache", sys.cpu_cache],
          ["AES-NI", sys.aes_ni, statusClass(sys.aes_ni)],
          ["VM-x / AMD-V", sys.virt_flags, statusClass(sys.virt_flags)],
          ["Total Disk", sys.disk_total ? `${sys.disk_total} (${[sys.disk_used && `${sys.disk_used} used`, sys.disk_avail && `${sys.disk_avail} free`, sys.disk_inodes && `${sys.disk_inodes} inodes`, sys.disk_type].filter(Boolean).join(", ")})` : ""],
          ["Total RAM", sys.ram_total ? `${sys.ram_total} (${[sys.ram_used && `${sys.ram_used} used`, sys.ram_avail && `${sys.ram_avail} avail`].filter(Boolean).join(", ")})` : ""],
          ["Total Swap", sys.swap_total ? `${sys.swap_total} (${sys.swap_used || "0 MB"} used)` : ""],
          ["OS", sys.os],
          ["Arch / Kernel", [sys.arch, sys.kernel].filter(Boolean).join(" / ")],
          ["Virtualization", sys.virtualization],
          ["Uptime", sys.uptime],
          ["Load Average", sys.loadavg],
          ["TCP Congestion", sys.tcp_cc],
          ["NTP Sync", sys.ntp_sync, statusClass(sys.ntp_sync)],
          ["IPv4", sys.ipv4, statusClass(sys.ipv4)],
          ["IPv6", sys.ipv6, statusClass(sys.ipv6)],
          ["ISP / Org", sys.isp],
          ["Location", sys.location],
        ])}
      </section>`
    : "";

  const ioRows = Array.isArray(io.runs) ? io.runs.map((r, i) => [`I/O Run ${i + 1}`, r]) : [];
  if (io.average) ioRows.push(["I/O Average", io.average, "ok"]);
  if (io.rand4k_read) ioRows.push(["4K Rand Read (70%)", io.rand4k_read]);
  if (io.rand4k_write) ioRows.push(["4K Rand Write (30%)", io.rand4k_write]);
  if (io.note) ioRows.push(["4K Random IOPS", io.note]);

  const ioSection = ioRows.length
    ? `<section><h2>Disk I/O Benchmark</h2>${renderKvGrid(ioRows)}</section>`
    : "";

  let latSection = "";
  if (latList.length) {
    const maxMs = Math.max(...latList.map((x) => parseMs(x.latency)), 1);
    const body = latList
      .map((x) => {
        const ms = parseMs(x.latency);
        const pct = ms > 0 ? Math.max(4, Math.min(100, (ms / maxMs) * 100)) : 0;
        const cls = ms === 0 ? "slow" : ms < 40 ? "fast" : ms < 90 ? "mid" : "slow";
        return `<tr>
          <td>${esc(x.endpoint)}</td>
          <td>${esc(x.latency)}</td>
          <td class="bar-cell"><div class="bar-bg"><div class="bar-fill ${cls}" style="width:${pct.toFixed(1)}%"></div></div></td>
        </tr>`;
      })
      .join("");
    latSection = `<section>
      <h2>Regional Latency (TCP RTT)</h2>
      <table>
        <thead><tr><th>Endpoint</th><th>Latency</th><th>Relative</th></tr></thead>
        <tbody>${body}</tbody>
      </table>
    </section>`;
  }

  let speedSection = "";
  if (speedList.length) {
    const body = speedList
      .map((s) => `<tr>
        <td>${esc(s.node)}</td>
        <td>${esc(s.upload)}</td>
        <td>${esc(s.download)}</td>
        <td>${esc(s.latency)}</td>
        <td>${esc(s.loss || "-")}</td>
      </tr>`)
      .join("");
    speedSection = `<section>
      <h2>Network Speed Test</h2>
      <table>
        <thead><tr><th>Node</th><th>Upload</th><th>Download</th><th>Latency</th><th>Loss</th></tr></thead>
        <tbody>${body}</tbody>
      </table>
    </section>`;
  }

  const rawSection = row.raw_text
    ? `<section>
        <h2>Raw Output</h2>
        <pre>${esc(row.raw_text)}</pre>
      </section>`
    : "";

  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>bench-id report ${esc(row.id)}</title>
<meta property="og:title" content="bench-id report #${esc(row.id)}">
<meta property="og:description" content="${esc(ogDesc || "Server benchmark report")}">
<style>${BASE_CSS}</style>
${THEME_INIT_SCRIPT}
</head>
<body>
<div class="wrap">
  <header>
    <div class="brand">
      <h1>bench-id report <span class="mono" style="color:var(--accent)">#${esc(row.id)}</span></h1>
      <div class="sub">${esc(version)} &middot; ${esc(created)}${meta.duration_sec !== undefined ? ` &middot; ${esc(meta.duration_sec)}s` : ""}</div>
    </div>
    <div class="actions">
      <button class="btn" id="themeBtn" type="button">Night</button>
      <div class="share-wrap">
        <button class="btn primary" id="shareBtn" type="button">Share</button>
        <div class="share-menu" id="shareMenu">
          <button type="button" id="copyUrlItem">Copy Link</button>
          <button type="button" id="copyMdItem">Copy Markdown</button>
          <a href="https://t.me/share/url?url=${encodeURIComponent(shareUrl)}&amp;text=${encodeURIComponent(`bench-id report #${row.id}${ogDesc ? ` - ${ogDesc}` : ""}`)}" target="_blank" rel="noopener">Share to Telegram</a>
          <a href="https://wa.me/?text=${encodeURIComponent(`bench-id report #${row.id}${ogDesc ? ` (${ogDesc})` : ""}: ${shareUrl}`)}" target="_blank" rel="noopener">Share to WhatsApp</a>
          <a href="https://x.com/intent/tweet?text=${encodeURIComponent(`bench-id report #${row.id}${ogDesc ? ` - ${ogDesc}` : ""}`)}&amp;url=${encodeURIComponent(shareUrl)}" target="_blank" rel="noopener">Share to X</a>
        </div>
      </div>
      <a class="btn" href="${esc(rawUrl)}">Raw</a>
      <a class="btn" href="${esc(jsonUrl)}">JSON</a>
      <a class="btn" href="/">Home</a>
    </div>
  </header>

  ${cardsHtml}
  ${sysSection}
  ${ioSection}
  ${latSection}
  ${speedSection}
  ${rawSection}

  <footer>
    <span>Generated with bench-id</span>
    <a href="https://github.com/pimpithecat/bench-id" target="_blank" rel="noopener">github.com/pimpithecat/bench-id</a>
  </footer>
</div>
${THEME_TOGGLE_SCRIPT}
<script>
(function () {
  var shareUrl = ${JSON.stringify(shareUrl)};
  var shareTitle = ${JSON.stringify(`bench-id report #${row.id}`)};
  var shareText = ${JSON.stringify(ogDesc || "Server benchmark report")};
  var mdText = ${JSON.stringify(
    [
      `### bench-id report #${row.id}`,
      "",
      "| Metric | Value |",
      "| --- | --- |",
      sys.cpu_model ? `| CPU | ${sys.cpu_cores || ""} cores (${sys.cpu_model}) |` : null,
      sys.ram_total ? `| RAM | ${sys.ram_total}${sys.ram_avail ? ` (${sys.ram_avail} avail)` : ""} |` : null,
      sys.disk_total ? `| Disk | ${sys.disk_total}${sys.disk_type ? ` (${sys.disk_type})` : ""} |` : null,
      io.average ? `| Disk I/O Avg | ${io.average} |` : null,
      cfRow?.download ? `| Cloudflare Speed | ${cfRow.download} down / ${cfRow.upload} up (${cfRow.latency}) |` : null,
      "",
      `Full report: ${shareUrl}`,
    ].filter((l) => l !== null).join("\n")
  )};

  var shareBtn = document.getElementById("shareBtn");
  var shareMenu = document.getElementById("shareMenu");
  var copyUrlItem = document.getElementById("copyUrlItem");
  var copyMdItem = document.getElementById("copyMdItem");

  function flash(el, label) {
    if (!el) return;
    var orig = el.textContent;
    el.textContent = label;
    setTimeout(function () { el.textContent = orig; }, 1400);
  }

  shareBtn && shareBtn.addEventListener("click", function (e) {
    e.stopPropagation();
    if (shareMenu) shareMenu.classList.toggle("open");
  });

  document.addEventListener("click", function () {
    if (shareMenu) shareMenu.classList.remove("open");
  });

  shareMenu && shareMenu.addEventListener("click", function (e) {
    e.stopPropagation();
  });

  copyUrlItem && copyUrlItem.addEventListener("click", async function () {
    try {
      await navigator.clipboard.writeText(shareUrl);
      flash(copyUrlItem, "Copied!");
      setTimeout(function () { if (shareMenu) shareMenu.classList.remove("open"); }, 700);
    } catch {}
  });

  copyMdItem && copyMdItem.addEventListener("click", async function () {
    try {
      await navigator.clipboard.writeText(mdText);
      flash(copyMdItem, "Copied!");
      setTimeout(function () { if (shareMenu) shareMenu.classList.remove("open"); }, 700);
    } catch {}
  });
})();
</script>
</body>
</html>`;
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const origin = url.origin;
    const path = url.pathname;

    if (path === "/health") {
      return new Response(JSON.stringify({ ok: true }), {
        headers: secHeaders("application/json; charset=utf-8"),
      });
    }

    if (request.method === "GET" && path === "/") {
      return new Response(renderLanding(origin), { headers: secHeaders() });
    }

    if (request.method === "POST" && path === "/api/reports") {
      const contentLen = Number(request.headers.get("content-length") || "0");
      if (contentLen > MAX_BODY_BYTES) {
        return new Response(JSON.stringify({ error: "Payload too large (max 64KB)" }), {
          status: 413,
          headers: secHeaders("application/json; charset=utf-8"),
        });
      }

      const bodyText = await request.text();
      if (!bodyText || bodyText.length > MAX_BODY_BYTES) {
        return new Response(JSON.stringify({ error: "Empty or oversized payload (max 64KB)" }), {
          status: 400,
          headers: secHeaders("application/json; charset=utf-8"),
        });
      }

      const ct = (request.headers.get("content-type") || "").toLowerCase();
      let payloadStr = "{}";
      let rawText = "";
      let version = "";

      if (ct.includes("application/json") || bodyText.trim().startsWith("{")) {
        let parsed;
        try {
          parsed = JSON.parse(bodyText);
        } catch {
          return new Response(JSON.stringify({ error: "Invalid JSON payload" }), {
            status: 400,
            headers: secHeaders("application/json; charset=utf-8"),
          });
        }
        rawText = typeof parsed.raw_text === "string" ? parsed.raw_text : "";
        version = typeof parsed.meta?.version === "string" ? parsed.meta.version.slice(0, 32) : "";
        const copy = { ...parsed };
        delete copy.raw_text;
        payloadStr = JSON.stringify(copy);
      } else {
        rawText = bodyText;
        payloadStr = "{}";
      }

      const now = Math.floor(Date.now() / 1000);
      let id = "";
      for (let attempt = 0; attempt < 5; attempt++) {
        const candidate = generateId(8);
        try {
          await env.DB.prepare(
            "INSERT INTO reports (id, created_at, version, payload, raw_text) VALUES (?, ?, ?, ?, ?)"
          )
            .bind(candidate, now, version, payloadStr, rawText)
            .run();
          id = candidate;
          break;
        } catch {
          if (attempt === 4) {
            return new Response(JSON.stringify({ error: "Database write failed" }), {
              status: 500,
              headers: secHeaders("application/json; charset=utf-8"),
            });
          }
        }
      }

      return new Response(
        JSON.stringify({
          id,
          url: `${origin}/r/${id}`,
          raw_url: `${origin}/r/${id}/raw`,
          json_url: `${origin}/r/${id}/json`,
        }),
        {
          status: 201,
          headers: secHeaders("application/json; charset=utf-8"),
        }
      );
    }

    const match = path.match(/^\/r\/([a-z0-9]{6,16})(?:\/(raw|json))?$/);
    if (request.method === "GET" && match) {
      const [, id, sub] = match;
      const row = await env.DB.prepare(
        "SELECT id, created_at, version, payload, raw_text FROM reports WHERE id = ?"
      )
        .bind(id)
        .first();

      if (!row) {
        return new Response("Report not found", {
          status: 404,
          headers: secHeaders("text/plain; charset=utf-8"),
        });
      }

      if (sub === "raw") {
        return new Response(row.raw_text || row.payload, {
          headers: secHeaders("text/plain; charset=utf-8"),
        });
      }

      if (sub === "json") {
        return new Response(row.payload || "{}", {
          headers: secHeaders("application/json; charset=utf-8"),
        });
      }

      return new Response(renderReport(row, origin), { headers: secHeaders() });
    }

    return new Response("Not found", {
      status: 404,
      headers: secHeaders("text/plain; charset=utf-8"),
    });
  },
};
