# MobiOfficeHQ ERP API docs

API reference for all 118 actions of the MobiOffice ERP `APIServlet`, built with [Mintlify](https://mintlify.com). Each API page has a **Try it** panel that sends a real request to an ERP you choose.

## Contents

| Path | What |
|---|---|
| `index.mdx` | Home page |
| `guides/` | Setup guides: installation, running locally, testing APIs |
| `api-reference/introduction.mdx` | How the servlet, auth and responses work |
| `api-reference/actions/<action>.json` | One OpenAPI spec per ERP action |
| `api-reference/endpoint/<action>.mdx` | The page for each action (points at its spec) |
| `docs.json` | Site config and sidebar navigation |
| `downloads/MobiOfficeHQ-API-Docs-Setup-Guide.pdf` | Printable setup guide: install, run and check |
| `tools/erp-bridge.mjs` | Local bridge so Try it can reach an ERP on your network |
| `tools/check-erp-actions.mjs` | Lists ERP actions that are new, removed or changed compared with the docs |

## Run locally

Requires Node.js 20.17 or later (an LTS version, not 25). From the repository root, where `docs.json` is:

```bash
npm i -g mint && mint dev
# or, without a global install (recommended on Ubuntu/Debian):
corepack pnpm@9 dlx mint@latest dev
```

Open `http://localhost:3000`. If a page shows 404, check that you started it in the folder that contains `docs.json`.

## Test the APIs (Try it)

The ERP sends no CORS headers, so the browser cannot call it directly. Start the bridge, pointing it at your ERP:

```bash
node tools/erp-bridge.mjs --target http://<erp-host>:<port>
```

Then set **baseUrl** in Try it to `http://localhost:8010/erp`. See `guides/testing.mdx` or the PDF for details and troubleshooting. Try it sends real requests: use a test firm.

## Keep the docs in step with the ERP

```bash
node tools/check-erp-actions.mjs --fetch
```

It reads the ERP repository read-only (`git show` on `origin/main`; by default the ERP repo is expected at `../erp`, or pass `--erp <path>`), and lists:

- actions in the ERP with no spec here,
- specs here for actions the ERP no longer has,
- commits to `APIServlet.java` since the docs were last synced (`tools/erp-sync.json`).

After updating the docs, run it with `--mark` to record the new sync point. Changes inside handler methods (`AppAPI.java`) are not detected.

## Publishing

Pushing to `main` deploys to production automatically through the Mintlify GitHub app. There is no staging branch. Pages are also edited in the Mintlify web editor, which commits straight to `main`, so pull before you edit.
