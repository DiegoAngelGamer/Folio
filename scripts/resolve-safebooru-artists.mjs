#!/usr/bin/env node
/**
 * Reusable Safebooru -> Original Artist extractor for card catalog illustrations.
 *
 * Usage:
 *   1) Inspect a single Safebooru URL (with optional fallback character tag):
 *      node scripts/resolve-safebooru-artists.mjs "https://safebooru.org/images/1318/a506617c444a556a337715ff419cc914b0581ebb.jpg?6338723"
 *      node scripts/resolve-safebooru-artists.mjs "https://safebooru.org/images/..." --tag "nia_(xenoblade)"
 *
 *   2) Scan all Safebooru illustrations in src/data/catalog.ts:
 *      node scripts/resolve-safebooru-artists.mjs --catalog
 *      node scripts/resolve-safebooru-artists.mjs --catalog --missing-only
 *      node scripts/resolve-safebooru-artists.mjs --catalog --json > artists.json
 */

import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const DEFAULT_CATALOG_PATH = path.resolve(__dirname, '../src/data/catalog.ts');

const USER_AGENT = 'CardArchiveArtistResolver/1.0';

export function normalizeSafebooruUrl(rawUrl) {
  return rawUrl.trim().replace('safebooru.org//', 'safebooru.org/');
}

export function extractShaFromSafebooruUrl(url) {
  const clean = normalizeSafebooruUrl(url);
  const match = clean.match(/\/([^/?#]+\.(?:jpg|jpeg|png|webp|gif))/i);
  if (!match) return '';
  return match[1].replace(/^sample_/, '').split('.')[0];
}

export function extractTwitterHandle(sourceUrl) {
  if (!sourceUrl) return '';
  const match = sourceUrl.match(/(?:twitter|x)\.com\/([^/?#]+)/i);
  if (!match) return '';
  const handle = match[1];
  if (['i', 'intent', 'share', 'home', 'search'].includes(handle.toLowerCase())) {
    return '';
  }
  return `@${handle}`;
}

export function formatSuggestedCredit({ sbArtists, dbArtists, source }) {
  const primaryName = dbArtists[0] || sbArtists[0] || '';
  const handle = extractTwitterHandle(source);

  if (primaryName && handle) {
    const bareHandle = handle.slice(1).toLowerCase();
    const normalizedName = primaryName.replace(/\s+/g, '_').toLowerCase();
    if (normalizedName === bareHandle || normalizedName.includes(`(${bareHandle})`)) {
      return `Ilustración de ${primaryName.replace(/_/g, ' ')} (${handle}).`;
    }
    return `Ilustración de ${primaryName} (${handle}).`;
  }
  if (primaryName) {
    return `Ilustración de ${primaryName}.`;
  }
  if (handle) {
    return `Ilustración de ${handle}.`;
  }
  if (source) {
    return `Fuente original: ${source}`;
  }
  return '';
}

async function fetchJsonSafe(url, headers = {}) {
  const res = await fetch(url, { headers: { 'User-Agent': USER_AGENT, ...headers } });
  if (!res.ok) return null;
  const text = await res.text();
  if (!text.trim().startsWith('[') && !text.trim().startsWith('{')) return null;
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
}

export async function findSafebooruPostByTag(tag, sha) {
  if (!tag || !sha) return null;
  for (let pid = 0; pid < 20; pid++) {
    const arr = await fetchJsonSafe(
      `https://safebooru.org/index.php?page=dapi&s=post&q=index&tags=${encodeURIComponent(tag)}&limit=100&pid=${pid}&json=1`
    );
    if (!Array.isArray(arr) || arr.length === 0) break;
    const hit = arr.find((post) => typeof post.image === 'string' && post.image.includes(sha));
    if (hit) return hit;
  }
  return null;
}

export async function resolveSafebooruArtist(rawUrl, options = {}) {
  const url = normalizeSafebooruUrl(rawUrl);
  const sha = extractShaFromSafebooruUrl(url);
  const queryIdMatch = url.match(/\?(\d+)/);
  let post = null;

  // Stage 1: Direct post ID from ?<id> query parameter (verified against filename SHA)
  if (queryIdMatch) {
    const arr = await fetchJsonSafe(
      `https://safebooru.org/index.php?page=dapi&s=post&q=index&id=${queryIdMatch[1]}&json=1`
    );
    if (
      Array.isArray(arr) &&
      arr[0] &&
      typeof arr[0].image === 'string' &&
      (!sha || arr[0].image.startsWith(sha))
    ) {
      post = arr[0];
    }
  }

  // Stage 2: Download image & match MD5 fingerprint against Safebooru DAPI
  if (!post) {
    let candidateFetchUrls = [url];
    if (url.includes('/samples/')) {
      const originalBase = url.replace('/samples/', '/images/').replace('/sample_', '/');
      candidateFetchUrls = [
        originalBase,
        originalBase.replace(/\.jpg$/i, '.png'),
        originalBase.replace(/\.jpg$/i, '.jpeg'),
      ];
    }
    for (const candidate of candidateFetchUrls) {
      try {
        const imgRes = await fetch(candidate, { headers: { 'User-Agent': USER_AGENT } });
        if (!imgRes.ok) continue;
        const buf = Buffer.from(await imgRes.arrayBuffer());
        const md5 = crypto.createHash('md5').update(buf).digest('hex');
        const arr = await fetchJsonSafe(
          `https://safebooru.org/index.php?page=dapi&s=post&q=index&tags=md5:${md5}&json=1`
        );
        if (Array.isArray(arr) && arr[0]) {
          post = arr[0];
          break;
        }
      } catch {
        // Try next candidate extension/path
      }
    }
  }

  // Stage 3: Fallback tag scan (useful when Safebooru re-encodes sample/compressed files)
  if (!post && options.fallbackTag) {
    post = await findSafebooruPostByTag(options.fallbackTag, sha);
  }

  if (!post) {
    return {
      url: rawUrl,
      sha,
      error: 'post_not_found',
    };
  }

  // Stage 4a: Parse Safebooru HTML sidebar for explicit artist tags
  let sbArtists = [];
  try {
    const htmlRes = await fetch(`https://safebooru.org/index.php?page=post&s=view&id=${post.id}`, {
      headers: { 'User-Agent': USER_AGENT },
    });
    if (htmlRes.ok) {
      const html = await htmlRes.text();
      const blocks = html.match(/<li class="tag-type-artist tag">[\s\S]*?<\/li>/g) || [];
      sbArtists = blocks
        .map((block) => block.match(/tags=[^"]+">([^<]+)<\/a>/)?.[1])
        .filter(Boolean);
    }
  } catch {
    // Non-fatal; Danbooru and source URL fallback still run
  }

  // Stage 4b: Cross-check Danbooru JSON by MD5 or Pixiv ID for canonical tag_string_artist
  let dbArtists = [];
  let dbPost = null;
  if (post.hash) {
    const arr = await fetchJsonSafe(`https://danbooru.donmai.us/posts.json?tags=md5:${post.hash}`);
    if (Array.isArray(arr) && arr[0]) dbPost = arr[0];
  }
  if (!dbPost && post.source) {
    const pixivMatch = String(post.source).match(/\/(\d+)_p\d+/);
    if (pixivMatch) {
      const arr = await fetchJsonSafe(
        `https://danbooru.donmai.us/posts.json?tags=pixiv:${pixivMatch[1]}`
      );
      if (Array.isArray(arr) && arr[0]) dbPost = arr[0];
    }
  }
  if (dbPost?.tag_string_artist) {
    dbArtists = String(dbPost.tag_string_artist).trim().split(/\s+/).filter(Boolean);
  }

  const source = dbPost?.source || post.source || '';
  const result = {
    postId: post.id,
    md5: post.hash,
    sbArtists,
    dbArtists,
    twitterHandle: extractTwitterHandle(source),
    source,
    tags: post.tags || '',
    suggestedCredit: formatSuggestedCredit({ sbArtists, dbArtists, source }),
  };

  return result;
}

export function extractSafebooruCardsFromCatalog(catalogPath = DEFAULT_CATALOG_PATH) {
  const text = fs.readFileSync(catalogPath, 'utf8');
  const blocks = text.split(/\n  \{/).slice(1);
  const entries = [];

  for (const block of blocks) {
    const id = block.match(/\bid:\s*'([^']+)'/)?.[1];
    if (!id) continue;
    const title = block.match(/\btitle:\s*'([^']+)'/)?.[1] || id;
    const lore = block.match(/\blore:\s*'([^']+)'/)?.[1] || '';
    const imageUrl = block.match(/\bimageUrl:\s*'([^']+)'/)?.[1];
    const leftAlt = block.match(/\bleft:\s*'([^']+)'/)?.[1];
    const rightAlt = block.match(/\bright:\s*'([^']+)'/)?.[1];

    if (imageUrl && imageUrl.includes('safebooru.org')) {
      entries.push({ cardId: id, title, lore, slot: 'main', url: imageUrl });
    }
    if (leftAlt && leftAlt.includes('safebooru.org')) {
      entries.push({ cardId: id, title, lore, slot: 'flip-left', url: leftAlt });
    }
    if (rightAlt && rightAlt.includes('safebooru.org') && rightAlt !== leftAlt) {
      entries.push({ cardId: id, title, lore, slot: 'flip-right', url: rightAlt });
    }
  }
  return entries;
}

async function runCli() {
  const args = process.argv.slice(2);
  if (args.length === 0 || args.includes('--help') || args.includes('-h')) {
    console.log(
      [
        'Uso:',
        '  node scripts/resolve-safebooru-artists.mjs <url-safebooru> [--tag <tag_personaje>] [--json]',
        '  node scripts/resolve-safebooru-artists.mjs --catalog [--missing-only] [--json]',
      ].join('\n')
    );
    return;
  }

  const asJson = args.includes('--json');
  const missingOnly = args.includes('--missing-only');
  const isCatalog = args.includes('--catalog');
  const tagIdx = args.indexOf('--tag');
  const fallbackTag = tagIdx !== -1 ? args[tagIdx + 1] : undefined;

  if (isCatalog) {
    let entries = extractSafebooruCardsFromCatalog();
    if (missingOnly) {
      entries = entries.filter((e) => !/ilustraci[oó]n|ilustrad[oa]|por /i.test(e.lore));
    }
    const output = [];
    const batchSize = 6;
    for (let i = 0; i < entries.length; i += batchSize) {
      const batch = entries.slice(i, i + batchSize);
      const resolved = await Promise.all(
        batch.map(async (entry) => ({
          cardId: entry.cardId,
          title: entry.title,
          slot: entry.slot,
          ...(await resolveSafebooruArtist(entry.url)),
        }))
      );
      output.push(...resolved);
    }

    if (asJson) {
      console.log(JSON.stringify(output, null, 2));
    } else {
      for (const r of output) {
        const artistLabel = r.suggestedCredit || r.error || 'Desconocido';
        console.log(`${r.cardId} (${r.slot}) | post:${r.postId || 'ERR'} | ${artistLabel}`);
      }
    }
    return;
  }

  const targetUrl = args.find((a) => a.startsWith('http'));
  if (!targetUrl) {
    console.error('Error: indica una URL de Safebooru o usa --catalog.');
    process.exitCode = 1;
    return;
  }

  const res = await resolveSafebooruArtist(targetUrl, { fallbackTag });
  if (asJson) {
    console.log(JSON.stringify(res, null, 2));
  } else {
    console.log(res);
  }
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === __filename;
if (isMain) {
  runCli();
}
