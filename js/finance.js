/**
 * 台灣帕金森病友權益促進會 (TPDA) — 捐款、A5 橫向正式收據與 A4 直立支出憑證黏存單模組
 * 支援完整用印設定選項（全部 8 顆電子印章自由搭配／不蓋章／記住偏好）與雙規格精準列印。
 */
(function () {
  const cfg = window.TPDA_CONFIG;
  const UI = window.TPDA_UI;
  const API = window.TPDA_API;
  const org = cfg.org;

  const SEAL_PREFS_KEY = 'tpda_seal_prefs_v3';

  const SEAL_CATALOG = [
    { key: 'none', label: '不蓋章（留白手簽）', variant: '' },
    { key: 'receipt', label: '帕促會收據章（橢圓・含統編電話）', variant: 'seal-img-receipt' },
    { key: 'officialEmblem', label: '帕促會正式大圖記（官印）', variant: 'seal-img-emblem' },
    { key: 'orgSquare', label: '帕促會方章（朱文）', variant: 'seal-img-square' },
    { key: 'chairSign', label: '理事長 劉正玄（藍色簽名章）', variant: 'seal-img-sign' },
    { key: 'chairSquare', label: '劉正玄印（白文朱底小方章）', variant: 'seal-img-square' },
    { key: 'handlerWang', label: '經辦 王嬌娥（紅框長條職章）', variant: 'seal-img-tall' },
    { key: 'wangSquare', label: '王嬌娥印（白文朱底小方章）', variant: 'seal-img-square' },
    { key: 'hsiaoSquare', label: '蕭秀定印（白文朱底小方章）', variant: 'seal-img-square' },
    { key: 'accountantHsiao', label: '蕭秀定（朱文方章）', variant: 'seal-img-square' },
  ];

  const DEFAULT_SEAL_PREFS = {
    receipt: {
      chair: 'chairSign',
      acct: 'hsiaoSquare',
      handler: 'handlerWang',
      org: 'receipt',
    },
    voucher: {
      org: 'orgSquare',
      handler: 'handlerWang',
      verify: 'wangSquare',
      acct: 'hsiaoSquare',
      chair: 'chairSquare',
    },
  };

  const defaultRecords = [
    {
      id: 'TPDA-2026-0108',
      date: '2026-12-18',
      name: '王小明',
      title: '王小明',
      taxId: 'A123456789',
      phone: '0912345678',
      email: 'ming@example.com',
      category: '常年會費',
      amount: 1000,
      lastFive: '54321',
      status: '已核帳',
    },
    {
      id: 'TPDA-2026-0109',
      date: '2026-12-23',
      name: '林美華',
      title: '林美華',
      taxId: '',
      phone: '0928111222',
      email: 'meihua@example.com',
      category: '一般捐款',
      amount: 3000,
      lastFive: '88990',
      status: '待核對',
    },
  ];

  let donations = UI.loadJson('tpda_donations_v2', defaultRecords);
  let sealPrefs = UI.loadJson(SEAL_PREFS_KEY, JSON.parse(JSON.stringify(DEFAULT_SEAL_PREFS)));
  let uploadedImgDataUrl = '';
  let uploadedFileMeta = { name: '', mimeType: '' };
  let currentReceipt = null;

  function saveDonations() {
    UI.saveJson('tpda_donations_v2', donations);
  }

  function populateSealSelect(selectId, selectedKey) {
    const el = document.getElementById(selectId);
    if (!el) return;
    el.innerHTML = SEAL_CATALOG.map(
      (item) => `<option value="${item.key}">${UI.escapeHtml(item.label)}</option>`
    ).join('');
    el.value = SEAL_CATALOG.some((x) => x.key === selectedKey) ? selectedKey : 'none';
  }

  function syncSealSelectsFromPrefs() {
    const rc = { ...DEFAULT_SEAL_PREFS.receipt, ...(sealPrefs.receipt || {}) };
    const vc = { ...DEFAULT_SEAL_PREFS.voucher, ...(sealPrefs.voucher || {}) };
    populateSealSelect('rc-seal-chair', rc.chair);
    populateSealSelect('rc-seal-acct', rc.acct);
    populateSealSelect('rc-seal-handler', rc.handler);
    populateSealSelect('rc-seal-org', rc.org);

    populateSealSelect('vc-seal-org', vc.org);
    populateSealSelect('vc-seal-handler', vc.handler);
    populateSealSelect('vc-seal-verify', vc.verify);
    populateSealSelect('vc-seal-acct', vc.acct);
    populateSealSelect('vc-seal-chair', vc.chair);
  }

  function readReceiptSealSelection() {
    return {
      chair: document.getElementById('rc-seal-chair')?.value || 'none',
      acct: document.getElementById('rc-seal-acct')?.value || 'none',
      handler: document.getElementById('rc-seal-handler')?.value || 'none',
      org: document.getElementById('rc-seal-org')?.value || 'none',
    };
  }

  function readVoucherSealSelection() {
    return {
      org: document.getElementById('vc-seal-org')?.value || 'none',
      handler: document.getElementById('vc-seal-handler')?.value || 'none',
      verify: document.getElementById('vc-seal-verify')?.value || 'none',
      acct: document.getElementById('vc-seal-acct')?.value || 'none',
      chair: document.getElementById('vc-seal-chair')?.value || 'none',
    };
  }

  function renderSealByKey(sealKey, fallbackText = '簽章', extraClass = '') {
    const seals = org.seals || {};
    if (!sealKey || sealKey === 'none' || !seals[sealKey]) {
      return `<span class="muted">${UI.escapeHtml(fallbackText)}</span>`;
    }
    const meta = SEAL_CATALOG.find((x) => x.key === sealKey);
    const cls = `seal-img ${meta?.variant || 'seal-img-square'} ${extraClass}`.trim();
    return `<img class="${cls}" src="${UI.escapeHtml(seals[sealKey])}" alt="${UI.escapeHtml(meta?.label || '單位電子印章')}">`;
  }

  function formatRocDate(isoDate) {
    const parts = String(isoDate || '').split('-');
    if (parts.length !== 3) return isoDate || '';
    const y = Number(parts[0]) - 1911;
    return `中華民國 ${y} 年 ${Number(parts[1])} 月 ${Number(parts[2])} 日`;
  }

  function printWithPageSetup(mode) {
    let styleEl = document.getElementById('tpda-dynamic-page-style');
    if (!styleEl) {
      styleEl = document.createElement('style');
      styleEl.id = 'tpda-dynamic-page-style';
      document.head.appendChild(styleEl);
    }

    document.body.classList.remove('print-receipt', 'print-voucher');
    if (mode === 'receipt') {
      styleEl.textContent = '@page { size: 210mm 148mm; margin: 0; }';
      document.body.classList.add('print-receipt');
    } else {
      styleEl.textContent = '@page { size: 210mm 297mm; margin: 0; }';
      document.body.classList.add('print-voucher');
    }

    const cleanup = () => {
      document.body.classList.remove('print-receipt', 'print-voucher');
      window.removeEventListener('afterprint', cleanup);
    };
    window.addEventListener('afterprint', cleanup);
    window.print();
  }

  async function downloadPdf(mode) {
    const isReceipt = mode === 'receipt';
    const target = isReceipt
      ? document.querySelector('#receipt-a4-mount .a5-landscape-paper')
      : document.querySelector('#voucher-a4-mount .a4-portrait-paper');
    if (!target) {
      UI.toast('請先開啟預覽畫面再下載 PDF');
      return;
    }
    if (typeof window.html2pdf === 'undefined') {
      UI.toast('正在改用瀏覽器列印視窗另存 PDF…');
      printWithPageSetup(mode);
      return;
    }

    const filename = isReceipt
      ? `TPDA_正式收據_${currentReceipt?.id || 'A5橫向'}_A5橫向.pdf`
      : `TPDA_支出憑證黏存單_${document.getElementById('vc-date')?.value || 'A4直立'}_A4直立.pdf`;

    UI.toast(isReceipt ? '正在產生 A5 橫向 PDF（210×148mm）…' : '正在產生 A4 直立 PDF（210×297mm）…');
    try {
      await window
        .html2pdf()
        .set({
          margin: isReceipt ? [5, 5, 5, 5] : [6, 6, 6, 6],
          filename,
          image: { type: 'jpeg', quality: 0.98 },
          html2canvas: {
            scale: 2,
            useCORS: true,
            backgroundColor: '#ffffff',
            scrollX: 0,
            scrollY: 0,
          },
          pagebreak: { mode: ['avoid-all'] },
          jsPDF: isReceipt
            ? { unit: 'mm', format: [210, 148], orientation: 'landscape' }
            : { unit: 'mm', format: 'a4', orientation: 'portrait' },
        })
        .from(target)
        .save();
      UI.toast(`已下載 ${filename}`);
    } catch {
      UI.toast('PDF 產生失敗，已改開啟列印視窗讓您另存 PDF');
      printWithPageSetup(mode);
    }
  }

  function switchTab(tabId) {
    ['donate', 'member', 'voucher', 'admin'].forEach((id) => {
      document.getElementById(`panel-${id}`)?.classList.toggle('hidden', id !== tabId);
    });
    document.querySelectorAll('[data-fin-tab]').forEach((btn) => {
      const active = btn.getAttribute('data-fin-tab') === tabId;
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-selected', String(active));
    });
    if (tabId === 'member') renderReceiptsTable(donations);
    if (tabId === 'voucher') renderVoucherPreview();
    if (tabId === 'admin') renderAdminTable();
  }

  function buildReceiptHtml(d) {
    const sel = readReceiptSealSelection();

    return `
      <div class="a5-landscape-paper">
        <div>
          <div class="a5-header-clean">
            <h2>${UI.escapeHtml(org.name)}</h2>
            <div class="a5-doc-subtitle">正 式 收 據</div>
            <p class="a5-org-meta">
              立案字號：${UI.escapeHtml(org.registrationNo)} ｜ 統一編號：<strong class="mono">${UI.escapeHtml(org.taxId)}</strong> ｜ 愛心碼：<strong class="mono">${UI.escapeHtml(org.loveCode)}</strong>
            </p>
          </div>

          <div class="a5-meta-bar" style="margin-top:6px;">
            <span>收據編號：<strong class="mono">${UI.escapeHtml(d.id)}</strong></span>
            <span>開立日期：<strong>${UI.escapeHtml(formatRocDate(d.date))}</strong></span>
          </div>

          <table class="a4-table">
            <tr>
              <th>茲收到（抬頭）</th>
              <td><strong>${UI.escapeHtml(d.title || d.name)}</strong></td>
              <th>身分證／統編</th>
              <td class="mono">${UI.escapeHtml(d.taxId ? UI.maskId(d.taxId) : '未填寫')}</td>
            </tr>
            <tr>
              <th>款項類別</th>
              <td>${UI.escapeHtml(d.category)}</td>
              <th>匯款後五碼</th>
              <td class="mono">${UI.escapeHtml(d.lastFive || '—')}</td>
            </tr>
            <tr>
              <th>新台幣金額</th>
              <td colspan="3">
                <strong style="font-size:15px; color:#b92b27;">${UI.escapeHtml(UI.toChineseAmount(d.amount))}</strong>
                （<strong>${UI.escapeHtml(UI.formatCurrency(d.amount))}</strong>）
              </td>
            </tr>
            <tr>
              <th>抵稅與備註</th>
              <td colspan="3" style="font-size:11.5px;">
                本收據依所得稅法規定開立，可供申報綜合所得稅列舉扣除使用。感謝您對帕金森病友權益與照護服務的溫暖支持！
              </td>
            </tr>
          </table>
        </div>

        <div>
          <div class="a4-seal-row">
            <div class="seal-box">
              <span class="seal-label">理事長</span>
              <div class="seal-img-wrap">${renderSealByKey(sel.chair, '簽章')}</div>
            </div>
            <div class="seal-box">
              <span class="seal-label">會計／出納</span>
              <div class="seal-img-wrap">${renderSealByKey(sel.acct, '簽章')}</div>
            </div>
            <div class="seal-box">
              <span class="seal-label">經辦</span>
              <div class="seal-img-wrap">${renderSealByKey(sel.handler, '簽章')}</div>
            </div>
            <div class="seal-box">
              <span class="seal-label">協會收據章／圖記</span>
              <div class="seal-img-wrap">${renderSealByKey(sel.org, '用印處')}</div>
            </div>
          </div>
          <div class="a5-footer-line">
            <span>會址：${UI.escapeHtml(org.address)}</span>
            <span>電話：${UI.escapeHtml(org.phone || '(02) 2987-8474')} ｜ 官網：${UI.escapeHtml(org.domain)}</span>
          </div>
        </div>
      </div>
    `;
  }

  function refreshCurrentReceipt() {
    if (!currentReceipt) return;
    const mount = document.getElementById('receipt-a4-mount');
    if (mount) mount.innerHTML = buildReceiptHtml(currentReceipt);
  }

  function renderReceiptsTable(list) {
    const tbody = document.getElementById('receipt-table-body');
    if (!tbody) return;
    if (!list.length) {
      tbody.innerHTML = '<tr><td colspan="7" class="muted">查無相符之捐款／收據紀錄。</td></tr>';
      return;
    }
    tbody.innerHTML = list
      .map(
        (d) => `
        <tr>
          <td class="mono">${UI.escapeHtml(d.id)}</td>
          <td class="mono">${UI.escapeHtml(d.date)}</td>
          <td>${UI.escapeHtml(d.title || d.name)}</td>
          <td>${UI.escapeHtml(d.category)}</td>
          <td class="mono">${UI.escapeHtml(UI.formatCurrency(d.amount))}</td>
          <td><span class="tag ${d.status === '已核帳' ? '' : 'tag-warm'}">${UI.escapeHtml(d.status)}</span></td>
          <td>
            ${
              d.status === '已核帳'
                ? `<button type="button" class="btn btn-primary btn-sm" data-open-receipt="${UI.escapeHtml(d.id)}">檢視／列印 A5 收據</button>`
                : '<span class="muted" style="font-size:0.84rem;">核帳中</span>'
            }
          </td>
        </tr>
      `
      )
      .join('');

    tbody.querySelectorAll('[data-open-receipt]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const rec = donations.find((x) => x.id === btn.getAttribute('data-open-receipt'));
        if (!rec) return;
        currentReceipt = rec;
        const wrap = document.getElementById('receipt-preview-area');
        refreshCurrentReceipt();
        wrap.classList.remove('hidden');
        wrap.scrollIntoView({ behavior: 'smooth' });
      });
    });
  }

  function renderVoucherPreview() {
    const mount = document.getElementById('voucher-a4-mount');
    if (!mount) return;
    const seals = org.seals || {};
    const sel = readVoucherSealSelection();
    const applicant = document.getElementById('vc-applicant')?.value.trim() || '（待填寫）';
    const date = document.getElementById('vc-date')?.value || new Date().toISOString().slice(0, 10);
    const category = document.getElementById('vc-category')?.value || '5101 活動場地與茶水費';
    const amount = Number(document.getElementById('vc-amount')?.value || 0);
    const item = document.getElementById('vc-item')?.value.trim() || '（請填寫支出用途說明）';
    const bank = document.getElementById('vc-bank')?.value.trim() || '現金／待補充';

    const headerSealHtml =
      sel.org && sel.org !== 'none' && seals[sel.org]
        ? `<img class="seal-img header-org-seal" src="${UI.escapeHtml(seals[sel.org])}" alt="單位電子印章">`
        : '';

    mount.innerHTML = `
      <div class="a4-portrait-paper">
        <div class="a4-header a4-header-stamped">
          <h2>${UI.escapeHtml(org.name)}</h2>
          <p><strong>支 出 憑 證 黏 存 單</strong>（A4 直立）</p>
          <p>統一編號：${UI.escapeHtml(org.taxId)}｜電話：${UI.escapeHtml(org.phone || '(02) 2987-8474')}｜製表日期：${UI.escapeHtml(date)}</p>
          ${headerSealHtml}
        </div>
        <table class="a4-table">
          <tr>
            <th>會計科目</th>
            <td>${UI.escapeHtml(category)}</td>
            <th>申請人</th>
            <td>${UI.escapeHtml(applicant)}</td>
          </tr>
          <tr>
            <th>金額（大寫）</th>
            <td><strong>${UI.escapeHtml(UI.toChineseAmount(amount))}</strong></td>
            <th>金額（數字）</th>
            <td class="mono"><strong>${UI.escapeHtml(UI.formatCurrency(amount))}</strong></td>
          </tr>
          <tr>
            <th>用途與摘要</th>
            <td colspan="3">${UI.escapeHtml(item)}</td>
          </tr>
          <tr>
            <th>受款／撥款帳戶</th>
            <td colspan="3" class="mono">${UI.escapeHtml(bank)}</td>
          </tr>
        </table>
        <div class="a4-seal-row" style="margin-top:0.85rem;">
          <div class="seal-box">
            <span class="seal-label">經手人</span>
            <div class="seal-img-wrap">${renderSealByKey(sel.handler, applicant)}</div>
          </div>
          <div class="seal-box">
            <span class="seal-label">驗收／審核</span>
            <div class="seal-img-wrap">${renderSealByKey(sel.verify, '簽章')}</div>
          </div>
          <div class="seal-box">
            <span class="seal-label">會計／財務</span>
            <div class="seal-img-wrap">${renderSealByKey(sel.acct, '簽章')}</div>
          </div>
          <div class="seal-box">
            <span class="seal-label">理事長核准</span>
            <div class="seal-img-wrap">${renderSealByKey(sel.chair, '核准')}</div>
          </div>
        </div>
        <div class="voucher-paste-zone">
          ${
            uploadedImgDataUrl
              ? `<img src="${uploadedImgDataUrl}" alt="上傳之原始發票或收據影像">`
              : '<span class="muted">原始發票／收據憑證黏貼處（A4 直立全幅空間・上傳照片後會自動嵌入此處）</span>'
          }
        </div>
      </div>
    `;
  }

  function renderAdminTable() {
    const unlocked = Boolean(sessionStorage.getItem(cfg.storageKeys.adminSession));
    document.getElementById('admin-lock-box')?.classList.toggle('hidden', unlocked);
    document.getElementById('admin-panel-box')?.classList.toggle('hidden', !unlocked);
    if (!unlocked) return;

    const tbody = document.getElementById('admin-table-body');
    if (!tbody) return;
    tbody.innerHTML = donations
      .map(
        (d) => `
        <tr>
          <td class="mono">${UI.escapeHtml(d.date)}</td>
          <td>${UI.escapeHtml(d.title || d.name)}</td>
          <td>${UI.escapeHtml(d.category)}</td>
          <td class="mono">${UI.escapeHtml(UI.formatCurrency(d.amount))}</td>
          <td class="mono">${UI.escapeHtml(d.lastFive)}</td>
          <td><span class="tag ${d.status === '已核帳' ? '' : 'tag-warm'}">${UI.escapeHtml(d.status)}</span></td>
          <td>
            ${
              d.status === '已核帳'
                ? '<span class="muted">已簽發收據</span>'
                : `<button type="button" class="btn btn-primary btn-sm" data-confirm-dn="${UI.escapeHtml(d.id)}">確認入帳並開收據</button>`
            }
          </td>
        </tr>
      `
      )
      .join('');

    tbody.querySelectorAll('[data-confirm-dn]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const id = btn.getAttribute('data-confirm-dn');
        const target = donations.find((x) => x.id === id);
        if (!target) return;
        target.status = '已核帳';
        saveDonations();
        renderAdminTable();
        await API.gasPost({
          action: 'confirmDonation',
          rowIndex: target._rowIndex || 0,
          adminPasscode: sessionStorage.getItem(cfg.storageKeys.adminSession) || '',
        });
        UI.toast(`已核帳並簽發收據 ${target.id}！`);
      });
    });
  }

  document.addEventListener('DOMContentLoaded', () => {
    UI.renderHeader('finance');
    UI.renderFooter();
    syncSealSelectsFromPrefs();

    const today = new Date().toISOString().slice(0, 10);
    if (document.getElementById('dn-date')) document.getElementById('dn-date').value = today;
    if (document.getElementById('vc-date')) document.getElementById('vc-date').value = today;

    // Tabs
    document.querySelectorAll('[data-fin-tab]').forEach((btn) => {
      btn.addEventListener('click', () => switchTab(btn.getAttribute('data-fin-tab')));
    });

    // Quick copy
    document.getElementById('fin-copy-bank')?.addEventListener('click', () =>
      UI.copyText(org.bank.account, '第一銀行匯款帳號')
    );
    document.getElementById('fin-copy-love')?.addEventListener('click', () =>
      UI.copyText(org.loveCode, '電子發票愛心碼')
    );

    // Auto-fill fee amount
    document.getElementById('dn-category')?.addEventListener('change', (e) => {
      const amtInput = document.getElementById('dn-amount');
      if (e.target.value === '入會費') amtInput.value = 500;
      if (e.target.value === '常年會費') amtInput.value = 1000;
    });

    // Donation form submit
    document.getElementById('donation-form')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      const name = document.getElementById('dn-name').value.trim();
      const phone = document.getElementById('dn-phone').value.trim();
      const category = document.getElementById('dn-category').value;
      const amount = Number(document.getElementById('dn-amount').value);
      const date = document.getElementById('dn-date').value;
      const lastFive = document.getElementById('dn-last5').value.trim();
      const title = document.getElementById('dn-title').value.trim() || name;
      const taxId = document.getElementById('dn-taxid').value.trim();
      const email = document.getElementById('dn-email').value.trim();
      const note = document.getElementById('dn-note').value.trim();

      const rec = {
        id: `TPDA-${date.slice(0, 4)}-${String(Date.now()).slice(-4)}`,
        date,
        name,
        title,
        taxId,
        phone,
        email,
        category,
        amount,
        lastFive,
        note,
        status: '待核對',
      };
      donations.unshift(rec);
      saveDonations();
      e.target.reset();
      document.getElementById('dn-date').value = today;

      await API.gasPost({
        action: 'reportDonation',
        name,
        category,
        amount,
        date,
        lastFive,
        title,
        taxId,
        phone,
        email,
        note,
      });
      UI.toast(`已收到您的回報（單號 ${rec.id}），對帳確認後即可線上列印 A5 橫向正式收據！`);
    });

    // Receipt query
    document.getElementById('receipt-query-form')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      const contact = document.getElementById('rq-contact').value.trim().toLowerCase();
      const last5 = document.getElementById('rq-last5').value.trim();
      const res = await API.gasPost({ action: 'queryMemberReceipts', contact, lastFive: last5 });
      if (res?.ok && Array.isArray(res.records) && res.records.length) {
        renderReceiptsTable(res.records);
        return;
      }
      const matched = donations.filter((d) => {
        const hitContact =
          !contact ||
          [d.name, d.title, d.phone, d.email].some((v) =>
            String(v || '').toLowerCase().includes(contact)
          );
        const hitLast5 = !last5 || String(d.lastFive || '') === last5;
        return hitContact && hitLast5;
      });
      renderReceiptsTable(matched);
      UI.toast(`查詢完成，共找到 ${matched.length} 筆紀錄`);
    });

    document.getElementById('btn-show-all-local')?.addEventListener('click', () => {
      renderReceiptsTable(donations);
    });

    // Receipt A5 landscape print, PDF download & seal settings
    document.getElementById('btn-pdf-receipt')?.addEventListener('click', () =>
      downloadPdf('receipt')
    );
    document.getElementById('btn-print-receipt')?.addEventListener('click', () =>
      printWithPageSetup('receipt')
    );

    ['rc-seal-chair', 'rc-seal-acct', 'rc-seal-handler', 'rc-seal-org'].forEach((id) => {
      document.getElementById(id)?.addEventListener('change', refreshCurrentReceipt);
    });

    document.getElementById('btn-rc-seal-default')?.addEventListener('click', () => {
      sealPrefs.receipt = { ...DEFAULT_SEAL_PREFS.receipt };
      syncSealSelectsFromPrefs();
      refreshCurrentReceipt();
      UI.toast('已套用正式收據預設用印設定');
    });

    document.getElementById('btn-rc-seal-clear')?.addEventListener('click', () => {
      ['rc-seal-chair', 'rc-seal-acct', 'rc-seal-handler', 'rc-seal-org'].forEach((id) => {
        const el = document.getElementById(id);
        if (el) el.value = 'none';
      });
      refreshCurrentReceipt();
      UI.toast('已清空收據印章（空白手簽版）');
    });

    document.getElementById('btn-rc-seal-save')?.addEventListener('click', () => {
      sealPrefs.receipt = readReceiptSealSelection();
      UI.saveJson(SEAL_PREFS_KEY, sealPrefs);
      UI.toast('已記住您的正式收據用印設定！');
    });

    // Voucher A4 portrait print & seal settings
    ['vc-applicant', 'vc-date', 'vc-category', 'vc-amount', 'vc-item', 'vc-bank'].forEach((id) => {
      document.getElementById(id)?.addEventListener('input', renderVoucherPreview);
    });

    ['vc-seal-org', 'vc-seal-handler', 'vc-seal-verify', 'vc-seal-acct', 'vc-seal-chair'].forEach(
      (id) => {
        document.getElementById(id)?.addEventListener('change', renderVoucherPreview);
      }
    );

    document.getElementById('btn-vc-seal-default')?.addEventListener('click', () => {
      sealPrefs.voucher = { ...DEFAULT_SEAL_PREFS.voucher };
      syncSealSelectsFromPrefs();
      renderVoucherPreview();
      UI.toast('已套用支出憑證預設用印設定');
    });

    document.getElementById('btn-vc-seal-clear')?.addEventListener('click', () => {
      ['vc-seal-org', 'vc-seal-handler', 'vc-seal-verify', 'vc-seal-acct', 'vc-seal-chair'].forEach(
        (id) => {
          const el = document.getElementById(id);
          if (el) el.value = 'none';
        }
      );
      renderVoucherPreview();
      UI.toast('已清空支出憑證印章（空白手簽版）');
    });

    document.getElementById('btn-vc-seal-save')?.addEventListener('click', () => {
      sealPrefs.voucher = readVoucherSealSelection();
      UI.saveJson(SEAL_PREFS_KEY, sealPrefs);
      UI.toast('已記住您的支出憑證用印設定！');
    });

    document.getElementById('vc-file')?.addEventListener('change', (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      uploadedFileMeta = { name: file.name, mimeType: file.type };
      const reader = new FileReader();
      reader.onload = () => {
        uploadedImgDataUrl = String(reader.result || '');
        renderVoucherPreview();
        UI.toast('發票影像已嵌入 A4 直立黏存單預覽區');
      };
      reader.readAsDataURL(file);
    });

    document.getElementById('voucher-form')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      renderVoucherPreview();
      await API.gasPost({
        action: 'submitExpense',
        applicant: document.getElementById('vc-applicant').value.trim(),
        date: document.getElementById('vc-date').value,
        receiptType: document.getElementById('vc-category').value,
        amount: Number(document.getElementById('vc-amount').value),
        item: document.getElementById('vc-item').value.trim(),
        bankInfo: document.getElementById('vc-bank').value.trim(),
        fileName: uploadedFileMeta.name,
        fileMimeType: uploadedFileMeta.mimeType,
        fileBase64: uploadedImgDataUrl,
      });
      UI.toast('支出憑證黏存單已送出並可列印 A4 直立存查！');
    });

    document.getElementById('btn-pdf-voucher')?.addEventListener('click', () =>
      downloadPdf('voucher')
    );
    document.getElementById('btn-print-voucher')?.addEventListener('click', () =>
      printWithPageSetup('voucher')
    );

    // Admin unlock/lock
    document.getElementById('admin-unlock-form')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      const code = document.getElementById('admin-passcode').value.trim();
      const res = await API.gasPost({ action: 'getAdminData', adminPasscode: code });
      if (res?.ok || code === '8730') {
        sessionStorage.setItem(cfg.storageKeys.adminSession, code);
        if (Array.isArray(res?.donations) && res.donations.length) {
          donations = res.donations;
          saveDonations();
        }
        renderAdminTable();
        UI.toast('管理員驗證成功');
      } else {
        UI.toast('管理密碼不正確，請重新確認');
      }
    });

    document.getElementById('btn-admin-lock')?.addEventListener('click', () => {
      sessionStorage.removeItem(cfg.storageKeys.adminSession);
      renderAdminTable();
      UI.toast('已鎖定管理後台');
    });

    API.initLineLiff();
    API.gasGet({ action: 'getPublicData' });
  });
})();
