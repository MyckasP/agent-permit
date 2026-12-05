import { RULES, SEVERITY_WEIGHT, SEVERITY_RANK, CAPABILITY_LABELS } from "./rules.js";

export { RULES };

export const GRADE_COLORS = {
  A: "#3ddc97",
  B: "#9be15d",
  C: "#ffcc4d",
  D: "#ff9f45",
  F: "#ff5f6d",
};

export const VERDICTS = {
  A: "No risky capabilities found. Read the source anyway.",
  B: "Mostly harmless. Skim the flagged lines before you install.",
  C: "Review the flagged lines before you install this.",
  D: "High risk. Only run this in a sandbox with no credentials.",
  F: "Do not install this blindly. Treat it as untrusted code.",
};

const SEVERITY_LABEL = {
  critical: "CRIT",
  high: "HIGH",
  medium: "MED",
  low: "LOW",
};

export function summarize(findings) {
  const counts = { critical: 0, high: 0, medium: 0, low: 0 };
  const byRule = new Map();

  for (const finding of findings) {
    counts[finding.severity] += 1;
    const entry = byRule.get(finding.ruleId) ?? {
      severity: finding.severity,
      files: new Set(),
    };
    entry.files.add(finding.file);
    byRule.set(finding.ruleId, entry);
  }

  let penalty = 0;
  for (const entry of byRule.values()) {
    const weight = SEVERITY_WEIGHT[entry.severity] ?? 0;
    const spread = Math.min(0.5, (entry.files.size - 1) * 0.15);
    penalty += weight * (1 + spread);
  }

  const score = Math.max(0, Math.min(100, Math.round(100 - penalty)));
  const grade = score >= 90 ? "A" : score >= 80 ? "B" : score >= 70 ? "C" : score >= 55 ? "D" : "F";

  return {
    score,
    grade,
    counts,
    verdict: VERDICTS[grade],
    sortedFindings: [...findings].sort(
      (a, b) =>
        SEVERITY_RANK[a.severity] - SEVERITY_RANK[b.severity] ||
        a.file.localeCompare(b.file) ||
        a.line - b.line,
    ),
  };
}

function paint(text, code, enabled) {
  return enabled ? `\u001b[${code}m${text}\u001b[0m` : text;
}

const SEVERITY_COLOR = {
  critical: "41;97",
  high: "31",
  medium: "33",
  low: "90",
};

const GRADE_COLOR_ANSI = {
  A: "32",
  B: "32",
  C: "33",
  D: "33",
  F: "31",
};

export function renderTerminal(report, options = {}) {
  const color = options.color === true;
  const max = options.max ?? 8;
  const dim = (text) => paint(text, "2", color);
  const bold = (text) => paint(text, "1", color);
  const out = [];

  out.push("");
  out.push(`  ${bold("agent-permit")} ${dim(`v${report.version}`)} ${dim("· static capability review")}`);
  out.push("");
  out.push(`  ${dim("target ")} ${report.target}`);
  out.push(`  ${dim("scanned")} ${report.files.scanned} files ${dim("·")} ${report.files.skipped} skipped`);
  out.push("");

  const grade = paint(report.grade.padEnd(2), GRADE_COLOR_ANSI[report.grade], color);
  out.push(`  ${bold(grade)} ${bold(`${report.score}/100`)}   ${report.verdict}`);
  out.push("");

  if (report.capabilities.length > 0) {
    const labels = report.capabilities
      .map((capability) => {
        const label = CAPABILITY_LABELS[capability.name] ?? capability.name;
        return paint(label, SEVERITY_COLOR[capability.severity], color);
      })
      .join(dim(" · "));
    out.push(`  ${dim("capabilities")}  ${labels}`);
    out.push("");
  }

  const findings = report.sortedFindings ?? report.findings;
  const shown = findings.slice(0, max);
  out.push(`  ${bold("findings")} ${dim(`(${findings.length})`)}`);
  if (shown.length === 0) {
    out.push(`  ${dim("nothing matched the rule set")}`);
  }
  for (const finding of shown) {
    const tag = SEVERITY_LABEL[finding.severity].padEnd(6);
    out.push("");
    out.push(`  ${paint(tag, SEVERITY_COLOR[finding.severity], color)}${finding.title}`);
    out.push(`        ${dim(`${finding.file}:${finding.line}`)}`);
    out.push(`        ${finding.snippet}`);
  }
  if (findings.length > shown.length) {
    out.push("");
    out.push(`  ${dim(`+${findings.length - shown.length} more, use --max to show all`)}`);
  }

  out.push("");
  out.push(`  ${dim("static review: files were read, never executed. not a sandbox.")}`);
  out.push("");
  return out.join("\n");
}
