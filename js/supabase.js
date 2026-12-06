import { createClient } from 'https://esm.sh';

const SUPABASE_URL = 'https://supabase.co';
const SUPABASE_ANON_KEY = 'sb_publishable_pPEPhI2LlTO5LJut2ZxBeg_Jq60NvFE';

export const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
export default supabase;
