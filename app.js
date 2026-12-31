(() => {
  const urlParams = new URLSearchParams(window.location.search);
  let sessionToken = localStorage.getItem('nottaid_session_token') || '';
  let activePhone = urlParams.get('wa') || localStorage.getItem('nottaid_phone') || '';
  if (activePhone) localStorage.setItem('nottaid_phone', activePhone);
  let state = null;
  const savedSpaceRaw = urlParams.get('space') || localStorage.getItem('nottaid_space_id') || '';
  let activeSpaceId = /^\d+$/.test(savedSpaceRaw) ? Number(savedSpaceRaw) : null;
  let activeView = 'dashboard';
  let pendingAuthPhone = '';

  const VIEW_META = {
    dashboard: ['Beranda & Arus Kas', 'Ringkasan arus kas, rem belanja harian, dan urusan kita.'],
    household: ['Keuangan & Investasi', 'Kantong anggaran, portofolio investasi, target goal, patungan & tagihan.'],
    schedule: ['Jadwal & Kalender', 'Kalender interaktif, budget acara, tugas rumah & daftar belanja.'],
    maintenance: ['Rumah & Kendaraan', 'Pantau servis motor/mobil per KM, pajak STNK & perawatan rumah.'],
    berdua: ['Ruang Kita', 'Sapaan ke widget HP pasangan, kartu obrolan, momen & jurnal kita.'],
    compare: ['Tentang Notta', 'Super-App Pasangan oleh <a href="https://instagram.com/napokev" target="_blank" rel="noopener noreferrer" class="napokev-link">Napokev</a>.'],
  };

  const $ = (sel) => document.querySelector(sel);
  const $$ = (sel) => Array.from(document.querySelectorAll(sel));

  function fmtRp(val) {
    const n = Math.round(Number(val) || 0);
    const sign = n < 0 ? '-' : '';
    return `${sign}Rp${Math.abs(n).toLocaleString('id-ID')}`;
  }

  function pocketSvg(name) {
    const n = String(name || '').toLowerCase();
    if (n.includes('makan') || n.includes('kopi') || n.includes('jajan')) {
      return '<svg class="pocket-ico-svg" viewBox="0 0 24 24" fill="none" stroke="#EA580C" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M5 10h11v4a5 5 0 0 1-5 5h-1a5 5 0 0 1-5-5v-4Z" fill="#FFEDD5"/><path d="M16 11h1.8a2.2 2.2 0 0 1 0 4.4H16M8 6.5v1.5M12 6.5v1.5"/></svg>';
    }
    if (n.includes('transport') || n.includes('bensin') || n.includes('ojol')) {
      return '<svg class="pocket-ico-svg" viewBox="0 0 24 24" fill="none" stroke="#0284C7" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M5 14.5 6.8 9a2 2 0 0 1 1.9-1.4h6.6a2 2 0 0 1 1.9 1.4l1.8 5.5v3.5h-2v-1.5H7V18H5v-3.5Z" fill="#E0F2FE"/><circle cx="8" cy="14" r="1" fill="#0284C7"/><circle cx="16" cy="14" r="1" fill="#0284C7"/></svg>';
    }
    if (n.includes('tagihan') || n.includes('utilitas') || n.includes('listrik')) {
      return '<svg class="pocket-ico-svg" viewBox="0 0 24 24" fill="none" stroke="#7C3AED" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M13 3.5 6 13h5l-1 7.5 8-10h-5l0-7Z" fill="#EDE9FE"/></svg>';
    }
    if (n.includes('pokok') || n.includes('kebutuhan') || n.includes('belanja')) {
      return '<svg class="pocket-ico-svg" viewBox="0 0 24 24" fill="none" stroke="#009B52" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M6 8h12l-1 11a2 2 0 0 1-2 1.8H9A2 2 0 0 1 7 19L6 8Z" fill="#DCFCE7"/><path d="M9 8V6.5a3 3 0 0 1 6 0V8"/></svg>';
    }
    if (n.includes('hiburan') || n.includes('hobi')) {
      return '<svg class="pocket-ico-svg" viewBox="0 0 24 24" fill="none" stroke="#DB2777" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3.5 14.1 9.4 20 11.5l-5.9 2.1L12 19.5l-2.1-5.9L4 11.5l5.9-2.1L12 3.5Z" fill="#FCE7F3"/></svg>';
    }
    if (n.includes('tabung') || n.includes('darurat')) {
      return '<svg class="pocket-ico-svg" viewBox="0 0 24 24" fill="none" stroke="#0D9488" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3.5 5 6.5v5.3c0 4.5 3 7.6 7 8.7 4-1.1 7-4.2 7-8.7V6.5l-7-3Z" fill="#CCFBF1"/><path d="m9.2 12 1.9 2 3.9-4"/></svg>';
    }
    return '<svg class="pocket-ico-svg" viewBox="0 0 24 24" fill="none" stroke="#009B52" stroke-width="1.9"><rect x="3.5" y="6.5" width="17" height="12.5" rx="3" fill="#DCFCE7"/><path d="M15 11.2h5.5v3.2H15a1.6 1.6 0 0 1 0-3.2Z"/></svg>';
  }

  function esc(str) {
    return String(str || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function showToast(msg) {
    const el = $('#toast');
    el.textContent = msg;
    el.classList.remove('hidden');
    clearTimeout(el._t);
    el._t = setTimeout(() => el.classList.add('hidden'), 2800);
  }

  const API_BASE = window.location.hostname.endsWith('github.io')
    ? 'https://9router.tail15f841.ts.net:8443/nottaid/api'
    : './api';

  async function api(path, opts = {}) {
    const headers = { 'Content-Type': 'application/json', ...(opts.headers || {}) };
    if (sessionToken) headers.Authorization = `Bearer ${sessionToken}`;
    const res = await fetch(`${API_BASE}${path}`, {
      ...opts,
      headers,
    });
    const data = await res.json();
    if (res.status === 401 && data.auth_required) {
      sessionToken = '';
      localStorage.removeItem('nottaid_session_token');
      showAuthGate(false);
    }
    if (!res.ok) {
      const err = new Error(data.error || 'Terjadi kesalahan');
      err.status = res.status;
      err.data = data;
      throw err;
    }
    return data;
  }

  function setAuthStatus(msg = '', isOk = false) {
    const box = $('#authErrorBox');
    if (!box) return;
    if (!msg) {
      box.classList.add('hidden');
      box.textContent = '';
      return;
    }
    box.textContent = msg;
    box.className = `auth-status${isOk ? ' ok' : ''}`;
  }

  function resetAuthToPhone() {
    $('#authGateTitle').textContent = 'Masuk ke Notta';
    $('#authGateSub').textContent = 'Amankan catatan keuanganmu pakai Nomor WA & PIN 6 digit.';
    $('#authPhoneForm')?.classList.remove('hidden');
    $('#authPinLoginForm')?.classList.add('hidden');
    $('#authPinSetupForm')?.classList.add('hidden');
    setAuthStatus('');
  }

  function showAuthGate(allowCancel = false) {
    const gate = $('#authGate');
    if (!gate) return;
    gate.classList.remove('hidden');
    resetAuthToPhone();
    const phoneInput = $('#authPhoneInput');
    if (phoneInput && !phoneInput.value && activePhone) {
      phoneInput.value = activePhone;
    }
    const cancelBtn = $('#authCancelSwitchBtn');
    if (cancelBtn) {
      cancelBtn.classList.toggle('hidden', !(allowCancel && sessionToken));
    }
  }

  function hideAuthGate() {
    $('#authGate')?.classList.add('hidden');
    setAuthStatus('');
  }

  async function checkPhoneForPin(rawPhone) {
    const btn = $('#authNextBtn');
    setAuthStatus('');
    if (btn) {
      btn.disabled = true;
      btn.textContent = 'Memeriksa...';
    }
    try {
      const res = await api('/auth/check', {
        method: 'POST',
        body: JSON.stringify({ phone: rawPhone }),
      });
      pendingAuthPhone = res.phone || rawPhone;
      $('#authPhoneForm')?.classList.add('hidden');
      if (res.has_pin) {
        $('#authGateTitle').textContent = res.name ? `Halo, ${res.name}` : 'Masukkan PIN';
        $('#authGateSub').textContent = 'Masukkan PIN 6 digit untuk membuka catatan keuanganmu.';
        $('#authLoginPhoneText').textContent = res.phone_masked || `+${pendingAuthPhone}`;
        $('#authPinLoginForm')?.classList.remove('hidden');
        const pinIn = $('#authPinLoginInput');
        if (pinIn) {
          pinIn.value = '';
          setTimeout(() => pinIn.focus(), 60);
        }
      } else {
        $('#authGateTitle').textContent = res.exists ? `Amankan Profil ${res.name || 'Kamu'}` : 'Buat Akun Notta';
        $('#authGateSub').textContent = res.exists
          ? 'Buat PIN 6 digit sekali saja supaya progress lamamu aman terkunci.'
          : 'Isi nama panggilan & buat PIN 6 digit untuk akun barumu.';
        $('#authSetupPhoneText').textContent = res.phone_masked || `+${pendingAuthPhone}`;
        const nameGrp = $('#authSetupNameGroup');
        if (nameGrp) nameGrp.classList.toggle('hidden', Boolean(res.exists));
        $('#authPinSetupForm')?.classList.remove('hidden');
        const newPinIn = $('#authPinNewInput');
        const confPinIn = $('#authPinConfirmInput');
        if (newPinIn) newPinIn.value = '';
        if (confPinIn) confPinIn.value = '';
        setTimeout(() => {
          if (!res.exists) $('#authSetupNameInput')?.focus();
          else newPinIn?.focus();
        }, 60);
      }
    } catch (err) {
      setAuthStatus(err.message || 'Gagal memeriksa nomor WA.');
    } finally {
      if (btn) {
        btn.disabled = false;
        btn.textContent = 'Lanjut';
      }
    }
  }

  function openChangePinModal() {
    openModal(
      'Ganti PIN Keamanan',
      `<form id="changePinForm">
        <div class="form-group">
          <label>PIN Lama (6 Digit)</label>
          <input name="old_pin" type="password" inputmode="numeric" maxlength="6" required class="form-input auth-otp-input" placeholder="••••••" />
        </div>
        <div class="form-group">
          <label>PIN Baru (6 Digit)</label>
          <input name="new_pin" type="password" inputmode="numeric" maxlength="6" required class="form-input auth-otp-input" placeholder="••••••" />
        </div>
        <div class="form-group">
          <label>Ulangi PIN Baru</label>
          <input name="confirm_pin" type="password" inputmode="numeric" maxlength="6" required class="form-input auth-otp-input" placeholder="••••••" />
        </div>
        <button type="submit" class="btn btn-primary" style="width:100%;justify-content:center">Simpan PIN Baru</button>
      </form>`
    );
    $('#changePinForm')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      const fd = new FormData(e.target);
      const oldPin = String(fd.get('old_pin') || '').replace(/\D+/g, '');
      const newPin = String(fd.get('new_pin') || '').replace(/\D+/g, '');
      const confPin = String(fd.get('confirm_pin') || '').replace(/\D+/g, '');
      if (newPin.length !== 6) return showToast('PIN baru harus 6 digit angka.');
      if (newPin !== confPin) return showToast('Konfirmasi PIN baru tidak sama.');
      try {
        await api('/auth/pin/change', {
          method: 'POST',
          body: JSON.stringify({ old_pin: oldPin, new_pin: newPin }),
        });
        closeModal();
        showToast('PIN keamanan berhasil diganti.');
      } catch (err) {
        showToast(err.message);
      }
    });
  }

  function switchView(view) {
    activeView = view;
    $$('.view').forEach((v) => v.classList.toggle('active', v.id === `view-${view}`));
    $$('.nav-btn, .mnav-btn').forEach((b) => b.classList.toggle('active', b.dataset.view === view));
    const [title, sub] = VIEW_META[view] || VIEW_META.dashboard;
    $('#pageTitle').textContent = title;
    $('#pageSub').innerHTML = sub;
    if (typeof syncFabTheme === 'function') syncFabTheme(view);
    if (typeof closeFabMenu === 'function') closeFabMenu();
  }

  async function loadState(spaceId = activeSpaceId, silent = false) {
    const qs = new URLSearchParams();
    if (activePhone) qs.set('phone', activePhone);
    if (spaceId) qs.set('space_id', String(spaceId));
    const nextState = await api(`/bootstrap?${qs.toString()}`);
    state = nextState;
    activeSpaceId = state.active_space.id;
    localStorage.setItem('nottaid_space_id', String(activeSpaceId));
    if (state.account && state.account.phone) {
      activePhone = state.account.phone;
      localStorage.setItem('nottaid_phone', activePhone);
    }
    renderAll(silent);
  }

  function renderAll(silent = false) {
    if (!state) return;
    renderSpaces();
    renderDashboard();
    renderHousehold();
    renderCoupleModules();
    renderWhatsApp(silent);
    renderAI();
  }

  function renderSpaces() {
    if (state.account) {
      const badge = $('#accountBadge');
      if (badge) badge.textContent = `📱 ${state.account.name} (+${state.account.phone})`;
      const initialEl = $('#profileAvatarInitial');
      if (initialEl) {
        const ch = String(state.account.name || 'K').trim().charAt(0).toUpperCase() || 'K';
        initialEl.textContent = ch;
      }
    }
    if (state.webhook) {
      const u = $('#webhookUrlBox');
      const t = $('#webhookTokenBox');
      if (u) u.textContent = state.webhook.url;
      if (t) t.textContent = state.webhook.verify_token;
      const connected = Boolean(state.webhook.meta_connected || state.webhook.gateway_connected);
      const statusEl = $('#waConnectionStatus');
      const badgeEl = $('#waGatewayBadge');
      if (statusEl) {
        statusEl.textContent = connected
          ? 'Terhubung WhatsApp Asli · Online · Sinkron Live'
          : 'Simulator Chat WA · Tersambung ke SQLite (WA HP belum disambung)';
      }
      if (badgeEl) {
        badgeEl.textContent = connected
          ? (state.webhook.gateway_phone ? `WA Asli (+${state.webhook.gateway_phone})` : 'WA Asli Aktif')
          : (state.webhook.gateway_state === 'qr' ? 'Menunggu Scan QR' : 'Mode Simulator');
        badgeEl.className = `badge wa-status-pill ${connected ? 'badge-mint' : 'badge-amber'}`;
      }
    }
    const opts =
      state.spaces
        .map((s) => `<option value="${s.id}" ${s.id === state.active_space.id ? 'selected' : ''}>${esc(s.name)}</option>`)
        .join('') + '<option value="__create_new__">+ Tambah Wallet Baru...</option>';
    $('#spaceSelect').innerHTML = opts;
    $('#mobileSpaceSelect').innerHTML = opts;

    $('#spaceMembers').innerHTML = state.members
      .map((m) => `<span class="member-chip"><i class="member-dot" style="background:${m.avatar_color}"></i>${esc(m.name)}</span>`)
      .join('');
  }

  function setProgress(el, pct) {
    const clamped = Math.min(100, Math.max(0, pct));
    el.style.width = `${clamped}%`;
    el.classList.toggle('over', pct >= 100);
    el.classList.toggle('warn', pct >= 75 && pct < 100);
  }

  function renderDashboard() {
    const s = state.summary;
    $('#kpiNet').textContent = fmtRp(s.net_cashflow);
    $('#kpiNetSub').textContent = `Masuk ${fmtRp(s.total_income)} · Keluar ${fmtRp(s.total_expense)}`;
    $('#kpiExpense').textContent = fmtRp(s.total_expense);
    $('#kpiBurnSub').textContent = `Rata-rata ${fmtRp(s.avg_daily_burn)}/hari`;
    $('#kpiToday').textContent = fmtRp(s.today_expense);
    $('#kpiBrakeSub').textContent = `${s.daily_brake_pct}% dari batas ${fmtRp(s.daily_limit)}`;
    setProgress($('#kpiBrakeBar'), s.daily_brake_pct);

    const scCard = $('#shortcutPromoCard');
    if (scCard) {
      const dismissed = localStorage.getItem('nottaid_hide_sc_promo') === '1';
      const connected = Boolean(state?.shortcut?.connected);
      scCard.classList.toggle('hidden', dismissed || connected);
    }

    $('#sidebarBrakePct').textContent = `${s.daily_brake_pct}%`;
    $('#sidebarBrakeText').textContent = `${fmtRp(s.today_expense)} / ${fmtRp(s.daily_limit)}`;
    setProgress($('#sidebarBrakeBar'), s.daily_brake_pct);

    $('#kpiHealth').textContent = `${s.health_score}/100`;
    const badge = $('#kpiHealthBadge');
    badge.textContent = s.health_label;
    badge.className = 'hero-health-pill';
    $('#kpiSavingsSub').textContent = s.health_breakdown && !s.health_breakdown.has_activity
      ? 'Belum ada transaksi · Ketuk info'
      : `Rasio tabungan ${s.savings_rate}% · Ketuk info`;

    renderCashflowChart(state.daily_series);

    const insHtml = state.ai_insights
      .map(
        (i) => `
        <div class="insight-item ${esc(i.type)}">
          <h4>${esc(i.title)}</h4>
          <p>${esc(i.body)}</p>
        </div>`
      )
      .join('');
    $('#dashboardInsights').innerHTML = insHtml || '<p class="muted">Belum ada sorotan baru.</p>';
    $('#aiFullInsights').innerHTML = insHtml || '<p class="muted">Belum ada sorotan baru.</p>';

    const MONTHS_ID = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
    const fmtShortDate = (d) => {
      const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(d || ''));
      if (!m) return esc(d || '');
      const mon = MONTHS_ID[Math.max(0, Math.min(11, parseInt(m[2], 10) - 1))] || m[2];
      return `${parseInt(m[3], 10)} ${mon}`;
    };
    const openTxId = $('#recentTxList .tx-swipe-wrap.open')?.dataset?.txId || null;
    $('#recentTxList').innerHTML = state.transactions.slice(0, 12).map((tx) => {
      const sign = tx.type === 'income' ? '+' : '-';
      const splitBadge = tx.split_type === 'equal' ? '<span class="src-tag src-tag-split">Patungan</span>' : '';
      const isOpen = openTxId && String(tx.id) === String(openTxId) ? ' open' : '';
      return `
        <div class="tx-swipe-wrap${isOpen}" data-tx-id="${tx.id}">
          <div class="tx-swipe-actions">
            <button class="tx-swipe-del" type="button" title="Hapus transaksi" aria-label="Hapus transaksi" data-del-tx="${tx.id}">
              <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><path d="M4 7h16M9 7V5a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2M7 7l1 12a1.5 1.5 0 0 0 1.5 1.4h5a1.5 1.5 0 0 0 1.5-1.4L17 7"/></svg>
              <span>Hapus</span>
            </button>
          </div>
          <div class="tx-row">
            <div class="tx-ico">${pocketSvg(tx.pocket_name)}</div>
            <div class="tx-main">
              <div class="tx-top">
                <div class="tx-title">${esc(tx.description)}</div>
                <div class="tx-amt num ${tx.type}">${sign}${fmtRp(tx.amount)}</div>
              </div>
              <div class="tx-bottom">
                <div class="tx-meta">
                  <span>${esc(tx.pocket_name)}</span>
                  <span>·</span>
                  <span>${fmtShortDate(tx.date)} ${esc(tx.time)}</span>
                  ${splitBadge}
                </div>
              </div>
            </div>
          </div>
        </div>`;
    }).join('') || '<p class="muted">Belum ada transaksi di ruang ini.</p>';
  }

  function renderCashflowChart(series) {
    const maxVal = Math.max(100000, ...series.map((d) => Math.max(d.income, d.expense)));
    const w = 520;
    const h = 190;
    const padL = 12;
    const padB = 28;
    const plotH = h - padB - 18;
    const step = (w - padL * 2) / series.length;

    const bars = series
      .map((d, idx) => {
        const x = padL + idx * step + step * 0.16;
        const bw = step * 0.28;
        const hInc = Math.max(2, (d.income / maxVal) * plotH);
        const hExp = Math.max(2, (d.expense / maxVal) * plotH);
        return `
          <g>
            <rect x="${x}" y="${18 + plotH - hInc}" width="${bw}" height="${hInc}" rx="6" fill="#00AA5B" opacity="0.92">
              <title>${d.label} Pemasukan: ${fmtRp(d.income)}</title>
            </rect>
            <rect x="${x + bw + 4}" y="${18 + plotH - hExp}" width="${bw}" height="${hExp}" rx="6" fill="#F97316" opacity="0.9">
              <title>${d.label} Pengeluaran: ${fmtRp(d.expense)}</title>
            </rect>
            <text x="${x + bw}" y="${h - 8}" text-anchor="middle" fill="#64748B" font-size="11" font-weight="600">${esc(d.label)}</text>
          </g>`;
      })
      .join('');

    $('#cashflowChart').innerHTML = `
      <svg viewBox="0 0 ${w} ${h}" width="100%" height="205" role="img" aria-label="Grafik arus kas 7 hari">
        <line x1="${padL}" y1="${18 + plotH}" x2="${w - padL}" y2="${18 + plotH}" stroke="#E2E8F0" />
        ${bars}
      </svg>`;
  }

  function renderHousehold() {
    const invBar = $('#inviteCodeBar');
    if (invBar && state.active_space) {
      const code = state.active_space.invite_code || '------';
      invBar.innerHTML = `
        <div>
          <strong>Undang Pasangan/Keluarga ke Ruang Ini:</strong>
          <span class="muted">kirim <code>gabung ${esc(code)}</code> ke Bot WA Notta atau pakai kode </span>
          <span class="badge badge-mint">${esc(code)}</span>
        </div>
        <button id="btnCopyInvite" class="btn btn-ghost btn-sm" type="button">Salin Kode</button>`;
      $('#btnCopyInvite').addEventListener('click', () => {
        navigator.clipboard?.writeText(`gabung ${code}`);
        showToast(`Disalin: gabung ${code}`);
      });
    }
    $('#pocketsGrid').innerHTML = state.pockets
      .map((p) => {
        const barCls = p.status === 'over' ? 'over' : p.status === 'warning' ? 'warn' : '';
        return `
          <article class="pocket-card">
            <div class="pocket-top">
              <div class="pocket-name"><span>${pocketSvg(p.name)}</span><span>${esc(p.name)}</span></div>
              <button class="link-btn" data-edit-pocket="${p.id}">Atur kuota</button>
            </div>
            <div class="progress-track">
              <div class="progress-fill ${barCls}" style="width:${Math.min(100, p.pct)}%"></div>
            </div>
            <div class="pocket-nums num">
              <span>Terpakai ${fmtRp(p.spent)}</span>
              <strong>Sisa ${fmtRp(p.remaining)}</strong>
            </div>
            <div class="row-between">
              <small class="muted">Kuota ${fmtRp(p.monthly_limit)}/bln</small>
              <span class="badge ${p.rollover_enabled ? 'badge-mint' : 'badge-amber'}">${p.rollover_enabled ? 'Rollover aktif' : 'Reset bulanan'}</span>
            </div>
          </article>`;
      })
      .join('');

    const sp = state.splits;
    $('#splitCountBadge').textContent = `${sp.shared_tx_count} transaksi bersama`;
    $('#splitSummaryBox').textContent = sp.settlement_text;
    $('#splitMembersList').innerHTML = sp.balances
      .map((b) => {
        const netLabel = b.net > 0 ? `+${fmtRp(b.net)} (lebih bayar)` : b.net < 0 ? `${fmtRp(b.net)} (perlu ganti)` : 'Seimbang';
        const netCls = b.net > 0 ? 'badge-mint' : b.net < 0 ? 'badge-amber' : 'badge-cyan';
        return `
          <div class="split-row">
            <div>
              <strong>${esc(b.name)}</strong>
              <div class="muted">Bayar ${fmtRp(b.paid)} · Porsi ${fmtRp(b.share)}</div>
            </div>
            <span class="badge ${netCls} num">${netLabel}</span>
          </div>`;
      })
      .join('');

    if (sp.suggestion) {
      $('#splitActionRow').innerHTML = `
        <button id="btnSettleSplit" class="btn btn-primary btn-sm">Tandai Lunas (${esc(sp.suggestion.from_name)} → ${esc(sp.suggestion.to_name)} ${fmtRp(sp.suggestion.amount)})</button>`;
      $('#btnSettleSplit').addEventListener('click', async () => {
        const res = await api('/splits/settle', {
          method: 'POST',
          body: JSON.stringify({ space_id: activeSpaceId, ...sp.suggestion }),
        });
        state = res.state;
        renderAll();
        showToast('Patungan rumah tangga ditandai lunas.');
      });
    } else {
      $('#splitActionRow').innerHTML = '';
    }

    $('#recurringList').innerHTML = state.recurring_bills
      .map((b) => `
        <div class="rec-row">
          <div>
            <strong>${esc(b.pocket_icon)} ${esc(b.title)}</strong>
            <div class="muted">Jatuh tempo tgl ${b.due_day} · ${esc(b.pocket_name)} · ${fmtRp(b.amount)}</div>
          </div>
          ${
            b.status === 'paid'
              ? '<span class="badge badge-mint">Lunas bulan ini</span>'
              : `<button class="btn btn-primary btn-sm" data-pay-bill="${b.id}">Bayar & Catat</button>`
          }
        </div>`)
      .join('') || '<p class="muted">Belum ada tagihan rutin.</p>';
  }

  function renderWhatsApp(silent = false) {
    const typeTag = { receipt: '🧾 Foto Struk', voice: '🎙️ Voice Note', notif: '🏦 Notifikasi Bank' };
    const body = $('#waChatBody');
    const msgs = state.whatsapp_messages || [];
    const sig = `${activeSpaceId}:${msgs.length}:${msgs.length ? msgs[msgs.length - 1].id : 0}`;
    if (silent && body.dataset.sig === sig) return;
    body.dataset.sig = sig;
    body.innerHTML = msgs
      .map((m) => {
        const meta = m.meta || {};
        if (m.sender === 'user') {
          const badge = typeTag[m.input_type] ? `<div style="font-size:0.74rem;color:#00E599;margin-bottom:4px">${typeTag[m.input_type]}</div>` : '';
          return `
            <div class="wa-msg user">
              ${badge}
              <div>${esc(m.text)}</div>
              <span class="wa-time">${esc(meta.time || '')} ✓✓</span>
            </div>`;
        }
        const itemsHtml = (meta.items || [])
          .map(
            (it, idx) => `
            <div class="wa-bot-item">
              <strong>${idx + 1}. ${esc(it.description)} — ${fmtRp(it.amount)}</strong>
              <div style="font-size:0.8rem;color:#94A3B8">↳ Kantong: ${esc(it.pocket)} (${it.type === 'income' ? 'Pemasukan' : 'Pengeluaran'})</div>
            </div>`
          )
          .join('');

        const pocketsHtml = (meta.pockets || [])
          .map(
            (p) => `<div class="wa-bot-item">${esc(p.icon)} <strong>${esc(p.name)}</strong> · Sisa ${fmtRp(p.remaining)} / ${fmtRp(p.limit)}</div>`
          )
          .join('');

        const todayLine =
          meta.today_total !== undefined
            ? `<div style="margin-top:6px;font-size:0.82rem;color:#38BDF8">Total belanja hari ini: <strong>${fmtRp(meta.today_total)}</strong> / ${fmtRp(meta.daily_limit)}</div>`
            : '';

        return `
          <div class="wa-msg bot">
            <div class="wa-bot-head">${esc(m.text)}</div>
            ${itemsHtml}
            ${pocketsHtml}
            ${todayLine}
            ${meta.note ? `<div class="wa-bot-note">${esc(meta.note)}</div>` : ''}
            <div class="wa-actions">
              <button class="wa-act-btn" data-goto="dashboard">Lihat Grafik</button>
              <button class="wa-act-btn" data-wa-cmd="sisa kantong">Cek Kantong</button>
              <button class="wa-act-btn" data-wa-cmd="batal">Batalkan Terakhir</button>
            </div>
            <span class="wa-time">${esc(meta.time || '')}</span>
          </div>`;
      })
      .join('');
    body.scrollTop = body.scrollHeight;
  }

  function renderAI() {
    const feed = $('#aiChatFeed');
    if (!feed.dataset.init) {
      feed.dataset.init = '1';
      feed.innerHTML = `
        <div class="ai-bubble bot">
          Halo! Aku <strong>Notta AI</strong>. Aku sudah membaca data arus kas, kantong, dan patungan di ruang aktifmu. Pilih pertanyaan cepat di atas atau ketik skenario apa saja.
        </div>`;
    }
  }

  async function sendWhatsApp(text, inputType = 'text') {
    const clean = (text || '').trim();
    if (!clean) return;
    const submitBtn = $('#waForm button[type="submit"]');
    if (submitBtn) submitBtn.disabled = true;
    try {
      const splitEqual = $('#waSplitEqual').checked;
      const res = await api('/whatsapp/simulate', {
        method: 'POST',
        body: JSON.stringify({
          space_id: activeSpaceId,
          phone: activePhone,
          text: clean,
          input_type: inputType,
          split_equal: splitEqual,
        }),
      });
      state = res.state;
      renderAll();
      $('#waInput').value = '';
      showToast('Pesan WhatsApp diproses otomatis.');
    } catch (err) {
      showToast(`Gagal mengirim pesan: ${err.message}`);
    } finally {
      if (submitBtn) submitBtn.disabled = false;
    }
  }

  async function askAI(question) {
    const q = (question || '').trim();
    if (!q) return;
    const feed = $('#aiChatFeed');
    feed.insertAdjacentHTML('beforeend', `<div class="ai-bubble user">${esc(q)}</div>`);
    $('#aiInput').value = '';
    feed.scrollTop = feed.scrollHeight;

    const res = await api('/ai/chat', {
      method: 'POST',
      body: JSON.stringify({ space_id: activeSpaceId, question: q }),
    });
    const statsHtml = (res.highlights || [])
      .map((h) => `<div class="ai-stat"><span>${esc(h.label)}:</span> <strong>${esc(h.value)}</strong></div>`)
      .join('');
    feed.insertAdjacentHTML(
      'beforeend',
      `<div class="ai-bubble bot"><div>${esc(res.answer)}</div>${statsHtml ? `<div class="ai-highlights">${statsHtml}</div>` : ''}</div>`
    );
    feed.scrollTop = feed.scrollHeight;
  }

  function openModal(title, html) {
    $('#modalTitle').textContent = title;
    $('#modalBody').innerHTML = html;
    $('#modalOverlay').classList.remove('hidden');
  }
  function closeModal() {
    $('#modalOverlay').classList.add('hidden');
  }

  function openQuickAddModal() {
    openModal(
      'Catat Cepat Otomatis',
      `<form id="quickTxForm" class="quick-smart-form">
        <p class="muted" style="margin:0 0 10px;font-size:0.84rem">Cukup ketik santai, kategori &amp; kantong langsung dipilih otomatis.</p>
        <div class="form-group">
          <input
            id="quickSmartInput"
            name="text"
            type="text"
            required
            autocomplete="off"
            enterkeyhint="done"
            class="form-input quick-smart-input"
            placeholder="Misal: makan 25k atau kopi 20k parkir 5k"
          />
        </div>
        <div class="quick-smart-examples">
          <button type="button" class="wa-chip" data-quick-fill="makan 25k">makan 25k</button>
          <button type="button" class="wa-chip" data-quick-fill="bensin 35k">bensin 35k</button>
          <button type="button" class="wa-chip" data-quick-fill="kopi 20k parkir 5k">kopi 20k parkir 5k</button>
        </div>
        <button id="quickSmartSubmit" type="submit" class="btn btn-primary" style="width:100%;margin-top:12px">Simpan Otomatis</button>
      </form>`
    );

    const inputEl = $('#quickSmartInput');
    setTimeout(() => inputEl?.focus(), 40);

    $$('[data-quick-fill]').forEach((chip) => {
      chip.addEventListener('click', () => {
        if (!inputEl) return;
        inputEl.value = chip.dataset.quickFill || '';
        inputEl.focus();
      });
    });

    $('#quickTxForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      const raw = (inputEl?.value || '').trim();
      if (!raw) return;
      const btn = $('#quickSmartSubmit');
      if (btn) {
        btn.disabled = true;
        btn.textContent = 'Menyimpan...';
      }
      try {
        const res = await api('/transactions/quick', {
          method: 'POST',
          body: JSON.stringify({
            space_id: activeSpaceId,
            phone: activePhone,
            text: raw,
          }),
        });
        state = res.state;
        renderAll();
        closeModal();
        const items = res.items || [];
        if (items.length === 1) {
          showToast(`Tercatat: ${items[0].description} ${fmtRp(items[0].amount)} → ${items[0].pocket}`);
        } else if (items.length > 1) {
          showToast(`${items.length} transaksi tercatat otomatis!`);
        } else {
          showToast('Transaksi berhasil dicatat.');
        }
      } catch (err) {
        showToast(err.message);
        if (btn) {
          btn.disabled = false;
          btn.textContent = 'Simpan Otomatis';
        }
      }
    });
  }

  function openPocketModal(pocket = null) {
    openModal(
      pocket ? `Atur Kantong: ${pocket.name}` : 'Tambah Kantong Baru',
      `<form id="pocketForm">
        ${
          pocket
            ? ''
            : `<div class="form-row">
                <div class="form-group"><label>Nama Kantong</label><input name="name" required class="form-input" placeholder="Misal: Kesehatan" /></div>
                <div class="form-group"><label>Ikon</label><input name="icon" value="🩺" class="form-input" /></div>
              </div>`
        }
        <div class="form-group">
          <label>Kuota Bulanan (Rp)</label>
          <input name="monthly_limit" type="number" min="0" step="50000" required class="form-input" value="${pocket ? pocket.monthly_limit : 500000}" />
        </div>
        <div class="form-group">
          <label class="wa-split-toggle"><input type="checkbox" name="rollover_enabled" ${!pocket || pocket.rollover_enabled ? 'checked' : ''} /> Aktifkan rollover sisa anggaran ke bulan depan</label>
        </div>
        <button type="submit" class="btn btn-primary" style="width:100%">Simpan Kantong</button>
      </form>`
    );
    $('#pocketForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      const fd = new FormData(e.target);
      const res = await api('/pockets', {
        method: 'POST',
        body: JSON.stringify({
          space_id: activeSpaceId,
          id: pocket ? pocket.id : null,
          name: fd.get('name') || (pocket ? pocket.name : ''),
          icon: fd.get('icon') || (pocket ? pocket.icon : '💰'),
          monthly_limit: Number(fd.get('monthly_limit')),
          rollover_enabled: Boolean(fd.get('rollover_enabled')),
        }),
      });
      state = res.state;
      renderAll();
      closeModal();
      showToast('Pengaturan kantong disimpan.');
    });
  }

  function openRecurringModal() {
    const pocketOpts = state.pockets.map((p) => `<option value="${p.id}">${esc(p.icon)} ${esc(p.name)}</option>`).join('');
    const memberOpts = state.members.map((m) => `<option value="${m.id}">${esc(m.name)}</option>`).join('');
    openModal(
      'Tambah Tagihan Rutin',
      `<form id="recForm">
        <div class="form-group"><label>Nama Tagihan</label><input name="title" required class="form-input" placeholder="Contoh: WiFi Rumah / Cicilan" /></div>
        <div class="form-row">
          <div class="form-group"><label>Nominal (Rp)</label><input name="amount" type="number" min="1000" required class="form-input" placeholder="300000" /></div>
          <div class="form-group"><label>Tanggal Jatuh Tempo</label><input name="due_day" type="number" min="1" max="31" value="10" required class="form-input" /></div>
        </div>
        <div class="form-row">
          <div class="form-group"><label>Kantong</label><select name="pocket_id" class="form-input">${pocketOpts}</select></div>
          <div class="form-group"><label>Penanggung Jawab</label><select name="member_id" class="form-input">${memberOpts}</select></div>
        </div>
        <button type="submit" class="btn btn-primary" style="width:100%">Simpan Tagihan Rutin</button>
      </form>`
    );
    $('#recForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      const fd = new FormData(e.target);
      const res = await api('/recurring', {
        method: 'POST',
        body: JSON.stringify({
          space_id: activeSpaceId,
          title: fd.get('title'),
          amount: Number(fd.get('amount')),
          due_day: Number(fd.get('due_day')),
          pocket_id: Number(fd.get('pocket_id')),
          member_id: Number(fd.get('member_id')),
        }),
      });
      state = res.state;
      renderAll();
      closeModal();
      showToast('Tagihan rutin ditambahkan.');
    });
  }

  function openEditTxModal(txId) {
    const tx = (state?.transactions || []).find((x) => String(x.id) === String(txId));
    if (!tx) return;
    const pocketOpts = (state?.pockets || [])
      .map((p) => `<option value="${p.id}" ${Number(p.id) === Number(tx.pocket_id) ? 'selected' : ''}>${esc(p.name)}</option>`)
      .join('');
    openModal(
      'Edit Transaksi',
      `<form id="editTxForm">
        <div class="form-group">
          <label>Keterangan</label>
          <input id="editTxDesc" name="description" type="text" required class="form-input" value="${esc(tx.description)}" placeholder="Misal: Makan siang, Kopi, Transfer" />
        </div>
        <div class="form-row">
          <div class="form-group">
            <label>Nominal (Rp)</label>
            <input id="editTxAmt" name="amount" type="number" inputmode="numeric" min="1" step="1" required class="form-input" value="${Math.round(Number(tx.amount) || 0)}" />
          </div>
          <div class="form-group">
            <label>Jenis</label>
            <select name="type" class="form-input">
              <option value="expense" ${tx.type === 'expense' ? 'selected' : ''}>Pengeluaran</option>
              <option value="income" ${tx.type === 'income' ? 'selected' : ''}>Pemasukan</option>
            </select>
          </div>
        </div>
        <div class="form-group">
          <label>Kategori / Kantong</label>
          <select name="pocket_id" class="form-input">
            ${pocketOpts || '<option value="">Umum</option>'}
          </select>
        </div>
        <div class="form-row">
          <div class="form-group">
            <label>Tanggal</label>
            <input name="date" type="date" class="form-input" value="${esc(tx.date || '')}" />
          </div>
          <div class="form-group">
            <label>Jam</label>
            <input name="time" type="time" class="form-input" value="${esc(tx.time || '')}" />
          </div>
        </div>
        <div style="display:flex;gap:8px;margin-top:12px">
          <button type="button" id="editTxCancel" class="btn btn-soft" style="flex:1">Batal</button>
          <button type="submit" id="editTxSubmit" class="btn btn-primary" style="flex:2">Simpan Perubahan</button>
        </div>
      </form>`
    );

    setTimeout(() => {
      const descEl = $('#editTxDesc');
      if (descEl) {
        descEl.focus();
        descEl.select();
      }
    }, 40);

    $('#editTxCancel')?.addEventListener('click', closeModal);

    $('#editTxForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      const fd = new FormData(e.target);
      const description = String(fd.get('description') || '').trim();
      const amount = Number(fd.get('amount') || 0);
      if (!description || !(amount > 0)) {
        showToast('Isi keterangan dan nominal yang valid.');
        return;
      }
      const btn = $('#editTxSubmit');
      if (btn) {
        btn.disabled = true;
        btn.textContent = 'Menyimpan...';
      }
      try {
        const res = await api(`/transactions/${tx.id}`, {
          method: 'PUT',
          body: JSON.stringify({
            description,
            amount,
            type: String(fd.get('type') || tx.type),
            pocket_id: fd.get('pocket_id') ? Number(fd.get('pocket_id')) : null,
            date: String(fd.get('date') || tx.date),
            time: String(fd.get('time') || tx.time),
          }),
        });
        state = res.state;
        renderAll();
        closeModal();
        showToast('Detail transaksi diperbarui.');
      } catch (err) {
        showToast(err.message);
        if (btn) {
          btn.disabled = false;
          btn.textContent = 'Simpan Perubahan';
        }
      }
    });
  }

  // Swipe-left-to-delete & hold-tap-to-edit for Transaksi Terbaru (touch & mouse)
  (() => {
    const ACTION_W = 84;
    const HOLD_MS = 420;
    let active = null;
    let suppressClickUntil = 0;
    const closeAllSwipes = (exceptWrap) => {
      document.querySelectorAll('.tx-swipe-wrap.open').forEach((w) => {
        if (w !== exceptWrap) w.classList.remove('open');
      });
    };
    const clearHold = (ctx) => {
      if (!ctx) return;
      if (ctx.holdTimer) {
        clearTimeout(ctx.holdTimer);
        ctx.holdTimer = null;
      }
      ctx.row?.classList.remove('holding');
    };
    const startDrag = (row, clientX, clientY) => {
      const wrap = row.closest('.tx-swipe-wrap');
      if (!wrap) return;
      const isOpen = wrap.classList.contains('open');
      const ctx = {
        wrap,
        row,
        startX: clientX,
        startY: clientY,
        baseOffset: isOpen ? -ACTION_W : 0,
        lastX: isOpen ? -ACTION_W : 0,
        locked: null,
        moved: false,
        held: false,
        holdTimer: null,
      };
      active = ctx;
      if (!isOpen) {
        row.classList.add('holding');
        ctx.holdTimer = setTimeout(() => {
          if (active !== ctx || ctx.locked || ctx.moved) return;
          ctx.held = true;
          ctx.holdTimer = null;
          row.classList.remove('holding');
          suppressClickUntil = Date.now() + 450;
          if (navigator.vibrate) {
            try { navigator.vibrate(18); } catch {}
          }
          const txId = wrap.dataset.txId;
          active = null;
          if (txId) openEditTxModal(txId);
        }, HOLD_MS);
      }
    };
    const moveDrag = (clientX, clientY, ev) => {
      if (!active) return;
      const dx = clientX - active.startX;
      const dy = clientY - active.startY;
      if (!active.locked) {
        if (Math.abs(dx) < 6 && Math.abs(dy) < 6) return;
        clearHold(active);
        if (Math.abs(dy) > Math.abs(dx)) {
          active.locked = 'v';
          return;
        }
        active.locked = 'h';
        active.moved = true;
        active.row.classList.add('dragging');
        active.wrap.classList.add('swiping');
        closeAllSwipes(active.wrap);
      }
      if (active.locked !== 'h') return;
      if (ev && ev.cancelable) ev.preventDefault();
      const nextX = Math.max(-(ACTION_W + 12), Math.min(0, active.baseOffset + dx));
      active.lastX = nextX;
      active.row.style.transform = `translate3d(${nextX}px, 0, 0)`;
    };
    const endDrag = () => {
      if (!active) return;
      const ctx = active;
      clearHold(ctx);
      const { wrap, row, locked, lastX } = ctx;
      active = null;
      if (locked === 'h') {
        suppressClickUntil = Date.now() + 280;
        row.classList.remove('dragging');
        wrap.classList.remove('swiping');
        row.style.transform = '';
        if (lastX <= -(ACTION_W * 0.45)) {
          closeAllSwipes(wrap);
          wrap.classList.add('open');
        } else {
          wrap.classList.remove('open');
        }
      }
    };

    document.addEventListener('contextmenu', (e) => {
      if (e.target.closest('.tx-row')) e.preventDefault();
    });

    document.addEventListener('touchstart', (e) => {
      const row = e.target.closest('.tx-row');
      if (!row || e.touches.length !== 1) return;
      startDrag(row, e.touches[0].clientX, e.touches[0].clientY);
    }, { passive: true });
    document.addEventListener('touchmove', (e) => {
      if (!active || e.touches.length !== 1) return;
      moveDrag(e.touches[0].clientX, e.touches[0].clientY, e);
    }, { passive: false });
    document.addEventListener('touchend', endDrag, { passive: true });
    document.addEventListener('touchcancel', endDrag, { passive: true });

    document.addEventListener('mousedown', (e) => {
      if (e.button !== 0) return;
      const row = e.target.closest('.tx-row');
      if (!row) return;
      startDrag(row, e.clientX, e.clientY);
    });
    document.addEventListener('mousemove', (e) => {
      if (!active) return;
      moveDrag(e.clientX, e.clientY, e);
    });
    document.addEventListener('mouseup', endDrag);

    document.addEventListener('click', (e) => {
      if (Date.now() < suppressClickUntil) return;
      if (e.target.closest('.tx-swipe-del')) return;
      const openWrap = e.target.closest('.tx-swipe-wrap.open');
      if (openWrap && e.target.closest('.tx-row')) {
        openWrap.classList.remove('open');
        return;
      }
      if (!e.target.closest('.tx-swipe-wrap')) closeAllSwipes(null);
    });
  })();

  // Global event wiring
  document.addEventListener('click', async (e) => {
    const navBtn = e.target.closest('[data-view]');
    if (navBtn) return switchView(navBtn.dataset.view);

    if (e.target.closest('#kpiHealthCard') && state?.summary) {
      const s = state.summary;
      const b = s.health_breakdown || { base: 72, savings_delta: 0, brake_delta: 0, over_pockets_count: 0, over_delta: 0, has_activity: true };
      const fmtDelta = (n) => (n > 0 ? `+${n}` : `${n}`);
      openModal(
        `Skor Finansial · ${s.health_score}/100 (${s.health_label})`,
        `<div style="display:flex;flex-direction:column;gap:10px;font-size:0.88rem">
          <p class="muted" style="margin:0">${b.has_activity ? 'Dihitung otomatis dari rasio tabungan bulan ini, rem belanja harian, dan status kantong anggaran.' : 'Belum ada transaksi bulan ini, sehingga skor berada di nilai dasar netral.'}</p>
          <div style="border:1px solid var(--border);border-radius:12px;overflow:hidden">
            <div style="display:flex;justify-content:space-between;padding:9px 12px;border-bottom:1px solid var(--border)"><span>Nilai dasar</span><strong>${b.base}</strong></div>
            <div style="display:flex;justify-content:space-between;padding:9px 12px;border-bottom:1px solid var(--border)"><span>Rasio tabungan (${s.savings_rate}%)</span><strong>${fmtDelta(b.savings_delta)}</strong></div>
            <div style="display:flex;justify-content:space-between;padding:9px 12px;border-bottom:1px solid var(--border)"><span>Rem belanja hari ini (${s.daily_brake_pct}%)</span><strong>${fmtDelta(b.brake_delta)}</strong></div>
            <div style="display:flex;justify-content:space-between;padding:9px 12px;border-bottom:1px solid var(--border)"><span>Kantong jebol (${b.over_pockets_count})</span><strong>${fmtDelta(b.over_delta)}</strong></div>
            <div style="display:flex;justify-content:space-between;padding:10px 12px;background:var(--surface-2)"><strong>Total (rentang 25–100)</strong><strong>${s.health_score}/100 · ${esc(s.health_label)}</strong></div>
          </div>
          <p class="muted" style="margin:0;font-size:0.78rem">80–100 Sehat · 60–79 Aman · 25–59 Waspada</p>
        </div>`
      );
      return;
    }

    const gotoBtn = e.target.closest('[data-goto]');
    if (gotoBtn) return switchView(gotoBtn.dataset.goto);

    const delBtn = e.target.closest('[data-del-tx]');
    if (delBtn) {
      const res = await api(`/transactions/${delBtn.dataset.delTx}?phone=${encodeURIComponent(activePhone)}`, { method: 'DELETE' });
      state = res.state;
      renderAll();
      showToast('Transaksi dihapus.');
      return;
    }

    const editPocketBtn = e.target.closest('[data-edit-pocket]');
    if (editPocketBtn) {
      const p = state.pockets.find((x) => x.id === Number(editPocketBtn.dataset.editPocket));
      if (p) openPocketModal(p);
      return;
    }

    const payBillBtn = e.target.closest('[data-pay-bill]');
    if (payBillBtn) {
      const res = await api(`/recurring/${payBillBtn.dataset.payBill}/pay`, { method: 'POST', body: '{}' });
      state = res.state;
      renderAll();
      showToast('Tagihan ditandai lunas dan otomatis tercatat.');
      return;
    }

    const waSample = e.target.closest('[data-wa-sample]');
    if (waSample) {
      await sendWhatsApp(waSample.dataset.waSample, waSample.dataset.waType || 'text');
      return;
    }

    const waCmd = e.target.closest('[data-wa-cmd]');
    if (waCmd) {
      await sendWhatsApp(waCmd.dataset.waCmd, 'text');
      return;
    }

    const aiQ = e.target.closest('[data-ai-q]');
    if (aiQ) {
      await askAI(aiQ.dataset.aiQ);
      return;
    }
  });

  const handleSpaceSelectChange = (el) => {
    if (el.value === '__create_new__') {
      el.value = String(activeSpaceId || state?.active_space?.id || '');
      openCreateSpaceModal();
      return;
    }
    const sid = Number(el.value);
    if (sid) localStorage.setItem('nottaid_space_id', String(sid));
    loadState(sid);
  };
  $('#spaceSelect').addEventListener('change', (e) => handleSpaceSelectChange(e.target));
  $('#mobileSpaceSelect').addEventListener('change', (e) => handleSpaceSelectChange(e.target));
  $('#btnOpenQuickAdd').addEventListener('click', openQuickAddModal);
  $('#fabQuickAdd')?.addEventListener('click', openQuickAddModal);
  $('#btnAddPocket').addEventListener('click', () => openPocketModal(null));
  $('#btnAddRecurring').addEventListener('click', openRecurringModal);
  $('#btnCloseModal').addEventListener('click', closeModal);
  $('#modalOverlay').addEventListener('click', (e) => {
    if (e.target === $('#modalOverlay')) closeModal();
  });

  $('#btnOpenShortcutGuide')?.addEventListener('click', () => {
    openShortcutGuideModal();
  });

  $('#btnDismissShortcutPromo')?.addEventListener('click', () => {
    localStorage.setItem('nottaid_hide_sc_promo', '1');
    $('#shortcutPromoCard')?.classList.add('hidden');
  });

  $('#btnEditBrake').addEventListener('click', () => {
    openModal(
      'Atur Rem Belanja Harian',
      `<form id="brakeForm">
        <div class="form-group">
          <label>Batas Pengeluaran Harian (Rp)</label>
          <input name="daily_limit" type="number" min="10000" step="10000" required class="form-input" value="${state.summary.daily_limit}" />
        </div>
        <button type="submit" class="btn btn-primary" style="width:100%">Simpan Batas Harian</button>
      </form>`
    );
    $('#brakeForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      const fd = new FormData(e.target);
      const res = await api('/settings/daily-limit', {
        method: 'POST',
        body: JSON.stringify({ space_id: activeSpaceId, daily_limit: Number(fd.get('daily_limit')) }),
      });
      state = res.state;
      renderAll();
      closeModal();
      showToast('Rem belanja harian diperbarui.');
    });
  });

  $('#waForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    await sendWhatsApp($('#waInput').value, $('#waInputType').value);
  });

  $('#waReceiptFile').addEventListener('change', (e) => {
    const file = e.target.files[0];
    if (!file) return;
    const previewUrl = URL.createObjectURL(file);
    openModal(
      'Catat dari Foto Struk',
      `<div style="text-align:center;margin-bottom:12px">
        <img src="${previewUrl}" alt="Pratinjau Struk" style="max-height:190px;max-width:100%;border-radius:10px;border:1px solid rgba(148,163,184,0.25)" />
        <div class="muted" style="font-size:0.78rem;margin-top:4px">${esc(file.name)} (mode lokal tanpa API OCR berbayar)</div>
      </div>
      <form id="receiptUploadForm">
        <div class="form-group">
          <label>Isi Belanja & Nominal (bisa banyak item)</label>
          <input name="receipt_text" required class="form-input" placeholder="Contoh: Indomaret galon 22rb sama snack 18rb" />
        </div>
        <button type="submit" class="btn btn-primary" style="width:100%">Catat Struk ke Bot WA</button>
      </form>`
    );
    $('#receiptUploadForm').addEventListener('submit', async (ev) => {
      ev.preventDefault();
      const fd = new FormData(ev.target);
      const txt = (fd.get('receipt_text') || '').trim();
      URL.revokeObjectURL(previewUrl);
      closeModal();
      await sendWhatsApp(txt, 'receipt');
    });
    e.target.value = '';
  });

  $('#btnVoiceRecord').addEventListener('click', () => {
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SR) {
      sendWhatsApp('tadi beli kopi susu 28rb sama roti 17rb', 'voice');
      return;
    }
    const rec = new SR();
    rec.lang = 'id-ID';
    showToast('Mendengarkan suara... silakan ucapkan transaksi.');
    rec.onresult = (ev) => {
      const text = ev.results[0][0].transcript;
      sendWhatsApp(text, 'voice');
    };
    rec.onerror = () => {
      showToast('Mikrofon tidak tersedia, menjalankan contoh voice note.');
      sendWhatsApp('tadi beli kopi susu 28rb sama roti 17rb', 'voice');
    };
    rec.start();
  });

  $('#aiForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    await askAI($('#aiInput').value);
  });

  // PWA Service Worker & Install Prompt
  let deferredPrompt = null;
  const installBtn = $('#btnInstallApp');
  const isStandalone = window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone === true;
  if (isStandalone && installBtn) installBtn.classList.add('hidden');

  if ('serviceWorker' in navigator) {
    let swReloading = false;
    navigator.serviceWorker.addEventListener('controllerchange', () => {
      if (swReloading) return;
      swReloading = true;
      window.location.reload();
    });
    navigator.serviceWorker.register('./sw.js', { updateViaCache: 'none' }).then((reg) => {
      reg.update().catch(() => {});
    }).catch(() => {});
  }

  $('#btnForceRefreshApp')?.addEventListener('click', async () => {
    showToast('Memeriksa pembaruan terbaru...');
    try {
      if ('caches' in window) {
        const keys = await caches.keys();
        await Promise.all(keys.map((k) => caches.delete(k)));
      }
      if ('serviceWorker' in navigator) {
        const regs = await navigator.serviceWorker.getRegistrations();
        await Promise.all(regs.map((r) => r.update().catch(() => {})));
      }
    } catch {}
    const u = new URL(window.location.href);
    u.searchParams.set('v', String(Date.now()).slice(-6));
    window.location.replace(u.toString());
  });

  function urlBase64ToUint8Array(base64String) {
    const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
    const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
    const rawData = atob(base64);
    const outputArray = new Uint8Array(rawData.length);
    for (let i = 0; i < rawData.length; ++i) outputArray[i] = rawData.charCodeAt(i);
    return outputArray;
  }

  async function getPushSubscription() {
    if (!('serviceWorker' in navigator) || !('PushManager' in window)) return null;
    const reg = await navigator.serviceWorker.ready;
    return reg.pushManager.getSubscription();
  }

  async function enablePushNotifications() {
    if (!('Notification' in window) || !('serviceWorker' in navigator) || !('PushManager' in window)) {
      const isIOS = /iPhone|iPad|iPod/i.test(navigator.userAgent);
      if (isIOS && !isStandalone) {
        throw new Error('Di iPhone, buka Notta lewat ikon Home Screen dulu (Share → Add to Home Screen), baru aktifkan notifikasi.');
      }
      throw new Error('Browser ini belum mendukung Web Push Notification.');
    }
    const perm = await Notification.requestPermission();
    if (perm !== 'granted') {
      throw new Error('Izin notifikasi belum diberikan. Aktifkan izin notifikasi di Pengaturan HP.');
    }
    const { publicKey } = await api('/push/vapid-key');
    if (!publicKey) throw new Error('Kunci VAPID server belum tersedia.');
    const reg = await navigator.serviceWorker.ready;
    let sub = await reg.pushManager.getSubscription();
    if (!sub) {
      sub = await reg.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: urlBase64ToUint8Array(publicKey),
      });
    }
    await api('/push/subscribe', {
      method: 'POST',
      body: JSON.stringify({
        space_id: activeSpaceId || 1,
        phone: activePhone,
        subscription: sub.toJSON(),
      }),
    });
    return sub;
  }

  async function openPushNotifyModal() {
    let sub = null;
    try {
      sub = await getPushSubscription();
    } catch {}
    const supported = 'Notification' in window && 'PushManager' in window;
    const isIOS = /iPhone|iPad|iPod/i.test(navigator.userAgent);
    const activeBadge = sub
      ? '<span class="badge badge-mint">Aktif di perangkat ini</span>'
      : '<span class="badge badge-amber">Belum aktif</span>';
    const iosHint = isIOS && !isStandalone
      ? '<div class="insight-item warn" style="margin-bottom:12px"><h4>Khusus iPhone</h4><p>Buka Notta dari ikon <strong>Home Screen</strong> dulu (Safari → Share → Add to Home Screen), lalu klik Aktifkan Notifikasi di dalam aplikasi tersebut.</p></div>'
      : '';
    const np = state?.notify_prefs || {
      on_tx_all: false,
      on_tx_auto: true,
      on_brake: true,
      on_bill_due: true,
      on_daily_recap: true,
      daily_recap_time: '20:00',
      on_agenda: true,
      on_maintenance: true,
      on_market: true,
      on_couple_activity: true,
    };
    openModal(
      'Notifikasi Notta',
      `<div class="sheet-section">
        <div class="sheet-head">
          <h4 class="sheet-title">Status Perangkat</h4>
          ${activeBadge}
        </div>
        ${iosHint}
        <div class="notif-btn-stack">
          ${
            sub
              ? `<button id="btnSendTestPush" type="button" class="btn btn-primary">Kirim Tes Notifikasi</button>
                 <div class="notif-btn-grid">
                   <button id="btnEnablePushNow" type="button" class="btn btn-soft">Perbarui</button>
                   <button id="btnDisablePushNow" type="button" class="btn btn-ghost">Matikan</button>
                 </div>`
              : `<button id="btnEnablePushNow" type="button" class="btn btn-primary" ${!supported && !isIOS ? 'disabled' : ''}>Aktifkan Notifikasi Sekarang</button>`
          }
        </div>
      </div>

      <div class="sheet-section">
        <div class="sheet-head">
          <h4 class="sheet-title">Jadwal &amp; Jenis Notifikasi</h4>
        </div>
        <div class="setting-list">
          <label class="setting-row">
            <span class="setting-info">
              <strong>Rekap &amp; Pengingat Harian</strong>
              <small>Ringkasan belanja harian di jam pilihan</small>
            </span>
            <span class="ios-switch">
              <input id="npDailyRecap" type="checkbox" ${np.on_daily_recap ? 'checked' : ''} />
              <span class="ios-slider"></span>
            </span>
          </label>
          <div class="time-pill-row">
            <span>Jam kirim harian (WIB)</span>
            <input id="npDailyTime" type="time" class="time-pill-input" value="${esc(np.daily_recap_time || '20:00')}" />
          </div>
          <label class="setting-row">
            <span class="setting-info">
              <strong>Info Harga Pasar Pagi</strong>
              <small>Sorotan kenaikan/penurunan sembako SP2KP (06:30)</small>
            </span>
            <span class="ios-switch">
              <input id="npMarket" type="checkbox" ${np.on_market !== false ? 'checked' : ''} />
              <span class="ios-slider"></span>
            </span>
          </label>
          <label class="setting-row">
            <span class="setting-info">
              <strong>Agenda Kalender &amp; Tugas</strong>
              <small>Pengingat acara H-1/Hari-H &amp; tugas jatuh tempo (07:30)</small>
            </span>
            <span class="ios-switch">
              <input id="npAgenda" type="checkbox" ${np.on_agenda !== false ? 'checked' : ''} />
              <span class="ios-slider"></span>
            </span>
          </label>
          <label class="setting-row">
            <span class="setting-info">
              <strong>Servis, STNK &amp; Rawat Rumah</strong>
              <small>Pengingat pajak STNK, sisa KM servis &amp; cuci AC (08:00)</small>
            </span>
            <span class="ios-switch">
              <input id="npMaint" type="checkbox" ${np.on_maintenance !== false ? 'checked' : ''} />
              <span class="ios-slider"></span>
            </span>
          </label>
          <label class="setting-row">
            <span class="setting-info">
              <strong>Aktivitas Pasangan &amp; Target Goal</strong>
              <small>Sapaan Kita &amp; selebrasi saat Target Goal tercapai</small>
            </span>
            <span class="ios-switch">
              <input id="npCouple" type="checkbox" ${np.on_couple_activity !== false ? 'checked' : ''} />
              <span class="ios-slider"></span>
            </span>
          </label>
          <label class="setting-row">
            <span class="setting-info">
              <strong>Tagihan Rutin</strong>
              <small>Pengingat otomatis H-3 &amp; Hari-H (09:00)</small>
            </span>
            <span class="ios-switch">
              <input id="npBillDue" type="checkbox" ${np.on_bill_due ? 'checked' : ''} />
              <span class="ios-slider"></span>
            </span>
          </label>
          <label class="setting-row">
            <span class="setting-info">
              <strong>Rem Belanja Harian</strong>
              <small>Bunyi saat pemakaian tembus 75% &amp; 100%</small>
            </span>
            <span class="ios-switch">
              <input id="npBrake" type="checkbox" ${np.on_brake ? 'checked' : ''} />
              <span class="ios-slider"></span>
            </span>
          </label>
          <label class="setting-row">
            <span class="setting-info">
              <strong>Transaksi Otomatis</strong>
              <small>Konfirmasi masuk dari WhatsApp &amp; Back Tap</small>
            </span>
            <span class="ios-switch">
              <input id="npTxAuto" type="checkbox" ${np.on_tx_auto ? 'checked' : ''} />
              <span class="ios-slider"></span>
            </span>
          </label>
          <label class="setting-row">
            <span class="setting-info">
              <strong>Semua Catat Manual</strong>
              <small>Muncul tiap kali catat cepat di aplikasi</small>
            </span>
            <span class="ios-switch">
              <input id="npTxAll" type="checkbox" ${np.on_tx_all ? 'checked' : ''} />
              <span class="ios-slider"></span>
            </span>
          </label>
        </div>
        <button id="btnSaveNotifyPrefs" type="button" class="btn btn-primary" style="width:100%;justify-content:center;border-radius:12px">Simpan Pengaturan</button>
      </div>

      <div class="sheet-section">
        <div class="sheet-head">
          <h4 class="sheet-title">Back Tap iPhone (QRIS)</h4>
          <span class="badge ${state?.shortcut?.connected ? 'badge-mint' : 'badge-cyan'}">${state?.shortcut?.connected ? `Aktif · ${state.shortcut.tx_count}x` : 'Siap Dipasang'}</span>
        </div>
        <p class="sheet-sub">Ketuk belakang iPhone 2× setelah bayar untuk kirim struk otomatis ke akunmu.</p>
        <div style="display:flex;gap:8px;margin-bottom:10px">
          <a href="${esc(state?.shortcut?.icloud_url || 'https://www.icloud.com/shortcuts/20b3f591ce1645ad8ea3664668fec1b5')}" target="_blank" rel="noopener noreferrer" class="btn btn-primary btn-sm" style="flex:1;justify-content:center;text-decoration:none;border-radius:11px">Pasang Shortcut ↗</a>
          <button id="btnOpenScGuideFromNotify" type="button" class="btn btn-soft btn-sm" style="border-radius:11px">Panduan 3 Langkah</button>
        </div>
        <div class="copy-field">
          <label for="scWebhookUrl">URL Webhook</label>
          <div class="copy-row">
            <input id="scWebhookUrl" type="text" readonly class="copy-input" value="${esc(state?.shortcut?.webhook_url || '')}" />
            <button id="btnCopyScUrl" type="button" class="btn btn-soft copy-btn">Salin</button>
          </div>
        </div>
        <div class="copy-field">
          <label for="scTokenVal">Token Pribadi</label>
          <div class="copy-row">
            <input id="scTokenVal" type="text" readonly class="copy-input" value="${esc(state?.shortcut?.token || '')}" />
            <button id="btnCopyScToken" type="button" class="btn btn-soft copy-btn">Salin</button>
          </div>
        </div>
      </div>`
    );

    $('#btnOpenScGuideFromNotify')?.addEventListener('click', () => {
      openShortcutGuideModal();
    });

    $('#btnSaveNotifyPrefs')?.addEventListener('click', async () => {
      const btn = $('#btnSaveNotifyPrefs');
      btn.disabled = true;
      btn.textContent = 'Menyimpan...';
      try {
        const res = await api('/push/prefs', {
          method: 'POST',
          body: JSON.stringify({
            space_id: activeSpaceId || 1,
            phone: activePhone,
            on_daily_recap: Boolean($('#npDailyRecap')?.checked),
            daily_recap_time: $('#npDailyTime')?.value || '20:00',
            on_bill_due: Boolean($('#npBillDue')?.checked),
            on_brake: Boolean($('#npBrake')?.checked),
            on_tx_auto: Boolean($('#npTxAuto')?.checked),
            on_tx_all: Boolean($('#npTxAll')?.checked),
            on_market: Boolean($('#npMarket')?.checked),
            on_agenda: Boolean($('#npAgenda')?.checked),
            on_maintenance: Boolean($('#npMaint')?.checked),
            on_couple_activity: Boolean($('#npCouple')?.checked),
          }),
        });
        if (res.state) state = res.state;
        showToast('Pengaturan notifikasi disimpan!');
      } catch (err) {
        showToast(err.message);
      } finally {
        btn.disabled = false;
        btn.textContent = 'Simpan Pengaturan';
      }
    });

    $('#btnCopyScUrl')?.addEventListener('click', async () => {
      const val = $('#scWebhookUrl')?.value || '';
      if (!val) return;
      try {
        await navigator.clipboard.writeText(val);
        showToast('URL Webhook disalin!');
      } catch {
        $('#scWebhookUrl')?.select();
        showToast('Pilih dan salin URL di atas.');
      }
    });

    $('#btnCopyScToken')?.addEventListener('click', async () => {
      const val = $('#scTokenVal')?.value || '';
      if (!val) return;
      try {
        await navigator.clipboard.writeText(val);
        showToast('Token Rahasia disalin!');
      } catch {
        $('#scTokenVal')?.select();
        showToast('Pilih dan salin Token di atas.');
      }
    });

    $('#btnEnablePushNow')?.addEventListener('click', async () => {
      const b = $('#btnEnablePushNow');
      b.disabled = true;
      b.textContent = 'Mengaktifkan...';
      try {
        await enablePushNotifications();
        showToast('Notifikasi Notta aktif! Mengirim tes notif...');
        await api('/push/test', {
          method: 'POST',
          body: JSON.stringify({ space_id: activeSpaceId || 1, phone: activePhone }),
        });
        openPushNotifyModal();
      } catch (err) {
        showToast(err.message);
        b.disabled = false;
        b.textContent = 'Aktifkan Notifikasi Sekarang';
      }
    });

    $('#btnSendTestPush')?.addEventListener('click', async () => {
      try {
        const res = await api('/push/test', {
          method: 'POST',
          body: JSON.stringify({ space_id: activeSpaceId || 1, phone: activePhone }),
        });
        showToast(res.sent > 0 ? 'Tes notifikasi terkirim ke HP kamu!' : 'Belum ada perangkat terdaftar.');
      } catch (err) {
        showToast(err.message);
      }
    });

    $('#btnDisablePushNow')?.addEventListener('click', async () => {
      try {
        const cur = await getPushSubscription();
        if (cur) {
          await api('/push/unsubscribe', { method: 'POST', body: JSON.stringify({ endpoint: cur.endpoint }) });
          await cur.unsubscribe();
        }
        showToast('Notifikasi dimatikan di perangkat ini.');
        openPushNotifyModal();
      } catch (err) {
        showToast(err.message);
      }
    });
  }

  $('#btnPushNotify')?.addEventListener('click', openPushNotifyModal);
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    deferredPrompt = e;
    if (installBtn) installBtn.textContent = '📲 Instal Aplikasi';
  });
  window.addEventListener('appinstalled', () => {
    deferredPrompt = null;
    if (installBtn) installBtn.classList.add('hidden');
    showToast('Notta berhasil dipasang di layar utama HP!');
  });
  if (installBtn) {
    installBtn.addEventListener('click', async () => {
      if (deferredPrompt) {
        deferredPrompt.prompt();
        await deferredPrompt.userChoice;
        deferredPrompt = null;
        return;
      }
      openModal(
        'Pasang Notta di Layar Utama HP',
        `<div class="clean-list" style="padding-left:16px">
          <li><strong>iPhone (Safari):</strong> Ketuk ikon <strong>Bagikan (Share ⬆️)</strong> di bagian bawah, lalu pilih <strong>Tambah ke Layar Utama (Add to Home Screen)</strong>.</li>
          <li><strong>Android (Chrome):</strong> Ketuk menu <strong>⋮</strong> di kanan atas, lalu pilih <strong>Instal aplikasi / Tambahkan ke layar utama</strong>.</li>
        </div>
        <p class="muted mt-sm">Setelah dipasang, Notta akan muncul sebagai ikon aplikasi di HP dan terbuka layar penuh tanpa bar browser.</p>`
      );
    });
  }

  function openSwitchAccountModal() {
    closeModal();
    showAuthGate(Boolean(sessionToken));
  }

  function openCreateSpaceModal() {
    openModal(
      'Tambah Wallet Baru',
      `<form id="createSpaceForm">
        <div class="form-group">
          <label>Nama Wallet / Ruang</label>
          <input name="name" required maxlength="48" class="form-input" placeholder="Contoh: Bisnis, Liburan, Tabungan Nikah" />
        </div>
        <div class="form-group">
          <label>Jenis Wallet</label>
          <select name="type" class="form-input">
            <option value="personal">Pribadi (khusus kamu)</option>
            <option value="household">Bersama / Tim (bisa undang anggota)</option>
          </select>
        </div>
        <div class="form-group">
          <label>Batas Rem Belanja Harian (Rp)</label>
          <input name="daily_limit" type="number" min="10000" step="10000" class="form-input" value="150000" />
        </div>
        <p class="muted mb-sm" style="font-size:0.78rem">Wallet baru otomatis dilengkapi 3 kantong awal (Operasional, Kebutuhan, Tabungan) yang bisa kamu ubah kapan saja.</p>
        <button type="submit" class="btn btn-primary" style="width:100%">Buat Wallet</button>
      </form>`
    );
    $('#createSpaceForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      const fd = new FormData(e.target);
      try {
        const res = await api('/spaces', {
          method: 'POST',
          body: JSON.stringify({
            phone: activePhone,
            name: fd.get('name'),
            type: fd.get('type'),
            daily_limit: Number(fd.get('daily_limit') || 150000),
          }),
        });
        state = res.state;
        activeSpaceId = state.active_space.id;
        localStorage.setItem('nottaid_space_id', String(activeSpaceId));
        renderAll();
        closeModal();
        showToast(`Wallet "${state.active_space.name}" siap dipakai!`);
      } catch (err) {
        showToast(err.message);
      }
    });
  }

  function openJoinSpaceModal() {
    const sp = state?.active_space || {};
    const code = sp.invite_code || '—';
    const members = (state?.members || []).map((m) => m.name).filter(Boolean);
    openModal(
      'Hubungkan Pasangan & Ruang Bersama',
      `<div class="form-stack">
        <div class="sheet-section" style="margin:0">
          <div style="font-size:0.78rem;font-weight:700;color:var(--text-2);margin-bottom:6px">Ruang aktif: <b>${esc(sp.name || 'Ruang Bersama')}</b> ${members.length ? `(${esc(members.join(' & '))})` : ''}</div>
          <div class="couple-connect-code">
            <div>
              <div style="font-size:0.7rem;color:var(--text-3);font-weight:600">KODE RUANG KAMU</div>
              <strong>${esc(code)}</strong>
            </div>
            <button type="button" id="btnCopySpaceCodeModal" class="btn btn-rose btn-sm">Salin Kode</button>
          </div>
          <p class="muted" style="font-size:0.78rem;margin:8px 0 0">Semua HP yang terhubung di kode ruang yang sama otomatis menerima <b>push notifikasi pop-up</b> tiap ada transaksi, sapaan Kita, atau pengingat baru.</p>
        </div>
        <form id="joinSpaceForm" class="form-stack" style="margin-top:6px">
          <div class="form-group">
            <label>Atau Masukkan Kode Ruang Pasangan (6 Digit)</label>
            <input name="invite_code" required class="form-input" placeholder="Contoh: RMH202" style="text-transform:uppercase;letter-spacing:0.12em;font-weight:700" />
          </div>
          <button type="submit" class="btn btn-primary" style="width:100%">Gabung ke Ruang Pasangan</button>
        </form>
      </div>`
    );
    $('#btnCopySpaceCodeModal')?.addEventListener('click', () => {
      navigator.clipboard?.writeText(code).then(() => showToast(`Kode ${code} disalin! Kirim ke pasangan.`));
    });
    $('#joinSpaceForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      const fd = new FormData(e.target);
      try {
        const res = await api('/spaces/join', {
          method: 'POST',
          body: JSON.stringify({ phone: activePhone, invite_code: fd.get('invite_code') }),
        });
        state = res.state;
        activeSpaceId = state.active_space.id;
        renderAll();
        closeModal();
        showToast(`Terhubung ke ${state.active_space.name}! Push notif aktif di kedua HP.`);
      } catch (err) {
        showToast(err.message);
      }
    });
  }

  function openEditSpaceModal() {
    const sp = state?.active_space || {};
    openModal(
      'Edit Notta Wallet',
      `<form id="editSpaceForm" class="form-stack">
        <div class="form-group">
          <label>Nama Notta Wallet</label>
          <input name="name" required maxlength="48" class="form-input" value="${esc(sp.name || '')}" placeholder="Contoh: Rumah Tangga Kevin & Lisa" />
        </div>
        <div class="form-group">
          <label>Jenis Ruang</label>
          <select name="type" class="form-input">
            <option value="household" ${sp.type === 'household' ? 'selected' : ''}>Rumah Tangga / Pasangan (Bersama)</option>
            <option value="personal" ${sp.type === 'personal' ? 'selected' : ''}>Pribadi</option>
          </select>
        </div>
        <div class="form-group">
          <label>Rem Belanja Harian (Rp)</label>
          <input name="daily_limit" type="number" min="10000" step="5000" required class="form-input" value="${Math.round(Number(sp.daily_limit || 150000))}" />
        </div>
        <button type="submit" class="btn btn-primary" style="width:100%;margin-top:8px">Simpan Perubahan Wallet</button>
      </form>`
    );
    $('#editSpaceForm')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      const fd = new FormData(e.target);
      try {
        const res = await api(`/spaces/${activeSpaceId}/update`, {
          method: 'POST',
          body: JSON.stringify({
            name: fd.get('name'),
            type: fd.get('type'),
            daily_limit: Number(fd.get('daily_limit') || 150000),
          }),
        });
        state = res.state;
        renderAll();
        closeModal();
        showToast(`Wallet "${state.active_space.name}" diperbarui!`);
      } catch (err) {
        showToast(err.message);
      }
    });
  }

  function openProfileModal() {
    const accName = state?.account?.name || 'Kevin';
    const accPhone = state?.account?.phone || activePhone || '';
    const normSelf = String(accPhone).replace(/\D/g, '');
    const initial = String(accName).trim().charAt(0).toUpperCase() || 'K';
    const spaceName = state?.active_space?.name || 'Ruang Utama';
    const inviteCode = state?.active_space?.invite_code || '';
    const membersList = state?.members || [];
    const membersHtml = membersList
      .map((m) => {
        const mDigits = String(m.phone || '').replace(/\D/g, '');
        const isSelf = normSelf && mDigits && mDigits.slice(-9) === normSelf.slice(-9);
        const tail = mDigits ? `···${mDigits.slice(-4)}` : '';
        return `
          <div class="member-manage-row">
            <div class="member-manage-left">
              <i class="member-dot" style="background:${m.avatar_color || '#00AA5B'}"></i>
              <div>
                <strong>${esc(m.name)}${isSelf ? ' <span class="muted" style="font-weight:500">(Kamu)</span>' : ''}</strong>
                ${tail ? `<small class="muted" style="display:block;font-size:0.72rem">WA ${esc(tail)}</small>` : ''}
              </div>
            </div>
            ${!isSelf && membersList.length > 1 ? `<button type="button" class="btn-member-remove" data-remove-member="${m.id}" data-remove-name="${esc(m.name)}">Hapus</button>` : ''}
          </div>`;
      })
      .join('');

    openModal(
      'Profil & Akun',
      `<div class="profile-hero">
        <div class="profile-hero-avatar">${esc(initial)}</div>
        <div class="profile-hero-info">
          <h4>${esc(accName)}</h4>
          <p>+${esc(accPhone)}</p>
          <div class="profile-meta-row">
            <span class="badge badge-mint">Terkunci PIN</span>
            <span class="badge badge-mint">${esc(spaceName)}</span>
            ${inviteCode ? `<span class="badge badge-cyan">Kode: ${esc(inviteCode)}</span>` : ''}
          </div>
        </div>
      </div>

      ${
        membersHtml
          ? `<div class="sheet-section">
              <div class="sheet-head" style="margin-bottom:8px">
                <h4 class="sheet-title">Anggota Ruang (${membersList.length})</h4>
              </div>
              <div class="member-manage-list">${membersHtml}</div>
            </div>`
          : ''
      }

      <div class="profile-menu">
        <button id="pmEditSpace" type="button" class="profile-menu-btn">
          <span class="profile-menu-left">
            <span class="profile-menu-ico"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z"/></svg></span>
            <span class="profile-menu-text">
              <strong>Edit Notta Wallet</strong>
              <small>Ubah nama "${esc(spaceName)}", jenis ruang &amp; batas harian</small>
            </span>
          </span>
          <span class="profile-chevron">›</span>
        </button>

        <button id="pmCreateSpace" type="button" class="profile-menu-btn">
          <span class="profile-menu-left">
            <span class="profile-menu-ico"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3.5" y="6.5" width="17" height="12.5" rx="3"/><path d="M12 10v5M9.5 12.5h5"/></svg></span>
            <span class="profile-menu-text">
              <strong>Tambah Wallet Baru</strong>
              <small>Buat ruang terpisah untuk bisnis, liburan, atau tabungan</small>
            </span>
          </span>
          <span class="profile-chevron">›</span>
        </button>

        <button id="pmSwitchWa" type="button" class="profile-menu-btn">
          <span class="profile-menu-left">
            <span class="profile-menu-ico"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="8.5" r="3.5"/><path d="M5 19.5a7 7 0 0 1 14 0"/></svg></span>
            <span class="profile-menu-text">
              <strong>Ganti / Masuk Nomor WA</strong>
              <small>Pindah akun atau sinkronkan nomor lain</small>
            </span>
          </span>
          <span class="profile-chevron">›</span>
        </button>

        <button id="pmJoinSpace" type="button" class="profile-menu-btn">
          <span class="profile-menu-left">
            <span class="profile-menu-ico"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M19 8v6M22 11h-6"/></svg></span>
            <span class="profile-menu-text">
              <strong>Gabung Ruang Rumah Tangga</strong>
              <small>Masukkan kode undangan 6 digit</small>
            </span>
          </span>
          <span class="profile-chevron">›</span>
        </button>

        <button id="pmShortcutGuide" type="button" class="profile-menu-btn">
          <span class="profile-menu-left">
            <span class="profile-menu-ico"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="6" y="2" width="12" height="20" rx="3"/><path d="M12 18h.01"/><path d="M2 9c1.5 1.5 1.5 4.5 0 6"/><path d="M22 9c-1.5 1.5-1.5 4.5 0 6"/></svg></span>
            <span class="profile-menu-text">
              <strong>Catat Otomatis (Back Tap iPhone)</strong>
              <small>${state?.shortcut?.connected ? `Aktif · ${state.shortcut.tx_count} transaksi tercatat` : 'Pasang pintasan 2× ketuk belakang HP'}</small>
            </span>
          </span>
          <span class="profile-chevron">›</span>
        </button>

        <button id="pmNotify" type="button" class="profile-menu-btn">
          <span class="profile-menu-left">
            <span class="profile-menu-ico"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M18 8a6 6 0 1 0-12 0c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.73 21a2 2 0 0 1-3.46 0"/></svg></span>
            <span class="profile-menu-text">
              <strong>Notifikasi &amp; Back Tap QRIS</strong>
              <small>Atur jam pengingat &amp; salin token iPhone</small>
            </span>
          </span>
          <span class="profile-chevron">›</span>
        </button>

        <a href="./catat.html" class="profile-menu-btn" style="text-decoration:none">
          <span class="profile-menu-left">
            <span class="profile-menu-ico"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M13 2 3 14h9l-1 8 10-12h-9l1-8z"/></svg></span>
            <span class="profile-menu-text">
              <strong>Mode Catat Cepat</strong>
              <small>Buka tampilan ringkas khusus catat 1 ketuk</small>
            </span>
          </span>
          <span class="profile-chevron">›</span>
        </a>

        <button id="pmChangePin" type="button" class="profile-menu-btn">
          <span class="profile-menu-left">
            <span class="profile-menu-ico"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/></svg></span>
            <span class="profile-menu-text">
              <strong>Ganti PIN Keamanan</strong>
              <small>Perbarui PIN 6 digit untuk masuk ke akun ini</small>
            </span>
          </span>
          <span class="profile-chevron">›</span>
        </button>

        <button id="pmLogout" type="button" class="profile-menu-btn danger">
          <span class="profile-menu-left">
            <span class="profile-menu-ico"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><polyline points="16 17 21 12 16 7"/><line x1="21" y1="12" x2="9" y2="12"/></svg></span>
            <span class="profile-menu-text">
              <strong>Keluar dari Akun</strong>
              <small>Kunci sesi di perangkat ini, masuk lagi pakai PIN</small>
            </span>
          </span>
          <span class="profile-chevron">›</span>
        </button>
      </div>`
    );

    $('#pmEditSpace')?.addEventListener('click', openEditSpaceModal);
    $('#pmCreateSpace')?.addEventListener('click', openCreateSpaceModal);
    $$('[data-remove-member]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const mid = btn.dataset.removeMember;
        const mName = btn.dataset.removeName || 'anggota ini';
        if (!confirm(`Hapus ${mName} dari ruang "${spaceName}"?`)) return;
        try {
          const res = await api(`/spaces/${activeSpaceId}/members/${mid}`, { method: 'DELETE' });
          state = res.state;
          renderAll();
          openProfileModal();
          showToast(`${mName} dihapus dari ruang.`);
        } catch (err) {
          showToast(err.message);
        }
      });
    });
    $('#pmSwitchWa')?.addEventListener('click', openSwitchAccountModal);
    $('#pmChangePin')?.addEventListener('click', openChangePinModal);
    $('#pmLogout')?.addEventListener('click', async () => {
      try {
        await api('/auth/logout', { method: 'POST', body: '{}' });
      } catch {}
      sessionToken = '';
      state = null;
      localStorage.removeItem('nottaid_session_token');
      closeModal();
      showAuthGate(false);
      showToast('Berhasil keluar. Silakan login pakai Nomor WA & PIN.');
    });
    $('#pmJoinSpace')?.addEventListener('click', openJoinSpaceModal);
    $('#pmShortcutGuide')?.addEventListener('click', openShortcutGuideModal);
    $('#pmNotify')?.addEventListener('click', openPushNotifyModal);
  }

  function openShortcutGuideModal() {
    const sc = state?.shortcut || {};
    const icloudUrl = sc.icloud_url || 'https://www.icloud.com/shortcuts/20b3f591ce1645ad8ea3664668fec1b5';
    const connected = Boolean(sc.connected);
    const statusBadge = connected
      ? `<span class="badge badge-mint">Aktif · ${sc.tx_count} transaksi</span>`
      : `<span class="badge badge-cyan">Siap Dipasang · ~1 menit</span>`;

    openModal(
      'Catat Otomatis (Back Tap iPhone)',
      `<div class="sheet-section" style="margin-bottom:0">
        <div class="sheet-head">
          <h4 class="sheet-title">Status Pintasan Akunmu</h4>
          ${statusBadge}
        </div>
        <p class="sheet-sub">Cukup ketuk belakang iPhone 2× setelah bayar QRIS atau transfer — struk langsung terbaca dan tercatat ke ruang aktifmu.</p>

        <div class="sc-step-list">
          <div class="sc-step">
            <span class="sc-step-num">1</span>
            <div class="sc-step-body">
              <strong>Pasang Pintasan Notta di iPhone</strong>
              <p>Ketuk tombol di bawah, lalu pilih <b>Add Shortcut / Tambah Pintasan</b> di aplikasi Apple Shortcuts.</p>
              <a href="${esc(icloudUrl)}" target="_blank" rel="noopener noreferrer" class="btn btn-primary sc-icloud-btn">Pasang Shortcut Notta ↗</a>
            </div>
          </div>

          <div class="sc-step">
            <span class="sc-step-num">2</span>
            <div class="sc-step-body">
              <strong>Tempel Token Pribadimu</strong>
              <p>Buka pintasan yang baru dipasang (ketuk ikon <b>•••</b>), lalu ganti isi kolom <b>token</b> dengan Token Pribadimu agar catatan masuk ke akunmu sendiri.</p>
              <div class="copy-row" style="margin-top:8px">
                <input id="scGuideToken" type="text" readonly class="copy-input" value="${esc(sc.token || '')}" />
                <button id="btnCopyGuideToken" type="button" class="btn btn-soft copy-btn">Salin</button>
              </div>
              <details class="sc-details">
                <summary>Lihat URL Webhook (opsional)</summary>
                <div class="copy-row" style="margin-top:6px">
                  <input id="scGuideUrl" type="text" readonly class="copy-input" value="${esc(sc.webhook_url || '')}" />
                  <button id="btnCopyGuideUrl" type="button" class="btn btn-soft copy-btn">Salin</button>
                </div>
              </details>
            </div>
          </div>

          <div class="sc-step">
            <span class="sc-step-num">3</span>
            <div class="sc-step-body">
              <strong>Hubungkan ke Back Tap (Ketuk Belakang)</strong>
              <p>Buka <b>Pengaturan (Settings)</b> → <b>Aksesibilitas</b> → <b>Sentuh</b> → <b>Ketuk Bagian Belakang (Back Tap)</b> → <b>Ketuk Dua Kali</b> → pilih pintasan <b>Notta</b>.</p>
            </div>
          </div>
        </div>

        <div class="sc-android-tip">
          <strong>Pakai Android?</strong> Gunakan mode <a href="./catat.html">Catat Cepat</a> lalu pilih <b>Tambahkan ke Layar Utama</b> untuk catat 1 ketuk tanpa aplikasi tambahan.
        </div>
      </div>`
    );

    $('#btnCopyGuideToken')?.addEventListener('click', async () => {
      const val = $('#scGuideToken')?.value || '';
      if (!val) return;
      try {
        await navigator.clipboard.writeText(val);
        showToast('Token Pribadi disalin!');
      } catch {
        $('#scGuideToken')?.select();
        showToast('Pilih dan salin Token di atas.');
      }
    });

    $('#btnCopyGuideUrl')?.addEventListener('click', async () => {
      const val = $('#scGuideUrl')?.value || '';
      if (!val) return;
      try {
        await navigator.clipboard.writeText(val);
        showToast('URL Webhook disalin!');
      } catch {
        $('#scGuideUrl')?.select();
        showToast('Pilih dan salin URL di atas.');
      }
    });
  }

  let tesseractLoadPromise = null;
  function loadTesseract() {
    if (window.Tesseract) return Promise.resolve(window.Tesseract);
    if (!tesseractLoadPromise) {
      tesseractLoadPromise = new Promise((resolve, reject) => {
        const s = document.createElement('script');
        s.src = 'https://cdn.jsdelivr.net/npm/tesseract.js@5/dist/tesseract.min.js';
        s.onload = () => resolve(window.Tesseract);
        s.onerror = () => reject(new Error('Gagal memuat mesin pembaca struk (OCR).'));
        document.head.appendChild(s);
      });
    }
    return tesseractLoadPromise;
  }

  async function openScanReceiptModal(file) {
    if (!file || !state) return;
    const previewUrl = URL.createObjectURL(file);
    const pocketOpts = (state.pockets || [])
      .map((p) => `<option value="${p.id}">${esc(p.name)}</option>`)
      .join('');

    openModal(
      'Scan Struk & Bukti Transfer',
      `<div class="scan-preview-wrap">
        <img src="${previewUrl}" alt="Foto Struk" class="scan-preview-thumb" />
        <div class="scan-status-col">
          <strong id="scanStatusTitle">Membaca struk...</strong>
          <small id="scanStatusSub">Menyiapkan pembaca teks (OCR) di HP kamu</small>
        </div>
      </div>
      <form id="scanReceiptForm">
        <div class="form-row">
          <div class="form-group">
            <label>Jenis</label>
            <select id="scanType" name="type" class="form-input">
              <option value="expense">Uang Keluar</option>
              <option value="income">Uang Masuk</option>
            </select>
          </div>
          <div class="form-group">
            <label>Nominal (Rp)</label>
            <input id="scanAmount" name="amount" type="number" min="1" required class="form-input" placeholder="0" />
          </div>
        </div>
        <div class="form-group">
          <label>Keterangan / Merchant</label>
          <input id="scanDesc" name="description" required class="form-input" placeholder="Contoh: Kopi Kenangan" />
        </div>
        <div class="form-group">
          <label>Kantong</label>
          <select id="scanPocket" name="pocket_id" class="form-input">${pocketOpts}</select>
        </div>
        <div class="notif-btn-grid" style="margin-top:6px">
          <button id="btnRescanPhoto" type="button" class="btn btn-soft">Foto Ulang</button>
          <button id="btnSaveScanTx" type="submit" class="btn btn-primary">Simpan</button>
        </div>
      </form>`
    );

    $('#btnRescanPhoto')?.addEventListener('click', () => {
      $('#fabReceiptInput')?.click();
    });

    $('#scanReceiptForm')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      const fd = new FormData(e.target);
      const saveBtn = $('#btnSaveScanTx');
      if (saveBtn) { saveBtn.disabled = true; saveBtn.textContent = 'Menyimpan...'; }
      try {
        const res = await api('/transactions', {
          method: 'POST',
          body: JSON.stringify({
            space_id: activeSpaceId || 1,
            type: fd.get('type'),
            amount: Number(fd.get('amount') || 0),
            description: fd.get('description'),
            pocket_id: Number(fd.get('pocket_id') || 0) || undefined,
            source: 'camera_scan',
          }),
        });
        if (res.state) state = res.state;
        renderAll();
        closeModal();
        const label = fd.get('type') === 'income' ? 'Uang masuk' : 'Uang keluar';
        showToast(`${label} dari struk berhasil dicatat!`);
      } catch (err) {
        showToast(err.message);
        if (saveBtn) { saveBtn.disabled = false; saveBtn.textContent = 'Simpan'; }
      }
    });

    // Run OCR in background and auto-fill the form
    const statusTitle = $('#scanStatusTitle');
    const statusSub = $('#scanStatusSub');
    try {
      const Tesseract = await loadTesseract();
      const result = await Tesseract.recognize(file, 'eng', {
        logger: (m) => {
          if (m.status === 'recognizing text' && statusSub) {
            const pct = Math.round((m.progress || 0) * 100);
            statusSub.textContent = `Membaca teks struk... ${pct}%`;
          }
        },
      });
      const ocrText = (result?.data?.text || '').trim();
      if (!ocrText) {
        if (statusTitle) statusTitle.textContent = 'Teks belum terbaca jelas';
        if (statusSub) statusSub.textContent = 'Silakan isi nominal & keterangan secara manual di bawah.';
        return;
      }
      const parsed = await api('/receipt/parse', {
        method: 'POST',
        body: JSON.stringify({ space_id: activeSpaceId || 1, text: ocrText }),
      });
      if (parsed.ok && parsed.item) {
        const it = parsed.item;
        if ($('#scanType')) $('#scanType').value = it.type === 'income' ? 'income' : 'expense';
        if ($('#scanAmount')) $('#scanAmount').value = Math.round(Number(it.amount || 0));
        if ($('#scanDesc')) $('#scanDesc').value = it.description || '';
        if ($('#scanPocket') && it.pocket_id) $('#scanPocket').value = String(it.pocket_id);
        if (statusTitle) statusTitle.textContent = it.type === 'income' ? 'Terbaca: Uang Masuk' : 'Terbaca: Uang Keluar';
        if (statusSub) statusSub.textContent = 'Cek hasil di bawah lalu tekan Simpan.';
      } else {
        if (statusTitle) statusTitle.textContent = 'Nominal belum terbaca otomatis';
        if (statusSub) statusSub.textContent = 'Foto agak buram — silakan lengkapi manual di bawah.';
      }
    } catch (err) {
      if (statusTitle) statusTitle.textContent = 'Gagal membaca otomatis';
      if (statusSub) statusSub.textContent = 'Silakan isi manual di bawah lalu tekan Simpan.';
    }
  }

  $('#fabScanReceipt')?.addEventListener('click', () => {
    const inp = $('#fabReceiptInput');
    if (inp) {
      inp.value = '';
      inp.click();
    }
  });
  $('#fabReceiptInput')?.addEventListener('change', (e) => {
    const file = e.target.files?.[0];
    if (file) openScanReceiptModal(file);
  });

  $('#btnOpenProfile')?.addEventListener('click', openProfileModal);
  $('#btnOpenCoupleSpace')?.addEventListener('click', openJoinSpaceModal);
  $('#btnSwitchAccount')?.addEventListener('click', openSwitchAccountModal);
  $('#btnJoinSpace')?.addEventListener('click', openJoinSpaceModal);

  // Smart Contextual Speed-Dial FAB
  const FAB_ICONS = {
    tx: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M12 5v14M5 12h14"/></svg>',
    cam: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 8a2 2 0 0 1 2-2h2l1.5-2h5L16 6h2a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V8Z"/><circle cx="12" cy="13" r="3.2"/></svg>',
    pair: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="3.2"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.5a3.2 3.2 0 0 1 0 6.5"/></svg>',
    pocket: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3.5" y="6.5" width="17" height="12.5" rx="3"/><path d="M15 11.2h5.5v3.2H15a1.6 1.6 0 0 1 0-3.2Z"/></svg>',
    invest: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><path d="M4 17l5.5-5.5 3.8 3.5L20 8"/><path d="M15 8h5v5"/></svg>',
    goal: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="4"/><circle cx="12" cy="12" r="1.2" fill="currentColor"/></svg>',
    bill: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><rect x="5" y="3.5" width="14" height="17" rx="2.5"/><path d="M9 8h6M9 12h6M9 16h4"/></svg>',
    cal: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><rect x="4" y="5.5" width="16" height="14.5" rx="3"/><path d="M8 3.5v4M16 3.5v4M4 10h16"/></svg>',
    todo: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 11l3 3L22 4"/><path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11"/></svg>',
    shop: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 8h12l-1.1 11a2 2 0 0 1-2 1.8H9.1a2 2 0 0 1-2-1.8L6 8Z"/><path d="M9 8V6.5a3 3 0 0 1 6 0V8"/></svg>',
    car: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 14l1.5-5A2 2 0 0 1 8.4 7.5h7.2a2 2 0 0 1 1.9 1.5L19 14"/><rect x="3" y="14" width="18" height="4.5" rx="1.5"/><circle cx="7" cy="18.5" r="1.4"/><circle cx="17" cy="18.5" r="1.4"/></svg>',
    home: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><path d="M4 10.5 12 4l8 6.5V19a1.5 1.5 0 0 1-1.5 1.5h-13A1.5 1.5 0 0 1 4 19v-8.5Z"/></svg>',
    note: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><path d="M12 20s-7-4.5-7-10a4.2 4.2 0 0 1 7-3.1A4.2 4.2 0 0 1 19 10c0 5.5-7 10-7 10Z"/></svg>',
    journal: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"/></svg>',
  };

  function getFabActionsForView(view) {
    if (view === 'household') {
      return [
        { act: 'add_tx', label: 'Catat Transaksi', ico: 'tx', bg: 'ico-green' },
        { act: 'scan_cam', label: 'Scan Struk / Kamera', ico: 'cam', bg: 'ico-teal' },
        { act: 'add_invest', label: 'Tambah Investasi', ico: 'invest', bg: 'ico-blue' },
        { act: 'add_goal', label: 'Tambah Target Goal', ico: 'goal', bg: 'ico-violet' },
        { act: 'add_pocket', label: 'Tambah Kantong', ico: 'pocket', bg: 'ico-green' },
        { act: 'add_bill', label: 'Tambah Tagihan', ico: 'bill', bg: 'ico-orange' },
      ];
    }
    if (view === 'schedule') {
      return [
        { act: 'add_event', label: 'Tambah Agenda', ico: 'cal', bg: 'ico-blue' },
        { act: 'add_todo', label: 'Tambah Tugas (To-Do)', ico: 'todo', bg: 'ico-violet' },
        { act: 'add_shop', label: 'Tambah Daftar Belanja', ico: 'shop', bg: 'ico-orange' },
      ];
    }
    if (view === 'maintenance') {
      return [
        { act: 'add_vehicle', label: 'Tambah Kendaraan', ico: 'car', bg: 'ico-orange' },
        { act: 'add_homecare', label: 'Tambah Perawatan Rumah', ico: 'home', bg: 'ico-teal' },
      ];
    }
    if (view === 'berdua') {
      return [
        { act: 'focus_note', label: 'Kirim Sapaan (Widget HP)', ico: 'note', bg: 'ico-rose' },
        { act: 'add_milestone', label: 'Tambah Momen', ico: 'cal', bg: 'ico-violet' },
        { act: 'add_journal', label: 'Tulis Jurnal Kita', ico: 'journal', bg: 'ico-blue' },
        { act: 'connect_pair', label: 'Hubungkan Pasangan', ico: 'pair', bg: 'ico-rose' },
      ];
    }
    return [
      { act: 'add_tx', label: 'Catat Transaksi', ico: 'tx', bg: 'ico-green' },
      { act: 'scan_cam', label: 'Scan Struk / Kamera', ico: 'cam', bg: 'ico-teal' },
      { act: 'connect_pair', label: 'Hubungkan Pasangan', ico: 'pair', bg: 'ico-rose' },
    ];
  }

  function syncFabTheme(view) {
    const dial = $('#fabSpeedDial');
    if (!dial) return;
    dial.classList.remove('theme-finance', 'theme-schedule', 'theme-home', 'theme-kita');
    if (view === 'schedule') dial.classList.add('theme-schedule');
    else if (view === 'maintenance') dial.classList.add('theme-home');
    else if (view === 'berdua') dial.classList.add('theme-kita');
    else dial.classList.add('theme-finance');
  }

  function closeFabMenu() {
    $('#fabSpeedDial')?.classList.remove('open');
    $('#fabMenuList')?.classList.add('hidden');
    $('#fabBackdrop')?.classList.add('hidden');
    $('#fabMainBtn')?.setAttribute('aria-expanded', 'false');
  }

  function toggleFabMenu() {
    const dial = $('#fabSpeedDial');
    const list = $('#fabMenuList');
    const bd = $('#fabBackdrop');
    if (!dial || !list) return;
    const willOpen = !dial.classList.contains('open');
    if (!willOpen) {
      closeFabMenu();
      return;
    }
    const items = getFabActionsForView(activeView);
    list.innerHTML = items
      .map(
        (it, idx) => `
          <button type="button" class="fab-menu-item" data-fab-act="${it.act}" style="animation-delay:${idx * 25}ms">
            <span>${esc(it.label)}</span>
            <span class="fab-item-ico ${it.bg}">${FAB_ICONS[it.ico] || FAB_ICONS.tx}</span>
          </button>`
      )
      .join('');
    dial.classList.add('open');
    list.classList.remove('hidden');
    bd?.classList.remove('hidden');
    $('#fabMainBtn')?.setAttribute('aria-expanded', 'true');
  }

  $('#fabMainBtn')?.addEventListener('click', toggleFabMenu);
  $('#fabBackdrop')?.addEventListener('click', closeFabMenu);
  $('#fabMenuList')?.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-fab-act]');
    if (!btn) return;
    const act = btn.dataset.fabAct;
    closeFabMenu();
    if (act === 'add_tx') openQuickAddModal();
    else if (act === 'scan_cam') {
      const inp = $('#fabReceiptInput');
      if (inp) { inp.value = ''; inp.click(); }
    } else if (act === 'connect_pair') openJoinSpaceModal();
    else if (act === 'add_pocket') openPocketModal(null);
    else if (act === 'add_invest') openAddInvestModal();
    else if (act === 'add_goal') openAddGoalModal();
    else if (act === 'add_bill') openRecurringModal();
    else if (act === 'add_event') openAddEventModal();
    else if (act === 'add_todo') openAddTodoModal();
    else if (act === 'add_shop') openAddShoppingModal();
    else if (act === 'add_vehicle') openAddMaintenanceModal('vehicle');
    else if (act === 'add_homecare') openAddMaintenanceModal('home');
    else if (act === 'add_milestone') openAddMilestoneModal();
    else if (act === 'add_journal') openAddJournalModal('');
    else if (act === 'focus_note') {
      switchSubpanel('kita', 'notes');
      setTimeout(() => $('#kitaNoteInput')?.focus(), 80);
    }
  });
  // Super-app quick action tiles & privacy balance toggle
  let hideBalance = false;
  const EYE_OPEN_SVG = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M2.5 12s3.5-6.5 9.5-6.5S21.5 12 21.5 12s-3.5 6.5-9.5 6.5S2.5 12 2.5 12Z"/><circle cx="12" cy="12" r="2.8"/></svg>';
  const EYE_OFF_SVG = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 3l18 18M10.6 10.6a2.8 2.8 0 0 0 3.8 3.8M9.9 5.2A9.8 9.8 0 0 1 12 5.5c6 0 9.5 6.5 9.5 6.5a16.5 16.5 0 0 1-3.1 4.1M6.3 6.3A16.5 16.5 0 0 0 2.5 12s3.5 6.5 9.5 6.5c1.5 0 2.9-.4 4.1-1"/></svg>';
  $('#btnTogglePrivacy')?.addEventListener('click', () => {
    hideBalance = !hideBalance;
    const netEl = $('#kpiNet');
    const expEl = $('#kpiExpense');
    if (hideBalance) {
      if (netEl) netEl.textContent = 'Rp••••••••';
      if (expEl) expEl.textContent = 'Rp••••••';
      $('#btnTogglePrivacy').innerHTML = EYE_OFF_SVG;
    } else {
      $('#btnTogglePrivacy').innerHTML = EYE_OPEN_SVG;
      if (state) renderDashboard();
    }
  });
  function switchSubpanel(group, panelId) {
    const bar = document.querySelector(`.subnav-pills[data-subnav="${group}"]`);
    if (bar) {
      bar.querySelectorAll('.subnav-pill').forEach((p) => {
        p.classList.toggle('active', p.dataset.subpanel === panelId);
      });
    }
    document.querySelectorAll(`.subpanel[data-subnav-group="${group}"]`).forEach((el) => {
      el.classList.toggle('active', el.dataset.panelId === panelId);
    });
    if (group === 'schedule' && panelId === 'market') {
      loadMarketPrices(false);
    }
  }

  $$('[data-quick-action]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const act = btn.dataset.quickAction;
      if (act === 'add') $('#btnOpenQuickAdd')?.click();
      else if (act === 'shortcut') openShortcutGuideModal();
      else if (act === 'invest') {
        switchView('household');
        switchSubpanel('finance', 'invest');
      } else if (act === 'goals') {
        switchView('household');
        switchSubpanel('finance', 'goals');
      } else if (act === 'market') {
        switchView('schedule');
        switchSubpanel('schedule', 'market');
      } else if (act === 'calendar') {
        switchView('schedule');
        switchSubpanel('schedule', 'calendar');
      } else if (act === 'homecare') {
        switchView('maintenance');
        switchSubpanel('home', 'homecare');
      } else if (act === 'journal') {
        switchView('berdua');
        switchSubpanel('kita', 'journal');
      } else if (act === 'shopping') {
        switchView('schedule');
        switchSubpanel('schedule', 'shopping');
      } else if (act === 'qr') $('#btnWaConnectGuide')?.click();
      else if (act === 'brake') $('#btnEditBrake')?.click();
    });
  });

  $('#btnCopyMagicLink')?.addEventListener('click', async () => {
    const link = state?.account?.magic_link || window.location.href;
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(link);
      } else {
        throw new Error('fallback');
      }
      showToast('Magic link WA disalin!');
    } catch {
      const ta = document.createElement('textarea');
      ta.value = link;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      ta.remove();
      showToast('Magic link WA disalin!');
    }
  });
  let qrPollTimer = null;
  async function renderWaQrModal() {
    let gw = { connected: false, state: 'offline' };
    try {
      gw = await api('/whatsapp/gateway/status');
    } catch {}
    let bodyHtml = '';
    if (gw.connected) {
      bodyHtml = `
        <div class="sheet-section" style="background:var(--mint-soft);border-color:#A7F3D0">
          <div class="sheet-head" style="margin-bottom:4px">
            <h4 class="sheet-title" style="color:#007A42">WhatsApp Gateway Aktif</h4>
            <span class="badge badge-mint wa-status-pill">Terhubung</span>
          </div>
          <p class="sheet-sub" style="margin:0;color:#065F46">Nomor bot: <strong>+${esc(gw.phone || '-')}</strong> (${esc(gw.name || 'Notta Bot')})</p>
        </div>
        <p class="sheet-sub">Semua pesan masuk ke nomor bot di atas otomatis tercatat ke Notta dan langsung dibalas.</p>
        <button id="btnWaGatewayLogout" class="btn btn-ghost" style="width:100%;justify-content:center;border-radius:12px" type="button">Putuskan &amp; Ganti Nomor WA</button>
      `;
    } else if (gw.state === 'qr' && gw.qr_data_url) {
      bodyHtml = `
        <div class="wa-qr-frame">
          <img src="${gw.qr_data_url}" alt="QR WhatsApp Notta" class="wa-qr-img" />
          <span class="badge badge-amber wa-status-pill">QR diperbarui otomatis</span>
        </div>
        <div class="sheet-section">
          <h4 class="sheet-title" style="margin-bottom:8px">Cara Sambungkan</h4>
          <ol class="wa-qr-steps">
            <li>Buka <strong>WhatsApp</strong> di HP cadangan</li>
            <li>Masuk ke <strong>Perangkat Tertaut → Tautkan Perangkat</strong></li>
            <li>Arahkan kamera ke kode QR di atas</li>
          </ol>
        </div>
      `;
    } else {
      bodyHtml = `
        <div class="sheet-section">
          <div class="sheet-head">
            <h4 class="sheet-title">Menyiapkan Kode QR</h4>
            <span class="badge badge-amber wa-status-pill">${esc(gw.state || 'connecting')}</span>
          </div>
          <p class="sheet-sub" style="margin:0">Gateway sedang menyiapkan kode QR baru. Tunggu beberapa detik, tampilan ini akan otomatis terisi.</p>
        </div>
      `;
    }
    openModal('Sambungkan WhatsApp Asli (Scan QR)', bodyHtml);
    $('#btnWaGatewayLogout')?.addEventListener('click', async () => {
      await api('/whatsapp/gateway/logout', { method: 'POST', body: '{}' });
      showToast('Sesi WA diputus, menyiapkan QR baru...');
      setTimeout(renderWaQrModal, 1500);
    });
  }
  $('#btnWaConnectGuide')?.addEventListener('click', async () => {
    if (qrPollTimer) clearInterval(qrPollTimer);
    await renderWaQrModal();
    qrPollTimer = setInterval(async () => {
      const modal = $('#modalOverlay');
      if (!modal || modal.classList.contains('hidden')) {
        clearInterval(qrPollTimer);
        qrPollTimer = null;
        return;
      }
      await renderWaQrModal();
    }, 4000);
  });
  $('#btnTestNewWaUser')?.addEventListener('click', async () => {
    try {
      const rndPhone = `6281${Math.floor(10000000 + Math.random() * 89999999)}`;
      const res = await api('/whatsapp/webhook', {
        method: 'POST',
        body: JSON.stringify({
          phone: rndPhone,
          name: 'Tamu Baru',
          text: 'makan siang sate 35rb sama es teh 8rb',
        }),
      });
      state = res.state;
      activePhone = res.phone;
      activeSpaceId = res.space_id;
      localStorage.setItem('nottaid_phone', activePhone);
      renderAll();
      showToast(`Mode uji tamu +${res.phone} aktif. Klik "Ganti WA" untuk balik ke akun utama.`);
    } catch (err) {
      showToast(`Gagal tes user WA: ${err.message}`);
    }
  });

  // Opening splash screen (plays on launch and replays when returning from another app)
  (() => {
    const splash = $('#appSplash');
    if (!splash) return;
    let hideTimer = null;
    let doneTimer = null;
    let hiddenAt = 0;
    let skipNextResume = false;

    document.addEventListener('click', (e) => {
      if (e.target.closest('#fabScanReceipt') || e.target.closest('#waReceiptBtn')) {
        skipNextResume = true;
        setTimeout(() => { skipNextResume = false; }, 15000);
      }
    }, true);

    const closeSplash = () => {
      clearTimeout(hideTimer);
      clearTimeout(doneTimer);
      splash.classList.add('hide');
      doneTimer = setTimeout(() => {
        splash.style.display = 'none';
        splash.classList.remove('playing');
      }, 390);
    };

    const playSplash = (durationMs = 1400) => {
      clearTimeout(hideTimer);
      clearTimeout(doneTimer);
      splash.style.display = 'flex';
      splash.classList.remove('hide', 'playing');
      void splash.offsetWidth;
      splash.classList.add('playing');
      hideTimer = setTimeout(closeSplash, durationMs);
    };

    splash.addEventListener('click', closeSplash);
    hideTimer = setTimeout(closeSplash, 1450);

    document.addEventListener('visibilitychange', () => {
      if (document.hidden) {
        hiddenAt = Date.now();
      } else if (hiddenAt && Date.now() - hiddenAt >= 800) {
        hiddenAt = 0;
        if (skipNextResume) {
          skipNextResume = false;
          return;
        }
        playSplash(1350);
      }
    });

    window.addEventListener('pageshow', (e) => {
      if (e.persisted) playSplash(1350);
    });
  })();

  // Wire PIN Login Gate
  $('#authPhoneForm')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const phoneVal = ($('#authPhoneInput')?.value || '').trim();
    if (!phoneVal) return;
    await checkPhoneForPin(phoneVal);
  });

  $('#authLoginBackBtn')?.addEventListener('click', () => {
    resetAuthToPhone();
    $('#authPhoneInput')?.focus();
  });

  $('#authSetupBackBtn')?.addEventListener('click', () => {
    resetAuthToPhone();
    $('#authPhoneInput')?.focus();
  });

  $('#authCancelSwitchBtn')?.addEventListener('click', () => {
    hideAuthGate();
  });

  $('#authPinLoginForm')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const pin = ($('#authPinLoginInput')?.value || '').replace(/\D+/g, '');
    if (pin.length !== 6) {
      setAuthStatus('Masukkan 6 digit PIN kamu.');
      return;
    }
    const btn = $('#authPinLoginBtn');
    if (btn) {
      btn.disabled = true;
      btn.textContent = 'Memeriksa PIN...';
    }
    setAuthStatus('');
    try {
      const res = await api('/auth/pin/login', {
        method: 'POST',
        body: JSON.stringify({ phone: pendingAuthPhone, pin }),
      });
      sessionToken = res.session_token;
      localStorage.setItem('nottaid_session_token', sessionToken);
      state = res.state;
      activePhone = state.account.phone;
      activeSpaceId = state.active_space.id;
      localStorage.setItem('nottaid_phone', activePhone);
      localStorage.setItem('nottaid_space_id', String(activeSpaceId));
      hideAuthGate();
      renderAll();
      showToast(`Selamat datang kembali, ${state.account.name}!`);
    } catch (err) {
      setAuthStatus(err.message || 'PIN tidak sesuai.');
    } finally {
      if (btn) {
        btn.disabled = false;
        btn.textContent = 'Masuk';
      }
    }
  });

  $('#authPinSetupForm')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const pin = ($('#authPinNewInput')?.value || '').replace(/\D+/g, '');
    const conf = ($('#authPinConfirmInput')?.value || '').replace(/\D+/g, '');
    const name = ($('#authSetupNameInput')?.value || '').trim();
    if (pin.length !== 6) {
      setAuthStatus('PIN harus tepat 6 digit angka.');
      return;
    }
    if (pin !== conf) {
      setAuthStatus('Ulangi PIN belum sama, coba cek lagi.');
      return;
    }
    const btn = $('#authPinSetupBtn');
    if (btn) {
      btn.disabled = true;
      btn.textContent = 'Menyimpan PIN...';
    }
    setAuthStatus('');
    try {
      const res = await api('/auth/pin/setup', {
        method: 'POST',
        body: JSON.stringify({ phone: pendingAuthPhone, pin, name }),
      });
      sessionToken = res.session_token;
      localStorage.setItem('nottaid_session_token', sessionToken);
      state = res.state;
      activePhone = state.account.phone;
      activeSpaceId = state.active_space.id;
      localStorage.setItem('nottaid_phone', activePhone);
      localStorage.setItem('nottaid_space_id', String(activeSpaceId));
      hideAuthGate();
      renderAll();
      showToast(`PIN tersimpan! Selamat datang, ${state.account.name}.`);
    } catch (err) {
      setAuthStatus(err.message || 'Gagal menyimpan PIN.');
    } finally {
      if (btn) {
        btn.disabled = false;
        btn.textContent = 'Simpan PIN & Masuk';
      }
    }
  });

  // Live auto-sync every 5 seconds so incoming WhatsApp messages align automatically
  setInterval(() => {
    if (sessionToken && !document.hidden && activeSpaceId && !document.querySelector('.tx-swipe-wrap.swiping, .tx-row.holding')) {
      loadState(activeSpaceId, true).catch(() => {});
    }
  }, 5000);

  // =========================================================
  // COUPLE SUPER-APP MODULES (Goals, Jadwal, Rumah, Berdua)
  // =========================================================
  let convSelectedCat = 'Semua';
  let convCardIdx = 0;

  function daysDiffFromToday(dateStr) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(String(dateStr || ''))) return null;
    const now = new Date();
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const [y, m, d] = dateStr.split('-').map(Number);
    const target = new Date(y, m - 1, d);
    return Math.round((target - today) / 86400000);
  }

  function fmtCountdownPill(dateStr, pastVerb = 'hari lalu') {
    const diff = daysDiffFromToday(dateStr);
    if (diff === null) return '';
    if (diff === 0) return '<span class="couple-pill warn">Hari ini</span>';
    if (diff > 0 && diff <= 7) return `<span class="couple-pill warn">H-${diff}</span>`;
    if (diff > 7) return `<span class="couple-pill">H-${diff}</span>`;
    return `<span class="couple-pill love">${Math.abs(diff)} ${pastVerb}</span>`;
  }

  let calViewYear = 2027;
  let calViewMonth = 0; // 0 = Jan 2027 (or initialized dynamically from upcoming events)
  let calSelectedDate = '';
  let calInitialized = false;
  let selectedKitaMood = '❤️';
  let selectedKitaTheme = 'rose';

  const INVEST_COLORS = {
    'Reksa Dana': '#0D9488',
    'Emas': '#F59E0B',
    'Saham': '#2563EB',
    'SBN / Deposito': '#7C3AED',
    'Kripto': '#EC4899',
    'Lainnya': '#64748B',
  };

  function renderProgressRing(pct, strokeColor = '#059669', labelText = null) {
    const clamped = Math.max(0, Math.min(100, Number(pct) || 0));
    const r = 23;
    const c = 2 * Math.PI * r;
    const offset = c * (1 - clamped / 100);
    return `
      <div class="ring-wrap">
        <svg class="ring-svg" viewBox="0 0 58 58">
          <circle class="ring-bg" cx="29" cy="29" r="${r}"></circle>
          <circle class="ring-fg" cx="29" cy="29" r="${r}" stroke="${strokeColor}" stroke-dasharray="${c.toFixed(1)}" stroke-dashoffset="${offset.toFixed(1)}"></circle>
        </svg>
        <span class="ring-label">${esc(labelText !== null ? labelText : `${Math.round(clamped)}%`)}</span>
      </div>`;
  }

  function renderInteractiveCalendar(events) {
    const calEl = $('#interactiveCalendar');
    if (!calEl) return;
    const now = new Date();
    const todayStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
    if (!calInitialized) {
      const nextEv = events.find((e) => e.event_date >= todayStr) || events[0];
      if (nextEv && /^\d{4}-\d{2}-\d{2}$/.test(nextEv.event_date)) {
        const [yy, mm] = nextEv.event_date.split('-').map(Number);
        calViewYear = yy;
        calViewMonth = mm - 1;
      } else {
        calViewYear = now.getFullYear();
        calViewMonth = now.getMonth();
      }
      calInitialized = true;
    }

    const monthNames = ['Januari','Februari','Maret','April','Mei','Juni','Juli','Agustus','September','Oktober','November','Desember'];
    const firstDay = new Date(calViewYear, calViewMonth, 1).getDay(); // 0=Sun
    const daysInMonth = new Date(calViewYear, calViewMonth + 1, 0).getDate();
    const eventCountByDate = {};
    events.forEach((ev) => {
      if (ev.event_date) eventCountByDate[ev.event_date] = (eventCountByDate[ev.event_date] || 0) + 1;
    });

    let cells = '';
    for (let i = 0; i < firstDay; i++) {
      cells += '<span class="cal-day muted-day"></span>';
    }
    for (let d = 1; d <= daysInMonth; d++) {
      const ds = `${calViewYear}-${String(calViewMonth + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
      const cnt = eventCountByDate[ds] || 0;
      const isToday = ds === todayStr;
      const isSel = ds === calSelectedDate;
      const dots = cnt > 0 ? `<span class="cal-dot-row">${'<span class="cal-dot"></span>'.repeat(Math.min(3, cnt))}</span>` : '';
      cells += `<button type="button" class="cal-day${isToday ? ' today' : ''}${isSel ? ' selected' : ''}${cnt ? ' has-event' : ''}" data-cal-date="${ds}">${d}${dots}</button>`;
    }

    calEl.innerHTML = `
      <div class="cal-head">
        <button type="button" class="cal-nav-btn" id="btnCalPrev" aria-label="Bulan sebelumnya">‹</button>
        <span class="cal-month-title">${monthNames[calViewMonth]} ${calViewYear}</span>
        <button type="button" class="cal-nav-btn" id="btnCalNext" aria-label="Bulan berikutnya">›</button>
      </div>
      <div class="cal-weekdays"><span>Min</span><span>Sen</span><span>Sel</span><span>Rab</span><span>Kam</span><span>Jum</span><span>Sab</span></div>
      <div class="cal-grid">${cells}</div>
      ${calSelectedDate ? `<div class="row-between mt-sm"><span class="muted" style="font-size:0.78rem">Tanggal dipilih: <b>${esc(calSelectedDate)}</b></span><button type="button" class="btn btn-soft btn-sm" data-add-event-date="${esc(calSelectedDate)}">+ Agenda tgl ini</button></div>` : ''}
    `;
  }

  function renderInvestments(investments) {
    const sumEl = $('#investSummaryBox');
    const listEl = $('#investList');
    if (!sumEl || !listEl) return;

    const totalVal = investments.reduce((s, x) => s + Number(x.current_value || 0), 0);
    const totalPrin = investments.reduce((s, x) => s + Number(x.principal || 0), 0);
    const totalGain = totalVal - totalPrin;
    const gainPct = totalPrin > 0 ? (totalGain / totalPrin) * 100 : 0;

    // Group by asset_type for Donut Chart
    const byType = {};
    investments.forEach((x) => {
      const k = x.asset_type || 'Lainnya';
      byType[k] = (byType[k] || 0) + Number(x.current_value || 0);
    });
    const entries = Object.entries(byType).sort((a, b) => b[1] - a[1]);
    const r = 60;
    const circ = 2 * Math.PI * r;
    let accOffset = 0;
    const segments = entries.map(([type, val]) => {
      const frac = totalVal > 0 ? val / totalVal : 0;
      const len = frac * circ;
      const color = INVEST_COLORS[type] || '#64748B';
      const seg = `<circle cx="84" cy="84" r="${r}" fill="none" stroke="${color}" stroke-width="22" stroke-dasharray="${len.toFixed(1)} ${(circ - len).toFixed(1)}" stroke-dashoffset="${(-accOffset).toFixed(1)}"></circle>`;
      accOffset += len;
      return seg;
    }).join('');

    const legendHtml = entries.map(([type, val]) => {
      const pct = totalVal > 0 ? Math.round((val / totalVal) * 100) : 0;
      const color = INVEST_COLORS[type] || '#64748B';
      return `<span class="invest-leg-item"><i class="invest-leg-dot" style="background:${color}"></i>${esc(type)} <b>${pct}%</b></span>`;
    }).join('');

    sumEl.innerHTML = `
      <div class="invest-donut-box">
        <svg class="invest-donut-svg" viewBox="0 0 168 168">
          <circle cx="84" cy="84" r="${r}" fill="none" stroke="#E2E8F0" stroke-width="22"></circle>
          ${segments}
        </svg>
        <div class="invest-donut-center">
          <small>${investments.length} Aset</small>
          <strong>${totalVal > 0 ? `${Math.round(gainPct >= 0 ? gainPct : 0)}%` : '0%'}</strong>
        </div>
      </div>
      <div class="invest-kpis">
        <div>
          <span class="muted" style="font-size:0.78rem">Total Nilai Portofolio</span>
          <div class="invest-total-val num">${fmtRp(totalVal)}</div>
        </div>
        <div class="invest-gain-pill ${totalGain >= 0 ? 'pos' : 'neg'}">
          ${totalGain >= 0 ? '▲' : '▼'} ${totalGain >= 0 ? '+' : ''}${fmtRp(totalGain)} (${totalGain >= 0 ? '+' : ''}${gainPct.toFixed(1)}%)
        </div>
        <div class="muted" style="font-size:0.78rem">Total modal disetor: <b>${fmtRp(totalPrin)}</b></div>
        <div class="invest-legend">${legendHtml || '<span class="muted">Belum ada alokasi aset</span>'}</div>
      </div>
    `;

    listEl.innerHTML = investments.length
      ? investments.map((inv) => {
          const color = INVEST_COLORS[inv.asset_type] || '#64748B';
          const sharePct = totalVal > 0 ? Math.round((Number(inv.current_value || 0) / totalVal) * 100) : 0;
          const g = Number(inv.gain || 0);
          const gp = Number(inv.gain_pct || 0);
          const isLive = Boolean(inv.auto_sync);
          const unitPx = Number(inv.unit_price || 0);
          const unitSuffix = inv.asset_type === 'Saham' ? '/lbr' : (inv.asset_type === 'Emas' ? '/gr' : '/koin');
          const liveBadge = isLive
            ? `<span class="invest-live-pill">Live${inv.ticker ? ' · ' + esc(inv.ticker) : ''}</span>`
            : '';
          return `
            <div class="invest-card">
              <div class="invest-card-top">
                <div>
                  <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap">
                    <span class="invest-type-pill" style="background:${color}">${esc(inv.asset_type)}</span>
                    ${liveBadge}
                  </div>
                  <div class="goal-title" style="margin-top:6px">${esc(inv.name)}</div>
                  <div class="goal-sub">${esc(inv.platform || 'Portofolio')} ${inv.units ? '· ' + esc(inv.units) : ''}${isLive && unitPx > 0 ? ` · ${fmtRp(unitPx)}${unitSuffix}` : ''}</div>
                </div>
                <button class="couple-del-btn" type="button" data-couple-del="investments:${inv.id}" title="Hapus aset">✕</button>
              </div>
              <div class="row-between">
                <strong class="num" style="font-size:1.05rem">${fmtRp(inv.current_value)}</strong>
                <span class="invest-gain-pill ${g >= 0 ? 'pos' : 'neg'}" style="padding:3px 8px;font-size:0.72rem">${g >= 0 ? '+' : ''}${gp.toFixed(1)}%</span>
              </div>
              <div class="invest-bar-track"><div class="invest-bar-fill" style="width:${Math.max(4, sharePct)}%;background:${color}"></div></div>
              <div class="row-between muted" style="font-size:0.75rem">
                <span>Modal ${fmtRp(inv.principal)}</span>
                <span>Porsi ${sharePct}%</span>
              </div>
              ${inv.notes ? `<div class="goal-sub">${esc(inv.notes)}</div>` : ''}
              <div class="maint-actions">
                <button class="btn btn-soft btn-sm" type="button" data-invest-update="${inv.id}">Update Nilai / Top-up</button>
              </div>
            </div>`;
        }).join('')
      : '<p class="muted">Belum ada aset investasi. Ketuk <b>+ Aset Baru</b> untuk catat reksa dana, emas, saham, atau SBN.</p>';
  }

  function renderKitaNotes(notes) {
    const prevEl = $('#kitaWidgetPreview');
    const listEl = $('#kitaNotesList');
    if (!prevEl || !listEl) return;

    const latest = notes[0];
    const theme = latest?.theme || 'rose';
    const sender = latest?.sender_name || 'Pasangan';
    const initial = sender.charAt(0).toUpperCase();
    const mood = latest?.mood || '❤️';
    const msg = latest?.message || 'Kirim sapaan pertamamu di sebelah — nanti langsung muncul di kartu ini, push notif HP, dan widget Home Screen pasangan.';
    const ts = latest?.created_at ? latest.created_at.slice(0, 16).replace('T', ' ') : 'Siap terhubung';

    prevEl.innerHTML = `
      <div class="kita-widget-card theme-${esc(theme)}">
        <div class="kw-top">
          <div class="kw-sender">
            <span class="kw-avatar">${esc(initial)}</span>
            <div>
              <div style="font-weight:800;font-size:0.9rem">${esc(sender)} ${esc(mood)}</div>
              <div style="font-size:0.72rem;opacity:0.85">Pratinjau Widget HP Pasangan</div>
            </div>
          </div>
          <span class="kw-badge">Notta Kita</span>
        </div>
        <div class="kw-msg">“${esc(msg)}”</div>
        <div class="kw-foot">
          <span>${esc(ts)}</span>
          <button type="button" class="btn btn-glass btn-sm" id="btnOpenWidgetGuideInline" style="padding:4px 10px;font-size:0.74rem">Pasang Widget ↗</button>
        </div>
      </div>
    `;

    listEl.innerHTML = notes.length
      ? notes.map((n) => `
        <div class="couple-row">
          <div class="couple-row-left">
            <span class="mood-chip" style="pointer-events:none">${esc(n.mood || '❤️')}</span>
            <div style="min-width:0">
              <div class="couple-row-title">${esc(n.sender_name)} <span class="muted" style="font-weight:500;font-size:0.74rem">· ${esc((n.created_at || '').slice(0, 16))}</span></div>
              <div class="couple-row-meta" style="color:var(--text);margin-top:2px">${esc(n.message)}</div>
            </div>
          </div>
          <button class="couple-del-btn" type="button" data-couple-del="notes:${n.id}" title="Hapus sapaan">✕</button>
        </div>`).join('')
      : '<p class="muted">Belum ada sapaan terkirim.</p>';
  }

  function renderCoupleModules() {
    const c = state?.couple || {};
    const goals = c.goals || [];
    const events = c.events || [];
    const todos = c.todos || [];
    const shopping = c.shopping || [];
    const maint = c.maintenance || [];
    const milestones = c.milestones || [];
    const journals = c.journals || [];
    const investments = c.investments || [];
    const notes = c.notes || [];
    const reflection = c.daily_reflection || null;

    // 1. Fitur Unggulan Tiap Menu di Beranda
    const homeBox = $('#homeCoupleSummary');
    if (homeBox) {
      const nextEvt = events.find((e) => {
        const d = daysDiffFromToday(e.event_date);
        return d === null || d >= 0;
      }) || events[0];
      const openTodos = todos.filter((t) => !t.done).length;
      const openShop = shopping.filter((s) => !s.checked).length;
      const totalInv = investments.reduce((s, x) => s + Number(x.current_value || 0), 0);
      const pocketsCount = (state?.pockets || []).length;
      const vehiclesCount = (c.maintenance || []).filter((m) => m.kind === 'vehicle').length;
      const homeCareCount = (c.maintenance || []).filter((m) => m.kind !== 'vehicle').length;
      const lastNote = notes[0];
      homeBox.innerHTML = `
        <div class="showcase-card sc-finance" data-quick-action="invest">
          <div class="sc-top"><span class="sc-badge">Keuangan</span><span class="sc-arrow">→</span></div>
          <div class="sc-title">Kantong, Investasi &amp; Target Goal</div>
          <div class="sc-desc">Atur pos anggaran, pantau portofolio aset &amp; hitung patungan otomatis.</div>
          <div class="sc-meta">${pocketsCount} kantong · Investasi ${fmtRp(totalInv)}</div>
        </div>
        <div class="showcase-card sc-schedule" data-goto-market="1">
          <div class="sc-top"><span class="sc-badge">Jadwal · Harga Pasar</span><span class="sc-arrow">→</span></div>
          <div class="sc-title">Harga Pasar SP2KP, Kalender &amp; Belanja</div>
          <div class="sc-desc">Cek harga sembako &amp; sayur terupdate tiap 05.00 WIB, agenda &amp; daftar belanja.</div>
          <div class="sc-meta">${nextEvt ? esc(nextEvt.title) : `${openTodos} tugas · ${openShop} belanja`}</div>
        </div>
        <div class="showcase-card sc-home" data-goto="maintenance">
          <div class="sc-top"><span class="sc-badge">Rumah</span><span class="sc-arrow">→</span></div>
          <div class="sc-title">Servis Kendaraan, STNK &amp; Rawat Rumah</div>
          <div class="sc-desc">Pantau sisa KM ganti oli, jadwal pajak STNK, cuci AC &amp; perawatan berkala.</div>
          <div class="sc-meta">${vehiclesCount} kendaraan · ${homeCareCount} perawatan rumah</div>
        </div>
        <div class="showcase-card sc-kita" data-goto="berdua">
          <div class="sc-top"><span class="sc-badge">Kita</span><span class="sc-arrow">→</span></div>
          <div class="sc-title">Sapaan Widget HP, Obrolan &amp; Momen</div>
          <div class="sc-desc">Kirim pesan langsung ke layar HP pasangan, kartu deep talk &amp; jurnal berdua.</div>
          <div class="sc-meta">${lastNote ? `${esc(lastNote.mood)} ${esc(lastNote.sender_name)}: ${esc(lastNote.message.slice(0, 36))}${lastNote.message.length > 36 ? '…' : ''}` : 'Kirim sapaan hangat ke pasangan'}</div>
        </div>`;
    }

    // 2. Investments (Tab Keuangan -> Investasi)
    renderInvestments(investments);

    // 3. Goals Grid with Circular Progress Ring (Tab Keuangan -> Target Goal)
    const goalsEl = $('#goalsGrid');
    if (goalsEl) {
      goalsEl.innerHTML = goals.length
        ? goals.map((g) => `
          <div class="goal-card">
            <div class="goal-top">
              <div class="ring-card-head">
                ${renderProgressRing(g.pct, '#0D9488')}
                <div>
                  <div class="goal-title"><span>${esc(g.icon || '🎯')}</span><span>${esc(g.title)}</span></div>
                  <div class="goal-sub">${g.target_date ? `Target ${esc(g.target_date)}` : 'Tanpa tenggat'} ${fmtCountdownPill(g.target_date, 'hari lewat')}</div>
                </div>
              </div>
              <button class="couple-del-btn" type="button" data-couple-del="goals:${g.id}" title="Hapus target">✕</button>
            </div>
            <div class="goal-nums">
              <strong>${fmtRp(g.current_amount)}</strong>
              <span class="muted">dari ${fmtRp(g.target_amount)}</span>
            </div>
            <div class="goal-actions">
              <button class="btn btn-soft btn-sm" type="button" data-goal-topup="${g.id}">+ Setor Tabungan</button>
            </div>
          </div>`).join('')
        : '<p class="muted">Belum ada target bersama. Tambah target dana darurat, liburan, atau rumah impianmu.</p>';
    }

    // 4. Interactive Calendar & Events List (Tab Jadwal -> Kalender)
    renderInteractiveCalendar(events);
    const filteredEvents = calSelectedDate ? events.filter((ev) => ev.event_date === calSelectedDate) : events;
    const clearBtn = $('#btnClearCalFilter');
    const calHeading = $('#calEventsHeading');
    if (clearBtn) clearBtn.classList.toggle('hidden', !calSelectedDate);
    if (calHeading) calHeading.textContent = calSelectedDate ? `Agenda ${calSelectedDate}` : 'Agenda & Budget Acara';

    const evtEl = $('#eventsList');
    if (evtEl) {
      evtEl.innerHTML = filteredEvents.length
        ? filteredEvents.map((ev) => `
          <div class="couple-row">
            <div class="couple-row-left">
              <div style="min-width:0">
                <div class="couple-row-title">${esc(ev.title)}</div>
                <div class="couple-row-meta">
                  <span>📅 ${esc(ev.event_date)}${ev.event_time ? ' · ' + esc(ev.event_time) : ''}</span>
                  <span class="couple-pill">${esc(ev.category)}</span>
                  ${fmtCountdownPill(ev.event_date, 'hari lalu')}
                  ${ev.budget > 0 ? `<span>💰 Budget ${fmtRp(ev.budget)}</span>` : ''}
                </div>
                ${ev.notes ? `<div class="couple-row-meta">${esc(ev.notes)}</div>` : ''}
              </div>
            </div>
            <button class="couple-del-btn" type="button" data-couple-del="events:${ev.id}" title="Hapus agenda">✕</button>
          </div>`).join('')
        : '<p class="muted">Belum ada agenda keluarga atau budget acara. Ketuk <b>+ Agenda</b> untuk mulai.</p>';
    }

    // 4. Todos List (Tab Jadwal)
    const todoEl = $('#todosList');
    if (todoEl) {
      todoEl.innerHTML = todos.length
        ? todos.map((t) => `
          <div class="couple-row${t.done ? ' done' : ''}">
            <div class="couple-row-left">
              <button class="couple-check${t.done ? ' checked' : ''}" type="button" data-todo-toggle="${t.id}" aria-label="Tandai selesai">${t.done ? '✓' : ''}</button>
              <div style="min-width:0">
                <div class="couple-row-title">${esc(t.title)}</div>
                <div class="couple-row-meta">
                  <span class="couple-pill">${esc(t.assignee || 'Berdua')}</span>
                  ${t.due_date ? `<span>📅 ${esc(t.due_date)}</span>` : ''}
                </div>
              </div>
            </div>
            <button class="couple-del-btn" type="button" data-couple-del="todos:${t.id}" title="Hapus tugas">✕</button>
          </div>`).join('')
        : '<p class="muted">Belum ada tugas rumah. Tambah checklist biar makin kompak.</p>';
    }

    // 5. Shopping List (Tab Jadwal)
    const shopEl = $('#shoppingList');
    if (shopEl) {
      shopEl.innerHTML = shopping.length
        ? shopping.map((s) => `
          <div class="couple-row${s.checked ? ' done' : ''}">
            <div class="couple-row-left">
              <button class="couple-check${s.checked ? ' checked' : ''}" type="button" data-shop-toggle="${s.id}" aria-label="Tandai dibeli">${s.checked ? '✓' : ''}</button>
              <div style="min-width:0">
                <div class="couple-row-title">${esc(s.title)} <span class="muted" style="font-weight:500">(${esc(s.qty || '1')})</span></div>
                <div class="couple-row-meta">
                  ${s.est_price > 0 ? `<span>Estimasi ${fmtRp(s.est_price)}</span>` : ''}
                  ${s.link_url ? `<a href="${esc(s.link_url)}" target="_blank" rel="noopener noreferrer" style="color:#00AA5B;font-weight:700">Buka Link ↗</a>` : ''}
                </div>
              </div>
            </div>
            <button class="couple-del-btn" type="button" data-couple-del="shopping:${s.id}" title="Hapus item">✕</button>
          </div>`).join('')
        : '<p class="muted">Daftar belanja masih kosong. Bisa juga simpan link produk incaran di sini.</p>';
    }

    // 6. Maintenance Vehicles & Home Care (Tab Rumah)
    const vehicles = maint.filter((m) => m.kind === 'vehicle');
    const homeItems = maint.filter((m) => m.kind === 'home');
    const vehEl = $('#vehiclesList');
    if (vehEl) {
      vehEl.innerHTML = vehicles.length
        ? vehicles.map((v) => {
            const kmLeft = v.next_service_km > 0 ? v.next_service_km - v.current_km : null;
            const kmPill = kmLeft === null
              ? ''
              : kmLeft <= 0
                ? `<span class="couple-pill danger">Waktunya servis! (${Math.abs(kmLeft).toLocaleString('id-ID')} km lewat)</span>`
                : kmLeft <= 500
                  ? `<span class="couple-pill warn">Sisa ${kmLeft.toLocaleString('id-ID')} km lagi</span>`
                  : `<span class="couple-pill">Sisa ${kmLeft.toLocaleString('id-ID')} km</span>`;
            const taxDiff = daysDiffFromToday(v.tax_due_date);
            const taxBadge = taxDiff === null
              ? ''
              : taxDiff <= 14
                ? `<span class="couple-pill danger">Pajak STNK ${taxDiff <= 0 ? 'jatuh tempo!' : 'H-' + taxDiff}</span>`
                : `<span class="couple-pill">Pajak STNK ${esc(v.tax_due_date)}</span>`;
            const kmPct = v.next_service_km > 0 ? Math.min(100, Math.round((Number(v.current_km || 0) / Number(v.next_service_km)) * 100)) : 0;
            const ringColor = kmLeft !== null && kmLeft <= 0 ? '#DC2626' : kmLeft !== null && kmLeft <= 500 ? '#EA580C' : '#0D9488';
            return `
              <div class="maint-card">
                <div class="maint-top">
                  <div class="ring-card-head">
                    ${renderProgressRing(kmPct, ringColor, `${kmPct}%`)}
                    <div>
                      <div class="goal-title">${esc(v.name)}</div>
                      <div class="goal-sub">${v.plate_or_loc ? esc(v.plate_or_loc) : 'Kendaraan keluarga'}</div>
                    </div>
                  </div>
                  <button class="couple-del-btn" type="button" data-couple-del="maintenance:${v.id}" title="Hapus">✕</button>
                </div>
                <div class="couple-row-meta">
                  <span>Odometer: <b>${Number(v.current_km || 0).toLocaleString('id-ID')} km</b></span>
                  ${v.next_service_km > 0 ? `<span>· Servis berikutnya: <b>${Number(v.next_service_km).toLocaleString('id-ID')} km</b></span>` : ''}
                </div>
                <div class="couple-row-meta">${kmPill} ${taxBadge}</div>
                ${v.last_service_date || v.last_cost > 0 ? `<div class="goal-sub">Servis terakhir: ${esc(v.last_service_date || '-')} ${v.last_cost > 0 ? '· ' + fmtRp(v.last_cost) : ''}</div>` : ''}
                ${v.notes ? `<div class="goal-sub">${esc(v.notes)}</div>` : ''}
                <div class="maint-actions">
                  <button class="btn btn-soft btn-sm" type="button" data-maint-service="${v.id}">Catat Servis / Update KM</button>
                </div>
              </div>`;
          }).join('')
        : '<p class="muted">Belum ada motor/mobil tercatat. Ketuk <b>+ Kendaraan</b> untuk pantau servis per KM &amp; pajak STNK.</p>';
    }

    const homeEl = $('#homeCareList');
    if (homeEl) {
      homeEl.innerHTML = homeItems.length
        ? homeItems.map((h) => `
          <div class="maint-card">
            <div class="maint-top">
              <div>
                <div class="goal-title">🏡 ${esc(h.name)}</div>
                <div class="goal-sub">${h.plate_or_loc ? esc(h.plate_or_loc) : 'Perawatan rumah'}</div>
              </div>
              <button class="couple-del-btn" type="button" data-couple-del="maintenance:${h.id}" title="Hapus">✕</button>
            </div>
            <div class="couple-row-meta">
              ${h.next_service_date ? `<span>Jadwal berikutnya: <b>${esc(h.next_service_date)}</b></span> ${fmtCountdownPill(h.next_service_date, 'hari lewat')}` : '<span>Belum ada jadwal berikutnya</span>'}
            </div>
            ${h.last_service_date || h.last_cost > 0 ? `<div class="goal-sub">Terakhir: ${esc(h.last_service_date || '-')} ${h.last_cost > 0 ? '· ' + fmtRp(h.last_cost) : ''}</div>` : ''}
            ${h.notes ? `<div class="goal-sub">${esc(h.notes)}</div>` : ''}
            <div class="maint-actions">
              <button class="btn btn-soft btn-sm" type="button" data-maint-service="${h.id}">Tandai Sudah Dirawat</button>
            </div>
          </div>`).join('')
        : '<p class="muted">Belum ada jadwal perawatan rumah (cuci AC, filter air, elektronik). Ketuk <b>+ Rawat Rumah</b>.</p>';
    }

    // 7. Kita Sapaan & Live Widget
    renderKitaNotes(notes);

    // 8. Daily Reflection (Tab Kita)
    const refEl = $('#dailyReflectionCard');
    if (refEl && reflection) {
      refEl.innerHTML = `
        <div class="reflection-kicker">✨ Refleksi &amp; Pengingat Hari Ini</div>
        <h3 class="reflection-title">${esc(reflection.title)}</h3>
        <p class="reflection-body">${esc(reflection.body)}</p>`;
    }

    // 8. Conversation Cards (Tab Berdua)
    renderConversationCard();

    // 9. Love Timeline (Tab Berdua)
    const msEl = $('#milestonesList');
    if (msEl) {
      msEl.innerHTML = milestones.length
        ? milestones.map((m) => `
          <div class="couple-row">
            <div class="couple-row-left">
              <div style="min-width:0">
                <div class="couple-row-title">❤️ ${esc(m.title)}</div>
                <div class="couple-row-meta">
                  <span>📅 ${esc(m.milestone_date)}</span>
                  <span class="couple-pill love">${esc(m.category)}</span>
                  ${fmtCountdownPill(m.milestone_date, 'hari bersama')}
                </div>
                ${m.story ? `<div class="couple-row-meta">${esc(m.story)}</div>` : ''}
              </div>
            </div>
            <button class="couple-del-btn" type="button" data-couple-del="milestones:${m.id}" title="Hapus momen">✕</button>
          </div>`).join('')
        : '<p class="muted">Belum ada momen di Love Timeline. Catat tanggal jadian, lamaran, atau hari pernikahan kalian.</p>';
    }

    // 10. Jurnal Berdua (Tab Berdua)
    const jEl = $('#journalsList');
    if (jEl) {
      jEl.innerHTML = journals.length
        ? journals.map((j) => `
          <div class="couple-row">
            <div class="couple-row-left">
              <div style="min-width:0">
                <div class="couple-row-title">${esc(j.mood || '😊')} ${esc(j.author_name || 'Pasangan')} <span class="muted" style="font-weight:500;font-size:0.76rem">· ${esc(j.entry_date)}</span></div>
                ${j.prompt ? `<div class="couple-row-meta" style="font-style:italic">“${esc(j.prompt)}”</div>` : ''}
                <div class="couple-row-meta" style="color:var(--text);margin-top:4px">${esc(j.content)}</div>
              </div>
            </div>
            <button class="couple-del-btn" type="button" data-couple-del="journals:${j.id}" title="Hapus jurnal">✕</button>
          </div>`).join('')
        : '<p class="muted">Belum ada jurnal berdua. Tulis cerita hari ini atau jawab kartu obrolan di atas.</p>';
    }
  }

  function renderConversationCard() {
    const cards = state?.couple?.conversation_cards || [];
    const pillsEl = $('#convCatPills');
    const boxEl = $('#convCardBox');
    if (!pillsEl || !boxEl || !cards.length) return;

    const cats = ['Semua', ...Array.from(new Set(cards.map((c) => c.cat)))];
    pillsEl.innerHTML = cats
      .map((cat) => `<button type="button" class="conv-pill${cat === convSelectedCat ? ' active' : ''}" data-conv-cat="${esc(cat)}">${esc(cat)}</button>`)
      .join('');

    const pool = convSelectedCat === 'Semua' ? cards : cards.filter((c) => c.cat === convSelectedCat);
    const card = pool[convCardIdx % pool.length] || cards[0];
    boxEl.innerHTML = `
      <div class="conv-card-cat">${esc(card.cat)}</div>
      <p class="conv-card-q">“${esc(card.q)}”</p>
      <div class="conv-card-actions">
        <button type="button" class="btn-white" data-answer-card="${esc(card.q)}">✍️ Jawab ke Jurnal</button>
        <button type="button" class="btn-ghost-white" id="btnNextCardInline">Kartu Berikutnya →</button>
      </div>`;
  }

  function openAddGoalModal() {
    openModal(
      'Tambah Target Bersama',
      `<form id="goalForm">
        <div class="form-row">
          <div class="form-group" style="flex:0 0 76px"><label>Ikon</label><input name="icon" class="form-input" value="🎯" /></div>
          <div class="form-group"><label>Nama Target</label><input name="title" required class="form-input" placeholder="Misal: Dana Darurat, Liburan Jepang" /></div>
        </div>
        <div class="form-row">
          <div class="form-group"><label>Target Nominal (Rp)</label><input name="target_amount" type="number" min="1000" required class="form-input" placeholder="10000000" /></div>
          <div class="form-group"><label>Sudah Terkumpul (Rp)</label><input name="current_amount" type="number" min="0" class="form-input" value="0" /></div>
        </div>
        <div class="form-group"><label>Target Tanggal (Opsional)</label><input name="target_date" type="date" class="form-input" /></div>
        <button type="submit" class="btn btn-primary" style="width:100%;margin-top:10px">Simpan Target</button>
      </form>`
    );
    $('#goalForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      const fd = new FormData(e.target);
      const res = await api('/couple/goals', {
        method: 'POST',
        body: JSON.stringify({
          space_id: activeSpaceId,
          icon: fd.get('icon') || '🎯',
          title: fd.get('title'),
          target_amount: Number(fd.get('target_amount') || 0),
          current_amount: Number(fd.get('current_amount') || 0),
          target_date: fd.get('target_date') || '',
        }),
      });
      state = res.state;
      renderAll();
      closeModal();
      showToast('Target bersama ditambahkan.');
    });
  }

  function openTopupGoalModal(gid) {
    const g = (state?.couple?.goals || []).find((x) => String(x.id) === String(gid));
    if (!g) return;
    openModal(
      `Setor ke: ${g.title}`,
      `<form id="topupGoalForm">
        <p class="muted" style="margin:0 0 10px">Terkumpul saat ini: <b>${fmtRp(g.current_amount)}</b> dari ${fmtRp(g.target_amount)}</p>
        <div class="form-group"><label>Nominal Setor (Rp)</label><input name="amount" type="number" required class="form-input" placeholder="500000" /></div>
        <button type="submit" class="btn btn-primary" style="width:100%;margin-top:10px">Tambah Progres</button>
      </form>`
    );
    $('#topupGoalForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      const amt = Number(new FormData(e.target).get('amount') || 0);
      const res = await api(`/couple/goals/${gid}/topup`, {
        method: 'POST',
        body: JSON.stringify({ amount: amt }),
      });
      state = res.state;
      renderAll();
      closeModal();
      showToast(`Progres ${g.title} diperbarui!`);
    });
  }

  function openAddEventModal() {
    const today = new Date().toISOString().slice(0, 10);
    openModal(
      'Tambah Agenda / Acara',
      `<form id="eventForm">
        <div class="form-group"><label>Nama Agenda</label><input name="title" required class="form-input" placeholder="Misal: Misa Pemberkatan, Liburan Bandung, Kontrol Dokter" /></div>
        <div class="form-row">
          <div class="form-group"><label>Tanggal</label><input name="event_date" type="date" required class="form-input" value="${today}" /></div>
          <div class="form-group"><label>Jam (Opsional)</label><input name="event_time" type="time" class="form-input" /></div>
        </div>
        <div class="form-row">
          <div class="form-group"><label>Kategori</label><select name="category" class="form-input"><option>Keluarga</option><option>Acara &amp; Budget</option><option>Liburan</option><option>Kesehatan</option><option>Kencan</option></select></div>
          <div class="form-group"><label>Budget Acara (Rp)</label><input name="budget" type="number" min="0" class="form-input" value="0" /></div>
        </div>
        <div class="form-group"><label>Catatan</label><input name="notes" class="form-input" placeholder="Lokasi atau persiapan penting" /></div>
        <button type="submit" class="btn btn-primary" style="width:100%;margin-top:10px">Simpan Agenda</button>
      </form>`
    );
    $('#eventForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      const fd = new FormData(e.target);
      const res = await api('/couple/events', {
        method: 'POST',
        body: JSON.stringify({
          space_id: activeSpaceId,
          title: fd.get('title'),
          event_date: fd.get('event_date'),
          event_time: fd.get('event_time') || '',
          category: fd.get('category') || 'Keluarga',
          budget: Number(fd.get('budget') || 0),
          notes: fd.get('notes') || '',
        }),
      });
      state = res.state;
      renderAll();
      closeModal();
      showToast('Agenda tersimpan.');
    });
  }

  function openAddTodoModal() {
    const memberOpts = ['Berdua', ...(state?.members || []).map((m) => m.name)]
      .map((n) => `<option value="${esc(n)}">${esc(n)}</option>`)
      .join('');
    openModal(
      'Tambah Tugas Keluarga',
      `<form id="todoForm">
        <div class="form-group"><label>Nama Tugas</label><input name="title" required class="form-input" placeholder="Misal: Bayar IPL, Ambil laundry, Beli gas" /></div>
        <div class="form-row">
          <div class="form-group"><label>Penanggung Jawab</label><select name="assignee" class="form-input">${memberOpts}</select></div>
          <div class="form-group"><label>Tenggat (Opsional)</label><input name="due_date" type="date" class="form-input" /></div>
        </div>
        <button type="submit" class="btn btn-primary" style="width:100%;margin-top:10px">Simpan Tugas</button>
      </form>`
    );
    $('#todoForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      const fd = new FormData(e.target);
      const res = await api('/couple/todos', {
        method: 'POST',
        body: JSON.stringify({
          space_id: activeSpaceId,
          title: fd.get('title'),
          assignee: fd.get('assignee') || 'Berdua',
          due_date: fd.get('due_date') || '',
        }),
      });
      state = res.state;
      renderAll();
      closeModal();
      showToast('Tugas ditambahkan.');
    });
  }

  function openAddShoppingModal() {
    openModal(
      'Tambah Belanja / Link Penting',
      `<form id="shopForm">
        <div class="form-group"><label>Nama Barang / Kebutuhan</label><input name="title" required class="form-input" placeholder="Misal: Beras 5kg, Sabun cuci, Rak sepatu" /></div>
        <div class="form-row">
          <div class="form-group"><label>Jumlah</label><input name="qty" class="form-input" value="1" /></div>
          <div class="form-group"><label>Estimasi Harga (Rp)</label><input name="est_price" type="number" min="0" class="form-input" value="0" /></div>
        </div>
        <div class="form-group"><label>Link Produk / Catatan URL (Opsional)</label><input name="link_url" type="url" class="form-input" placeholder="https://..." /></div>
        <button type="submit" class="btn btn-primary" style="width:100%;margin-top:10px">Tambah ke Daftar</button>
      </form>`
    );
    $('#shopForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      const fd = new FormData(e.target);
      const res = await api('/couple/shopping', {
        method: 'POST',
        body: JSON.stringify({
          space_id: activeSpaceId,
          title: fd.get('title'),
          qty: fd.get('qty') || '1',
          est_price: Number(fd.get('est_price') || 0),
          link_url: fd.get('link_url') || '',
        }),
      });
      state = res.state;
      renderAll();
      closeModal();
      showToast('Item belanja ditambahkan.');
    });
  }

  function openAddMaintenanceModal(kind = 'vehicle') {
    const isVeh = kind === 'vehicle';
    openModal(
      isVeh ? 'Tambah Kendaraan' : 'Tambah Perawatan Rumah',
      `<form id="maintForm">
        <div class="form-group"><label>${isVeh ? 'Nama Motor / Mobil' : 'Nama Perangkat / Area'}</label><input name="name" required class="form-input" placeholder="${isVeh ? 'Misal: Honda HR-V / Vario 160' : 'Misal: AC Kamar Utama, Filter Air'}" /></div>
        <div class="form-group"><label>${isVeh ? 'Plat Nomor (Opsional)' : 'Lokasi (Opsional)'}</label><input name="plate_or_loc" class="form-input" placeholder="${isVeh ? 'B 1234 XYZ' : 'Kamar Utama / Dapur'}" /></div>
        ${isVeh ? `
          <div class="form-row">
            <div class="form-group"><label>Odometer Sekarang (KM)</label><input name="current_km" type="number" min="0" class="form-input" value="0" /></div>
            <div class="form-group"><label>Servis Berikutnya (KM)</label><input name="next_service_km" type="number" min="0" class="form-input" value="0" /></div>
          </div>
          <div class="form-group"><label>Jatuh Tempo Pajak / STNK</label><input name="tax_due_date" type="date" class="form-input" /></div>
        ` : `
          <div class="form-row">
            <div class="form-group"><label>Terakhir Dirawat</label><input name="last_service_date" type="date" class="form-input" /></div>
            <div class="form-group"><label>Jadwal Berikutnya</label><input name="next_service_date" type="date" class="form-input" /></div>
          </div>
        `}
        <div class="form-group"><label>Catatan (Oli, teknisi, biaya)</label><input name="notes" class="form-input" placeholder="Misal: Ganti oli tiap 5.000 km / cuci AC 3 bulan sekali" /></div>
        <button type="submit" class="btn btn-primary" style="width:100%;margin-top:10px">Simpan</button>
      </form>`
    );
    $('#maintForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      const fd = new FormData(e.target);
      const res = await api('/couple/maintenance', {
        method: 'POST',
        body: JSON.stringify({
          space_id: activeSpaceId,
          kind,
          name: fd.get('name'),
          plate_or_loc: fd.get('plate_or_loc') || '',
          current_km: Number(fd.get('current_km') || 0),
          next_service_km: Number(fd.get('next_service_km') || 0),
          last_service_date: fd.get('last_service_date') || '',
          next_service_date: fd.get('next_service_date') || '',
          tax_due_date: fd.get('tax_due_date') || '',
          notes: fd.get('notes') || '',
        }),
      });
      state = res.state;
      renderAll();
      closeModal();
      showToast('Data perawatan tersimpan.');
    });
  }

  function openLogServiceModal(mid) {
    const item = (state?.couple?.maintenance || []).find((x) => String(x.id) === String(mid));
    if (!item) return;
    const isVeh = item.kind === 'vehicle';
    const today = new Date().toISOString().slice(0, 10);
    openModal(
      `Catat Servis: ${item.name}`,
      `<form id="logSvcForm">
        ${isVeh ? `
          <div class="form-row">
            <div class="form-group"><label>KM Saat Ini</label><input name="current_km" type="number" min="0" class="form-input" value="${item.current_km || 0}" /></div>
            <div class="form-group"><label>Target Servis Berikutnya (KM)</label><input name="next_service_km" type="number" min="0" class="form-input" value="${item.next_service_km || 0}" /></div>
          </div>
        ` : `
          <div class="form-group"><label>Jadwal Perawatan Berikutnya</label><input name="next_service_date" type="date" class="form-input" value="${esc(item.next_service_date || '')}" /></div>
        `}
        <div class="form-row">
          <div class="form-group"><label>Tanggal Servis</label><input name="last_service_date" type="date" class="form-input" value="${today}" /></div>
          <div class="form-group"><label>Biaya Servis (Rp)</label><input name="last_cost" type="number" min="0" class="form-input" value="${Math.round(item.last_cost || 0)}" /></div>
        </div>
        <div class="form-group"><label>Catatan Servis</label><input name="notes" class="form-input" value="${esc(item.notes || '')}" placeholder="Misal: Ganti oli + filter udara" /></div>
        <button type="submit" class="btn btn-primary" style="width:100%;margin-top:10px">Simpan Riwayat Servis</button>
      </form>`
    );
    $('#logSvcForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      const fd = new FormData(e.target);
      const res = await api(`/couple/maintenance/${mid}/service`, {
        method: 'POST',
        body: JSON.stringify({
          current_km: fd.get('current_km') !== null ? Number(fd.get('current_km')) : item.current_km,
          next_service_km: fd.get('next_service_km') !== null ? Number(fd.get('next_service_km')) : item.next_service_km,
          last_service_date: fd.get('last_service_date') || today,
          next_service_date: fd.get('next_service_date') !== null ? fd.get('next_service_date') : item.next_service_date,
          last_cost: Number(fd.get('last_cost') || 0),
          notes: fd.get('notes') || '',
        }),
      });
      state = res.state;
      renderAll();
      closeModal();
      showToast('Riwayat servis diperbarui.');
    });
  }

  function openAddMilestoneModal() {
    const today = new Date().toISOString().slice(0, 10);
    openModal(
      'Tambah Momen ke Love Timeline',
      `<form id="msForm">
        <div class="form-group"><label>Judul Momen</label><input name="title" required class="form-input" placeholder="Misal: Hari Pernikahan, Pertama Ketemu, Rumah Pertama" /></div>
        <div class="form-row">
          <div class="form-group"><label>Tanggal</label><input name="milestone_date" type="date" required class="form-input" value="${today}" /></div>
          <div class="form-group"><label>Kategori</label><select name="category" class="form-input"><option>Anniversary</option><option>Pernikahan</option><option>Liburan</option><option>Momen</option></select></div>
        </div>
        <div class="form-group"><label>Cerita Singkat</label><textarea name="story" rows="2" class="form-input" placeholder="Kenangan manis di hari itu..."></textarea></div>
        <button type="submit" class="btn btn-primary" style="width:100%;margin-top:10px">Simpan Momen</button>
      </form>`
    );
    $('#msForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      const fd = new FormData(e.target);
      const res = await api('/couple/milestones', {
        method: 'POST',
        body: JSON.stringify({
          space_id: activeSpaceId,
          title: fd.get('title'),
          milestone_date: fd.get('milestone_date'),
          category: fd.get('category') || 'Momen',
          story: fd.get('story') || '',
        }),
      });
      state = res.state;
      renderAll();
      closeModal();
      showToast('Momen ditambahkan ke Love Timeline.');
    });
  }

  function openAddJournalModal(promptText = '') {
    openModal(
      'Tulis Jurnal Berdua',
      `<form id="journalForm">
        ${promptText ? `<p class="muted" style="margin:0 0 10px;font-style:italic">Kartu Obrolan: “${esc(promptText)}”</p>` : ''}
        <div class="form-group">
          <label>Suasana Hati</label>
          <select name="mood" class="form-input">
            <option value="😊">😊 Senang &amp; Tenang</option>
            <option value="❤️">❤️ Penuh Syukur</option>
            <option value="🎉">🎉 Semangat / Merayakan</option>
            <option value="💭">💭 Reflektif / Deep Talk</option>
            <option value="🙏">🙏 Doa &amp; Harapan</option>
          </select>
        </div>
        <div class="form-group"><label>Catatan</label><textarea name="content" rows="4" required class="form-input" placeholder="Tulis cerita, rasa syukur, atau jawabanmu di sini..."></textarea></div>
        <button type="submit" class="btn btn-primary" style="width:100%;margin-top:10px">Simpan Jurnal</button>
      </form>`
    );
    $('#journalForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      const fd = new FormData(e.target);
      const res = await api('/couple/journals', {
        method: 'POST',
        body: JSON.stringify({
          space_id: activeSpaceId,
          mood: fd.get('mood') || '😊',
          prompt: promptText,
          content: fd.get('content'),
        }),
      });
      state = res.state;
      renderAll();
      closeModal();
      showToast('Jurnal berdua tersimpan.');
    });
  }

  function openAddInvestModal() {
    openModal(
      'Tambah Aset Investasi',
      `<form id="investForm" class="form-stack">
        <div class="form-group"><label>Nama Aset</label><input name="name" required class="form-input" placeholder="Contoh: Saham BBCA / Emas LM / Bitcoin" /></div>
        <div class="form-row-2">
          <div class="form-group"><label>Jenis Aset</label>
            <select id="invAssetType" name="asset_type" class="form-input">
              <option>Saham</option><option>Emas</option><option>Kripto</option><option>Reksa Dana</option><option>SBN / Deposito</option><option>Lainnya</option>
            </select>
          </div>
          <div class="form-group"><label>Platform</label><input name="platform" class="form-input" placeholder="Stockbit / Bibit / Pluang" /></div>
        </div>
        <div id="invLiveFields">
          <div class="form-row-2">
            <div class="form-group"><label id="invTickerLabel">Kode Ticker (Saham/Koin)</label><input id="invTickerInput" name="ticker" class="form-input" placeholder="Contoh: BBCA / BTC / GOLD" /></div>
            <div class="form-group"><label id="invQtyLabel">Jumlah (Lot / Gram / Koin)</label><input id="invQtyInput" name="qty" type="number" step="any" min="0" class="form-input" placeholder="Misal: 15" /></div>
          </div>
          <div class="form-group">
            <label class="wa-split-toggle"><input id="invAutoSync" type="checkbox" name="auto_sync" checked /> Auto-update harga pasar (06.00 &amp; 16.30 WIB)</label>
          </div>
        </div>
        <div class="form-row-2">
          <div class="form-group"><label>Modal Disetor (Rp)</label><input name="principal" type="number" min="0" required class="form-input" placeholder="10000000" /></div>
          <div class="form-group"><label>Nilai Saat Ini (Rp, opsional jika Auto)</label><input name="current_value" type="number" min="0" class="form-input" placeholder="Otomatis dari harga pasar" /></div>
        </div>
        <div class="form-group"><label>Catatan</label><input name="notes" class="form-input" placeholder="Tujuan investasi..." /></div>
        <button type="submit" class="btn btn-primary" style="width:100%">Simpan Aset</button>
      </form>`
    );
    const syncTypeUI = () => {
      const t = $('#invAssetType')?.value || '';
      const box = $('#invLiveFields');
      const tLbl = $('#invTickerLabel');
      const tInp = $('#invTickerInput');
      const qLbl = $('#invQtyLabel');
      const chk = $('#invAutoSync');
      const supportsLive = ['Saham', 'Emas', 'Kripto'].includes(t);
      if (box) box.style.display = supportsLive ? '' : 'none';
      if (chk) chk.checked = supportsLive;
      if (t === 'Emas') {
        if (tLbl) tLbl.textContent = 'Kode Emas';
        if (tInp) { tInp.value = 'GOLD'; tInp.placeholder = 'GOLD'; }
        if (qLbl) qLbl.textContent = 'Jumlah (Gram)';
      } else if (t === 'Saham') {
        if (tLbl) tLbl.textContent = 'Kode Saham (IDX / AS)';
        if (tInp) { if (tInp.value === 'GOLD') tInp.value = ''; tInp.placeholder = 'Contoh: BBCA, BMRI, AAPL'; }
        if (qLbl) qLbl.textContent = 'Jumlah (Lot · 1 lot = 100 lbr)';
      } else if (t === 'Kripto') {
        if (tLbl) tLbl.textContent = 'Kode Koin';
        if (tInp) { if (tInp.value === 'GOLD') tInp.value = ''; tInp.placeholder = 'Contoh: BTC, ETH, SOL'; }
        if (qLbl) qLbl.textContent = 'Jumlah Koin';
      }
    };
    $('#invAssetType')?.addEventListener('change', syncTypeUI);
    syncTypeUI();

    $('#investForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      const fd = new FormData(e.target);
      const res = await api('/couple/investments', {
        method: 'POST',
        body: JSON.stringify({
          space_id: activeSpaceId,
          name: fd.get('name'),
          asset_type: fd.get('asset_type'),
          platform: fd.get('platform'),
          ticker: fd.get('ticker') || '',
          qty: Number(fd.get('qty') || 0),
          auto_sync: Boolean(fd.get('auto_sync')),
          principal: Number(fd.get('principal') || 0),
          current_value: fd.get('current_value') !== '' ? Number(fd.get('current_value')) : '',
          notes: fd.get('notes'),
        }),
      });
      state = res.state;
      renderAll();
      closeModal();
      showToast('Aset investasi ditambahkan.');
    });
  }

  function openUpdateInvestModal(invId) {
    const inv = (state?.couple?.investments || []).find((x) => String(x.id) === String(invId));
    if (!inv) return;
    const supportsLive = ['Saham', 'Emas', 'Kripto'].includes(inv.asset_type);
    openModal(
      `Update · ${inv.name}`,
      `<form id="investUpdForm" class="form-stack">
        <div class="form-group"><label>Tambah Setoran / Top-up (Rp, boleh 0)</label><input name="add_principal" type="number" value="0" class="form-input" /></div>
        ${supportsLive ? `
          <div class="form-row-2">
            <div class="form-group"><label>Kode Ticker</label><input name="ticker" class="form-input" value="${esc(inv.ticker || (inv.asset_type === 'Emas' ? 'GOLD' : ''))}" placeholder="BBCA / GOLD / BTC" /></div>
            <div class="form-group"><label>Jumlah (${inv.asset_type === 'Saham' ? 'Lot' : (inv.asset_type === 'Emas' ? 'Gram' : 'Koin')})</label><input name="qty" type="number" step="any" min="0" class="form-input" value="${Number(inv.qty || 0)}" /></div>
          </div>
          <div class="form-group"><label class="wa-split-toggle"><input type="checkbox" name="auto_sync" ${inv.auto_sync ? 'checked' : ''} /> Auto-update harga pasar (06.00 &amp; 16.30 WIB)</label></div>
        ` : ''}
        <div class="form-group"><label>Nilai Pasar Terbaru (Rp)</label><input name="current_value" type="number" min="0" required class="form-input" value="${Math.round(Number(inv.current_value || 0))}" /></div>
        <button type="submit" class="btn btn-primary" style="width:100%">Simpan Perubahan</button>
      </form>`
    );
    $('#investUpdForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      const fd = new FormData(e.target);
      const payload = {
        add_principal: Number(fd.get('add_principal') || 0),
        current_value: Number(fd.get('current_value') || 0),
      };
      if (supportsLive) {
        payload.ticker = fd.get('ticker') || '';
        payload.qty = Number(fd.get('qty') || 0);
        payload.auto_sync = Boolean(fd.get('auto_sync'));
      }
      const res = await api(`/couple/investments/${invId}/update`, {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      state = res.state;
      renderAll();
      closeModal();
      showToast('Nilai investasi diperbarui.');
    });
  }

  function openWidgetGuideModal() {
    const tok = state?.account?.access_token || 'TOKEN_KAMU';
    const widgetUrl = `${API_BASE}/couple/widget?token=${encodeURIComponent(tok)}&space_id=${activeSpaceId}`;
    const scriptCode = `// Notta Kita — iOS Home Screen Widget (Scriptable)\nconst URL = "${widgetUrl}";\nconst d = await new Request(URL).loadJSON();\nconst n = d.latest_note || { sender_name: "Notta Kita", mood: "❤️", message: "Belum ada sapaan hari ini." };\nconst w = new ListWidget();\nconst g = new LinearGradient();\ng.locations = [0, 1];\ng.colors = [new Color("#E11D48"), new Color("#EC4899")];\nw.backgroundGradient = g;\nw.setPadding(14, 16, 14, 16);\nconst h = w.addText((n.mood || "❤️") + " " + n.sender_name);\nh.font = Font.boldSystemFont(13); h.textColor = Color.white();\nw.addSpacer(6);\nconst m = w.addText(n.message);\nm.font = Font.semiboldSystemFont(15); m.textColor = Color.white(); m.minimumScaleFactor = 0.75;\nw.addSpacer(8);\nconst f = w.addText(d.space_name + " · " + (d.updated_at || ""));\nf.font = Font.systemFont(10); f.textColor = new Color("#FFFFFF", 0.8);\nScript.setWidget(w); Script.complete();`;
    openModal(
      'Pasang Widget di Layar HP Pasangan',
      `<div class="form-stack">
        <p class="muted" style="margin:0;font-size:0.84rem">Tiap kamu kirim sapaan di tab <b>Kita</b>, pasangan otomatis dapat <b>Push Notif Lock Screen</b>. Untuk memunculkan kotak <b>Widget Home Screen iPhone</b> ala Locket:</p>
        <ol class="wa-qr-steps" style="margin:4px 0 8px">
          <li>Install aplikasi gratis <b>Scriptable</b> di App Store (di iPhone pasangan).</li>
          <li>Buka Scriptable → ketuk <b>+</b> → tempel kode skrip di bawah → simpan bernama <b>Notta Kita</b>.</li>
          <li>Di Home Screen iPhone, tahan layar → <b>+ Widget → Scriptable → Medium/Small</b> → pilih skrip <b>Notta Kita</b>.</li>
        </ol>
        <button id="btnCopyWidgetScript" class="btn btn-rose" type="button" style="width:100%">Salin Kode Widget Scriptable</button>
        <button id="btnCopyWidgetUrl" class="btn btn-soft btn-sm" type="button" style="width:100%">Salin URL Data Widget (JSON)</button>
      </div>`
    );
    $('#btnCopyWidgetScript')?.addEventListener('click', () => {
      navigator.clipboard?.writeText(scriptCode).then(() => showToast('Kode Scriptable disalin!'));
    });
    $('#btnCopyWidgetUrl')?.addEventListener('click', () => {
      navigator.clipboard?.writeText(widgetUrl).then(() => showToast('URL Widget JSON disalin!'));
    });
  }

  $('#kitaNoteForm')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const input = $('#kitaNoteInput');
    const msg = (input?.value || '').trim();
    if (!msg) return;
    const res = await api('/couple/notes', {
      method: 'POST',
      body: JSON.stringify({
        space_id: activeSpaceId,
        message: msg,
        mood: selectedKitaMood,
        theme: selectedKitaTheme,
      }),
    });
    state = res.state;
    if (input) input.value = '';
    renderAll();
    showToast('Sapaan terkirim & push notif dikirim ke HP pasangan!');
  });

  // Delegated Couple Super-App interactions
  document.addEventListener('click', async (e) => {
    const subBtn = e.target.closest('.subnav-pill[data-subpanel]');
    if (subBtn) {
      const grp = subBtn.closest('.subnav-pills')?.dataset.subnav;
      if (grp) switchSubpanel(grp, subBtn.dataset.subpanel);
      return;
    }
    const moodBtn = e.target.closest('#kitaMoodPicker .mood-chip');
    if (moodBtn) {
      selectedKitaMood = moodBtn.dataset.mood || '❤️';
      $$('#kitaMoodPicker .mood-chip').forEach((b) => b.classList.toggle('active', b === moodBtn));
      return;
    }
    const themeBtn = e.target.closest('#kitaThemePicker .theme-dot');
    if (themeBtn) {
      selectedKitaTheme = themeBtn.dataset.theme || 'rose';
      $$('#kitaThemePicker .theme-dot').forEach((b) => b.classList.toggle('active', b === themeBtn));
      return;
    }
    if (e.target.closest('#btnCalPrev')) {
      calViewMonth -= 1;
      if (calViewMonth < 0) { calViewMonth = 11; calViewYear -= 1; }
      renderCoupleModules();
      return;
    }
    if (e.target.closest('#btnCalNext')) {
      calViewMonth += 1;
      if (calViewMonth > 11) { calViewMonth = 0; calViewYear += 1; }
      renderCoupleModules();
      return;
    }
    const calDayBtn = e.target.closest('[data-cal-date]');
    if (calDayBtn) {
      const ds = calDayBtn.dataset.calDate;
      calSelectedDate = calSelectedDate === ds ? '' : ds;
      renderCoupleModules();
      return;
    }
    if (e.target.closest('#btnClearCalFilter')) {
      calSelectedDate = '';
      renderCoupleModules();
      return;
    }
    const addEvDateBtn = e.target.closest('[data-add-event-date]');
    if (addEvDateBtn) {
      openAddEventModal();
      setTimeout(() => {
        const inp = document.querySelector('#eventForm input[name="event_date"]');
        if (inp) inp.value = addEvDateBtn.dataset.addEventDate;
      }, 30);
      return;
    }
    if (e.target.closest('#btnAddInvest')) return openAddInvestModal();
    if (e.target.closest('#btnSyncInvest')) {
      const btn = $('#btnSyncInvest');
      const sp = btn?.querySelector('span');
      if (btn) btn.disabled = true;
      if (sp) sp.textContent = 'Menyegarkan...';
      try {
        const res = await api('/couple/investments/sync', {
          method: 'POST',
          body: JSON.stringify({ space_id: activeSpaceId }),
        });
        if (res.state) state = res.state;
        renderAll();
        const cnt = res?.sync?.updated || 0;
        showToast(cnt > 0 ? `${cnt} aset live berhasil diperbarui dari pasar!` : 'Belum ada aset dengan auto-update aktif.');
      } catch (err) {
        showToast(err.message || 'Gagal menyegarkan harga investasi');
      } finally {
        if (btn) btn.disabled = false;
        if (sp) sp.textContent = 'Refresh Harga';
      }
      return;
    }
    const invUpdBtn = e.target.closest('[data-invest-update]');
    if (invUpdBtn) return openUpdateInvestModal(invUpdBtn.dataset.investUpdate);
    if (e.target.closest('#btnOpenWidgetGuide') || e.target.closest('#btnOpenWidgetGuideInline')) return openWidgetGuideModal();

    if (e.target.closest('#btnAddGoal')) return openAddGoalModal();
    if (e.target.closest('#btnAddEvent')) return openAddEventModal();
    if (e.target.closest('#btnAddTodo')) return openAddTodoModal();
    if (e.target.closest('#btnAddShopping')) return openAddShoppingModal();
    if (e.target.closest('#btnAddVehicle')) return openAddMaintenanceModal('vehicle');
    if (e.target.closest('#btnAddHomeCare')) return openAddMaintenanceModal('home');
    if (e.target.closest('#btnAddMilestone')) return openAddMilestoneModal();
    if (e.target.closest('#btnAddJournal')) return openAddJournalModal('');

    if (e.target.closest('#btnShuffleCard') || e.target.closest('#btnNextCardInline')) {
      convCardIdx += 1;
      renderConversationCard();
      return;
    }

    const catBtn = e.target.closest('[data-conv-cat]');
    if (catBtn) {
      convSelectedCat = catBtn.dataset.convCat || 'Semua';
      convCardIdx = 0;
      renderConversationCard();
      return;
    }

    const ansBtn = e.target.closest('[data-answer-card]');
    if (ansBtn) return openAddJournalModal(ansBtn.dataset.answerCard || '');

    const topupBtn = e.target.closest('[data-goal-topup]');
    if (topupBtn) return openTopupGoalModal(topupBtn.dataset.goalTopup);

    const svcBtn = e.target.closest('[data-maint-service]');
    if (svcBtn) return openLogServiceModal(svcBtn.dataset.maintService);

    const todoBtn = e.target.closest('[data-todo-toggle]');
    if (todoBtn) {
      const res = await api(`/couple/todos/${todoBtn.dataset.todoToggle}/toggle`, { method: 'POST', body: '{}' });
      state = res.state;
      renderAll();
      return;
    }

    const shopBtn = e.target.closest('[data-shop-toggle]');
    if (shopBtn) {
      const res = await api(`/couple/shopping/${shopBtn.dataset.shopToggle}/toggle`, { method: 'POST', body: '{}' });
      state = res.state;
      renderAll();
      return;
    }

    const delCouple = e.target.closest('[data-couple-del]');
    if (delCouple) {
      const [kind, id] = String(delCouple.dataset.coupleDel || '').split(':');
      if (!kind || !id) return;
      const res = await api(`/couple/${kind}/${id}`, { method: 'DELETE' });
      state = res.state;
      renderAll();
      showToast('Data dihapus.');
      return;
    }

    if (e.target.closest('[data-goto-market]')) {
      switchView('schedule');
      switchSubpanel('schedule', 'market');
      return;
    }

    const mCatBtn = e.target.closest('[data-market-cat]');
    if (mCatBtn) {
      marketSelectedCat = mCatBtn.dataset.marketCat || 'Semua';
      $$('#marketCatPills .market-cat-chip').forEach((b) => b.classList.toggle('active', b === mCatBtn));
      renderMarketPrices();
      return;
    }

    if (e.target.closest('#btnRefreshMarket')) {
      loadMarketPrices(true);
      return;
    }

    const mAddBtn = e.target.closest('[data-market-add-shop]');
    if (mAddBtn) {
      const name = mAddBtn.dataset.marketName || 'Belanja';
      const price = Number(mAddBtn.dataset.marketPrice || 0);
      const unit = mAddBtn.dataset.marketUnit || 'kg';
      try {
        const res = await api('/couple/shopping', {
          method: 'POST',
          body: JSON.stringify({
            space_id: activeSpaceId,
            item: `${name} (1 ${unit})`,
            est_price: price,
            category: 'Dapur & Pasar',
            link: 'https://sp2kp.kemendag.go.id/',
          }),
        });
        state = res.state;
        renderAll();
        showToast(`${name} masuk ke Daftar Belanja.`);
      } catch (err) {
        showToast(err.message || 'Gagal menambah ke daftar belanja');
      }
      return;
    }
  });

  // ===== Harga Pasar & Sembako (SP2KP Kemendag) =====
  let marketData = null;
  let marketSelectedProv = localStorage.getItem('nottaid_market_prov') || '00';
  let marketSelectedCat = 'Semua';
  let marketSearchQuery = '';

  $('#marketProvSelect')?.addEventListener('change', (e) => {
    marketSelectedProv = e.target.value || '00';
    localStorage.setItem('nottaid_market_prov', marketSelectedProv);
    loadMarketPrices(false);
  });

  $('#marketSearchInput')?.addEventListener('input', (e) => {
    marketSearchQuery = (e.target.value || '').trim().toLowerCase();
    renderMarketPrices();
  });

  async function loadMarketPrices(forceRefresh = false) {
    const grid = $('#marketPricesGrid');
    const btn = $('#btnRefreshMarket');
    const btnSpan = btn?.querySelector('span');
    if (btn) {
      btn.disabled = true;
      if (btnSpan) btnSpan.textContent = forceRefresh ? 'Menyegarkan...' : 'Memuat...';
    }
    if (!marketData && grid) {
      grid.innerHTML = '<div class="empty-state">Mengambil harga terbaru dari SP2KP Kemendag...</div>';
    }
    try {
      const res = forceRefresh
        ? await api('/market-prices/refresh', { method: 'POST', body: JSON.stringify({ provinsi: marketSelectedProv }) })
        : await api(`/market-prices?provinsi=${encodeURIComponent(marketSelectedProv)}`);
      marketData = res;
      if (res.provinsi) {
        marketSelectedProv = res.provinsi;
      }
      renderMarketPrices();
      if (forceRefresh) showToast('Data harga pasar SP2KP berhasil diperbarui.');
    } catch (err) {
      if (grid) grid.innerHTML = `<div class="empty-state">Gagal memuat harga pasar: ${esc(err.message)}</div>`;
    } finally {
      if (btn) {
        btn.disabled = false;
        if (btnSpan) btnSpan.textContent = 'Refresh Data';
      }
    }
  }

  function renderMarketPrices() {
    const grid = $('#marketPricesGrid');
    const sel = $('#marketProvSelect');
    const sub = $('#marketMetaSub');
    if (!grid || !marketData) return;

    if (sel && Array.isArray(marketData.provinces) && marketData.provinces.length) {
      const curHtml = marketData.provinces
        .map((p) => `<option value="${esc(p.kode)}"${p.kode === marketSelectedProv ? ' selected' : ''}>${esc(p.nama)}</option>`)
        .join('');
      if (sel.dataset.renderedCount !== String(marketData.provinces.length)) {
        sel.innerHTML = curHtml;
        sel.dataset.renderedCount = String(marketData.provinces.length);
      }
      sel.value = marketSelectedProv;
    }

    if (sub) {
      const dt = marketData.price_date ? ` · Data ${marketData.price_date}` : '';
      sub.textContent = `Diperbaharui setiap 05.00 WIB · SP2KP Kemendag${dt}`;
    }

    const allItems = marketData.items || [];
    const allChip = document.querySelector('#marketCatPills .market-cat-chip[data-market-cat="Semua"]');
    if (allChip && allItems.length) {
      allChip.textContent = `Semua (${allItems.length})`;
    }

    let items = marketSelectedCat === 'Semua'
      ? allItems
      : allItems.filter((x) => x.category === marketSelectedCat);

    if (marketSearchQuery) {
      items = items.filter((x) =>
        String(x.name || '').toLowerCase().includes(marketSearchQuery) ||
        String(x.category || '').toLowerCase().includes(marketSearchQuery)
      );
    }

    if (!items.length) {
      grid.innerHTML = marketSearchQuery
        ? `<div class="empty-state">Tidak ada bahan yang cocok dengan "${esc(marketSearchQuery)}".</div>`
        : '<div class="empty-state">Belum ada data harga pasar. Klik <b>Refresh Data</b> untuk menarik dari SP2KP.</div>';
      return;
    }

    grid.innerHTML = items.map((it) => {
      const pct = Number(it.change_pct || 0);
      let trendCls = 'flat';
      let trendTxt = 'Stabil';
      if (pct > 0.25) {
        trendCls = 'up';
        trendTxt = `▲ +${pct.toFixed(1)}%`;
      } else if (pct < -0.25) {
        trendCls = 'down';
        trendTxt = `▼ ${pct.toFixed(1)}%`;
      }
      const rawCat = String(it.category || 'sembako').toLowerCase();
      const catKey = rawCat.startsWith('buah') ? 'buah' : rawCat;
      return `<div class="market-card">
        <div class="market-card-top">
          <span class="market-cat-tag cat-${esc(catKey)}">${esc(it.category)}</span>
          <span class="market-trend ${trendCls}">${trendTxt}</span>
        </div>
        <div class="market-name">${esc(it.name)}</div>
        <div class="market-price-row">
          <strong class="market-price num">${fmtRp(it.price)}</strong>
          <span class="market-unit">/${esc(it.unit || 'kg')}</span>
        </div>
        <div class="market-card-foot">
          <span class="market-prev">Lalu: ${fmtRp(it.prev_price)}</span>
          <button type="button" class="btn-market-add" data-market-add-shop="1" data-market-name="${esc(it.name)}" data-market-price="${Math.round(it.price)}" data-market-unit="${esc(it.unit || 'kg')}">+ Belanja</button>
        </div>
      </div>`;
    }).join('');
  }

  async function initApp() {
    const magicWa = urlParams.get('wa');
    const magicToken = urlParams.get('token');
    if (magicWa && magicToken) {
      try {
        const res = await api('/auth/magic', {
          method: 'POST',
          body: JSON.stringify({ phone: magicWa, token: magicToken }),
        });
        sessionToken = res.session_token;
        localStorage.setItem('nottaid_session_token', sessionToken);
        state = res.state;
        activePhone = state.account.phone;
        activeSpaceId = state.active_space.id;
        localStorage.setItem('nottaid_phone', activePhone);
        localStorage.setItem('nottaid_space_id', String(activeSpaceId));
        hideAuthGate();
        renderAll();
        try {
          const cleanUrl = new URL(window.location.href);
          cleanUrl.searchParams.delete('token');
          window.history.replaceState({}, '', cleanUrl.toString());
        } catch {}
        return;
      } catch {}
    }

    if (!sessionToken) {
      showAuthGate(false);
      return;
    }

    try {
      await loadState();
      hideAuthGate();
      if (urlParams.get('quick') === '1') {
        openQuickAddModal();
      }
    } catch (err) {
      if (err.status !== 401) {
        showToast(`Gagal memuat: ${err.message}`);
      }
    }
  }

  initApp();
})();
