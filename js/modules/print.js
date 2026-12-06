window.PrintMod = {
  renderLayout(title, subtitle, bodyHtml) {
    const officer = window.Auth.currentProfile?.full_name || 'Petugas Praktikum';
    const nowStr = new Date().toLocaleString('id-ID', { timeZone: 'Asia/Jakarta' });
    UI.openModal('Pratinjau Cetak A4 - ' + title, `
      <div class="no-print mb-2" style="display:flex;gap:8px;justify-content:flex-end;">
        <button class="btn btn-gold" onclick="window.print()">Cetak / Simpan PDF (A4)</button>
      </div>
      <div id="print-area" class="print-sheet">
        <div class="print-header">
          <img src="assets/logo.png" onerror="this.src=UI.LOGO_FALLBACK" alt="Logo Kampus">
          <div>
            <h3 style="margin:0;">LABORATORIUM BANK MINI SYARIAH - BANKPBSINBI</h3>
            <div style="font-size:12px;">Prodi Perbankan Syariah - Institut Binamadani Indonesia (Simulasi Praktikum)</div>
            <div style="font-size:13px;font-weight:700;margin-top:4px;">${title} ${subtitle ? '- ' + subtitle : ''}</div>
          </div>
        </div>
        <div>${bodyHtml}</div>
        <div class="print-sign">
          <div>Nasabah / Pemohon<br><br><br>( .............................. )</div>
          <div>Dicetak: ${nowStr} WIB<br>Petugas: <b>${officer}</b><br><br>( .............................. )</div>
        </div>
      </div>`);
  },

  async printStatement(accountId) {
    const [aRes, tRes] = await Promise.all([
      window.sb.from('accounts').select('*, customers(*), products(*)').eq('id', accountId).single(),
      window.sb.from('transactions').select('*').eq('status', 'LIVE').or(`from_account_id.eq.${accountId},to_account_id.eq.${accountId}`).order('created_at', { ascending: true })
    ]);
    const a = aRes.data;
    if (!a) return;
    let running = Number(a.balance);
    const txs = tRes.data || [];
    txs.forEach(t => { running += (t.from_account_id === accountId ? Number(t.amount) : -Number(t.amount)); });
    const saldoAwal = Math.max(0, running);
    let cursor = saldoAwal;

    const rows = txs.map(t => {
      const isDebet = t.from_account_id === accountId;
      cursor = isDebet ? cursor - Number(t.amount) : cursor + Number(t.amount);
      return `<tr><td>${UI.formatDate(t.created_at)}</td><td class="font-mono">${t.reference_number}</td><td>${t.type}</td>
        <td class="text-right">${isDebet ? UI.rupiah(t.amount) : '-'}</td>
        <td class="text-right">${!isDebet ? UI.rupiah(t.amount) : '-'}</td>
        <td class="text-right">${UI.rupiah(cursor)}</td></tr>`;
    }).join('');

    this.renderLayout('REKENING KORAN NASABAH', a.account_number, `
      <p><b>Nama Nasabah:</b> ${a.customers?.full_name} (${a.customers?.cif_number})<br>
      <b>Produk / Akad:</b> ${a.products?.name} (${a.products?.akad}) | <b>Saldo Awal Periode:</b> ${UI.rupiah(saldoAwal)}</p>
      <table class="print-table">
        <thead><tr><th>Tanggal</th><th>Referensi</th><th>Transaksi</th><th>Debet</th><th>Kredit</th><th>Saldo</th></tr></thead>
        <tbody>${rows || '<tr><td colspan="6" class="text-center">Tidak ada mutasi pada periode ini.</td></tr>'}</tbody>
      </table>
      <p class="mt-1"><b>Saldo Akhir Rekening: ${UI.rupiah(a.balance)}</b></p>`);
  },

  async printTx(txId) {
    const { data: t } = await window.sb.from('transactions').select('*, from_acc:from_account_id(account_number), to_acc:to_account_id(account_number)').eq('id', txId).single();
    if (!t) return;
    this.renderLayout('SLIP TRANSAKSI & BUKTI OTORISASI', t.reference_number, `
      <table class="print-table">
        <tr><th>No. Referensi</th><td class="font-mono">${t.reference_number}</td></tr>
        <tr><th>Jenis Layanan</th><td>${t.type}</td></tr>
        <tr><th>Rekening Sumber</th><td>${t.from_acc?.account_number || 'KAS TUNAI TELLER'}</td></tr>
        <tr><th>Rekening / Tujuan</th><td>${t.to_acc?.account_number || (t.metadata?.external_target || '-')}</td></tr>
        <tr><th>Nominal</th><td class="fw-bold">${UI.rupiah(t.amount)}</td></tr>
        <tr><th>Status Otorisasi</th><td>${t.status}</td></tr>
        <tr><th>Keterangan</th><td>${t.metadata?.memo || '-'}</td></tr>
      </table>`);
  },

  async printLoan(loanId) {
    const [lRes, iRes] = await Promise.all([
      window.sb.from('loans').select('*, customers(*), products(*)').eq('id', loanId).single(),
      window.sb.from('installments').select('*').eq('loan_id', loanId).order('installment_no', { ascending: true })
    ]);
    const l = lRes.data;
    if (!l) return;
    this.renderLayout('SP3, AKAD PEMBIAYAAN & JADWAL ANGSURAN', l.loan_number, `
      <p><b>Nasabah:</b> ${l.customers?.full_name} (${l.customers?.cif_number}) | <b>Produk:</b> ${l.products?.name} (${l.products?.akad})<br>
      <b>Pokok:</b> ${UI.rupiah(l.principal_amount)} | <b>Margin:</b> ${UI.rupiah(l.margin_amount)} | <b>Total Kewajiban:</b> ${UI.rupiah(l.total_obligation)} (${l.tenor_months} Bulan)<br>
      <b>Agunan / Objek Akad:</b> ${l.collateral_info || '-'}</p>
      <table class="print-table">
        <thead><tr><th>Angsuran Ke</th><th>Jatuh Tempo</th><th>Pokok</th><th>Margin</th><th>Total Angsuran</th><th>Status</th></tr></thead>
        <tbody>${(iRes.data || []).map(i => `<tr><td>${i.installment_no}</td><td>${i.due_date}</td><td>${UI.rupiah(i.principal_due)}</td><td>${UI.rupiah(i.margin_due)}</td><td>${UI.rupiah(i.total_due)}</td><td>${i.status}</td></tr>`).join('') || '<tr><td colspan="6" class="text-center">Jadwal terbentuk setelah pencairan Teller.</td></tr>'}</tbody>
      </table>`);
  },

  async printGeneralJournal() {
    const { data: js } = await window.sb.from('journal_entries').select('*, journal_lines(*)').order('created_at', { ascending: false }).limit(50);
    let dr = 0, cr = 0;
    const rows = (js || []).map(j => (j.journal_lines || []).map(ln => {
      dr += Number(ln.debit); cr += Number(ln.credit);
      return `<tr><td class="font-mono">${j.reference_number}</td><td>${j.posting_date}</td><td>${ln.account_code} - ${ln.account_name}</td><td class="text-right">${UI.rupiah(ln.debit)}</td><td class="text-right">${UI.rupiah(ln.credit)}</td></tr>`;
    }).join('')).join('');
    this.renderLayout('JURNAL UMUM', 'DOUBLE-ENTRY', `<table class="print-table"><thead><tr><th>Referensi</th><th>Tanggal</th><th>Akun</th><th>Debit</th><th>Kredit</th></tr></thead><tbody>${rows}<tr><th colspan="3">TOTAL SEIMBANG</th><th class="text-right">${UI.rupiah(dr)}</th><th class="text-right">${UI.rupiah(cr)}</th></tr></tbody></table>`);
  },

  async printTrialBalance() { this.printGeneralJournal(); },
  async printTellerDaily() { this.printGeneralJournal(); },
  async printCashClosing() {
    this.renderLayout('BERITA ACARA TUTUP KAS TELLER', 'AKHIR HARI', `<p>Dengan ini dinyatakan bahwa transaksi kas harian telah dicocokkan dengan sistem Core Banking <b>bankpbsinbi</b> dalam status seimbang (Simulasi Praktikum).</p>`);
  },
  async printComplaint(id) {
    const { data: p } = await window.sb.from('complaints').select('*, customers(full_name)').eq('id', id).single();
    if (!p) return;
    this.renderLayout('FORMULIR PENGADUAN NASABAH', p.ticket_number, `<p><b>Nasabah:</b> ${p.customers?.full_name}<br><b>Kategori:</b> ${p.category}<br><b>Keluhan:</b> ${p.description}<br><b>Status:</b> ${p.status}</p>`);
  }
};
