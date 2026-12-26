/**
 * 台灣帕金森病友權益促進會 (TPDA) — 全站共用 UI、無障礙字體縮放、安全工具與匯出模組
 */
(function () {
  const cfg = window.TPDA_CONFIG;

  function escapeHtml(val) {
    return String(val ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function maskName(name) {
    const s = String(name || '').trim();
    if (s.length <= 1) return s;
    if (s.length === 2) return s[0] + '○';
    return s[0] + '○'.repeat(s.length - 2) + s[s.length - 1];
  }

  function maskPhone(phone) {
    const digits = String(phone || '').replace(/\D/g, '');
    if (digits.length < 7) return phone || '';
    return digits.slice(0, 4) + '-***-' + digits.slice(-3);
  }

  function maskId(id) {
    const s = String(id || '').trim();
    if (s.length < 6) return s;
    return s.slice(0, 3) + '****' + s.slice(-3);
  }

  function formatCurrency(num) {
    const n = Number(num) || 0;
    return 'NT$ ' + n.toLocaleString('zh-TW');
  }

  function toChineseAmount(num) {
    const n = Math.floor(Number(num) || 0);
    if (n <= 0) return '零元整';
    const digits = ['零', '壹', '貳', '參', '肆', '伍', '陸', '柒', '捌', '玖'];
    const units = ['', '拾', '佰', '仟'];
    const bigUnits = ['', '萬', '億'];
    let result = '';
    let groupIdx = 0;
    let remaining = n;
    while (remaining > 0) {
      const section = remaining % 10000;
      if (section > 0) {
        let secStr = '';
        let zeroFlag = false;
        for (let i = 0; i < 4; i++) {
          const d = Math.floor(section / Math.pow(10, i)) % 10;
          if (d === 0) {
            if (secStr && !zeroFlag) {
              secStr = '零' + secStr;
              zeroFlag = true;
            }
          } else {
            secStr = digits[d] + units[i] + secStr;
            zeroFlag = false;
          }
        }
        result = secStr + bigUnits[groupIdx] + result;
      } else if (result && !result.startsWith('零')) {
        result = '零' + result;
      }
      remaining = Math.floor(remaining / 10000);
      groupIdx++;
    }
    return result.replace(/零+/g, '零').replace(/零$/, '') + '元整';
  }

  function downloadFile(filename, content, mimeType = 'text/csv;charset=utf-8') {
    const bom = mimeType.includes('csv') ? '\uFEFF' : '';
    const blob = new Blob([bom + content], { type: mimeType });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  async function copyText(text, label = '內容') {
    try {
      await navigator.clipboard.writeText(text);
      toast(`已複製${label}：${text}`);
    } catch {
      const ta = document.createElement('textarea');
      ta.value = text;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      ta.remove();
      toast(`已複製${label}`);
    }
  }

  let toastTimer = null;
  function toast(message) {
    let el = document.getElementById('tpda-toast');
    if (!el) {
      el = document.createElement('div');
      el.id = 'tpda-toast';
      el.className = 'toast';
      el.setAttribute('role', 'status');
      el.setAttribute('aria-live', 'polite');
      document.body.appendChild(el);
    }
    el.textContent = message;
    el.classList.add('is-visible');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove('is-visible'), 3200);
  }

  function applyFontSize(size) {
    const valid = ['normal', 'large', 'xlarge'].includes(size) ? size : 'normal';
    document.documentElement.setAttribute('data-font', valid);
    try {
      localStorage.setItem(cfg.storageKeys.fontSize, valid);
    } catch {
      // ignore storage quota errors
    }
    document.querySelectorAll('[data-font-btn]').forEach((btn) => {
      const active = btn.getAttribute('data-font-btn') === valid;
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-pressed', String(active));
    });
  }

  function renderHeader(activePageId) {
    const mount = document.getElementById('site-header-mount');
    if (!mount) return;

    const navLinks = cfg.navItems
      .map((item) => {
        const active = item.id === activePageId ? ' is-active' : '';
        return `<a class="nav-link${active}" href="${item.href}">${escapeHtml(item.label)}</a>`;
      })
      .join('');

    mount.innerHTML = `
      <a class="skip-link" href="#main-content">跳至主要內容</a>
      <header class="site-header no-print">
        <div class="container header-inner">
          <a class="brand" href="index.html" aria-label="${escapeHtml(cfg.org.name)}首頁">
            <div class="brand-mark" aria-hidden="true">
              <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                <path d="M12 22v-9"/>
                <path d="M12 13c-3.5 0-6-2.5-6-6a6 6 0 0 1 12 0c0 3.5-2.5 6-6 6Z"/>
                <path d="M9 17h6"/>
              </svg>
            </div>
            <div>
              <div class="brand-title">${escapeHtml(cfg.org.shortName)}</div>
              <div class="brand-sub">TPDA・tpda.org.tw</div>
            </div>
          </a>

          <nav class="desktop-nav" aria-label="主導覽選單">${navLinks}</nav>

          <div class="header-actions">
            <div class="font-switcher" role="group" aria-label="字體大小切換">
              <button type="button" class="font-btn" data-font-btn="normal" title="標準字體">標準</button>
              <button type="button" class="font-btn" data-font-btn="large" title="大字體">大字</button>
              <button type="button" class="font-btn" data-font-btn="xlarge" title="特大字體">特大</button>
            </div>
            <span id="tpda-cloud-status" class="cloud-pill is-offline" title="Google Apps Script 雲端連線狀態">
              <span class="cloud-dot" aria-hidden="true"></span><span>檢查中</span>
            </span>
            <button type="button" id="tpda-menu-toggle" class="menu-toggle" aria-expanded="false" aria-controls="tpda-mobile-drawer" aria-label="開啟導覽選單">
              選單
            </button>
          </div>
        </div>
        <div id="tpda-mobile-drawer" class="mobile-drawer">
          <div class="container">
            <div class="mobile-drawer-links">${navLinks}</div>
          </div>
        </div>
      </header>
    `;

    // Bind font switcher
    mount.querySelectorAll('[data-font-btn]').forEach((btn) => {
      btn.addEventListener('click', () => {
        applyFontSize(btn.getAttribute('data-font-btn'));
        toast('已調整全站閱讀字體大小');
      });
    });

    // Bind mobile menu
    const toggle = document.getElementById('tpda-menu-toggle');
    const drawer = document.getElementById('tpda-mobile-drawer');
    if (toggle && drawer) {
      toggle.addEventListener('click', () => {
        const open = drawer.classList.toggle('is-open');
        toggle.setAttribute('aria-expanded', String(open));
        toggle.textContent = open ? '關閉' : '選單';
      });
      drawer.querySelectorAll('a').forEach((link) => {
        link.addEventListener('click', () => {
          drawer.classList.remove('is-open');
          toggle.setAttribute('aria-expanded', 'false');
          toggle.textContent = '選單';
        });
      });
    }

    const savedFont = localStorage.getItem(cfg.storageKeys.fontSize) || 'normal';
    applyFontSize(savedFont);
  }

  function renderFooter() {
    const mount = document.getElementById('site-footer-mount');
    if (!mount) return;
    const o = cfg.org;

    mount.innerHTML = `
      <footer class="site-footer no-print">
        <div class="container">
          <div class="footer-grid">
            <div>
              <h3 class="footer-title">${escapeHtml(o.name)}</h3>
              <p style="margin:0 0 0.75rem; font-size:0.92rem;">
                我們是一群彼此扶持的帕友與家屬，致力推動醫療權益倡議、復健運動推廣與急難生活支持，讓每位病友「慢，但不停」。
              </p>
              <div style="font-size:0.86rem; opacity:0.86;">
                <div>統一編號：${escapeHtml(o.taxId)}｜立案字號：${escapeHtml(o.registrationNo)}</div>
                <div>好人幫志工隊核備：${escapeHtml(o.volunteerPermitNo)}</div>
                <div>會址：${escapeHtml(o.address)}</div>
              </div>
            </div>

            <div>
              <h3 class="footer-title">常用服務入口</h3>
              <ul class="footer-list">
                <li><a href="index.html#checkin">每日活力打卡與分區健走團</a></li>
                <li><a href="index.html#toolkit">居家練功房四大日常復健工具</a></li>
                <li><a href="index.html#sos-card">SOS 外出友善協助卡</a></li>
                <li><a href="events.html">近期活動線上報名中心</a></li>
                <li><a href="volunteer.html">好人幫志工排班與時數證明</a></li>
                <li><a href="finance.html">捐款回報、電子收據與支出憑證</a></li>
              </ul>
            </div>

            <div>
              <h3 class="footer-title">愛心支持與聯絡</h3>
              <ul class="footer-list">
                <li>官方網站：${escapeHtml(o.domain)}</li>
                <li>聯絡電話：<a href="tel:0229878474">${escapeHtml(o.phone || '(02) 2987-8474')}</a></li>
                <li>聯絡信箱：<a href="mailto:${escapeHtml(o.email)}">${escapeHtml(o.email)}</a></li>
                <li>匯款銀行：${escapeHtml(o.bank.bankName)}（代碼 ${escapeHtml(o.bank.bankCode)}）</li>
                <li>匯款帳號：<span class="mono">${escapeHtml(o.bank.account)}</span></li>
                <li>電子發票愛心碼：<strong>${escapeHtml(o.loveCode)}</strong></li>
              </ul>
            </div>
          </div>

          <div class="footer-bottom">
            <span>© 2026 ${escapeHtml(o.name)} 版權所有</span>
            <span>專為帕友與家屬設計之無障礙大字版官網（tpda.org.tw）</span>
          </div>
        </div>
      </footer>
    `;
  }

  function openModal({ title, bodyHtml, footerHtml = '' }) {
    let backdrop = document.getElementById('tpda-modal');
    if (!backdrop) {
      backdrop = document.createElement('div');
      backdrop.id = 'tpda-modal';
      backdrop.className = 'modal-backdrop no-print';
      backdrop.setAttribute('role', 'dialog');
      backdrop.setAttribute('aria-modal', 'true');
      backdrop.innerHTML = `
        <div class="modal-dialog">
          <div class="modal-head">
            <h3 id="tpda-modal-title" class="modal-title"></h3>
            <button type="button" id="tpda-modal-close" class="btn btn-soft btn-sm" aria-label="關閉視窗">關閉 ✕</button>
          </div>
          <div id="tpda-modal-body"></div>
          <div id="tpda-modal-footer" class="row-wrap" style="margin-top:1.25rem; justify-content:flex-end;"></div>
        </div>
      `;
      document.body.appendChild(backdrop);

      backdrop.addEventListener('click', (e) => {
        if (e.target === backdrop) closeModal();
      });
      document.getElementById('tpda-modal-close').addEventListener('click', closeModal);
      document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape') closeModal();
      });
    }

    document.getElementById('tpda-modal-title').textContent = title;
    document.getElementById('tpda-modal-body').innerHTML = bodyHtml;
    const foot = document.getElementById('tpda-modal-footer');
    foot.innerHTML = footerHtml;
    foot.classList.toggle('hidden', !footerHtml);
    backdrop.classList.add('is-open');
    document.body.style.overflow = 'hidden';
  }

  function closeModal() {
    const backdrop = document.getElementById('tpda-modal');
    if (!backdrop) return;
    backdrop.classList.remove('is-open');
    document.body.style.overflow = '';
  }

  function loadJson(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : fallback;
    } catch {
      return fallback;
    }
  }

  function saveJson(key, value) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch {
      // ignore
    }
  }

  window.TPDA_UI = {
    escapeHtml,
    maskName,
    maskPhone,
    maskId,
    formatCurrency,
    toChineseAmount,
    downloadFile,
    copyText,
    toast,
    applyFontSize,
    renderHeader,
    renderFooter,
    openModal,
    closeModal,
    loadJson,
    saveJson,
  };
})();
