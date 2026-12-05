import { promises as fs } from "node:fs";
import path from "node:path";
import { scan } from "./scan.js";
import { renderTerminal } from "./report.js";
import { renderHtml, renderBadge } from "./html.js";
import { VERSION } from "./version.js";

const SEVERITY_ORDER = ["low", "medium", "high", "critical"];

const HELP = `agent-permit ${VERSION}
Audit what an AI agent skill, MCP server or tool can do before you run it.

Usage
  agent-permit <path> [options]

Options
  --json               print the full report as JSON
  --html <file>        write a shareable HTML receipt
  --badge <file>       write an SVG grade badge
  --max <n>            findings to print (default 8)
  --fail-on <level>    exit 1 on critical|high|medium|low (default: never)
  --no-color           disable ANSI colors
  --quiet              only print the grade line
  -h, --help           show this help
  -v, --version        show the version

Examples
  npx github:MyckasP/agent-permit ./my-skill
  npx github:MyckasP/agent-permit ./my-skill --html receipt.html
  npx github:MyckasP/agent-permit ./my-skill --fail-on high

Every file is read, never executed. Use this as a first pass, not as a sandbox.
`;

function takeValue(argv, index, flag) {
  const value = argv[index + 1];
  if (value === undefined || value.startsWith("-")) {
    throw new Error(`${flag} expects a value`);
  }
  return value;
}

function parseArgs(argv) {
  const options = {
    target: ".",
    json: false,
    html: null,
    badge: null,
    max: 8,
    failOn: null,
    color: process.stdout.isTTY === true && !process.env.NO_COLOR,
    quiet: false,
  };

  for (let index = 0; index < argv.length; index += 1) {
    const arg = argv[index];
    switch (arg) {
      case "--json":
        options.json = true;
        break;
      case "--html":
        options.html = takeValue(argv, index, arg);
        index += 1;
        break;
      case "--badge":
        options.badge = takeValue(argv, index, arg);
        index += 1;
        break;
      case "--max":
        options.max = Number(takeValue(argv, index, arg));
        index += 1;
        break;
      case "--fail-on":
        options.failOn = takeValue(argv, index, arg);
        index += 1;
        break;
      case "--no-color":
        options.color = false;
        break;
      case "--quiet":
        options.quiet = true;
        break;
      default:
        if (arg.startsWith("-")) throw new Error(`unknown option: ${arg}`);
        options.target = arg;
    }
  }

  if (!Number.isFinite(options.max) || options.max < 0) {
    throw new Error("--max expects a number");
  }
  if (options.failOn && !SEVERITY_ORDER.includes(options.failOn)) {
    throw new Error(`--fail-on expects one of: ${SEVERITY_ORDER.join(", ")}`);
  }
  return options;
}

export async function main(argv) {
  if (argv.includes("-h") || argv.includes("--help")) {
    process.stdout.write(HELP);
    return;
  }
  if (argv.includes("-v") || argv.includes("--version")) {
    process.stdout.write(`agent-permit ${VERSION}\n`);
    return;
  }

  const options = parseArgs(argv);
  const report = await scan(options.target);

  if (options.json) {
    process.stdout.write(`${JSON.stringify(report, null, 2)}\n`);
  } else if (options.quiet) {
    process.stdout.write(`${report.grade} ${report.score}/100 ${report.target}\n`);
  } else {
    process.stdout.write(renderTerminal(report, { color: options.color, max: options.max }));
  }

  if (options.html) {
    const file = path.resolve(options.html);
    await fs.writeFile(file, renderHtml(report), "utf8");
    if (!options.json) process.stdout.write(`  report  ${file}\n\n`);
  }
  if (options.badge) {
    const file = path.resolve(options.badge);
    await fs.writeFile(file, renderBadge(report), "utf8");
    if (!options.json) process.stdout.write(`  badge   ${file}\n\n`);
  }

  if (options.failOn) {
    const threshold = SEVERITY_ORDER.indexOf(options.failOn);
    const failed = SEVERITY_ORDER.slice(threshold).some((level) => report.counts[level] > 0);
    if (failed) process.exitCode = 1;
  }
}
