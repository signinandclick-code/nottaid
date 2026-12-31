(() => {
  const urlParams = new URLSearchParams(window.location.search);
  let activePhone = urlParams.get('wa') || localStorage.getItem('nottaid_phone') || '';
  if (activePhone) localStorage.setItem('nottaid_phone', activePhone);
  let state = null;
  let activeSpaceId = null;
  let activeView = 'dashboard';

  const VIEW_META = {
    dashboard: ['Beranda & Arus Kas', 'Ringkasan arus kas, rem belanja harian, dan sorotan AI.'],
    household: ['Kantong & Rumah Tangga', 'Anggaran amplop digital, patungan pasangan/keluarga, dan tagihan rutin.'],
    whatsapp: ['Bot WhatsApp NottaID', 'Catat pengeluaran lewat teks, struk, voice note, atau notifikasi bank.'],
    ai: ['Asisten Keuangan AI', 'Tanyakan perubahan belanja, tren kategori, dan skenario tabungan.'],
    compare: ['Kenapa NottaID', 'Perbandingan singkat NottaID vs aplikasi budgeting biasa.'],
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
    const res = await fetch(`${API_BASE}${path}`, {
      headers: { 'Content-Type': 'application/json' },
      ...opts,
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Terjadi kesalahan');
    return data;
  }

  function switchView(view) {
    activeView = view;
    $$('.view').forEach((v) => v.classList.toggle('active', v.id === `view-${view}`));
    $$('.nav-btn, .mnav-btn').forEach((b) => b.classList.toggle('active', b.dataset.view === view));
    const [title, sub] = VIEW_META[view] || VIEW_META.dashboard;
    $('#pageTitle').textContent = title;
    $('#pageSub').textContent = sub;
    if (view === 'whatsapp') {
      setTimeout(() => {
        const body = $('#waChatBody');
        if (body) body.scrollTop = body.scrollHeight;
      }, 40);
    }
  }

  async function loadState(spaceId = activeSpaceId, silent = false) {
    const qs = new URLSearchParams();
    if (activePhone) qs.set('phone', activePhone);
    if (spaceId) qs.set('space_id', String(spaceId));
    const nextState = await api(`/bootstrap?${qs.toString()}`);
    state = nextState;
    activeSpaceId = state.active_space.id;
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
    renderWhatsApp(silent);
    renderAI();
  }

  function renderSpaces() {
    if (state.account) {
      const badge = $('#accountBadge');
      if (badge) badge.textContent = `📱 ${state.account.name} (+${state.account.phone})`;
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
          ? (state.webhook.gateway_phone ? `✅ WA Asli (+${state.webhook.gateway_phone})` : '✅ WA Asli Aktif')
          : (state.webhook.gateway_state === 'qr' ? '📲 Menunggu Scan QR' : '⚠️ Mode Simulator');
        badgeEl.className = `badge ${connected ? 'badge-mint' : 'badge-rose'}`;
      }
    }
    const opts = state.spaces
      .map((s) => `<option value="${s.id}" ${s.id === state.active_space.id ? 'selected' : ''}>${esc(s.name)}</option>`)
      .join('');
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

    $('#sidebarBrakePct').textContent = `${s.daily_brake_pct}%`;
    $('#sidebarBrakeText').textContent = `${fmtRp(s.today_expense)} / ${fmtRp(s.daily_limit)}`;
    setProgress($('#sidebarBrakeBar'), s.daily_brake_pct);

    $('#kpiHealth').textContent = `${s.health_score}/100`;
    const badge = $('#kpiHealthBadge');
    badge.textContent = s.health_label;
    badge.className = 'hero-health-pill';
    $('#kpiSavingsSub').textContent = `Rasio tabungan ${s.savings_rate}%`;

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

    const srcLabels = {
      whatsapp_text: 'WA Teks',
      whatsapp_receipt: 'WA Struk',
      whatsapp_voice: 'WA Voice',
      whatsapp_notif: 'WA Notif',
      ios_shortcut: 'Back Tap',
      web: 'Web',
    };
    $('#recentTxList').innerHTML = state.transactions.slice(0, 12).map((tx) => {
      const sign = tx.type === 'income' ? '+' : '-';
      const splitBadge = tx.split_type === 'equal' ? '<span class="badge badge-cyan">Patungan</span>' : '';
      return `
        <div class="tx-row">
          <div class="tx-ico">${pocketSvg(tx.pocket_name)}</div>
          <div>
            <div class="tx-title">${esc(tx.description)}</div>
            <div class="tx-meta">
              <span>${esc(tx.pocket_name)}</span>·
              <span>${esc(tx.member_name)}</span>·
              <span>${esc(tx.date)} ${esc(tx.time)}</span>
              <span class="src-tag">${srcLabels[tx.source] || 'Web'}</span>
              ${splitBadge}
            </div>
          </div>
          <div class="tx-amt num ${tx.type}">${sign}${fmtRp(tx.amount)}</div>
          <button class="btn-icon" title="Hapus transaksi" data-del-tx="${tx.id}"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 7h16M9 7V5a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2M7 7l1 12a1.5 1.5 0 0 0 1.5 1.4h5a1.5 1.5 0 0 0 1.5-1.4L17 7"/></svg></button>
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
          <span class="muted">kirim <code>gabung ${esc(code)}</code> ke Bot WA NottaID atau pakai kode </span>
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
              <button class="wa-act-btn" data-goto="dashboard">📊 Lihat Grafik</button>
              <button class="wa-act-btn" data-wa-cmd="sisa kantong">💼 Cek Kantong</button>
              <button class="wa-act-btn" data-wa-cmd="batal">↩️ Batalkan Terakhir</button>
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
          <button type="button" class="wa-chip" data-quick-fill="kopi 20k sama parkir 5k">kopi 20k + parkir 5k</button>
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

  // Global event wiring
  document.addEventListener('click', async (e) => {
    const navBtn = e.target.closest('[data-view]');
    if (navBtn) return switchView(navBtn.dataset.view);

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

  $('#spaceSelect').addEventListener('change', (e) => loadState(Number(e.target.value)));
  $('#mobileSpaceSelect').addEventListener('change', (e) => loadState(Number(e.target.value)));
  $('#btnOpenQuickAdd').addEventListener('click', openQuickAddModal);
  $('#fabQuickAdd')?.addEventListener('click', openQuickAddModal);
  $('#btnAddPocket').addEventListener('click', () => openPocketModal(null));
  $('#btnAddRecurring').addEventListener('click', openRecurringModal);
  $('#btnCloseModal').addEventListener('click', closeModal);
  $('#modalOverlay').addEventListener('click', (e) => {
    if (e.target === $('#modalOverlay')) closeModal();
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
    navigator.serviceWorker.register('./sw.js').catch(() => {});
  }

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
        throw new Error('Di iPhone, buka NottaID lewat ikon Home Screen dulu (Share → Add to Home Screen), baru aktifkan notifikasi.');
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
      ? '<div class="insight-item warn" style="margin-bottom:12px"><h4>Khusus iPhone</h4><p>Buka NottaID dari ikon <strong>Home Screen</strong> dulu (Safari → Share → Add to Home Screen), lalu klik Aktifkan Notifikasi di dalam aplikasi tersebut.</p></div>'
      : '';
    const np = state?.notify_prefs || {
      on_tx_all: false,
      on_tx_auto: true,
      on_brake: true,
      on_bill_due: true,
      on_daily_recap: true,
      daily_recap_time: '20:00',
    };
    openModal(
      'Notifikasi Aplikasi NottaID',
      `<div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:12px">
        <span class="muted">Status perangkat</span>
        ${activeBadge}
      </div>
      ${iosHint}
      <div style="display:flex;flex-direction:column;gap:8px;margin-bottom:14px">
        <button id="btnEnablePushNow" type="button" class="btn btn-primary" style="width:100%" ${!supported && !isIOS ? 'disabled' : ''}>${sub ? 'Perbarui Langganan Notifikasi' : 'Aktifkan Notifikasi Sekarang'}</button>
        ${sub ? '<button id="btnSendTestPush" type="button" class="btn btn-soft" style="width:100%">Kirim Tes Notifikasi ke HP Ini</button>' : ''}
        ${sub ? '<button id="btnDisablePushNow" type="button" class="btn btn-ghost" style="width:100%">Matikan Notifikasi di Perangkat Ini</button>' : ''}
      </div>
      <div style="border-top:1px solid var(--border);padding-top:12px;margin-bottom:14px">
        <strong style="display:block;font-size:0.9rem;margin-bottom:8px">Kapan Notifikasi Muncul</strong>
        <div style="display:flex;flex-direction:column;gap:8px;font-size:0.84rem">
          <label style="display:flex;align-items:center;justify-content:space-between;gap:8px">
            <span>Rekap & Pengingat Harian</span>
            <span style="display:flex;align-items:center;gap:6px">
              <input id="npDailyTime" type="time" value="${esc(np.daily_recap_time || '20:00')}" style="padding:4px 6px;border-radius:8px;border:1px solid var(--border);background:var(--surface-2);color:var(--text);font-size:0.8rem" />
              <input id="npDailyRecap" type="checkbox" ${np.on_daily_recap ? 'checked' : ''} />
            </span>
          </label>
          <label style="display:flex;align-items:center;justify-content:space-between;gap:8px">
            <span>Tagihan Rutin (H-3 &amp; Hari-H)</span>
            <input id="npBillDue" type="checkbox" ${np.on_bill_due ? 'checked' : ''} />
          </label>
          <label style="display:flex;align-items:center;justify-content:space-between;gap:8px">
            <span>Rem Belanja Harian (75% &amp; 100%)</span>
            <input id="npBrake" type="checkbox" ${np.on_brake ? 'checked' : ''} />
          </label>
          <label style="display:flex;align-items:center;justify-content:space-between;gap:8px">
            <span>Transaksi Masuk (WA &amp; Back Tap)</span>
            <input id="npTxAuto" type="checkbox" ${np.on_tx_auto ? 'checked' : ''} />
          </label>
          <label style="display:flex;align-items:center;justify-content:space-between;gap:8px">
            <span>Semua Catat Cepat / Manual</span>
            <input id="npTxAll" type="checkbox" ${np.on_tx_all ? 'checked' : ''} />
          </label>
          <button id="btnSaveNotifyPrefs" type="button" class="btn btn-soft" style="width:100%;margin-top:4px">Simpan Jadwal &amp; Opsi Notif</button>
        </div>
      </div>
      <div style="border-top:1px solid var(--border);padding-top:14px">
        <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:6px">
          <strong style="font-size:0.9rem">Catat Otomatis Back Tap iPhone (QRIS)</strong>
          <span class="badge badge-cyan">Siap Pakai</span>
        </div>
        <p class="muted" style="margin:0 0 10px;font-size:0.8rem">Ketuk belakang iPhone 2x setelah bayar QRIS untuk kirim teks struk ke NottaID.</p>
        <div style="display:flex;flex-direction:column;gap:8px">
          <div style="display:flex;gap:6px;align-items:center">
            <input id="scWebhookUrl" type="text" readonly value="${esc(state?.shortcut?.webhook_url || '')}" style="flex:1;font-size:0.76rem;padding:8px 10px;border-radius:10px;border:1px solid var(--border);background:var(--surface-2);color:var(--text)" />
            <button id="btnCopyScUrl" type="button" class="btn btn-soft" style="padding:8px 12px;font-size:0.78rem">Salin URL</button>
          </div>
          <div style="display:flex;gap:6px;align-items:center">
            <input id="scTokenVal" type="text" readonly value="${esc(state?.shortcut?.token || '')}" style="flex:1;font-size:0.76rem;padding:8px 10px;border-radius:10px;border:1px solid var(--border);background:var(--surface-2);color:var(--text)" />
            <button id="btnCopyScToken" type="button" class="btn btn-soft" style="padding:8px 12px;font-size:0.78rem">Salin Token</button>
          </div>
        </div>
      </div>`
    );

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
          }),
        });
        if (res.state) state = res.state;
        showToast('Pengaturan notifikasi disimpan!');
      } catch (err) {
        showToast(err.message);
      } finally {
        btn.disabled = false;
        btn.textContent = 'Simpan Jadwal & Opsi Notif';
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
        showToast('Notifikasi NottaID aktif! Mengirim tes notif...');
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
    showToast('NottaID berhasil dipasang di layar utama HP!');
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
        'Pasang NottaID di Layar Utama HP',
        `<div class="clean-list" style="padding-left:16px">
          <li><strong>iPhone (Safari):</strong> Ketuk ikon <strong>Bagikan (Share ⬆️)</strong> di bagian bawah, lalu pilih <strong>Tambah ke Layar Utama (Add to Home Screen)</strong>.</li>
          <li><strong>Android (Chrome):</strong> Ketuk menu <strong>⋮</strong> di kanan atas, lalu pilih <strong>Instal aplikasi / Tambahkan ke layar utama</strong>.</li>
        </div>
        <p class="muted mt-sm">Setelah dipasang, NottaID akan muncul sebagai ikon aplikasi di HP dan terbuka layar penuh tanpa bar browser.</p>`
      );
    });
  }

  function openSwitchAccountModal() {
    const isOwner = activePhone === '6282323647474';
    openModal(
      'Masuk / Ganti Nomor WhatsApp',
      `<form id="waLoginForm">
        <div class="form-group">
          <label>Nomor WhatsApp</label>
          <input name="phone" required class="form-input" placeholder="082323647474" value="${esc(activePhone)}" />
        </div>
        <div class="form-group">
          <label>Nama Panggilan (opsional, untuk pengguna baru)</label>
          <input name="name" class="form-input" placeholder="Contoh: Kevin" />
        </div>
        <p class="muted mb-sm">Jika nomor belum terdaftar, NottaID otomatis membuatkan ruang keuangan & kantong awal.</p>
        <button type="submit" class="btn btn-primary" style="width:100%">Masuk & Sinkronkan</button>
        ${
          !isOwner
            ? `<button type="button" id="btnBackToOwner" class="btn btn-ghost" style="width:100%;margin-top:8px">↩️ Kembali ke Akun Utama (Kevin · 082323647474)</button>`
            : ''
        }
      </form>`
    );
    $('#btnBackToOwner')?.addEventListener('click', async () => {
      try {
        const res = await api('/auth/wa', {
          method: 'POST',
          body: JSON.stringify({ phone: '082323647474' }),
        });
        state = res.state;
        activePhone = state.account.phone;
        activeSpaceId = state.active_space.id;
        localStorage.setItem('nottaid_phone', activePhone);
        renderAll();
        closeModal();
        showToast('Kembali ke akun utama Kevin (+6282323647474).');
      } catch (err) {
        showToast(err.message);
      }
    });
    $('#waLoginForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      const fd = new FormData(e.target);
      try {
        const res = await api('/auth/wa', {
          method: 'POST',
          body: JSON.stringify({ phone: fd.get('phone'), name: fd.get('name') }),
        });
        state = res.state;
        activePhone = state.account.phone;
        activeSpaceId = state.active_space.id;
        localStorage.setItem('nottaid_phone', activePhone);
        renderAll();
        closeModal();
        showToast(res.is_new ? 'Akun WA baru otomatis dibuat & disinkronkan!' : 'Berhasil masuk ke akun WA.');
      } catch (err) {
        showToast(err.message);
      }
    });
  }

  function openJoinSpaceModal() {
    openModal(
      'Gabung Ruang Rumah Tangga',
      `<form id="joinSpaceForm">
        <div class="form-group">
          <label>Kode Undangan 6 Digit</label>
          <input name="invite_code" required class="form-input" placeholder="Contoh: RMH202" style="text-transform:uppercase" />
        </div>
        <p class="muted mb-sm">Nomor WA aktif (+${esc(activePhone)}) akan langsung terhubung ke ruang bersama tersebut.</p>
        <button type="submit" class="btn btn-primary" style="width:100%">Gabung Sekarang</button>
      </form>`
    );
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
        showToast(`Berhasil gabung ke ${state.active_space.name}!`);
      } catch (err) {
        showToast(err.message);
      }
    });
  }

  $('#btnSwitchAccount')?.addEventListener('click', openSwitchAccountModal);
  $('#btnSwitchAccountMobile')?.addEventListener('click', openSwitchAccountModal);
  $('#btnJoinSpace')?.addEventListener('click', openJoinSpaceModal);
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
  $$('[data-quick-action]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const act = btn.dataset.quickAction;
      if (act === 'add') $('#btnOpenQuickAdd')?.click();
      else if (act === 'qr') $('#btnWaConnectGuide')?.click();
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
        <div class="card" style="padding:14px;background:rgba(16,185,129,.12);border-color:rgba(16,185,129,.35);margin-bottom:12px">
          <div style="font-weight:700;color:#10b981;margin-bottom:4px">✅ WhatsApp Gateway Aktif</div>
          <div class="muted">Nomor bot tersambung: <strong>+${esc(gw.phone || '-')}</strong> (${esc(gw.name || 'NottaID Bot')})</div>
        </div>
        <p class="muted mb-sm">Semua pesan masuk ke nomor bot di atas otomatis tercatat ke database NottaID dan langsung dibalas otomatis.</p>
        <button id="btnWaGatewayLogout" class="btn btn-ghost btn-sm" type="button">Putuskan & Ganti Nomor WA</button>
      `;
    } else if (gw.state === 'qr' && gw.qr_data_url) {
      bodyHtml = `
        <p class="muted mb-sm">Scan QR di bawah dari <strong>WhatsApp HP cadangan</strong> (menu <strong>Perangkat Tertaut → Tautkan Perangkat</strong>):</p>
        <div style="text-align:center;margin:12px 0">
          <img src="${gw.qr_data_url}" alt="QR WhatsApp NottaID" style="width:240px;height:240px;border-radius:14px;background:#fff;padding:8px;box-shadow:0 8px 24px rgba(0,0,0,.2)" />
        </div>
        <p class="muted" style="font-size:12px;text-align:center">QR otomatis diperbarui setiap beberapa detik. Begitu terhubung, status berubah menjadi <strong>✅ WA Asli</strong>.</p>
      `;
    } else {
      bodyHtml = `<p class="muted">Gateway sedang menyiapkan kode QR (status: <code>${esc(gw.state || 'connecting')}</code>). Tunggu beberapa detik...</p>`;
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

  // Live auto-sync every 5 seconds so incoming WhatsApp messages align automatically
  setInterval(() => {
    if (!document.hidden && activeSpaceId) {
      loadState(activeSpaceId, true).catch(() => {});
    }
  }, 5000);

  loadState()
    .then(() => {
      if (urlParams.get('quick') === '1') {
        openQuickAddModal();
      }
    })
    .catch((err) => showToast(`Gagal memuat: ${err.message}`));
})();
