window.ApprovalsMod = {
  async render(view) {
    const me = window.Auth.currentProfile;
    const [cRes, aRes, tRes, pRes] = await Promise.all([
      window.sb.from('customers').select('*').in('status', ['INAU', 'IHLD']).order('created_at', { ascending: false }),
      window.sb.from('accounts').select('*, customers(full_name), products(name)').in('status', ['INAU', 'IHLD']).order('created_at', { ascending: false }),
      window.sb.from('transactions').select('*').in('status', ['INAU', 'IHLD']).order('created_at', { ascending: false }),
      window.sb.from('complaints').select('*, customers(full_name)').in('status', ['INAU', 'IHLD']).order('created_at', { ascending: false })
    ]);

    view.innerHTML = `
      <div class="card">
        <h3>Antrean Otorisasi Transaksi (Meja BOSM / Teller SPV)</h3>
        <div class="table-wrap mt-1">
          <table>
            <thead><tr><th>Referensi</th><th>Jenis</th><th>Nominal</th><th>Status</th><th>Aksi Checker</th></tr></thead>
            <tbody>
              ${(tRes.data || []).map(t => {
                const isSelf = t.created_by === me?.id;
                return `<tr>
                  <td class="font-mono">${t.reference_number}</td>
                  <td>${t.type}</td>
                  <td class="fw-bold">${UI.rupiah(t.amount)}</td>
                  <td>${UI.badge(t.status)}</td>
                  <td>${isSelf ? '<span class="text-muted">Maker sendiri</span>' : `
                    <button class="btn btn-primary btn-sm" onclick="ApprovalsMod.approveTx('${t.id}')">Setujui (LIVE)</button>
                    <button class="btn btn-outline btn-sm" onclick="ApprovalsMod.holdRecord('transactions','${t.id}')">Hold</button>
                    <button class="btn btn-danger btn-sm" onclick="ApprovalsMod.rejectRecord('transactions','${t.id}')">Tolak</button>`}
                  </td></tr>`;
              }).join('') || '<tr><td colspan="5" class="text-center text-muted">Tidak ada antrean transaksi.</td></tr>'}
            </tbody>
          </table>
        </div>
      </div>

      <div class="card">
        <h3>Antrean Otorisasi CIF & Pembukaan Rekening (Meja CS Supervisor)</h3>
        <div class="table-wrap mt-1">
          <table>
            <thead><tr><th>Objek</th><th>Nomor / Kode</th><th>Keterangan</th><th>Status</th><th>Aksi Checker</th></tr></thead>
            <tbody>
              ${(cRes.data || []).map(c => `<tr>
                <td>CIF Nasabah</td><td class="font-mono">${c.cif_number}</td><td>${c.full_name} (NIK: ${c.nik})</td><td>${UI.badge(c.status)}</td>
                <td>${c.created_by === me?.id ? '<span class="text-muted">Maker sendiri</span>' : `
                  <button class="btn btn-primary btn-sm" onclick="ApprovalsMod.approveEntity('customers','${c.id}')">Setujui</button>
                  <button class="btn btn-danger btn-sm" onclick="ApprovalsMod.rejectRecord('customers','${c.id}')">Tolak</button>`}</td>
              </tr>`).join('')}
              ${(aRes.data || []).map(a => `<tr>
                <td>Rekening</td><td class="font-mono">${a.account_number}</td><td>${a.customers?.full_name || '-'} - ${a.products?.name || a.product_code}</td><td>${UI.badge(a.status)}</td>
                <td>${a.created_by === me?.id ? '<span class="text-muted">Maker sendiri</span>' : `
                  <button class="btn btn-primary btn-sm" onclick="ApprovalsMod.approveEntity('accounts','${a.id}')">Setujui</button>
                  <button class="btn btn-danger btn-sm" onclick="ApprovalsMod.rejectRecord('accounts','${a.id}')">Tolak</button>`}</td>
              </tr>`).join('')}
              ${(pRes.data || []).map(p => `<tr>
                <td>Pengaduan</td><td class="font-mono">${p.ticket_number}</td><td>${p.customers?.full_name || '-'}: ${p.category}</td><td>${UI.badge(p.status)}</td>
                <td>${p.created_by === me?.id ? '<span class="text-muted">Maker sendiri</span>' : `
                  <button class="btn btn-primary btn-sm" onclick="ApprovalsMod.approveEntity('complaints','${p.id}')">Selesaikan</button>`}</td>
              </tr>`).join('')}
            </tbody>
          </table>
        </div>
      </div>`;
  },

  async approveTx(txId) {
    try {
      const res = await window.sbHelpers.callRpc('approve_and_post_transaction', {
        p_tx_id: txId,
        p_approver_id: window.Auth.currentProfile.id
      });
      UI.toast('Transaksi LIVE! Jurnal terbentuk: ' + res.journal_number);
      Router.go('approvals');
    } catch (err) {
      UI.toast('Otorisasi ditolak: ' + err.message, true);
    }
  },

  async approveEntity(table, id) {
    const { error } = await window.sb.from(table).update({
      status: 'LIVE',
      approved_by: window.Auth.currentProfile.id,
      approved_at: new Date().toISOString(),
      current_owner_role: 'backoffice'
    }).eq('id', id);
    if (error) return UI.toast(error.message, true);
    UI.toast('Data berhasil disetujui menjadi LIVE!');
    Router.go('approvals');
  },

  async holdRecord(table, id) {
    await window.sb.from(table).update({ status: 'IHLD' }).eq('id', id);
    UI.toast('Status diubah menjadi IHLD (Ditahan).');
    Router.go('approvals');
  },

  async rejectRecord(table, id) {
    const reason = prompt('Masukkan alasan penolakan:') || 'Ditolak oleh Supervisor';
    await window.sb.from(table).update({ status: 'REJECTED', rejection_reason: reason }).eq('id', id);
    UI.toast('Data ditolak.');
    Router.go('approvals');
  }
};
