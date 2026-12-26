/**
 * 台灣帕金森病友權益促進會 (TPDA) — 全站唯一設定檔
 * 所有頁面共用此設定；日後若更換 GAS 部署網址、LINE LIFF ID 或協會資訊，僅需修改此檔案。
 */
window.TPDA_CONFIG = Object.freeze({
  org: {
    name: '社團法人台灣帕金森病友權益促進會',
    shortName: '台灣帕金森病友權益促進會',
    abbr: 'TPDA',
    slogan: '慢，但不停。今天，一起走出家門，擁抱陽光！',
    domain: 'tpda.org.tw',
    url: 'https://tpda.org.tw',
    taxId: '85202581',
    registrationNo: '台內團字第 1080027359 號',
    volunteerPermitNo: '中市衛企字第 1150022440 號',
    address: '新北市三重區中正北路 518 號 8 樓',
    phone: '(02) 2987-8474',
    email: 'tpda20190121@gmail.com',
    bank: {
      bankName: '第一銀行 三重埔分行',
      bankCode: '007',
      account: '211-1015-0402',
      holder: '社團法人台灣帕金森病友權益促進會',
    },
    loveCode: '8730',
    fees: {
      entry: 500,
      annual: 1000,
    },
    seals: {
      officialEmblem: 'assets/seals/seal-official-emblem.png',
      orgSquare: 'assets/seals/seal-org-square.png',
      receipt: 'assets/seals/seal-receipt.png',
      chairSign: 'assets/seals/seal-chair-sign.png',
      chairSquare: 'assets/seals/seal-chair-square.png',
      handlerWang: 'assets/seals/seal-handler-wang.png',
      wangSquare: 'assets/seals/seal-wang-square.png',
      accountantHsiao: 'assets/seals/seal-accountant-hsiao.png',
      hsiaoSquare: 'assets/seals/seal-hsiao-square.png',
    },
  },
  api: {
    // 2026-12-24 統一版 Google Apps Script Web App 端點（整合首頁、活動、財務、志工）
    gasUrl:
      'https://script.google.com/macros/s/AKfycbwMgSywEbi-dSXymuj_7P-BTHkZkvPAKeRPlRbc5AtoPt8NlEjq2NWtL9Oq4rjJVF51/exec',
    liffId: '2009456572-EflpADae',
    timeoutMs: 12000,
  },
  storageKeys: {
    fontSize: 'tpda_font_scale_v2',
    state: 'tpda_portal_state_v2',
    checkin: 'tpda_checkin_meta_v2',
    healthLogs: 'tpda_health_logs_v2',
    events: 'tpda_events_state_v2',
    volunteer: 'tpda_volunteer_state_v2',
    adminSession: 'tpda_admin_passcode_v2',
  },
  navItems: [
    { id: 'home', label: '陽光首頁', href: 'index.html' },
    { id: 'news', label: '最新與衛教', href: 'index.html#news-edu' },
    { id: 'toolkit', label: '居家練功房', href: 'index.html#toolkit' },
    { id: 'events', label: '活動報名', href: 'events.html' },
    { id: 'volunteer', label: '好人幫志工', href: 'volunteer.html' },
    { id: 'finance', label: '捐款與憑證', href: 'finance.html' },
  ],
});
