window.UI = {
  LOGO_FALLBACK: 'data:image/svg+xml;utf8,' + encodeURIComponent(
    '<svg xmlns="http://w3.org" viewBox="0 0 80 80">' +
    '<rect width="80" height="80" rx="14" fill="#0F766E"/>' +
    '<circle cx="40" cy="40" r="28" fill="none" stroke="#D4AF37" stroke-width="4"/>' +
    '<text x="40" y="45" text-anchor="middle" fill="#FFFFFF" font-family="sans-serif" font-weight="bold" font-size="16">INBI</text>' +
    '</svg>'
  ),

  rupiah(num) {
    const n = Number(num || 0);
    return 'Rp ' + n.toLocaleString('id-ID');
  },

  formatDate(dt) {
    if (!dt) return '-';
    return new Date(dt).toLocaleString('id-ID', { timeZone: 'Asia/Jakarta' });
  },

  badge(status) {
    const s = status || 'DRAFT';
    return `<span class="badge badge-${s}">${s}</span>`;
  },

  toast(msg, isError = false) {
    const old = document.getElementById('app-toast');
    if (old) old.remove();
    const el = document.createElement('div');
    el.id = 'app-toast';
    el.className = 'toast';
    if (isError) el.style.borderLeftColor = '#DC2626';
    el.textContent = msg;
    document.body.appendChild(el);
    setTimeout(() => el.remove(), 3500);
  },

  openModal(title, bodyHtml) {
    this.closeModal();
    const wrap = document.createElement('div');
    wrap.id = 'app-modal';
    wrap.className = 'modal-backdrop';
    wrap.innerHTML = `
      <div class="modal-box">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px;">
          <h3>${title}</h3>
          <button class="btn btn-outline btn-sm no-print" onclick="UI.closeModal()">Tutup</button>
        </div>
        <div>${bodyHtml}</div>
      </div>`;
    document.body.appendChild(wrap);
  },

  closeModal() {
    const m = document.getElementById('app-modal');
    if (m) m.remove();
  }
};
