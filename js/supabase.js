const SUPABASE_URL = 'https://supabase.co';
const SUPABASE_ANON_KEY = 'sb_publishable_pPEPhI2LlTO5LJut2ZxBeg_Jq60NvFE';

if (window.supabase) {
  window.sb = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
} else {
  console.error('CDN Supabase belum dimuat di index.html!');
}
