window.Router = {
  currentPage: 'dashboard',

  MENUS: [
    { id: 'dashboard', label: 'Dashboard', icon: '🏠' },
    { id: 'customers', label: 'Nasabah & CIF', icon: '👤' },
    { id: 'accounts', label: 'Rekening & Produk', icon: '💳' },
    { id: 'transactions', label: 'Transaksi & Jasa', icon: '💸' },
    { id: 'loans', label: 'Pembiayaan', icon: '🏦' },
    { id: 'approvals', label: 'Otorisasi', icon: '✅' },
    { id: 'reports', label: 'Jurnal & Laporan', icon: '📊' },
    { id: 'admin', label: 'Kontrol & EOD', icon: '⚙️' }
  ],

  init(profile) {
    this.renderNav();
    this.go('dashboard');
  },

  renderNav() {
    const side = document.getElementById('sidebar-menu');
    const bot = document.getElementById('bottom-menu');
    if (side) {
      side.innerHTML = this.MENUS.map(m =>
        `<button class="nav-item ${this.currentPage === m.id ? 'active' : ''}" onclick="Router.go('${m.id}')">${m.icon} ${m.label}</button>`
      ).join('');
    }
    if (bot) {
      bot.innerHTML = this.MENUS.slice(0, 5).map(m =>
        `<button class="${this.currentPage === m.id ? 'active' : ''}" onclick="Router.go('${m.id}')"><span>${m.icon}</span><span>${m.label.split(' ')[0]}</span></button>`
      ).join('');
    }
  },

  async go(pageId) {
    this.currentPage = pageId;
    this.renderNav();
    const view = document.getElementById('main-view');
    if (!view) return;
    view.innerHTML = '<div class="card">Memuat data real-time...</div>';

    try {
      if (pageId === 'dashboard') await this.renderDashboard(view);
      else if (pageId === 'customers' && window.CustomersMod) await window.CustomersMod.render(view);
      else if (pageId === 'accounts' && window.AccountsMod) await window.AccountsMod.render(view);
      else if (pageId === 'transactions' && window.TransactionsMod) await window.TransactionsMod.render(view);
      else if (pageId === 'loans' && window.LoansMod) await window.LoansMod.render(view);
      else if (pageId === 'approvals' && window.ApprovalsMod) await window.ApprovalsMod.render(view);
      else if (pageId === 'reports' && window.ReportsMod) await window.ReportsMod.render(view);
      else if (pageId === 'admin' && window.AdminMod) await window.AdminMod.render(view);
      else view.innerHTML = `<div class="card">Modul <b>${pageId}</b> sedang disiapkan.</div>`;
    } catch (err) {
      view.innerHTML = `<div class="card" style="color:var(--danger)">Gagal memuat halaman: ${err.message}</div>`;
    }
  },

  async renderDashboard(view) {
    const [cRes, aRes, tRes, lRes] = await Promise.all([
      window.sb.from('customers').select('id', { count: 'exact', head: true }),
      window.sb.from('accounts').select('balance, status'),
      window.sb.from('transactions').select('*').order('created_at', { ascending: false }).limit(8),
      window.sb.from('loans').select('outstanding_balance, status')
    ]);
    const totalDpk = (aRes.data || []).filter(a => a.status === 'LIVE').reduce((s, a) => s + Number(a.balance || 0), 0);
    const totalPembiayaan = (lRes.data || []).filter(l => l.status === 'LIVE').reduce((s, l) => s + Number(l.outstanding_balance || 0), 0);
    const antreanInau = (tRes.data || []).filter(t => t.status === 'INAU').length;

    view.innerHTML = `
      <div class="grid-4">
        <div class="card stat-card"><div class="text-muted">Total Nasabah (CIF)</div><div class="stat-value">${cRes.count || 0}</div></div>
        <div class="card stat-card gold"><div class="text-muted">Dana Pihak Ketiga (LIVE)</div><div class="stat-value">${UI.rupiah(totalDpk)}</div></div>
        <div class="card stat-card"><div class="text-muted">Outstanding Pembiayaan</div><div class="stat-value">${UI.rupiah(totalPembiayaan)}</div></div>
        <div class="card stat-card gold"><div class="text-muted">Antrean Otorisasi</div><div class="stat-value">${antreanInau}</div></div>
      </div>
      <div class="card">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;">
          <h3>Aktivitas Transaksi Terkini (Real-Time)</h3>
          <button class="btn btn-primary btn-sm" onclick="Router.go('transactions')">+ Transaksi Baru</button>
        </div>
        <div class="table-wrap">
          <table>
            <thead><tr><th>Referensi</th><th>Jenis</th><th>Nominal</th><th>Pemilik Antrean</th><th>Status</th></tr></thead>
            <tbody>
              ${(tRes.data || []).map(t => `
                <tr>
                  <td class="font-mono">${t.reference_number}</td>
                  <td>${t.type}</td>
                  <td>${UI.rupiah(t.amount)}</td>
                  <td>${t.current_owner_role || '-'}</td>
                  <td>${UI.badge(t.status)}</td>
                </tr>`).join('') || '<tr><td colspan="5" class="text-center text-muted">Belum ada transaksi hari ini.</td></tr>'}
            </tbody>
          </table>
        </div>
      </div>`;
  }
};
