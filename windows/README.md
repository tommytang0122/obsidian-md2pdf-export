# md2pdf — Obsidian 資料夾轉單一 PDF

把一個 Obsidian 資料夾（裡面多個 `.md` 筆記）合併成**一份 PDF**，並保留：

- `[[筆記名稱]]` 內部連結 → 在 PDF 裡可點擊跳到該頁
- 開頭可點目錄
- 左側書籤大綱（導覽用）
- 中文字型、內嵌圖片、表格

> 不會修改你原本的筆記，只會「讀取」。

## 事前需求

1. Windows 10 / 11（64 位元）
2. 電腦已安裝 **Google Chrome** 或 **Microsoft Edge**（Edge 為 Windows 內建，通常不必另裝）

不需要安裝 Node.js 或任何其他東西——`md2pdf.exe` 已包好。

## 使用方法（三選一）

**方法 A — 最簡單：拖放**
把要轉的「資料夾」用滑鼠拖到 `md2pdf.exe` 圖示上放開。完成後 PDF 出現在 exe 旁的 `output\` 資料夾。

**方法 B — 命令列**
在資料夾網址列輸入 `cmd` 按 Enter（或開 PowerShell），然後：
```
md2pdf.exe "C:\路徑\你的資料夾"
```

**方法 C — 指定輸出檔名**
```
md2pdf.exe "C:\路徑\你的資料夾" "D:\想存的位置\檔名.pdf"
```

也可只轉單一筆記：把 `.md` 檔拖上去，或 `md2pdf.exe "C:\路徑\某筆記.md"`。

## 結果在哪裡

預設輸出到 exe 同層的 `output\<資料夾名>.pdf`（`output` 不存在會自動建立）。

## 第一次執行可能遇到的提示（正常現象）

- **「Windows 已保護您的電腦 / Windows protected your PC」**
  → 點「其他資訊 (More info)」→「仍要執行 (Run anyway)」。
  原因：這支 exe 沒有購買數位簽章，並非有問題。
- **防毒軟體誤判 / 攔截**
  → 這類自製打包 exe 偶爾被誤報，請在防毒軟體中允許/放行。

## 疑難排解

- **找不到瀏覽器（No Chrome/Edge found）**
  → 安裝 Google Chrome；或若 Chrome 在特殊位置，先設定後再執行：
  ```
  set CHROME_BIN=C:\你的路徑\chrome.exe
  ```
- **圖片沒出現** → 確認圖片（如 `Pasted image xxxx.png`）和 `.md` 在**同一資料夾**。
- **自訂筆記排序** → 預設：名稱含「綜覽/總覽/index」的筆記排最前，其餘依「對外連結最多」的樞紐筆記順序串接。要手動指定可先設環境變數（名稱不含 `.md`）：
  ```
  set LEAD=導讀筆記的名稱
  set HUB=目錄筆記的名稱
  ```

## 限制

- 僅支援 Windows 64 位元
- 需要系統已安裝 Chrome 或 Edge
- 只讀取筆記，不會更動你的 Obsidian vault
