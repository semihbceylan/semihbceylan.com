// Live cover for the Y-Easy card: a screenshot of https://y-easy.vercel.app taken by
// Microlink, so the card follows the site whenever it changes. Microlink keeps each
// screenshot for 24 hours and Vercel's CDN caches this response, so the free quota
// is barely touched. If anything fails, visitors get the bundled snapshot instead.
const SHOT_API = 'https://api.microlink.io/?' + new URLSearchParams({
  url: 'https://y-easy.vercel.app',
  'screenshot.type': 'jpeg',
  meta: 'false',
  'viewport.width': '1440',
  'viewport.height': '720',
  'viewport.deviceScaleFactor': '1',
  waitForTimeout: '1500'
});
const FALLBACK = '/images/portfolio/thumbs/y-easy.webp';

async function fetchWithTimeout(url, ms) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), ms);
  try {
    return await fetch(url, { signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

module.exports = async function handler(req, res) {
  try {
    const meta = await fetchWithTimeout(SHOT_API, 8000);
    if (!meta.ok) throw new Error(`screenshot api ${meta.status}`);
    const shotUrl = (await meta.json())?.data?.screenshot?.url;
    if (typeof shotUrl !== 'string' || !shotUrl.startsWith('https://')) throw new Error('no screenshot url');

    const image = await fetchWithTimeout(shotUrl, 8000);
    const type = image.headers.get('content-type') || '';
    if (!image.ok || !type.startsWith('image/')) throw new Error(`screenshot fetch ${image.status}`);

    res.setHeader('Content-Type', type);
    res.setHeader('Cache-Control', 'public, max-age=3600, s-maxage=43200, stale-while-revalidate=604800');
    return res.status(200).send(Buffer.from(await image.arrayBuffer()));
  } catch {
    res.setHeader('Cache-Control', 'public, max-age=300, s-maxage=300');
    res.setHeader('Location', FALLBACK);
    return res.status(302).end();
  }
};
