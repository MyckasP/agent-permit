# What the 40 most-starred repos tagged `mcp-server` tell you to run

*Published 2026-12-06. Method and raw counts are at the bottom — nothing here is estimated.*

Before an MCP server touches your machine, its README asks you to type something. We pulled the 40 most-starred GitHub repos tagged `mcp-server` and read what that something is.

## What we found

- **8 of 40** include a `curl … | sh` step in their setup instructions — a remote script, fetched at install time, executed with your permissions. One of the eight installs a toolchain (uv), not the project itself.
- **4 of 40** mention a token or secret in their setup; in most cases it is optional or an app-level secret, not a personal token.
- **14 of 40** show a one-line `npx`/`uvx` command, and **not one of them pins a version**. Every one floats to whatever is current (`@latest` appears in 4). The matches include the MCP inspector, scaffolding CLIs and helper tools, not only servers — the table shows which package matched.

None of this is proof of bad intent. Fast-moving projects ship install scripts and floating versions because it is convenient, and these are popular repositories for a reason. The point is smaller and more practical: **this is the layer almost nobody reviews.** You would not add an npm dependency without glancing at it, but a server you start with `npx -y something` gets no decision at all — the version resolves at launch, and the code can change after you read about it.

The same shape shows up in agent skills. A `SKILL.md` you copied from a marketplace, a Discord message or a random README is also instructions plus scripts, running with your tokens in your home directory. `agent-permit` exists to make that first pass cheap: it reads the files, flags `curl … | bash`, unpinned MCP servers, credential paths and the rest, then gives you one grade and the exact lines to look at.

## The table

Every repo in the scan, in star order. `—` means the README does not contain that pattern. The install column shows the first one-line package found, not the only one, and it can be an inspector or a scaffolding CLI rather than a server.

| # | Repository | Stars | One-line install | Other flags |
| ---: | --- | ---: | --- | --- |
| 1 | [n8n-io/n8n](https://github.com/n8n-io/n8n) | 213,284 | `—` | `curl \| sh` |
| 2 | [google-gemini/gemini-cli](https://github.com/google-gemini/gemini-cli) | 109,687 | `@google/gemini-cli` | — |
| 3 | [D4Vinci/Scrapling](https://github.com/D4Vinci/Scrapling) | 108,256 | `—` | — |
| 4 | [koala73/worldmonitor](https://github.com/koala73/worldmonitor) | 91,545 | `worldmonitor` | `curl \| sh` |
| 5 | [ruvnet/ruflo](https://github.com/ruvnet/ruflo) | 82,928 | `ruflo@latest` | `curl \| sh` |
| 6 | [upstash/context7](https://github.com/upstash/context7) | 65,974 | `ctx7` | — |
| 7 | [sansan0/TrendRadar](https://github.com/sansan0/TrendRadar) | 64,123 | `@modelcontextprotocol/inspector` | `curl \| sh` |
| 8 | [ChromeDevTools/chrome-devtools-mcp](https://github.com/ChromeDevTools/chrome-devtools-mcp) | 61,205 | `—` | — |
| 9 | [DeusData/codebase-memory-mcp](https://github.com/DeusData/codebase-memory-mcp) | 49,688 | `—` | `curl \| sh` |
| 10 | [reactive-resume/reactive-resume](https://github.com/reactive-resume/reactive-resume) | 46,404 | `—` | token / key |
| 11 | [bytedance/UI-TARS-desktop](https://github.com/bytedance/UI-TARS-desktop) | 39,610 | `@agent-tars/cli@latest` | — |
| 12 | [DayuanJiang/next-ai-draw-io](https://github.com/DayuanJiang/next-ai-draw-io) | 37,379 | `@next-ai-drawio/mcp-server@latest` | — |
| 13 | [github/github-mcp-server](https://github.com/github/github-mcp-server) | 35,017 | `—` | token / key |
| 14 | [mksglu/context-mode](https://github.com/mksglu/context-mode) | 34,892 | `@context-mode/cli` | — |
| 15 | [oraios/serena](https://github.com/oraios/serena) | 31,997 | `—` | — |
| 16 | [assafelovic/gpt-researcher](https://github.com/assafelovic/gpt-researcher) | 31,081 | `skills` | token / key |
| 17 | [yikart/AiToEarn](https://github.com/yikart/AiToEarn) | 29,090 | `—` | — |
| 18 | [pascalorg/editor](https://github.com/pascalorg/editor) | 26,027 | `@pascal-app/cli` | — |
| 19 | [activepieces/activepieces](https://github.com/activepieces/activepieces) | 25,914 | `—` | — |
| 20 | [modelcontextprotocol/python-sdk](https://github.com/modelcontextprotocol/python-sdk) | 25,076 | `—` | — |
| 21 | [xerj-org/xerj](https://github.com/xerj-org/xerj) | 25,060 | `—` | `curl \| sh` |
| 22 | [czlonkowski/n8n-mcp](https://github.com/czlonkowski/n8n-mcp) | 23,353 | `—` | — |
| 23 | [1Panel-dev/MaxKB](https://github.com/1Panel-dev/MaxKB) | 23,259 | `—` | — |
| 24 | [zhouxiaoka/autoclip](https://github.com/zhouxiaoka/autoclip) | 22,519 | `autoclip-mcp` | — |
| 25 | [Evil0ctal/Douyin_TikTok_Download_API](https://github.com/Evil0ctal/Douyin_TikTok_Download_API) | 21,770 | `—` | — |
| 26 | [modelscope/FunASR](https://github.com/modelscope/FunASR) | 21,227 | `—` | — |
| 27 | [wanshuiyin/Auto-claude-code-research-in-sleep](https://github.com/wanshuiyin/Auto-claude-code-research-in-sleep) | 20,495 | `—` | — |
| 28 | [rocketride-org/rocketride-server](https://github.com/rocketride-org/rocketride-server) | 19,918 | `—` | — |
| 29 | [apify/apify-mcp-server](https://github.com/apify/apify-mcp-server) | 19,500 | `@apify/actors-mcp-server` | — |
| 30 | [nukeop/nuclear](https://github.com/nukeop/nuclear) | 19,102 | `—` | — |
| 31 | [microsoft/mcp-for-beginners](https://github.com/microsoft/mcp-for-beginners) | 17,806 | `—` | — |
| 32 | [xpzouying/xiaohongshu-mcp](https://github.com/xpzouying/xiaohongshu-mcp) | 17,501 | `@modelcontextprotocol/inspector` | token / key |
| 33 | [MODSetter/SurfSense](https://github.com/MODSetter/SurfSense) | 17,401 | `—` | `curl \| sh` |
| 34 | [triggerdotdev/trigger.dev](https://github.com/triggerdotdev/trigger.dev) | 16,902 | `—` | — |
| 35 | [budtmo/docker-android](https://github.com/budtmo/docker-android) | 16,252 | `—` | — |
| 36 | [liketrek/TREK](https://github.com/liketrek/TREK) | 16,147 | `—` | — |
| 37 | [open-metadata/OpenMetadata](https://github.com/open-metadata/OpenMetadata) | 15,966 | `—` | — |
| 38 | [spree/spree](https://github.com/spree/spree) | 15,876 | `create-spree-app@latest` | — |
| 39 | [yusufkaraaslan/Skill_Seekers](https://github.com/yusufkaraaslan/Skill_Seekers) | 15,416 | `—` | — |
| 40 | [tonhowtf/omniget](https://github.com/tonhowtf/omniget) | 14,859 | `—` | `curl \| sh` |

## Method

- Source: GitHub search `topic:mcp-server`, sorted by stars, first 40 results, fetched 2026-12-06.
- Input: each repository's default-branch README, via the GitHub API. No code was cloned or executed.
- One-line install: a line containing `npx`, `uvx`, `bunx` or `pnpm dlx`, taking the first non-flag argument as the package.
- Pinned: an explicit version on the package (`pkg@1.2.3`). `@latest`, a branch, a git URL or no suffix counts as unpinned.
- `curl … | sh`: `curl`/`wget` piped into `bash`/`sh`/`zsh`, or `iwr`/`Invoke-WebRequest` piped into `iex`.
- Token / key: an environment-variable name matching `*_TOKEN`, `*_KEY`, `*_PAT` or `*_SECRET`.
- Limits: this is a line-based regex pass over prose, not a human review. An install written across several lines (common in JSON config examples) is not counted, so the real numbers are at least these. Scaffolding CLIs and generic helper packages are counted the same as servers — the table shows which package matched so you can judge it yourself.

The table above is the complete result: every repo, every flag, in star order. No code was cloned and no server was started, so this is a measurement of documentation, not of behaviour. The scripts that produced it live in [scripts/scan](https://github.com/MyckasP/agent-permit/tree/main/scripts/scan): fetch.mjs pulls the READMEs, render.mjs rebuilds this page from scan-result.json.
