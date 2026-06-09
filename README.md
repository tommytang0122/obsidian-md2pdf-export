# md2pdf — Obsidian 資料夾轉單一 PDF（保留跳頁連結 + 書籤）

把一個 Obsidian 資料夾（內含多個 `.md`）或單一 `.md` 檔，合併成**一份 PDF**，並保留：
- `[[筆記名稱]]` → PDF 內部跳頁連結
- 開頭可點目錄（藍字 + 底線）
- PDF 書籤大綱（左側導覽）
- 中文字型、內嵌圖片、表格

## 需求環境
- **Windows + WSL（Ubuntu 等）** — 腳本用 `wslpath` 與 Windows 路徑
- **Windows 端安裝 Google Chrome 或 Microsoft Edge**（負責列印 PDF，自帶中文字型）
- WSL 內：**Node.js** 與 **Python 3**

> macOS / 純 Linux 不適用（依賴 Windows Chrome 與 wslpath）。

## 安裝（第一次）
```bash
./setup.sh
```
（或直接跑 `run.sh`，第一次會自動安裝 markdown-it 與 pypdf）

## 使用
```bash
# 整個資料夾（所有 *.md）→ output/<資料夾名>.pdf
./run.sh "/mnt/c/Users/你/Documents/MyVault/某資料夾"

# Windows 路徑也可以
./run.sh "C:\Users\你\Documents\MyVault\某資料夾"

# 單一檔案 + 自訂輸出
./run.sh ../某筆記.md  output/我的筆記.pdf
```
輸出預設放在 `output/`。

## 進階
- 換瀏覽器：`CHROME_BIN="/mnt/c/.../msedge.exe" ./run.sh <src>`
- 自訂排序：`LEAD="導讀筆記" HUB="目錄筆記" ./run.sh <src>`
  - 未指定時：`LEAD` 自動選名稱含 綜覽/總覽/overview/index/readme 的筆記放最前；`HUB` 自動選對外連結最多的筆記，依其連結順序串接

## 檔案說明
| 檔案 | 用途 |
|---|---|
| `run.sh` | 主流程：build → Chrome 列印 → 加書籤 |
| `setup.sh` | 安裝相依套件 |
| `build.js` | md → combined.html（轉 wikilink/圖片、排序、注入定位標記） |
| `add_bookmarks.py` | 用 pypdf 依標記寫入 PDF 書籤 |
| `output/` | 產出的 PDF |
