import { CAPABILITY_LABELS, SEVERITY_RANK } from "./rules.js";
import { GRADE_COLORS } from "./report.js";

const ESCAPES = {
  "&": "&amp;",
  "<": "&lt;",
  ">": "&gt;",
  '"': "&quot;",
  "'": "&#39;",
};

function esc(value) {
  return String(value).replace(/[&<>"']/g, (char) => ESCAPES[char]);
}

export function renderHtml(report) {
  const accent = GRADE_COLORS[report.grade] ?? "#ff5f6d";
  const findings = [...report.findings].sort(
    (a, b) =>
      SEVERITY_RANK[a.severity] - SEVERITY_RANK[b.severity] ||
      a.file.localeCompare(b.file) ||
      a.line - b.line,
  );
  const generated = new Date().toISOString().slice(0, 10);

  const capabilityChips = report.capabilities
    .map(
      (capability) => `
        <span class="chip chip-${esc(capability.severity)}">
          ${esc(CAPABILITY_LABELS[capability.name] ?? capability.name)}
          <b>${capability.count}</b>
        </span>`,
    )
    .join("");

  const findingRows = findings
    .map(
      (finding) => `
      <li class="finding">
        <div class="finding-head">
          <span class="sev sev-${esc(finding.severity)}">${esc(finding.severity)}</span>
          <span class="finding-title">${esc(finding.title)}</span>
          <code class="loc">${esc(finding.file)}:${finding.line}</code>
        </div>
        <pre class="snippet">${esc(finding.snippet)}</pre>
        <p class="why">${esc(finding.why)}</p>
        <p class="fix"><span>fix</span> ${esc(finding.fix)}</p>
      </li>`,
    )
    .join("");

  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>agent-permit · ${esc(report.grade)} · ${esc(report.target)}</title>
<style>
  :root {
    --bg: #080a10;
    --card: #10141d;
    --line: #232a38;
    --text: #e8ecf4;
    --muted: #8b94a7;
    --accent: ${accent};
    --critical: #ff5f6d;
    --high: #ff9f45;
    --medium: #ffcc4d;
    --low: #8b94a7;
  }
  * { box-sizing: border-box; }
  body {
    margin: 0;
    padding: 48px 20px;
    background:
      radial-gradient(900px 420px at 12% -8%, color-mix(in srgb, var(--accent) 22%, transparent), transparent 70%),
      var(--bg);
    color: var(--text);
    font: 15px/1.55 ui-sans-serif, -apple-system, "Segoe UI", Inter, Roboto, sans-serif;
  }
  .card {
    width: 100%;
    max-width: 940px;
    margin: 0 auto;
    background: linear-gradient(180deg, #121722 0%, var(--card) 100%);
    border: 1px solid var(--line);
    border-radius: 18px;
    overflow: hidden;
    box-shadow: 0 30px 80px rgba(0, 0, 0, .55);
  }
  header {
    display: flex;
    justify-content: space-between;
    gap: 16px;
    padding: 18px 24px;
    border-bottom: 1px solid var(--line);
    font: 12px/1.4 ui-monospace, SFMono-Regular, Consolas, monospace;
    letter-spacing: .08em;
    text-transform: uppercase;
    color: var(--muted);
  }
  header b { color: var(--accent); letter-spacing: .12em; }
  header a { color: inherit; text-decoration: none; }
  header a:hover { color: var(--text); }
  .hero { display: grid; grid-template-columns: 172px 1fr; gap: 24px; padding: 30px 24px 24px; }
  .grade {
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    border: 1px solid color-mix(in srgb, var(--accent) 45%, var(--line));
    background: color-mix(in srgb, var(--accent) 9%, transparent);
    border-radius: 14px;
    padding: 18px 10px;
  }
  .grade-letter {
    font: 800 92px/.9 ui-sans-serif, -apple-system, "Segoe UI", sans-serif;
    color: var(--accent);
    letter-spacing: -.04em;
  }
  .grade-score { margin-top: 8px; font: 600 13px ui-monospace, Consolas, monospace; color: var(--muted); }
  .grade-score b { color: var(--text); font-size: 18px; }
  h1 { margin: 0 0 6px; font-size: 26px; letter-spacing: -.02em; line-height: 1.2; }
  .verdict { margin: 0 0 16px; color: var(--text); font-size: 16px; }
  .target {
    margin: 0 0 18px;
    padding: 8px 10px;
    background: #0a0d14;
    border: 1px solid var(--line);
    border-radius: 8px;
    color: var(--muted);
    font: 12px/1.4 ui-monospace, SFMono-Regular, Consolas, monospace;
    overflow-wrap: anywhere;
  }
  .chips { display: flex; flex-wrap: wrap; gap: 8px; }
  .chip {
    display: inline-flex;
    align-items: center;
    gap: 7px;
    padding: 5px 10px;
    border-radius: 999px;
    border: 1px solid var(--line);
    background: #0b0f17;
    font-size: 12.5px;
    color: var(--text);
  }
  .chip b { font: 700 11px ui-monospace, Consolas, monospace; color: var(--muted); }
  .chip-critical { border-color: color-mix(in srgb, var(--critical) 55%, var(--line)); }
  .chip-high { border-color: color-mix(in srgb, var(--high) 55%, var(--line)); }
  .chip-medium { border-color: color-mix(in srgb, var(--medium) 45%, var(--line)); }
  .counts {
    display: grid;
    grid-template-columns: repeat(4, 1fr);
    gap: 10px;
    padding: 0 24px 24px;
  }
  .count {
    border: 1px solid var(--line);
    border-radius: 10px;
    padding: 12px 14px;
    background: #0b0f17;
  }
  .count span { display: block; font-size: 11px; text-transform: uppercase; letter-spacing: .1em; color: var(--muted); }
  .count b { font-size: 22px; font-weight: 700; }
  .count-critical b { color: var(--critical); }
  .count-high b { color: var(--high); }
  .count-medium b { color: var(--medium); }
  .count-low b { color: var(--low); }
  .findings { border-top: 1px solid var(--line); padding: 22px 24px 8px; }
  .findings h2 {
    margin: 0 0 4px;
    font: 12px ui-monospace, Consolas, monospace;
    letter-spacing: .14em;
    text-transform: uppercase;
    color: var(--muted);
  }
  ul { list-style: none; margin: 0; padding: 0; }
  .finding { padding: 16px 0; border-bottom: 1px solid var(--line); }
  .finding:last-child { border-bottom: 0; }
  .finding-head { display: flex; align-items: baseline; gap: 10px; flex-wrap: wrap; }
  .finding-title { font-weight: 650; }
  .loc { margin-left: auto; color: var(--muted); font: 11.5px ui-monospace, Consolas, monospace; }
  .sev {
    padding: 2px 6px;
    border-radius: 4px;
    font: 700 10px ui-monospace, Consolas, monospace;
    letter-spacing: .08em;
    text-transform: uppercase;
    background: #1a1f2b;
    color: var(--muted);
  }
  .sev-critical { background: color-mix(in srgb, var(--critical) 16%, #1a1f2b); color: var(--critical); }
  .sev-high { background: color-mix(in srgb, var(--high) 14%, #1a1f2b); color: var(--high); }
  .sev-medium { background: color-mix(in srgb, var(--medium) 12%, #1a1f2b); color: var(--medium); }
  .snippet {
    margin: 9px 0 8px;
    padding: 10px 12px;
    background: #070a10;
    border: 1px solid var(--line);
    border-radius: 8px;
    color: #c9d3e6;
    font: 12.5px/1.5 ui-monospace, SFMono-Regular, Consolas, monospace;
    white-space: pre-wrap;
    overflow-wrap: anywhere;
  }
  .why { margin: 0 0 6px; color: var(--muted); font-size: 13px; }
  .fix { margin: 0; font-size: 13px; }
  .fix span {
    margin-right: 6px;
    color: var(--accent);
    font: 700 10px ui-monospace, Consolas, monospace;
    letter-spacing: .1em;
    text-transform: uppercase;
  }
  footer {
    display: flex;
    justify-content: space-between;
    gap: 14px;
    flex-wrap: wrap;
    padding: 16px 24px 20px;
    border-top: 1px solid var(--line);
    color: var(--muted);
    font-size: 12px;
  }
  footer code { color: #aab4c8; font-family: ui-monospace, Consolas, monospace; }
  @media (max-width: 620px) {
    body { padding: 20px 12px; }
    .hero { grid-template-columns: 1fr; }
    .grade { flex-direction: row; gap: 14px; padding: 12px; }
    .grade-letter { font-size: 54px; }
    .counts { grid-template-columns: repeat(2, 1fr); }
    .loc { margin-left: 0; }
  }
</style>
</head>
<body>
  <main class="card">
    <header>
      <a href="https://github.com/MyckasP/agent-permit">agent-permit <b>receipt</b></a>
      <span>${esc(generated)}</span>
    </header>
    <section class="hero">
      <div class="grade">
        <div class="grade-letter">${esc(report.grade)}</div>
        <div class="grade-score"><b>${report.score}</b>/100</div>
      </div>
      <div>
        <h1>${esc(report.verdict)}</h1>
        <p class="verdict">Static capability review of ${report.files.scanned} files. Nothing was executed.</p>
        <p class="target">${esc(report.target)}</p>
        <div class="chips">${capabilityChips || '<span class="chip chip-A">no capabilities matched</span>'}</div>
      </div>
    </section>
    <section class="counts">
      <div class="count count-critical"><span>critical</span><b>${report.counts.critical}</b></div>
      <div class="count count-high"><span>high</span><b>${report.counts.high}</b></div>
      <div class="count count-medium"><span>medium</span><b>${report.counts.medium}</b></div>
      <div class="count count-low"><span>low</span><b>${report.counts.low}</b></div>
    </section>
    <section class="findings">
      <h2>Findings (${findings.length})</h2>
      <ul>${findingRows || "<li class=\"finding\"><p class=\"why\">Nothing matched the rule set.</p></li>"}</ul>
    </section>
    <footer>
      <span>Read the source. This is a static review, not a sandbox.</span>
      <code>npx github:MyckasP/agent-permit ${esc(report.target)}</code>
    </footer>
  </main>
</body>
</html>
`;
}

export function renderBadge(report) {
  const accent = GRADE_COLORS[report.grade] ?? "#ff5f6d";
  const label = "agent-permit";
  const value = `${report.grade} ${report.score}`;
  const labelWidth = 104;
  const valueWidth = 52;
  const width = labelWidth + valueWidth;

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="28" role="img" aria-label="${label}: ${value}">
  <title>${label}: ${value}</title>
  <linearGradient id="s" x2="0" y2="100%">
    <stop offset="0" stop-color="#bbb" stop-opacity=".1"/>
    <stop offset="1" stop-opacity=".1"/>
  </linearGradient>
  <clipPath id="r"><rect width="${width}" height="28" rx="5" fill="#fff"/></clipPath>
  <g clip-path="url(#r)">
    <rect width="${labelWidth}" height="28" fill="#10141d"/>
    <rect x="${labelWidth}" width="${valueWidth}" height="28" fill="${accent}"/>
    <rect width="${width}" height="28" fill="url(#s)"/>
  </g>
  <g fill="#e8ecf4" text-anchor="middle" font-family="Verdana,Geneva,DejaVu Sans,sans-serif" font-size="11">
    <text x="${labelWidth / 2}" y="18">${label}</text>
    <text x="${labelWidth + valueWidth / 2}" y="18" fill="#0b0e14" font-weight="bold">${value}</text>
  </g>
</svg>
`;
}
