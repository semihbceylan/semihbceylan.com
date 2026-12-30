const { test, afterEach } = require('node:test');
const assert = require('node:assert/strict');
const handler = require('../api/yeasy-cover');

const realFetch = global.fetch;
afterEach(() => { global.fetch = realFetch; });

function response() {
  return {
    headers: {}, setHeader(key, value) { this.headers[key] = value; },
    status(code) { this.code = code; return this; },
    send(body) { this.body = body; return this; },
    end() { return this; }
  };
}

test('serves the live screenshot with CDN caching', async () => {
  const calls = [];
  global.fetch = async (url) => {
    calls.push(url);
    if (calls.length === 1) {
      return new Response(JSON.stringify({ data: { screenshot: { url: 'https://cdn.example/shot.jpg' } } }));
    }
    return new Response(new Uint8Array([1, 2, 3]), { headers: { 'content-type': 'image/jpeg' } });
  };
  const res = response();
  await handler({ method: 'GET' }, res);
  assert.match(calls[0], /url=https%3A%2F%2Fy-easy\.vercel\.app/);
  assert.equal(calls[1], 'https://cdn.example/shot.jpg');
  assert.equal(res.code, 200);
  assert.equal(res.headers['Content-Type'], 'image/jpeg');
  assert.match(res.headers['Cache-Control'], /s-maxage=43200/);
  assert.deepEqual([...res.body], [1, 2, 3]);
});

test('falls back to the bundled snapshot when the screenshot API fails', async () => {
  global.fetch = async () => new Response('rate limited', { status: 429 });
  const res = response();
  await handler({ method: 'GET' }, res);
  assert.equal(res.code, 302);
  assert.equal(res.headers.Location, '/images/portfolio/thumbs/y-easy.webp');
  assert.match(res.headers['Cache-Control'], /s-maxage=300/);
});

test('falls back when the screenshot URL does not return an image', async () => {
  let n = 0;
  global.fetch = async () => (++n === 1
    ? new Response(JSON.stringify({ data: { screenshot: { url: 'https://cdn.example/shot.jpg' } } }))
    : new Response('<html>', { headers: { 'content-type': 'text/html' } }));
  const res = response();
  await handler({ method: 'GET' }, res);
  assert.equal(res.code, 302);
});
