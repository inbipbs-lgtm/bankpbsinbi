window.LoansMod = {
  FLOW: ['ao', 'analyst', 'bmgr', 'bm', 'financing', 'teller'],

  async render(view) {
    const { data: loans } = await window.sb
      .from('loans')
      .select('*, customers(full_name, cif_number), products(name, akad), accounts(account_number)')
      .order('created_at', { ascending: false });

    const role = window.Auth.currentProfile?.role;

    view.innerHTML = `
      <div class="card">
        <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;margin-bottom:12px;">
          <h3>Pembiayaan Konsumer, Emas, Mikro, Online & BEWIZE</h3>
          <button class="btn btn-primary btn-sm" onclick="LoansMod.openLoanForm()">+ Pengajuan Pembiayaan (AO)</button>
        </div>
        <div class="table-wrap">
          <table>
            <thead><tr><th>No. Akad</th><th>Nasabah</th><th>Produk</th><th>Plafond + Margin</th><th>Tenor</th><th>Posisi Meja</th><th>Status</th><th>Aksi</th></tr></thead>
            <tbody>
              ${(loans || []).map(l => {
                const canAdvance = l.status === 'INAU' && l.current_owner_role === role && l.created_by !== window.Auth.currentProfile?.id;
                const isDisburse = canAdvance && role === 'teller';
                return `
                <tr>
                  <td class="font-mono">${l.loan_number}</td>
                  <td>${l.customers?.full_name || '-'}</td>
                  <td>${l.products?.name || l.product_code}<br><span class="text-muted">${l.products?.akad || ''}</span></td>
                  <td>${UI.rupiah(l.total_obligation)}<br><span class="text-muted">Angs: ${UI.rupiah(l.monthly_installment)}/bln</span></td>
                  <td>${l.tenor_months} bln</td>
                  <td><span class="badge badge-IHLD">${(l.current_owner_role || '-').toUpperCase()}</span></td>
                  <td>${UI.badge(l.status)}</td>
                  <td style="display:flex;gap:4px;flex-wrap:wrap;">
                    ${canAdvance ? `<button class="btn btn-primary btn-sm" onclick="LoansMod.advanceLoan('${l.id}', '${l.current_owner_role}')">${isDisburse ? 'Cairkan Dana' : 'Setujui & Teruskan'}</button>` : ''}
                    <button class="btn btn-gold btn-sm" onclick="PrintMod.printLoan('${l.id}')">SP3/Akad</button>
                  </td>
                </tr>`;
              }).join('') || '<tr><td colspan="8" class="text-center text-muted">Belum ada pengajuan pembiayaan.</td></tr>'}
            </tbody>
          </table>
        </div>
      </div>`;
  },

  async openLoanForm() {
    const [cRes, aRes, pRes] = await Promise.all([
      window.sb.from('customers').select('id, cif_number, full_name').eq('status', 'LIVE'),
      window.sb.from('accounts').select('id, account_number, customers(full_name)').eq('status', 'LIVE'),
      window.sb.from('products').select('*').or('code.like.FIN-%,code.like.GLD-%,code.like.MKR-%,code.like.ONL-%,code.like.BIZ-%')
    ]);

    UI.openModal('Pengajuan Pembiayaan Syariah Baru', `
      <form onsubmit="LoansMod.saveLoan(event)">
        <div class="form-grid">
          <div class="form-group"><label>Nasabah</label>
            <select name="customer_id" class="form-control" required>${(cRes.data || []).map(c => `<option value="${c.id}">${c.cif_number} - ${c.full_name}</option>`).join('')}</select>
          </div>
          <div class="form-group"><label>Rekening Pencairan & Autodebet</label>
            <select name="account_id" class="form-control" required>${(aRes.data || []).map(a => `<option value="${a.id}">${a.account_number} - ${a.customers?.full_name}</option>`).join('')}</select>
          </div>
          <div class="form-group"><label>Produk Pembiayaan</label>
            <select name="product_code" class="form-control" required>${(pRes.data || []).map(p => `<option value="${p.code}">[${p.category}] ${p.name} (Margin ${p.margin_rate}%)</option>`).join('')}</select>
          </div>
          <div class="form-group"><label>Plafond Pokok (Rp)</label><input type="number" name="principal" class="form-control" value="10000000" min="500000" required></div>
          <div class="form-group"><label>Margin / Ujrah Total (Rp)</label><input type="number" name="margin" class="form-control" value="1500000" min="0" required></div>
          <div class="form-group"><label>Tenor (Bulan)</label><input type="number" name="tenor" class="form-control" value="12" min="1" max="240" required></div>
        </div>
        <div class="form-group mt-1"><label>Agunan / Objek Akad (SHM / BPKB / Emas Antam / SK)</label><input name="collateral_info" class="form-control" required placeholder="Contoh: Emas Antam 10 Gram / SHM No. 123"></div>
        <button type="submit" class="btn btn-primary mt-2">Kirim ke Analis (INAU)</button>
      </form>`);
  },

  async saveLoan(e) {
    e.preventDefault();
    const fd = new FormData(e.target);
    const principal = parseInt(fd.get('principal'), 10);
    const margin = parseInt(fd.get('margin'), 10);
    const tenor = parseInt(fd.get('tenor'), 10);
    const total = principal + margin;
    const monthly = Math.ceil(total / tenor);

    const { error } = await window.sb.from('loans').insert({
      loan_number: 'FIN-' + Date.now().toString().slice(-8),
      customer_id: fd.get('customer_id'),
      account_id: fd.get('account_id'),
      product_code: fd.get('product_code'),
      principal_amount: principal,
      margin_amount: margin,
      total_obligation: total,
      outstanding_balance: total,
      tenor_months: tenor,
      monthly_installment: monthly,
      collateral_info: fd.get('collateral_info'),
      status: 'INAU',
      current_owner_role: 'analyst',
      created_by: window.Auth.currentProfile?.id
    });
    if (error) return UI.toast(error.message, true);
    UI.closeModal();
    UI.toast('Pengajuan dikirim ke Analis (INAU)!');
    Router.go('loans');
  },

  async advanceLoan(id, currentRole) {
    const idx = this.FLOW.indexOf(currentRole);
    const { data: loan } = await window.sb.from('loans').select('*').eq('id', id).single();
    if (!loan) return;

    if (currentRole === 'teller') {
      const { data: tx, error: txErr } = await window.sb.from('transactions').insert({
        reference_number: 'DISB-' + Date.now().toString().slice(-8),
        type: 'PENCAIRAN_PEMBIAYAAN',
        status: 'INAU',
        amount: loan.principal_amount,
        customer_id: loan.customer_id,
        to_account_id: loan.account_id,
        created_by: loan.created_by
      }).select().single();
      if (txErr) return UI.toast(txErr.message, true);

      await window.sbHelpers.callRpc('approve_and_post_transaction', { p_tx_id: tx.id, p_approver_id: window.Auth.currentProfile.id });
      const rows = Array.from({ length: loan.tenor_months }, (_, i) => {
        const d = new Date(); d.setMonth(d.getMonth() + i + 1);
        return { loan_id: loan.id, installment_no: i + 1, due_date: d.toISOString().slice(0, 10), principal_due: Math.floor(loan.principal_amount / loan.tenor_months), margin_due: Math.floor(loan.margin_amount / loan.tenor_months), total_due: loan.monthly_installment };
      });
      await window.sb.from('installments').insert(rows);
      await window.sb.from('loans').update({ status: 'LIVE', disbursed_at: new Date().toISOString(), approved_by: window.Auth.currentProfile.id, approved_at: new Date().toISOString(), current_owner_role: 'collection' }).eq('id', id);
      UI.toast('Pembiayaan CAIR (LIVE), saldo rekening bertambah & jadwal angsuran terbentuk!');
    } else {
      const nextRole = this.FLOW[idx + 1] || 'teller';
      await window.sb.from('loans').update({ current_owner_role: nextRole }).eq('id', id);
      UI.toast('Disetujui! Berkas diteruskan ke meja ' + nextRole.toUpperCase());
    }
    Router.go('loans');
  }
};
