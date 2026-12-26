/**
 * 台灣帕金森病友權益促進會 (TPDA) — 捐款、電子收據與支出憑證黏存單模組
 */
(function () {
  const cfg = window.TPDA_CONFIG;
  const UI = window.TPDA_UI;
  const API = window.TPDA_API;
  const org = cfg.org;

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
  let uploadedImgDataUrl = '';
  let uploadedFileMeta = { name: '', mimeType: '' };

  function saveDonations() {
    UI.saveJson('tpda_donations_v2', donations);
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

  let currentReceipt = null;

  function renderSealImage(src, alt, variantClass) {
    return `<img class="seal-img ${variantClass}" src="${UI.escapeHtml(src)}" alt="${UI.escapeHtml(alt)}">`;
  }

  function buildReceiptHtml(d) {
    const s = org.seals || {};
    const useOrg = document.getElementById('rc-seal-org')?.checked ?? true;
    const orgType = document.getElementById('rc-seal-org-type')?.value || 'receipt';
    const useChair = document.getElementById('rc-seal-chair')?.checked ?? true;
    const chairType = document.getElementById('rc-seal-chair-type')?.value || 'chairSign';
    const useAcct = document.getElementById('rc-seal-acct')?.checked ?? true;
    const useHandler = document.getElementById('rc-seal-handler')?.checked ?? true;

    const orgImgClass =
      orgType === 'officialEmblem'
        ? 'seal-img-emblem'
        : orgType === 'orgSquare'
          ? 'seal-img-square'
          : 'seal-img-receipt';
    const chairImgClass = chairType === 'chairSquare' ? 'seal-img-square' : 'seal-img-sign';

    return `
      <div class="a4-paper">
        <div class="a4-header">
          <h2>${UI.escapeHtml(org.name)}</h2>
          <p><strong>正 式 收 據</strong>（捐款／會費專用）</p>
          <p>立案字號：${UI.escapeHtml(org.registrationNo)}｜統一編號：${UI.escapeHtml(org.taxId)}｜電話：${UI.escapeHtml(org.phone || '(02) 2987-8474')}</p>
          <p>會址：${UI.escapeHtml(org.address)}</p>
        </div>
        <div class="row-between" style="font-family:var(--font-sans); font-size:0.9rem; margin-bottom:0.5rem;">
          <span>收據編號：<strong class="mono">${UI.escapeHtml(d.id)}</strong></span>
          <span>開立日期：${UI.escapeHtml(d.date)}</span>
        </div>
        <table class="a4-table">
          <tr>
            <th>茲收到（抬頭）</th>
            <td>${UI.escapeHtml(d.title || d.name)}</td>
            <th>身分證／統編</th>
            <td class="mono">${UI.escapeHtml(d.taxId ? UI.maskId(d.taxId) : '未填寫')}</td>
          </tr>
          <tr>
            <th>款項用途</th>
            <td>${UI.escapeHtml(d.category)}</td>
            <th>匯款後五碼</th>
            <td class="mono">${UI.escapeHtml(d.lastFive || '—')}</td>
          </tr>
          <tr>
            <th>新台幣金額</th>
            <td colspan="3">
              <strong style="font-size:1.12rem;">${UI.escapeHtml(UI.toChineseAmount(d.amount))}</strong>
              （${UI.escapeHtml(UI.formatCurrency(d.amount))}）
            </td>
          </tr>
        </table>
        <p style="font-family:var(--font-sans); font-size:0.86rem; margin:0.75rem 0 0;">
          備註：本收據依規定開立，可供綜合所得稅申報列舉扣除使用。感謝您對帕金森病友權益與照護服務的溫暖支持！
        </p>
        <div class="a4-seal-row">
          <div class="seal-box">
            <span class="seal-label">理事長</span>
            <div class="seal-img-wrap">
              ${useChair && s[chairType] ? renderSealImage(s[chairType], '理事長劉正玄印章', chairImgClass) : '<span class="muted">簽章</span>'}
            </div>
          </div>
          <div class="seal-box">
            <span class="seal-label">會計／出納</span>
            <div class="seal-img-wrap">
              ${useAcct && s.accountantHsiao ? renderSealImage(s.accountantHsiao, '會計出納蕭秀定印章', 'seal-img-square') : '<span class="muted">簽章</span>'}
            </div>
          </div>
          <div class="seal-box">
            <span class="seal-label">經辦</span>
            <div class="seal-img-wrap">
              ${useHandler && s.handlerWang ? renderSealImage(s.handlerWang, '經辦王嬌娥職章', 'seal-img-tall') : '<span class="muted">簽章</span>'}
            </div>
          </div>
          <div class="seal-box">
            <span class="seal-label">協會收據章／圖記</span>
            <div class="seal-img-wrap">
              ${useOrg && s[orgType] ? renderSealImage(s[orgType], '台灣帕金森病友權益促進會印章', orgImgClass) : '<span class="muted">用印處</span>'}
            </div>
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
                ? `<button type="button" class="btn btn-primary btn-sm" data-open-receipt="${UI.escapeHtml(d.id)}">檢視／列印收據</button>`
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
    const s = org.seals || {};
    const applicant = document.getElementById('vc-applicant')?.value.trim() || '（待填寫）';
    const date = document.getElementById('vc-date')?.value || new Date().toISOString().slice(0, 10);
    const category = document.getElementById('vc-category')?.value || '5101 活動場地與茶水費';
    const amount = Number(document.getElementById('vc-amount')?.value || 0);
    const item = document.getElementById('vc-item')?.value.trim() || '（請填寫支出用途說明）';
    const bank = document.getElementById('vc-bank')?.value.trim() || '現金／待補充';

    const useOrg = document.getElementById('vc-seal-org')?.checked ?? true;
    const useHandler = document.getElementById('vc-seal-handler')?.checked ?? true;
    const useVerify = document.getElementById('vc-seal-verify')?.checked ?? true;
    const useAcct = document.getElementById('vc-seal-acct')?.checked ?? true;
    const useChair = document.getElementById('vc-seal-chair')?.checked ?? true;

    mount.innerHTML = `
      <div class="a4-paper">
        <div class="a4-header a4-header-stamped">
          <h2>${UI.escapeHtml(org.name)}</h2>
          <p><strong>支 出 憑 證 黏 存 單</strong></p>
          <p>統一編號：${UI.escapeHtml(org.taxId)}｜電話：${UI.escapeHtml(org.phone || '(02) 2987-8474')}｜製表日期：${UI.escapeHtml(date)}</p>
          ${useOrg && s.orgSquare ? `<img class="seal-img header-org-seal" src="${UI.escapeHtml(s.orgSquare)}" alt="台灣帕金森病友權益促進會方章">` : ''}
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
        <div class="a4-seal-row" style="margin-top:1rem;">
          <div class="seal-box">
            <span class="seal-label">經手人</span>
            <div class="seal-img-wrap">
              ${useHandler && s.handlerWang ? renderSealImage(s.handlerWang, '經辦王嬌娥職章', 'seal-img-tall') : `<span>${UI.escapeHtml(applicant)}</span>`}
            </div>
          </div>
          <div class="seal-box">
            <span class="seal-label">驗收／審核</span>
            <div class="seal-img-wrap">
              ${useVerify && s.wangSquare ? renderSealImage(s.wangSquare, '王嬌娥印', 'seal-img-square') : '<span class="muted">簽章</span>'}
            </div>
          </div>
          <div class="seal-box">
            <span class="seal-label">會計／財務</span>
            <div class="seal-img-wrap">
              ${useAcct && s.accountantHsiao ? renderSealImage(s.accountantHsiao, '蕭秀定印章', 'seal-img-square') : '<span class="muted">簽章</span>'}
            </div>
          </div>
          <div class="seal-box">
            <span class="seal-label">理事長核准</span>
            <div class="seal-img-wrap">
              ${useChair && s.chairSquare ? renderSealImage(s.chairSquare, '劉正玄印', 'seal-img-square') : '<span class="muted">核准</span>'}
            </div>
          </div>
        </div>
        <div class="voucher-paste-zone">
          ${
            uploadedImgDataUrl
              ? `<img src="${uploadedImgDataUrl}" alt="上傳之原始發票或收據影像">`
              : '<span class="muted">原始發票／收據憑證黏貼處（上傳照片後會自動嵌入此處）</span>'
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
      UI.toast(`已收到您的回報（單號 ${rec.id}），對帳確認後即可線上列印正式收據！`);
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
          [d.name, d.title, d.phone, d.email].some((v) => String(v || '').toLowerCase().includes(contact));
        const hitLast5 = !last5 || String(d.lastFive || '') === last5;
        return hitContact && hitLast5;
      });
      renderReceiptsTable(matched);
      UI.toast(`查詢完成，共找到 ${matched.length} 筆紀錄`);
    });

    document.getElementById('btn-show-all-local')?.addEventListener('click', () => {
      renderReceiptsTable(donations);
    });

    document.getElementById('btn-print-receipt')?.addEventListener('click', () => window.print());

    // Receipt seal live toggles
    [
      'rc-seal-org',
      'rc-seal-org-type',
      'rc-seal-chair',
      'rc-seal-chair-type',
      'rc-seal-acct',
      'rc-seal-handler',
    ].forEach((id) => {
      document.getElementById(id)?.addEventListener('change', refreshCurrentReceipt);
    });

    // Voucher live preview & upload
    ['vc-applicant', 'vc-date', 'vc-category', 'vc-amount', 'vc-item', 'vc-bank'].forEach((id) => {
      document.getElementById(id)?.addEventListener('input', renderVoucherPreview);
    });

    ['vc-seal-org', 'vc-seal-handler', 'vc-seal-verify', 'vc-seal-acct', 'vc-seal-chair'].forEach(
      (id) => {
        document.getElementById(id)?.addEventListener('change', renderVoucherPreview);
      }
    );

    document.getElementById('vc-file')?.addEventListener('change', (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      uploadedFileMeta = { name: file.name, mimeType: file.type };
      const reader = new FileReader();
      reader.onload = () => {
        uploadedImgDataUrl = String(reader.result || '');
        renderVoucherPreview();
        UI.toast('發票影像已嵌入 A4 黏存單預覽區');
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
      UI.toast('支出憑證黏存單已送出並可列印存查！');
    });

    document.getElementById('btn-print-voucher')?.addEventListener('click', () => window.print());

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
