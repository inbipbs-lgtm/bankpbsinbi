window.AccountsMod = {
  async render(view) {
    const { data: accs } = await window.sb
      .from('accounts')
      .select('*, customers(full_name, cif_number), products(name, category, akad)')
      .order('created_at', { ascending: false });

    view.innerHTML = `
      <div class="card">
        <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;margin-bottom:12px;">
          <h3>Rekening Simpanan, Giro, Deposito, SDB & Investasi</h3>
          <button class="btn btn-primary btn-sm" onclick="AccountsMod.openNewAccountForm()">+ Buka Rekening / Produk</button>
        </div>
        <div class="table-wrap">
          <table>
            <thead><tr><th>No. Rekening</th><th>Nasabah</th><th>Produk (Akad)</th><th>Saldo</th><th>Kartu / Buku</th><th>Status</th><th>Aksi</th></tr></thead>
            <tbody>
              ${(accs || []).map(a => `
                <tr>
                  <td class="font-mono fw-bold">${a.account_number}</td>
                  <td>${a.customers?.full_name || '-'}<br><span class="text-muted">${a.customers?.cif_number || ''}</span></td>
                  <td>${a.products?.name || a.product_code}<br><span class="text-muted">${a.products?.akad || ''}</span></td>
                  <td class="fw-bold">${a.currency} ${Number(a.balance).toLocaleString('id-ID')}</td>
                  <td class="font-mono">${a.card_number || '-'}<br><span class="text-muted">${a.passbook_number || '-'}</span></td>
                  <td>${UI.badge(a.status)}</td>
                  <td style="display:flex;gap:4px;flex-wrap:wrap;">
                    <button class="btn btn-outline btn-sm" onclick="AccountsMod.manageAccount('${a.id}')">Kelola</button>
                    <button class="btn btn-gold btn-sm" onclick="PrintMod.printStatement('${a.id}')">Rek. Koran</button>
                  </td>
                </tr>`).join('')}
            </tbody>
          </table>
        </div>
      </div>`;
  },

  async openNewAccountForm() {
    const [cRes, pRes] = await Promise.all([
      window.sb.from('customers').select('id, cif_number, full_name').eq('status', 'LIVE'),
      window.sb.from('products').select('*').not('code', 'like', 'FIN-%').not('code', 'like', 'GLD-%').not('code', 'like', 'MKR-%').not('code', 'like', 'ONL-%').not('code', 'like', 'BIZ-%')
    ]);

    UI.openModal('Pembukaan Rekening / Layanan Produk Syariah', `
      <form onsubmit="AccountsMod.saveAccount(event)">
        <div class="form-group"><label>Nasabah (CIF LIVE)</label>
          <select name="customer_id" class="form-control" required>
            ${(cRes.data || []).map(c => `<option value="${c.id}">${c.cif_number} - ${c.full_name}</option>`).join('')}
          </select>
        </div>
        <div class="form-group mt-1"><label>Pilih Produk (Tabungan / Ibadah / Giro / Deposito / SDB / Investasi / Private)</label>
          <select name="product_code" class="form-control" required>
            ${(pRes.data || []).map(p => `<option value="${p.code}">[${p.category}] ${p.name} (${p.akad})</option>`).join('')}
          </select>
        </div>
        <div class="form-grid mt-1">
          <div class="form-group"><label>Setoran Awal / Nominal</label><input type="number" name="balance" class="form-control" value="500000" min="0" required></div>
          <div class="form-group"><label>Jatuh Tempo (Deposito/SDB/Rencana)</label><input type="date" name="maturity_date" class="form-control"></div>
          <div class="form-group"><label>Fasilitas Kartu Debit</label><select name="need_card" class="form-control"><option value="YA">Terbitkan Kartu Debit + PIN</option><option value="TIDAK">Tanpa Kartu</option></select></div>
          <div class="form-group"><label>Fasilitas Buku Tabungan / Bilyet</label><select name="need_book" class="form-control"><option value="YA">Terbitkan Buku / Bilyet</option><option value="TIDAK">E-Statement Saja</option></select></div>
        </div>
        <p class="text-muted mt-1">* Integrasi SISKOHAT (Haji/Umrah) & KSEI (Investasi/SBSN/Sukuk) berstatus <b>SIMULASI</b>.</p>
        <button type="submit" class="btn btn-primary mt-2">Ajukan Pembukaan (INAU ke CS Supervisor)</button>
      </form>`);
  },

  async saveAccount(e) {
    e.preventDefault();
    const fd = new FormData(e.target);
    const prodCode = fd.get('product_code');
    const isUsd = prodCode.includes('USD');
    const rand = Math.floor(10000000 + Math.random() * 90000000);
    const payload = {
      account_number: '71' + rand,
      customer_id: fd.get('customer_id'),
      product_code: prodCode,
      currency: isUsd ? 'USD' : 'IDR',
      balance: parseInt(fd.get('balance') || 0, 10),
      maturity_date: fd.get('maturity_date') || null,
      card_number: fd.get('need_card') === 'YA' ? '522184' + Math.floor(1000000000 + Math.random() * 9000000000) : null,
      passbook_number: fd.get('need_book') === 'YA' ? 'PB-' + rand.toString().slice(0, 6) : null,
      status: 'INAU',
      current_owner_role: 'csspv',
      created_by: window.Auth.currentProfile?.id
    };

    const { error } = await window.sb.from('accounts').insert(payload);
    if (error) return UI.toast('Gagal buka rekening: ' + error.message, true);
    UI.closeModal();
    UI.toast('Pengajuan rekening dikirim ke CS Supervisor (INAU)!');
    Router.go('accounts');
  },

  async manageAccount(id) {
    const { data: a } = await window.sb.from('accounts').select('*').eq('id', id).single();
    if (!a) return;
    UI.openModal('Layanan Pemeliharaan Rekening - ' + a.account_number, `
      <form onsubmit="AccountsMod.applyMaintenance(event, '${id}')">
        <div class="form-group"><label>Jenis Layanan Rekening & Kartu/Dokumen</label>
          <select name="action_type" class="form-control">
            <option value="LIVE">Lepas Blokir / Aktifkan Rekening</option>
            <option value="BLOCKED">Blokir Rekening / Blokir Kartu Debit</option>
            <option value="GANTI_KARTU">Ganti Kartu Debit & Reset PIN</option>
            <option value="GANTI_BUKU">Ganti Buku Tabungan Hilang/Penuh</option>
            <option value="CLOSED">Tutup Rekening / Pencairan SDB</option>
          </select>
        </div>
        <div class="form-group mt-1"><label>Keterangan / Alasan</label><input name="note" class="form-control" required placeholder="Permintaan nasabah di cabang"></div>
        <button type="submit" class="btn btn-primary mt-2">Kirim Otorisasi ke CSSPV</button>
      </form>`);
  },

  async applyMaintenance(e, id) {
    e.preventDefault();
    const fd = new FormData(e.target);
    const act = fd.get('action_type');
    const updates = { current_owner_role: 'csspv', rejection_reason: fd.get('note') };
    if (act === 'GANTI_KARTU') updates.card_number = '522184' + Math.floor(1000000000 + Math.random() * 9000000000);
    else if (act === 'GANTI_BUKU') updates.passbook_number = 'PB-' + Date.now().toString().slice(-6);
    else updates.status = act;

    const { error } = await window.sb.from('accounts').update(updates).eq('id', id);
    if (error) return UI.toast(error.message, true);
    UI.closeModal();
    UI.toast('Perubahan layanan rekening berhasil diproses.');
    Router.go('accounts');
  }
};
