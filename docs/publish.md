# Publishing to npm

`@myckasp/agent-permit@0.1.3` is live: <https://www.npmjs.com/package/@myckasp/agent-permit>

The unscoped name `agent-permit` is rejected by the registry: it is too similar to the existing `agentpermit` package. The package publishes under the `@myckasp` scope instead, with public access preset:

```bash
cd C:\Users\Micka\CascadeProjects\agent-permit
npm login
npm publish
```

`package.json` sets `publishConfig.access` to `public`, so no `--access` flag is needed.

Verify a release from a folder that is **not** the package source. Inside the repo, `npx` resolves the local package name and fails with "'agent-permit' is not recognized" because no bin is linked there:

```bash
cd C:\Users\Micka\CascadeProjects
npm view @myckasp/agent-permit version
npx --yes @myckasp/agent-permit@0.1.3 ./agent-permit/examples/risky-skill --quiet
```

The second command should print `F 0/100`. The registry can answer 404 for a few minutes after the first publish while its cache catches up.

## Releasing the next version

1. Bump `version` in `package.json` and `src/version.js` — a test keeps them in sync.
2. `npm test`.
3. Commit, tag `vX.Y.Z`, push.
4. `npm publish`, then run the two checks above.
5. Draft the GitHub release from the tag.

## Social preview

Upload `CascadeProjects/agent-permit-launch/social-preview.png` (1280×640, already rebuilt for the scoped command) in the repository's Settings → Social preview. The image set today is the earlier card, which still shows `npx github:MyckasP/agent-permit`. GitHub exposes no API for this slot, so it is a manual upload.
