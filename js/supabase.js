(function () {
  const cfg = window.APP_CONFIG || {};
  const url = cfg.SUPABASE_URL || 'https://supabase.co';
  const key = cfg.SUPABASE_ANON_KEY || 'sb_publishable_pPEPhI2LlTO5LJut2ZxBeg_Jq60NvFE';

  if (!window.supabase || !window.supabase.createClient) {
    alert('Library Supabase CDN gagal dimuat. Periksa koneksi internet HP.');
    return;
  }

  const client = window.supabase.createClient(url, key, {
    auth: { persistSession: true, autoRefreshToken: true },
    realtime: { params: { eventsPerSecond: 10 } }
  });

  window.sb = client;

  window.sbHelpers = {
    async callRpc(fnName, params = {}) {
      const { data, error } = await client.rpc(fnName, params);
      if (error) throw error;
      return data;
    },
    subscribeTable(table, callback) {
      return client
        .channel('realtime-' + table)
        .on('postgres_changes', { event: '*', schema: 'public', table: table }, (p) => callback(p))
        .subscribe();
    }
  };
})();
