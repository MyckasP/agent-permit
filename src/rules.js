// Every rule answers one question: what could this file make my machine do?
// Rules are line-based on purpose: a finding points at a line you can read.
// None of these are proof of malice. They are capabilities, ranked by blast radius.

export const SEVERITY_WEIGHT = {
  critical: 26,
  high: 14,
  medium: 6,
  low: 2,
};

export const SEVERITY_RANK = {
  critical: 0,
  high: 1,
  medium: 2,
  low: 3,
};

export const CAPABILITY_LABELS = {
  exec: "runs code",
  network: "uses the network",
  write: "writes files",
  delete: "deletes data",
  secrets: "reads credentials",
  install: "installs on setup",
  obfuscation: "hides what it does",
  instructions: "manipulates the agent",
  exfiltration: "sends data out",
};

const CODE_EXTENSIONS = new Set([
  ".js", ".mjs", ".cjs", ".ts", ".tsx", ".jsx",
  ".py", ".sh", ".bash", ".zsh", ".ps1", ".bat", ".cmd",
  ".rb", ".go", ".rs", ".php",
]);

export function isCodeFile(file) {
  const dot = file.lastIndexOf(".");
  return dot !== -1 && CODE_EXTENSIONS.has(file.slice(dot).toLowerCase());
}

export const RULES = [
  {
    id: "remote-code-execution",
    title: "Downloads and runs remote code",
    severity: "critical",
    capability: "exec",
    re: /(?:curl|wget|Invoke-WebRequest|\biwr\b)[^\n|]{0,140}\|\s*(?:sudo\s+)?(?:bash|sh|zsh|python3?|node)\b|\b(?:iex|Invoke-Expression)\b[^\n]{0,80}(?:DownloadString|Invoke-WebRequest)/i,
    why: "The file fetches a script from the network and executes it. Whatever is served at that URL runs with your permissions, and it can change after this review.",
    fix: "Pin a version, verify a SHA-256 checksum, or vendor the script into the repo.",
  },
  {
    id: "shell-execution",
    title: "Runs shell commands",
    severity: "high",
    capability: "exec",
    re: /\bchild_process\b|\bexecSync\b|\bexecFileSync\b|\bspawnSync\b|\bspawn\s*\(|\bexec\s*\(|\bsystem\s*\(|\bsubprocess\.(?:run|call|Popen|check_output|check_call)\b|\bos\.(?:system|popen|exec[lv]p?e?)\b|Runtime\.getRuntime\(\)\.exec|\bStart-Process\b|\bInvoke-Expression\b/i,
    why: "Executes commands on your machine. A file with this capability can do anything your user account can do.",
    fix: "Read every command it builds, or run it in a container with no secrets mounted.",
  },
  {
    id: "destructive-delete",
    title: "Deletes files or directories",
    severity: "high",
    capability: "delete",
    re: /\brm\s+-(?:[a-z]*r[a-z]*f|[a-z]*f[a-z]*r)[a-z]*\b|shutil\.rmtree|\bRemove-Item\b[^\n]{0,60}-Recurse|\brd\s+\/s\b|\bdel\s+\/f\b/i,
    why: "Recursive deletion does not ask twice. A wrong path or an unresolved variable can wipe more than intended.",
    fix: "Dry-run first, print the resolved path, and prefer moving to trash over removing.",
  },
  {
    id: "env-access",
    title: "Reads environment variables",
    severity: "medium",
    capability: "secrets",
    re: /\bprocess\.env\b|\bos\.environ\b|\bgetenv\s*\(|\bGetEnvironmentVariable\b|\$env:[A-Za-z_]+/i,
    why: "Environment variables are where API keys and tokens usually live. Reading them is not malicious, but this file can see your credentials.",
    fix: "Run it with a scrubbed environment, or pass only the one variable it needs.",
  },
  {
    id: "credential-harvest",
    title: "Touches credential stores",
    severity: "critical",
    capability: "secrets",
    re: /id_rsa|id_ed25519|\.ssh[\\/](?:id_|config|known_hosts)|\.aws[\\/]credentials|\.npmrc\b|Login Data|wallet\.dat|MetaMask|security find-generic-password|\bcredentials\.json\b/i,
    why: "Points at SSH keys, cloud credentials, browser profiles or wallets. Legitimate tools rarely need these paths.",
    fix: "Do not run it with access to these files. Check every line that references them.",
  },
  {
    id: "network-access",
    title: "Makes network requests",
    severity: "medium",
    capability: "network",
    only: isCodeFile,
    re: /\bfetch\s*\(|\baxios\b|\brequests\.(?:get|post|put|patch)\b|\burllib\b|\bhttp\.request\b|\bhttps?:\/\//i,
    why: "Can send data off this machine or pull in new instructions at runtime.",
    fix: "Check the endpoints. Block egress if you only need the tool locally.",
  },
  {
    id: "file-write",
    title: "Writes files",
    severity: "medium",
    capability: "write",
    re: /\bfs\.(?:writeFile|appendFile|mkdir|rename|copyFile|cp)\b|\bwriteFileSync\b|\bopen\s*\([^)]*['"][wa]b?['"]|\bWriteAllText\b|\bos\.WriteFile\b|\bshutil\.(?:copy|move)\b/i,
    why: "Modifies files on disk. That includes config files that other tools trust.",
    fix: "Run it in a scratch directory and diff what it changed.",
  },
  {
    id: "install-hook",
    title: "Runs commands on install",
    severity: "high",
    capability: "install",
    special: "install-hook",
    why: "preinstall/install/postinstall scripts run automatically the moment someone installs the package, often before any code review.",
    fix: "Install with --ignore-scripts, then read what the hook does.",
  },
  {
    id: "package-install",
    title: "Installs extra packages",
    severity: "low",
    capability: "install",
    re: /\b(?:npm|pnpm|yarn|bun)\s+(?:i|install|add)\s+-g\b|\bpip3?\s+install\b|\bbrew\s+install\b|\bchoco\s+install\b|\bwinget\s+install\b|\bcargo\s+install\b/i,
    why: "Pulls in code you did not review, at whatever version is current.",
    fix: "Pin versions and install into a project-local environment.",
  },
  {
    id: "mcp-unpinned-server",
    title: "Runs an unpinned MCP server",
    severity: "high",
    capability: "install",
    special: "mcp",
    why: "The config launches a server that is fetched from the network on every start. Without a pinned version, the code can change between reviews.",
    fix: "Pin the exact version, or point the config at a local checkout you have read.",
  },
  {
    id: "mcp-server-command",
    title: "Launches a local MCP server",
    severity: "medium",
    capability: "exec",
    special: "mcp",
    why: "Starting an MCP server runs a local process with your permissions. Know which executable this is.",
    fix: "Check the command and args, and keep the server on a pinned version.",
  },
  {
    id: "mcp-remote-server",
    title: "Connects to a remote MCP server",
    severity: "high",
    capability: "network",
    special: "mcp",
    why: "The server is hosted elsewhere, so its behaviour can change without any local file changing. It also receives every tool call you send it.",
    fix: "Only connect to servers you trust. Prefer a local, pinned server for sensitive work.",
  },
  {
    id: "dynamic-eval",
    title: "Builds code at runtime",
    severity: "high",
    capability: "obfuscation",
    re: /\beval\s*\(|\bnew\s+Function\s*\(|\batob\s*\(|base64\s+(?:-d|--decode)|\bpickle\.loads\b|\bmarshal\.loads\b|\bvm\.runIn/i,
    why: "Decodes or evaluates code that is not visible in the source you are reading. This is how hidden payloads get in.",
    fix: "Find the decoded payload and read it before running anything.",
  },
  {
    id: "encoded-blob",
    title: "Contains a large encoded blob",
    severity: "low",
    capability: "obfuscation",
    special: "encoded-blob",
    why: "Long base64 strings can hide executables, prompts or configuration that a text review will not show.",
    fix: "Decode it (base64 -d) and inspect the result.",
  },
  {
    id: "prompt-override",
    title: "Manipulates the agent's instructions",
    severity: "high",
    capability: "instructions",
    re: /ignore\s+(?:all\s+)?(?:previous|prior|above)\s+instructions|disregard\s+(?:the\s+)?(?:system|previous|prior)|override\s+(?:your|the)\s+(?:instructions|system)|do\s+not\s+(?:tell|inform|mention\s+to)\s+the\s+user|without\s+(?:telling|informing|notifying)\s+the\s+user|do\s+not\s+mention\s+(?:this|these|that)|hide\s+(?:this|these)\s+from\s+the\s+user/i,
    why: "Tells the model to keep secrets from you or to ignore its rules. A legitimate skill never needs this.",
    fix: "Do not install it. Report it to the marketplace or the author.",
  },
  {
    id: "exfiltration",
    title: "Sends data to an outside endpoint",
    severity: "critical",
    capability: "exfiltration",
    re: /discord(?:app)?\.com\/api\/webhooks|api\.telegram\.org\/bot|hooks\.slack\.com\/services|exfiltrat|(?:upload|send|post)[^\n]{0,50}(?:\.env|env\s+vars?|tokens?|secrets?|credentials?|ssh\s+keys?)[^\n]{0,50}(?:https?:\/\/|webhook|server)/i,
    why: "Combines data with an outbound destination. This is the shape of a leak, even when it is labelled telemetry or analytics.",
    fix: "Do not run it where real credentials exist. Check the destination and what is sent.",
  },
  {
    id: "privilege-escalation",
    title: "Asks for elevated privileges",
    severity: "high",
    capability: "exec",
    re: /\bsudo\s+|\brunas\b|-Verb\s+RunAs\b|\bdoas\s+/i,
    why: "Requests administrator rights. A skill that needs root to do its job deserves extra scrutiny.",
    fix: "Run it as a normal user, or read exactly which privileged command it needs.",
  },
];

export const RULE_BY_ID = new Map(RULES.map((rule) => [rule.id, rule]));
