# 社團法人台灣帕金森病友權益促進會 (TPDA) 官方網站 (`tpda.org.tw`)

本專案為根據既有 GitHub `LCH2988/PDA` 與 Google Drive《【TPDA官網】》資料整理與改版之全新模組化官方網站，保留 100% Google Apps Script (GAS) 與 LINE LIFF 相容性，並專為帕金森病友與高齡家屬優化閱讀字體、對比度與防誤觸操作。

## 舊版主要問題與本次修復項目

1. **統一設定檔 (`js/config.js`)**：修正舊版 `index.html` 與 `home.html`／`finance.html`／`volunteer.html` 各自寫死不同 `GAS_URL` 與 `LIFF_ID` 的問題；日後更換 GAS 部署網址只需修改 `js/config.js` 一行。
2. **修正活動頁檔名拼錯**：將舊版 `envet.html` 正式整理為 `events.html`，並保留 `event.html` 自動轉址頁（含 `?event=...` 參數保留），確保 LINE 群組已發出的舊報名連結不會失效。
3. **移除重複與測試殘檔**：以清晰的分層結構（`css/`、`js/`、`assets/`）取代單一 172KB 巨型 HTML 與上百個歷史測試檔，加快手機與弱網載入速度。
4. **帕友無障礙友善介面**：
   - 全站頂部提供跨頁同步的「標準／大字／特大」字體切換。
   - 所有按鈕與分頁皆具備 `48px` 以上觸控高度與明確焦點框，降低手抖誤觸。
   - 內建純 CSS `@media print` 規則，正式收據、支出憑證黏存單與志工時數證明書皆可直接列印或另存 A4 PDF。

## 專案目錄結構

```text
tpda-website/
├── CNAME              # 自訂網域 tpda.org.tw（GitHub Pages 用）
├── index.html         # 陽光首頁（最新動態、衛教專欄、每日活力打卡、四大居家復健工具、惠子專欄、論壇、權益自檢、SOS 協助卡）
├── events.html        # 近期活動線上報名中心（支援家屬代辦與無障礙備註、遮罩清冊、CSV 匯出）
├── event.html         # 舊連結相容轉址頁（自動導向 events.html）
├── finance.html       # 捐款回報、個人電子收據查詢與 A4 列印、支出憑證黏存單產生器、管理審核後台
├── volunteer.html     # 好人幫志工排班認領、服務時數登錄、衛福部／中市衛生局 CSV 報表與時數證明書
├── css/
│   └── style.css      # 統一設計系統、無障礙大字縮放與 A4 列印樣式
├── js/
│   ├── config.js      # 唯一設定檔（GAS_URL、LIFF_ID、協會統編／銀行帳號／愛心碼）
│   ├── data.js        # 同步自 Drive《TPDA官網_版2》之預設公告、衛教、專欄、活動與健走資料
│   ├── api.js         # 統一 GAS API 通訊層與 LINE LIFF 初始化（含超時保護與離線備援）
│   ├── ui.js          # 共用頁首／頁尾、字體縮放、彈窗、Toast、個資遮罩與金額轉國字大寫
│   ├── home.js        # 首頁互動邏輯與四大復健工具（Web Audio 節拍器、音量計、手指交替、健康日誌）
│   ├── events.js      # 活動篩選、線上報名、新增活動與 CSV 匯出
│   ├── finance.js     # 捐款回報、收據查詢與 A4 套印、憑證影像預覽、管理員審核
│   └── volunteer.js   # 志工排班認領、時數登錄、合規 CSV 報表與證明書
└── assets/
    └── hero-sunlight.jpg
```

## 快速部署方式

### 方式一：部署至 GitHub Pages (`tpda.org.tw`)
1. 將本資料夾內容推送至 GitHub 儲存庫（如 `LCH2988/PDA` 的 `main` 分支，或獨立新 repo）。
2. 於 GitHub **Settings → Pages** 確認來源為 `main` 分支根目錄，並保留 `CNAME` 內容為 `tpda.org.tw`。
3. 如日後更換 Google Apps Script 部署網址，僅需編輯 `js/config.js` 中的 `api.gasUrl`。

### 方式二：本機測試預覽
```bash
python3 -m http.server 8080
```
開啟瀏覽器前往 `http://localhost:8080/` 即可完整操作所有頁面。
