# Publishing to npm

`@myckasp/agent-permit@0.1.3` is live: <https://www.npmjs.com/package/@myckasp/agent-permit>

The unscoped name `agent-permit` is rejected by the registry: it is too similar to the existing `agentpermit` package. The package publishes under the `@myckasp` scope instead, with public access preset:

```bash
cd path/to/agent-permit
npm login
npm publish
```

`package.json` sets `publishConfig.access` to `public`, so no `--access` flag is needed.

Verify the release from the folder that contains the clone. Inside the clone, `npx` resolves the local package name and fails with "'agent-permit' is not recognized" because no bin is linked there:

```bash
cd ..
npm view @myckasp/agent-permit version
npx --yes @myckasp/agent-permit@0.1.3 ./agent-permit/examples/risky-skill --quiet
```

The `npx` line should print `F 0/100`. The registry can answer 404 for a few minutes after a first publish while it propagates.

## Social preview

Upload the rebuilt 1280×640 card from the launch kit in the repository's Settings → Social preview. The image currently set is the earlier card, which still shows `npx github:MyckasP/agent-permit`. GitHub exposes no API for this slot, so it is a manual upload.
