window.AdminMod = {
  async render(view) {
    const [bRes, pRes, aRes] = await Promise.all([
      window.sb.from('business_date').select('*').eq('id', 1).single(),
      window.sb.from('profiles').select('*').order('username', { ascending: true }),
      window.sb.from('audit_logs').select('*').order('created_at', { ascending: false }).limit(25)
    ]);

    const bDate = bRes.data?.current_date_wib || '-';

    view.innerHTML = `
      <div class="card">
        <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;">
          <div>
            <h3>Kontrol Operasional, Akhir Hari (EOD) & Backup</h3>
            <p class="text-muted">Tanggal Bisnis Aktif (WIB): <b>${bDate}</b></p>
          </div>
          <div style="display:flex;gap:8px;flex-wrap:wrap;">
            <button class="btn btn-primary btn-sm" onclick="AdminMod.triggerEod()">Jalankan Akhir Hari (EOD)</button>
            <button class="btn btn-gold btn-sm" onclick="AdminMod.exportBackup()">Unduh Backup JSON</button>
          </div>
        </div>
      </div>

      <div class="card">
        <h3 class="mb-1">Daftar 16 Meja Pegawai Praktikum</h3>
        <div class="table-wrap">
          <table>
            <thead><tr><th>Username</th><th>Jabatan</th><th>Kode Role</th><th>Cabang</th><th>Status</th></tr></thead>
            <tbody>
              ${(pRes.data || []).map(u => `<tr>
                <td class="font-mono fw-bold">${u.username}</td>
                <td>${u.full_name}</td>
                <td><span class="badge badge-IHLD">${u.role}</span></td>
                <td>${u.branch_code}</td>
                <td>${u.is_active ? '<span class="badge badge-LIVE">AKTIF</span>' : 'NONAKTIF'}</td>
              </tr>`).join('')}
            </tbody>
          </table>
        </div>
      </div>

      <div class="card">
        <h3 class="mb-1">Audit Trail (Append-Only Log)</h3>
        <div class="table-wrap">
          <table>
            <thead><tr><th>Waktu (WIB)</th><th>Aksi</th><th>Tabel</th><th>ID Rekord</th><th>Detail</th></tr></thead>
            <tbody>
              ${(aRes.data || []).map(l => `<tr>
                <td>${UI.formatDate(l.created_at)}</td>
                <td class="fw-bold">${l.action}</td>
                <td class="font-mono">${l.table_name}</td>
                <td class="font-mono">${l.record_id}</td>
                <td class="text-muted">${JSON.stringify(l.new_data || {})}</td>
              </tr>`).join('') || '<tr><td colspan="5" class="text-center text-muted">Belum ada log audit.</td></tr>'}
            </tbody>
          </table>
        </div>
      </div>`;
  },

  async triggerEod() {
    if (!confirm('Jalankan proses Akhir Hari (cek tunggakan jatuh tempo & tutup buku harian)?')) return;
    try {
      const res = await window.sbHelpers.callRpc('run_end_of_day');
      UI.toast('Akhir Hari selesai! Angsuran overdue diperbarui: ' + res.overdue_installments);
      Router.go('admin');
    } catch (err) {
      UI.toast('Gagal EOD: ' + err.message, true);
    }
  },

  async exportBackup() {
    const [c, a, t, l, j] = await Promise.all([
      window.sb.from('customers').select('*'),
      window.sb.from('accounts').select('*'),
      window.sb.from('transactions').select('*'),
      window.sb.from('loans').select('*'),
      window.sb.from('journal_entries').select('*, journal_lines(*)')
    ]);
    const dump = { exported_at: new Date().toISOString(), customers: c.data, accounts: a.data, transactions: t.data, loans: l.data, journals: j.data };
    const blob = new Blob([JSON.stringify(dump, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'backup-bankpbsinbi-' + new Date().toISOString().slice(0, 10) + '.json';
    link.click();
    UI.toast('File backup JSON berhasil diunduh!');
  }
};
