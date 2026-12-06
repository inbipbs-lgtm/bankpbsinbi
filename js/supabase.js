(function () {
  const cfg = window.APP_CONFIG;
  if (!cfg || !window.supabase) {
    console.error('Konfigurasi atau SDK Supabase belum dimuat.');
    return;
  }

  const client = window.supabase.createClient(
    cfg.SUPABASE_URL,
    cfg.SUPABASE_ANON_KEY,
    {
      auth: {
        persistSession: true,
        autoRefreshToken: true
      },
      realtime: {
        params: {
          eventsPerSecond: 10
        }
      }
    }
  );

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
        .on(
          'postgres_changes',
          { event: '*', schema: 'public', table: table },
          (payload) => callback(payload)
        )
        .subscribe();
    }
  };
})();
      
