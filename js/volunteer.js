/**
 * 台灣帕金森病友權益促進會 (TPDA) — 好人幫志工園區模組
 */
(function () {
  const cfg = window.TPDA_CONFIG;
  const UI = window.TPDA_UI;
  const API = window.TPDA_API;
  const DATA = window.TPDA_DATA;

  const store = UI.loadJson(cfg.storageKeys.volunteer, {
    shifts: DATA.volunteerShifts,
    logs: [
      {
        id: 'VL_1',
        date: '2026-12-12',
        name: '張志明',
        type: '醫療講座報到與輪椅協助',
        hours: 4,
        note: '協助 5 位輪椅帕友順利入場',
      },
      {
        id: 'VL_2',
        date: '2026-12-20',
        name: '林佳琪',
        type: '病友健走陪伴與引導',
        hours: 3.5,
        note: '大安森林公園補給支援',
      },
    ],
  });

  function persist() {
    UI.saveJson(cfg.storageKeys.volunteer, store);
  }

  function renderShifts() {
    const grid = document.getElementById('shifts-grid');
    if (!grid) return;

    grid.innerHTML = store.shifts
      .map((s) => {
        const left = Math.max(0, s.needed - s.claimed);
        return `
          <article class="card stack-sm" style="display:flex; flex-direction:column;">
            <div class="row-between">
              <span class="tag">${UI.escapeHtml(s.date)}</span>
              <span class="tag ${left > 0 ? 'tag-warm' : 'tag-neutral'}">尚缺 ${left} 位</span>
            </div>
            <h3 style="margin:0; font-family:var(--font-serif); font-size:1.15rem; color:var(--forest-900);">${UI.escapeHtml(s.event)}</h3>
            <p class="muted" style="margin:0; font-size:0.9rem; flex:1;">
              任務：${UI.escapeHtml(s.role)}<br>
              時間：${UI.escapeHtml(s.time)}<br>
              地點：${UI.escapeHtml(s.location)}
            </p>
            <button type="button" class="btn btn-primary btn-sm btn-block" data-claim-shift="${UI.escapeHtml(s.id)}" ${left === 0 ? 'disabled' : ''}>
              ${left > 0 ? '認領此志工班次' : '本班次已額滿'}
            </button>
          </article>
        `;
      })
      .join('');

    grid.querySelectorAll('[data-claim-shift]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const id = btn.getAttribute('data-claim-shift');
        const shift = store.shifts.find((x) => x.id === id);
        if (!shift || shift.claimed >= shift.needed) return;
        const name = (document.getElementById('vol-quick-name')?.value || '').trim() || '熱心志工';
        shift.claimed += 1;
        persist();
        renderShifts();
        await API.gasPost({ action: 'claimVolunteerShift', shiftId: id, name, event: shift.event });
        UI.toast(`感謝 ${name} 認領「${shift.event}」志工班次！`);
      });
    });
  }

  function renderLogs() {
    const tbody = document.getElementById('hours-table-body');
    const badge = document.getElementById('total-hours-badge');
    if (!tbody) return;
    const total = store.logs.reduce((acc, cur) => acc + (Number(cur.hours) || 0), 0);
    if (badge) badge.textContent = `累計 ${total} 小時`;

    tbody.innerHTML = store.logs
      .map(
        (l) => `
        <tr>
          <td class="mono">${UI.escapeHtml(l.date)}</td>
          <td>${UI.escapeHtml(UI.maskName(l.name))}</td>
          <td>${UI.escapeHtml(l.type)}</td>
          <td class="mono"><strong>${UI.escapeHtml(l.hours)} hr</strong></td>
        </tr>
      `
      )
      .join('');
  }

  function exportReport(mode) {
    const isMohw = mode === 'mohw';
    const headers = isMohw
      ? ['運用單位', '核備文號', '服務日期', '志工姓名', '服務項目', '服務時數']
      : ['報表類別', '核備文號', '日期', '志工姓名', '服務內容', '時數', '備註'];

    const rows = store.logs.map((l) => {
      const cols = isMohw
        ? [cfg.org.name, cfg.org.volunteerPermitNo, l.date, l.name, l.type, l.hours]
        : ['台中市衛生局志願服務季報', cfg.org.volunteerPermitNo, l.date, l.name, l.type, l.hours, l.note || ''];
      return cols.map((v) => `"${String(v ?? '').replace(/"/g, '""')}"`).join(',');
    });

    const filename = isMohw
      ? `TPDA_衛福部志工時數批次匯入_${new Date().toISOString().slice(0, 10)}.csv`
      : `TPDA_台中市衛生局志工季報_${new Date().toISOString().slice(0, 10)}.csv`;

    UI.downloadFile(filename, [headers.join(','), ...rows].join('\n'));
    UI.toast(`已下載 ${filename}`);
  }

  function renderCertificate() {
    const sec = document.getElementById('cert-section');
    const mount = document.getElementById('cert-a4-mount');
    const volName =
      (document.getElementById('vol-quick-name')?.value || '').trim() ||
      store.logs[0]?.name ||
      '好人幫志工夥伴';
    const matched = store.logs.filter((l) => l.name === volName);
    const list = matched.length ? matched : store.logs;
    const totalHours = list.reduce((a, b) => a + (Number(b.hours) || 0), 0);
    const today = new Date().toISOString().slice(0, 10);

    mount.innerHTML = `
      <div class="a4-paper">
        <div class="a4-header">
          <h2>${UI.escapeHtml(cfg.org.name)}</h2>
          <p><strong>志願服務時數證明書</strong></p>
          <p>好人幫志工隊核備文號：${UI.escapeHtml(cfg.org.volunteerPermitNo)}｜統一編號：${UI.escapeHtml(cfg.org.taxId)}</p>
        </div>
        <p style="font-size:1.05rem; margin:1.25rem 0;">
          茲證明 <strong>${UI.escapeHtml(volName)}</strong> 君熱心參與本會帕金森病友關懷、健走陪伴與衛生保健推廣志願服務，累計服務時數共計 <strong>${totalHours} 小時</strong>，特頒此證，以資感謝。
        </p>
        <table class="a4-table">
          <thead>
            <tr>
              <th>服務日期</th>
              <th>服務項目</th>
              <th>服務時數</th>
            </tr>
          </thead>
          <tbody>
            ${list
              .map(
                (l) => `
                <tr>
                  <td class="mono">${UI.escapeHtml(l.date)}</td>
                  <td>${UI.escapeHtml(l.type)}</td>
                  <td class="mono">${UI.escapeHtml(l.hours)} 小時</td>
                </tr>
              `
              )
              .join('')}
          </tbody>
        </table>
        <div class="a4-seal-row">
          <div class="seal-box"><span>發證日期</span><span class="mono">${today}</span></div>
          <div class="seal-box"><span>理事長</span><span class="seal-stamp">理事長簽章</span></div>
          <div class="seal-box"><span>協會圖記</span><span class="seal-stamp">台灣帕金森促進會</span></div>
        </div>
      </div>
    `;
    sec.classList.remove('hidden');
    sec.scrollIntoView({ behavior: 'smooth' });
  }

  document.addEventListener('DOMContentLoaded', () => {
    UI.renderHeader('volunteer');
    UI.renderFooter();

    const dateInput = document.getElementById('vh-date');
    if (dateInput) dateInput.value = new Date().toISOString().slice(0, 10);

    document.getElementById('hours-form')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      const name = document.getElementById('vh-name').value.trim();
      const date = document.getElementById('vh-date').value;
      const hours = Number(document.getElementById('vh-hours').value);
      const type = document.getElementById('vh-type').value;
      const note = document.getElementById('vh-note').value.trim();

      store.logs.unshift({ id: 'VL_' + Date.now(), date, name, type, hours, note });
      persist();
      renderLogs();
      e.target.reset();
      dateInput.value = new Date().toISOString().slice(0, 10);

      await API.gasPost({ action: 'logVolunteerHours', name, date, hours, type, note });
      UI.toast(`感謝 ${name}！已登錄 ${hours} 小時志工服務時數。`);
    });

    document.getElementById('btn-export-mohw')?.addEventListener('click', () => exportReport('mohw'));
    document.getElementById('btn-export-taichung')?.addEventListener('click', () => exportReport('taichung'));
    document.getElementById('btn-open-cert')?.addEventListener('click', renderCertificate);
    document.getElementById('btn-print-cert')?.addEventListener('click', () => window.print());
    document.getElementById('btn-close-cert')?.addEventListener('click', () => {
      document.getElementById('cert-section')?.classList.add('hidden');
    });

    renderShifts();
    renderLogs();
    API.initLineLiff();
    API.gasGet({ action: 'getPublicData' });
  });
})();
