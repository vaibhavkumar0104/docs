# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## What this repo is

A Mintlify documentation site, created from the Mintlify starter kit. The MobiOffice-specific content is the **API reference for all 116 actions of the MobiOffice ERP `APIServlet`**, used for browsing and testing the ERP APIs. Everything else (`index.mdx`, `quickstart.mdx`, `development.mdx`, `essentials/`, `ai-tools/`) is still unmodified starter-kit boilerplate.

There is no build, lint, or test step: content is MDX + JSON, rendered by Mintlify.

## Commands

```bash
npm i -g mint   # install the Mintlify CLI (once)
mint dev        # local preview at http://localhost:3000; run from the repo root (where docs.json lives)
mint update     # update the CLI if the dev server misbehaves

# on this machine (system npm is broken, see "Testing"):
corepack pnpm@9 dlx mint@latest dev
```

A page that 404s locally usually means `mint dev` was not run from the folder containing `docs.json`, or the page is not listed in `docs.json` navigation.

## How it fits together

- **`docs.json`** is the single site config (no `api.openapi` key: specs are found per page, see below): theme, colors, logo, navbar, footer, and the **navigation tree** (tabs → groups → pages). A page path in `navigation` is the file path without the `.mdx` extension. A new `.mdx` file does not appear in the sidebar until it is added here.
- **Pages** are `.mdx` files with YAML frontmatter (`title`, `description`, optional `icon`). They use Mintlify built-in components (`<Card>`, `<Columns>`, `<Note>`, `<ResponseField>`, etc.) with no imports.
- **`snippets/`** holds reusable MDX fragments imported into pages.
- **API reference: one OpenAPI spec per ERP action.** `api-reference/actions/<action>.json` holds exactly one operation on `/APIServlet`; `api-reference/endpoint/<action>.mdx` is a stub whose frontmatter names the file: `openapi: '/api-reference/actions/<action>.json POST /APIServlet'`. The file path is required: every spec has the same method+path, and without it Mintlify picks the first spec alphabetically. Mintlify uploads every spec in the repo without a `docs.json` entry. The sidebar ("API reference" tab) groups pages by each spec's single tag; page title = operation `summary`.
- To add or change an action: edit/create its spec and page, keep the `summary` unique, use one of the existing tags, and add the page to the matching tag group in `docs.json`.

### The real API

- Server in every spec: a single `{baseUrl}` variable with placeholder default `https://your-erp-host/erp`; the user types their ERP URL in the playground. Do not put real ERP hostnames or LAN addresses in the specs or pages. ERP source is at `/home/mobioffice/erp` (dispatch in `Educe/src/com/educe/server/APIServlet.java`, mostly → `AppAPI.java`). Changes go in this repo only, never in the ERP repo.
- All 116 actions in `APIServlet` are documented. When the ERP adds or changes an action, diff `APIServlet.java` and re-read the handler.
- Document each action from its handler code, not from what it is meant to do: auth is per action (`validateAndExtractTokenDetails` JWT, `AdminApiAuth` shared secret, inline JWT checks, a JWT in the body, or none — many actions have none); status is 200 unless the servlet branch calls `response.setStatus`; an exception escaping to the servlet gives 200 with an empty body; `proccessResponse` prints `{error?, message?, data?, path?}`.
- The ERP bundles an old org.json (`war/WEB-INF/lib/json.jar`): `put(key, null)` omits the key, Maps/Lists inside print as JSON, null values inside a Map print as `null`, `getString` accepts numbers, and a JSON `null` read with `getString` becomes the text `"null"`.

### Testing (Try it)

- `docs.json` sets `api.playground.proxy: false`, so Try it calls the entered `baseUrl` straight from the browser. Mintlify's proxy (cloud and the local `mint dev` server alike) only allows public `https://` URLs and blocks private ranges (verified in the CLI's `q7` URL check), and no ERP sends CORS headers.
- `tools/erp-bridge.mjs` (Node built-ins only) is the way to test: `node tools/erp-bridge.mjs --target http://<erp-host>:<port>` listens on `127.0.0.1:8010`, forwards to that one ERP, answers CORS preflights and adds CORS + `Access-Control-Allow-Private-Network` headers. Users set baseUrl to `http://localhost:8010/erp`. Verified locally: `mint dev` page → bridge → LAN ERP `ECHO` returned the live 200 body. Not verified: the published https site calling the bridge on localhost.
- The system npm here (Debian package, 9.2.0) reports false `EINTEGRITY` errors on correct tarballs. Run the CLI with `corepack pnpm@9 dlx mint@latest dev` instead (verified working).

## Publishing workflow

- Pushing to `main` deploys to production automatically via the Mintlify GitHub app — there is no staging branch.
- Most history is commits titled "Documentation edits made through Mintlify web editor", i.e. edits are also made in the Mintlify web UI and pushed straight to `main`. **Pull before editing** to avoid conflicts with web-editor changes, especially on `openapi.json`, which is the file edited most often there.
