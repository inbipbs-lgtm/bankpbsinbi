window.CustomersMod = {
  async render(view) {
    const [custRes, compRes] = await Promise.all([
      window.sb.from('customers').select('*').order('created_at', { ascending: false }),
      window.sb.from('complaints').select('*, customers(full_name)').order('created_at', { ascending: false })
    ]);

    view.innerHTML = `
      <div class="card">
        <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;margin-bottom:12px;">
          <h3>Data Nasabah (CIF) & Simulasi Dukcapil</h3>
          <div style="display:flex;gap:8px;">
            <button class="btn btn-primary btn-sm" onclick="CustomersMod.openNewCustomerForm()">+ CIF Baru</button>
            <button class="btn btn-outline btn-sm" onclick="CustomersMod.openComplaintForm()">+ Pengaduan</button>
          </div>
        </div>
        <div class="table-wrap">
          <table>
            <thead><tr><th>No. CIF</th><th>Nama Lengkap</th><th>NIK</th><th>Segmen</th><th>Dukcapil</th><th>Status</th><th>Aksi</th></tr></thead>
            <tbody>
              ${(custRes.data || []).map(c => `
                <tr>
                  <td class="font-mono">${c.cif_number}</td>
                  <td class="fw-bold">${c.full_name}</td>
                  <td class="font-mono">${c.nik}</td>
                  <td>${c.customer_segment}</td>
                  <td><span class="badge badge-LIVE">SIMULASI OK</span></td>
                  <td>${UI.badge(c.status)}</td>
                  <td><button class="btn btn-outline btn-sm" onclick="CustomersMod.editCustomer('${c.id}')">Ubah</button></td>
                </tr>`).join('')}
            </tbody>
          </table>
        </div>
      </div>
      <div class="card">
        <h3 class="mb-1">Tiket Pengaduan Nasabah</h3>
        <div class="table-wrap">
          <table>
            <thead><tr><th>No. Tiket</th><th>Nasabah</th><th>Kategori</th><th>Keluhan</th><th>Status</th><th>Aksi</th></tr></thead>
            <tbody>
              ${(compRes.data || []).map(p => `
                <tr>
                  <td class="font-mono">${p.ticket_number}</td>
                  <td>${p.customers?.full_name || '-'}</td>
                  <td>${p.category}</td>
                  <td>${p.description}</td>
                  <td>${UI.badge(p.status)}</td>
                  <td><button class="btn btn-gold btn-sm" onclick="PrintMod.printComplaint('${p.id}')">Cetak</button></td>
                </tr>`).join('') || '<tr><td colspan="6" class="text-center text-muted">Belum ada pengaduan.</td></tr>'}
            </tbody>
          </table>
        </div>
      </div>`;
  },

  openNewCustomerForm() {
    UI.openModal('Pembukaan CIF Nasabah Baru (Dukcapil Simulasi)', `
      <form onsubmit="CustomersMod.saveCustomer(event)">
        <div class="form-grid">
          <div class="form-group"><label>Nama Lengkap (Sesuai KTP)</label><input name="full_name" class="form-control" required placeholder="Contoh: Hasan Basri Al-Bantani"></div>
          <div class="form-group"><label>NIK (16 Digit)</label><input name="nik" maxlength="16" minlength="16" class="form-control" required placeholder="3671010101900001"></div>
          <div class="form-group"><label>Nama Ibu Kandung</label><input name="mother_maiden_name" class="form-control" required></div>
          <div class="form-group"><label>Tempat Lahir</label><input name="birth_place" class="form-control" required></div>
          <div class="form-group"><label>Tanggal Lahir</label><input type="date" name="birth_date" class="form-control" required></div>
          <div class="form-group"><label>Jenis Kelamin</label><select name="gender" class="form-control"><option value="L">Laki-laki</option><option value="P">Perempuan</option></select></div>
          <div class="form-group"><label>No. HP</label><input name="phone" class="form-control" required placeholder="081234567890"></div>
          <div class="form-group"><label>Pekerjaan</label><input name="occupation" class="form-control" required></div>
          <div class="form-group"><label>Penghasilan Bulanan (Rp)</label><input type="number" name="monthly_income" class="form-control" value="5000000" required></div>
          <div class="form-group"><label>Segmen Nasabah</label><select name="customer_segment" class="form-control"><option value="REGULER">REGULER</option><option value="PRIORITAS">PRIORITAS</option><option value="PRIVATE">BSI PRIVATE</option></select></div>
        </div>
        <div class="form-group mt-1"><label>Alamat Lengkap</label><input name="address" class="form-control" required></div>
        <button type="submit" class="btn btn-primary mt-2">Simpan & Kirim ke CS Supervisor (INAU)</button>
      </form>`);
  },

  async saveCustomer(e) {
    e.preventDefault();
    const fd = new FormData(e.target);
    const payload = Object.fromEntries(fd.entries());
    payload.cif_number = 'CIF-' + Date.now().toString().slice(-8);
    payload.monthly_income = parseInt(payload.monthly_income || 0, 10);
    payload.status = 'INAU';
    payload.current_owner_role = 'csspv';
    payload.created_by = window.Auth.currentProfile?.id;

    const { error } = await window.sb.from('customers').insert(payload);
    if (error) return UI.toast('Gagal simpan CIF: ' + error.message, true);
    UI.closeModal();
    UI.toast('CIF berhasil dibuat (INAU) -> dikirim ke CS Supervisor!');
    Router.go('customers');
  },

  async editCustomer(id) {
    const { data: c } = await window.sb.from('customers').select('*').eq('id', id).single();
    if (!c) return;
    UI.openModal('Ubah Data Nasabah - ' + c.cif_number, `
      <form onsubmit="CustomersMod.updateCustomer(event, '${id}')">
        <div class="form-group"><label>Alamat Baru</label><input name="address" value="${c.address}" class="form-control" required></div>
        <div class="form-group mt-1"><label>No. HP Baru</label><input name="phone" value="${c.phone}" class="form-control" required></div>
        <div class="form-group mt-1"><label>Segmen</label><select name="customer_segment" class="form-control"><option ${c.customer_segment==='REGULER'?'selected':''}>REGULER</option><option ${c.customer_segment==='PRIORITAS'?'selected':''}>PRIORITAS</option><option ${c.customer_segment==='PRIVATE'?'selected':''}>PRIVATE</option></select></div>
        <button type="submit" class="btn btn-primary mt-2">Ajukan Perubahan (INAU ke CSSPV)</button>
      </form>`);
  },

  async updateCustomer(e, id) {
    e.preventDefault();
    const fd = new FormData(e.target);
    const { error } = await window.sb.from('customers').update({
      address: fd.get('address'),
      phone: fd.get('phone'),
      customer_segment: fd.get('customer_segment'),
      status: 'INAU',
      current_owner_role: 'csspv'
    }).eq('id', id);
    if (error) return UI.toast(error.message, true);
    UI.closeModal();
    UI.toast('Perubahan data nasabah dikirim ke CSSPV.');
    Router.go('customers');
  },

  async openComplaintForm() {
    const { data: custs } = await window.sb.from('customers').select('id, cif_number, full_name');
    UI.openModal('Input Pengaduan Nasabah', `
      <form onsubmit="CustomersMod.saveComplaint(event)">
        <div class="form-group"><label>Pilih Nasabah</label>
          <select name="customer_id" class="form-control" required>
            ${(custs || []).map(c => `<option value="${c.id}">${c.cif_number} - ${c.full_name}</option>`).join('')}
          </select>
        </div>
        <div class="form-group mt-1"><label>Kategori Pengaduan</label>
          <select name="category" class="form-control"><option>Kartu Tertelan / Gagal ATM</option><option>Selisih Transaksi / QRIS</option><option>Blokir / Ganti Buku Tabungan</option><option>Layanan Pembiayaan</option></select>
        </div>
        <div class="form-group mt-1"><label>Kronologi Keluhan</label><textarea name="description" class="form-control" rows="3" required></textarea></div>
        <button type="submit" class="btn btn-primary mt-2">Kirim Pengaduan ke CSSPV</button>
      </form>`);
  },

  async saveComplaint(e) {
    e.preventDefault();
    const fd = new FormData(e.target);
    const { error } = await window.sb.from('complaints').insert({
      ticket_number: 'TKT-' + Date.now().toString().slice(-7),
      customer_id: fd.get('customer_id'),
      category: fd.get('category'),
      description: fd.get('description'),
      status: 'INAU',
      current_owner_role: 'csspv',
      created_by: window.Auth.currentProfile?.id
    });
    if (error) return UI.toast(error.message, true);
    UI.closeModal();
    UI.toast('Tiket pengaduan dikirim ke CS Supervisor.');
    Router.go('customers');
  }
};
