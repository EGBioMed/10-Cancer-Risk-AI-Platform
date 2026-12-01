# 流程 B（免費版）改寫操作手冊

| 項目 | 內容 |
|---|---|
| 對象 | 實際在 Power Automate 編輯器裡操作的人 |
| 前置閱讀 | [`PIPELINE_READ_FIRST.md`](PIPELINE_READ_FIRST.md)，特別是第 4 節的檢查表 |
| 設計依據 | [`FREEMIUM_SPEC.md`](FREEMIUM_SPEC.md) 第 7 節 |
| 撰寫日期 | 2026-09-17 |

---

## 0. 三條規則，先讀

**一、流程 A 絕對不要打開。** 不是「不要存檔」，是連編輯器都不要進。Power Automate 沒有草稿狀態，誤觸一個欄位再按儲存就直接對線上生效，而流程 A 服務的是華康、Numia、Myrostar、Garmin 全部的付費客戶。

**二、流程 B 全程保持關閉**，直到最後一步驗證完才開。

**三、先改名，再動手。** 兩條流程現在長得一模一樣，混淆的代價極高。進 Power Automate 把名稱改成能一眼分辨的：

| 原本 | 改成 |
|---|---|
| EGAI - 癌症風險評估自動化 | `EGAI-A 廠商推廣版（勿動）` |
| （複製出來那條） | `EGAI-B 免費版` |

改名不影響觸發 URL。

---

## 1. 記下流程 B 的觸發 URL

打開流程 B → 點第一個動作（HTTP 觸發程序）→ 複製「HTTP POST URL」。

**這條 URL 與流程 A 的不同**，是整個分流的關鍵。之後要填進 Render 的 `POWER_AUTOMATE_WEBHOOK_URL_PUBLIC`。

先存到你的密碼 txt，標註 `POWER_AUTOMATE_WEBHOOK_URL_PUBLIC`。

> ⚠️ **現在還不要填進 Render。** 填了之後公開代碼的送件就會進到還沒改完的流程 B。留到第 6 步。

---

## 2. 貼上流程 B 的觸發 schema

流程 B 要多收三個欄位（`delivery_mode` / `report_ticket` / `grant_id`），而流程 A 的 schema 是 `additionalProperties: false`，多一個欄位就會整批拒收——所以兩條線用兩份 schema。

檔案已經產好：

```
contracts/power-automate/deployed-flow-trigger-public.schema.json
```

**貼進流程 B 的兩個地方**（與既有的手動同步流程相同）：

1. HTTP 觸發程序的「要求本文 JSON 結構描述」
2. 「剖析 JSON」動作的「結構描述」

> 流程 A 的 schema **不要動**。它收到的 payload 逐位元組沒變，所以完全不需要重貼。

---

## 3. 新增「儲存模型結果」動作

### 3.1 位置

插在呼叫 `/predict` 的那個 HTTP 動作**之後**，`/generate_report` 那個之前。

> `PIPELINE_READ_FIRST` 第 3 節：兩個 HTTP 動作分別叫 `HTTP`（`/predict`）與 `HTTP 1`（`/generate_report`），**名稱極像、很容易改錯**。動手前先各點開一次確認端點。

### 3.2 動作設定

新增一個 HTTP 動作，**命名為 `HTTP - 儲存模型結果`**（不要留 `HTTP 2` 這種預設名）。

| 欄位 | 值 |
|---|---|
| 方法 | `POST` |
| URI | `<資料 API 網址>/api/reports/result` ← 見下方 ⚠️ |
| 標頭 1 | `Content-Type` : `application/json` |
| 標頭 2 | `x-egbiomed-report-result-key` : （你設在 Azure 的 `REPORT_RESULT_API_KEY`） |

> ⚠️ **不要從 App Service 的名稱推斷網址。** Azure 的預設網域通常帶一段後綴（`egbiomed-ai-data-api-<suffix>.azurewebsites.net`，見 [`ACCESS_GATE.md`](ACCESS_GATE.md) 的環境變數表），而 Kudu 儀表板上顯示的是**應用程式名稱**，不是主機名稱。照名稱拼出來的網址會解析失敗，流程回報 `UnresolvableHostName`（2026-09-17 實際踩過）。
>
> 正確的值直接取自 Render 的 **`AZURE_ACCESS_GATE_API_BASE_URL`** —— 閘門每天都在用它，確定可通。
>
> 這個錯誤沒有更早被發現，是因為第 4 步的冒煙測試是在容器內用 `localhost:$PORT` 跑的，從來沒有走過對外主機名稱。

### 3.3 本文

每一個欄位都有實測依據（見 3.4），直接用這份：

```json
{
  "record_id": "@{body('剖析_JSON')?['contact_row']?['record_id']}",
  "model_version": "rules-@{body('HTTP')?['rule_engine_version']}/features-@{triggerBody()?['feature_schema_version']}",
  "risk_score": @{body('HTTP')?['risk_score_pct']},
  "risk_band": "@{body('HTTP')?['final_risk_level']}",
  "top_cancer_label": "@{first(body('HTTP')?['cancer_risks'])?['cancer']}",
  "prediction": @{body('HTTP')},
  "feature_row": @{coalesce(body('剖析_JSON')?['ai_api_feature_row'], body('剖析_JSON')?['excel_row'])}
}
```

> 🔔 **已經建好這個動作的人**：`feature_row` 是 2026-09-18 才加的一行，請回去補上（連同 `"prediction"` 那行結尾的逗號）。缺了它，這筆評估**日後無法產出付費報告**——購買端點會擋下來並回 409，而且**送件當下看不出任何異常**：免費信照常寄出，要等到有人付款才會發現。
>
> ⚠️ **上面的 `HTTP` 是動作名稱，不是固定字串。** 把 `/predict` 那個動作改名（例如 `HTTP_AI_predict`，比預設的 `HTTP` / `HTTP 1` 清楚得多）之後，本文裡每一處 `body('HTTP')` 都要跟著改成新名字。`剖析_JSON` 同理。
>
> 補完之後**務必實際送一筆並查回來確認**——本文裡有那行、跟資料庫真的收到值，是兩件事。查法見第 6 步。

逐欄說明：

- **`record_id`** — `contact_row.record_id` 由平台在覆寫過 `record_id` 之後才組出來，所以它就是那筆評估的正式 UUID（`server.js` 的 `buildContactRow`）。實測確認格式如 `327385fd-423b-4e23-a936-e46bcca1962e`。`ai_api_feature_row` 與 `excel_row` 裡是同一個值。
- **`model_version`** — 複合值，誠實記錄「規則層版本」與「特徵合約版本」這兩個真的拿得到的東西。不寫成單一 `v19.12`，因為那是規則層版本，會讓人誤以為是模型版本。等模型 API 回傳真正的版本號後再簡化（見 3.4）。
- **`risk_score`** — 用 `risk_score_pct`（`55.6`），**不要**用 `risk_score`（`0.556`）。存的必須是使用者在信裡看到的那個數字，否則客服比對時會對不上。**這一行不加引號**（是數字）。
- **`risk_band`** — 見 3.4 末尾的已知不一致，那一項要先決定。
- **`top_cancer_label`** — 從結構化陣列取第一筆，**不必解析文字**。
- **`prediction`** — 整包回應原樣存入，不挑欄位。資料庫那一欄是 JSON blob，形狀隨模型版本變動，整包存下來最不會漏。**這一行不加引號**（是物件）；加了會存成字串。
- **`feature_row`** — 產生這筆預測的**輸入**。付費報告要靠它才產得出來，理由見下方。**這一行同樣不加引號。**

#### 為什麼要連輸入一起存

`/generate_report` 吃的是特徵列、回傳 Word 檔，**它自己會重跑一次模型**——那個 API 沒有「拿現成的預測結果去排版」的介面（2026-09-18 實測）。所以流程 C 光有 `prediction` 是產不出報告的，它需要當初餵給模型的那一份輸入。

三個細節都是刻意的：

- **用 `coalesce(ai_api_feature_row, excel_row)`**，與 `/predict` 那個動作的本文**同一個運算式**。`ai_api_feature_row` 缺席時 `/predict` 拿到的是 `excel_row`，那麼存下來的也必須是 `excel_row`——否則存的輸入不是真正產生那個輸出的東西。
- **不含 `lang` 與 `name`。** 流程呼叫 API 前會用 `addProperty` 補上那兩層，而 `name` 是受檢者姓名；`report_results` 依設計不存個資，所以那兩層留給流程 C 從 contact 資料自己補。
- **缺了它就無法交付。** 購買端點在**記錄付款之前**檢查這一欄，沒有就回 409。收了錢才發現產不出報告，是最糟的失敗順序。

### 3.4 `/predict` 實際回傳什麼（2026-09-17 實測）

實測方式：以**合成資料**（無任何真人資訊）直接 `POST https://cancer-risk-api.onrender.com/predict`。流程的執行紀錄開了「安全輸出」，看不到回應——那是 `REPORT_SPEC.md` 第 17 節要求的設定，**不要為了查看而把它關掉**。

回應頂層欄位：

| 欄位 | 型別 | 範例 | 用途 |
|---|---|---|---|
| `risk_score` | number | `0.556` | 0～1 |
| `risk_score_pct` | number | `55.6` | **已是 ×100 形式，直接用，不必再乘** |
| `risk_level` / `risk_label_zh` / `risk_level_display` / `model_risk_level` / `final_risk_level` | string | `中度風險` | 分級（五個欄位同值） |
| `risk_ratio_vs_healthy` | number | `5.5` | 與同齡健康者的倍數 |
| `cancer_risks` | **array** | 見下 | 結構化陣列，依「風險等級 → 可靠性 → pct」排序 |
| （回傳的是什麼格式） | — | — | `/predict` 回 JSON；**`/generate_report` 回 Word 檔**（2.6 MB），不是 PDF |
| `cancer_risks_text` | string | `🟤 大腸直腸癌：41.8 / 100…` | 信件用的預先排版文字（含 `<br>`） |
| `recommendation_zh` / `risk_factors_zh` / `all_risk_factors_zh` / `disclaimer_zh` | string | | 信件各段落 |
| `rule_hard_rule_hits` | array | `[]` | 規則命中（付費內容） |
| `rule_detail` / `rule_report_text` / `rule_bonus_score` | | | 同上 |
| `rule_engine_version` | string | `v19.12` | **規則層**版本 |

`cancer_risks` 每個元素：`{cancer, pct, ratio, level, level_display, reliable, n, factors}`。

**因此第一名癌別不需要解析文字**，直接 `first(body('HTTP')?['cancer_risks'])?['cancer']`。

排序**不是**單純的 pct 由高到低——早期的探測剛好兩者一致，讓人誤以為是。2026-09-17 的實際送件裡，頭頸癌 `7.2` 排在乳癌 `12.6` 之前，因為前者是「中度風險」而後者是「低風險」；`reliable: false` 的探索性結果一律墊底。也就是依臨床優先度排序，不是依數字大小。

這正好是我們要的：`first()` 取到的與 `cancer_risks_text` 列在最前面的是同一個，也就是使用者在信裡看到的第一名。兩邊天然一致，不需要另外對齊。

#### 沒有模型版本欄位

回應裡唯一的版本是 `rule_engine_version`，那是**規則層**的版本，不是模型權重的版本。模型重新訓練而規則層沒動時，這個字串不會變。

待辦：請模型 API 端加上真正的模型版本。在那之前，`model_version` 存一個由管線自己產生的複合值（見 3.3），比人手打字串好——至少它會隨合約或規則改版而變。

#### ⚠️ 已知不一致：信件的分級系統性地比模型嚴重

信件樣板**沒有**使用 API 的 `final_risk_level`，而是自己拿 `risk_score` 比 `0.25` / `0.5` 算出「低／中度／較高相對風險」。

以 11 組合成檔案實測（`risk_score` 涵蓋 0.386～0.900）：

| risk_score | API 分級 | 信件顯示 | |
|---|---|---|---|
| 0.386 | 低風險 | **中度**相對風險 | ✗ |
| 0.500 | 中度風險 | **較高**相對風險 | ✗ |
| 0.556 | 中度風險 | **較高**相對風險 | ✗ |
| 0.626 ～ 0.900 | 高風險 | 較高相對風險 | ✓ |

**4 / 11 不一致，而且全部同一個方向：信件講得比模型嚴重。**

推得的門檻：

```
API  ：低 < ~0.40 ≤ 中度 < ~0.60 ≤ 高
信件 ：低 < 0.25  ≤ 中度 < 0.50  ≤ 較高
```

因此有兩段會誤報：

- **`0.25 ～ 0.40`** — 信件說「中度」，模型說「低」
- **`0.50 ～ 0.60`** — 信件說「較高」，模型說「中度」

#### 同一封信自己前後矛盾

信件底部的驗證摘要寫著：

> 以上為內部研究資料在 **Pan-Cancer 判定閾值 0.40** 下的平均驗證表現

但同一封信頂部的分級用的是 `0.50`。**信件自己宣告模型的門檻是 0.40，卻拿 0.50 去分級。** 而 0.40 正好與實測推得的 API 低／中度界線吻合。

#### 為什麼這件事重要

方向是最糟的那一邊：**告訴人家風險比模型實際判定的更高**。在癌症風險產品上這會造成不必要的驚嚇，而且被質疑時沒有依據可辯護——信件引用的權威門檻就印在它自己的頁尾。

這是現行線上就存在的問題，與免費版無關，但免費版會把它擴散到一般大眾。**上線前必須決定以哪一邊為準**；這是臨床／法規判斷，不是工程選擇。

在決定之前，`risk_band` 存 API 的 `final_risk_level`（模型端的權威值）。這代表**資料庫存的分級會與使用者收到的信不一致**，直到上述決定落實為止。

---

## 4. 刪掉產 PDF 的三個動作

免費信不附 PDF，這幾步在流程 B 裡是多餘的，而且會白白消耗 API 額度與 SharePoint 空間。

依序刪除：

- [ ] `HTTP 1`（`/generate_report`）
- [ ] `建立檔案 - SharePoint`（或 OneDrive）
- [ ] `取得檔案內容`

**保留**：`剖析 JSON`、`執行指令碼`（寫研究用 Excel）、`HTTP`（`/predict`）。

> 研究用 Excel 那步務必保留：免費線的資料同樣要進研究資料庫，這是 IRB 補件裡會寫到的。

---

## 5. 改寫寄信動作

### 5.1 移除附件

在「傳送電子郵件 (V2)」動作裡，把「附件」整個區塊刪掉。（`取得檔案內容` 已經刪了，留著附件欄位會直接讓動作失敗。）

### 5.2 換信件內容

樣板已經做好，中英各一：

```
power-automate-email-free-zh.html
power-automate-email-free-en.html
```

把對應語言的**整份內容**貼進「傳送電子郵件 (V2)」的本文（HTML 檢視）。流程 A 原本就有中英分支，流程 B 沿用同一個判斷即可。

與付費版的差異只有三處：

| 區塊 | 免費信 |
|---|---|
| **模型驗證摘要**（AUC、敏感度、543 筆測試資料那整段） | **整段移除** |
| **付款區塊** | **新增**，就接在移除的位置 |
| **報告編號**（`record_id` 前 8 碼） | **新增**，在付款區塊裡面 |
| `/predict` 動作的名稱 | `body('HTTP')` → `body('HTTP_AI_predict')`，中文 7 處、英文 6 處 |
| 其餘全部（標題、風險指數、分級、等級說明、各癌別完整排序、個人化建議、免責聲明） | **與付費版逐位元組相同** |

### 5.2b `/predict` 動作叫什麼名字

流程 A 把那個動作叫 `HTTP`，流程 B 叫 `HTTP AI predict`（運算式裡寫成 `HTTP_AI_predict`，空格變底線）。樣板產生時就已經改好，直接貼即可。

貼上時若出現「**動作 '傳送電子郵件_(V2)_1' 的輸入參數包含 'HTTP' 的無效參考**」，代表樣板裡的名字跟流程 B 裡的對不上。**不要在 HTML 檢視裡手動取代** —— 那是 13 處，漏一處就會在寄信當下才失敗。改 `scripts/build-email-templates.js` 裡的 `PREDICT_ACTION` 常數，重新產出。

也就是說，收信的人看到的內容跟今天幾乎一樣，只是少了那張技術數據表、多了一個付款區塊。

### 5.2c 報告編號

付款區塊裡多了一行：

```
報告編號：327385fd
```

那是 `contact_row.record_id` 的前 8 個字元，運算式是

```
@{substring(triggerBody()?['contact_row']?['record_id'],0,8)}
```

**它是為了現場收現金的情況存在的。** 活動現場有人用其他方式付款買完整報告時，沒有
WooCommerce 訂單可以掛，這組編號就是回到他那筆評估的唯一線索。拿著它到資料 API 的
Azure SSH：

```bash
node /home/site/wwwroot/check-report-number.js 327385fd
```

會印出完整 `record_id`、那筆有沒有存下來的結果、`feature_row` 還在不在（少了它報告
排不出來），以及是不是已經買過寄過。

為什麼是 8 碼而不是整串 UUID：36 個字在櫃檯抄不下來，抄下來也會抄錯。8 個十六進位
字元是 4 億種組合，一天的送件量不會撞號。編號裡不會出現 `o`、`i`、`l`，所以看到那
幾個字母就是抄錯了。

`contact_row` 與它的 `record_id` 在兩張 deployed trigger schema 裡都是必填，所以能
走到這封信的送件一定有值，`substring` 不會因為缺值而失敗。

### 5.3 付款連結裡的商品 ID

樣板裡的連結長這樣：

```
https://mdi.eg-bio.com/?add-to-cart=1062&egbio_ticket=@{triggerBody()?['report_ticket']}
```

`1062` 是商店裡「完整報告」這項商品的 ID（SKU `AI-CANCER-REPORT`，刻意隱藏不上架，因為唯一支援的進入方式就是這條連結）。

這個數字只寫在產生器 `scripts/build-email-templates.js` 裡一個地方，中英文兩份樣板都從那裡取值。**不要手改樣板**——填錯 ID 不會出錯，只會安靜地把客戶導去買別的商品。要改就改產生器再重新產出。

`report_ticket` 不用管，平台簽好章隨送件一起送進來。

---

## 6. 開啟並驗證

**依序做，不要跳。**

- [ ] 6.1 在 Render 設 `POWER_AUTOMATE_WEBHOOK_URL_PUBLIC` = 第 1 步記下的 URL
- [ ] 6.2 確認 `render.yaml` 已宣告該變數（已經宣告了，commit `4aa5412`）
- [ ] 6.3 在 Render Shell 鑄一組**測試用**公開代碼：

```bash
npm run access:grant -- --type code --code egbiotest2026 --unlimited --delivery-mode public --created-by "abbie" --notes "免費線串接測試，驗完撤銷"
```

- [ ] 6.4 開啟流程 B
- [ ] 6.5 用**自己的 email**，拿那組測試代碼實際填一份問卷送出

### 驗收

| 檢查 | 預期 |
|---|---|
| 收到的信 | **沒有** PDF 附件 |
| `report_results` 表 | 多一筆，`record_id` 與該次送件相符 |
| 流程 A 的執行紀錄 | **完全沒有新執行**（免費線不該碰到它） |
| 拿廠商代碼（如 Garmin）再填一次 | 照常收到含 PDF 附件的信 |

最後兩項是重點：**證明兩條線真的分開了。**

### 驗完收尾

```bash
npm run access:status -- --code egbiotest2026
```

確認 `delivery_mode: public`、`remaining: unlimited`。正式上線前把這組測試碼撤銷。

---

## 7. 目前已知的缺口

| 缺口 | 影響 | 何時補 |
|---|---|---|
| `/predict` 不回傳模型版本（實測確認） | `model_version` 只能存規則層＋特徵合約的複合值 | 需模型 API 端配合，見 3.4 |
| **信件分級系統性高於模型分級** | 兩段區間（0.25~0.40、0.50~0.60）信件講得比模型嚴重;信件頁尾自述門檻 0.40，卻用 0.50 分級 | **上線前必須決定以哪一邊為準**（臨床／法規判斷），見 3.4 |
| `report_status` 更新端點未做 | 規格 7.2 第 8 步暫時跳過 | 不影響免費線運作，`report_status` 會停在 `pending` |
| WooCommerce 商品未上架 | 付款連結是佔位符，按了不會進結帳 | 第 12 步 |

**第 1～5 步現在全部都能做**，第 6 步的完整驗收要等商品上架後才能走完付款那一段——但「收到無附件的免費信」「流程 A 沒有新執行」「廠商代碼照常」這三項現在就驗得了，而那三項才是這一步真正要證明的事。

---

## 8. 出事了怎麼辦

| 症狀 | 處置 |
|---|---|
| 流程 B 整個壞掉 | 清空 Render 的 `POWER_AUTOMATE_WEBHOOK_URL_PUBLIC`。公開代碼送件會得到 503 且不寄信，機構線完全不受影響 |
| 更保險 | 撤銷那組測試公開代碼，免費線就完全沒有入口了 |
| 機構線出事 | 不該發生（流程 A 沒被動過）。若真的發生，立刻停手並回報，不要自行修流程 A |

任何一步的結果跟預期不同，**先停下來問**，不要往下做。2026-09-08 那次事故就是每一步看起來都對、最後才發現前提錯了。
