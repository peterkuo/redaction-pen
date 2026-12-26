# 專案交接（redaction-pen）

> **狀態：本機已驗收提交，待 GH 發布員單線建倉與 Pages 發布**

## 目標與使用情境

- 產品：**截圖敏感資訊塗黑打碼 Redact Pen**（繁中顯示名稱：`截圖打碼筆`，Top 100 公投榜 #047）。
- 核心價值：解決手機打碼筆刷太淡容易反推、線上工具需上傳截圖的隱私風險，提供 100% 純前端本地**真像素破壞馬賽克**與**純黑／純白硬邊遮罩**，匯出 PNG/JPG 時以全新 Canvas 扁平化重編碼並剝除 EXIF/GPS/ICC 中繼資料。
- 目標裝置：全裝置（桌面 `1280×800` 雙欄工作台、手機 `390×844` 單手好按大拇指熱區 RWD，含 iOS Safari 記憶體安全保護）。

## 使用者已確認的偏好、專案例外及原因

- 使用者當次明確授權一次完成實作、自動化測試驗收、本機 Git 首次提交、填妥 18 語目錄名稱與交接文件、登記 Local 清單並釋放鎖。
- **GH 單線解耦**：本對話禁止執行 `gh repo create`、空等 `gh-throttle.mjs` 冷卻、推送 GitHub 或修改 `webApps` 公開清單，統一交由常駐窗口「**GH 發布員**」接手。
- 版號與試作標記：`version.js` 為 `v001`，頁首顯示 `v001 · Beta`（同列低調不可點擊的 `by TaiOne`）。
- 分享按鈕歸類（R053）：純個人即時隱私工具，收進「？」說明頁頂端。
- 地區分類：全球通用工具（(C) 類），不標記 `data-region`。

## 檔案分工、資料保存、版本與快取機制

- `index.html`：語意化主畫面、`?` 說明對話框（含分享、安全等級說明、偏好 JSON 備份、更新／離線／歷史版本、iOS/Android 加入主畫面引導、意見回報連結與 MIT 授權）。
- `style.css`：溫潤紙白／低彩度森林墨綠無印良品風格，保留 `env(safe-area-inset-top)` 安全留白，無 `@import` 或 `url()`。
- `app.js`：`RedactCore` 純函式像素破壞引擎（`applySolidToImageData`、`applyMosaicToImageData`、`applyBrushToImageData`、`fitSafeDimensions`、`sanitizePrefs`）與瀏覽器互動、範例截圖生成、Undo/Redo（含清除救回）、按住對照原圖、拖曳／貼上／上傳、PNG/JPG 扁平匯出、複製圖片、JSON 偏好備份。
- `locales.js`：完整 18 語系翻譯（繁中與英文格外精修，含 `ar` RTL）。
- `site.js`：Service Worker 註冊與更新檢查（`canApplyUpdate()` 保護未匯出標記）＋ GoatCounter 正式站統計（`/redaction-pen/`）。
- `sw.js` / `download.js` / `versions.js` / `manifest.webmanifest`：完整 PWA 與瀏覽器／主畫面快取隔離機制。
- `tools/directory-names.json`：已填妥全 18 語系當地顯示名稱。
- `tools/icons.mjs`：純 Node 幾何生成 `icons/app-{180,192,512}.png`。
- 資料保存：`localStorage` 僅存語言（`redaction-pen.language`）與工具偏好（`redaction-pen.prefs`），**絕不儲存任何圖片資料**。

## 單檔離線版產生與驗收、授權和素材來源

- 離線單檔：`offline.html`（由 `node tools/prepare-preview.mjs` 產生），含完整 inline CSS/JS/MIT 授權，排除 `site.js`、`download.js`、`versions.js` 與所有外部資源（僅保留白名單 `feedback` 連結）。
- 權利紀錄：見 [docs/RIGHTS.md](RIGHTS.md)；授權為 MIT License（`© 2026 TaiOne`）。

## 本次更新的通用偏好與範本同步狀態

- 以 `webapp-kit` 最新範本建立（含 `.webapp-kit` 基準與 `docs/WEBAPP-RULES.md` 快照）。
- `tools/verify.mjs` 已依實際需求調整 `canApplyUpdate` 測試並新增無重複 `id` 與 `RedactCore` 真像素破壞單元測試。

## 共用 webApps.html 與 GitHub 公開 webApps 目錄各自的登記及驗收狀態

- Local 測試清單（`webapp-kit/webApps.html`）：**將於收尾前執行 `catalog.mjs --add redaction-pen` 與 `--refresh` 登記完成**。
- GitHub 公開目錄（`webApps`）：**未登記（待 GH 發布員單線建倉、Pages 啟用後投遞 `directory-queue`）**。
- `tools/directory-names.json`：已填妥 18 語系並通過 `validateDirectoryNames`。

## 本機預覽、測試、建置及發布指令

```powershell
node tools/icons.mjs
node tools/prepare-preview.mjs
node --test tools/verify.mjs
node tools/preview.mjs
```

- 區網手機預覽與 QR Code 請透過 `webapp-kit` Local 測試清單（`http://<LAN-IP>:4417/redaction-pen/`）開啟。

## GitHub 儲存庫、分支、Pages 來源、正式網址

- **預計儲存庫**：`peterkuo/redaction-pen`（公開，**尚未建立**）
- **本機分支**：`main`（已完成本機首次提交，無 `origin` 遠端）
- **預計 Pages 來源**：`main` 分支根目錄
- **預計正式網址**：`https://peterkuo.github.io/redaction-pen/`
- **預計 GoatCounter 統計路徑**：`/redaction-pen/`（端點 `https://taione.goatcounter.com/count`）
- **建議英文 About**：`True pixel-destroying blackout and mosaic redaction for screenshots — 100% local in your browser, zero uploads, offline-ready.`

## 如何查核線上版本與本機待發布內容

- 線上尚未發布；待 **GH 發布員** 建倉推送 `main`、啟用 GitHub Pages 並驗收 `version.js`、`offline.html`、`/redaction-pen/` 畫面版號 `v001 · Beta` 與 `history/index.json`（`[]`）。

## 統計、搜尋驗證及索引狀態

- GoatCounter：程式已接入（限定 `https://peterkuo.github.io/redaction-pen/`），尚未上線送出。
- Google Search Console / Sitemap：待正式發布後依 R044 同步。

## 已測項目與結果、實機待測項目

- **已通過自動化測試**：
  - `node --check` 全部 `.js` 與 `tools/icons.mjs` 語法零錯。
  - `node --test tools/verify.mjs`：21/21 PASS（18 語系完整性、`directory-names.json`、`offline.html` 與 CSP/history 隔離、GoatCounter 隱私隔離、SW 快取、無孤兒/重複 `id`、`RedactCore` 純黑/馬賽克/硬邊畫筆/安全降採樣/偏好清理）。
  - `stability-lint redaction-pen`：0 error(s), 0 warn(s)。
  - `stability-smoke redaction-pen`：5/5 gates PASS。
  - 無頭瀏覽器 CDP E2E：桌面 `1280×800` 與手機 `390×844` 無水平溢位、主下載按鈕首屏可見、全部可見控制項通過 Hit-Test 且手機 ≥44px、真像素覆寫（純黑/馬賽克/硬邊粗筆）、按住對照原圖、Undo/Redo/Clear+Undo 救回、`?` 說明與回報連結、`en`/`de`/`ar` RTL 不爆版、`file://` `offline.html` 直開正常、0 `console.error`/`pageerror`。
- **實機待測項目**（上線前／轉正式版前）：
  - iPhone / iPad Safari 加入主畫面、相片選擇器載入高解析截圖與長按儲存已打碼圖片、剪貼簿貼上與複製圖片。
  - Android Chrome 加入主畫面、下載與離線開啟。
  - Beta 轉正式版前依規範執行 5 角色黑盒假人驗貨（Persona QA）。

## 已知限制與下一步

- 下一步：由常駐窗口「**GH 發布員**」接手單線建倉 `peterkuo/redaction-pen`、推送 `main`、啟用 Pages、線上驗收並投遞 `directory-queue`（建議公開清單簡介草稿：「純本機截圖塗黑與真馬賽克打碼，零上傳、自動剝除 EXIF，徹底杜絕文字反推還原。」）。
- 若日後需要，可再視使用者回饋補強「壓平目前畫布（不可再對照原圖）」與「多張批次打碼」。

## GitHub 發布紀錄（GH 發布員）
- **發布時間**：2026-12-26T13:12:43.613Z
- **GitHub 儲存庫**：https://github.com/peterkuo/redaction-pen（Public，分支 `main`）
- **Pages 來源**：`main` 根目錄（`/`）
- **正式網址**：https://peterkuo.github.io/redaction-pen/
- **發布版號**：v001
- **公關佇列**：已透過 `publish-app.mjs redaction-pen --sync --queue` 投遞至 `webApps` 待合批收錄。
