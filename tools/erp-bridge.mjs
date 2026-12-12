#!/usr/bin/env node
// Local bridge for the API playground ("Try it").
//
// Mintlify's playground proxy only allows public https:// URLs, and the ERP sends no CORS headers,
// so the browser cannot call an ERP on your network directly. This bridge runs on your machine,
// forwards every request to ONE ERP you choose, and adds the CORS headers the browser needs.
//
// Usage:  node tools/erp-bridge.mjs --target http://<erp-host>:<port> [--port 8010]
// Then enter  http://localhost:8010/erp  as baseUrl in Try it.
//
// Only Node.js built-in modules are used; nothing to install.

import http from 'node:http';
import https from 'node:https';

function arg(name, fallback) {
  const i = process.argv.indexOf(`--${name}`);
  if (i !== -1 && process.argv[i + 1]) return process.argv[i + 1];
  return process.env[`ERP_BRIDGE_${name.toUpperCase()}`] ?? fallback;
}

const targetArg = arg('target');
const port = Number(arg('port', '8010'));
const host = arg('host', '127.0.0.1'); // localhost only by default: do not expose an open relay on the network

if (!targetArg) {
  console.error('Missing --target. Example: node tools/erp-bridge.mjs --target http://<erp-host>:<port>');
  process.exit(1);
}
let target;
try {
  target = new URL(targetArg);
  if (!['http:', 'https:'].includes(target.protocol)) throw new Error('protocol must be http or https');
} catch (e) {
  console.error(`Invalid --target "${targetArg}": ${e.message}`);
  process.exit(1);
}
const client = target.protocol === 'https:' ? https : http;

function corsHeaders(req) {
  return {
    'Access-Control-Allow-Origin': req.headers.origin || '*',
    'Access-Control-Allow-Methods': 'GET, POST, PUT, PATCH, DELETE, OPTIONS',
    'Access-Control-Allow-Headers': req.headers['access-control-request-headers'] || '*',
    'Access-Control-Allow-Private-Network': 'true',
    'Access-Control-Expose-Headers': '*',
    'Access-Control-Max-Age': '600',
    Vary: 'Origin',
  };
}

const server = http.createServer((req, res) => {
  if (req.method === 'OPTIONS') {
    res.writeHead(204, corsHeaders(req));
    res.end();
    return;
  }
  const headers = { ...req.headers, host: target.host };
  delete headers.origin;
  delete headers.referer;
  const upstream = client.request(
    {
      protocol: target.protocol,
      hostname: target.hostname,
      port: target.port || (target.protocol === 'https:' ? 443 : 80),
      method: req.method,
      path: req.url, // path + query string, unchanged
      headers,
    },
    up => {
      const out = { ...up.headers, ...corsHeaders(req) };
      res.writeHead(up.statusCode ?? 502, out);
      up.pipe(res);
    },
  );
  upstream.on('error', err => {
    console.error(`${req.method} ${req.url} -> ${err.message}`);
    if (!res.headersSent) res.writeHead(502, { 'Content-Type': 'application/json', ...corsHeaders(req) });
    res.end(JSON.stringify({ bridgeError: `Could not reach ${target.origin}: ${err.message}` }));
  });
  req.pipe(upstream);
  console.log(`${new Date().toISOString()} ${req.method} ${req.url}`);
});

server.listen(port, host, () => {
  console.log(`ERP bridge: http://${host === '127.0.0.1' ? 'localhost' : host}:${port}  ->  ${target.origin}`);
  console.log(`In Try it, set baseUrl to: http://localhost:${port}${target.pathname.replace(/\/$/, '') || '/erp'}`);
});
