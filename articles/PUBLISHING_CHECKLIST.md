# 官網深度評測文章發布防呆檢核規範（從 Google Docs 轉置）

> **立規背景**：2026-12-09 發布《Joie i-Pivot 360 vs. Joie stages》時，因直接套用 `gdocs readonly list-images` 的回傳順序（Google Docs API 依 `Object ID` 雜湊／字母序回傳，**非正文閱讀順序**）且未逐張目視核對，導致全篇三張圖片與 `og:image` 全部錯位。本規範為往後所有文章上架之強制防線。

## 強制四步驟（缺一不可）

1. **禁止依 `list-images` 順序命名圖片**
   - 嚴禁假設 `gdocs readonly list-images` 第 1、2、3 筆等於文章的圖 1、圖 2、圖 3。
   - **唯一權威來源**：必須先執行 `gdocs readonly dump-body <DOC_ID>`，依正文段落 `startIndex` 由小到大抽出每個 `inlineObjectId` 及其前後相鄰標題／段落文字，建立「正文位置 ↔ `Object ID` ↔ 目標檔名」一對一對照表。

2. **內容 100% 忠於核准版 Google Docs**
   - 除移除文末「Threads 導流短文草稿」區塊外，所有標題、段落、規格表、圖片順序與放置位置必須與擁有者核准之 Google Docs 100% 一致，不得自行改動圖片落點或順序。

3. **開 PR 前強制逐張目視核對（`view_file`）**
   - 將所有圖片寫入 `articles/images/` 後，必須逐張以 `view_file` 開啟最終圖片檔，親眼確認：
     - 圖檔畫面主標文字與對應 `<figure>` 的 `alt`／`<figcaption>` 100% 吻合；
     - `og:image` 指向確實是「雙雄對決首圖（`-hero.jpg`）」，而非文末圖卡或內文圖。

4. **PR 說明欄必附「圖位核對表」**
   - 每張文章發布或改圖 PR 的說明欄，皆須附上如下對照表作為驗收證據：

   | 正文順序 | Google Docs `startIndex` & `Object ID` | 放置章節（前文標題） | 官網檔名 | 目視確認畫面主標 |
   |---|---|---|---|---|
   | 圖 1 | `[index]` / `kix.xxx` | 引言後（同時為 `og:image`） | `...-hero.jpg` | （填入目視看到的標題） |
   | 圖 2 | `[index]` / `kix.yyy` | 第 1 節後 | `...-usage.jpg` | （填入目視看到的標題） |
   | 圖 3 | `[index]` / `kix.zzz` | 總結後 | `...-cost.jpg` | （填入目視看到的標題） |
