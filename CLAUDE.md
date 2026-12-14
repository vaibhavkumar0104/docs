# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## What this repo is

A Mintlify documentation site for the **API reference of all 118 actions of the MobiOffice ERP `APIServlet`**, used for browsing and testing the ERP APIs. Besides the API reference it has a home page (`index.mdx`), three setup guides (`guides/`) and a printable setup guide (`downloads/MobiOfficeHQ-API-Docs-Setup-Guide.pdf`). The Mintlify starter-kit pages have been removed.

There is no build, lint, or test step: content is MDX + JSON, rendered by Mintlify.

## Commands

```bash
npm i -g mint   # install the Mintlify CLI (once)
mint dev        # local preview at http://localhost:3000; run from the repo root (where docs.json lives)
mint update     # update the CLI if the dev server misbehaves

# on this machine (system npm is broken, see "Testing"):
corepack pnpm@9 dlx mint@latest dev

node tools/check-erp-actions.mjs           # ERP actions vs documented specs (see "The real API")
node tools/check-erp-actions.mjs --fetch   # same, after fetching the ERP's origin/main
```

A page that 404s locally usually means `mint dev` was not run from the folder containing `docs.json`, or the page is not listed in `docs.json` navigation.

## How it fits together

- **`docs.json`** is the single site config (no `api.openapi` key: specs are found per page, see below): theme, colors, logo, navbar, footer, and the **navigation tree** (tabs → groups → pages). A page path in `navigation` is the file path without the `.mdx` extension. A new `.mdx` file does not appear in the sidebar until it is added here.
- **Pages** are `.mdx` files with YAML frontmatter (`title`, `description`, optional `icon`). They use Mintlify built-in components (`<Card>`, `<Columns>`, `<Note>`, `<ResponseField>`, etc.) with no imports.
- **API reference: one OpenAPI spec per ERP action.** `api-reference/actions/<action>.json` holds exactly one operation on `/APIServlet`; `api-reference/endpoint/<action>.mdx` is a stub whose frontmatter names the file: `openapi: '/api-reference/actions/<action>.json POST /APIServlet'`. The file path is required: every spec has the same method+path, and without it Mintlify picks the first spec alphabetically. Mintlify uploads every spec in the repo without a `docs.json` entry. The sidebar ("API reference" tab) groups pages by each spec's single tag; page title = operation `summary`.
- To add or change an action: edit/create its spec and page, keep the `summary` unique, use one of the existing tags, and add the page to the matching tag group in `docs.json`.

### The real API

- Server in every spec: a single `{baseUrl}` variable with placeholder default `https://your-erp-host/erp`; the user types their ERP URL in the playground. Do not put real ERP hostnames or LAN addresses in the specs or pages. ERP source is at `/home/mobioffice/erp` (dispatch in `Educe/src/com/educe/server/APIServlet.java`, mostly → `AppAPI.java`). Changes go in this repo only, never in the ERP repo.
- All 118 actions in `APIServlet` are documented. To find new, removed or changed actions, run `node tools/check-erp-actions.mjs` (`--fetch` to update the ERP's `origin/main` first). It reads `APIServlet.java` at `origin/main` with `git show` (read-only, never the ERP working tree), compares the action names with `api-reference/actions/`, and lists `APIServlet.java` commits since the sync point in `tools/erp-sync.json`. After updating the docs, run it with `--mark` to move the sync point. It recognises three dispatch forms: `action.equalsIgnoreCase("X")`, `"X".equals(action)` (case-sensitive, e.g. `ERPAuthenticate`, `getunitlist`) and `"X".equalsIgnoreCase(request.getParameter("action"))` (`getVoucherPrintPdf`). It does not detect changes inside handler methods (`AppAPI.java` etc.): re-read the handler for any action you touch.
- Document each action from its handler code, not from what it is meant to do: auth is per action (`validateAndExtractTokenDetails` JWT, `AdminApiAuth` shared secret, inline JWT checks, a JWT in the body, or none — many actions have none); status is 200 unless the servlet branch calls `response.setStatus`; an exception escaping to the servlet gives 200 with an empty body; `proccessResponse` prints `{error?, message?, data?, path?}`.
- The ERP bundles an old org.json (`war/WEB-INF/lib/json.jar`): `put(key, null)` omits the key, Maps/Lists inside print as JSON, null values inside a Map print as `null`, `getString` accepts numbers, and a JSON `null` read with `getString` becomes the text `"null"`.

### Testing (Try it)

- `docs.json` sets `api.playground.proxy: false`, so Try it calls the entered `baseUrl` straight from the browser. Mintlify's proxy (cloud and the local `mint dev` server alike) only allows public `https://` URLs and blocks private ranges (verified in the CLI's `q7` URL check), and no ERP sends CORS headers.
- `tools/erp-bridge.mjs` (Node built-ins only) is the way to test: `node tools/erp-bridge.mjs --target http://<erp-host>:<port>` listens on `127.0.0.1:8010`, forwards to that one ERP, answers CORS preflights and adds CORS + `Access-Control-Allow-Private-Network` headers. Users set baseUrl to `http://localhost:8010/erp`. Verified locally: `mint dev` page → bridge → LAN ERP `ECHO` returned the live 200 body. Not verified: the published https site calling the bridge on localhost.
- The system npm here (Debian package, 9.2.0) reports false `EINTEGRITY` errors on correct tarballs. Run the CLI with `corepack pnpm@9 dlx mint@latest dev` instead (verified working).

## Publishing workflow

- Pushing to `main` deploys to production automatically via the Mintlify GitHub app — there is no staging branch.
- Most history is commits titled "Documentation edits made through Mintlify web editor", i.e. edits are also made in the Mintlify web UI and pushed straight to `main`. **Pull before editing** to avoid conflicts with web-editor changes, especially on `docs.json` and `api-reference/`. (Past web-editor commits edited the old single spec `api-reference/openapi.json`, since replaced by the per-action specs.)
