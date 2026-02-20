/*
 * <license header>
 */

const { getSupabase } = require('../lib/db');

const HEADERS = { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' };
const STALE_MS = 2 * 60 * 1000;
const MAX_PAGES = 100;

async function main(params) {
  const { aem_host } = params;

  try {
    const supabase = getSupabase(params);
    const cutoff = new Date(Date.now() - STALE_MS).toISOString();

    // Delete stale rows
    await supabase.from('presence').delete().lt('last_seen', cutoff);

    let query = supabase
      .from('presence')
      .select('page_id, user_id, editable_id, color, last_seen')
      .gt('last_seen', cutoff)
      .order('last_seen', { ascending: false });

    if (aem_host && typeof aem_host === 'string' && aem_host.trim()) {
      const host = aem_host.trim();
      query = query.ilike('page_id', `%${host}%`);
    }

    const { data: rows, error } = await query.limit(500);

    if (error) throw error;

    // Group by page_id
    const byPage = new Map();
    for (const r of rows || []) {
      if (!byPage.has(r.page_id)) {
        byPage.set(r.page_id, { page_id: r.page_id, page_url: r.page_id, users: [] });
      }
      const page = byPage.get(r.page_id);
      page.users.push({
        user_id: r.user_id,
        color: r.color,
        editable_id: r.editable_id || null,
        last_seen: r.last_seen,
      });
    }

    const pages = [...byPage.values()].slice(0, MAX_PAGES);

    return { statusCode: 200, headers: HEADERS, body: { pages } };
  } catch (err) {
    console.error('[get-all-presence] error', err);
    return { statusCode: 500, headers: HEADERS, body: { error: err.message } };
  }
}

module.exports = { main };
