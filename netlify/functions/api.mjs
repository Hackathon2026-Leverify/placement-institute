// The website's API on Netlify: the same Express app as server.js, with Netlify Blobs as the database.
// Modern Netlify Function (Request in, Response out) so Blobs supports strongly consistent reads:
// a new account or a saved dashboard is readable on the very next request.
import serverless from 'serverless-http';
import { getStore } from '@netlify/blobs';
import seed from '../../src/seed.json' with { type: 'json' };

process.env.NODE_ENV ||= 'production';
let ready = null;
async function make() {
  const [{ buildApp }, { blobStore }] = await Promise.all([import('../../server.js'), import('../../src/store.js')]);
  const store = blobStore(() => getStore({ name: 'pi-data', consistency: 'strong' }), seed);
  return serverless(await buildApp(store));
}

export default async (req, context) => {
  ready ||= make().catch(e => { ready = null; throw e; });
  const run = await ready;
  const url = new URL(req.url);
  const headers = Object.fromEntries(req.headers);
  if (context?.ip) headers['x-forwarded-for'] = context.ip;
  const query = {}, multiQuery = {};
  url.searchParams.forEach((v, k) => { query[k] = v; (multiQuery[k] ||= []).push(v); });
  const hasBody = !['GET', 'HEAD'].includes(req.method);
  const event = {
    httpMethod: req.method, path: url.pathname, headers,
    multiValueHeaders: Object.fromEntries(Object.entries(headers).map(([k, v]) => [k, [v]])),
    queryStringParameters: query, multiValueQueryStringParameters: multiQuery,
    body: hasBody ? Buffer.from(await req.arrayBuffer()).toString('base64') : '', isBase64Encoded: hasBody
  };
  const r = await run(event, {});
  const out = new Headers();
  const multi = r.multiValueHeaders || {};
  for (const [k, v] of Object.entries(r.headers || {})) if (!multi[k]) out.set(k, String(v));
  for (const [k, vs] of Object.entries(multi)) for (const v of [].concat(vs)) out.append(k, String(v));
  const body = r.body ? (r.isBase64Encoded ? Buffer.from(r.body, 'base64') : r.body) : null;
  return new Response([204, 304].includes(r.statusCode) ? null : body, { status: r.statusCode, headers: out });
};

export const config = { path: '/api/*' };
