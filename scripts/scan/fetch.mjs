// One-off data pull for the launch post: what do the most-starred MCP servers
// tell you to run? Reads READMEs only. Writes scan-result.json next to itself.
import { writeFileSync } from "node:fs";

const token = process.env.GITHUB_TOKEN;
if (!token) {
  console.error("GITHUB_TOKEN is required");
  process.exit(1);
}

const BASE = "https://api.github.com";
const headers = {
  Authorization: `Bearer ${token}`,
  Accept: "application/vnd.github+json",
  "User-Agent": "agent-permit-scan",
};

async function getJson(url) {
  const res = await fetch(url, { headers });
  if (!res.ok) throw new Error(`${res.status} ${url}`);
  return res.json();
}

async function getRawReadme(fullName) {
  const res = await fetch(`${BASE}/repos/${fullName}/readme`, {
    headers: { ...headers, Accept: "application/vnd.github.raw" },
  });
  if (!res.ok) return null;
  const text = await res.text();
  return text.slice(0, 200_000);
}

const STOP = new Set(["no", "not", "the", "and", "or", "a", "an", "install", "run", "it", "this", "that", "is", "if"]);

function cleanToken(raw) {
  return raw.replace(/^[`'"(]+/, "").replace(/[`'"),;]+$/, "");
}

function packagesIn(line) {
  const found = [];
  const re = /\b(?:npx|uvx|bunx|pnpm\s+dlx)\b([^\n`'"|]*)/gi;
  let match;
  while ((match = re.exec(line))) {
    const tokens = match[1].trim().split(/\s+/).filter(Boolean);
    for (const token of tokens) {
      if (token.startsWith("-")) continue;
      const pkg = cleanToken(token);
      if (!pkg || STOP.has(pkg.toLowerCase()) || pkg.includes("$") || pkg.startsWith(".") || pkg.startsWith("/")) break;
      if (!/^[@a-z0-9][\w./@:-]*$/i.test(pkg)) break;
      if (pkg.startsWith("http")) break;
      found.push(pkg);
      break;
    }
  }
  return found;
}

function isPinned(pkg) {
  if (pkg.includes("@latest")) return false;
  if (pkg.startsWith("github:") || pkg.startsWith("git+")) return false;
  return pkg.lastIndexOf("@") > 0 || /@\d/.test(pkg);
}

const CURL_BASH = /(?:curl|wget)\b[^\n]{0,200}\|\s*(?:sudo\s+)?(?:bash|sh|zsh)\b|\b(?:iwr|Invoke-WebRequest)\b[^\n]{0,200}\|\s*(?:iex|Invoke-Expression)/i;
const CRED = /\b(?:GITHUB|GH|GITLAB|API|ACCESS|AUTH|SECRET|CLIENT|PERSONAL|OPENAI|ANTHROPIC)_?(?:TOKEN|KEY|PAT|SECRET)\b/;

function analyse(text) {
  const unpinned = new Set();
  const pinned = new Set();
  const latest = new Set();
  let curlBash = null;
  let creds = null;

  for (const line of text.split(/\r?\n/)) {
    for (const pkg of packagesIn(line)) {
      if (pkg.includes("@latest")) latest.add(pkg);
      if (isPinned(pkg)) pinned.add(pkg);
      else unpinned.add(pkg);
    }
    if (!curlBash && CURL_BASH.test(line)) curlBash = line.trim().slice(0, 160);
    if (!creds && CRED.test(line)) creds = line.trim().slice(0, 160);
  }

  return {
    unpinned: [...unpinned],
    pinned: [...pinned],
    latest: [...latest],
    curlBash,
    creds,
  };
}

async function mapLimit(items, limit, worker) {
  const results = new Array(items.length);
  let index = 0;
  await Promise.all(
    Array.from({ length: limit }, async () => {
      while (index < items.length) {
        const current = index++;
        results[current] = await worker(items[current], current);
      }
    }),
  );
  return results;
}

const search = await getJson(
  `${BASE}/search/repositories?q=topic:mcp-server&sort=stars&order=desc&per_page=40`,
);
const repos = search.items;

const rows = await mapLimit(repos, 5, async (repo, i) => {
  let readme = null;
  try {
    readme = await getRawReadme(repo.full_name);
  } catch (error) {
    console.error(`readme failed: ${repo.full_name}: ${error.message}`);
  }
  const result = readme ? analyse(readme) : { unpinned: [], pinned: [], latest: [], curlBash: null, creds: null };
  console.log(
    `${String(i + 1).padStart(2)}. ${repo.full_name} | stars:${repo.stargazers_count} | unpinned:${result.unpinned.length} | latest:${result.latest.length} | curl:${result.curlBash ? 1 : 0} | cred:${result.creds ? 1 : 0}`,
  );
  return {
    rank: i + 1,
    repo: repo.full_name,
    stars: repo.stargazers_count,
    language: repo.language,
    description: repo.description,
    readme: Boolean(readme),
    ...result,
  };
});

writeFileSync(new URL("./scan-result.json", import.meta.url), JSON.stringify(rows, null, 2));

const withReadme = rows.filter((row) => row.readme);
const withInstall = withReadme.filter((row) => row.unpinned.length + row.pinned.length > 0);
const onlyUnpinned = withInstall.filter((row) => row.unpinned.length > 0 && row.pinned.length === 0);
const anyUnpinned = withReadme.filter((row) => row.unpinned.length > 0);
const latest = withReadme.filter((row) => row.latest.length > 0);
const curl = withReadme.filter((row) => row.curlBash);
const creds = withReadme.filter((row) => row.creds);

console.log("\n--- summary ---");
console.log(`repos: ${rows.length} (readme: ${withReadme.length})`);
console.log(`document an npx/uvx/bunx install: ${withInstall.length}`);
console.log(`of those, only unpinned packages: ${onlyUnpinned.length}`);
console.log(`any unpinned package: ${anyUnpinned.length}`);
console.log(`use @latest: ${latest.length}`);
console.log(`curl | shell: ${curl.length}`);
console.log(`mentions a token/secret: ${creds.length}`);
