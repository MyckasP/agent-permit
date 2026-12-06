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

The 1280×640 card built for `npx @myckasp/agent-permit` is live in the repository's social preview; the file is committed at [`docs/social-preview.png`](social-preview.png). GitHub exposes no API for this slot, so replacing it again is a manual upload in Settings → Social preview. Check what GitHub actually serves:

```bash
url=$(curl -sL https://github.com/MyckasP/agent-permit \
  | grep -o 'og:image" content="[^"]*' | sed 's/^og:image" content="//')
echo "$url"
curl -sL "$url" | file -
```

The `echo` prints a `repository-images.githubusercontent.com/…` URL and `file` reports `PNG image data, 1280 x 640`. If either differs, or the picture is not the scoped `npx @myckasp/agent-permit` card, upload [`docs/social-preview.png`](social-preview.png) again. Slack, X and Discord keep their own cache of a pasted link, so a re-share can still show an older card even when the repository serves the new one.
