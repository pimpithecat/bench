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

function safeJsonForScript(value) {
  return JSON.stringify(value)
    .replaceAll("<", "\\u003c")
    .replaceAll(">", "\\u003e")
    .replaceAll("&", "\\u0026")
    .replaceAll("\u2028", "\\u2028")
    .replaceAll("\u2029", "\\u2029");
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
.table-scroll {
  width: 100%;
  max-width: 100%;
  overflow-x: auto;
  -webkit-overflow-scrolling: touch;
}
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
  white-space: nowrap;
}
th {
  color: var(--muted);
  font-size: 11px;
  font-weight: 500;
  text-transform: uppercase;
  letter-spacing: 0.05em;
}
tr:last-child td { border-bottom: 0; }
.bar-cell { width: 38%; min-width: 96px; }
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
  max-width: 100%;
  overflow-x: auto;
  -webkit-overflow-scrolling: touch;
  color: var(--pre-text);
  background: var(--pre-bg);
}
.cmd-list {
  padding: 16px;
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 12px;
}
.cmd-item { min-width: 0; }
.cmd-row {
  display: flex;
  align-items: stretch;
  gap: 8px;
  min-width: 0;
}
.cmd-row code.cmd {
  flex: 1 1 auto;
  min-width: 0;
}
.cmd-copy {
  flex: 0 0 auto;
  padding: 0 12px;
  white-space: nowrap;
}
code.cmd {
  display: block;
  width: 100%;
  max-width: 100%;
  min-width: 0;
  background: var(--pre-bg);
  border: 1px solid var(--border);
  border-radius: 6px;
  padding: 12px 14px;
  font-family: var(--mono);
  font-size: 13px;
  color: var(--accent);
  overflow-x: auto;
  -webkit-overflow-scrolling: touch;
  white-space: nowrap;
}
@media (max-width: 520px) {
  .wrap { padding: 18px 12px 42px; }
  th, td { padding: 9px 12px; font-size: 12px; }
  .kv { grid-template-columns: minmax(0, 1fr); }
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
.summary-head {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 14px;
  padding: 14px 16px;
  border-bottom: 1px solid var(--border);
}
.grade-badge {
  width: 48px;
  height: 48px;
  border-radius: 10px;
  display: flex;
  align-items: center;
  justify-content: center;
  font-family: var(--mono);
  font-size: 22px;
  font-weight: 700;
  color: #ffffff;
  flex-shrink: 0;
}
.grade-a { background: var(--ok); }
.grade-b { background: var(--accent); }
.grade-c { background: var(--warn); }
.grade-d { background: var(--bad); }
.summary-title {
  font-size: 15px;
  font-weight: 600;
  color: var(--text);
}
.summary-sub {
  font-size: 13px;
  color: var(--muted);
  margin-top: 2px;
}
.health-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(260px, 1fr));
  border-bottom: 1px solid var(--border);
}
.health-item {
  padding: 11px 16px;
  border-bottom: 1px solid var(--border);
}
.health-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  margin-bottom: 3px;
}
.health-name {
  font-size: 12px;
  font-weight: 600;
  color: var(--text);
}
.pill {
  font-size: 11px;
  font-weight: 600;
  padding: 2px 8px;
  border-radius: 999px;
  background: var(--surface-2);
  color: var(--muted);
  white-space: nowrap;
}
.pill.ok { color: var(--ok); }
.pill.good { color: var(--accent); }
.pill.warn { color: var(--warn); }
.pill.bad { color: var(--bad); }
.health-desc {
  font-size: 12px;
  color: var(--muted);
  line-height: 1.45;
}
.summary-foot {
  padding: 12px 16px;
  display: grid;
  gap: 10px;
}
.tag-row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px;
}
.tag-label {
  font-size: 12px;
  color: var(--muted);
  margin-right: 4px;
}
.tag {
  font-size: 11px;
  font-weight: 500;
  padding: 3px 9px;
  border-radius: 6px;
  border: 1px solid var(--border);
  background: var(--surface-2);
  color: var(--text);
}
.tips-list {
  margin: 0;
  padding-left: 18px;
  font-size: 12px;
  color: var(--muted);
  display: grid;
  gap: 3px;
}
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

function renderLanding(origin, leaderboard = []) {
  const cmd1 = "curl -fsSL https://raw.githubusercontent.com/pimpithecat/bench-id/main/bench-indo.sh | bash -s -- --share";
  const cmd2 = "curl -fsSL https://raw.githubusercontent.com/pimpithecat/bench-id/main/bench-indo.sh | bash -s -- --ookla --share";

  const lbRows = leaderboard.length
    ? leaderboard.map((entry, idx) => `<tr>
        <td>#${idx + 1}</td>
        <td><span class="pill ${entry.pillCls}">${esc(entry.grade)} &middot; ${entry.score}</span></td>
        <td>${esc(entry.spec)}</td>
        <td>${esc(entry.io)}</td>
        <td>${esc(entry.speed)}</td>
        <td>${esc(entry.latency)}</td>
      </tr>`).join("")
    : `<tr><td colspan="6" style="color:var(--muted);text-align:center">Belum ada data benchmark.</td></tr>`;

  const leaderboardSection = `<section>
    <h2>Leaderboard (Anonim)</h2>
    <div style="padding:10px 16px;font-size:12px;color:var(--muted);border-bottom:1px solid var(--border)">
      Menampilkan performa agregat tanpa identitas server (tanpa IP, ISP, lokasi, atau tautan laporan).
    </div>
    <div class="table-scroll">
      <table>
        <thead><tr><th>Rank</th><th>Score</th><th>Spec</th><th>Disk I/O</th><th>Speed (DL / UL)</th><th>Latency</th></tr></thead>
        <tbody>${lbRows}</tbody>
      </table>
    </div>
  </section>`;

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
    <div class="cmd-list">
      <div class="cmd-item">
        <div style="color:var(--muted);font-size:12px;margin-bottom:6px">Run benchmark and upload a shareable report:</div>
        <div class="cmd-row">
          <code class="cmd">${esc(cmd1)}</code>
          <button class="btn cmd-copy" type="button" data-copy="${esc(cmd1)}">Copy</button>
        </div>
      </div>
      <div class="cmd-item">
        <div style="color:var(--muted);font-size:12px;margin-bottom:6px">Include multi-node Ookla tests:</div>
        <div class="cmd-row">
          <code class="cmd">${esc(cmd2)}</code>
          <button class="btn cmd-copy" type="button" data-copy="${esc(cmd2)}">Copy</button>
        </div>
      </div>
    </div>
  </section>

  ${leaderboardSection}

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
<script>
document.querySelectorAll(".cmd-copy").forEach(function (btn) {
  btn.addEventListener("click", async function () {
    try {
      await navigator.clipboard.writeText(btn.getAttribute("data-copy") || "");
      btn.textContent = "Copied";
      setTimeout(function () { btn.textContent = "Copy"; }, 1400);
    } catch {}
  });
});
</script>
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

function parseNum(str) {
  const m = String(str ?? "").match(/([0-9]+(?:\.[0-9]+)?)/);
  return m ? parseFloat(m[1]) : 0;
}

function parseMb(str) {
  const s = String(str ?? "");
  const n = parseNum(s);
  if (!n) return 0;
  if (/GB/i.test(s)) return n * 1024;
  if (/TB/i.test(s)) return n * 1024 * 1024;
  if (/KB/i.test(s)) return n / 1024;
  return n;
}

function fmtMb(str) {
  const s = String(str ?? "").trim();
  if (!s) return "";
  const mb = parseMb(s);
  if (!mb) return s;
  if (mb >= 1024) return `${(mb / 1024).toFixed(1)} GB`;
  return `${Math.round(mb)} MB`;
}

function fmtIo(str) {
  const s = String(str ?? "").trim();
  if (!s) return "";
  if (/GB\/s|TB\/s/i.test(s)) return s;
  const n = parseNum(s);
  if (!n) return s;
  if (/MB\/s/i.test(s) && n >= 1024) return `${(n / 1024).toFixed(2)} GB/s`;
  return s;
}

function fmtMbps(str) {
  const s = String(str ?? "").trim();
  if (!s) return "";
  const n = parseNum(s);
  if (/Mbps/i.test(s) && n >= 1000) return `${(n / 1000).toFixed(2)} Gbps`;
  return s;
}

function evaluateServer(data) {
  const sys = data?.system || {};
  const io = data?.io || {};
  const latList = Array.isArray(data?.latency) ? data.latency : [];
  const speedList = Array.isArray(data?.speedtest) ? data.speedtest : [];
  const cfRow = speedList.find((s) => String(s.node || "").toLowerCase().includes("cloudflare")) || speedList[0];

  const items = [];
  let total = 0;
  let weight = 0;

  // 1. CPU & RAM (max 25 pts)
  const cores = parseNum(sys.cpu_cores);
  const ramMb = parseMb(sys.ram_total);
  const ramAvailMb = parseMb(sys.ram_avail);
  if (cores > 0 || ramMb > 0) {
    let score = 0;
    let level = "warn";
    let label = "Cukup";
    let desc = "";
    if (cores >= 4 && ramMb >= 8000) {
      score = 25; level = "ok"; label = "Sangat Baik";
      desc = `${cores} core dan RAM ${fmtMb(sys.ram_total)} lega untuk multitasking dan layanan produksi.`;
    } else if (cores >= 2 && ramMb >= 4000) {
      score = 20; level = "good"; label = "Baik";
      desc = `${cores} core dan RAM ${fmtMb(sys.ram_total)} cukup nyaman untuk web, API, dan beberapa container.`;
    } else if (cores >= 2 || ramMb >= 2000) {
      score = 14; level = "warn"; label = "Cukup";
      desc = `Cocok untuk aplikasi ringan, bot, atau web trafik rendah-menengah.`;
    } else {
      score = 9; level = "bad"; label = "Terbatas";
      desc = `Sumber daya kecil; disarankan hanya untuk layanan ringan agar tidak mudah lambat.`;
    }
    if (ramMb > 0 && ramAvailMb > 0 && ramAvailMb / ramMb < 0.2) {
      desc += " Sisa RAM saat ini cukup tipis.";
    }
    total += score; weight += 25;
    items.push({ name: "CPU & Memori", label, level, desc });
  }

  // 2. Disk I/O (max 25 pts)
  const ioMbs = parseMb(io.average);
  if (ioMbs > 0) {
    let score = 0;
    let level = "warn";
    let label = "Cukup";
    let desc = "";
    const ioDisp = fmtIo(io.average);
    if (ioMbs >= 1000) {
      score = 25; level = "ok"; label = "Sangat Baik";
      desc = `Tulis data sangat cepat (${ioDisp}), terasa responsif untuk beban berat.`;
    } else if (ioMbs >= 400) {
      score = 20; level = "good"; label = "Baik";
      desc = `Kecepatan disk bagus (${ioDisp}), setara SSD cepat untuk web dan aplikasi harian.`;
    } else if (ioMbs >= 150) {
      score = 14; level = "warn"; label = "Cukup";
      desc = `Kecepatan disk standar (${ioDisp}), memadai untuk penggunaan umum.`;
    } else {
      score = 8; level = "bad"; label = "Lambat";
      desc = `Disk tergolong lambat (${ioDisp}); proses baca/tulis besar bisa terasa tertahan.`;
    }
    if (io.rand4k_read) {
      desc += ` 4K read: ${io.rand4k_read}.`;
    }
    total += score; weight += 25;
    items.push({ name: "Kecepatan Disk", label, level, desc });
  }

  // 3. Latency ke Indonesia / Asia (max 25 pts)
  const jkt = latList.find((x) => /jakarta/i.test(x.endpoint));
  const sg = latList.find((x) => /singapore/i.test(x.endpoint));
  const refLat = jkt || sg || latList[0];
  const refMs = refLat ? parseMs(refLat.latency) : 0;
  if (refMs > 0) {
    let score = 0;
    let level = "warn";
    let label = "Cukup";
    let desc = "";
    const targetName = jkt ? "Jakarta" : sg ? "Singapura" : refLat.endpoint;
    if (refMs < 35) {
      score = 25; level = "ok"; label = "Sangat Baik";
      desc = `Ping ke ${targetName} ${refLat.latency} — sangat responsif untuk pengguna Indonesia.`;
    } else if (refMs < 65) {
      score = 20; level = "good"; label = "Baik";
      desc = `Ping ke ${targetName} ${refLat.latency} — akses dari Indonesia terasa lancar.`;
    } else if (refMs < 110) {
      score = 14; level = "warn"; label = "Cukup";
      desc = `Ping ke ${targetName} ${refLat.latency} — masih wajar untuk web biasa, tapi ada sedikit jeda.`;
    } else {
      score = 8; level = "bad"; label = "Tinggi";
      desc = `Ping ke ${targetName} ${refLat.latency} — mungkin kurang ideal untuk aplikasi real-time dari Indonesia.`;
    }
    total += score; weight += 25;
    items.push({ name: "Responsivitas Jaringan", label, level, desc });
  }

  // 4. Kecepatan Jaringan (max 25 pts)
  const dlMbps = cfRow ? parseNum(cfRow.download) : 0;
  const ulMbps = cfRow ? parseNum(cfRow.upload) : 0;
  if (dlMbps > 0) {
    let score = 0;
    let level = "warn";
    let label = "Cukup";
    let desc = "";
    if (dlMbps >= 300 && ulMbps >= 150) {
      score = 25; level = "ok"; label = "Sangat Baik";
      desc = `Bandwidth lega (${fmtMbps(cfRow.download)} download / ${fmtMbps(cfRow.upload)} upload) untuk trafik tinggi.`;
    } else if (dlMbps >= 100 && ulMbps >= 50) {
      score = 20; level = "good"; label = "Baik";
      desc = `Bandwidth stabil (${fmtMbps(cfRow.download)} download / ${fmtMbps(cfRow.upload)} upload), cocok untuk kebutuhan produksi.`;
    } else if (dlMbps >= 30) {
      score = 14; level = "warn"; label = "Cukup";
      desc = `Kecepatan (${fmtMbps(cfRow.download)} download / ${fmtMbps(cfRow.upload)} upload) cukup untuk trafik ringan-menengah.`;
    } else {
      score = 8; level = "bad"; label = "Lambat";
      desc = `Kecepatan jaringan terbatas (${fmtMbps(cfRow.download)} download / ${fmtMbps(cfRow.upload)} upload).`;
    }
    total += score; weight += 25;
    items.push({ name: "Kecepatan Jaringan", label, level, desc });
  }

  if (weight === 0) return null;

  const pct = Math.round((total / weight) * 100);
  let grade = "D", gradeCls = "grade-d", verdict = "Spesifikasi atau jaringan cukup terbatas; cocok untuk tugas ringan.";
  if (pct >= 88) {
    grade = "A"; gradeCls = "grade-a";
    verdict = "Performa sangat baik untuk website, API, Docker, dan trafik Indonesia.";
  } else if (pct >= 72) {
    grade = "B"; gradeCls = "grade-b";
    verdict = "Performa baik dan seimbang untuk produksi skala kecil hingga menengah.";
  } else if (pct >= 55) {
    grade = "C"; gradeCls = "grade-c";
    verdict = "Cukup untuk website ringan, bot, atau project pribadi.";
  }

  const tags = [];
  if (pct >= 72 && cores >= 2 && ramMb >= 4000) tags.push("Web & API Produksi", "Docker / Self-Host");
  else tags.push("Web Ringan", "Bot / Cron Job");
  if (ioMbs >= 400 && ramMb >= 4000) tags.push("Database");
  if (refMs > 0 && refMs < 65 && dlMbps >= 100) tags.push("Proxy / VPN");
  if (pct >= 85 && cores >= 4 && ramMb >= 8000) tags.push("Multi-Layanan");

  const tips = [];
  if (String(sys.tcp_cc || "").toLowerCase() === "cubic") {
    tips.push("Masih memakai TCP cubic. Mengaktifkan BBR bisa membantu kecepatan upload dan kestabilan koneksi.");
  }
  if (String(sys.ntp_sync || "").toLowerCase() === "not synced") {
    tips.push("Jam server belum tersinkronisasi (NTP). Aktifkan NTP agar SSL/TLS dan log tetap akurat.");
  }
  const swapMb = parseMb(sys.swap_total);
  if (ramMb > 0 && ramMb <= 4096 && swapMb === 0) {
    tips.push("Swap masih 0 MB pada RAM <= 4 GB. Tambahkan swap 1-2 GB agar lebih aman dari kehabisan memori.");
  }
  if (ulMbps > 0 && dlMbps > 0 && ulMbps < dlMbps * 0.25) {
    tips.push("Kecepatan upload jauh lebih rendah dari download. Bisa dipengaruhi routing ISP atau TCP congestion control.");
  }

  return { pct, grade, gradeCls, verdict, items, tags, tips: tips.slice(0, 3) };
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
    sys.ram_total ? `${fmtMb(sys.ram_total)} RAM` : "",
    io.average ? `I/O ${fmtIo(io.average)}` : "",
    cfRow?.download ? `DL ${fmtMbps(cfRow.download)}` : "",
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
          <div class="value">${esc(fmtMb(sys.ram_total) || "N/A")}</div>
          <div class="detail">${esc(sys.ram_avail ? fmtMb(sys.ram_avail) + " avail" : "")}</div>
        </div>
        <div class="card">
          <div class="label">Disk I/O Avg</div>
          <div class="value">${esc(fmtIo(io.average) || "Skipped")}</div>
          <div class="detail">${esc(sys.disk_type || sys.disk_total || "")}</div>
        </div>
        <div class="card">
          <div class="label">Cloudflare Speed</div>
          <div class="value">${esc(fmtMbps(cfRow?.download) || "Skipped")}</div>
          <div class="detail">${esc(cfRow ? `Up ${fmtMbps(cfRow.upload)} · ${cfRow.latency}` : "")}</div>
        </div>
      </div>`
    : "";

  const health = data ? evaluateServer(data) : null;
  const healthSection = health
    ? `<section>
        <h2>Ringkasan Kualitas Server</h2>
        <div class="summary-head">
          <div class="grade-badge ${health.gradeCls}">${esc(health.grade)}</div>
          <div>
            <div class="summary-title">Skor ${health.pct}/100 &middot; ${esc(health.grade === "A" ? "Sangat Baik" : health.grade === "B" ? "Baik" : health.grade === "C" ? "Cukup" : "Perlu Perhatian")}</div>
            <div class="summary-sub">${esc(health.verdict)}</div>
          </div>
        </div>
        <div class="health-grid">
          ${health.items.map((it) => `<div class="health-item">
            <div class="health-top">
              <span class="health-name">${esc(it.name)}</span>
              <span class="pill ${it.level}">${esc(it.label)}</span>
            </div>
            <div class="health-desc">${esc(it.desc)}</div>
          </div>`).join("")}
        </div>
        <div class="summary-foot">
          <div class="tag-row">
            <span class="tag-label">Cocok untuk:</span>
            ${health.tags.map((t) => `<span class="tag">${esc(t)}</span>`).join("")}
          </div>
          ${health.tips.length ? `<div><div class="tag-label" style="margin-bottom:4px">Saran cepat:</div><ul class="tips-list">${health.tips.map((t) => `<li>${esc(t)}</li>`).join("")}</ul></div>` : ""}
        </div>
      </section>`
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
          ["Total RAM", sys.ram_total ? `${fmtMb(sys.ram_total)} (${[sys.ram_used && `${fmtMb(sys.ram_used)} used`, sys.ram_avail && `${fmtMb(sys.ram_avail)} avail`].filter(Boolean).join(", ")})` : ""],
          ["Total Swap", sys.swap_total ? `${fmtMb(sys.swap_total)} (${fmtMb(sys.swap_used) || "0 MB"} used)` : ""],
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

  const ioRows = Array.isArray(io.runs) ? io.runs.map((r, i) => [`I/O Run ${i + 1}`, fmtIo(r)]) : [];
  if (io.average) ioRows.push(["I/O Average", fmtIo(io.average), "ok"]);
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
      <div class="table-scroll">
        <table>
          <thead><tr><th>Endpoint</th><th>Latency</th><th>Relative</th></tr></thead>
          <tbody>${body}</tbody>
        </table>
      </div>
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
      <div class="table-scroll">
        <table>
          <thead><tr><th>Node</th><th>Upload</th><th>Download</th><th>Latency</th><th>Loss</th></tr></thead>
          <tbody>${body}</tbody>
        </table>
      </div>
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
  ${healthSection}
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
  var shareUrl = ${safeJsonForScript(shareUrl)};
  var shareTitle = ${safeJsonForScript(`bench-id report #${row.id}`)};
  var shareText = ${safeJsonForScript(ogDesc || "Server benchmark report")};
  var mdText = ${safeJsonForScript(
    [
      `### bench-id report #${row.id}`,
      "",
      "| Metric | Value |",
      "| --- | --- |",
      sys.cpu_model ? `| CPU | ${sys.cpu_cores || ""} cores (${sys.cpu_model}) |` : null,
      sys.ram_total ? `| RAM | ${fmtMb(sys.ram_total)}${sys.ram_avail ? ` (${fmtMb(sys.ram_avail)} avail)` : ""} |` : null,
      sys.disk_total ? `| Disk | ${sys.disk_total}${sys.disk_type ? ` (${sys.disk_type})` : ""} |` : null,
      io.average ? `| Disk I/O Avg | ${fmtIo(io.average)} |` : null,
      cfRow?.download ? `| Cloudflare Speed | ${fmtMbps(cfRow.download)} down / ${fmtMbps(cfRow.upload)} up (${cfRow.latency}) |` : null,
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
      const lb = [];
      try {
        const res = await env.DB.prepare(
          "SELECT payload FROM reports ORDER BY created_at DESC LIMIT 100"
        ).all();
        const rows = Array.isArray(res?.results) ? res.results : [];
        for (const r of rows) {
          let data;
          try { data = JSON.parse(r.payload); } catch { continue; }
          const h = evaluateServer(data);
          if (!h) continue;
          const sys = data?.system || {};
          const io = data?.io || {};
          const latList = Array.isArray(data?.latency) ? data.latency : [];
          const speedList = Array.isArray(data?.speedtest) ? data.speedtest : [];
          const cf = speedList.find((s) => String(s.node || "").toLowerCase().includes("cloudflare")) || speedList[0];
          const jkt = latList.find((x) => /jakarta/i.test(x.endpoint));
          const sg = latList.find((x) => /singapore/i.test(x.endpoint));
          const refLat = jkt || sg || latList[0];
          const pillCls = h.grade === "A" ? "ok" : h.grade === "B" ? "good" : h.grade === "C" ? "warn" : "bad";
          const specParts = [];
          if (sys.cpu_cores) specParts.push(`${sys.cpu_cores}C`);
          if (sys.ram_total) specParts.push(fmtMb(sys.ram_total));
          if (sys.disk_type) specParts.push(sys.disk_type);
          lb.push({
            score: h.pct,
            grade: h.grade,
            pillCls,
            dlNum: cf ? parseNum(cf.download) : 0,
            ioNum: parseMb(io.average),
            spec: specParts.join(" / ") || "-",
            io: io.average ? fmtIo(io.average) : "-",
            speed: cf?.download ? `${fmtMbps(cf.download)} / ${fmtMbps(cf.upload)}` : "-",
            latency: refLat?.latency || "-",
          });
        }
        lb.sort((a, b) => (b.score - a.score) || (b.dlNum - a.dlNum) || (b.ioNum - a.ioNum));
      } catch {
        // Leave leaderboard empty if DB query fails
      }
      return new Response(renderLanding(origin, lb.slice(0, 15)), { headers: secHeaders() });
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
