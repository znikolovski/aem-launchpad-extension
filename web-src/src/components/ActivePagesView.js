/*
 * <license header>
 */

import React, { useState, useEffect, useCallback, useContext } from 'react';
import {
  Provider,
  defaultTheme,
  Flex,
  Text,
  ProgressCircle,
  InlineAlert,
  TableView,
  TableHeader,
  TableBody,
  Column,
  Row,
  Cell,
  Link,
} from '@adobe/react-spectrum';
import { attach } from '@adobe/uix-guest';
import { extensionId } from './Constants';
import { ImsContext } from './App';
import actionWebInvoke, { getActionUrl } from '../utils';

const POLL_INTERVAL_MS = 12000;
const UE_BASE = 'https://experience.adobe.com/#/@';

/** Decode URL so it can be used correctly as href (e.g. %2F → /) */
function decodePageUrl(url) {
  if (!url || typeof url !== 'string') return '';
  try {
    return decodeURIComponent(url.trim());
  } catch {
    return url;
  }
}

/** Extract ext= param from URL if present */
function extractExtParam(url) {
  if (!url || typeof url !== 'string') return null;
  const decoded = decodePageUrl(url);
  const m = decoded.match(/[?&]ext=([^&]+)/);
  return m ? m[1] : null;
}

/** Build full UE canvas URL from author URL: experience.adobe.com/#/@org/aem/editor/canvas/author-host%2Fpath?ext=... */
function buildUeCanvasUrl(pageId, imsOrg, fallbackExtUrl) {
  if (!pageId || typeof pageId !== 'string') return pageId || '';
  const decoded = decodePageUrl(pageId);
  if (!decoded) return pageId;
  // Already a full UE canvas URL
  if (decoded.includes('experience.adobe.com/#/@') || decoded.includes('experience.adobe.com/#%2F@')) {
    return decoded;
  }
  if (!imsOrg || typeof imsOrg !== 'string' || !imsOrg.trim()) {
    return decoded;
  }
  const org = imsOrg.trim();
  // Extract author URL: strip https://, encode / as %2F for canvas path
  let authorPart = decoded.replace(/^https?:\/\//i, '').trim();
  const extUrl = extractExtParam(pageId) || fallbackExtUrl || window.location.origin;
  authorPart = encodeURIComponent(authorPart); // / → %2F for canvas path
  const extEncoded = encodeURIComponent(extUrl);
  return `${UE_BASE}${org}/aem/editor/canvas/${authorPart}?ext=${extEncoded}`;
}

/** Extract AEM path from full URL for display */
function getPathFromUrl(url) {
  const s = decodePageUrl(url);
  if (!s) return '';
  let out = s;
  const extIdx = out.indexOf('?ext=');
  if (extIdx > 0) out = out.slice(0, extIdx);
  const extIdx2 = out.indexOf('&ext=');
  if (extIdx2 > 0) out = out.slice(0, extIdx2);
  const contentMatch = out.match(/\/content\/[^\s?#]+/);
  return contentMatch ? contentMatch[0] : out.replace(/^https?:\/\/[^/]+/i, '') || out;
}

/** Extract AEM origin from page URL. Handles UE canvas URLs (experience.adobe.com/.../canvas/author-host%2Fpath) and direct author URLs. */
function getAemOriginFromUrl(url) {
  const s = decodePageUrl(url);
  if (!s || typeof s !== 'string') return null;
  // UE canvas: experience.adobe.com/#/@org/aem/editor/canvas/author-host%2Fcontent%2F...
  const canvasMatch = s.match(/canvas\/([^/?&#]+)/i);
  if (canvasMatch) {
    const canvasPath = decodeURIComponent(canvasMatch[1]);
    const firstSeg = canvasPath.split(/[/%2F]/)[0];
    if (firstSeg && (firstSeg.includes('.') || firstSeg.includes('adobeaemcloud'))) {
      return `https://${firstSeg}`;
    }
  }
  // Direct author URL
  const m = s.match(/^(https?:\/\/[^/]+)/i);
  return m ? m[1] : null;
}

/** Derive a friendly page title from URL (last meaningful path segment) */
function getPageDisplayTitle(url) {
  const path = getPathFromUrl(url);
  if (!path) return 'Unknown';
  const parts = path.split('/').filter(Boolean);
  let last = parts[parts.length - 1] || '';
  if (last === 'index' || last === 'index.html' || last.endsWith('.html')) {
    last = parts[parts.length - 2] || last.replace(/\.html$/, '');
  }
  if (!last) return 'Unknown';
  return last.replace(/[-_]/g, ' ').replace(/^\w/, (c) => c.toUpperCase());
}

function ActivePagesView() {
  const imsFromContext = useContext(ImsContext);
  const [connection, setConnection] = useState(null);
  const [theme, setTheme] = useState({ colorScheme: 'light' });
  const [pages, setPages] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const imsOrg = connection?.sharedContext?.get?.('imsOrg')
    || connection?.sharedContext?.get?.('org')
    || connection?.sharedContext?.get?.('auth')?.imsOrg
    || imsFromContext?.org;

  const fetchPages = useCallback(async () => {
    try {
      if (connection?.sharedContext && typeof console?.log === 'function') {
        console.log('[ActivePagesView] connection.sharedContext:', connection.sharedContext);
      }
      const aemHost = connection?.sharedContext?.get?.('aemHost');
      // Experience Hub: sharedContext.get('imsToken'); also try 'token', auth.imsToken, exc-app fallback
      const token = connection?.sharedContext?.get?.('imsToken')
        || connection?.sharedContext?.get?.('token')
        || connection?.sharedContext?.get?.('auth')?.imsToken
        || imsFromContext?.token;
      const presenceUrl = getActionUrl('get-all-presence');
      const params = {};
      if (aemHost && typeof aemHost === 'object' && aemHost.url) {
        params.aem_host = aemHost.url;
      } else if (typeof aemHost === 'string') {
        params.aem_host = aemHost;
      }
      const result = await actionWebInvoke(presenceUrl, {}, params, { method: 'POST' });
      if (result?.error) {
        setError(result.error);
        setPages([]);
        return;
      }
      setError(null);
      let pagesData = result?.pages || [];

      // Resolve AEM host: shared context first, else derive from first page URL
      let aemHostStr = null;
      if (aemHost) {
        aemHostStr = typeof aemHost === 'object' ? aemHost.url : aemHost;
      }
      if (!aemHostStr && pagesData.length > 0) {
        const firstUrl = pagesData[0]?.page_id;
        aemHostStr = getAemOriginFromUrl(firstUrl);
      }
      if (typeof console?.log === 'function' && pagesData.length > 0 && !aemHostStr) {
        console.log('[ActivePagesView] Skipping get-page-metadata: no aem_host (shared aemHost:', !!aemHost, ', first page_id:', pagesData[0]?.page_id?.slice?.(0, 80));
      }

      if (pagesData.length > 0 && aemHostStr) {
        const pagePaths = pagesData.map((p) => getPathFromUrl(p.page_id)).filter(Boolean);
        if (pagePaths.length > 0) {
          try {
            const metadataUrl = getActionUrl('get-page-metadata');
            if (typeof console?.log === 'function') {
              console.log('[ActivePagesView] Calling get-page-metadata', { aemHostStr, pagePaths: pagePaths.length, hasToken: !!token });
            }
            const metaResult = await actionWebInvoke(
              metadataUrl,
              {},
              { page_paths: pagePaths, aem_host: aemHostStr, ...(token && { token }) },
              { method: 'POST' }
            );
            if (metaResult?.titles && typeof metaResult.titles === 'object') {
              pagesData = pagesData.map((p) => {
                const path = getPathFromUrl(p.page_id);
                return { ...p, page_title: metaResult.titles[path] || getPageDisplayTitle(p.page_id) };
              });
            }
          } catch (_) {
            /* use URL-derived titles on metadata failure */
          }
        }
      }
      setPages(pagesData);
    } catch (e) {
      setError(e?.message || 'Failed to load active pages');
      setPages([]);
    } finally {
      setLoading(false);
    }
  }, [connection, imsFromContext]);

  useEffect(() => {
    let mounted = true;
    attach({ id: extensionId })
      .then((conn) => {
        if (!mounted) return;
        setConnection(conn);
        const themeCtx = conn.sharedContext?.get?.('theme');
        if (themeCtx) {
          setTheme((t) => ({ ...t, colorScheme: themeCtx?.colorScheme || t.colorScheme }));
        }
        conn.sharedContext?.subscribe?.('theme', (ctx) => {
          if (ctx?.colorScheme) setTheme((t) => ({ ...t, colorScheme: ctx.colorScheme }));
        });
      })
      .catch((err) => {
        if (mounted) setError(err?.message || 'Failed to connect');
        setLoading(false);
      });
    return () => { mounted = false; };
  }, []);

  useEffect(() => {
    if (!connection) return;
    fetchPages();
    const id = setInterval(fetchPages, POLL_INTERVAL_MS);
    return () => clearInterval(id);
  }, [connection, fetchPages]);

  if (loading && !pages.length && !error) {
    return (
      <Provider theme={defaultTheme} colorScheme={theme.colorScheme}>
        <Flex alignItems="center" justifyContent="center" minHeight="size-600">
          <ProgressCircle size="M" aria-label="Loading…" isIndeterminate />
        </Flex>
      </Provider>
    );
  }

  return (
    <Provider theme={defaultTheme} colorScheme={theme.colorScheme}>
      <Flex
        direction="column"
        UNSAFE_style={{
          minHeight: '100%',
        }}
      >

          {error && (
            <InlineAlert variant="negative">{error}</InlineAlert>
          )}

          {!error && pages.length === 0 && (
            <Text UNSAFE_style={{ color: '#4a4a4a', fontSize: 13 }}>
              No pages are being edited right now.
            </Text>
          )}

          {!error && pages.length > 0 && (
            <TableView
              aria-label="Pages being edited"
              width="100%"
              height="size-3000"
              overflowMode="body"
              UNSAFE_style={{ minHeight: 200, maxHeight: '70vh' }}
            >
              <TableHeader>
                <Column key="title">Page</Column>
                <Column key="users">User editing</Column>
                <Column key="open">Open</Column>
              </TableHeader>
              <TableBody items={pages}>
                {(page) => {
                  const displayTitle = page.page_title || getPageDisplayTitle(page.page_id);
                  return (
                  <Row key={page.page_id} textValue={displayTitle}>
                    <Cell>
                      <Text title={decodePageUrl(page.page_id)}>
                        {displayTitle}
                      </Text>
                    </Cell>
                    <Cell>
                      <Flex direction="row" gap="size-150" alignItems="center" wrap>
                        {page.users.map((u) => (
                          <Flex key={`${u.user_id}-${u.last_seen}`} alignItems="center" gap="size-100">
                            <span
                              style={{
                                width: 8,
                                height: 8,
                                borderRadius: '50%',
                                backgroundColor: u.color || '#2EAF72',
                                flexShrink: 0,
                              }}
                              title={u.user_id}
                              aria-hidden
                            />
                            <Text>{u.user_id}</Text>
                          </Flex>
                        ))}
                      </Flex>
                    </Cell>
                    <Cell>
                      {page.page_id && (
                        <Link
                          href={buildUeCanvasUrl(page.page_id, imsOrg, window.location.origin)}
                          target="_blank"
                          rel="noopener noreferrer"
                          isExternal
                        >
                          Open in UE
                        </Link>
                      )}
                    </Cell>
                  </Row>
                ); }}
              </TableBody>
            </TableView>
          )}
      </Flex>
    </Provider>
  );
}

export default ActivePagesView;
