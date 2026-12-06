# After `npm publish`

The README keeps `npx github:MyckasP/agent-permit` because that command works before the package exists on npm. Once `npm publish` succeeds, these are the places to swap:

1. `README.md` — 3 occurrences of `npx github:MyckasP/agent-permit` → `npx agent-permit` (top command, Install, CI example).
2. `README.md` — `npm install -g github:MyckasP/agent-permit` → `npm install -g agent-permit`.
3. The GitHub release body for `v0.1.3` — the `npx github:` line.
4. `docs/index.html` — the `.cmd` code block.
5. The generated receipt footer — `src/html.js`, then run `npm run demo` to rewrite both `examples/risky-skill.html` and `docs/receipt.html`.

Outside this repo, swap the same command in the profile README (`MyckasP/MyckasP`) and in the launch pack copy. The social card and post copy live in the launch kit; update them there.

Verify the published package before announcing it:

```bash
npm view agent-permit version
npx --yes agent-permit@0.1.3 ./examples/risky-skill --quiet
```

The second command should print `F  0/100`. If it does not, the tarball is missing something the README promises.
