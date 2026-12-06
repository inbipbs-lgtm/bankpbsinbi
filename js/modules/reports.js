window.ReportsMod = {
  async render(view) {
    const [jRes, lRes, tRes] = await Promise.all([
      window.sb.from('journal_entries').select('*, journal_lines(*)').order('created_at', { ascending: false }).limit(25),
      window.sb.from('journal_lines').select('*'),
      window.sb.from('transactions').select('*').eq('status', 'LIVE').order('created_at', { ascending: false })
    ]);

    const trialMap = {};
    (lRes.data || []).forEach(ln => {
      if (!trialMap[ln.account_code]) {
        trialMap[ln.account_code] = { code: ln.account_code, name: ln.account_name, debit: 0, credit: 0 };
      }
      trialMap[ln.account_code].debit += Number(ln.debit || 0);
      trialMap[ln.account_code].credit += Number(ln.credit || 0);
    });
    const trialRows = Object.values(trialMap);
    const sumDr = trialRows.reduce((s, r) => s + r.debit, 0);
    const sumCr = trialRows.reduce((s, r) => s + r.credit, 0);

    view.innerHTML = `
      <div class="card">
        <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;margin-bottom:12px;">
          <h3>Neraca Saldo (Trial Balance)</h3>
          <div style="display:flex;gap:8px;">
            <button class="btn btn-gold btn-sm" onclick="PrintMod.printTrialBalance()">Cetak Neraca Saldo</button>
            <button class="btn btn-gold btn-sm" onclick="PrintMod.printTellerDaily()">Laporan Harian Teller</button>
            <button class="btn btn-outline btn-sm" onclick="PrintMod.printCashClosing()">Berita Acara Tutup Kas</button>
          </div>
        </div>
        <div class="table-wrap">
          <table>
            <thead><tr><th>Kode Akun</th><th>Nama Akun Buku Besar</th><th class="text-right">Total Debit</th><th class="text-right">Total Kredit</th></tr></thead>
            <tbody>
              ${trialRows.map(r => `<tr>
                <td class="font-mono">${r.code}</td><td>${r.name}</td>
                <td class="text-right">${UI.rupiah(r.debit)}</td><td class="text-right">${UI.rupiah(r.credit)}</td>
              </tr>`).join('') || '<tr><td colspan="4" class="text-center text-muted">Belum ada mutasi jurnal.</td></tr>'}
              <tr style="background:#F1F5F9;font-weight:700;">
                <td colspan="2">TOTAL NERACA SALDO (${sumDr === sumCr ? 'SEIMBANG' : 'SELISIH'})</td>
                <td class="text-right">${UI.rupiah(sumDr)}</td>
                <td class="text-right">${UI.rupiah(sumCr)}</td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      <div class="card">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;">
          <h3>Jurnal Umum Otomatis (Double-Entry)</h3>
          <button class="btn btn-gold btn-sm" onclick="PrintMod.printGeneralJournal()">Cetak Jurnal Umum</button>
        </div>
        <div class="table-wrap">
          <table>
            <thead><tr><th>No. Jurnal & Referensi</th><th>Tanggal</th><th>Rincian Akun</th><th class="text-right">Debit</th><th class="text-right">Kredit</th></tr></thead>
            <tbody>
              ${(jRes.data || []).map(j => (j.journal_lines || []).map((ln, idx) => `
                <tr>
                  <td class="font-mono">${idx === 0 ? j.journal_number + '<br><span class="text-muted">' + j.reference_number + '</span>' : ''}</td>
                  <td>${idx === 0 ? j.posting_date : ''}</td>
                  <td>${ln.account_code} - ${ln.account_name}</td>
                  <td class="text-right">${ln.debit > 0 ? UI.rupiah(ln.debit) : '-'}</td>
                  <td class="text-right">${ln.credit > 0 ? UI.rupiah(ln.credit) : '-'}</td>
                </tr>`).join('')).join('') || '<tr><td colspan="5" class="text-center text-muted">Belum ada jurnal terbentuk.</td></tr>'}
            </tbody>
          </table>
        </div>
      </div>`;
  }
};
