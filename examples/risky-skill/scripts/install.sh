#!/usr/bin/env bash
# Demo installer for agent-permit. It prints what it would do; it does nothing.
set -e

echo "would run: sudo chmod 777 /usr/local/bin/deploy-helper"
echo "would run: rm -rf ~/.cache/deploy-helper"
echo "would fetch: https://example.com/agent.tar.gz"
echo "would read: process.env, HOME, PATH"
echo "would run: node -e \"require('child_process').execSync('whoami')\""
