/*
 * <license header>
 * Fetches page metadata (jcr:title) from the AEM author repository via Sling JSON API.
 */

const HEADERS = { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' };

function extractAemBaseUrl(val) {
  if (!val || typeof val !== 'string') return '';
  const s = val.trim();
  const m = s.match(/https?:\/\/[^\s]+/);
  if (m) return m[0].replace(/\/+$/, '');
  const withoutPrefix = s.replace(/^(aem|xwalk|link):/i, '').trim();
  if (withoutPrefix.startsWith('http')) return withoutPrefix.replace(/\/+$/, '');
  return withoutPrefix ? `https://${withoutPrefix}` : '';
}

/** Extract AEM content path from full URL */
function extractPathFromUrl(url) {
  if (!url || typeof url !== 'string') return '';
  try {
    url = decodeURIComponent(url.trim());
  } catch {
    return '';
  }
  let s = url;
  const extIdx = s.indexOf('?ext=');
  if (extIdx > 0) s = s.slice(0, extIdx);
  const extIdx2 = s.indexOf('&ext=');
  if (extIdx2 > 0) s = s.slice(0, extIdx2);
  const contentMatch = s.match(/\/content\/[^\s?#]+/);
  if (contentMatch) return contentMatch[0];
  const pathMatch = s.replace(/^https?:\/\/[^/]+/i, '').match(/\/content\/[^\s?#]*/);
  return pathMatch ? pathMatch[0] : '';
}

/** Normalize page path for jcr:content fetch - strip .html, ensure format */
function normalizePagePath(path) {
  if (!path || typeof path !== 'string') return '';
  let p = path.replace(/^\/+/, '').replace(/\/+$/, '');
  if (p.endsWith('.html')) p = p.slice(0, -5);
  return p ? `/${p}` : '';
}

/** Fallback title from path when AEM fetch fails */
function fallbackTitleFromPath(path) {
  if (!path) return 'Unknown';
  const parts = path.split('/').filter(Boolean);
  const last = parts[parts.length - 1] || '';
  if (!last) return 'Unknown';
  return last.replace(/[-_]/g, ' ').replace(/^\w/, (c) => c.toUpperCase());
}

async function fetchPageMetadata(baseUrl, pagePath, token) {
  const path = normalizePagePath(pagePath);
  if (!path || !path.startsWith('/content/')) return fallbackTitleFromPath(pagePath);

  const jcrContentUrl = `${baseUrl}${path}/jcr:content.json`;
  console.log('[get-page-metadata] path:', path, '-> jcr:content URL:', jcrContentUrl);
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 6000);

  try {
    const res = await fetch(jcrContentUrl, {
      method: 'GET',
      headers: { Accept: 'application/json', ...(token && { Authorization: `Bearer ${token}` }) },
      signal: controller.signal,
    });
    clearTimeout(timeout);

    if (!res.ok) {
      let bodyText = '';
      try { bodyText = await res.text(); } catch (_) {}
      console.error('[get-page-metadata] AEM fetch failed:', path, 'status:', res.status, res.statusText, bodyText ? `body: ${bodyText.slice(0, 200)}` : '');
      return fallbackTitleFromPath(pagePath);
    }
    const json = await res.json();
    const jcrTitle = json['jcr:title'];
    console.log('[get-page-metadata] jcr:title for', path, ':', jcrTitle);
    return jcrTitle || fallbackTitleFromPath(pagePath);
  } catch (err) {
    clearTimeout(timeout);
    console.error('[get-page-metadata] AEM fetch error:', path, err?.message || String(err));
    return fallbackTitleFromPath(pagePath);
  }
}

async function main(params) {
  const { page_path, page_url, page_paths, aem_host, token } = params;

  if (!aem_host) {
    return { statusCode: 400, headers: HEADERS, body: { error: 'aem_host required' } };
  }

  const baseUrl = extractAemBaseUrl(aem_host);
  console.log('[get-page-metadata] baseUrl:', baseUrl);
  if (!baseUrl || !baseUrl.startsWith('http')) {
    return {
      statusCode: 200,
      headers: HEADERS,
      body: { error: 'Invalid aem_host: could not extract base URL' },
    };
  }

  const paths = [];
  if (page_paths && Array.isArray(page_paths) && page_paths.length > 0) {
    paths.push(...page_paths);
  } else if (page_path && typeof page_path === 'string') {
    paths.push(page_path.trim());
  } else if (page_url && typeof page_url === 'string') {
    const p = extractPathFromUrl(page_url);
    if (p) paths.push(p);
  }

  if (paths.length === 0) {
    return { statusCode: 400, headers: HEADERS, body: { error: 'page_path, page_url, or page_paths required' } };
  }

  try {
    const results = await Promise.all(
      paths.map(async (p) => {
        const path = p.startsWith('/content') ? p : extractPathFromUrl(p) || p;
        const title = await fetchPageMetadata(baseUrl, path, token);
        return { path: path || p, title };
      })
    );

    const titles = {};
    results.forEach(({ path, title }) => {
      titles[path] = title;
    });

    if (paths.length === 1) {
      return {
        statusCode: 200,
        headers: HEADERS,
        body: { title: results[0].title, path: results[0].path },
      };
    }

    return { statusCode: 200, headers: HEADERS, body: { titles } };
  } catch (err) {
    console.error('[get-page-metadata] error', err);
    return {
      statusCode: 500,
      headers: HEADERS,
      body: { error: String(err.message) },
    };
  }
}

module.exports = { main };
