// api/book.js — Vercel Serverless Function to fetch full public-domain books into your e-reader
module.exports = async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS');
  if (req.method === 'OPTIONS') return res.status(200).end();

  const { id, url } = req.query || {};

  if (!id || !/^\d+$/.test(String(id))) {
    return res.status(400).json({ error: 'Valid numeric Gutenberg book ID is required.' });
  }

  // Only allow safe Project Gutenberg URLs
  const candidates = [];
  if (url && /^https?:\/\/(www\.)?gutenberg\.org\//i.test(String(url))) {
    candidates.push(String(url).replace(/^http:/i, 'https:'));
  }
  candidates.push(
    `https://www.gutenberg.org/cache/epub/${id}/pg${id}.txt`,
    `https://www.gutenberg.org/files/${id}/${id}-0.txt`,
    `https://www.gutenberg.org/files/${id}/${id}.txt`,
    `https://www.gutenberg.org/ebooks/${id}.txt.utf-8`
  );

  for (const targetUrl of candidates) {
    try {
      const response = await fetch(targetUrl, {
        headers: {
          'User-Agent': 'Athenaeum3DStudyLibrary/1.0 (Educational Public Domain Reader)'
        },
        redirect: 'follow'
      });

      if (!response.ok) continue;

      const text = await response.text();
      if (!text || text.length < 200 || text.trimStart().startsWith('<!DOCTYPE html')) {
        continue;
      }

      // Cache successful book fetches on Vercel's edge network for 24 hours
      res.setHeader('Cache-Control', 's-maxage=86400, stale-while-revalidate=604800');
      res.setHeader('Content-Type', 'text/plain; charset=utf-8');
      return res.status(200).send(text);
    } catch (_) {
      // Try next URL pattern
    }
  }

  return res.status(404).json({ error: 'Could not retrieve plain text for this book.' });
};
