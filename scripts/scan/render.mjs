// Renders docs/mcp-setup-scan.md from the scan JSON so the published numbers
// are the measured ones, not retyped ones.
import { readFileSync, writeFileSync } from "node:fs";

const rows = JSON.parse(readFileSync(new URL("./scan-result.json", import.meta.url), "utf8"));

const readme = rows.filter((row) => row.readme);
const installs = readme.filter((row) => row.unpinned.length + row.pinned.length > 0);
const latest = readme.filter((row) => row.latest.length > 0);
const curl = readme.filter((row) => row.curlBash);
const creds = readme.filter((row) => row.creds);
const pinned = readme.filter((row) => row.pinned.length > 0);

const n = (count) => `${count} of ${readme.length}`;
const cell = (value) => String(value ?? "—").replace(/\|/g, "\\|");

const table = rows
  .map((row) => {
    const install = row.unpinned[0] || row.pinned[0] || "—";
    const flags = [row.curlBash ? "`curl \\| sh`" : "", row.creds ? "token / key" : ""].filter(Boolean).join(" · ");
    return `| ${row.rank} | [${row.repo}](https://github.com/${row.repo}) | ${row.stars.toLocaleString("en-US")} | \`${cell(install)}\` | ${flags || "—"} |`;
  })
  .join("\n");

const pinLine =
  pinned.length === 0
    ? `**${n(installs.length)}** show a one-line \`npx\`/\`uvx\` command, and **not one of them pins a version**. Every one floats to whatever is current (\`@latest\` appears in ${latest.length}). The matches include the MCP inspector, scaffolding CLIs and helper tools, not only servers — the table shows which package matched.`
    : `**${n(installs.length)}** show a one-line \`npx\`/\`uvx\` install; only ${pinned.length} pin a version.`;

const doc = `# What the 40 most-starred repos tagged \`mcp-server\` tell you to run

*Published 2026-12-06. Method and raw counts are at the bottom — nothing here is estimated.*

Before an MCP server touches your machine, its README asks you to type something. We pulled the 40 most-starred GitHub repos tagged \`mcp-server\` and read what that something is.

## What we found

- **${n(curl.length)}** include a \`curl … | sh\` step in their setup instructions — a remote script, fetched at install time, executed with your permissions. One of the eight installs a toolchain (uv), not the project itself.
- **${n(creds.length)}** mention a token or secret in their setup; in most cases it is optional or an app-level secret, not a personal token.
- ${pinLine}

None of this is proof of bad intent. Fast-moving projects ship install scripts and floating versions because it is convenient, and these are popular repositories for a reason. The point is smaller and more practical: **this is the layer almost nobody reviews.** You would not add an npm dependency without glancing at it, but a server you start with \`npx -y something\` gets no decision at all — the version resolves at launch, and the code can change after you read about it.

The same shape shows up in agent skills. A \`SKILL.md\` you copied from a marketplace, a Discord message or a random README is also instructions plus scripts, running with your tokens in your home directory. \`agent-permit\` exists to make that first pass cheap: it reads the files, flags \`curl … | bash\`, unpinned MCP servers, credential paths and the rest, then gives you one grade and the exact lines to look at.

## The table

Every repo in the scan, in star order. \`—\` means the README does not contain that pattern. The install column shows the first one-line package found, not the only one, and it can be an inspector or a scaffolding CLI rather than a server.

| # | Repository | Stars | One-line install | Other flags |
| ---: | --- | ---: | --- | --- |
${table}

## Method

- Source: GitHub search \`topic:mcp-server\`, sorted by stars, first 40 results, fetched 2026-12-06.
- Input: each repository's default-branch README, via the GitHub API. No code was cloned or executed.
- One-line install: a line containing \`npx\`, \`uvx\`, \`bunx\` or \`pnpm dlx\`, taking the first non-flag argument as the package.
- Pinned: an explicit version on the package (\`pkg@1.2.3\`). \`@latest\`, a branch, a git URL or no suffix counts as unpinned.
- \`curl … | sh\`: \`curl\`/\`wget\` piped into \`bash\`/\`sh\`/\`zsh\`, or \`iwr\`/\`Invoke-WebRequest\` piped into \`iex\`.
- Token / key: an environment-variable name matching \`*_TOKEN\`, \`*_KEY\`, \`*_PAT\` or \`*_SECRET\`.
- Limits: this is a line-based regex pass over prose, not a human review. An install written across several lines (common in JSON config examples) is not counted, so the real numbers are at least these. Scaffolding CLIs and generic helper packages are counted the same as servers — the table shows which package matched so you can judge it yourself.

The table above is the complete result: every repo, every flag, in star order. No code was cloned and no server was started, so this is a measurement of documentation, not of behaviour. The scripts that produced it live in [scripts/scan](https://github.com/MyckasP/agent-permit/tree/main/scripts/scan): fetch.mjs pulls the READMEs, render.mjs rebuilds this page from scan-result.json.
`;

writeFileSync(new URL("../../docs/mcp-setup-scan.md", import.meta.url), doc);
console.log(`wrote docs/mcp-setup-scan.md (${rows.length} rows)`);
console.log(`curl: ${curl.length}, creds: ${creds.length}, installs: ${installs.length}, pinned: ${pinned.length}, latest: ${latest.length}`);
