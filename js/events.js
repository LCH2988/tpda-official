/**
 * 台灣帕金森病友權益促進會 (TPDA) — 活動報名中心模組
 */
(function () {
  const cfg = window.TPDA_CONFIG;
  const UI = window.TPDA_UI;
  const API = window.TPDA_API;
  const DATA = window.TPDA_DATA;

  const saved = UI.loadJson(cfg.storageKeys.events, {
    events: DATA.events,
    registrations: [
      {
        id: 'REG_INIT_1',
        createdAt: '2026-12-21 09:15',
        eventId: 'EVT_2026_001',
        eventTitle: '2026 北區帕金森病友健走聯誼',
        regName: '陳明德',
        phone: '0912345678',
        role: '帕友本人',
        diet: '葷食',
        accessibility: '攜伴 1 位家屬同行',
      },
      {
        id: 'REG_INIT_2',
        createdAt: '2026-12-22 14:40',
        eventId: 'EVT_2026_002',
        eventTitle: '深腦刺激術 (DBS) 術後照護與調控講座',
        regName: '林淑芬',
        phone: '0933987654',
        role: '家屬代為報名',
        diet: '素食',
        accessibility: '需保留輪椅席位',
      },
    ],
  });

  let activeFilter = '全部';

  function persist() {
    UI.saveJson(cfg.storageKeys.events, saved);
  }

  function renderEvents() {
    const grid = document.getElementById('events-grid');
    if (!grid) return;

    const list = saved.events.filter((ev) => {
      if (activeFilter === '全部') return true;
      if (activeFilter === '開放報名') return ev.status === '開放報名';
      return ev.region === activeFilter;
    });

    if (!list.length) {
      grid.innerHTML = '<div class="card muted">目前篩選條件下尚無活動。</div>';
      return;
    }

    grid.innerHTML = list
      .map((ev) => {
        const isOpen = ev.status === '開放報名';
        const remaining = Math.max(0, (Number(ev.capacity) || 0) - (Number(ev.registered) || 0));
        const tagClass = isOpen ? 'tag-warm' : 'tag-neutral';
        return `
          <article class="card stack-sm" style="display:flex; flex-direction:column;">
            <div class="row-between">
              <div class="row-wrap">
                <span class="tag ${tagClass}">${UI.escapeHtml(ev.status)}</span>
                <span class="tag">${UI.escapeHtml(ev.region || '全台')}</span>
              </div>
              <span class="mono muted" style="font-size:0.84rem;">${UI.escapeHtml(ev.id)}</span>
            </div>
            <h2 style="margin:0; font-family:var(--font-serif); font-size:1.3rem; color:var(--forest-900);">
              ${UI.escapeHtml(ev.title)}
            </h2>
            <p class="muted" style="margin:0; font-size:0.94rem;">${UI.escapeHtml(ev.description)}</p>
            <div style="padding:0.85rem; background:var(--bg-canvas); border-radius:var(--radius-sm); font-size:0.9rem;" class="stack-sm">
              <div><strong>時間：</strong>${UI.escapeHtml(ev.date)} ${UI.escapeHtml(ev.time || '')}</div>
              <div><strong>地點：</strong>${UI.escapeHtml(ev.location)}</div>
              <div><strong>名額：</strong>已報 ${ev.registered} ／ 限額 ${ev.capacity} 人（剩餘 ${remaining} 名）</div>
              ${ev.accessibleNote ? `<div><strong>無障礙環境：</strong>${UI.escapeHtml(ev.accessibleNote)}</div>` : ''}
            </div>
            <div class="row-between" style="margin-top:auto; padding-top:0.5rem;">
              <span class="muted" style="font-size:0.84rem;">報名截止：${UI.escapeHtml(ev.deadline || ev.date)}</span>
              ${
                isOpen && remaining > 0
                  ? `<button type="button" class="btn btn-accent" data-signup-evt="${UI.escapeHtml(ev.id)}">立即線上報名</button>`
                  : `<button type="button" class="btn btn-soft" disabled>${UI.escapeHtml(ev.status)}</button>`
              }
            </div>
          </article>
        `;
      })
      .join('');

    grid.querySelectorAll('[data-signup-evt]').forEach((btn) => {
      btn.addEventListener('click', () => openSignupModal(btn.getAttribute('data-signup-evt')));
    });
  }

  function renderRegistrations() {
    const tbody = document.getElementById('regs-table-body');
    const pill = document.getElementById('reg-count-pill');
    if (!tbody) return;
    if (pill) pill.textContent = `共 ${saved.registrations.length} 筆`;

    if (!saved.registrations.length) {
      tbody.innerHTML = '<tr><td colspan="5" class="muted">尚無報名紀錄。</td></tr>';
      return;
    }

    tbody.innerHTML = saved.registrations
      .map(
        (r) => `
        <tr>
          <td class="mono" style="white-space:nowrap;">${UI.escapeHtml(r.createdAt)}</td>
          <td><strong>${UI.escapeHtml(r.eventTitle)}</strong></td>
          <td>${UI.escapeHtml(UI.maskName(r.regName))}</td>
          <td class="mono">${UI.escapeHtml(UI.maskPhone(r.phone))}</td>
          <td>${UI.escapeHtml(r.role)}｜${UI.escapeHtml(r.diet)}${r.accessibility ? '｜' + UI.escapeHtml(r.accessibility) : ''}</td>
        </tr>
      `
      )
      .join('');
  }

  function openSignupModal(eventId) {
    const ev = saved.events.find((x) => x.id === eventId);
    if (!ev) return;

    UI.openModal({
      title: `線上報名：${ev.title}`,
      bodyHtml: `
        <form id="event-signup-form" class="form-grid">
          <div class="field field-full" style="padding:0.75rem; background:var(--bg-sage); border-radius:var(--radius-sm); font-size:0.9rem;">
            <strong>${UI.escapeHtml(ev.date)} ${UI.escapeHtml(ev.time || '')}</strong>｜${UI.escapeHtml(ev.location)}
          </div>
          <div class="field">
            <label for="reg-name">參加者姓名 *</label>
            <input id="reg-name" type="text" class="input" required placeholder="請輸入真實姓名">
          </div>
          <div class="field">
            <label for="reg-phone">聯絡電話 *</label>
            <input id="reg-phone" type="tel" class="input" required placeholder="09xx-xxx-xxx">
          </div>
          <div class="field">
            <label for="reg-role">報名身分</label>
            <select id="reg-role" class="select">
              <option value="帕友本人">帕友本人</option>
              <option value="家屬代為報名">家屬代為報名（長輩同行）</option>
              <option value="主要照顧者">主要照顧者</option>
              <option value="志工／一般民眾">志工／一般民眾</option>
            </select>
          </div>
          <div class="field">
            <label for="reg-diet">餐點／茶水偏好</label>
            <select id="reg-diet" class="select">
              <option value="葷食">葷食</option>
              <option value="素食">素食</option>
              <option value="軟質飲食需求">軟質／好吞嚥飲食需求</option>
            </select>
          </div>
          <div class="field field-full">
            <label for="reg-access">無障礙需求或陪同人數備註</label>
            <input id="reg-access" type="text" class="input" placeholder="例如：需輪椅席、使用助行器、陪同家屬 1 位">
          </div>
          <div class="field field-full">
            <button type="submit" class="btn btn-accent btn-block">確認送出報名</button>
          </div>
        </form>
      `,
    });

    document.getElementById('event-signup-form')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      const regName = document.getElementById('reg-name').value.trim();
      const phone = document.getElementById('reg-phone').value.trim();
      const role = document.getElementById('reg-role').value;
      const diet = document.getElementById('reg-diet').value;
      const accessibility = document.getElementById('reg-access').value.trim();
      const nowStr = new Date().toISOString().slice(0, 16).replace('T', ' ');

      saved.registrations.unshift({
        id: 'REG_' + Date.now(),
        createdAt: nowStr,
        eventId: ev.id,
        eventTitle: ev.title,
        regName,
        phone,
        role,
        diet,
        accessibility,
      });
      ev.registered = (Number(ev.registered) || 0) + 1;
      persist();
      renderEvents();
      renderRegistrations();
      UI.closeModal();

      await API.gasPost({
        action: 'submitEventReg',
        eventId: ev.id,
        eventTitle: ev.title,
        regName,
        phone,
        role,
        diet,
        accessibility,
      });
      UI.toast(`報名成功！已登記「${ev.title}」，期待與您見面！`);
    });
  }

  function openAddEventModal() {
    UI.openModal({
      title: '幹部快速建立新活動',
      bodyHtml: `
        <form id="new-event-form" class="form-grid">
          <div class="field field-full">
            <label for="ne-title">活動名稱 *</label>
            <input id="ne-title" type="text" class="input" required placeholder="例如：2027 春季南區帕友公園健走">
          </div>
          <div class="field">
            <label for="ne-region">分區</label>
            <select id="ne-region" class="select">
              <option value="北區">北區</option>
              <option value="中區">中區</option>
              <option value="南區">南區</option>
              <option value="東區">東區</option>
            </select>
          </div>
          <div class="field">
            <label for="ne-date">活動日期 *</label>
            <input id="ne-date" type="date" class="input" required>
          </div>
          <div class="field">
            <label for="ne-location">活動地點 *</label>
            <input id="ne-location" type="text" class="input" required placeholder="詳細地址或集合地標">
          </div>
          <div class="field">
            <label for="ne-cap">名額上限 *</label>
            <input id="ne-cap" type="number" class="input" min="5" value="50" required>
          </div>
          <div class="field field-full">
            <label for="ne-desc">活動說明 *</label>
            <textarea id="ne-desc" class="textarea" required placeholder="簡述活動內容與無障礙提醒"></textarea>
          </div>
          <div class="field field-full">
            <button type="submit" class="btn btn-primary btn-block">建立並開放報名</button>
          </div>
        </form>
      `,
    });

    document.getElementById('new-event-form')?.addEventListener('submit', (e) => {
      e.preventDefault();
      const date = document.getElementById('ne-date').value;
      saved.events.unshift({
        id: 'EVT_' + Date.now().toString().slice(-6),
        region: document.getElementById('ne-region').value,
        title: document.getElementById('ne-title').value.trim(),
        date,
        time: '09:00 - 11:30',
        location: document.getElementById('ne-location').value.trim(),
        deadline: date,
        capacity: Number(document.getElementById('ne-cap').value) || 50,
        registered: 0,
        status: '開放報名',
        description: document.getElementById('ne-desc').value.trim(),
        accessibleNote: '現場設有志工協助動線引導。',
      });
      persist();
      renderEvents();
      UI.closeModal();
      UI.toast('新活動已建立並開放報名！');
    });
  }

  function exportCsv() {
    const header = ['報名時間', '活動代碼', '活動名稱', '參加者(遮罩)', '電話(遮罩)', '報名身分', '飲食', '備註'];
    const rows = saved.registrations.map((r) =>
      [
        r.createdAt,
        r.eventId,
        r.eventTitle,
        UI.maskName(r.regName),
        UI.maskPhone(r.phone),
        r.role,
        r.diet,
        r.accessibility,
      ]
        .map((v) => `"${String(v ?? '').replace(/"/g, '""')}"`)
        .join(',')
    );
    UI.downloadFile(`TPDA_活動報名清冊_${new Date().toISOString().slice(0, 10)}.csv`, [header.join(','), ...rows].join('\n'));
    UI.toast('已匯出活動報名清冊 CSV');
  }

  document.addEventListener('DOMContentLoaded', () => {
    UI.renderHeader('events');
    UI.renderFooter();

    document.querySelectorAll('[data-evt-filter]').forEach((btn) => {
      btn.addEventListener('click', () => {
        activeFilter = btn.getAttribute('data-evt-filter');
        document.querySelectorAll('[data-evt-filter]').forEach((b) =>
          b.classList.toggle('is-active', b === btn)
        );
        renderEvents();
      });
    });

    document.getElementById('btn-add-event')?.addEventListener('click', openAddEventModal);
    document.getElementById('btn-export-regs')?.addEventListener('click', exportCsv);

    renderEvents();
    renderRegistrations();
    API.initLineLiff();
    API.gasGet({ action: 'getPublicData' });

    // 若網址帶 ?event=EVT_xxx 自動開啟對應報名視窗
    const params = new URLSearchParams(window.location.search);
    const targetEvt = params.get('event');
    if (targetEvt && saved.events.some((e) => e.id === targetEvt && e.status === '開放報名')) {
      openSignupModal(targetEvt);
    }
  });
})();
