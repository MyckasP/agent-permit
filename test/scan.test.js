import test from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { promises as fs } from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { scan } from "../src/scan.js";
import { renderHtml, renderBadge } from "../src/html.js";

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
