# Publishing to npm

The unscoped name `agent-permit` is rejected by the registry: it is too similar to the existing `agentpermit` package. The package publishes under the `@myckasp` scope instead, with public access preset:

```bash
cd C:\Users\Micka\CascadeProjects\agent-permit
npm login
npm publish
```

`package.json` sets `publishConfig.access` to `public`, so no `--access` flag is needed.

Verify the published package before announcing it:

```bash
npm view @myckasp/agent-permit version
npx --yes @myckasp/agent-permit@0.1.3 ./examples/risky-skill --quiet
```

The second command should print `F  0/100`.

## After the first publish

The repository README, profile README, Pages site, CLI help and receipt footer already use `npx @myckasp/agent-permit`. Two things left:

1. If the GitHub release body for `v0.1.3` still shows `npx github:MyckasP/agent-permit`, edit it in the release UI.
2. Re-render `CascadeProjects/agent-permit-launch/social-card.html` at 1280×640 and re-upload `social-preview.png` in the repository's Settings → Social preview.
