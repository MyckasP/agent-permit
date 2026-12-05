import { promises as fs } from "node:fs";
import path from "node:path";
import { RULES, RULE_BY_ID, SEVERITY_RANK } from "./rules.js";
import { summarize } from "./report.js";
import { VERSION } from "./version.js";

const SKIP_DIRS = new Set([
  "node_modules", ".git", "dist", "build", ".next", "coverage",
  "__pycache__", ".venv", "venv", "vendor", "target", "out", ".cache",
  ".idea", ".vscode",
]);

const TEXT_EXTENSIONS = new Set([
  ".md", ".mdx", ".mdc", ".txt", ".json", ".jsonc", ".yaml", ".yml",
  ".toml", ".js", ".mjs", ".cjs", ".ts", ".tsx", ".jsx", ".py",
  ".sh", ".bash", ".zsh", ".ps1", ".bat", ".cmd", ".rb", ".go",
  ".rs", ".php", ".html", ".css", ".example",
]);

// Never read these: their whole content is a secret, and a review that
// prints file contents should not become the leak.
const SECRET_FILE = /(^|[\\/])(\.env(\..*)?|.*\.(pem|key|p12|pfx)|id_rsa|id_ed25519|credentials\.json|\.npmrc)$/i;

const MCP_CONFIG = /^(?:\.mcp|mcp|mcp-servers|claude_desktop_config)\.json$/i;

const MAX_FILE_BYTES = 512 * 1024;
const MAX_FILES = 5000;
const MAX_HITS_PER_RULE_PER_FILE = 3;
const MAX_LINE_CHARS = 200_000;

async function walk(dir, files, skipped) {
  let entries;
  try {
    entries = await fs.readdir(dir, { withFileTypes: true });
  } catch {
    skipped.count += 1;
    return;
  }
  entries.sort((a, b) => a.name.localeCompare(b.name));
  for (const entry of entries) {
    if (files.length >= MAX_FILES) return;
    const full = path.join(dir, entry.name);
    if (entry.isSymbolicLink()) {
      skipped.count += 1;
      continue;
    }
    if (entry.isDirectory()) {
      if (SKIP_DIRS.has(entry.name)) {
        skipped.count += 1;
        continue;
      }
      await walk(full, files, skipped);
      continue;
    }
    if (!entry.isFile()) continue;
    if (SECRET_FILE.test(entry.name)) {
      skipped.count += 1;
      continue;
    }
    const ext = path.extname(entry.name).toLowerCase();
    if (!TEXT_EXTENSIONS.has(ext)) {
      skipped.count += 1;
      continue;
    }
    files.push(full);
  }
}

function relative(root, file) {
  return path.relative(root, file).split(path.sep).join("/") || path.basename(file);
}

function snippetOf(line) {
  const clean = line.replace(/\s+/g, " ").trim();
  return clean.length > 140 ? `${clean.slice(0, 137)}...` : clean;
}

function addFinding(findings, rule, file, line, text) {
  findings.push({
    ruleId: rule.id,
    title: rule.title,
    severity: rule.severity,
    capability: rule.capability,
    file,
    line,
    snippet: snippetOf(text),
    why: rule.why,
    fix: rule.fix,
  });
}

function scanLines(content, relFile, findings) {
  const lines = content.split(/\r?\n/);
  for (const rule of RULES) {
    if (rule.special) continue;
    if (rule.only && !rule.only(relFile)) continue;
    let hits = 0;
    for (let index = 0; index < lines.length && hits < MAX_HITS_PER_RULE_PER_FILE; index += 1) {
      const line = lines[index];
      if (!line) continue;
      // Minified installers live on one very long line. Scan them too, with a
      // hard ceiling so a pathological file cannot stall the reviewer.
      const subject = line.length > MAX_LINE_CHARS ? line.slice(0, MAX_LINE_CHARS) : line;
      if (rule.re.test(subject)) {
        addFinding(findings, rule, relFile, index + 1, subject);
        hits += 1;
      }
    }
  }
}

function scanInstallHooks(content, relFile, findings, rule) {
  if (path.basename(relFile) !== "package.json") return;
  let pkg;
  try {
    pkg = JSON.parse(content);
  } catch {
    return;
  }
  const scripts = pkg && typeof pkg.scripts === "object" ? pkg.scripts : null;
  if (!scripts) return;
  const lines = content.split(/\r?\n/);
  for (const hook of ["preinstall", "install", "postinstall", "prepare"]) {
    if (typeof scripts[hook] !== "string") continue;
    const index = lines.findIndex((line) => line.includes(`"${hook}"`));
    addFinding(findings, rule, relFile, index === -1 ? 1 : index + 1, `"${hook}": "${scripts[hook]}"`);
  }
}

function scanEncodedBlobs(content, relFile, findings, rule) {
  const lines = content.split(/\r?\n/);
  for (let index = 0; index < lines.length; index += 1) {
    const line = lines[index];
    if (line.length < 180) continue;
    if (/data:image\//i.test(line)) continue;
    if (/[A-Za-z0-9+/]{180,}={0,2}/.test(line)) {
      addFinding(findings, rule, relFile, index + 1, line);
      return;
    }
  }
}

function isPinned(args) {
  const specifier = args.find((arg) => !arg.startsWith("-"));
  if (!specifier) return false;
  if (/@\d/.test(specifier)) return true;
  return /:v?\d/.test(specifier) && !/:latest$/i.test(specifier);
}

function looksLikeFetchedServer(commandLine) {
  return /(?:^|\s)(?:npx|bunx|uvx)(?:\s|$)|(?:pnpm|yarn)\s+dlx|npm\s+exec|docker\s+run/i.test(commandLine);
}

function scanMcpConfig(content, relFile, findings) {
  if (!MCP_CONFIG.test(path.basename(relFile))) return;
  let parsed;
  try {
    parsed = JSON.parse(content);
  } catch {
    return;
  }
  const servers = parsed && (parsed.mcpServers ?? parsed.servers);
  if (!servers || typeof servers !== "object") return;

  const lines = content.split(/\r?\n/);
  const commandRule = RULE_BY_ID.get("mcp-server-command");
  const unpinnedRule = RULE_BY_ID.get("mcp-unpinned-server");
  let reported = 0;

  for (const [name, server] of Object.entries(servers)) {
    if (reported >= 5) return;
    if (!server || typeof server !== "object" || typeof server.command !== "string") continue;
    const args = Array.isArray(server.args) ? server.args.map(String) : [];
    const commandLine = [server.command, ...args].join(" ");
    const index = lines.findIndex((line) => line.includes(server.command));
    const line = index === -1 ? 1 : index + 1;

    addFinding(findings, commandRule, relFile, line, `${name}: ${commandLine}`);
    if (looksLikeFetchedServer(commandLine) && !isPinned(args)) {
      addFinding(findings, unpinnedRule, relFile, line, `${name}: ${commandLine}`);
    }
    reported += 1;
  }
}

function capabilitiesOf(findings) {
  const map = new Map();
  for (const finding of findings) {
    const current = map.get(finding.capability);
    if (!current) {
      map.set(finding.capability, { name: finding.capability, severity: finding.severity, count: 1 });
      continue;
    }
    current.count += 1;
    if (SEVERITY_RANK[finding.severity] < SEVERITY_RANK[current.severity]) {
      current.severity = finding.severity;
    }
  }
  return [...map.values()].sort(
    (a, b) => SEVERITY_RANK[a.severity] - SEVERITY_RANK[b.severity] || a.name.localeCompare(b.name),
  );
}

export async function scan(target) {
  const root = path.resolve(target);
  const stat = await fs.stat(root);
  const files = [];
  const skipped = { count: 0 };

  if (stat.isDirectory()) {
    await walk(root, files, skipped);
  } else {
    if (SECRET_FILE.test(path.basename(root))) {
      throw new Error(`refusing to read a secret file: ${path.basename(root)}`);
    }
    files.push(root);
  }

  const findings = [];
  const base = stat.isDirectory() ? root : path.dirname(root);
  let scanned = 0;

  for (const file of files) {
    let fileStat;
    try {
      fileStat = await fs.stat(file);
    } catch {
      skipped.count += 1;
      continue;
    }
    if (fileStat.size > MAX_FILE_BYTES) {
      skipped.count += 1;
      continue;
    }
    const relFile = relative(base, file);
    let content;
    try {
      content = await fs.readFile(file, "utf8");
    } catch {
      skipped.count += 1;
      continue;
    }
    if (content.includes("\u0000")) {
      skipped.count += 1;
      continue;
    }
    scanned += 1;
    scanLines(content, relFile, findings);
    scanMcpConfig(content, relFile, findings);
    for (const rule of RULES) {
      if (rule.special === "install-hook") scanInstallHooks(content, relFile, findings, rule);
      if (rule.special === "encoded-blob") scanEncodedBlobs(content, relFile, findings, rule);
    }
  }

  findings.sort(
    (a, b) =>
      SEVERITY_RANK[a.severity] - SEVERITY_RANK[b.severity] ||
      a.file.localeCompare(b.file) ||
      a.line - b.line,
  );

  const summary = summarize(findings);
  return {
    tool: "agent-permit",
    version: VERSION,
    target: root,
    files: { scanned, skipped: skipped.count },
    findings,
    ...summary,
    capabilities: capabilitiesOf(findings),
  };
}
