/**
 * 台灣帕金森病友權益促進會 (TPDA) — 統一雲端 API 與 LINE LIFF 通訊模組
 * 100% 相容現有 Google Apps Script Web App 端點，支援超時防護與離線降級備援。
 */
(function () {
  const cfg = window.TPDA_CONFIG;

  const state = {
    gasOnline: false,
    lineLoggedIn: false,
    lineAccessToken: '',
    userProfile: null,
  };

  function isGasConfigured() {
    const url = cfg?.api?.gasUrl || '';
    return url.startsWith('https://script.google.com/macros/s/') && !url.includes('YOUR_GOOGLE');
  }

  async function fetchWithTimeout(url, options = {}) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), cfg.api.timeoutMs || 12000);
    try {
      const res = await fetch(url, { ...options, signal: controller.signal });
      const text = await res.text();
      try {
        return JSON.parse(text);
      } catch {
        return { ok: res.ok, raw: text };
      }
    } finally {
      clearTimeout(timer);
    }
  }

  async function gasGet(params = {}) {
    if (!isGasConfigured()) {
      return { ok: false, offline: true, reason: 'GAS_NOT_CONFIGURED' };
    }
    try {
      const qs = new URLSearchParams(params).toString();
      const sep = cfg.api.gasUrl.includes('?') ? '&' : '?';
      const data = await fetchWithTimeout(`${cfg.api.gasUrl}${qs ? sep + qs : ''}`, {
        method: 'GET',
        mode: 'cors',
      });
      state.gasOnline = true;
      updateStatusBadge(true);
      return data;
    } catch (err) {
      updateStatusBadge(false);
      return { ok: false, offline: true, error: String(err) };
    }
  }

  async function gasPost(payload = {}) {
    if (!isGasConfigured()) {
      return { ok: false, offline: true, reason: 'GAS_NOT_CONFIGURED' };
    }
    try {
      const body = JSON.stringify({
        ...payload,
        accessToken: payload.accessToken || state.lineAccessToken || '',
      });
      // 使用 text/plain 避免 Google Apps Script CORS preflight 失敗
      const data = await fetchWithTimeout(cfg.api.gasUrl, {
        method: 'POST',
        mode: 'cors',
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body,
      });
      state.gasOnline = true;
      updateStatusBadge(true);
      return data;
    } catch (err) {
      updateStatusBadge(false);
      return { ok: false, offline: true, error: String(err) };
    }
  }

  function updateStatusBadge(online) {
    const el = document.getElementById('tpda-cloud-status');
    if (!el) return;
    el.classList.toggle('is-offline', !online);
    el.innerHTML = online
      ? '<span class="cloud-dot" aria-hidden="true"></span><span>雲端已連線</span>'
      : '<span class="cloud-dot" aria-hidden="true"></span><span>本機模式</span>';
  }

  async function initLineLiff() {
    if (typeof window.liff === 'undefined' || !cfg.api.liffId) {
      return { available: false };
    }
    try {
      await window.liff.init({ liffId: cfg.api.liffId });
      if (window.liff.isLoggedIn()) {
        state.lineLoggedIn = true;
        state.lineAccessToken = window.liff.getAccessToken() || '';
        try {
          state.userProfile = await window.liff.getProfile();
        } catch {
          state.userProfile = null;
        }
        gasPost({ action: 'authUser', accessToken: state.lineAccessToken }).catch(() => {});
        renderLineUserBadge();
      }
      return { available: true, loggedIn: state.lineLoggedIn, profile: state.userProfile };
    } catch {
      return { available: false };
    }
  }

  function triggerLineLogin() {
    if (typeof window.liff !== 'undefined' && cfg.api.liffId) {
      try {
        if (!window.liff.isLoggedIn()) {
          window.liff.login({ redirectUri: window.location.href });
          return;
        }
        window.TPDA_UI?.toast(`已使用 LINE 登入：${state.userProfile?.displayName || '會員'}`);
        return;
      } catch {
        // Fallback below
      }
    }
    window.TPDA_UI?.toast('目前為一般瀏覽器模式，您可直接填寫姓名與電話使用所有功能。');
  }

  function renderLineUserBadge() {
    const btn = document.getElementById('tpda-line-btn');
    if (!btn || !state.userProfile) return;
    btn.textContent = `LINE：${state.userProfile.displayName}`;
  }

  window.TPDA_API = {
    state,
    gasGet,
    gasPost,
    initLineLiff,
    triggerLineLogin,
    updateStatusBadge,
  };
})();
