# redaction-pen 專案規則

此為獨立的 GitHub Pages 靜態 Web App：**截圖打碼筆（Redact Pen）**，位於 `C:\projects\webApp\redaction-pen`。
先讀共用庫 `../webapp-kit/AGENTS.md` 及其共用章節（`design.md`、`languages.md`、`legal.md`、`publishing.md`）；無法存取時讀 [docs/WEBAPP-RULES.md](docs/WEBAPP-RULES.md)。一律使用繁體中文（台灣）溝通。

## 開工順序

1. 在 `../webapp-kit` 執行 `node tools/audit.mjs changes redaction-pen`（登記後）或依原文人工核對。
2. 讀本專案的 `README.md`、`docs/HANDOFF.md`、`docs/KNOWLEDGE.md`（先讀第一、二層且不擅改真人原話與憲法）、`docs/RIGHTS.md` 與 Git 狀態。
3. 寫入前先取得專案鎖：`node ../webapp-kit/tools/lock.mjs acquire redaction-pen <owner> "<summary>"`。

## 產品定位與不可妥協原則

- **類別**：全球通用隱私工具（Top 100 公投榜 #047，不標記 `data-region`）。
- **核心價值**：100% 純前端本地處理、零上傳、真像素破壞馬賽克與純黑遮罩（非半透明疊層／非可逆模糊），匯出時重新編碼並自動剝除 EXIF/GPS/ICC 中繼資料。
- **體驗紅線**：
  - 零後端、免登入、零廣告、零外部 CDN、無 40MB+ AI 模型、無 COOP/COEP 依賴。
  - 開箱即有虛構範例截圖可直接拖曳打碼。
  - iOS Safari 記憶體安全保護：`MAX_DIM = 2800` / `MAX_PIXELS = 6_000_000` 自動等比例降採樣；Undo 採操作指令陣列而非整張 ImageData 快照。
  - 頁首版號維持 `v001 · Beta`（`version.js` 維持嚴格格式 `const RELEASE = 'v001';`），同列低調顯示不可點擊的 `by TaiOne`。
  - 分享按鈕依 R053 收進「？」說明頁頂端。

## 開發與驗收指令

```powershell
node tools/icons.mjs              # 重建專屬 PNG 圖示（180/192/512）
node tools/prepare-preview.mjs    # 準備版號並重建 offline.html
node --test tools/verify.mjs      # 靜態規則、離線檔與像素破壞單元測試
node tools/preview.mjs            # 本機預覽（http://127.0.0.1:4173）
```

## 發布與交接規範

- 嚴守新 App 首發 **GH 單線解耦** 規範：本專案首次建倉、遠端推送、啟用 Pages 與投遞 `directory-queue` 統一由常駐窗口「**GH 發布員**」排隊執行。
- 日常修改後先在「預覽先編號」下確認 `version.js` 與 `offline.html` 同步，再跑 `verify.mjs` 與無頭瀏覽器驗證。
