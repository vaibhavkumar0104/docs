#!/usr/bin/env node
// Compares the actions dispatched by the ERP's APIServlet with the specs in
// api-reference/actions/, and lists APIServlet.java commits since the docs were
// last synced. Read-only on the ERP repo: it reads files with `git show`, never
// the working tree, and never checks out or writes anything there.
//
//   node tools/check-erp-actions.mjs            compare against origin/main as already fetched
//   node tools/check-erp-actions.mjs --fetch    run `git fetch origin main` in the ERP repo first
//   node tools/check-erp-actions.mjs --mark     after updating the docs: record the ERP commit as synced
//   options: --erp <path> (default ../erp, or $ERP_DIR)  --ref <git ref> (default origin/main)
//
// Exit code: 0 in sync, 1 differences found, 2 error.

import { execFileSync } from 'node:child_process';
import { readdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const SERVLET = 'Educe/src/com/educe/server/APIServlet.java';
const docsRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const specDir = join(docsRoot, 'api-reference/actions');
const syncFile = join(docsRoot, 'tools/erp-sync.json');

const args = process.argv.slice(2);
const opt = (name, def) => {
  const i = args.indexOf(name);
  return i >= 0 && args[i + 1] ? args[i + 1] : def;
};
const erpDir = resolve(opt('--erp', process.env.ERP_DIR || join(docsRoot, '../erp')));
const ref = opt('--ref', 'origin/main');

const git = (...a) => execFileSync('git', ['-C', erpDir, ...a], { encoding: 'utf8', maxBuffer: 64 << 20 });

function fail(msg) {
  console.error(`error: ${msg}`);
  process.exit(2);
}

if (!existsSync(join(erpDir, '.git'))) fail(`no git repo at ${erpDir} (use --erp <path>)`);

if (args.includes('--fetch')) {
  // Updates only the remote-tracking ref origin/main; branch and files are untouched.
  try { git('fetch', '--quiet', 'origin', 'main'); } catch (e) { fail(`git fetch failed: ${e.message}`); }
}

let head, headInfo, source;
try {
  head = git('rev-parse', '--verify', `${ref}^{commit}`).trim();
  headInfo = git('log', '-1', '--format=%h %cd', '--date=format:%Y-%m-%d %H:%M', head).trim();
  source = git('show', `${head}:${SERVLET}`);
} catch (e) {
  fail(`cannot read ${SERVLET} at ${ref}: ${e.message.split('\n')[0]}`);
}

// Two dispatch forms exist in APIServlet:
//   action.equalsIgnoreCase("GetStock")
//   "getVoucherPrintPdf".equalsIgnoreCase(request.getParameter("action"))
// A branch written any other way is not detected (see the sanity line printed below).
const patterns = [
  /\baction\s*\.\s*equals(?:IgnoreCase)?\s*\(\s*"([^"]+)"\s*\)/g,
  /"([^"]+)"\s*\.\s*equals(?:IgnoreCase)?\s*\(\s*(?:action|request\.getParameter\(\s*"action"\s*\))\s*\)/g,
];
const erp = new Map(); // lowercase name -> { name, lines[] }
const lines = source.split('\n');
lines.forEach((text, i) => {
  if (text.trim().startsWith('//')) return;
  for (const re of patterns) {
    for (const m of text.matchAll(re)) {
      const key = m[1].toLowerCase();
      if (!erp.has(key)) erp.set(key, { name: m[1], lines: [] });
      erp.get(key).lines.push(i + 1);
    }
  }
});

const docs = new Map(
  readdirSync(specDir).filter(f => f.endsWith('.json')).map(f => [f.slice(0, -5).toLowerCase(), f.slice(0, -5)])
);

const added = [...erp.keys()].filter(k => !docs.has(k)).sort();
const removed = [...docs.keys()].filter(k => !erp.has(k)).sort();
const dupes = [...erp.values()].filter(v => v.lines.length > 1);

console.log(`ERP ${ref} @ ${headInfo}   (${erpDir})`);
console.log(`ERP actions: ${erp.size}   Documented: ${docs.size}\n`);

console.log(`NEW in ERP, not documented (${added.length})`);
for (const k of added) console.log(`  ${erp.get(k).name.padEnd(32)} APIServlet.java:${erp.get(k).lines.join(',')}`);
console.log(`\nREMOVED from ERP, still documented (${removed.length})`);
for (const k of removed) console.log(`  ${docs.get(k)}.json`);
if (dupes.length) {
  console.log(`\nMatched by more than one branch (later ones are unreachable) (${dupes.length})`);
  for (const d of dupes) console.log(`  ${d.name.padEnd(32)} APIServlet.java:${d.lines.join(',')}`);
}

let changed = [];
let synced = null;
if (existsSync(syncFile)) synced = JSON.parse(readFileSync(syncFile, 'utf8')).erpCommit;
console.log('');
if (!synced) {
  console.log('No sync point recorded in tools/erp-sync.json: cannot list changes. Run with --mark once the docs match.');
} else {
  try {
    changed = git('log', '--format=  %h %cd %s', '--date=short', `${synced}..${head}`, '--', SERVLET)
      .split('\n').filter(Boolean);
  } catch (e) {
    fail(`sync commit ${synced} not found in ${erpDir} (try --fetch)`);
  }
  console.log(`APIServlet.java commits since docs synced at ${synced.slice(0, 9)} (${changed.length})`);
  for (const c of changed) console.log(c);
  if (changed.length) console.log('  Only APIServlet.java is tracked: handler changes in AppAPI.java etc. are not listed.');
}

if (args.includes('--mark')) {
  writeFileSync(syncFile, JSON.stringify({ erpCommit: head, servlet: SERVLET, markedAt: new Date().toISOString() }, null, 2) + '\n');
  console.log(`\nRecorded ${head.slice(0, 9)} as synced in tools/erp-sync.json`);
}

process.exit(added.length || removed.length || changed.length ? 1 : 0);
