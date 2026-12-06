window.TransactionsMod = {
  TX_TYPES: [
    'SETORAN_TUNAI',
    'PENARIKAN_TUNAI',
    'TRANSFER_SESAMA_BSI',
    'TRANSFER_BIFAST_SIMULASI',
    'TRANSFER_SKN_SIMULASI',
    'TRANSFER_RTGS_SIMULASI',
    'KLIRING_INKASO_SIMULASI',
    'PEMBAYARAN_QRIS_SIMULASI',
    'PAYMENT_POINT_TAGIHAN',
    'AUTODEBET_ANGSURAN',
    'ZISWAF_JADIBERKAH_CWLD',
    'TRADE_TREASURY_SIMULASI',
    'REMITANSI_SWIFT_SIMULASI'
  ],

  async render(view) {
    const { data: txs } = await window.sb
      .from('transactions')
      .select('*, from_acc:from_account_id(account_number), to_acc:to_account_id(account_number)')
      .order('created_at', { ascending: false })
      .limit(30);

    view.innerHTML = `
      <div class="card">
        <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;margin-bottom:12px;">
          <h3>Transaksi Teller, Transfer, Pembayaran, Sosial & Remitansi</h3>
          <button class="btn btn-primary btn-sm" onclick="TransactionsMod.openTxForm()">+ Input Transaksi Baru</button>
        </div>
        <div class="table-wrap">
          <table>
            <thead><tr><th>No. Referensi</th><th>Jenis Layanan</th><th>Rek. Sumber</th><th>Rek. Tujuan / Info</th><th>Nominal</th><th>Status</th><th>Cetak</th></tr></thead>
            <tbody>
              ${(txs || []).map(t => `
                <tr>
                  <td class="font-mono">${t.reference_number}</td>
                  <td>${t.type}</td>
                  <td class="font-mono">${t.from_acc?.account_number || 'KAS_TELLER'}</td>
                  <td class="font-mono">${t.to_acc?.account_number || (t.metadata?.external_target || '-')}</td>
                  <td class="fw-bold">${UI.rupiah(t.amount)}</td>
                  <td>${UI.badge(t.status)}</td>
                  <td><button class="btn btn-gold btn-sm" onclick="PrintMod.printTx('${t.id}')">Slip</button></td>
                </tr>`).join('') || '<tr><td colspan="7" class="text-center text-muted">Belum ada transaksi.</td></tr>'}
            </tbody>
          </table>
        </div>
      </div>`;
  },

  async openTxForm() {
    const { data: accs } = await window.sb
      .from('accounts')
      .select('id, account_number, balance, currency, customers(full_name)')
      .eq('status', 'LIVE');

    const opts = (accs || []).map(a =>
      `<option value="${a.id}">${a.account_number} - ${a.customers?.full_name} (${a.currency} ${Number(a.balance).toLocaleString('id-ID')})</option>`
    ).join('');

    UI.openModal('Input Transaksi Core Banking', `
      <form onsubmit="TransactionsMod.saveTx(event)">
        <div class="form-group"><label>Jenis Transaksi / Jasa</label>
          <select name="type" class="form-control" required>
            ${this.TX_TYPES.map(t => `<option value="${t}">${t}</option>`).join('')}
          </select>
        </div>
        <div class="form-grid mt-1">
          <div class="form-group"><label>Rekening Sumber (Kosongkan jika Setoran Tunai)</label>
            <select name="from_account_id" class="form-control"><option value="">-- Kas Tunai Teller --</option>${opts}</select>
          </div>
          <div class="form-group"><label>Rekening Tujuan Internal (Kosongkan jika Tarik/Eksternal)</label>
            <select name="to_account_id" class="form-control"><option value="">-- Kas / Tujuan Eksternal --</option>${opts}</select>
          </div>
          <div class="form-group"><label>Nominal (Integer Rupiah / Valas)</label>
            <input type="number" name="amount" class="form-control" min="1000" required placeholder="100000">
          </div>
          <div class="form-group"><label>Bank / Negara / Merchant Tujuan (BI-FAST/SWIFT/QRIS)</label>
            <input name="external_target" class="form-control" placeholder="Contoh: Bank Mandiri / SWIFT / Baznas">
          </div>
        </div>
        <div class="form-group mt-1"><label>Berita Acara / Keterangan Transaksi</label>
          <input name="memo" class="form-control" required placeholder="Setoran / Transfer / Pembayaran praktikum">
        </div>
        <button type="submit" class="btn btn-primary mt-2">Kirim ke Antrean Otorisasi (BOSM / Teller SPV)</button>
      </form>`);
  },

  async saveTx(e) {
    e.preventDefault();
    const fd = new FormData(e.target);
    const type = fd.get('type');
    const fromAcc = fd.get('from_account_id') || null;
    const toAcc = fd.get('to_account_id') || null;
    const amount = parseInt(fd.get('amount') || 0, 10);

    if (type !== 'SETORAN_TUNAI' && !fromAcc) {
      return UI.toast('Pilih rekening sumber untuk transaksi debet/transfer!', true);
    }
    if (fromAcc && toAcc && fromAcc === toAcc) {
      return UI.toast('Rekening sumber dan tujuan tidak boleh sama!', true);
    }

    const payload = {
      reference_number: 'TRX-' + Date.now().toString().slice(-9),
      type,
      status: 'INAU',
      amount,
      from_account_id: fromAcc,
      to_account_id: toAcc,
      created_by: window.Auth.currentProfile?.id,
      current_owner_role: 'bosm',
      metadata: {
        external_target: fd.get('external_target') || '',
        memo: fd.get('memo') || '',
        channel: type.includes('SIMULASI') ? 'SIMULASI' : 'CORE_TELLER'
      }
    };

    const { error } = await window.sb.from('transactions').insert(payload);
    if (error) return UI.toast('Gagal input transaksi: ' + error.message, true);
    UI.closeModal();
    UI.toast('Transaksi tersimpan (INAU) -> menunggu otorisasi BOSM!');
    Router.go('transactions');
  }
};
