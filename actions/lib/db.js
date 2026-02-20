/*
 * <license header>
 */

const { createClient } = require('@supabase/supabase-js');

let supabase = null;

function getSupabase(params) {
  const url = params.SUPABASE_URL;
  const key = params.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) throw new Error('SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY required');
  if (!supabase) supabase = createClient(url, key);
  return supabase;
}

module.exports = { getSupabase };
