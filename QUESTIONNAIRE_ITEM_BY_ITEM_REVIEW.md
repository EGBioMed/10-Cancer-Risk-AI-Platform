# 問卷逐題審核文字與邏輯規格

問卷版本：`questionnaire/2026-12-01-v19.19-phase1`  
答案代碼版本：`question-answer-codes/1.0.0`  
知情同意版本：`consent/2026-08-26`  
審核範圍：受試者實際會被詢問的 139 個題目定義（含知情同意、姓名與人種題）。
其中 131 題納入正式資料契約（answer_code_rows）；其餘 8 題分別為知情同意紀錄、聯絡用途（姓名、Email）與刻意排除於契約外的人種題，皆不進入模型特徵或規則引擎運算。各題「資料處理方式」欄已個別註明。

## 共通規則

1. 題序依本文件排列；條件題不符合時會從畫面題序移除，因此使用者實際題數會動態變動。
2. 單選題點選後直接前往下一題；複選與數字題需按「儲存並繼續」。
3. 複選題的「以上皆無」與「不確定」會排除其他選項，兩者也不可同時選擇。
4. 除知情同意、姓名與 Email 外，使用者可使用「不確定怎麼回答」；該題記為 unknown/null，不得當成「否」或 0。
5. 因條件不符合而未顯示的題目記為 not_applicable/null，不得當成「否」或 0。
6. 返回修改前題後，系統會重新計算後續題目是否適用。
7. 最後會顯示全部已作答題目與答案；必須按「我已確認所有答案，現在送出」才會傳送資料。
8. 全部題目均在受試者完成知情同意（第 1 題三項確認）後才會顯示。

## 知情同意告知事項全文

以下為受試者在第 1 題勾選三項確認之前，畫面上必須完整捲動閱讀的告知事項原文（中英文各一份，直接取自 `app.js` 之同意畫面）。

### 資料使用與隱私告知事項

- **由誰處理資料**：愛立基生醫股份有限公司（EG BioMed Co. Ltd.）。
- **為什麼收集**：用來整理個人化癌症相關健康風險因子、製作您的健康資訊報告，以及進行模型訓練與驗證。
- **會收集哪些資料（一般入口）**：年齡、性別、身高、體重等基本資料；近期症狀、病史、家族史與生活習慣等自行填寫的健康資料；以及辨識受試者與寄送報告所需的姓名及 Email。部分合作院所另會要求身分證明文件號碼（身分證字號，或居留證、護照號碼），僅用於與該院病歷核對，與姓名存放在同一份限制權限的聯絡資料表中。
- **會收集哪些資料（機構指定收件者入口）**：年齡、性別、身高、體重等基本資料；近期症狀、病史、家族史與生活習慣等自行填寫的健康資料；以及辨識受試者與製作報告所需的姓名。此入口不會向您索取個人 Email。部分合作院所另會要求身分證明文件號碼（身分證字號，或居留證、護照號碼），僅用於與該院病歷核對，與姓名存放在同一份限制權限的聯絡資料表中。
- **如何保護您的身分（一般入口）**：問卷與健康資料皆已去識別化處理，並以代碼編號取代姓名與 Email。姓名、Email 與代碼的對應資料會另外存放在限制權限的聯絡資料表中。姓名與 Email 只用來辨識受試者、製作及寄送結果報告，不會作為模型特徵，也不會納入研究分析。
- **如何保護您的身分（機構指定收件者入口）**：問卷與健康資料皆已去識別化處理，並以代碼編號取代姓名。姓名與代碼的對應資料會另外存放在限制權限的聯絡資料表中，只用來辨識受試者與製作結果報告，不會作為模型特徵，也不會納入研究分析。報告寄送使用的是〔該機構名稱〕的信箱，不是您的個人信箱。
- **資料存放在哪裡**：Microsoft 位於美國的雲端伺服器，符合 GDPR 與 SOC 2 Type II 安全標準。
- **保存多久**：研究資料與聯絡資料會分開保存，自填寫日起保存 5 年。期滿後會刪除聯絡資料及可將代碼連回個人的對應關係；研究資料則會銷毀，或僅以無法再連回您的形式保留。
- **誰可以使用**：只有愛立基生醫內部經授權、負責研究與模型驗證的工作人員可以使用去識別化資料。我們不會販售您的資料，也不會提供其他公司作廣告、行銷或與本服務無關的商業用途。
- **資料會傳到國外嗎**：資料會傳送至 Microsoft 位於美國的伺服器儲存及處理。
- **有問題或想行使權利**：在 5 年保存期間內，經授權的個資管理人員可透過分開保存的代碼對應資料找到您的紀錄，並協助辦理查閱、更正或刪除。請聯繫 egbiomedai@eg-bio.com，我們預計於 15 個工作日內回覆。保存期滿並刪除代碼對應關係後，我們將無法再確認哪一筆研究資料屬於您。

**模型與填答說明**

- 請依照實際狀況填答。自行填寫的資料若不完整或不正確，可能影響個人化整理結果。
- 本服務使用內部概念驗證階段的模型，結果會受研究資料與方法限制影響，並仍需持續驗證。報告提供健康風險因子整理與健康教育資訊，不是診斷或篩檢結果。

### Data Use and Privacy Notice

- **Who handles the data**: EG BioMed Co. Ltd.
- **Why we collect it**: To organize personalized cancer-related health risk factors, produce your health information report, and support model training and validation.
- **What we collect (standard entrance)**: Basic information such as age, sex, height, and weight; self-reported health information such as recent symptoms, medical history, family history, and lifestyle habits; and the participant name and email address for identification and report delivery. Some partner institutions also ask for an identity document number (national ID, resident certificate or passport number), used only to match the questionnaire to that institution's medical record and kept in the same restricted contact record as the participant name.
- **What we collect (institution-recipient entrance)**: Basic information such as age, sex, height, and weight; self-reported health information such as recent symptoms, medical history, family history, and lifestyle habits; and the participant name for identification and report preparation. This entrance does not ask you for a personal email address. Some partner institutions also ask for an identity document number (national ID, resident certificate or passport number), used only to match the questionnaire to that institution's medical record and kept in the same restricted contact record as the participant name.
- **How we protect your identity (standard entrance)**: All questionnaire and health data are de-identified, with a coded record ID used in place of the participant name and email address. The name, email, and code mapping are stored separately in a restricted contact record. The name and email are used only to identify the participant and prepare or deliver the report; they are not used as model features or included in research analysis.
- **How we protect your identity (institution-recipient entrance)**: All questionnaire and health data are de-identified, with a coded record ID used in place of the participant name. The name and code mapping is stored separately in a restricted contact record and is used only to identify the participant and prepare the result report; it is not used as a model feature or included in research analysis. Reports are delivered to the mailbox for [the institution's name], not to a personal address.
- **Where it is stored**: Microsoft cloud servers in the United States, which meet GDPR and SOC 2 Type II security standards.
- **How long it is kept**: Research and contact records are kept separately for 5 years from the date of completion. At the end of this period, the contact record and the mapping between your identity and coded record ID will be deleted. The research record will either be destroyed or retained only in a form that can no longer be linked back to you.
- **Who may use it**: Only authorized EG BioMed staff responsible for research and model validation may use the de-identified data. We will not sell your data or provide it to other companies for advertising, marketing, or unrelated commercial use.
- **Overseas processing**: Your data are transmitted to and processed on Microsoft servers in the United States.
- **Questions and your rights**: During the 5-year retention period, authorized privacy staff can use the separately stored code mapping to locate your record and assist with a request to access, correct, or delete it. Contact egbiomedai@eg-bio.com; we aim to respond within 15 business days. After the retention period ends and the code mapping has been deleted, we will no longer be able to identify a specific record as yours.

**Model and response information**

- Please answer according to your actual situation. Incomplete or inaccurate self-reported information may affect the personalized summary.
- This service uses models at an internal proof-of-concept stage. Results may be affected by research data and methodological limitations and require continued validation. The report provides health risk factor organization and health education information, not a diagnosis or screening result.

## 逐題審核

## 1. 在開始填寫前，請確認您已閱讀並同意以下事項

- **段落**：知情同意
- **question_id**：`consent_acknowledgement`
- **資料欄位**：`consent.acknowledgement`
- **中文題目**：在開始填寫前，請確認您已閱讀並同意以下事項
- **English**：Before starting, please confirm that you have read and agree to the following items
- **資料處理方式**：不作為研究資料欄位；以版本化同意紀錄（consent_record）保存勾選項目與同意時間。
- **題型**：複選
- **必填性**：必填，且不可使用「不確定怎麼回答」
- **出現條件**：無額外條件，依題序顯示。
- **作答文字規則**：依題目文字與選項作答。
- **後續追問／影響**：無直接觸發的額外畫面追問。
- **儲存規則**：以 consent_record 保存已勾選項目 ID、同意時間與同意版本，不進入答案代碼列。

**選項與固定代碼**

| code | 中文選項 | English |
|---|---|---|
| `data_use` | 我已閱讀並了解資料使用說明，同意愛立基生醫股份有限公司依上述目的，以去識別化方式處理我的問卷與健康資料，並使用我提供的姓名與 Email 辨識受試者及寄送結果報告。 | I have read and understood the data use notice. I consent to EG BioMed Co. Ltd. processing my questionnaire and health data in de-identified form for the purposes stated above and using my name and email address to identify the participant and deliver the result report. |
| `model_limitations` | 我了解本評估結果的準確度受限於數據庫與演算法，若風險不高不代表沒有風險，若風險較高也不代表已罹病。 | I understand that the accuracy of this assessment is limited by the database and algorithm. A lower risk does not mean no risk, and a higher risk does not mean I have cancer. |
| `non_medical_use` | 我了解本服務僅提供癌症相關風險因子的個人化整理與健康教育資訊；結果不代表罹患癌症的機率，不用於癌症診斷、篩檢、早期偵測、疾病預測或治療決策，亦不能取代醫師評估或任何標準醫療檢查。 | I understand that this service only provides personalized organization of cancer-related risk factors and health education information. The result does not represent the probability of developing cancer, is not used for cancer diagnosis, screening, early detection, disease prediction, or treatment decision-making, and cannot replace a physician’s evaluation or any standard medical examination. |

**審核結果**

- [ ] 保留
- [ ] 修改
- [ ] 刪除
- [ ] 待臨床／模型／法規確認
- 修改說明：

---

## 2. 請填寫受試者姓名

- **段落**：基本資料
- **question_id**：`full_name`
- **資料欄位**：`contact.full_name`
- **中文題目**：請填寫受試者姓名
- **English**：Please enter the participant's full name
- **資料處理方式**：**直接識別資料**。僅存於權限受限的聯絡資料表，用於辨識受試者與製作報告；與醫療資料分開存放，不作為模型特徵，也不納入研究分析。
- **題型**：文字格式輸入
- **必填性**：必填，且不可使用「不確定怎麼回答」
- **出現條件**：無額外條件，依題序顯示。
- **作答文字規則**：依題目文字與選項作答。
- **後續追問／影響**：無直接觸發的額外畫面追問。
- **儲存規則**：以純文字保存於受限權限聯絡資料表，不進入答案代碼列、模型或研究 feature row。

**審核結果**

- [ ] 保留
- [ ] 修改
- [ ] 刪除
- [ ] 待臨床／模型／法規確認
- 修改說明：

---

## 3. 身分證字號（外籍請填居留證或護照號碼）

- **段落**：基本資料
- **question_id**：`national_id`
- **資料欄位**：`contact.national_id`
- **中文題目**：身分證字號（外籍請填居留證或護照號碼）
- **English**：National ID number (non-nationals: resident certificate or passport number)
- **資料處理方式**：去識別化後納入研究資料；依對應欄位進入模型特徵或文獻規則引擎輸入。
- **題型**：單選
- **必填性**：適用時必填，但可使用「不確定怎麼回答」
- **出現條件**：無額外條件，依題序顯示。
- **作答文字規則**：依題目文字與選項作答。
- **後續追問／影響**：無直接觸發的額外畫面追問。
- **儲存規則**：僅保留於原始作答紀錄（rows）供研究參考，不產生固定答案代碼，也不進入模型或規則引擎輸入。

**審核結果**

- [ ] 保留
- [ ] 修改
- [ ] 刪除
- [ ] 待臨床／模型／法規確認
- 修改說明：

---

## 4. 您的出生年（西元）

- **段落**：基本資料
- **question_id**：`birth_year`
- **資料欄位**：`demographics.birth_year`
- **中文題目**：您的出生年（西元）
- **English**：Year of birth
- **資料處理方式**：去識別化後納入研究資料；依對應欄位進入模型特徵或文獻規則引擎輸入。
- **題型**：數字輸入
- **必填性**：適用時必填，但可使用「不確定怎麼回答」
- **出現條件**：無額外條件，依題序顯示。
- **作答文字規則**：輸入 4 位數西元年；合法範圍為今年往前 120 年至今年。
- **後續追問／影響**：用於計算年齡，並決定是否顯示女性抹片時間與男性 PSA 題。
- **儲存規則**：有回答時儲存為數值；不確定為 null；條件不適用為 null。
- **數值限制**：minimum=1906、maximum=2026、integer=true、review=Update the upper and lower year bounds at runtime from the receipt year.

**審核結果**

- [ ] 保留
- [ ] 修改
- [ ] 刪除
- [ ] 待臨床／模型／法規確認
- 修改說明：

---

## 5. 身高（公分）

- **段落**：基本資料
- **question_id**：`height_cm`
- **資料欄位**：`demographics.height_cm`
- **中文題目**：身高（公分）
- **English**：Height (cm)
- **資料處理方式**：去識別化後納入研究資料；依對應欄位進入模型特徵或文獻規則引擎輸入。
- **題型**：數字輸入
- **必填性**：適用時必填，但可使用「不確定怎麼回答」
- **出現條件**：無額外條件，依題序顯示。
- **作答文字規則**：輸入目前身高，100–250 公分，可含 1 位小數。
- **後續追問／影響**：無直接觸發的額外畫面追問。
- **儲存規則**：有回答時儲存為數值；不確定為 null；條件不適用為 null。
- **數值限制**：minimum=100、maximum=250、unit=cm

**審核結果**

- [ ] 保留
- [ ] 修改
- [ ] 刪除
- [ ] 待臨床／模型／法規確認
- 修改說明：

---

## 6. 體重（公斤）

- **段落**：基本資料
- **question_id**：`weight_kg`
- **資料欄位**：`demographics.weight_kg`
- **中文題目**：體重（公斤）
- **English**：Weight (kg)
- **資料處理方式**：去識別化後納入研究資料；依對應欄位進入模型特徵或文獻規則引擎輸入。
- **題型**：數字輸入
- **必填性**：適用時必填，但可使用「不確定怎麼回答」
- **出現條件**：無額外條件，依題序顯示。
- **作答文字規則**：輸入目前體重，20–300 公斤，可含 1 位小數。
- **後續追問／影響**：無直接觸發的額外畫面追問。
- **儲存規則**：有回答時儲存為數值；不確定為 null；條件不適用為 null。
- **數值限制**：minimum=20、maximum=300、unit=kg

**審核結果**

- [ ] 保留
- [ ] 修改
- [ ] 刪除
- [ ] 待臨床／模型／法規確認
- 修改說明：

---

## 7. 您的性別？

- **段落**：基本資料
- **question_id**：`sex`
- **資料欄位**：`demographics.sex`
- **中文題目**：您的性別？
- **English**：What is your sex?
- **資料處理方式**：去識別化後納入研究資料；依對應欄位進入模型特徵或文獻規則引擎輸入。
- **題型**：單選
- **必填性**：適用時必填，但可使用「不確定怎麼回答」
- **出現條件**：無額外條件，依題序顯示。
- **作答文字規則**：用於顯示生理性別適用的題目與模型欄位。
- **後續追問／影響**：決定乳房、婦科、男性生殖系統、女性健康、睾丸病史與 PSA 題的顯示。
- **儲存規則**：以固定答案代碼儲存；不確定為 null；條件不適用為 null。

**選項與固定代碼**

| code | 中文選項 | English |
|---|---|---|
| `sex.option_01` | 男性 | Male |
| `sex.option_02` | 女性 | Female |

**審核結果**

- [ ] 保留
- [ ] 修改
- [ ] 刪除
- [ ] 待臨床／模型／法規確認
- 修改說明：

---

## 8. 您目前居住的國家／地區？

- **段落**：基本資料
- **question_id**：`country`
- **資料欄位**：`demographics.country`
- **中文題目**：您目前居住的國家／地區？
- **English**：Which country/region do you currently live in?
- **資料處理方式**：納入正式資料契約與原始作答紀錄，並以國別代碼（TW／US／CA）隨 `ai_api_feature_row` 送至報告後端。**用途為決定報告中「人口尺度估計風險」採用哪一國的年齡標準化發生率作為分母，以及引用哪一國的篩檢建議依據**；本欄不參與 AI 風險分數運算，也不是規則引擎輸入。後端目前僅具備美國與加拿大之人口基準，其餘選項（臺灣、香港、中國、日本、馬來西亞、越南、馬紹爾群島、印度）與未作答一律採用台灣（國健署）基準，報告會在該行明確標示所用分母。
- **題型**：單選
- **必填性**：適用時必填，但可使用「不確定怎麼回答」
- **出現條件**：無額外條件，依題序顯示。
- **作答文字規則**：依題目文字與選項作答。
- **後續追問／影響**：無直接觸發的額外畫面追問。
- **儲存規則**：以固定答案代碼儲存；不確定為 null；條件不適用為 null。

**選項與固定代碼**

| code | 中文選項 | English |
|---|---|---|
| `country.option_01` | 臺灣 | Taiwan |
| `country.option_02` | 香港 | Hong Kong |
| `country.option_03` | 中國 | China |
| `country.option_04` | 美國 | United States |
| `country.option_05` | 日本 | Japan |
| `country.option_06` | 加拿大 | Canada |
| `country.option_07` | 馬來西亞 | Malaysia |
| `country.option_08` | 越南 | Vietnam |
| `country.option_09` | 馬紹爾群島 | Marshall Islands |
| `country.option_10` | 印度 | India |

**審核結果**

- [ ] 保留
- [ ] 修改
- [ ] 刪除
- [ ] 待臨床／模型／法規確認
- 修改說明：

---

## 9. 您認為自己屬於哪一個人種？

- **段落**：基本資料
- **question_id**：`race`
- **資料欄位**：`demographics.race`
- **中文題目**：您認為自己屬於哪一個人種？
- **English**：Which racial group do you identify with?
- **資料處理方式**：有詢問並保留於原始作答紀錄供研究參考，但**刻意排除於正式資料契約之外**，不進入答案代碼列、模型特徵或規則引擎；自述人種不作為本系統任何風險運算的輸入。
- **題型**：單選
- **必填性**：適用時必填，但可使用「不確定怎麼回答」
- **出現條件**：無額外條件，依題序顯示。
- **作答文字規則**：依題目文字與選項作答。
- **後續追問／影響**：無直接觸發的額外畫面追問。
- **儲存規則**：僅保留於原始作答紀錄（rows）供研究參考，不產生固定答案代碼，也不進入模型或規則引擎輸入。

**選項（本題不產生正式答案代碼）**

| 中文選項 | English |
|---|---|
| 亞洲裔 | Asian |
| 白人 | White |
| 黑人或非洲裔 | Black or of African descent |
| 其他族群 | Another racial group |
| 選擇不回答 | Prefer not to answer |

**審核結果**

- [ ] 保留
- [ ] 修改
- [ ] 刪除
- [ ] 待臨床／模型／法規確認
- 修改說明：

---

## 10. 近半年內，您的體重是否明顯「下降」？（超過體重5%）

- **段落**：基本資料
- **question_id**：`weight_change`
- **資料欄位**：`demographics.weight_change_over_5_percent`
- **中文題目**：近半年內，您的體重是否明顯「下降」？（超過體重5%）
- **English**：In the past six months, has your weight decreased significantly (more than 5%)?
- **資料處理方式**：去識別化後納入研究資料；依對應欄位進入模型特徵或文獻規則引擎輸入。
- **題型**：單選
- **必填性**：適用時必填，但可使用「不確定怎麼回答」
- **出現條件**：無額外條件，依題序顯示。
- **作答文字規則**：回想最近 6 個月，變化門檻為超過原體重 5%。
- **後續追問／影響**：無直接觸發的額外畫面追問。
- **儲存規則**：以固定答案代碼儲存；不確定為 null；條件不適用為 null。

**選項與固定代碼**

| code | 中文選項 | English |
|---|---|---|
| `yes` | 是 | Yes |
| `no` | 否 | No |
| `unknown` | 不確定 | Not sure |

**審核結果**

- [ ] 保留
- [ ] 修改
- [ ] 刪除
- [ ] 待臨床／模型／法規確認
- 修改說明：

---

## 11. 每週運動時間

- **段落**：基本資料
- **question_id**：`exercise_time`
- **資料欄位**：`lifestyle.weekly_exercise_time`
- **中文題目**：每週運動時間
- **English**：Weekly exercise time
- **資料處理方式**：去識別化後納入研究資料；依對應欄位進入模型特徵或文獻規則引擎輸入。
- **題型**：單選
- **必填性**：適用時必填，但可使用「不確定怎麼回答」
- **出現條件**：無額外條件，依題序顯示。
- **作答文字規則**：以一般每週總運動時間作答。
- **後續追問／影響**：無直接觸發的額外畫面追問。
- **儲存規則**：以固定答案代碼儲存；不確定為 null；條件不適用為 null。

**選項與固定代碼**

| code | 中文選項 | English |
|---|---|---|
| `exercise_time.option_01` | 幾乎不運動 | Almost no exercise |
| `exercise_time.option_02` | 30-60 分鐘 | 30-60 minutes |
| `exercise_time.option_03` | 1-2 小時 | 1-2 hours |
| `exercise_time.option_04` | 多於 2 小時 | More than 2 hours |

**審核結果**

- [ ] 保留
- [ ] 修改
- [ ] 刪除
- [ ] 待臨床／模型／法規確認
- 修改說明：

---

## 12. 全身性症狀

- **段落**：近期症狀
- **question_id**：`symptoms_general`
- **資料欄位**：`symptoms.general`
- **中文題目**：全身性症狀
- **English**：General Symptoms
- **資料處理方式**：去識別化後納入研究資料；依對應欄位進入模型特徵或文獻規則引擎輸入。
- **題型**：複選
- **必填性**：適用時必填，但可使用「不確定怎麼回答」
- **出現條件**：無額外條件，依題序顯示。
- **作答文字規則**：一般以最近 3 個月為主；體重下降與原因不明腫塊選項明確指定最近 6 個月。
- **後續追問／影響**：若勾選原因不明腫塊，追問發生次數；若至少 2 次，再追問最短間隔天數。
- **儲存規則**：已回答時：勾選選項=1、未勾選選項=0；整題不確定或不適用時保留 null。

**選項與固定代碼**

| code | 中文選項 | English |
|---|---|---|
| `symptom_unexplained_weight_loss_6m` | 不明原因體重下降（過去 6 個月超過體重 5%） | Unexplained weight loss of more than 5% in the past 6 months |
| `symptom_fatigue` | 經常疲倦或體力明顯下降（非因工作或睡眠不足） | Frequent fatigue or a marked decline in energy not explained by work or lack of sleep |
| `symptom_appetite_loss` | 食慾降低或食量明顯減少 | Reduced appetite or a noticeable decrease in food intake |
| `symptom_anemia` | 曾被診斷貧血，或近期抽血發現血色素偏低 | Diagnosed anemia or a recent blood test showing low hemoglobin |
| `symptom_night_sweats` | 夜間盜汗（非因環境過熱或更年期） | Night sweats not explained by a hot environment or menopause |
| `symptom_unexplained_fever` | 不明原因發燒（體溫超過 38°C，持續超過 1 週） | Unexplained fever above 38°C lasting more than 1 week |
| `symptom_mass` | 最近 6 個月內，身體任何部位新出現原因不明的腫塊（包含腋下、腹股溝、四肢或其他部位） | A new unexplained lump anywhere on the body during the past 6 months, including the armpit, groin, limbs, or another area |
| `none` | 以上皆無 | None of the above |
| `unknown` | 不確定 | Not sure |

**審核結果**

- [ ] 保留
- [ ] 修改
- [ ] 刪除
- [ ] 待臨床／模型／法規確認
- 修改說明：

---

## 13. 「食慾比平常下降」第一次出現，大約是多久以前？

- **段落**：近期症狀
- **question_id**：`appetite_loss_onset`
- **資料欄位**：`symptoms.follow_up.appetite_loss_onset`
- **中文題目**：「食慾比平常下降」第一次出現，大約是多久以前？
- **English**：Roughly how long ago did the drop in appetite first start?
- **資料處理方式**：去識別化後納入研究資料；依對應欄位進入模型特徵或文獻規則引擎輸入。
- **題型**：單選
- **必填性**：適用時必填，但可使用「不確定怎麼回答」
- **出現條件**：無額外條件，依題序顯示。
- **作答文字規則**：依題目文字與選項作答。
- **後續追問／影響**：無直接觸發的額外畫面追問。
- **儲存規則**：以固定答案代碼儲存；不確定為 null；條件不適用為 null。

**選項與固定代碼**

| code | 中文選項 | English |
|---|---|---|
| `appetite_loss_onset.option_01` | 不到1個月 | Less than 1 month ago |
| `appetite_loss_onset.option_02` | 1個月到不滿3個月 | 1 to less than 3 months ago |
| `appetite_loss_onset.option_03` | 3個月到不滿6個月 | 3 to less than 6 months ago |
| `appetite_loss_onset.option_04` | 半年以上 | 6 months ago or more |
| `appetite_loss_onset.option_05` | 不確定怎麼回答 | Not sure how to answer |

**審核結果**

- [ ] 保留
- [ ] 修改
- [ ] 刪除
- [ ] 待臨床／模型／法規確認
- 修改說明：

---

## 14. 「食慾比平常下降」的情況比較接近哪一種？

- **段落**：近期症狀
- **question_id**：`appetite_loss_course`
- **資料欄位**：`symptoms.follow_up.appetite_loss_course`
- **中文題目**：「食慾比平常下降」的情況比較接近哪一種？
- **English**：Which best describes the drop in appetite since it began?
- **資料處理方式**：去識別化後納入研究資料；依對應欄位進入模型特徵或文獻規則引擎輸入。
- **題型**：單選
- **必填性**：適用時必填，但可使用「不確定怎麼回答」
- **出現條件**：無額外條件，依題序顯示。
- **作答文字規則**：依題目文字與選項作答。
- **後續追問／影響**：無直接觸發的額外畫面追問。
- **儲存規則**：以固定答案代碼儲存；不確定為 null；條件不適用為 null。

**選項與固定代碼**

| code | 中文選項 | English |
|---|---|---|
| `appetite_loss_course.option_01` | 持續存在，沒有好過 | It has been there continuously |
| `appetite_loss_course.option_02` | 反覆出現，時好時壞 | It comes and goes |
| `appetite_loss_course.option_03` | 出現過，現在已經沒有了 | It happened before but has gone now |
| `appetite_loss_course.option_04` | 不確定怎麼回答 | Not sure how to answer |

**審核結果**

- [ ] 保留
- [ ] 修改
- [ ] 刪除
- [ ] 待臨床／模型／法規確認
- 修改說明：

---

## 15. 「食慾比平常下降」有沒有讓您平常吃的量變少？

- **段落**：近期症狀
- **question_id**：`appetite_loss_intake_effect`
- **資料欄位**：`symptoms.follow_up.appetite_loss_intake_effect`
- **中文題目**：「食慾比平常下降」有沒有讓您平常吃的量變少？
- **English**：Has the drop in appetite reduced how much you usually eat?
- **資料處理方式**：去識別化後納入研究資料；依對應欄位進入模型特徵或文獻規則引擎輸入。
- **題型**：單選
- **必填性**：適用時必填，但可使用「不確定怎麼回答」
- **出現條件**：無額外條件，依題序顯示。
- **作答文字規則**：依題目文字與選項作答。
- **後續追問／影響**：無直接觸發的額外畫面追問。
- **儲存規則**：以固定答案代碼儲存；不確定為 null；條件不適用為 null。

**選項與固定代碼**

| code | 中文選項 | English |
|---|---|---|
| `appetite_loss_intake_effect.option_01` | 食量明顯減少 | I eat noticeably less |
| `appetite_loss_intake_effect.option_02` | 食量稍微減少 | I eat a little less |
| `appetite_loss_intake_effect.option_03` | 食量沒有改變 | How much I eat has not changed |
| `appetite_loss_intake_effect.option_04` | 不確定怎麼回答 | Not sure how to answer |

**審核結果**

- [ ] 保留
- [ ] 修改
- [ ] 刪除
- [ ] 待臨床／模型／法規確認
- 修改說明：

---

## 16. 上消化道症狀

- **段落**：近期症狀
- **question_id**：`symptoms_upper_digestive`
- **資料欄位**：`symptoms.upper_digestive`
- **中文題目**：上消化道症狀
- **English**：Upper Digestive Symptoms
- **資料處理方式**：去識別化後納入研究資料；依對應欄位進入模型特徵或文獻規則引擎輸入。
- **題型**：複選
- **必填性**：適用時必填，但可使用「不確定怎麼回答」
- **出現條件**：無額外條件，依題序顯示。
- **作答文字規則**：最近 3 個月。吐血即使僅發生 1 次也勾選；其餘需持續、反覆或明顯新發。
- **後續追問／影響**：無直接觸發的額外畫面追問。
- **儲存規則**：已回答時：勾選選項=1、未勾選選項=0；整題不確定或不適用時保留 null。

**選項與固定代碼**

| code | 中文選項 | English |
|---|---|---|
| `symptom_early_satiety` | 容易過早飽足（吃少量就飽） | Early satiety after eating only a small amount |
| `symptom_upper_abdominal_discomfort` | 上腹部悶脹或不適 | Upper abdominal pressure or discomfort |
| `symptom_epigastric_pain` | 上腹部疼痛 | Pain localized to the upper abdomen |
| `symptom_dyspepsia` | 消化不良（餐後脹、噯氣或胃部不舒服） | Indigestion, such as post-meal fullness, belching, or stomach discomfort |
| `symptom_nausea` | 噁心感（非懷孕或暈車引起） | Nausea not caused by pregnancy or motion sickness |
| `symptom_reflux` | 胃酸逆流到喉嚨或口中 | Stomach acid coming back into the throat or mouth |
| `symptom_heartburn` | 胸口或上腹有灼熱感（火燒心） | A burning sensation in the chest or upper abdomen (heartburn) |
| `symptom_dysphagia` | 吞嚥困難、吞嚥疼痛或食物卡住感 | Difficulty or pain when swallowing, or a feeling that food is stuck |
| `symptom_hematemesis` | 吐血或嘔吐物呈咖啡渣樣 | Vomiting blood or coffee-ground-like material |
| `none` | 以上皆無 | None of the above |
| `unknown` | 不確定 | Not sure |

**審核結果**

- [ ] 保留
- [ ] 修改
- [ ] 刪除
- [ ] 待臨床／模型／法規確認
- 修改說明：

---

## 17. 「吃比較少就飽」第一次出現，大約是多久以前？

- **段落**：近期症狀
- **question_id**：`early_satiety_onset`
- **資料欄位**：`symptoms.follow_up.early_satiety_onset`
- **中文題目**：「吃比較少就飽」第一次出現，大約是多久以前？
- **English**：Roughly how long ago did feeling full after eating only a little first start?
- **資料處理方式**：去識別化後納入研究資料；依對應欄位進入模型特徵或文獻規則引擎輸入。
- **題型**：單選
- **必填性**：適用時必填，但可使用「不確定怎麼回答」
- **出現條件**：無額外條件，依題序顯示。
- **作答文字規則**：依題目文字與選項作答。
- **後續追問／影響**：無直接觸發的額外畫面追問。
- **儲存規則**：以固定答案代碼儲存；不確定為 null；條件不適用為 null。

**選項與固定代碼**

| code | 中文選項 | English |
|---|---|---|
| `early_satiety_onset.option_01` | 不到1個月 | Less than 1 month ago |
| `early_satiety_onset.option_02` | 1個月到不滿3個月 | 1 to less than 3 months ago |
| `early_satiety_onset.option_03` | 3個月到不滿6個月 | 3 to less than 6 months ago |
| `early_satiety_onset.option_04` | 半年以上 | 6 months ago or more |
| `early_satiety_onset.option_05` | 不確定怎麼回答 | Not sure how to answer |

**審核結果**

- [ ] 保留
- [ ] 修改
- [ ] 刪除
- [ ] 待臨床／模型／法規確認
- 修改說明：

---

## 18. 「吃比較少就飽」的情況比較接近哪一種？

- **段落**：近期症狀
- **question_id**：`early_satiety_course`
- **資料欄位**：`symptoms.follow_up.early_satiety_course`
- **中文題目**：「吃比較少就飽」的情況比較接近哪一種？
- **English**：Which best describes feeling full after eating only a little since it began?
- **資料處理方式**：去識別化後納入研究資料；依對應欄位進入模型特徵或文獻規則引擎輸入。
- **題型**：單選
- **必填性**：適用時必填，但可使用「不確定怎麼回答」
- **出現條件**：無額外條件，依題序顯示。
- **作答文字規則**：依題目文字與選項作答。
- **後續追問／影響**：無直接觸發的額外畫面追問。
- **儲存規則**：以固定答案代碼儲存；不確定為 null；條件不適用為 null。

**選項與固定代碼**

| code | 中文選項 | English |
|---|---|---|
| `early_satiety_course.option_01` | 持續存在，沒有好過 | It has been there continuously |
| `early_satiety_course.option_02` | 反覆出現，時好時壞 | It comes and goes |
| `early_satiety_course.option_03` | 出現過，現在已經沒有了 | It happened before but has gone now |
| `early_satiety_course.option_04` | 不確定怎麼回答 | Not sure how to answer |

**審核結果**

- [ ] 保留
- [ ] 修改
- [ ] 刪除
- [ ] 待臨床／模型／法規確認
- 修改說明：

---

## 19. 「吃比較少就飽」有沒有讓您平常吃的量變少？

- **段落**：近期症狀
- **question_id**：`early_satiety_intake_effect`
- **資料欄位**：`symptoms.follow_up.early_satiety_intake_effect`
- **中文題目**：「吃比較少就飽」有沒有讓您平常吃的量變少？
- **English**：Has feeling full after eating only a little reduced how much you usually eat?
- **資料處理方式**：去識別化後納入研究資料；依對應欄位進入模型特徵或文獻規則引擎輸入。
- **題型**：單選
- **必填性**：適用時必填，但可使用「不確定怎麼回答」
- **出現條件**：無額外條件，依題序顯示。
- **作答文字規則**：依題目文字與選項作答。
- **後續追問／影響**：無直接觸發的額外畫面追問。
- **儲存規則**：以固定答案代碼儲存；不確定為 null；條件不適用為 null。

**選項與固定代碼**

| code | 中文選項 | English |
|---|---|---|
| `early_satiety_intake_effect.option_01` | 食量明顯減少 | I eat noticeably less |
| `early_satiety_intake_effect.option_02` | 食量稍微減少 | I eat a little less |
| `early_satiety_intake_effect.option_03` | 食量沒有改變 | How much I eat has not changed |
| `early_satiety_intake_effect.option_04` | 不確定怎麼回答 | Not sure how to answer |

**審核結果**

- [ ] 保留
- [ ] 修改
- [ ] 刪除
- [ ] 待臨床／模型／法規確認
- 修改說明：

---

## 20. 腸道與下腹部症狀

- **段落**：近期症狀
- **question_id**：`symptoms_bowel_abdominal`
- **資料欄位**：`symptoms.bowel_abdominal`
- **中文題目**：腸道與下腹部症狀
- **English**：Bowel and Lower Abdominal Symptoms
- **資料處理方式**：去識別化後納入研究資料；依對應欄位進入模型特徵或文獻規則引擎輸入。
- **題型**：複選
- **必填性**：適用時必填，但可使用「不確定怎麼回答」
- **出現條件**：無額外條件，依題序顯示。
- **作答文字規則**：最近 3 個月。血便或黑便即使僅發生 1 次也勾選；其餘需持續、反覆或明顯新發。
- **後續追問／影響**：若勾選排便習慣改變，追問稀便／頻率增加與最近 6 個月發生次數；若勾選血便或腹痛，追問發生次數。
- **儲存規則**：已回答時：勾選選項=1、未勾選選項=0；整題不確定或不適用時保留 null。

**選項與固定代碼**

| code | 中文選項 | English |
|---|---|---|
| `symptom_bloating` | 經常腹脹 | Frequent abdominal bloating |
| `symptom_persistent_abdominal_pain` | 持續腹痛 | Persistent abdominal pain |
| `symptom_bowel_habit_change` | 排便習慣改變（腹瀉與便秘交替，或糞便持續變細） | Change in bowel habits, alternating diarrhea and constipation, or persistently narrow stools |
| `symptom_hematochezia` | 血便（鮮紅色血液） | Bright red blood in the stool |
| `symptom_melena` | 黑便（柏油狀、黑色糞便） | Black, tarry stools |
| `symptom_tenesmus` | 頻繁想排便但感覺排不乾淨（裡急後重） | Frequent urge to have a bowel movement with incomplete emptying |
| `symptom_abnormal_fobt` | 糞便潛血檢查曾發現異常 | Previous abnormal fecal occult blood test |
| `symptoms_bowel_abdominal.option_08` | 便秘（排便困難或排便次數減少） | Constipation (difficulty passing stool or fewer bowel movements) |
| `symptoms_bowel_abdominal.option_09` | 經常腹瀉（稀便或水便，持續或反覆） | Frequent diarrhea with loose or watery stools, persistent or recurrent |
| `symptoms_bowel_abdominal.option_10` | 排便次數明顯增加 | A clear increase in how often you have a bowel movement |
| `symptoms_bowel_abdominal.option_11` | 突然很想排便、難以忍住（排便急迫感） | A sudden urgent need to have a bowel movement that is hard to hold |
| `none` | 以上皆無 | None of the above |
| `unknown` | 不確定 | Not sure |

**審核結果**

- [ ] 保留
- [ ] 修改
- [ ] 刪除
- [ ] 待臨床／模型／法規確認
- 修改說明：

---

## 21. 最近 6 個月內，排便習慣改變時，是否主要是大便變稀或排便次數變多？

- **段落**：近期症狀
- **question_id**：`stool_loose_or_frequent`
- **資料欄位**：`rule_inputs.symptom_stool_loose_or_frequent`
- **中文題目**：最近 6 個月內，排便習慣改變時，是否主要是大便變稀或排便次數變多？
- **English**：During the past 6 months, when your bowel habits changed, did you mainly have looser stools or more frequent bowel movements?
- **資料處理方式**：去識別化後納入研究資料；依對應欄位進入模型特徵或文獻規則引擎輸入。
- **題型**：單選
- **必填性**：適用時必填，但可使用「不確定怎麼回答」
- **出現條件**：僅在「腸道與下腹部症狀」勾選「排便習慣改變」時顯示。
- **作答文字規則**：回想最近 6 個月。
- **後續追問／影響**：無直接觸發的額外畫面追問。
- **儲存規則**：以固定答案代碼儲存；不確定為 null；條件不適用為 null。

**選項與固定代碼**

| code | 中文選項 | English |
|---|---|---|
| `yes` | 是 | Yes |
| `no` | 否 | No |
| `unknown` | 不確定 | Not sure |

**審核結果**

- [ ] 保留
- [ ] 修改
- [ ] 刪除
- [ ] 待臨床／模型／法規確認
- 修改說明：

---

## 22. 最近 6 個月內，鮮紅色血便總共出現過幾次？

- **段落**：近期症狀
- **question_id**：`symptom_hematochezia_repeat_count`
- **資料欄位**：`rule_inputs.symptom_hematochezia_repeat_count`
- **中文題目**：最近 6 個月內，鮮紅色血便總共出現過幾次？
- **English**：During the past 6 months, how many times did you experience bright red blood in the stool?
- **資料處理方式**：去識別化後納入研究資料；依對應欄位進入模型特徵或文獻規則引擎輸入。
- **題型**：數字輸入
- **必填性**：適用時必填，但可使用「不確定怎麼回答」
- **出現條件**：僅在勾選「鮮紅色血便」時顯示。
- **作答文字規則**：回想最近 6 個月；輸入 1–9 的整數，9 代表 9 次以上；無法確認可使用「不確定怎麼回答」。
- **後續追問／影響**：無直接觸發的額外畫面追問。
- **儲存規則**：有回答時儲存為數值；不確定為 null；條件不適用為 null。

**審核結果**

- [ ] 保留
- [ ] 修改
- [ ] 刪除
- [ ] 待臨床／模型／法規確認
- 修改說明：

---

## 23. 肝膽胰症狀

- **段落**：近期症狀
- **question_id**：`symptoms_hepatobiliary`
- **資料欄位**：`symptoms.hepatobiliary`
- **中文題目**：肝膽胰症狀
- **English**：Liver, Biliary, and Pancreatic Symptoms
- **資料處理方式**：去識別化後納入研究資料；依對應欄位進入模型特徵或文獻規則引擎輸入。
- **題型**：複選
- **必填性**：適用時必填，但可使用「不確定怎麼回答」
- **出現條件**：無額外條件，依題序顯示。
- **作答文字規則**：一般以最近 3 個月為主；新發糖尿病選項另以過去 2 年為範圍。
- **後續追問／影響**：若勾選黃疸，追問最近 6 個月發生次數。
- **儲存規則**：已回答時：勾選選項=1、未勾選選項=0；整題不確定或不適用時保留 null。

**選項與固定代碼**

| code | 中文選項 | English |
|---|---|---|
| `symptom_jaundice` | 黃疸（皮膚或眼白變黃） | Jaundice, with yellowing of the skin or whites of the eyes |
| `symptom_pruritus` | 皮膚搔癢（非皮膚疾病引起） | Itchy skin not explained by a skin condition |
| `symptom_dark_urine` | 尿液顏色明顯變深（如濃茶色） | Noticeably dark urine, such as tea-colored urine |
| `symptom_pale_stool` | 糞便顏色變淺或呈灰白色 | Pale or grayish stools |
| `symptom_right_upper_abdominal_discomfort` | 右上腹不適或悶痛 | Discomfort or dull pain in the right upper abdomen |
| `symptom_recent_diabetes_diagnosis` | 過去 2 年內才被診斷糖尿病 | Diabetes newly diagnosed within the past 2 years |
| `symptom_worsening_diabetes_control` | 已有糖尿病，但血糖控制突然變差 | Sudden worsening of blood glucose control in existing diabetes |
| `symptoms_hepatobiliary.option_08` | 大便油油亮亮、浮在水面或不容易沖掉（油便） | Oily or greasy stools that float or are hard to flush away |
| `none` | 以上皆無 | None of the above |
| `unknown` | 不確定 | Not sure |

**審核結果**

- [ ] 保留
- [ ] 修改
- [ ] 刪除
- [ ] 待臨床／模型／法規確認
- 修改說明：

---

## 24. 最近 6 個月內，黃疸總共出現過幾次？

- **段落**：近期症狀
- **question_id**：`symptom_jaundice_repeat_count`
- **資料欄位**：`rule_inputs.symptom_jaundice_repeat_count`
- **中文題目**：最近 6 個月內，黃疸總共出現過幾次？
- **English**：During the past 6 months, how many times did you experience jaundice?
- **資料處理方式**：去識別化後納入研究資料；依對應欄位進入模型特徵或文獻規則引擎輸入。
- **題型**：數字輸入
- **必填性**：適用時必填，但可使用「不確定怎麼回答」
- **出現條件**：僅在勾選「黃疸」時顯示。
- **作答文字規則**：回想最近 6 個月；輸入 1–9 的整數，9 代表 9 次以上；無法確認可使用「不確定怎麼回答」。
- **後續追問／影響**：無直接觸發的額外畫面追問。
- **儲存規則**：有回答時儲存為數值；不確定為 null；條件不適用為 null。

**審核結果**

- [ ] 保留
- [ ] 修改
- [ ] 刪除
- [ ] 待臨床／模型／法規確認
- 修改說明：

---

## 25. 呼吸系統症狀

- **段落**：近期症狀
- **question_id**：`symptoms_respiratory`
- **資料欄位**：`symptoms.respiratory`
- **中文題目**：呼吸系統症狀
- **English**：Respiratory Symptoms
- **資料處理方式**：去識別化後納入研究資料；依對應欄位進入模型特徵或文獻規則引擎輸入。
- **題型**：複選
- **必填性**：適用時必填，但可使用「不確定怎麼回答」
- **出現條件**：無額外條件，依題序顯示。
- **作答文字規則**：一般以最近 3 個月為主；呼吸喘選項指定最近 6 個月，反覆肺炎選項指定過去 1 年。
- **後續追問／影響**：若勾選呼吸喘，追問最近 6 個月發生次數。
- **儲存規則**：已回答時：勾選選項=1、未勾選選項=0；整題不確定或不適用時保留 null。

**選項與固定代碼**

| code | 中文選項 | English |
|---|---|---|
| `symptom_persistent_cough` | 持續咳嗽超過 3 週（非感冒引起） | Cough lasting more than 3 weeks and not caused by a cold |
| `symptom_hemoptysis` | 咳血或痰中帶血 | Coughing up blood or blood-streaked sputum |
| `symptom_recurrent_pneumonia` | 一年內反覆發生肺炎 2 次以上 | Pneumonia occurring 2 or more times within 1 year |
| `symptom_chest_pain` | 持續胸痛或胸悶 | Persistent chest pain or tightness |
| `symptom_shortness_of_breath` | 最近 6 個月內曾出現呼吸喘、呼吸急促或比平常更容易喘 | Shortness of breath, rapid breathing, or becoming breathless more easily than usual during the past 6 months |
| `none` | 以上皆無 | None of the above |
| `unknown` | 不確定 | Not sure |

**審核結果**

- [ ] 保留
- [ ] 修改
- [ ] 刪除
- [ ] 待臨床／模型／法規確認
- 修改說明：

---

## 26. 最近 6 個月內，呼吸喘或呼吸急促總共出現過幾次？

- **段落**：近期症狀
- **question_id**：`symptom_shortness_of_breath_repeat_count`
- **資料欄位**：`rule_inputs.symptom_shortness_of_breath_repeat_count`
- **中文題目**：最近 6 個月內，呼吸喘或呼吸急促總共出現過幾次？
- **English**：During the past 6 months, how many times did you experience shortness of breath?
- **資料處理方式**：去識別化後納入研究資料；依對應欄位進入模型特徵或文獻規則引擎輸入。
- **題型**：數字輸入
- **必填性**：適用時必填，但可使用「不確定怎麼回答」
- **出現條件**：僅在勾選「呼吸喘、呼吸急促或更容易喘」時顯示。
- **作答文字規則**：回想最近 6 個月；輸入 1–9 的整數，9 代表 9 次以上；無法確認可使用「不確定怎麼回答」。
- **後續追問／影響**：無直接觸發的額外畫面追問。
- **儲存規則**：有回答時儲存為數值；不確定為 null；條件不適用為 null。

**審核結果**

- [ ] 保留
- [ ] 修改
- [ ] 刪除
- [ ] 待臨床／模型／法規確認
- 修改說明：

---

## 27. 乳房症狀

- **段落**：近期症狀
- **question_id**：`symptoms_breast`
- **資料欄位**：`symptoms.breast`
- **中文題目**：乳房症狀
- **English**：Breast Symptoms
- **資料處理方式**：去識別化後納入研究資料；依對應欄位進入模型特徵或文獻規則引擎輸入。
- **題型**：複選
- **必填性**：適用時必填，但可使用「不確定怎麼回答」
- **出現條件**：僅性別選擇「女性」時顯示。
- **作答文字規則**：僅女性；以最近 3 個月內曾出現的警示狀況作答。
- **後續追問／影響**：無直接觸發的額外畫面追問。
- **儲存規則**：已回答時：勾選選項=1、未勾選選項=0；整題不確定或不適用時保留 null。

**選項與固定代碼**

| code | 中文選項 | English |
|---|---|---|
| `symptom_breast_lump` | 乳房腫塊或局部硬塊 | A breast lump or localized hard area |
| `symptom_nipple_retraction` | 新發生的乳頭凹陷（非天生） | New nipple retraction that was not present from birth |
| `symptom_nipple_discharge` | 乳頭異常分泌物（尤其是血性分泌物） | Abnormal nipple discharge, especially bloody discharge |
| `symptom_breast_skin_change` | 乳房皮膚橘皮樣變化或局部凹陷 | Orange-peel-like breast skin changes or localized dimpling |
| `symptoms_breast.option_05` | 乳房疼痛或脹痛 | Breast pain or tenderness |
| `none` | 以上皆無 | None of the above |
| `unknown` | 不確定 | Not sure |

**審核結果**

- [ ] 保留
- [ ] 修改
- [ ] 刪除
- [ ] 待臨床／模型／法規確認
- 修改說明：

---

## 28. 這個乳房腫塊，情況比較接近哪一種？

- **段落**：近期症狀
- **question_id**：`symptom_breast_lump_course`
- **資料欄位**：`rule_inputs.symptom_breast_lump_course`
- **中文題目**：這個乳房腫塊，情況比較接近哪一種？
- **English**：Since you first noticed the breast lump, which of the following best describes what happened?
- **資料處理方式**：去識別化後納入研究資料；依對應欄位進入模型特徵或文獻規則引擎輸入。
- **題型**：單選
- **必填性**：適用時必填，但可使用「不確定怎麼回答」
- **出現條件**：無額外條件，依題序顯示。
- **作答文字規則**：依題目文字與選項作答。
- **後續追問／影響**：無直接觸發的額外畫面追問。
- **儲存規則**：以固定答案代碼儲存；不確定為 null；條件不適用為 null。

**選項與固定代碼**

| code | 中文選項 | English |
|---|---|---|
| `symptom_breast_lump_course.option_01` | 一直都在，沒有消掉過 | It has stayed present the whole time and never went away |
| `symptom_breast_lump_course.option_02` | 消掉過，但後來又出現 | It went away but came back later |
| `symptom_breast_lump_course.option_03` | 消掉之後就沒有再出現 | It went away and has not come back |
| `symptom_breast_lump_course.option_04` | 不確定怎麼回答 | Not sure how to answer |

**審核結果**

- [ ] 保留
- [ ] 修改
- [ ] 刪除
- [ ] 待臨床／模型／法規確認
- 修改說明：

---

## 29. 這個乳房腫塊，到現在（或第一次到最近一次）大概經過多久？

- **段落**：近期症狀
- **question_id**：`symptom_breast_lump_duration_band`
- **資料欄位**：`rule_inputs.symptom_breast_lump_duration_band`
- **中文題目**：這個乳房腫塊，到現在（或第一次到最近一次）大概經過多久？
- **English**：Roughly how much time has passed for the breast lump, either from onset until now or between the first and most recent occurrence?
- **資料處理方式**：去識別化後納入研究資料；依對應欄位進入模型特徵或文獻規則引擎輸入。
- **題型**：單選
- **必填性**：適用時必填，但可使用「不確定怎麼回答」
- **出現條件**：無額外條件，依題序顯示。
- **作答文字規則**：依題目文字與選項作答。
- **後續追問／影響**：無直接觸發的額外畫面追問。
- **儲存規則**：以固定答案代碼儲存；不確定為 null；條件不適用為 null。

**選項與固定代碼**

| code | 中文選項 | English |
|---|---|---|
| `symptom_breast_lump_duration_band.option_01` | 不到2週 | Less than 2 weeks |
| `symptom_breast_lump_duration_band.option_02` | 2週到不滿6週 | 2 to less than 6 weeks |
| `symptom_breast_lump_duration_band.option_03` | 6週到不滿6個月 | 6 weeks to less than 6 months |
| `symptom_breast_lump_duration_band.option_04` | 6個月以上 | 6 months or more |
| `symptom_breast_lump_duration_band.option_05` | 不確定怎麼回答 | Not sure how to answer |

**審核結果**

- [ ] 保留
- [ ] 修改
- [ ] 刪除
- [ ] 待臨床／模型／法規確認
- 修改說明：

---

## 30. 泌尿系統症狀

- **段落**：近期症狀
- **question_id**：`symptoms_urinary`
- **資料欄位**：`symptoms.urinary`
- **中文題目**：泌尿系統症狀
- **English**：Urinary Symptoms
- **資料處理方式**：去識別化後納入研究資料；依對應欄位進入模型特徵或文獻規則引擎輸入。
- **題型**：複選
- **必填性**：適用時必填，但可使用「不確定怎麼回答」
- **出現條件**：無額外條件，依題序顯示。
- **作答文字規則**：最近 3 個月。肉眼血尿或尿滯留即使 1 次也勾選；其餘需持續、反覆或明顯新發。
- **後續追問／影響**：勾選肉眼血尿、夜尿或頻尿時，分別追問最近 6 個月發生次數。
- **儲存規則**：已回答時：勾選選項=1、未勾選選項=0；整題不確定或不適用時保留 null。

**選項與固定代碼**

| code | 中文選項 | English |
|---|---|---|
| `symptom_urinary_frequency` | 頻尿（白天排尿超過 8 次） | Frequent urination, more than 8 times during the day |
| `symptom_nocturia` | 夜尿增加（晚上起床排尿超過 2 次） | Increased nighttime urination, more than 2 times per night |
| `symptom_weak_urine_stream` | 尿流變細或排尿無力 | Weak or narrowed urine stream |
| `symptom_urinary_hesitancy` | 排尿困難（需用力才能排出） | Difficulty urinating or needing to strain |
| `symptom_interrupted_urine_flow` | 排尿中斷（排尿時尿流突然停止） | Interrupted urine flow |
| `symptom_hematuria_visible` | 肉眼可見尿液呈紅色、粉紅色或帶血 | Visible red, pink, or blood-stained urine |
| `symptom_hematuria` | 尿液外觀看不出血，但尿液檢查曾發現潛血 | Blood found on a urine test without visible blood |
| `symptom_dysuria` | 排尿疼痛或有灼熱感 | Pain or burning when urinating |
| `none` | 以上皆無 | None of the above |
| `unknown` | 不確定 | Not sure |

**審核結果**

- [ ] 保留
- [ ] 修改
- [ ] 刪除
- [ ] 待臨床／模型／法規確認
- 修改說明：

---

## 31. 男性生殖系統症狀

- **段落**：近期症狀
- **question_id**：`symptoms_male_reproductive`
- **資料欄位**：`symptoms.male_reproductive`
- **中文題目**：男性生殖系統症狀
- **English**：Male Reproductive Symptoms
- **資料處理方式**：去識別化後納入研究資料；依對應欄位進入模型特徵或文獻規則引擎輸入。
- **題型**：複選
- **必填性**：適用時必填，但可使用「不確定怎麼回答」
- **出現條件**：僅性別選擇「男性」時顯示。
- **作答文字規則**：僅男性；一般回想最近 3 個月。腫塊、腫大與尿滯留即使 1 次也勾選。
- **後續追問／影響**：勾選睾丸疼痛後追問發生型態；勾選睾丸腫塊也可觸發廣義腫塊次數追問。
- **儲存規則**：已回答時：勾選選項=1、未勾選選項=0；整題不確定或不適用時保留 null。

**選項與固定代碼**

| code | 中文選項 | English |
|---|---|---|
| `symptom_testicular_lump` | 睪丸摸到腫塊或硬塊 | A lump or hard area felt in a testicle |
| `symptom_testicular_swelling` | 單側或雙側睪丸明顯腫大 | Noticeable swelling of one or both testicles |
| `symptom_scrotal_swelling` | 陰囊明顯腫大 | Noticeable swelling of the scrotum |
| `symptom_testicular_pain` | 睪丸疼痛或沉重感 | Testicular pain or a feeling of heaviness |
| `symptom_groin_pain` | 腹股溝持續或反覆疼痛 | Persistent or recurrent groin pain |
| `symptom_urinary_retention` | 曾突然完全無法排尿，需要就醫處理 | A sudden complete inability to urinate that required medical care |
| `symptom_impotence` | 新發生或明顯惡化的勃起功能障礙 | New or clearly worsened erectile dysfunction |
| `none` | 以上皆無 | None of the above |
| `unknown` | 不確定 | Not sure |

**審核結果**

- [ ] 保留
- [ ] 修改
- [ ] 刪除
- [ ] 待臨床／模型／法規確認
- 修改說明：

---

## 32. 這個睪丸腫塊，情況比較接近哪一種？

- **段落**：近期症狀
- **question_id**：`symptom_testicular_lump_course`
- **資料欄位**：`rule_inputs.symptom_testicular_lump_course`
- **中文題目**：這個睪丸腫塊，情況比較接近哪一種？
- **English**：Since you first noticed the testicular lump, which of the following best describes what happened?
- **資料處理方式**：去識別化後納入研究資料；依對應欄位進入模型特徵或文獻規則引擎輸入。
- **題型**：單選
- **必填性**：適用時必填，但可使用「不確定怎麼回答」
- **出現條件**：無額外條件，依題序顯示。
- **作答文字規則**：依題目文字與選項作答。
- **後續追問／影響**：無直接觸發的額外畫面追問。
- **儲存規則**：以固定答案代碼儲存；不確定為 null；條件不適用為 null。

**選項與固定代碼**

| code | 中文選項 | English |
|---|---|---|
| `symptom_testicular_lump_course.option_01` | 一直都在，沒有消掉過 | It has stayed present the whole time and never went away |
| `symptom_testicular_lump_course.option_02` | 消掉過，但後來又出現 | It went away but came back later |
| `symptom_testicular_lump_course.option_03` | 消掉之後就沒有再出現 | It went away and has not come back |
| `symptom_testicular_lump_course.option_04` | 不確定怎麼回答 | Not sure how to answer |

**審核結果**

- [ ] 保留
- [ ] 修改
- [ ] 刪除
- [ ] 待臨床／模型／法規確認
- 修改說明：

---

## 33. 這個睪丸腫塊，到現在（或第一次到最近一次）大概經過多久？

- **段落**：近期症狀
- **question_id**：`symptom_testicular_lump_duration_band`
- **資料欄位**：`rule_inputs.symptom_testicular_lump_duration_band`
- **中文題目**：這個睪丸腫塊，到現在（或第一次到最近一次）大概經過多久？
- **English**：Roughly how much time has passed for the testicular lump, either from onset until now or between the first and most recent occurrence?
- **資料處理方式**：去識別化後納入研究資料；依對應欄位進入模型特徵或文獻規則引擎輸入。
- **題型**：單選
- **必填性**：適用時必填，但可使用「不確定怎麼回答」
- **出現條件**：無額外條件，依題序顯示。
- **作答文字規則**：依題目文字與選項作答。
- **後續追問／影響**：無直接觸發的額外畫面追問。
- **儲存規則**：以固定答案代碼儲存；不確定為 null；條件不適用為 null。

**選項與固定代碼**

| code | 中文選項 | English |
|---|---|---|
| `symptom_testicular_lump_duration_band.option_01` | 不到2週 | Less than 2 weeks |
| `symptom_testicular_lump_duration_band.option_02` | 2週到不滿6週 | 2 to less than 6 weeks |
| `symptom_testicular_lump_duration_band.option_03` | 6週到不滿6個月 | 6 weeks to less than 6 months |
| `symptom_testicular_lump_duration_band.option_04` | 6個月以上 | 6 months or more |
| `symptom_testicular_lump_duration_band.option_05` | 不確定怎麼回答 | Not sure how to answer |

**審核結果**

- [ ] 保留
- [ ] 修改
- [ ] 刪除
- [ ] 待臨床／模型／法規確認
- 修改說明：

---

## 34. 睪丸疼痛發生的情況

- **段落**：近期症狀
- **question_id**：`testicular_pain_pattern`
- **資料欄位**：`symptoms.follow_up.testicular_pain_pattern`
- **中文題目**：睪丸疼痛發生的情況
- **English**：Pattern of testicular pain
- **資料處理方式**：去識別化後納入研究資料；依對應欄位進入模型特徵或文獻規則引擎輸入。
- **題型**：單選
- **必填性**：適用時必填，但可使用「不確定怎麼回答」
- **出現條件**：僅性別為男性，且在「男性生殖系統症狀」勾選「睾丸疼痛或沉重感」時顯示。
- **作答文字規則**：另存發生型態，主症狀欄位仍僅記錄有／無。
- **後續追問／影響**：無直接觸發的額外畫面追問。
- **儲存規則**：以固定答案代碼儲存；不確定為 null；條件不適用為 null。

**選項與固定代碼**

| code | 中文選項 | English |
|---|---|---|
| `testicular_pain_pattern.option_01` | 僅發生 1 次 | Occurred once |
| `testicular_pain_pattern.option_02` | 反覆發生 2 次以上 | Occurred 2 or more times |
| `testicular_pain_pattern.option_03` | 持續存在 | Persisted continuously |
| `unknown` | 不確定 | Not sure |

**審核結果**

- [ ] 保留
- [ ] 修改
- [ ] 刪除
- [ ] 待臨床／模型／法規確認
- 修改說明：

---

## 35. 婦科相關症狀

- **段落**：近期症狀
- **question_id**：`symptoms_gynecological`
- **資料欄位**：`symptoms.gynecological`
- **中文題目**：婦科相關症狀
- **English**：Gynecological Symptoms
- **資料處理方式**：去識別化後納入研究資料；依對應欄位進入模型特徵或文獻規則引擎輸入。
- **題型**：複選
- **必填性**：適用時必填，但可使用「不確定怎麼回答」
- **出現條件**：僅性別選擇「女性」時顯示。
- **作答文字規則**：僅女性；最近 3 個月。性交後、月經間或停經後出血即使 1 次也勾選。
- **後續追問／影響**：勾選骨盆腔不適或腹圍增加時，追問發生次數。
- **儲存規則**：已回答時：勾選選項=1、未勾選選項=0；整題不確定或不適用時保留 null。

**選項與固定代碼**

| code | 中文選項 | English |
|---|---|---|
| `symptom_postcoital_bleeding` | 性交後出血 | Bleeding after sexual intercourse |
| `symptom_intermenstrual_bleeding` | 兩次月經之間出血 | Bleeding between menstrual periods |
| `symptom_abnormal_vaginal_bleeding` | 其他月經以外的異常陰道出血 | Other abnormal vaginal bleeding outside menstruation |
| `symptom_postmenopausal_bleeding` | 停經後陰道出血 | Vaginal bleeding after menopause |
| `symptom_heavy_irregular_menstruation` | 月經異常增多或不規則出血 | Unusually heavy menstruation or irregular bleeding |
| `symptom_abnormal_vaginal_discharge` | 持續或反覆的異常陰道分泌物 | Persistent or recurrent abnormal vaginal discharge |
| `symptom_pelvic_pain` | 持續或反覆的骨盆腔疼痛 | Persistent or recurrent pelvic pain |
| `symptom_pelvic_discomfort_or_increased_girth` | 骨盆腔不適或腹圍明顯增加 | Pelvic discomfort or a noticeable increase in abdominal girth |
| `none` | 以上皆無 | None of the above |
| `unknown` | 不確定 | Not sure |

**審核結果**

- [ ] 保留
- [ ] 修改
- [ ] 刪除
- [ ] 待臨床／模型／法規確認
- 修改說明：

---

## 36. 最近 6 個月內，骨盆腔不適或腹圍增加總共出現過幾次？

- **段落**：近期症狀
- **question_id**：`symptom_pelvic_discomfort_or_increased_girth_repeat_count`
- **資料欄位**：`rule_inputs.symptom_pelvic_discomfort_or_increased_girth_repeat_count`
- **中文題目**：最近 6 個月內，骨盆腔不適或腹圍增加總共出現過幾次？
- **English**：During the past 6 months, how many times did you experience pelvic discomfort or increased abdominal girth?
- **資料處理方式**：去識別化後納入研究資料；依對應欄位進入模型特徵或文獻規則引擎輸入。
- **題型**：數字輸入
- **必填性**：適用時必填，但可使用「不確定怎麼回答」
- **出現條件**：僅在勾選「骨盆腔不適或腹圍明顯增加」時顯示。
- **作答文字規則**：回想最近 6 個月；輸入 1–9 的整數，9 代表 9 次以上；無法確認可使用「不確定怎麼回答」。
- **後續追問／影響**：無直接觸發的額外畫面追問。
- **儲存規則**：有回答時儲存為數值；不確定為 null；條件不適用為 null。

**審核結果**

- [ ] 保留
- [ ] 修改
- [ ] 刪除
- [ ] 待臨床／模型／法規確認
- 修改說明：

---

## 37. 口腔與喉嚨症狀

- **段落**：近期症狀
- **question_id**：`symptoms_oral_throat`
- **資料欄位**：`symptoms.oral_throat`
- **中文題目**：口腔與喉嚨症狀
- **English**：Oral and Throat Symptoms
- **資料處理方式**：去識別化後納入研究資料；依對應欄位進入模型特徵或文獻規則引擎輸入。
- **題型**：複選
- **必填性**：適用時必填，但可使用「不確定怎麼回答」
- **出現條件**：無額外條件，依題序顯示。
- **作答文字規則**：最近 3 個月；個別選項已設 2 週或 3 週的持續門檻。
- **後續追問／影響**：勾選喉嚨痛、口腔潰痑或白／紅斑時，追問發生次數；口腔兩類症狀至少 2 次時再追問最短間隔。
- **儲存規則**：已回答時：勾選選項=1、未勾選選項=0；整題不確定或不適用時保留 null。

**選項與固定代碼**

| code | 中文選項 | English |
|---|---|---|
| `symptom_oral_ulcer` | 口腔潰瘍超過 2 週未癒合 | An oral ulcer that has not healed after more than 2 weeks |
| `symptom_hoarseness` | 持續聲音沙啞超過 3 週（非感冒引起） | Hoarseness lasting more than 3 weeks and not caused by a cold |
| `symptom_oral_white_red_patch` | 口腔白斑或紅斑 | A white or red patch in the mouth |
| `symptom_sore_throat` | 持續或反覆喉嚨痛（非一般感冒） | Persistent or recurrent sore throat not explained by a common cold |
| `symptom_otalgia` | 持續或反覆耳痛，且耳部檢查沒有明確原因 | Persistent or recurrent ear pain without a clear ear-related cause |
| `symptom_aspiration_on_liquids` | 喝水或喝湯時容易嗆到 | Choking or coughing when drinking water or soup |
| `none` | 以上皆無 | None of the above |
| `unknown` | 不確定 | Not sure |

**審核結果**

- [ ] 保留
- [ ] 修改
- [ ] 刪除
- [ ] 待臨床／模型／法規確認
- 修改說明：

---

## 38. 最近 6 個月內，口腔潰瘍總共出現過幾次？

- **段落**：近期症狀
- **question_id**：`symptom_oral_ulcer_repeat_count`
- **資料欄位**：`rule_inputs.symptom_oral_ulcer_repeat_count`
- **中文題目**：最近 6 個月內，口腔潰瘍總共出現過幾次？
- **English**：During the past 6 months, how many times did you experience an oral ulcer?
- **資料處理方式**：去識別化後納入研究資料；依對應欄位進入模型特徵或文獻規則引擎輸入。
- **題型**：數字輸入
- **必填性**：適用時必填，但可使用「不確定怎麼回答」
- **出現條件**：僅在勾選「口腔潰痑超過 2 週未癒合」時顯示。
- **作答文字規則**：回想最近 6 個月；輸入 1–9 的整數，9 代表 9 次以上；無法確認可使用「不確定怎麼回答」。
- **後續追問／影響**：若回答 2 次以上，追問最短間隔天數。
- **儲存規則**：有回答時儲存為數值；不確定為 null；條件不適用為 null。

**審核結果**

- [ ] 保留
- [ ] 修改
- [ ] 刪除
- [ ] 待臨床／模型／法規確認
- 修改說明：

---

## 39. 最近 6 個月內，兩次口腔潰瘍之間最短相隔幾天？

- **段落**：近期症狀
- **question_id**：`symptom_oral_ulcer_interval_days`
- **資料欄位**：`rule_inputs.symptom_oral_ulcer_interval_days`
- **中文題目**：最近 6 個月內，兩次口腔潰瘍之間最短相隔幾天？
- **English**：During the past 6 months, what was the shortest interval in days between two episodes of an oral ulcer?
- **資料處理方式**：去識別化後納入研究資料；依對應欄位進入模型特徵或文獻規則引擎輸入。
- **題型**：數字輸入
- **必填性**：適用時必填，但可使用「不確定怎麼回答」
- **出現條件**：僅對應次數題 `symptom_oral_ulcer_repeat_count` 為 2 次以上時顯示。
- **作答文字規則**：回想最近 6 個月；輸入兩次可分開辨識的發生狀況之間最短間隔，範圍 1–180 天。
- **後續追問／影響**：無直接觸發的額外畫面追問。
- **儲存規則**：有回答時儲存為數值；不確定為 null；條件不適用為 null。

**審核結果**

- [ ] 保留
- [ ] 修改
- [ ] 刪除
- [ ] 待臨床／模型／法規確認
- 修改說明：

---

## 40. 最近 6 個月內，喉嚨痛總共出現過幾次？

- **段落**：近期症狀
- **question_id**：`symptom_sore_throat_repeat_count`
- **資料欄位**：`rule_inputs.symptom_sore_throat_repeat_count`
- **中文題目**：最近 6 個月內，喉嚨痛總共出現過幾次？
- **English**：During the past 6 months, how many times did you experience sore throat?
- **資料處理方式**：去識別化後納入研究資料；依對應欄位進入模型特徵或文獻規則引擎輸入。
- **題型**：數字輸入
- **必填性**：適用時必填，但可使用「不確定怎麼回答」
- **出現條件**：僅在勾選「持續或反覆喉嚨痛」時顯示。
- **作答文字規則**：回想最近 6 個月；輸入 1–9 的整數，9 代表 9 次以上；無法確認可使用「不確定怎麼回答」。
- **後續追問／影響**：無直接觸發的額外畫面追問。
- **儲存規則**：有回答時儲存為數值；不確定為 null；條件不適用為 null。

**審核結果**

- [ ] 保留
- [ ] 修改
- [ ] 刪除
- [ ] 待臨床／模型／法規確認
- 修改說明：

---

## 41. 最近 6 個月內，上述口腔症狀總共出現過幾次？

- **段落**：近期症狀
- **question_id**：`symptom_mouth_symptoms_repeat_count`
- **資料欄位**：`rule_inputs.symptom_mouth_symptoms_repeat_count`
- **中文題目**：最近 6 個月內，上述口腔症狀總共出現過幾次？
- **English**：During the past 6 months, how many times did you experience the oral symptoms selected above?
- **資料處理方式**：去識別化後納入研究資料；依對應欄位進入模型特徵或文獻規則引擎輸入。
- **題型**：數字輸入
- **必填性**：適用時必填，但可使用「不確定怎麼回答」
- **出現條件**：僅在勾選「口腔潰痑」或「口腔白斑／紅斑」任一項時顯示。
- **作答文字規則**：回想最近 6 個月；輸入 1–9 的整數，9 代表 9 次以上；無法確認可使用「不確定怎麼回答」。
- **後續追問／影響**：若回答 2 次以上，追問口腔症狀組合的最短間隔天數。
- **儲存規則**：有回答時儲存為數值；不確定為 null；條件不適用為 null。

**審核結果**

- [ ] 保留
- [ ] 修改
- [ ] 刪除
- [ ] 待臨床／模型／法規確認
- 修改說明：

---

## 42. 最近 6 個月內，兩次上述口腔症狀之間最短相隔幾天？

- **段落**：近期症狀
- **question_id**：`symptom_mouth_symptoms_interval_days`
- **資料欄位**：`rule_inputs.symptom_mouth_symptoms_interval_days`
- **中文題目**：最近 6 個月內，兩次上述口腔症狀之間最短相隔幾天？
- **English**：During the past 6 months, what was the shortest interval in days between two episodes of the oral symptoms selected above?
- **資料處理方式**：去識別化後納入研究資料；依對應欄位進入模型特徵或文獻規則引擎輸入。
- **題型**：數字輸入
- **必填性**：適用時必填，但可使用「不確定怎麼回答」
- **出現條件**：僅對應次數題 `symptom_mouth_symptoms_repeat_count` 為 2 次以上時顯示。
- **作答文字規則**：回想最近 6 個月；輸入兩次可分開辨識的發生狀況之間最短間隔，範圍 1–180 天。
- **後續追問／影響**：無直接觸發的額外畫面追問。
- **儲存規則**：有回答時儲存為數值；不確定為 null；條件不適用為 null。

**審核結果**

- [ ] 保留
- [ ] 修改
- [ ] 刪除
- [ ] 待臨床／模型／法規確認
- 修改說明：

---

## 43. 頭頸與鼻部症狀

- **段落**：近期症狀
- **question_id**：`symptoms_head_neck_nasal`
- **資料欄位**：`symptoms.head_neck_nasal`
- **中文題目**：頭頸與鼻部症狀
- **English**：Head, Neck, and Nasal Symptoms
- **資料處理方式**：去識別化後納入研究資料；依對應欄位進入模型特徵或文獻規則引擎輸入。
- **題型**：複選
- **必填性**：適用時必填，但可使用「不確定怎麼回答」
- **出現條件**：無額外條件，依題序顯示。
- **作答文字規則**：最近 3 個月。新腫塊即使只發現 1 次也勾選；鼻部症狀需持續、反覆或單側。
- **後續追問／影響**：勾選任一頭頸、頸部或鼻部腫塊可觸發廣義腫塊次數追問。
- **儲存規則**：已回答時：勾選選項=1、未勾選選項=0；整題不確定或不適用時保留 null。

**選項與固定代碼**

| code | 中文選項 | English |
|---|---|---|
| `symptom_neck_lump` | 頸部摸得到腫塊或硬塊 | A palpable lump or hard mass in the neck |
| `symptom_head_neck_mass` | 頭部、臉部或頸部出現新的腫塊 | A new mass in the head, face, or neck |
| `symptom_nasal_mass` | 鼻腔內或鼻部出現腫塊 | A mass in or around the nose |
| `symptom_nasal_discharge` | 持續、反覆或單側鼻塞／鼻漏 | Persistent, recurrent, or one-sided nasal blockage or discharge |
| `symptom_epistaxis` | 不明原因流鼻血 | Unexplained nosebleeds |
| `symptom_blood_streaked_nasal_discharge` | 鼻涕或痰中帶血絲 | Blood-streaked nasal discharge or phlegm |
| `symptom_unilateral_aural_fullness_or_hearing_loss` | 單側耳朵悶塞感或聽力變差 | A blocked feeling or reduced hearing in one ear |
| `symptom_tinnitus` | 耳鳴 | Ringing in the ears |
| `symptom_diplopia` | 看東西出現雙影（複視） | Double vision |
| `symptom_unilateral_facial_numbness` | 單側臉部麻木 | Numbness on one side of the face |
| `none` | 以上皆無 | None of the above |
| `unknown` | 不確定 | Not sure |

**審核結果**

- [ ] 保留
- [ ] 修改
- [ ] 刪除
- [ ] 待臨床／模型／法規確認
- 修改說明：

---

## 44. 你剛才提到不只一處腫塊，接下來想請你針對其中一個回答，請問是哪一個？

- **段落**：近期症狀
- **question_id**：`symptom_hn_lump_site`
- **資料欄位**：`rule_inputs.symptom_hn_lump_site`
- **中文題目**：你剛才提到不只一處腫塊，接下來想請你針對其中一個回答，請問是哪一個？
- **English**：You mentioned more than one lump earlier. We would like you to answer the next questions about just one of them -- which one?
- **資料處理方式**：去識別化後納入研究資料；依對應欄位進入模型特徵或文獻規則引擎輸入。
- **題型**：單選
- **必填性**：適用時必填，但可使用「不確定怎麼回答」
- **出現條件**：無額外條件，依題序顯示。
- **作答文字規則**：依題目文字與選項作答。
- **後續追問／影響**：無直接觸發的額外畫面追問。
- **儲存規則**：以固定答案代碼儲存；不確定為 null；條件不適用為 null。

**選項與固定代碼**

| code | 中文選項 | English |
|---|---|---|
| `symptom_hn_lump_site.option_01` | 頸部腫塊 | Neck lump |
| `symptom_hn_lump_site.option_02` | 頭臉頸腫塊 | Head/face/neck lump |
| `symptom_hn_lump_site.option_03` | 鼻部腫塊 | Nasal lump |

**審核結果**

- [ ] 保留
- [ ] 修改
- [ ] 刪除
- [ ] 待臨床／模型／法規確認
- 修改說明：

---

## 45. 這個腫塊，情況比較接近哪一種？

- **段落**：近期症狀
- **question_id**：`symptom_hn_lump_course`
- **資料欄位**：`rule_inputs.symptom_hn_lump_course`
- **中文題目**：這個腫塊，情況比較接近哪一種？
- **English**：Since you first noticed the lump, which of the following best describes what happened?
- **資料處理方式**：去識別化後納入研究資料；依對應欄位進入模型特徵或文獻規則引擎輸入。
- **題型**：單選
- **必填性**：適用時必填，但可使用「不確定怎麼回答」
- **出現條件**：無額外條件，依題序顯示。
- **作答文字規則**：依題目文字與選項作答。
- **後續追問／影響**：無直接觸發的額外畫面追問。
- **儲存規則**：以固定答案代碼儲存；不確定為 null；條件不適用為 null。

**選項與固定代碼**

| code | 中文選項 | English |
|---|---|---|
| `symptom_hn_lump_course.option_01` | 一直都在，沒有消掉過 | It has stayed present the whole time and never went away |
| `symptom_hn_lump_course.option_02` | 消掉過，但後來又出現 | It went away but came back later |
| `symptom_hn_lump_course.option_03` | 消掉之後就沒有再出現 | It went away and has not come back |
| `symptom_hn_lump_course.option_04` | 不確定怎麼回答 | Not sure how to answer |

**審核結果**

- [ ] 保留
- [ ] 修改
- [ ] 刪除
- [ ] 待臨床／模型／法規確認
- 修改說明：

---

## 46. 這個腫塊，到現在（或第一次到最近一次）大概經過多久？

- **段落**：近期症狀
- **question_id**：`symptom_hn_lump_duration_band`
- **資料欄位**：`rule_inputs.symptom_hn_lump_duration_band`
- **中文題目**：這個腫塊，到現在（或第一次到最近一次）大概經過多久？
- **English**：Roughly how much time has passed for the lump, either from onset until now or between the first and most recent occurrence?
- **資料處理方式**：去識別化後納入研究資料；依對應欄位進入模型特徵或文獻規則引擎輸入。
- **題型**：單選
- **必填性**：適用時必填，但可使用「不確定怎麼回答」
- **出現條件**：無額外條件，依題序顯示。
- **作答文字規則**：依題目文字與選項作答。
- **後續追問／影響**：無直接觸發的額外畫面追問。
- **儲存規則**：以固定答案代碼儲存；不確定為 null；條件不適用為 null。

**選項與固定代碼**

| code | 中文選項 | English |
|---|---|---|
| `symptom_hn_lump_duration_band.option_01` | 不到2週 | Less than 2 weeks |
| `symptom_hn_lump_duration_band.option_02` | 2週到不滿6週 | 2 to less than 6 weeks |
| `symptom_hn_lump_duration_band.option_03` | 6週到不滿6個月 | 6 weeks to less than 6 months |
| `symptom_hn_lump_duration_band.option_04` | 6個月以上 | 6 months or more |
| `symptom_hn_lump_duration_band.option_05` | 不確定怎麼回答 | Not sure how to answer |

**審核結果**

- [ ] 保留
- [ ] 修改
- [ ] 刪除
- [ ] 待臨床／模型／法規確認
- 修改說明：

---

## 47. 最近 6 個月內，原因不明的腫塊總共出現過幾次？

- **段落**：近期症狀
- **question_id**：`symptom_mass_repeat_count`
- **資料欄位**：`rule_inputs.symptom_mass_repeat_count`
- **中文題目**：最近 6 個月內，原因不明的腫塊總共出現過幾次？
- **English**：During the past 6 months, how many times did you experience an unexplained lump?
- **資料處理方式**：去識別化後納入研究資料；依對應欄位進入模型特徵或文獻規則引擎輸入。
- **題型**：數字輸入
- **必填性**：適用時必填，但可使用「不確定怎麼回答」
- **出現條件**：僅在任一腫塊母項為陽性：全身不明腫塊、頸部腫塊、頭臉頸腫塊、鼻部腫塊、乳房腫塊或睾丸腫塊時顯示。
- **作答文字規則**：回想最近 6 個月；輸入 1–9 的整數，9 代表 9 次以上；無法確認可使用「不確定怎麼回答」。
- **後續追問／影響**：若回答 2 次以上，追問兩次之間最短間隔天數。
- **儲存規則**：有回答時儲存為數值；不確定為 null；條件不適用為 null。

**審核結果**

- [ ] 保留
- [ ] 修改
- [ ] 刪除
- [ ] 待臨床／模型／法規確認
- 修改說明：

---

## 48. 最近 6 個月內，兩次原因不明的腫塊之間最短相隔幾天？

- **段落**：近期症狀
- **question_id**：`symptom_mass_interval_days`
- **資料欄位**：`rule_inputs.symptom_mass_interval_days`
- **中文題目**：最近 6 個月內，兩次原因不明的腫塊之間最短相隔幾天？
- **English**：During the past 6 months, what was the shortest interval in days between two episodes of an unexplained lump?
- **資料處理方式**：去識別化後納入研究資料；依對應欄位進入模型特徵或文獻規則引擎輸入。
- **題型**：數字輸入
- **必填性**：適用時必填，但可使用「不確定怎麼回答」
- **出現條件**：僅對應次數題 `symptom_mass_repeat_count` 為 2 次以上時顯示。
- **作答文字規則**：回想最近 6 個月；輸入兩次可分開辨識的發生狀況之間最短間隔，範圍 1–180 天。
- **後續追問／影響**：無直接觸發的額外畫面追問。
- **儲存規則**：有回答時儲存為數值；不確定為 null；條件不適用為 null。

**審核結果**

- [ ] 保留
- [ ] 修改
- [ ] 刪除
- [ ] 待臨床／模型／法規確認
- 修改說明：

---

## 49. 神經系統症狀

- **段落**：近期症狀
- **question_id**：`symptoms_neurological`
- **資料欄位**：`symptoms.neurological`
- **中文題目**：神經系統症狀
- **English**：Neurological Symptoms
- **資料處理方式**：去識別化後納入研究資料；依對應欄位進入模型特徵或文獻規則引擎輸入。
- **題型**：複選
- **必填性**：適用時必填，但可使用「不確定怎麼回答」
- **出現條件**：無額外條件，依題序顯示。
- **作答文字規則**：最近 3 個月；勾選新發、持續或明顯異於過去狀況的症狀。
- **後續追問／影響**：無直接觸發的額外畫面追問。
- **儲存規則**：已回答時：勾選選項=1、未勾選選項=0；整題不確定或不適用時保留 null。

**選項與固定代碼**

| code | 中文選項 | English |
|---|---|---|
| `symptom_new_headache` | 新發生的持續頭痛（非過去的偏頭痛模式） | A new persistent headache that differs from a previous migraine pattern |
| `symptom_seizure` | 新發生的癲癇或抽搐 | A new seizure or convulsion |
| `symptom_visual_change` | 視力模糊或視野缺損（非近視或老花） | Blurred vision or visual field loss not explained by myopia or presbyopia |
| `symptom_limb_weakness_numbness` | 肢體無力或麻木 | Weakness or numbness in an arm or leg |
| `symptom_personality_memory_change` | 人格改變或記憶力明顯衰退 | Personality change or a marked decline in memory |
| `none` | 以上皆無 | None of the above |
| `unknown` | 不確定 | Not sure |

**審核結果**

- [ ] 保留
- [ ] 修改
- [ ] 刪除
- [ ] 待臨床／模型／法規確認
- 修改說明：

---

## 50. 骨骼、血液與淋巴症狀

- **段落**：近期症狀
- **question_id**：`symptoms_bone_hematologic`
- **資料欄位**：`symptoms.bone_hematologic`
- **中文題目**：骨骼、血液與淋巴症狀
- **English**：Bone, Blood, and Lymphatic Symptoms
- **資料處理方式**：去識別化後納入研究資料；依對應欄位進入模型特徵或文獻規則引擎輸入。
- **題型**：複選
- **必填性**：適用時必填，但可使用「不確定怎麼回答」
- **出現條件**：無額外條件，依題序顯示。
- **作答文字規則**：一般以最近 3 個月為主；反覆感染選項指定過去 1 年。
- **後續追問／影響**：勾選持續背痛時，追問最近 6 個月發生次數。
- **儲存規則**：已回答時：勾選選項=1、未勾選選項=0；整題不確定或不適用時保留 null。

**選項與固定代碼**

| code | 中文選項 | English |
|---|---|---|
| `symptom_persistent_back_pain` | 持續背痛（非外傷或肌肉引起） | Persistent back pain not explained by injury or muscle strain |
| `symptom_rib_pain` | 持續或反覆的肋骨疼痛 | Persistent or recurrent rib pain |
| `symptom_bone_pain_other` | 其他部位持續或反覆的骨骼疼痛 | Persistent or recurrent bone pain elsewhere |
| `symptom_joint_pain` | 持續或反覆的關節疼痛，且原因不明 | Persistent or recurrent unexplained joint pain |
| `symptom_nosebleeds` | 反覆或原因不明的鼻出血 | Recurrent or unexplained nosebleeds |
| `symptom_recurrent_infection` | 一年內反覆感染 3 次以上，或感染久久不癒 | Repeated infections 3 or more times within 1 year, or an infection that does not resolve |
| `symptom_easy_bruising_bleeding` | 容易瘀青或異常出血（小傷口出血久不止） | Easy bruising or unusual bleeding, including prolonged bleeding from a small wound |
| `symptom_lymphadenopathy` | 淋巴結腫大（頸部、腋下或鼠蹊部腫塊） | Enlarged lymph nodes or lumps in the neck, armpit, or groin |
| `none` | 以上皆無 | None of the above |
| `unknown` | 不確定 | Not sure |

**審核結果**

- [ ] 保留
- [ ] 修改
- [ ] 刪除
- [ ] 待臨床／模型／法規確認
- 修改說明：

---

## 51. 最近 6 個月內，背痛總共出現過幾次？

- **段落**：近期症狀
- **question_id**：`symptom_back_pain_repeat_count`
- **資料欄位**：`rule_inputs.symptom_back_pain_repeat_count`
- **中文題目**：最近 6 個月內，背痛總共出現過幾次？
- **English**：During the past 6 months, how many times did you experience back pain?
- **資料處理方式**：去識別化後納入研究資料；依對應欄位進入模型特徵或文獻規則引擎輸入。
- **題型**：數字輸入
- **必填性**：適用時必填，但可使用「不確定怎麼回答」
- **出現條件**：僅在勾選「持續背痛」時顯示。
- **作答文字規則**：回想最近 6 個月；輸入 1–9 的整數，9 代表 9 次以上；無法確認可使用「不確定怎麼回答」。
- **後續追問／影響**：無直接觸發的額外畫面追問。
- **儲存規則**：有回答時儲存為數值；不確定為 null；條件不適用為 null。

**審核結果**

- [ ] 保留
- [ ] 修改
- [ ] 刪除
- [ ] 待臨床／模型／法規確認
- 修改說明：

---

## 52. 這個腫起來的淋巴結，情況比較接近哪一種？

- **段落**：近期症狀
- **question_id**：`symptom_lymphadenopathy_course`
- **資料欄位**：`rule_inputs.symptom_lymphadenopathy_course`
- **中文題目**：這個腫起來的淋巴結，情況比較接近哪一種？
- **English**：Since you first noticed the enlarged lymph node, which of the following best describes what happened?
- **資料處理方式**：去識別化後納入研究資料；依對應欄位進入模型特徵或文獻規則引擎輸入。
- **題型**：單選
- **必填性**：適用時必填，但可使用「不確定怎麼回答」
- **出現條件**：無額外條件，依題序顯示。
- **作答文字規則**：依題目文字與選項作答。
- **後續追問／影響**：無直接觸發的額外畫面追問。
- **儲存規則**：以固定答案代碼儲存；不確定為 null；條件不適用為 null。

**選項與固定代碼**

| code | 中文選項 | English |
|---|---|---|
| `symptom_lymphadenopathy_course.option_01` | 一直都在，沒有消掉過 | It has stayed present the whole time and never went away |
| `symptom_lymphadenopathy_course.option_02` | 消掉過，但後來又出現 | It went away but came back later |
| `symptom_lymphadenopathy_course.option_03` | 消掉之後就沒有再出現 | It went away and has not come back |
| `symptom_lymphadenopathy_course.option_04` | 不確定怎麼回答 | Not sure how to answer |

**審核結果**

- [ ] 保留
- [ ] 修改
- [ ] 刪除
- [ ] 待臨床／模型／法規確認
- 修改說明：

---

## 53. 這個腫起來的淋巴結，到現在（或第一次到最近一次）大概經過多久？

- **段落**：近期症狀
- **question_id**：`symptom_lymphadenopathy_duration_band`
- **資料欄位**：`rule_inputs.symptom_lymphadenopathy_duration_band`
- **中文題目**：這個腫起來的淋巴結，到現在（或第一次到最近一次）大概經過多久？
- **English**：Roughly how much time has passed for the enlarged lymph node, either from onset until now or between the first and most recent occurrence?
- **資料處理方式**：去識別化後納入研究資料；依對應欄位進入模型特徵或文獻規則引擎輸入。
- **題型**：單選
- **必填性**：適用時必填，但可使用「不確定怎麼回答」
- **出現條件**：無額外條件，依題序顯示。
- **作答文字規則**：依題目文字與選項作答。
- **後續追問／影響**：無直接觸發的額外畫面追問。
- **儲存規則**：以固定答案代碼儲存；不確定為 null；條件不適用為 null。

**選項與固定代碼**

| code | 中文選項 | English |
|---|---|---|
| `symptom_lymphadenopathy_duration_band.option_01` | 不到2週 | Less than 2 weeks |
| `symptom_lymphadenopathy_duration_band.option_02` | 2週到不滿6週 | 2 to less than 6 weeks |
| `symptom_lymphadenopathy_duration_band.option_03` | 6週到不滿6個月 | 6 weeks to less than 6 months |
| `symptom_lymphadenopathy_duration_band.option_04` | 6個月以上 | 6 months or more |
| `symptom_lymphadenopathy_duration_band.option_05` | 不確定怎麼回答 | Not sure how to answer |

**審核結果**

- [ ] 保留
- [ ] 修改
- [ ] 刪除
- [ ] 待臨床／模型／法規確認
- 修改說明：

---

## 54. 最近 6 個月內，您是否曾有便秘，例如排便困難或排便次數減少？

- **段落**：近期症狀
- **question_id**：`constipation`
- **資料欄位**：`rule_inputs.symptom_constipation`
- **中文題目**：最近 6 個月內，您是否曾有便秘，例如排便困難或排便次數減少？
- **English**：During the past 6 months, have you had constipation, such as difficulty passing stool or fewer bowel movements?
- **資料處理方式**：去識別化後納入研究資料；依對應欄位進入模型特徵或文獻規則引擎輸入。
- **題型**：單選
- **必填性**：適用時必填，但可使用「不確定怎麼回答」
- **出現條件**：併入「腸道與下腹部症狀」題組，以勾選項呈現，不單獨出現一頁；勾選＝是、未勾選＝否、整組選「不確定」時記為不確定。
- **作答文字規則**：回想最近 6 個月；包含排便困難或次數減少。
- **後續追問／影響**：無直接觸發的額外畫面追問。
- **儲存規則**：以固定答案代碼儲存；不確定為 null；條件不適用為 null。

**選項與固定代碼**

| code | 中文選項 | English |
|---|---|---|
| `yes` | 是 | Yes |
| `no` | 否 | No |
| `unknown` | 不確定 | Not sure |

**審核結果**

- [ ] 保留
- [ ] 修改
- [ ] 刪除
- [ ] 待臨床／模型／法規確認
- 修改說明：

---

## 55. 最近 6 個月內，您是否經常腹瀉（稀便或水便，持續或反覆）？

- **段落**：近期症狀
- **question_id**：`diarrhea`
- **資料欄位**：`rule_inputs.symptom_diarrhea`
- **中文題目**：最近 6 個月內，您是否經常腹瀉（稀便或水便，持續或反覆）？
- **English**：During the past 6 months, have you often had diarrhea with loose or watery stools, persistent or recurrent?
- **資料處理方式**：去識別化後納入研究資料；依對應欄位進入模型特徵或文獻規則引擎輸入。
- **題型**：單選
- **必填性**：適用時必填，但可使用「不確定怎麼回答」
- **出現條件**：無額外條件，依題序顯示。
- **作答文字規則**：依題目文字與選項作答。
- **後續追問／影響**：無直接觸發的額外畫面追問。
- **儲存規則**：以固定答案代碼儲存；不確定為 null；條件不適用為 null。

**選項與固定代碼**

| code | 中文選項 | English |
|---|---|---|
| `yes` | 是 | Yes |
| `no` | 否 | No |
| `unknown` | 不確定 | Not sure |

**審核結果**

- [ ] 保留
- [ ] 修改
- [ ] 刪除
- [ ] 待臨床／模型／法規確認
- 修改說明：

---

## 56. 最近 6 個月內，您的排便次數是否明顯增加？

- **段落**：近期症狀
- **question_id**：`stool_frequency_increased`
- **資料欄位**：`rule_inputs.symptom_stool_frequency_increased`
- **中文題目**：最近 6 個月內，您的排便次數是否明顯增加？
- **English**：During the past 6 months, has the number of bowel movements you have clearly increased?
- **資料處理方式**：去識別化後納入研究資料；依對應欄位進入模型特徵或文獻規則引擎輸入。
- **題型**：單選
- **必填性**：適用時必填，但可使用「不確定怎麼回答」
- **出現條件**：無額外條件，依題序顯示。
- **作答文字規則**：依題目文字與選項作答。
- **後續追問／影響**：無直接觸發的額外畫面追問。
- **儲存規則**：以固定答案代碼儲存；不確定為 null；條件不適用為 null。

**選項與固定代碼**

| code | 中文選項 | English |
|---|---|---|
| `yes` | 是 | Yes |
| `no` | 否 | No |
| `unknown` | 不確定 | Not sure |

**審核結果**

- [ ] 保留
- [ ] 修改
- [ ] 刪除
- [ ] 待臨床／模型／法規確認
- 修改說明：

---

## 57. 最近 6 個月內，您是否曾突然很想排便、難以忍住？

- **段落**：近期症狀
- **question_id**：`bowel_urgency`
- **資料欄位**：`rule_inputs.symptom_bowel_urgency`
- **中文題目**：最近 6 個月內，您是否曾突然很想排便、難以忍住？
- **English**：During the past 6 months, have you had a sudden urgent need to have a bowel movement that was hard to hold?
- **資料處理方式**：去識別化後納入研究資料；依對應欄位進入模型特徵或文獻規則引擎輸入。
- **題型**：單選
- **必填性**：適用時必填，但可使用「不確定怎麼回答」
- **出現條件**：無額外條件，依題序顯示。
- **作答文字規則**：依題目文字與選項作答。
- **後續追問／影響**：無直接觸發的額外畫面追問。
- **儲存規則**：以固定答案代碼儲存；不確定為 null；條件不適用為 null。

**選項與固定代碼**

| code | 中文選項 | English |
|---|---|---|
| `yes` | 是 | Yes |
| `no` | 否 | No |
| `unknown` | 不確定 | Not sure |

**審核結果**

- [ ] 保留
- [ ] 修改
- [ ] 刪除
- [ ] 待臨床／模型／法規確認
- 修改說明：

---

## 58. 最近 6 個月內，您的乳房是否曾有疼痛或脹痛？

- **段落**：近期症狀
- **question_id**：`mastalgia`
- **資料欄位**：`rule_inputs.symptom_mastalgia`
- **中文題目**：最近 6 個月內，您的乳房是否曾有疼痛或脹痛？
- **English**：During the past 6 months, have you had breast pain or tenderness?
- **資料處理方式**：去識別化後納入研究資料；依對應欄位進入模型特徵或文獻規則引擎輸入。
- **題型**：單選
- **必填性**：適用時必填，但可使用「不確定怎麼回答」
- **出現條件**：僅性別選擇「女性」時顯示。本題自 v19.9 起併入「乳房症狀」題組，以勾選項呈現，不再單獨出現一頁；勾選＝是、未勾選＝否、整組選「不確定」時記為不確定。
- **作答文字規則**：回想最近 6 個月；乳房疼痛本身不代表癌症。
- **後續追問／影響**：無直接觸發的額外畫面追問。
- **儲存規則**：以固定答案代碼儲存；不確定為 null；條件不適用為 null。

**選項與固定代碼**

| code | 中文選項 | English |
|---|---|---|
| `yes` | 是 | Yes |
| `no` | 否 | No |
| `unknown` | 不確定 | Not sure |

**審核結果**

- [ ] 保留
- [ ] 修改
- [ ] 刪除
- [ ] 待臨床／模型／法規確認
- 修改說明：

---

## 59. 初經（第一次月經）來潮年齡

- **段落**：女性相關資訊
- **question_id**：`menarche_age`
- **資料欄位**：`female_health.menarche_age`
- **中文題目**：初經（第一次月經）來潮年齡
- **English**：Age at first menstruation
- **資料處理方式**：去識別化後納入研究資料；依對應欄位進入模型特徵或文獻規則引擎輸入。
- **題型**：單選
- **必填性**：適用時必填，但可使用「不確定怎麼回答」
- **出現條件**：僅性別選擇「女性」時顯示。
- **作答文字規則**：依題目文字與選項作答。
- **後續追問／影響**：無直接觸發的額外畫面追問。
- **儲存規則**：以固定答案代碼儲存；不確定為 null；條件不適用為 null。

**選項與固定代碼**

| code | 中文選項 | English |
|---|---|---|
| `menarche_age.option_01` | 12 歲以前（含 12 歲） | Age 12 or younger |
| `menarche_age.option_02` | 13 歲以後（含 13 歲） | Age 13 or older |

**審核結果**

- [ ] 保留
- [ ] 修改
- [ ] 刪除
- [ ] 待臨床／模型／法規確認
- 修改說明：

---

## 60. 目前停經（更年期）狀態

- **段落**：女性相關資訊
- **question_id**：`menopause_status`
- **資料欄位**：`female_health.menopause_status`
- **中文題目**：目前停經（更年期）狀態
- **English**：Current menopause status
- **資料處理方式**：去識別化後納入研究資料；依對應欄位進入模型特徵或文獻規則引擎輸入。
- **題型**：單選
- **必填性**：適用時必填，但可使用「不確定怎麼回答」
- **出現條件**：僅性別選擇「女性」時顯示。
- **作答文字規則**：依題目文字與選項作答。
- **後續追問／影響**：無直接觸發的額外畫面追問。
- **儲存規則**：以固定答案代碼儲存；不確定為 null；條件不適用為 null。

**選項與固定代碼**

| code | 中文選項 | English |
|---|---|---|
| `menopause_status.option_01` | 尚未停經（仍有月經） | Not menopausal (still menstruating) |
| `menopause_status.option_02` | 已停經（55 歲或以前停經） | Menopause at age 55 or earlier |
| `menopause_status.option_03` | 已停經（55 歲或以後停經） | Menopause after age 55 |
| `menopause_status.option_04` | 已切除子宮或卵巢 | Uterus or ovaries removed |

**審核結果**

- [ ] 保留
- [ ] 修改
- [ ] 刪除
- [ ] 待臨床／模型／法規確認
- 修改說明：

---

## 61. 第一胎懷孕年齡

- **段落**：女性相關資訊
- **question_id**：`first_pregnancy_age`
- **資料欄位**：`female_health.first_pregnancy_age`
- **中文題目**：第一胎懷孕年齡
- **English**：Age at first pregnancy
- **資料處理方式**：去識別化後納入研究資料；依對應欄位進入模型特徵或文獻規則引擎輸入。
- **題型**：單選
- **必填性**：選填
- **出現條件**：僅性別選擇「女性」時顯示。
- **作答文字規則**：非必填；未曾懷孕可選「從未懷孕」。
- **後續追問／影響**：無直接觸發的額外畫面追問。
- **儲存規則**：以固定答案代碼儲存；不確定為 null；條件不適用為 null。

**選項與固定代碼**

| code | 中文選項 | English |
|---|---|---|
| `first_pregnancy_age.option_01` | 從未懷孕 | Never pregnant |
| `first_pregnancy_age.option_02` | 20 歲以下 | Age 20 or younger |
| `first_pregnancy_age.option_03` | 20-30 歲 | Age 20-30 |
| `first_pregnancy_age.option_04` | 31-35 歲 | Age 31-35 |
| `first_pregnancy_age.option_05` | 36 歲以上 | Age 36 or older |

**審核結果**

- [ ] 保留
- [ ] 修改
- [ ] 刪除
- [ ] 待臨床／模型／法規確認
- 修改說明：

---

## 62. 產後是否曾哺餵母乳？若有，哺乳時間多長？

- **段落**：女性相關資訊
- **question_id**：`breastfeeding`
- **資料欄位**：`female_health.breastfeeding_history`
- **中文題目**：產後是否曾哺餵母乳？若有，哺乳時間多長？
- **English**：Have you breastfed after childbirth? If yes, for how long?
- **資料處理方式**：去識別化後納入研究資料；依對應欄位進入模型特徵或文獻規則引擎輸入。
- **題型**：單選
- **必填性**：適用時必填，但可使用「不確定怎麼回答」
- **出現條件**：僅性別選擇「女性」時顯示。
- **作答文字規則**：尚未生產者選「尚未生產，此題不適用」。
- **後續追問／影響**：無直接觸發的額外畫面追問。
- **儲存規則**：以固定答案代碼儲存；不確定為 null；條件不適用為 null。

**選項與固定代碼**

| code | 中文選項 | English |
|---|---|---|
| `breastfeeding.option_01` | 從未哺乳 | Never breastfed |
| `breastfeeding.option_02` | 有哺乳，但少於 6 個月 | Breastfed, less than 6 months |
| `breastfeeding.option_03` | 有哺乳，超過 6 個月（含 6 個月） | Breastfed, 6 months or longer |
| `breastfeeding.option_04` | 尚未生產，此題不適用 | Not applicable, have not given birth |

**審核結果**

- [ ] 保留
- [ ] 修改
- [ ] 刪除
- [ ] 待臨床／模型／法規確認
- 修改說明：

---

## 63. 是否曾做過子宮頸抹片檢查？結果如何？

- **段落**：女性相關資訊
- **question_id**：`pap_smear`
- **資料欄位**：`female_health.pap_smear_history`
- **中文題目**：是否曾做過子宮頸抹片檢查？結果如何？
- **English**：Have you ever had a Pap smear? What was the result?
- **資料處理方式**：去識別化後納入研究資料；依對應欄位進入模型特徵或文獻規則引擎輸入。
- **題型**：單選
- **必填性**：適用時必填，但可使用「不確定怎麼回答」
- **出現條件**：僅性別選擇「女性」時顯示。
- **作答文字規則**：依題目文字與選項作答。
- **後續追問／影響**：無直接觸發的額外畫面追問。
- **儲存規則**：以固定答案代碼儲存；不確定為 null；條件不適用為 null。

**選項與固定代碼**

| code | 中文選項 | English |
|---|---|---|
| `pap_smear.option_01` | 是，歷次結果均正常 | Yes, all previous results were normal |
| `pap_smear.option_02` | 是，曾有異常報告（如 CIN、HPV 陽性等） | Yes, had an abnormal report (such as CIN or HPV positive) |
| `pap_smear.option_03` | 否，從未做過 | No, never had one |

**審核結果**

- [ ] 保留
- [ ] 修改
- [ ] 刪除
- [ ] 待臨床／模型／法規確認
- 修改說明：

---

## 64. 您最近一次子宮頸抹片檢查是在什麼時候？

- **段落**：女性相關資訊
- **question_id**：`pap_smear_timing`
- **資料欄位**：`rule_inputs.screen_pap_overdue_or_out_of_range`
- **中文題目**：您最近一次子宮頸抹片檢查是在什麼時候？
- **English**：When was your most recent Pap smear?
- **資料處理方式**：去識別化後納入研究資料；依對應欄位進入模型特徵或文獻規則引擎輸入。
- **題型**：單選
- **必填性**：適用時必填，但可使用「不確定怎麼回答」
- **出現條件**：僅性別為女性，且由出生年推算年齡滿 18 歲時顯示。
- **作答文字規則**：依題目文字與選項作答。
- **後續追問／影響**：無直接觸發的額外畫面追問。
- **儲存規則**：以固定答案代碼儲存；不確定為 null；條件不適用為 null。

**選項與固定代碼**

| code | 中文選項 | English |
|---|---|---|
| `pap_smear_timing.option_01` | 3 年內 | Within the past 3 years |
| `pap_smear_timing.option_02` | 3 年以上 | More than 3 years ago |
| `pap_smear_timing.option_03` | 從未做過 | Never |
| `unknown` | 不記得 | I do not remember |

**審核結果**

- [ ] 保留
- [ ] 修改
- [ ] 刪除
- [ ] 待臨床／模型／法規確認
- 修改說明：

---

## 65. 過去是否曾使用賀爾蒙藥物？

- **段落**：女性相關資訊
- **question_id**：`hormone_medication`
- **資料欄位**：`female_health.hormone_medication`
- **中文題目**：過去是否曾使用賀爾蒙藥物？
- **English**：Have you ever used hormone medication?
- **資料處理方式**：去識別化後納入研究資料；依對應欄位進入模型特徵或文獻規則引擎輸入。
- **題型**：單選
- **必填性**：適用時必填，但可使用「不確定怎麼回答」
- **出現條件**：僅性別選擇「女性」時顯示。
- **作答文字規則**：依題目文字與選項作答。
- **後續追問／影響**：無直接觸發的額外畫面追問。
- **儲存規則**：以固定答案代碼儲存；不確定為 null；條件不適用為 null。

**選項與固定代碼**

| code | 中文選項 | English |
|---|---|---|
| `hormone_medication.option_01` | 是，使用超過 1 年 | Yes, used for more than 1 year |
| `hormone_medication.option_02` | 是，使用不到 1 年 | Yes, used for less than 1 year |
| `hormone_medication.option_03` | 否，從未使用 | No, never used |

**審核結果**

- [ ] 保留
- [ ] 修改
- [ ] 刪除
- [ ] 待臨床／模型／法規確認
- 修改說明：

---

## 66. 醫師是否曾診斷您有子宮肌瘤、卵巢囊腫、子宮內膜異位或其他婦科良性疾病？

- **段落**：女性相關資訊
- **question_id**：`benign_gynae_disease`
- **資料欄位**：`rule_inputs.hx_benign_gynae_disease`
- **中文題目**：醫師是否曾診斷您有子宮肌瘤、卵巢囊腫、子宮內膜異位或其他婦科良性疾病？
- **English**：Has a clinician ever diagnosed you with uterine fibroids, an ovarian cyst, endometriosis, or another benign gynecological condition?
- **資料處理方式**：去識別化後納入研究資料；依對應欄位進入模型特徵或文獻規則引擎輸入。
- **題型**：單選
- **必填性**：適用時必填，但可使用「不確定怎麼回答」
- **出現條件**：僅性別選擇「女性」時顯示。
- **作答文字規則**：依題目文字與選項作答。
- **後續追問／影響**：無直接觸發的額外畫面追問。
- **儲存規則**：以固定答案代碼儲存；不確定為 null；條件不適用為 null。

**選項與固定代碼**

| code | 中文選項 | English |
|---|---|---|
| `benign_gynae_disease.option_01` | 是，曾由醫師診斷 | Yes, diagnosed by a clinician |
| `no` | 否 | No |
| `unknown` | 不確定 | Not sure |

**審核結果**

- [ ] 保留
- [ ] 修改
- [ ] 刪除
- [ ] 待臨床／模型／法規確認
- 修改說明：

---

## 67. 是否有抽菸習慣（現在或過去）？

- **段落**：菸草與環境暴露
- **question_id**：`smoking_ever`
- **資料欄位**：`exposure.smoking_ever`
- **中文題目**：是否有抽菸習慣（現在或過去）？
- **English**：Have you ever had a smoking habit (currently or in the past)?
- **資料處理方式**：去識別化後納入研究資料；依對應欄位進入模型特徵或文獻規則引擎輸入。
- **題型**：單選
- **必填性**：適用時必填，但可使用「不確定怎麼回答」
- **出現條件**：無額外條件，依題序顯示。
- **作答文字規則**：依題目文字與選項作答。
- **後續追問／影響**：回答「是」時追問是否已戒菸。
- **儲存規則**：以固定答案代碼儲存；不確定為 null；條件不適用為 null。

**選項與固定代碼**

| code | 中文選項 | English |
|---|---|---|
| `yes` | 是 | Yes |
| `no` | 否 | No |

**審核結果**

- [ ] 保留
- [ ] 修改
- [ ] 刪除
- [ ] 待臨床／模型／法規確認
- 修改說明：

---

## 68. 若有抽菸習慣，是否已戒菸？

- **段落**：菸草與環境暴露
- **question_id**：`smoking_quit`
- **資料欄位**：`exposure.smoking_quit_status`
- **中文題目**：若有抽菸習慣，是否已戒菸？
- **English**：If you have smoked, have you quit?
- **資料處理方式**：去識別化後納入研究資料；依對應欄位進入模型特徵或文獻規則引擎輸入。
- **題型**：單選
- **必填性**：選填
- **出現條件**：僅前題「是否有抽菸習慣」回答「是」時顯示。
- **作答文字規則**：依題目文字與選項作答。
- **後續追問／影響**：無直接觸發的額外畫面追問。
- **儲存規則**：以固定答案代碼儲存；不確定為 null；條件不適用為 null。

**選項與固定代碼**

| code | 中文選項 | English |
|---|---|---|
| `smoking_quit.option_01` | 是，已戒菸 | Yes, quit smoking |
| `smoking_quit.option_02` | 否，仍在抽菸 | No, still smoking |

**審核結果**

- [ ] 保留
- [ ] 修改
- [ ] 刪除
- [ ] 待臨床／模型／法規確認
- 修改說明：

---

## 69. 是否長期處在二手菸的生活或工作環境？

- **段落**：菸草與環境暴露
- **question_id**：`secondhand_smoke`
- **資料欄位**：`exposure.secondhand_smoke`
- **中文題目**：是否長期處在二手菸的生活或工作環境？
- **English**：Have you been in a long-term secondhand smoke environment at home or work?
- **資料處理方式**：去識別化後納入研究資料；依對應欄位進入模型特徵或文獻規則引擎輸入。
- **題型**：單選
- **必填性**：適用時必填，但可使用「不確定怎麼回答」
- **出現條件**：無額外條件，依題序顯示。
- **作答文字規則**：依題目文字與選項作答。
- **後續追問／影響**：無直接觸發的額外畫面追問。
- **儲存規則**：以固定答案代碼儲存；不確定為 null；條件不適用為 null。

**選項與固定代碼**

| code | 中文選項 | English |
|---|---|---|
| `yes` | 是 | Yes |
| `no` | 否 | No |

**審核結果**

- [ ] 保留
- [ ] 修改
- [ ] 刪除
- [ ] 待臨床／模型／法規確認
- 修改說明：

---

## 70. 是否有嚼檳榔習慣（現在或過去）？

- **段落**：菸草與環境暴露
- **question_id**：`betel_nut`
- **資料欄位**：`exposure.betel_nut_ever`
- **中文題目**：是否有嚼檳榔習慣（現在或過去）？
- **English**：Have you ever had a betel nut chewing habit (currently or in the past)?
- **資料處理方式**：去識別化後納入研究資料；依對應欄位進入模型特徵或文獻規則引擎輸入。
- **題型**：單選
- **必填性**：適用時必填，但可使用「不確定怎麼回答」
- **出現條件**：無額外條件，依題序顯示。
- **作答文字規則**：依題目文字與選項作答。
- **後續追問／影響**：無直接觸發的額外畫面追問。
- **儲存規則**：以固定答案代碼儲存；不確定為 null；條件不適用為 null。

**選項與固定代碼**

| code | 中文選項 | English |
|---|---|---|
| `yes` | 是 | Yes |
| `no` | 否 | No |

**審核結果**

- [ ] 保留
- [ ] 修改
- [ ] 刪除
- [ ] 待臨床／模型／法規確認
- 修改說明：

---

## 71. 工作或生活環境是否經常接觸油煙？

- **段落**：菸草與環境暴露
- **question_id**：`cooking_fume`
- **資料欄位**：`exposure.cooking_fume`
- **中文題目**：工作或生活環境是否經常接觸油煙？
- **English**：Are you often exposed to cooking fumes at work or in daily life?
- **資料處理方式**：去識別化後納入研究資料；依對應欄位進入模型特徵或文獻規則引擎輸入。
- **題型**：單選
- **必填性**：適用時必填，但可使用「不確定怎麼回答」
- **出現條件**：無額外條件，依題序顯示。
- **作答文字規則**：依題目文字與選項作答。
- **後續追問／影響**：無直接觸發的額外畫面追問。
- **儲存規則**：以固定答案代碼儲存；不確定為 null；條件不適用為 null。

**選項與固定代碼**

| code | 中文選項 | English |
|---|---|---|
| `yes` | 是 | Yes |
| `no` | 否 | No |

**審核結果**

- [ ] 保留
- [ ] 修改
- [ ] 刪除
- [ ] 待臨床／模型／法規確認
- 修改說明：

---

## 72. 每週平均烹調次數

- **段落**：菸草與環境暴露
- **question_id**：`cooking_frequency`
- **資料欄位**：`exposure.weekly_cooking_frequency`
- **中文題目**：每週平均烹調次數
- **English**：Average weekly cooking frequency
- **資料處理方式**：去識別化後納入研究資料；依對應欄位進入模型特徵或文獻規則引擎輸入。
- **題型**：單選
- **必填性**：選填
- **出現條件**：無額外條件，依題序顯示。
- **作答文字規則**：以平均每週烹調次數作答；目前無論油煙題回答為何都會顯示。
- **後續追問／影響**：無直接觸發的額外畫面追問。
- **儲存規則**：以固定答案代碼儲存；不確定為 null；條件不適用為 null。

**選項與固定代碼**

| code | 中文選項 | English |
|---|---|---|
| `cooking_frequency.option_01` | 少於一次 | Less than once |
| `cooking_frequency.option_02` | 每週 1-3 次 | 1-3 times per week |
| `cooking_frequency.option_03` | 每週 4-6 次 | 4-6 times per week |
| `cooking_frequency.option_04` | 每週 6 次以上 | 6 or more times per week |

**審核結果**

- [ ] 保留
- [ ] 修改
- [ ] 刪除
- [ ] 待臨床／模型／法規確認
- 修改說明：

---

## 73. 工作或生活是否長期暴露在空氣污染環境？

- **段落**：菸草與環境暴露
- **question_id**：`air_pollution`
- **資料欄位**：`exposure.air_pollution`
- **中文題目**：工作或生活是否長期暴露在空氣污染環境？
- **English**：Are you chronically exposed to air pollution at work or in daily life?
- **資料處理方式**：去識別化後納入研究資料；依對應欄位進入模型特徵或文獻規則引擎輸入。
- **題型**：單選
- **必填性**：適用時必填，但可使用「不確定怎麼回答」
- **出現條件**：無額外條件，依題序顯示。
- **作答文字規則**：依題目文字與選項作答。
- **後續追問／影響**：無直接觸發的額外畫面追問。
- **儲存規則**：以固定答案代碼儲存；不確定為 null；條件不適用為 null。

**選項與固定代碼**

| code | 中文選項 | English |
|---|---|---|
| `yes` | 是 | Yes |
| `no` | 否 | No |

**審核結果**

- [ ] 保留
- [ ] 修改
- [ ] 刪除
- [ ] 待臨床／模型／法規確認
- 修改說明：

---

## 74. 工作或生活是否常接觸輻射？

- **段落**：菸草與環境暴露
- **question_id**：`radiation`
- **資料欄位**：`exposure.radiation_exposure`
- **中文題目**：工作或生活是否常接觸輻射？
- **English**：Are you often exposed to radiation at work or in daily life?
- **資料處理方式**：去識別化後納入研究資料；依對應欄位進入模型特徵或文獻規則引擎輸入。
- **題型**：單選
- **必填性**：適用時必填，但可使用「不確定怎麼回答」
- **出現條件**：無額外條件，依題序顯示。
- **作答文字規則**：依題目文字與選項作答。
- **後續追問／影響**：無直接觸發的額外畫面追問。
- **儲存規則**：以固定答案代碼儲存；不確定為 null；條件不適用為 null。

**選項與固定代碼**

| code | 中文選項 | English |
|---|---|---|
| `yes` | 是 | Yes |
| `no` | 否 | No |

**審核結果**

- [ ] 保留
- [ ] 修改
- [ ] 刪除
- [ ] 待臨床／模型／法規確認
- 修改說明：

---

## 75. 過去一個月，每週感到緊張或焦慮的頻率

- **段落**：心理健康
- **question_id**：`stress`
- **資料欄位**：`mental_health.weekly_stress_frequency`
- **中文題目**：過去一個月，每週感到緊張或焦慮的頻率
- **English**：In the past month, how often did you feel tense or anxious each week?
- **資料處理方式**：去識別化後納入研究資料；依對應欄位進入模型特徵或文獻規則引擎輸入。
- **題型**：單選
- **必填性**：適用時必填，但可使用「不確定怎麼回答」
- **出現條件**：無額外條件，依題序顯示。
- **作答文字規則**：回想過去 1 個月，回答每週發生天數。
- **後續追問／影響**：無直接觸發的額外畫面追問。
- **儲存規則**：以固定答案代碼儲存；不確定為 null；條件不適用為 null。

**選項與固定代碼**

| code | 中文選項 | English |
|---|---|---|
| `stress.option_01` | 不到 1 天 | Less than 1 day |
| `stress.option_02` | 2-3 天 | 2-3 days |
| `stress.option_03` | 4-5 天 | 4-5 days |
| `stress.option_04` | 幾乎每天 | Almost every day |

**審核結果**

- [ ] 保留
- [ ] 修改
- [ ] 刪除
- [ ] 待臨床／模型／法規確認
- 修改說明：

---

## 76. 過去一個月，每週睡不好或失眠的頻率

- **段落**：心理健康
- **question_id**：`sleep_problem`
- **資料欄位**：`mental_health.weekly_sleep_problem_frequency`
- **中文題目**：過去一個月，每週睡不好或失眠的頻率
- **English**：In the past month, how often did you sleep poorly or have insomnia each week?
- **資料處理方式**：去識別化後納入研究資料；依對應欄位進入模型特徵或文獻規則引擎輸入。
- **題型**：單選
- **必填性**：適用時必填，但可使用「不確定怎麼回答」
- **出現條件**：無額外條件，依題序顯示。
- **作答文字規則**：回想過去 1 個月，回答每週發生天數。
- **後續追問／影響**：無直接觸發的額外畫面追問。
- **儲存規則**：以固定答案代碼儲存；不確定為 null；條件不適用為 null。

**選項與固定代碼**

| code | 中文選項 | English |
|---|---|---|
| `sleep_problem.option_01` | 不到 1 天 | Less than 1 day |
| `sleep_problem.option_02` | 2-3 天 | 2-3 days |
| `sleep_problem.option_03` | 4-5 天 | 4-5 days |
| `sleep_problem.option_04` | 幾乎每天 | Almost every day |

**審核結果**

- [ ] 保留
- [ ] 修改
- [ ] 刪除
- [ ] 待臨床／模型／法規確認
- 修改說明：

---

## 77. 過去一個月，每週情緒低落或憂鬱的頻率

- **段落**：心理健康
- **question_id**：`low_mood`
- **資料欄位**：`mental_health.weekly_low_mood_frequency`
- **中文題目**：過去一個月，每週情緒低落或憂鬱的頻率
- **English**：In the past month, how often did you feel low or depressed each week?
- **資料處理方式**：去識別化後納入研究資料；依對應欄位進入模型特徵或文獻規則引擎輸入。
- **題型**：單選
- **必填性**：適用時必填，但可使用「不確定怎麼回答」
- **出現條件**：無額外條件，依題序顯示。
- **作答文字規則**：回想過去 1 個月，回答每週發生天數；不是心理診斷。
- **後續追問／影響**：無直接觸發的額外畫面追問。
- **儲存規則**：以固定答案代碼儲存；不確定為 null；條件不適用為 null。

**選項與固定代碼**

| code | 中文選項 | English |
|---|---|---|
| `low_mood.option_01` | 不到 1 天 | Less than 1 day |
| `low_mood.option_02` | 2-3 天 | 2-3 days |
| `low_mood.option_03` | 4-5 天 | 4-5 days |
| `low_mood.option_04` | 幾乎每天 | Almost every day |

**審核結果**

- [ ] 保留
- [ ] 修改
- [ ] 刪除
- [ ] 待臨床／模型／法規確認
- 修改說明：

---

## 78. 過去一個月，我會反覆回想已經發生的事，想著當時應該怎麼說或怎麼做才對。

- **段落**：心理健康
- **question_id**：`psych_rumination`
- **資料欄位**：`mental_health.psych_rumination`
- **中文題目**：過去一個月，我會反覆回想已經發生的事，想著當時應該怎麼說或怎麼做才對。
- **English**：In the past month, I have replayed past events in my mind, thinking about what I should have said or done differently.
- **資料處理方式**：去識別化後納入研究資料；依對應欄位進入模型特徵或文獻規則引擎輸入。
- **題型**：單選
- **必填性**：適用時必填，但可使用「不確定怎麼回答」
- **出現條件**：無額外條件，依題序顯示。
- **作答文字規則**：依題目文字與選項作答。
- **後續追問／影響**：無直接觸發的額外畫面追問。
- **儲存規則**：以固定答案代碼儲存；不確定為 null；條件不適用為 null。

**選項與固定代碼**

| code | 中文選項 | English |
|---|---|---|
| `psych_rumination.option_01` | 從不 | Never |
| `psych_rumination.option_02` | 很少 | Rarely |
| `psych_rumination.option_03` | 有時 | Sometimes |
| `psych_rumination.option_04` | 經常 | Often |
| `psych_rumination.option_05` | 總是 | Always |

**審核結果**

- [ ] 保留
- [ ] 修改
- [ ] 刪除
- [ ] 待臨床／模型／法規確認
- 修改說明：

---

## 79. 當我遇到困難或需要幫助時，身邊有人可以依靠。

- **段落**：心理健康
- **question_id**：`psych_social_support`
- **資料欄位**：`mental_health.psych_social_support`
- **中文題目**：當我遇到困難或需要幫助時，身邊有人可以依靠。
- **English**：When I have problems or need help, there is someone I can rely on.
- **資料處理方式**：去識別化後納入研究資料；依對應欄位進入模型特徵或文獻規則引擎輸入。
- **題型**：單選
- **必填性**：適用時必填，但可使用「不確定怎麼回答」
- **出現條件**：無額外條件，依題序顯示。
- **作答文字規則**：依題目文字與選項作答。
- **後續追問／影響**：無直接觸發的額外畫面追問。
- **儲存規則**：以固定答案代碼儲存；不確定為 null；條件不適用為 null。

**選項與固定代碼**

| code | 中文選項 | English |
|---|---|---|
| `psych_social_support.option_01` | 從不 | Never |
| `psych_social_support.option_02` | 很少 | Rarely |
| `psych_social_support.option_03` | 有時 | Sometimes |
| `psych_social_support.option_04` | 經常 | Often |
| `psych_social_support.option_05` | 總是 | Always |

**審核結果**

- [ ] 保留
- [ ] 修改
- [ ] 刪除
- [ ] 待臨床／模型／法規確認
- 修改說明：

---

## 80. 身邊的人（家人、朋友、同事）曾說過我容易緊張、想太多，或太容易受影響。

- **段落**：心理健康
- **question_id**：`psych_neuroticism_informant`
- **資料欄位**：`mental_health.psych_neuroticism_informant`
- **中文題目**：身邊的人（家人、朋友、同事）曾說過我容易緊張、想太多，或太容易受影響。
- **English**：People close to me (family, friends, colleagues) have told me that I worry too much, overthink, or take things too hard.
- **資料處理方式**：去識別化後納入研究資料；依對應欄位進入模型特徵或文獻規則引擎輸入。
- **題型**：單選
- **必填性**：適用時必填，但可使用「不確定怎麼回答」
- **出現條件**：無額外條件，依題序顯示。
- **作答文字規則**：依題目文字與選項作答。
- **後續追問／影響**：無直接觸發的額外畫面追問。
- **儲存規則**：以固定答案代碼儲存；不確定為 null；條件不適用為 null。

**選項與固定代碼**

| code | 中文選項 | English |
|---|---|---|
| `psych_neuroticism_informant.option_01` | 從不 | Never |
| `psych_neuroticism_informant.option_02` | 很少 | Rarely |
| `psych_neuroticism_informant.option_03` | 有時 | Sometimes |
| `psych_neuroticism_informant.option_04` | 經常 | Often |
| `psych_neuroticism_informant.option_05` | 總是 | Always |

**審核結果**

- [ ] 保留
- [ ] 修改
- [ ] 刪除
- [ ] 待臨床／模型／法規確認
- 修改說明：

---

## 81. 以下哪一項最接近您平常的飲食方式？

- **段落**：飲食習慣
- **question_id**：`diet_type`
- **資料欄位**：`diet.current_diet_type`
- **中文題目**：以下哪一項最接近您平常的飲食方式？
- **English**：Which option best describes your usual dietary pattern?
- **資料處理方式**：去識別化後納入研究資料；依對應欄位進入模型特徵或文獻規則引擎輸入。
- **題型**：單選
- **必填性**：適用時必填，但可使用「不確定怎麼回答」
- **出現條件**：無額外條件，依題序顯示。
- **作答文字規則**：以長期主要飲食型態選擇 1 項。
- **後續追問／影響**：無直接觸發的額外畫面追問。
- **儲存規則**：以固定答案代碼儲存；不確定為 null；條件不適用為 null。

**選項與固定代碼**

| code | 中文選項 | English |
|---|---|---|
| `diet_type.option_01` | 一般飲食（平常會吃肉類或海鮮） | General diet (usually includes meat or seafood) |
| `diet_type.option_02` | 蔬食為主（主要吃植物性食物，但仍會吃肉類或海鮮） | Mostly plant-based (still includes meat or seafood) |
| `diet_type.option_03` | 魚素（不吃肉類，但會吃魚類或海鮮） | Pescatarian (no meat, but includes fish or seafood) |
| `diet_type.option_04` | 蛋奶素（不吃肉類及海鮮，但會吃蛋或乳製品） | Ovo-lacto vegetarian (no meat or seafood, but includes eggs or dairy) |
| `diet_type.option_05` | 全素（不吃肉類、海鮮、蛋及乳製品） | Vegan (no meat, seafood, eggs, or dairy) |

**審核結果**

- [ ] 保留
- [ ] 修改
- [ ] 刪除
- [ ] 待臨床／模型／法規確認
- 修改說明：

---

## 82. 肉類、加工及高溫烹調食物

- **段落**：飲食習慣
- **question_id**：`meat_processed_foods`
- **資料欄位**：`diet.meat_processed_foods`
- **中文題目**：肉類、加工及高溫烹調食物
- **English**：Meat, processed foods, and high-temperature cooking
- **資料處理方式**：去識別化後納入研究資料；依對應欄位進入模型特徵或文獻規則引擎輸入。
- **題型**：複選
- **必填性**：適用時必填，但可使用「不確定怎麼回答」
- **出現條件**：無額外條件，依題序顯示。
- **作答文字規則**：回想過去 3 個月；「經常」為平均每週至少 3 次；可複選。加工肉品目前為研究欄位。
- **後續追問／影響**：無直接觸發的額外畫面追問。
- **儲存規則**：已回答時：勾選選項=1、未勾選選項=0；整題不確定或不適用時保留 null。

**選項與固定代碼**

| code | 中文選項 | English |
|---|---|---|
| `meat_processed_foods.option_01` | 紅肉（牛、羊、豬等；平均每週至少 3 次） | Red meat (beef, lamb, pork, etc.; at least 3 times per week on average) |
| `meat_processed_foods.option_02` | 燒烤或油炸食品（平均每週至少 3 次） | Grilled or fried foods (at least 3 times per week on average) |
| `meat_processed_foods.option_03` | 醃漬或鹽漬食品（例如泡菜、鹹魚；平均每週至少 3 次） | Pickled or salted foods (such as kimchi or salted fish; at least 3 times per week on average) |
| `meat_processed_foods.option_04` | 加工肉品（例如香腸、火腿、培根；平均每週至少 3 次） | Processed meat (such as sausage, ham, or bacon; at least 3 times per week on average) |
| `none` | 以上皆未達每週 3 次 | None of the above reached 3 times per week |

**審核結果**

- [ ] 保留
- [ ] 修改
- [ ] 刪除
- [ ] 待臨床／模型／法規確認
- 修改說明：

---

## 83. 高糖與高脂食物

- **段落**：飲食習慣
- **question_id**：`sugar_fat_foods`
- **資料欄位**：`diet.sugar_fat_foods`
- **中文題目**：高糖與高脂食物
- **English**：High-sugar and high-fat foods
- **資料處理方式**：去識別化後納入研究資料；依對應欄位進入模型特徵或文獻規則引擎輸入。
- **題型**：複選
- **必填性**：適用時必填，但可使用「不確定怎麼回答」
- **出現條件**：無額外條件，依題序顯示。
- **作答文字規則**：回想過去 3 個月；平均每週至少 3 次；可複選。
- **後續追問／影響**：無直接觸發的額外畫面追問。
- **儲存規則**：已回答時：勾選選項=1、未勾選選項=0；整題不確定或不適用時保留 null。

**選項與固定代碼**

| code | 中文選項 | English |
|---|---|---|
| `sugar_fat_foods.option_01` | 甜食或高糖零食（平均每週至少 3 次） | Sweets or high-sugar snacks (at least 3 times per week on average) |
| `sugar_fat_foods.option_02` | 含糖飲料（平均每週至少 3 次） | Sugary drinks (at least 3 times per week on average) |
| `sugar_fat_foods.option_03` | 高脂肪食物（例如速食、肥肉；平均每週至少 3 次） | High-fat foods (such as fast food or fatty meat; at least 3 times per week on average) |
| `none` | 以上皆未達每週 3 次 | None of the above reached 3 times per week |

**審核結果**

- [ ] 保留
- [ ] 修改
- [ ] 刪除
- [ ] 待臨床／模型／法規確認
- 修改說明：

---

## 84. 蔬果、豆類與乳製品

- **段落**：飲食習慣
- **question_id**：`plant_dairy_habits`
- **資料欄位**：`diet.plant_dairy_habits`
- **中文題目**：蔬果、豆類與乳製品
- **English**：Fruit, vegetables, soy, and dairy
- **資料處理方式**：去識別化後納入研究資料；依對應欄位進入模型特徵或文獻規則引擎輸入。
- **題型**：複選
- **必填性**：適用時必填，但可使用「不確定怎麼回答」
- **出現條件**：無額外條件，依題序顯示。
- **作答文字規則**：回想過去 3 個月；依各選項的每日或每週門檻勾選。
- **後續追問／影響**：無直接觸發的額外畫面追問。
- **儲存規則**：已回答時：勾選選項=1、未勾選選項=0；整題不確定或不適用時保留 null。

**選項與固定代碼**

| code | 中文選項 | English |
|---|---|---|
| `plant_dairy_habits.option_01` | 每天攝取蔬菜或水果 | Eat vegetables or fruit every day |
| `plant_dairy_habits.option_02` | 豆類或豆製品每週至少 3 次 | Soybeans or soy products at least 3 times per week |
| `plant_dairy_habits.option_03` | 每天飲用至少一杯 240 ml 牛奶 | At least one 240 ml cup of milk every day |
| `plant_dairy_habits.option_04` | 其他乳製品每週至少 3 次（例如優格、起司） | Other dairy products at least 3 times per week (such as yogurt or cheese) |
| `plant_dairy_habits.option_05` | 益生菌食品或補充品每週至少 3 次（例如標示含活菌的優格、發酵乳或乳酸菌飲品，以及益生菌粉包、膠囊） | Probiotic foods or supplements at least 3 times per week (such as yogurt labeled with live cultures, fermented milk or probiotic drinks, and probiotic powder sachets or capsules) |
| `none` | 以上皆無 | None of the above |

**審核結果**

- [ ] 保留
- [ ] 修改
- [ ] 刪除
- [ ] 待臨床／模型／法規確認
- 修改說明：

---

## 85. 飲品習慣

- **段落**：飲食習慣
- **question_id**：`beverage_habits`
- **資料欄位**：`diet.beverage_habits`
- **中文題目**：飲品習慣
- **English**：Beverage habits
- **資料處理方式**：去識別化後納入研究資料；依對應欄位進入模型特徵或文獻規則引擎輸入。
- **題型**：複選
- **必填性**：適用時必填，但可使用「不確定怎麼回答」
- **出現條件**：無額外條件，依題序顯示。
- **作答文字規則**：飲酒門檻為每週至少 1 次；咖啡與茶為每週至少 3 次。
- **後續追問／影響**：無直接觸發的額外畫面追問。
- **儲存規則**：已回答時：勾選選項=1、未勾選選項=0；整題不確定或不適用時保留 null。

**選項與固定代碼**

| code | 中文選項 | English |
|---|---|---|
| `beverage_habits.option_01` | 飲酒（每週至少一次） | Alcohol (at least once per week) |
| `beverage_habits.option_02` | 咖啡（每週至少 3 次） | Coffee (at least 3 times per week) |
| `beverage_habits.option_03` | 茶（每週至少 3 次） | Tea (at least 3 times per week) |
| `none` | 以上皆無 | None of the above |

**審核結果**

- [ ] 保留
- [ ] 修改
- [ ] 刪除
- [ ] 待臨床／模型／法規確認
- 修改說明：

---

## 86. 您目前是否正在罹患癌症，或過去曾被診斷為癌症？

- **段落**：病史與家族史
- **question_id**：`personal_cancer`
- **資料欄位**：`medical_history.personal_cancer_history`
- **中文題目**：您目前是否正在罹患癌症，或過去曾被診斷為癌症？
- **English**：Are you currently living with cancer, or have you ever been diagnosed with cancer in the past?
- **資料處理方式**：去識別化後納入研究資料；依對應欄位進入模型特徵或文獻規則引擎輸入。
- **題型**：單選
- **必填性**：適用時必填，但可使用「不確定怎麼回答」
- **出現條件**：無額外條件，依題序顯示。
- **作答文字規則**：依醫療人員曾給予的癌症診斷作答。
- **後續追問／影響**：回答目前或過去曾被診斷時，追問癌別。
- **儲存規則**：以固定答案代碼儲存；不確定為 null；條件不適用為 null。

**選項與固定代碼**

| code | 中文選項 | English |
|---|---|---|
| `personal_cancer.option_01` | 是，目前正在治療或追蹤中 | Yes, currently under treatment or follow-up |
| `personal_cancer.option_02` | 是，過去曾被診斷，目前已完成治療或追蹤 | Yes, diagnosed in the past; treatment or follow-up has been completed |
| `personal_cancer.option_03` | 否，未曾被診斷為癌症 | No, never diagnosed with cancer |

**審核結果**

- [ ] 保留
- [ ] 修改
- [ ] 刪除
- [ ] 待臨床／模型／法規確認
- 修改說明：

---

## 87. 目前或過去曾被診斷的癌別為何？

- **段落**：病史與家族史
- **question_id**：`personal_cancer_types`
- **資料欄位**：`medical_history.personal_cancer_types`
- **中文題目**：目前或過去曾被診斷的癌別為何？
- **English**：What type of cancer are you currently living with, or have you been diagnosed with in the past?
- **資料處理方式**：去識別化後納入研究資料；依對應欄位進入模型特徵或文獻規則引擎輸入。
- **題型**：複選
- **必填性**：適用時必填，但可使用「不確定怎麼回答」
- **出現條件**：僅「目前正在治療或追蹤」或「過去曾被診斷」時顯示。
- **作答文字規則**：依題目文字與選項作答。
- **後續追問／影響**：無直接觸發的額外畫面追問。
- **儲存規則**：已回答時：勾選選項=1、未勾選選項=0；整題不確定或不適用時保留 null。

**選項與固定代碼**

| code | 中文選項 | English |
|---|---|---|
| `personal_cancer_types.option_01` | 乳癌 | Breast cancer |
| `personal_cancer_types.option_02` | 攝護腺癌 | Prostate cancer |
| `personal_cancer_types.option_03` | 肺癌 | Lung cancer |
| `personal_cancer_types.option_04` | 頭頸癌 | Head and neck cancer |
| `personal_cancer_types.option_05` | 胰臟癌 | Pancreatic cancer |
| `personal_cancer_types.option_06` | 肝癌 | Liver cancer |
| `personal_cancer_types.option_07` | 大腸直腸癌 | Colorectal cancer |
| `personal_cancer_types.option_08` | 胃癌 | Stomach cancer |
| `personal_cancer_types.option_09` | 子宮內膜癌 | Endometrial cancer |
| `personal_cancer_types.option_10` | 膀胱癌 | Bladder cancer |
| `personal_cancer_types.option_11` | 腎癌 | Kidney cancer |
| `personal_cancer_types.option_12` | 其他癌種 | Other cancer type |
| `personal_cancer_types.option_13` | 鼻咽癌 | Nasopharyngeal cancer |
| `personal_cancer_types.option_14` | 卵巢癌 | Ovarian cancer |
| `personal_cancer_types.option_15` | 食道癌 | Esophageal cancer |

**審核結果**

- [ ] 保留
- [ ] 修改
- [ ] 刪除
- [ ] 待臨床／模型／法規確認
- 修改說明：

---

## 88. 您勾選的「其他癌種」是什麼癌症？

- **段落**：病史與家族史
- **question_id**：`personal_cancer_other_name`
- **資料欄位**：`medical_history.personal_cancer_other_name`
- **中文題目**：您勾選的「其他癌種」是什麼癌症？
- **English**：Which cancer is the "other cancer type" you selected?
- **資料處理方式**：去識別化後納入研究資料；依對應欄位進入模型特徵或文獻規則引擎輸入。
- **題型**：單選
- **必填性**：適用時必填，但可使用「不確定怎麼回答」
- **出現條件**：無額外條件，依題序顯示。
- **作答文字規則**：依題目文字與選項作答。
- **後續追問／影響**：無直接觸發的額外畫面追問。
- **儲存規則**：以固定答案代碼儲存；不確定為 null；條件不適用為 null。

**審核結果**

- [ ] 保留
- [ ] 修改
- [ ] 刪除
- [ ] 待臨床／模型／法規確認
- 修改說明：

---

## 89. 您勾選的「其他癌種」：是否已就診？

- **段落**：病史與家族史
- **question_id**：`personal_cancer_other_care`
- **資料欄位**：`medical_history.personal_cancer_other.care`
- **中文題目**：您勾選的「其他癌種」：是否已就診？
- **English**：The "other cancer type" you selected: have you seen a doctor for it?
- **資料處理方式**：去識別化後納入研究資料；依對應欄位進入模型特徵或文獻規則引擎輸入。
- **題型**：單選
- **必填性**：適用時必填，但可使用「不確定怎麼回答」
- **出現條件**：無額外條件，依題序顯示。
- **作答文字規則**：依題目文字與選項作答。
- **後續追問／影響**：無直接觸發的額外畫面追問。
- **儲存規則**：以固定答案代碼儲存；不確定為 null；條件不適用為 null。

**選項與固定代碼**

| code | 中文選項 | English |
|---|---|---|
| `yes` | 是 | Yes |
| `no` | 否 | No |
| `unknown` | 不確定 | Not sure |

**審核結果**

- [ ] 保留
- [ ] 修改
- [ ] 刪除
- [ ] 待臨床／模型／法規確認
- 修改說明：

---

## 90. 您勾選的「其他癌種」：最近一次發病距今多久？

- **段落**：病史與家族史
- **question_id**：`personal_cancer_other_last_episode`
- **資料欄位**：`medical_history.personal_cancer_other.last_episode`
- **中文題目**：您勾選的「其他癌種」：最近一次發病距今多久？
- **English**：The "other cancer type" you selected: how long ago was the last episode?
- **資料處理方式**：去識別化後納入研究資料；依對應欄位進入模型特徵或文獻規則引擎輸入。
- **題型**：單選
- **必填性**：適用時必填，但可使用「不確定怎麼回答」
- **出現條件**：無額外條件，依題序顯示。
- **作答文字規則**：依題目文字與選項作答。
- **後續追問／影響**：無直接觸發的額外畫面追問。
- **儲存規則**：以固定答案代碼儲存；不確定為 null；條件不適用為 null。

**選項與固定代碼**

| code | 中文選項 | English |
|---|---|---|
| `personal_cancer_other_last_episode.option_01` | 1 個月內 | Within 1 month |
| `personal_cancer_other_last_episode.option_02` | 1–6 個月 | 1-6 months ago |
| `personal_cancer_other_last_episode.option_03` | 6–12 個月 | 6-12 months ago |
| `personal_cancer_other_last_episode.option_04` | 1 年以上 | Over 1 year ago |
| `unknown` | 不確定 | Not sure |

**審核結果**

- [ ] 保留
- [ ] 修改
- [ ] 刪除
- [ ] 待臨床／模型／法規確認
- 修改說明：

---

## 91. 是否有以下慢性疾病？

- **段落**：病史與家族史
- **question_id**：`chronic_conditions`
- **資料欄位**：`medical_history.chronic_conditions`
- **中文題目**：是否有以下慢性疾病？
- **English**：Do you have any of the following chronic diseases?
- **資料處理方式**：去識別化後納入研究資料；依對應欄位進入模型特徵或文獻規則引擎輸入。
- **題型**：複選
- **必填性**：適用時必填，但可使用「不確定怎麼回答」
- **出現條件**：無額外條件，依題序顯示。
- **作答文字規則**：依題目文字與選項作答。
- **後續追問／影響**：勾選肝病時，追問肝病種類。
- **儲存規則**：已回答時：勾選選項=1、未勾選選項=0；整題不確定或不適用時保留 null。

**選項與固定代碼**

| code | 中文選項 | English |
|---|---|---|
| `chronic_conditions.option_01` | 高血壓 | Hypertension |
| `chronic_conditions.option_02` | 糖尿病／高血糖 | Diabetes / high blood glucose |
| `chronic_conditions.option_03` | 高血脂／高膽固醇 | Hyperlipidemia / high cholesterol |
| `chronic_conditions.option_04` | 肝病（B 型肝炎／C 型肝炎／肝硬化） | Liver disease (HBV / HCV / cirrhosis) |
| `chronic_conditions.option_05` | 胃食道逆流 | Gastroesophageal reflux disease |
| `chronic_conditions.option_06` | 心臟病／心律不整 | Heart disease / arrhythmia |
| `chronic_conditions.option_07` | 甲狀腺疾病 | Thyroid disease |
| `chronic_conditions.option_08` | 氣喘／慢性肺阻塞（COPD） | Asthma / COPD |
| `chronic_conditions.option_09` | 痛風／高尿酸 | Gout / high uric acid |
| `chronic_conditions.option_10` | 關節炎（含類風濕性） | Arthritis (including rheumatoid arthritis) |
| `chronic_conditions.option_11` | 憂鬱症／焦慮症 | Depression / anxiety |
| `chronic_conditions.option_12` | 中風病史 | History of stroke |
| `chronic_conditions.option_13` | 腎臟病／洗腎 | Kidney disease / dialysis |
| `chronic_conditions.option_14` | 自體免疫疾病（乾燥症、紅斑性狼瘡等） | Autoimmune disease |
| `none` | 以上皆無 | None of the above |
| `chronic_conditions.option_16` | 其他慢性疾病 | Other chronic disease |

**審核結果**

- [ ] 保留
- [ ] 修改
- [ ] 刪除
- [ ] 待臨床／模型／法規確認
- 修改說明：

---

## 92. 您曾被診斷的肝病種類為何？

- **段落**：病史與家族史
- **question_id**：`liver_disease_etiology`
- **資料欄位**：`medical_history.liver_disease_etiology`
- **中文題目**：您曾被診斷的肝病種類為何？
- **English**：Which liver condition were you diagnosed with?
- **資料處理方式**：去識別化後納入研究資料；依對應欄位進入模型特徵或文獻規則引擎輸入。
- **題型**：複選
- **必填性**：適用時必填，但可使用「不確定怎麼回答」
- **出現條件**：僅「慢性疾病」勾選肝病時顯示。
- **作答文字規則**：可複選；依醫療人員告知的診斷作答。
- **後續追問／影響**：無直接觸發的額外畫面追問。
- **儲存規則**：已回答時：勾選選項=1、未勾選選項=0；整題不確定或不適用時保留 null。

**選項與固定代碼**

| code | 中文選項 | English |
|---|---|---|
| `liver_disease_etiology.option_01` | B 型肝炎 | Hepatitis B |
| `liver_disease_etiology.option_02` | C 型肝炎 | Hepatitis C |
| `liver_disease_etiology.option_03` | 肝硬化 | Cirrhosis |
| `liver_disease_etiology.option_04` | 代謝功能障礙相關脂肪性肝病（MASLD） | Metabolic dysfunction-associated steatotic liver disease (MASLD) |
| `liver_disease_etiology.option_05` | 酒精性肝病 | Alcohol-related liver disease |
| `liver_disease_etiology.option_06` | 其他肝病 | Other liver disease |
| `none` | 不確定肝病種類 | Not sure of the liver disease type |

**審核結果**

- [ ] 保留
- [ ] 修改
- [ ] 刪除
- [ ] 待臨床／模型／法規確認
- 修改說明：

---

## 93. 您勾選的「其他慢性疾病」是什麼疾病？

- **段落**：病史與家族史
- **question_id**：`chronic_other_name`
- **資料欄位**：`medical_history.chronic_other_name`
- **中文題目**：您勾選的「其他慢性疾病」是什麼疾病？
- **English**：Which disease is the "other chronic disease" you selected?
- **資料處理方式**：去識別化後納入研究資料；依對應欄位進入模型特徵或文獻規則引擎輸入。
- **題型**：單選
- **必填性**：適用時必填，但可使用「不確定怎麼回答」
- **出現條件**：無額外條件，依題序顯示。
- **作答文字規則**：依題目文字與選項作答。
- **後續追問／影響**：無直接觸發的額外畫面追問。
- **儲存規則**：以固定答案代碼儲存；不確定為 null；條件不適用為 null。

**審核結果**

- [ ] 保留
- [ ] 修改
- [ ] 刪除
- [ ] 待臨床／模型／法規確認
- 修改說明：

---

## 94. 高血壓：是否已就診？

- **段落**：病史與家族史
- **question_id**：`chronic_care_hypertension`
- **資料欄位**：`medical_history.chronic_followup.hypertension.care`
- **中文題目**：高血壓：是否已就診？
- **English**：Hypertension: have you seen a doctor for it?
- **資料處理方式**：去識別化後納入研究資料；依對應欄位進入模型特徵或文獻規則引擎輸入。
- **題型**：單選
- **必填性**：適用時必填，但可使用「不確定怎麼回答」
- **出現條件**：無額外條件，依題序顯示。
- **作答文字規則**：依題目文字與選項作答。
- **後續追問／影響**：無直接觸發的額外畫面追問。
- **儲存規則**：以固定答案代碼儲存；不確定為 null；條件不適用為 null。

**選項與固定代碼**

| code | 中文選項 | English |
|---|---|---|
| `yes` | 是 | Yes |
| `no` | 否 | No |
| `unknown` | 不確定 | Not sure |

**審核結果**

- [ ] 保留
- [ ] 修改
- [ ] 刪除
- [ ] 待臨床／模型／法規確認
- 修改說明：

---

## 95. 高血壓：最近一次發病距今多久？

- **段落**：病史與家族史
- **question_id**：`chronic_last_episode_hypertension`
- **資料欄位**：`medical_history.chronic_followup.hypertension.last_episode`
- **中文題目**：高血壓：最近一次發病距今多久？
- **English**：Hypertension: how long ago was the last flare-up?
- **資料處理方式**：去識別化後納入研究資料；依對應欄位進入模型特徵或文獻規則引擎輸入。
- **題型**：單選
- **必填性**：適用時必填，但可使用「不確定怎麼回答」
- **出現條件**：無額外條件，依題序顯示。
- **作答文字規則**：依題目文字與選項作答。
- **後續追問／影響**：無直接觸發的額外畫面追問。
- **儲存規則**：以固定答案代碼儲存；不確定為 null；條件不適用為 null。

**選項與固定代碼**

| code | 中文選項 | English |
|---|---|---|
| `chronic_last_episode_hypertension.option_01` | 1 個月內 | Within 1 month |
| `chronic_last_episode_hypertension.option_02` | 1–6 個月 | 1-6 months ago |
| `chronic_last_episode_hypertension.option_03` | 6–12 個月 | 6-12 months ago |
| `chronic_last_episode_hypertension.option_04` | 1 年以上 | Over 1 year ago |
| `unknown` | 不確定 | Not sure |

**審核結果**

- [ ] 保留
- [ ] 修改
- [ ] 刪除
- [ ] 待臨床／模型／法規確認
- 修改說明：

---

## 96. 糖尿病／高血糖：是否已就診？

- **段落**：病史與家族史
- **question_id**：`chronic_care_diabetes`
- **資料欄位**：`medical_history.chronic_followup.diabetes.care`
- **中文題目**：糖尿病／高血糖：是否已就診？
- **English**：Diabetes / high blood sugar: have you seen a doctor for it?
- **資料處理方式**：去識別化後納入研究資料；依對應欄位進入模型特徵或文獻規則引擎輸入。
- **題型**：單選
- **必填性**：適用時必填，但可使用「不確定怎麼回答」
- **出現條件**：無額外條件，依題序顯示。
- **作答文字規則**：依題目文字與選項作答。
- **後續追問／影響**：無直接觸發的額外畫面追問。
- **儲存規則**：以固定答案代碼儲存；不確定為 null；條件不適用為 null。

**選項與固定代碼**

| code | 中文選項 | English |
|---|---|---|
| `yes` | 是 | Yes |
| `no` | 否 | No |
| `unknown` | 不確定 | Not sure |

**審核結果**

- [ ] 保留
- [ ] 修改
- [ ] 刪除
- [ ] 待臨床／模型／法規確認
- 修改說明：

---

## 97. 糖尿病／高血糖：最近一次發病距今多久？

- **段落**：病史與家族史
- **question_id**：`chronic_last_episode_diabetes`
- **資料欄位**：`medical_history.chronic_followup.diabetes.last_episode`
- **中文題目**：糖尿病／高血糖：最近一次發病距今多久？
- **English**：Diabetes / high blood sugar: how long ago was the last flare-up?
- **資料處理方式**：去識別化後納入研究資料；依對應欄位進入模型特徵或文獻規則引擎輸入。
- **題型**：單選
- **必填性**：適用時必填，但可使用「不確定怎麼回答」
- **出現條件**：無額外條件，依題序顯示。
- **作答文字規則**：依題目文字與選項作答。
- **後續追問／影響**：無直接觸發的額外畫面追問。
- **儲存規則**：以固定答案代碼儲存；不確定為 null；條件不適用為 null。

**選項與固定代碼**

| code | 中文選項 | English |
|---|---|---|
| `chronic_last_episode_diabetes.option_01` | 1 個月內 | Within 1 month |
| `chronic_last_episode_diabetes.option_02` | 1–6 個月 | 1-6 months ago |
| `chronic_last_episode_diabetes.option_03` | 6–12 個月 | 6-12 months ago |
| `chronic_last_episode_diabetes.option_04` | 1 年以上 | Over 1 year ago |
| `unknown` | 不確定 | Not sure |

**審核結果**

- [ ] 保留
- [ ] 修改
- [ ] 刪除
- [ ] 待臨床／模型／法規確認
- 修改說明：

---

## 98. 高血脂／高膽固醇：是否已就診？

- **段落**：病史與家族史
- **question_id**：`chronic_care_hyperlipidemia`
- **資料欄位**：`medical_history.chronic_followup.hyperlipidemia.care`
- **中文題目**：高血脂／高膽固醇：是否已就診？
- **English**：High lipids / cholesterol: have you seen a doctor for it?
- **資料處理方式**：去識別化後納入研究資料；依對應欄位進入模型特徵或文獻規則引擎輸入。
- **題型**：單選
- **必填性**：適用時必填，但可使用「不確定怎麼回答」
- **出現條件**：無額外條件，依題序顯示。
- **作答文字規則**：依題目文字與選項作答。
- **後續追問／影響**：無直接觸發的額外畫面追問。
- **儲存規則**：以固定答案代碼儲存；不確定為 null；條件不適用為 null。

**選項與固定代碼**

| code | 中文選項 | English |
|---|---|---|
| `yes` | 是 | Yes |
| `no` | 否 | No |
| `unknown` | 不確定 | Not sure |

**審核結果**

- [ ] 保留
- [ ] 修改
- [ ] 刪除
- [ ] 待臨床／模型／法規確認
- 修改說明：

---

## 99. 高血脂／高膽固醇：最近一次發病距今多久？

- **段落**：病史與家族史
- **question_id**：`chronic_last_episode_hyperlipidemia`
- **資料欄位**：`medical_history.chronic_followup.hyperlipidemia.last_episode`
- **中文題目**：高血脂／高膽固醇：最近一次發病距今多久？
- **English**：High lipids / cholesterol: how long ago was the last flare-up?
- **資料處理方式**：去識別化後納入研究資料；依對應欄位進入模型特徵或文獻規則引擎輸入。
- **題型**：單選
- **必填性**：適用時必填，但可使用「不確定怎麼回答」
- **出現條件**：無額外條件，依題序顯示。
- **作答文字規則**：依題目文字與選項作答。
- **後續追問／影響**：無直接觸發的額外畫面追問。
- **儲存規則**：以固定答案代碼儲存；不確定為 null；條件不適用為 null。

**選項與固定代碼**

| code | 中文選項 | English |
|---|---|---|
| `chronic_last_episode_hyperlipidemia.option_01` | 1 個月內 | Within 1 month |
| `chronic_last_episode_hyperlipidemia.option_02` | 1–6 個月 | 1-6 months ago |
| `chronic_last_episode_hyperlipidemia.option_03` | 6–12 個月 | 6-12 months ago |
| `chronic_last_episode_hyperlipidemia.option_04` | 1 年以上 | Over 1 year ago |
| `unknown` | 不確定 | Not sure |

**審核結果**

- [ ] 保留
- [ ] 修改
- [ ] 刪除
- [ ] 待臨床／模型／法規確認
- 修改說明：

---

## 100. 肝病（B 型肝炎／C 型肝炎／肝硬化）：是否已就診？

- **段落**：病史與家族史
- **question_id**：`chronic_care_liver_disease`
- **資料欄位**：`medical_history.chronic_followup.liver_disease.care`
- **中文題目**：肝病（B 型肝炎／C 型肝炎／肝硬化）：是否已就診？
- **English**：Liver disease: have you seen a doctor for it?
- **資料處理方式**：去識別化後納入研究資料；依對應欄位進入模型特徵或文獻規則引擎輸入。
- **題型**：單選
- **必填性**：適用時必填，但可使用「不確定怎麼回答」
- **出現條件**：無額外條件，依題序顯示。
- **作答文字規則**：依題目文字與選項作答。
- **後續追問／影響**：無直接觸發的額外畫面追問。
- **儲存規則**：以固定答案代碼儲存；不確定為 null；條件不適用為 null。

**選項與固定代碼**

| code | 中文選項 | English |
|---|---|---|
| `yes` | 是 | Yes |
| `no` | 否 | No |
| `unknown` | 不確定 | Not sure |

**審核結果**

- [ ] 保留
- [ ] 修改
- [ ] 刪除
- [ ] 待臨床／模型／法規確認
- 修改說明：

---

## 101. 肝病（B 型肝炎／C 型肝炎／肝硬化）：最近一次發病距今多久？

- **段落**：病史與家族史
- **question_id**：`chronic_last_episode_liver_disease`
- **資料欄位**：`medical_history.chronic_followup.liver_disease.last_episode`
- **中文題目**：肝病（B 型肝炎／C 型肝炎／肝硬化）：最近一次發病距今多久？
- **English**：Liver disease: how long ago was the last flare-up?
- **資料處理方式**：去識別化後納入研究資料；依對應欄位進入模型特徵或文獻規則引擎輸入。
- **題型**：單選
- **必填性**：適用時必填，但可使用「不確定怎麼回答」
- **出現條件**：無額外條件，依題序顯示。
- **作答文字規則**：依題目文字與選項作答。
- **後續追問／影響**：無直接觸發的額外畫面追問。
- **儲存規則**：以固定答案代碼儲存；不確定為 null；條件不適用為 null。

**選項與固定代碼**

| code | 中文選項 | English |
|---|---|---|
| `chronic_last_episode_liver_disease.option_01` | 1 個月內 | Within 1 month |
| `chronic_last_episode_liver_disease.option_02` | 1–6 個月 | 1-6 months ago |
| `chronic_last_episode_liver_disease.option_03` | 6–12 個月 | 6-12 months ago |
| `chronic_last_episode_liver_disease.option_04` | 1 年以上 | Over 1 year ago |
| `unknown` | 不確定 | Not sure |

**審核結果**

- [ ] 保留
- [ ] 修改
- [ ] 刪除
- [ ] 待臨床／模型／法規確認
- 修改說明：

---

## 102. 胃食道逆流：是否已就診？

- **段落**：病史與家族史
- **question_id**：`chronic_care_gerd`
- **資料欄位**：`medical_history.chronic_followup.gerd.care`
- **中文題目**：胃食道逆流：是否已就診？
- **English**：Gastroesophageal reflux: have you seen a doctor for it?
- **資料處理方式**：去識別化後納入研究資料；依對應欄位進入模型特徵或文獻規則引擎輸入。
- **題型**：單選
- **必填性**：適用時必填，但可使用「不確定怎麼回答」
- **出現條件**：無額外條件，依題序顯示。
- **作答文字規則**：依題目文字與選項作答。
- **後續追問／影響**：無直接觸發的額外畫面追問。
- **儲存規則**：以固定答案代碼儲存；不確定為 null；條件不適用為 null。

**選項與固定代碼**

| code | 中文選項 | English |
|---|---|---|
| `yes` | 是 | Yes |
| `no` | 否 | No |
| `unknown` | 不確定 | Not sure |

**審核結果**

- [ ] 保留
- [ ] 修改
- [ ] 刪除
- [ ] 待臨床／模型／法規確認
- 修改說明：

---

## 103. 胃食道逆流：最近一次發病距今多久？

- **段落**：病史與家族史
- **question_id**：`chronic_last_episode_gerd`
- **資料欄位**：`medical_history.chronic_followup.gerd.last_episode`
- **中文題目**：胃食道逆流：最近一次發病距今多久？
- **English**：Gastroesophageal reflux: how long ago was the last flare-up?
- **資料處理方式**：去識別化後納入研究資料；依對應欄位進入模型特徵或文獻規則引擎輸入。
- **題型**：單選
- **必填性**：適用時必填，但可使用「不確定怎麼回答」
- **出現條件**：無額外條件，依題序顯示。
- **作答文字規則**：依題目文字與選項作答。
- **後續追問／影響**：無直接觸發的額外畫面追問。
- **儲存規則**：以固定答案代碼儲存；不確定為 null；條件不適用為 null。

**選項與固定代碼**

| code | 中文選項 | English |
|---|---|---|
| `chronic_last_episode_gerd.option_01` | 1 個月內 | Within 1 month |
| `chronic_last_episode_gerd.option_02` | 1–6 個月 | 1-6 months ago |
| `chronic_last_episode_gerd.option_03` | 6–12 個月 | 6-12 months ago |
| `chronic_last_episode_gerd.option_04` | 1 年以上 | Over 1 year ago |
| `unknown` | 不確定 | Not sure |

**審核結果**

- [ ] 保留
- [ ] 修改
- [ ] 刪除
- [ ] 待臨床／模型／法規確認
- 修改說明：

---

## 104. 心臟病／心律不整：是否已就診？

- **段落**：病史與家族史
- **question_id**：`chronic_care_heart_disease`
- **資料欄位**：`medical_history.chronic_followup.heart_disease.care`
- **中文題目**：心臟病／心律不整：是否已就診？
- **English**：Heart disease / arrhythmia: have you seen a doctor for it?
- **資料處理方式**：去識別化後納入研究資料；依對應欄位進入模型特徵或文獻規則引擎輸入。
- **題型**：單選
- **必填性**：適用時必填，但可使用「不確定怎麼回答」
- **出現條件**：無額外條件，依題序顯示。
- **作答文字規則**：依題目文字與選項作答。
- **後續追問／影響**：無直接觸發的額外畫面追問。
- **儲存規則**：以固定答案代碼儲存；不確定為 null；條件不適用為 null。

**選項與固定代碼**

| code | 中文選項 | English |
|---|---|---|
| `yes` | 是 | Yes |
| `no` | 否 | No |
| `unknown` | 不確定 | Not sure |

**審核結果**

- [ ] 保留
- [ ] 修改
- [ ] 刪除
- [ ] 待臨床／模型／法規確認
- 修改說明：

---

## 105. 心臟病／心律不整：最近一次發病距今多久？

- **段落**：病史與家族史
- **question_id**：`chronic_last_episode_heart_disease`
- **資料欄位**：`medical_history.chronic_followup.heart_disease.last_episode`
- **中文題目**：心臟病／心律不整：最近一次發病距今多久？
- **English**：Heart disease / arrhythmia: how long ago was the last flare-up?
- **資料處理方式**：去識別化後納入研究資料；依對應欄位進入模型特徵或文獻規則引擎輸入。
- **題型**：單選
- **必填性**：適用時必填，但可使用「不確定怎麼回答」
- **出現條件**：無額外條件，依題序顯示。
- **作答文字規則**：依題目文字與選項作答。
- **後續追問／影響**：無直接觸發的額外畫面追問。
- **儲存規則**：以固定答案代碼儲存；不確定為 null；條件不適用為 null。

**選項與固定代碼**

| code | 中文選項 | English |
|---|---|---|
| `chronic_last_episode_heart_disease.option_01` | 1 個月內 | Within 1 month |
| `chronic_last_episode_heart_disease.option_02` | 1–6 個月 | 1-6 months ago |
| `chronic_last_episode_heart_disease.option_03` | 6–12 個月 | 6-12 months ago |
| `chronic_last_episode_heart_disease.option_04` | 1 年以上 | Over 1 year ago |
| `unknown` | 不確定 | Not sure |

**審核結果**

- [ ] 保留
- [ ] 修改
- [ ] 刪除
- [ ] 待臨床／模型／法規確認
- 修改說明：

---

## 106. 甲狀腺疾病：是否已就診？

- **段落**：病史與家族史
- **question_id**：`chronic_care_thyroid`
- **資料欄位**：`medical_history.chronic_followup.thyroid.care`
- **中文題目**：甲狀腺疾病：是否已就診？
- **English**：Thyroid disease: have you seen a doctor for it?
- **資料處理方式**：去識別化後納入研究資料；依對應欄位進入模型特徵或文獻規則引擎輸入。
- **題型**：單選
- **必填性**：適用時必填，但可使用「不確定怎麼回答」
- **出現條件**：無額外條件，依題序顯示。
- **作答文字規則**：依題目文字與選項作答。
- **後續追問／影響**：無直接觸發的額外畫面追問。
- **儲存規則**：以固定答案代碼儲存；不確定為 null；條件不適用為 null。

**選項與固定代碼**

| code | 中文選項 | English |
|---|---|---|
| `yes` | 是 | Yes |
| `no` | 否 | No |
| `unknown` | 不確定 | Not sure |

**審核結果**

- [ ] 保留
- [ ] 修改
- [ ] 刪除
- [ ] 待臨床／模型／法規確認
- 修改說明：

---

## 107. 甲狀腺疾病：最近一次發病距今多久？

- **段落**：病史與家族史
- **question_id**：`chronic_last_episode_thyroid`
- **資料欄位**：`medical_history.chronic_followup.thyroid.last_episode`
- **中文題目**：甲狀腺疾病：最近一次發病距今多久？
- **English**：Thyroid disease: how long ago was the last flare-up?
- **資料處理方式**：去識別化後納入研究資料；依對應欄位進入模型特徵或文獻規則引擎輸入。
- **題型**：單選
- **必填性**：適用時必填，但可使用「不確定怎麼回答」
- **出現條件**：無額外條件，依題序顯示。
- **作答文字規則**：依題目文字與選項作答。
- **後續追問／影響**：無直接觸發的額外畫面追問。
- **儲存規則**：以固定答案代碼儲存；不確定為 null；條件不適用為 null。

**選項與固定代碼**

| code | 中文選項 | English |
|---|---|---|
| `chronic_last_episode_thyroid.option_01` | 1 個月內 | Within 1 month |
| `chronic_last_episode_thyroid.option_02` | 1–6 個月 | 1-6 months ago |
| `chronic_last_episode_thyroid.option_03` | 6–12 個月 | 6-12 months ago |
| `chronic_last_episode_thyroid.option_04` | 1 年以上 | Over 1 year ago |
| `unknown` | 不確定 | Not sure |

**審核結果**

- [ ] 保留
- [ ] 修改
- [ ] 刪除
- [ ] 待臨床／模型／法規確認
- 修改說明：

---

## 108. 氣喘／慢性肺阻塞（COPD）：是否已就診？

- **段落**：病史與家族史
- **question_id**：`chronic_care_asthma_copd`
- **資料欄位**：`medical_history.chronic_followup.asthma_copd.care`
- **中文題目**：氣喘／慢性肺阻塞（COPD）：是否已就診？
- **English**：Asthma / COPD: have you seen a doctor for it?
- **資料處理方式**：去識別化後納入研究資料；依對應欄位進入模型特徵或文獻規則引擎輸入。
- **題型**：單選
- **必填性**：適用時必填，但可使用「不確定怎麼回答」
- **出現條件**：無額外條件，依題序顯示。
- **作答文字規則**：依題目文字與選項作答。
- **後續追問／影響**：無直接觸發的額外畫面追問。
- **儲存規則**：以固定答案代碼儲存；不確定為 null；條件不適用為 null。

**選項與固定代碼**

| code | 中文選項 | English |
|---|---|---|
| `yes` | 是 | Yes |
| `no` | 否 | No |
| `unknown` | 不確定 | Not sure |

**審核結果**

- [ ] 保留
- [ ] 修改
- [ ] 刪除
- [ ] 待臨床／模型／法規確認
- 修改說明：

---

## 109. 氣喘／慢性肺阻塞（COPD）：最近一次發病距今多久？

- **段落**：病史與家族史
- **question_id**：`chronic_last_episode_asthma_copd`
- **資料欄位**：`medical_history.chronic_followup.asthma_copd.last_episode`
- **中文題目**：氣喘／慢性肺阻塞（COPD）：最近一次發病距今多久？
- **English**：Asthma / COPD: how long ago was the last flare-up?
- **資料處理方式**：去識別化後納入研究資料；依對應欄位進入模型特徵或文獻規則引擎輸入。
- **題型**：單選
- **必填性**：適用時必填，但可使用「不確定怎麼回答」
- **出現條件**：無額外條件，依題序顯示。
- **作答文字規則**：依題目文字與選項作答。
- **後續追問／影響**：無直接觸發的額外畫面追問。
- **儲存規則**：以固定答案代碼儲存；不確定為 null；條件不適用為 null。

**選項與固定代碼**

| code | 中文選項 | English |
|---|---|---|
| `chronic_last_episode_asthma_copd.option_01` | 1 個月內 | Within 1 month |
| `chronic_last_episode_asthma_copd.option_02` | 1–6 個月 | 1-6 months ago |
| `chronic_last_episode_asthma_copd.option_03` | 6–12 個月 | 6-12 months ago |
| `chronic_last_episode_asthma_copd.option_04` | 1 年以上 | Over 1 year ago |
| `unknown` | 不確定 | Not sure |

**審核結果**

- [ ] 保留
- [ ] 修改
- [ ] 刪除
- [ ] 待臨床／模型／法規確認
- 修改說明：

---

## 110. 痛風／高尿酸：是否已就診？

- **段落**：病史與家族史
- **question_id**：`chronic_care_gout`
- **資料欄位**：`medical_history.chronic_followup.gout.care`
- **中文題目**：痛風／高尿酸：是否已就診？
- **English**：Gout / high uric acid: have you seen a doctor for it?
- **資料處理方式**：去識別化後納入研究資料；依對應欄位進入模型特徵或文獻規則引擎輸入。
- **題型**：單選
- **必填性**：適用時必填，但可使用「不確定怎麼回答」
- **出現條件**：無額外條件，依題序顯示。
- **作答文字規則**：依題目文字與選項作答。
- **後續追問／影響**：無直接觸發的額外畫面追問。
- **儲存規則**：以固定答案代碼儲存；不確定為 null；條件不適用為 null。

**選項與固定代碼**

| code | 中文選項 | English |
|---|---|---|
| `yes` | 是 | Yes |
| `no` | 否 | No |
| `unknown` | 不確定 | Not sure |

**審核結果**

- [ ] 保留
- [ ] 修改
- [ ] 刪除
- [ ] 待臨床／模型／法規確認
- 修改說明：

---

## 111. 痛風／高尿酸：最近一次發病距今多久？

- **段落**：病史與家族史
- **question_id**：`chronic_last_episode_gout`
- **資料欄位**：`medical_history.chronic_followup.gout.last_episode`
- **中文題目**：痛風／高尿酸：最近一次發病距今多久？
- **English**：Gout / high uric acid: how long ago was the last flare-up?
- **資料處理方式**：去識別化後納入研究資料；依對應欄位進入模型特徵或文獻規則引擎輸入。
- **題型**：單選
- **必填性**：適用時必填，但可使用「不確定怎麼回答」
- **出現條件**：無額外條件，依題序顯示。
- **作答文字規則**：依題目文字與選項作答。
- **後續追問／影響**：無直接觸發的額外畫面追問。
- **儲存規則**：以固定答案代碼儲存；不確定為 null；條件不適用為 null。

**選項與固定代碼**

| code | 中文選項 | English |
|---|---|---|
| `chronic_last_episode_gout.option_01` | 1 個月內 | Within 1 month |
| `chronic_last_episode_gout.option_02` | 1–6 個月 | 1-6 months ago |
| `chronic_last_episode_gout.option_03` | 6–12 個月 | 6-12 months ago |
| `chronic_last_episode_gout.option_04` | 1 年以上 | Over 1 year ago |
| `unknown` | 不確定 | Not sure |

**審核結果**

- [ ] 保留
- [ ] 修改
- [ ] 刪除
- [ ] 待臨床／模型／法規確認
- 修改說明：

---

## 112. 關節炎（含類風濕性）：是否已就診？

- **段落**：病史與家族史
- **question_id**：`chronic_care_arthritis`
- **資料欄位**：`medical_history.chronic_followup.arthritis.care`
- **中文題目**：關節炎（含類風濕性）：是否已就診？
- **English**：Arthritis: have you seen a doctor for it?
- **資料處理方式**：去識別化後納入研究資料；依對應欄位進入模型特徵或文獻規則引擎輸入。
- **題型**：單選
- **必填性**：適用時必填，但可使用「不確定怎麼回答」
- **出現條件**：無額外條件，依題序顯示。
- **作答文字規則**：依題目文字與選項作答。
- **後續追問／影響**：無直接觸發的額外畫面追問。
- **儲存規則**：以固定答案代碼儲存；不確定為 null；條件不適用為 null。

**選項與固定代碼**

| code | 中文選項 | English |
|---|---|---|
| `yes` | 是 | Yes |
| `no` | 否 | No |
| `unknown` | 不確定 | Not sure |

**審核結果**

- [ ] 保留
- [ ] 修改
- [ ] 刪除
- [ ] 待臨床／模型／法規確認
- 修改說明：

---

## 113. 關節炎（含類風濕性）：最近一次發病距今多久？

- **段落**：病史與家族史
- **question_id**：`chronic_last_episode_arthritis`
- **資料欄位**：`medical_history.chronic_followup.arthritis.last_episode`
- **中文題目**：關節炎（含類風濕性）：最近一次發病距今多久？
- **English**：Arthritis: how long ago was the last flare-up?
- **資料處理方式**：去識別化後納入研究資料；依對應欄位進入模型特徵或文獻規則引擎輸入。
- **題型**：單選
- **必填性**：適用時必填，但可使用「不確定怎麼回答」
- **出現條件**：無額外條件，依題序顯示。
- **作答文字規則**：依題目文字與選項作答。
- **後續追問／影響**：無直接觸發的額外畫面追問。
- **儲存規則**：以固定答案代碼儲存；不確定為 null；條件不適用為 null。

**選項與固定代碼**

| code | 中文選項 | English |
|---|---|---|
| `chronic_last_episode_arthritis.option_01` | 1 個月內 | Within 1 month |
| `chronic_last_episode_arthritis.option_02` | 1–6 個月 | 1-6 months ago |
| `chronic_last_episode_arthritis.option_03` | 6–12 個月 | 6-12 months ago |
| `chronic_last_episode_arthritis.option_04` | 1 年以上 | Over 1 year ago |
| `unknown` | 不確定 | Not sure |

**審核結果**

- [ ] 保留
- [ ] 修改
- [ ] 刪除
- [ ] 待臨床／模型／法規確認
- 修改說明：

---

## 114. 憂鬱症／焦慮症：是否已就診？

- **段落**：病史與家族史
- **question_id**：`chronic_care_mental`
- **資料欄位**：`medical_history.chronic_followup.mental.care`
- **中文題目**：憂鬱症／焦慮症：是否已就診？
- **English**：Depression / anxiety: have you seen a doctor for it?
- **資料處理方式**：去識別化後納入研究資料；依對應欄位進入模型特徵或文獻規則引擎輸入。
- **題型**：單選
- **必填性**：適用時必填，但可使用「不確定怎麼回答」
- **出現條件**：無額外條件，依題序顯示。
- **作答文字規則**：依題目文字與選項作答。
- **後續追問／影響**：無直接觸發的額外畫面追問。
- **儲存規則**：以固定答案代碼儲存；不確定為 null；條件不適用為 null。

**選項與固定代碼**

| code | 中文選項 | English |
|---|---|---|
| `yes` | 是 | Yes |
| `no` | 否 | No |
| `unknown` | 不確定 | Not sure |

**審核結果**

- [ ] 保留
- [ ] 修改
- [ ] 刪除
- [ ] 待臨床／模型／法規確認
- 修改說明：

---

## 115. 憂鬱症／焦慮症：最近一次發病距今多久？

- **段落**：病史與家族史
- **question_id**：`chronic_last_episode_mental`
- **資料欄位**：`medical_history.chronic_followup.mental.last_episode`
- **中文題目**：憂鬱症／焦慮症：最近一次發病距今多久？
- **English**：Depression / anxiety: how long ago was the last flare-up?
- **資料處理方式**：去識別化後納入研究資料；依對應欄位進入模型特徵或文獻規則引擎輸入。
- **題型**：單選
- **必填性**：適用時必填，但可使用「不確定怎麼回答」
- **出現條件**：無額外條件，依題序顯示。
- **作答文字規則**：依題目文字與選項作答。
- **後續追問／影響**：無直接觸發的額外畫面追問。
- **儲存規則**：以固定答案代碼儲存；不確定為 null；條件不適用為 null。

**選項與固定代碼**

| code | 中文選項 | English |
|---|---|---|
| `chronic_last_episode_mental.option_01` | 1 個月內 | Within 1 month |
| `chronic_last_episode_mental.option_02` | 1–6 個月 | 1-6 months ago |
| `chronic_last_episode_mental.option_03` | 6–12 個月 | 6-12 months ago |
| `chronic_last_episode_mental.option_04` | 1 年以上 | Over 1 year ago |
| `unknown` | 不確定 | Not sure |

**審核結果**

- [ ] 保留
- [ ] 修改
- [ ] 刪除
- [ ] 待臨床／模型／法規確認
- 修改說明：

---

## 116. 中風病史：是否已就診？

- **段落**：病史與家族史
- **question_id**：`chronic_care_stroke`
- **資料欄位**：`medical_history.chronic_followup.stroke.care`
- **中文題目**：中風病史：是否已就診？
- **English**：Stroke: have you seen a doctor for it?
- **資料處理方式**：去識別化後納入研究資料；依對應欄位進入模型特徵或文獻規則引擎輸入。
- **題型**：單選
- **必填性**：適用時必填，但可使用「不確定怎麼回答」
- **出現條件**：無額外條件，依題序顯示。
- **作答文字規則**：依題目文字與選項作答。
- **後續追問／影響**：無直接觸發的額外畫面追問。
- **儲存規則**：以固定答案代碼儲存；不確定為 null；條件不適用為 null。

**選項與固定代碼**

| code | 中文選項 | English |
|---|---|---|
| `yes` | 是 | Yes |
| `no` | 否 | No |
| `unknown` | 不確定 | Not sure |

**審核結果**

- [ ] 保留
- [ ] 修改
- [ ] 刪除
- [ ] 待臨床／模型／法規確認
- 修改說明：

---

## 117. 中風病史：最近一次發病距今多久？

- **段落**：病史與家族史
- **question_id**：`chronic_last_episode_stroke`
- **資料欄位**：`medical_history.chronic_followup.stroke.last_episode`
- **中文題目**：中風病史：最近一次發病距今多久？
- **English**：Stroke: how long ago was the last flare-up?
- **資料處理方式**：去識別化後納入研究資料；依對應欄位進入模型特徵或文獻規則引擎輸入。
- **題型**：單選
- **必填性**：適用時必填，但可使用「不確定怎麼回答」
- **出現條件**：無額外條件，依題序顯示。
- **作答文字規則**：依題目文字與選項作答。
- **後續追問／影響**：無直接觸發的額外畫面追問。
- **儲存規則**：以固定答案代碼儲存；不確定為 null；條件不適用為 null。

**選項與固定代碼**

| code | 中文選項 | English |
|---|---|---|
| `chronic_last_episode_stroke.option_01` | 1 個月內 | Within 1 month |
| `chronic_last_episode_stroke.option_02` | 1–6 個月 | 1-6 months ago |
| `chronic_last_episode_stroke.option_03` | 6–12 個月 | 6-12 months ago |
| `chronic_last_episode_stroke.option_04` | 1 年以上 | Over 1 year ago |
| `unknown` | 不確定 | Not sure |

**審核結果**

- [ ] 保留
- [ ] 修改
- [ ] 刪除
- [ ] 待臨床／模型／法規確認
- 修改說明：

---

## 118. 腎臟病／洗腎：是否已就診？

- **段落**：病史與家族史
- **question_id**：`chronic_care_kidney`
- **資料欄位**：`medical_history.chronic_followup.kidney.care`
- **中文題目**：腎臟病／洗腎：是否已就診？
- **English**：Kidney disease / dialysis: have you seen a doctor for it?
- **資料處理方式**：去識別化後納入研究資料；依對應欄位進入模型特徵或文獻規則引擎輸入。
- **題型**：單選
- **必填性**：適用時必填，但可使用「不確定怎麼回答」
- **出現條件**：無額外條件，依題序顯示。
- **作答文字規則**：依題目文字與選項作答。
- **後續追問／影響**：無直接觸發的額外畫面追問。
- **儲存規則**：以固定答案代碼儲存；不確定為 null；條件不適用為 null。

**選項與固定代碼**

| code | 中文選項 | English |
|---|---|---|
| `yes` | 是 | Yes |
| `no` | 否 | No |
| `unknown` | 不確定 | Not sure |

**審核結果**

- [ ] 保留
- [ ] 修改
- [ ] 刪除
- [ ] 待臨床／模型／法規確認
- 修改說明：

---

## 119. 腎臟病／洗腎：最近一次發病距今多久？

- **段落**：病史與家族史
- **question_id**：`chronic_last_episode_kidney`
- **資料欄位**：`medical_history.chronic_followup.kidney.last_episode`
- **中文題目**：腎臟病／洗腎：最近一次發病距今多久？
- **English**：Kidney disease / dialysis: how long ago was the last flare-up?
- **資料處理方式**：去識別化後納入研究資料；依對應欄位進入模型特徵或文獻規則引擎輸入。
- **題型**：單選
- **必填性**：適用時必填，但可使用「不確定怎麼回答」
- **出現條件**：無額外條件，依題序顯示。
- **作答文字規則**：依題目文字與選項作答。
- **後續追問／影響**：無直接觸發的額外畫面追問。
- **儲存規則**：以固定答案代碼儲存；不確定為 null；條件不適用為 null。

**選項與固定代碼**

| code | 中文選項 | English |
|---|---|---|
| `chronic_last_episode_kidney.option_01` | 1 個月內 | Within 1 month |
| `chronic_last_episode_kidney.option_02` | 1–6 個月 | 1-6 months ago |
| `chronic_last_episode_kidney.option_03` | 6–12 個月 | 6-12 months ago |
| `chronic_last_episode_kidney.option_04` | 1 年以上 | Over 1 year ago |
| `unknown` | 不確定 | Not sure |

**審核結果**

- [ ] 保留
- [ ] 修改
- [ ] 刪除
- [ ] 待臨床／模型／法規確認
- 修改說明：

---

## 120. 自體免疫疾病（乾燥症、紅斑性狼瘡等）：是否已就診？

- **段落**：病史與家族史
- **question_id**：`chronic_care_autoimmune`
- **資料欄位**：`medical_history.chronic_followup.autoimmune.care`
- **中文題目**：自體免疫疾病（乾燥症、紅斑性狼瘡等）：是否已就診？
- **English**：Autoimmune disease: have you seen a doctor for it?
- **資料處理方式**：去識別化後納入研究資料；依對應欄位進入模型特徵或文獻規則引擎輸入。
- **題型**：單選
- **必填性**：適用時必填，但可使用「不確定怎麼回答」
- **出現條件**：無額外條件，依題序顯示。
- **作答文字規則**：依題目文字與選項作答。
- **後續追問／影響**：無直接觸發的額外畫面追問。
- **儲存規則**：以固定答案代碼儲存；不確定為 null；條件不適用為 null。

**選項與固定代碼**

| code | 中文選項 | English |
|---|---|---|
| `yes` | 是 | Yes |
| `no` | 否 | No |
| `unknown` | 不確定 | Not sure |

**審核結果**

- [ ] 保留
- [ ] 修改
- [ ] 刪除
- [ ] 待臨床／模型／法規確認
- 修改說明：

---

## 121. 自體免疫疾病（乾燥症、紅斑性狼瘡等）：最近一次發病距今多久？

- **段落**：病史與家族史
- **question_id**：`chronic_last_episode_autoimmune`
- **資料欄位**：`medical_history.chronic_followup.autoimmune.last_episode`
- **中文題目**：自體免疫疾病（乾燥症、紅斑性狼瘡等）：最近一次發病距今多久？
- **English**：Autoimmune disease: how long ago was the last flare-up?
- **資料處理方式**：去識別化後納入研究資料；依對應欄位進入模型特徵或文獻規則引擎輸入。
- **題型**：單選
- **必填性**：適用時必填，但可使用「不確定怎麼回答」
- **出現條件**：無額外條件，依題序顯示。
- **作答文字規則**：依題目文字與選項作答。
- **後續追問／影響**：無直接觸發的額外畫面追問。
- **儲存規則**：以固定答案代碼儲存；不確定為 null；條件不適用為 null。

**選項與固定代碼**

| code | 中文選項 | English |
|---|---|---|
| `chronic_last_episode_autoimmune.option_01` | 1 個月內 | Within 1 month |
| `chronic_last_episode_autoimmune.option_02` | 1–6 個月 | 1-6 months ago |
| `chronic_last_episode_autoimmune.option_03` | 6–12 個月 | 6-12 months ago |
| `chronic_last_episode_autoimmune.option_04` | 1 年以上 | Over 1 year ago |
| `unknown` | 不確定 | Not sure |

**審核結果**

- [ ] 保留
- [ ] 修改
- [ ] 刪除
- [ ] 待臨床／模型／法規確認
- 修改說明：

---

## 122. 其他慢性疾病：是否已就診？

- **段落**：病史與家族史
- **question_id**：`chronic_care_other_unclassified`
- **資料欄位**：`medical_history.chronic_followup.other_unclassified.care`
- **中文題目**：其他慢性疾病：是否已就診？
- **English**：Other chronic disease: have you seen a doctor for it?
- **資料處理方式**：去識別化後納入研究資料；依對應欄位進入模型特徵或文獻規則引擎輸入。
- **題型**：單選
- **必填性**：適用時必填，但可使用「不確定怎麼回答」
- **出現條件**：無額外條件，依題序顯示。
- **作答文字規則**：依題目文字與選項作答。
- **後續追問／影響**：無直接觸發的額外畫面追問。
- **儲存規則**：以固定答案代碼儲存；不確定為 null；條件不適用為 null。

**選項與固定代碼**

| code | 中文選項 | English |
|---|---|---|
| `yes` | 是 | Yes |
| `no` | 否 | No |
| `unknown` | 不確定 | Not sure |

**審核結果**

- [ ] 保留
- [ ] 修改
- [ ] 刪除
- [ ] 待臨床／模型／法規確認
- 修改說明：

---

## 123. 其他慢性疾病：最近一次發病距今多久？

- **段落**：病史與家族史
- **question_id**：`chronic_last_episode_other_unclassified`
- **資料欄位**：`medical_history.chronic_followup.other_unclassified.last_episode`
- **中文題目**：其他慢性疾病：最近一次發病距今多久？
- **English**：Other chronic disease: how long ago was the last flare-up?
- **資料處理方式**：去識別化後納入研究資料；依對應欄位進入模型特徵或文獻規則引擎輸入。
- **題型**：單選
- **必填性**：適用時必填，但可使用「不確定怎麼回答」
- **出現條件**：無額外條件，依題序顯示。
- **作答文字規則**：依題目文字與選項作答。
- **後續追問／影響**：無直接觸發的額外畫面追問。
- **儲存規則**：以固定答案代碼儲存；不確定為 null；條件不適用為 null。

**選項與固定代碼**

| code | 中文選項 | English |
|---|---|---|
| `chronic_last_episode_other_unclassified.option_01` | 1 個月內 | Within 1 month |
| `chronic_last_episode_other_unclassified.option_02` | 1–6 個月 | 1-6 months ago |
| `chronic_last_episode_other_unclassified.option_03` | 6–12 個月 | 6-12 months ago |
| `chronic_last_episode_other_unclassified.option_04` | 1 年以上 | Over 1 year ago |
| `unknown` | 不確定 | Not sure |

**審核結果**

- [ ] 保留
- [ ] 修改
- [ ] 刪除
- [ ] 待臨床／模型／法規確認
- 修改說明：

---

## 124. 是否曾有以下經醫療人員確認的病史或事件？

- **段落**：病史與家族史
- **question_id**：`vnext_diagnosed_conditions`
- **資料欄位**：`medical_history.vnext_diagnosed_conditions`
- **中文題目**：是否曾有以下經醫療人員確認的病史或事件？
- **English**：Have you had any of the following clinician-confirmed conditions or events?
- **資料處理方式**：去識別化後納入研究資料；依對應欄位進入模型特徵或文獻規則引擎輸入。
- **題型**：複選
- **必填性**：適用時必填，但可使用「不確定怎麼回答」
- **出現條件**：無額外條件，依題序顯示。
- **作答文字規則**：骨折以最近 12 個月作答；其餘為過去是否曾由醫療人員診斷。
- **後續追問／影響**：無直接觸發的額外畫面追問。
- **儲存規則**：已回答時：勾選選項=1、未勾選選項=0；整題不確定或不適用時保留 null。

**選項與固定代碼**

| code | 中文選項 | English |
|---|---|---|
| `vnext_diagnosed_conditions.option_01` | 過去 12 個月內曾發生骨折 | A fracture during the past 12 months |
| `vnext_diagnosed_conditions.option_02` | 曾由醫師診斷深層靜脈栓塞或肺栓塞（DVT／PE） | A clinician-diagnosed deep vein thrombosis or pulmonary embolism (DVT/PE) |
| `vnext_diagnosed_conditions.option_03` | 曾由牙醫或醫師診斷口腔黏膜下纖維化 | Oral submucous fibrosis diagnosed by a dentist or physician |
| `vnext_diagnosed_conditions.option_04` | 曾由醫師診斷慢性胰臟炎 | Chronic pancreatitis diagnosed by a clinician |
| `vnext_diagnosed_conditions.option_05` | 曾由醫師診斷膽結石或膽道結石 | Gallstones or bile duct stones diagnosed by a clinician |
| `none` | 以上皆無 | None of the above |
| `unknown` | 不確定 | Not sure |

**審核結果**

- [ ] 保留
- [ ] 修改
- [ ] 刪除
- [ ] 待臨床／模型／法規確認
- 修改說明：

---

## 125. 醫師是否曾診斷您得過「急性胰臟炎」？

- **段落**：病史與家族史
- **question_id**：`acute_pancreatitis`
- **資料欄位**：`medical_history.acute_pancreatitis`
- **中文題目**：醫師是否曾診斷您得過「急性胰臟炎」？
- **English**：Has a clinician ever diagnosed you with acute pancreatitis?
- **資料處理方式**：去識別化後納入研究資料；依對應欄位進入模型特徵或文獻規則引擎輸入。
- **題型**：單選
- **必填性**：適用時必填，但可使用「不確定怎麼回答」
- **出現條件**：無額外條件，依題序顯示。
- **作答文字規則**：依題目文字與選項作答。
- **後續追問／影響**：無直接觸發的額外畫面追問。
- **儲存規則**：以固定答案代碼儲存；不確定為 null；條件不適用為 null。

**選項與固定代碼**

| code | 中文選項 | English |
|---|---|---|
| `acute_pancreatitis.option_01` | 是，曾由醫師診斷 | Yes, diagnosed by a clinician |
| `no` | 否 | No |
| `unknown` | 不確定 | Not sure |

**審核結果**

- [ ] 保留
- [ ] 修改
- [ ] 刪除
- [ ] 待臨床／模型／法規確認
- 修改說明：

---

## 126. 急性胰臟炎總共發作過幾次？

- **段落**：病史與家族史
- **question_id**：`acute_pancreatitis_episodes`
- **資料欄位**：`medical_history.acute_pancreatitis_episodes`
- **中文題目**：急性胰臟炎總共發作過幾次？
- **English**：How many times have you had acute pancreatitis?
- **資料處理方式**：去識別化後納入研究資料；依對應欄位進入模型特徵或文獻規則引擎輸入。
- **題型**：單選
- **必填性**：適用時必填，但可使用「不確定怎麼回答」
- **出現條件**：無額外條件，依題序顯示。
- **作答文字規則**：依題目文字與選項作答。
- **後續追問／影響**：無直接觸發的額外畫面追問。
- **儲存規則**：以固定答案代碼儲存；不確定為 null；條件不適用為 null。

**選項與固定代碼**

| code | 中文選項 | English |
|---|---|---|
| `acute_pancreatitis_episodes.option_01` | 1 次 | Once |
| `acute_pancreatitis_episodes.option_02` | 2 次 | Twice |
| `acute_pancreatitis_episodes.option_03` | 3 次以上 | 3 or more times |
| `unknown` | 不記得 | I do not remember |

**審核結果**

- [ ] 保留
- [ ] 修改
- [ ] 刪除
- [ ] 待臨床／模型／法規確認
- 修改說明：

---

## 127. 最近一次急性胰臟炎發作，大約是多久以前？

- **段落**：病史與家族史
- **question_id**：`acute_pancreatitis_last_episode`
- **資料欄位**：`medical_history.acute_pancreatitis_last_episode`
- **中文題目**：最近一次急性胰臟炎發作，大約是多久以前？
- **English**：Roughly how long ago was your most recent episode of acute pancreatitis?
- **資料處理方式**：去識別化後納入研究資料；依對應欄位進入模型特徵或文獻規則引擎輸入。
- **題型**：單選
- **必填性**：適用時必填，但可使用「不確定怎麼回答」
- **出現條件**：無額外條件，依題序顯示。
- **作答文字規則**：依題目文字與選項作答。
- **後續追問／影響**：無直接觸發的額外畫面追問。
- **儲存規則**：以固定答案代碼儲存；不確定為 null；條件不適用為 null。

**選項與固定代碼**

| code | 中文選項 | English |
|---|---|---|
| `acute_pancreatitis_last_episode.option_01` | 1 年內 | Within the past year |
| `acute_pancreatitis_last_episode.option_02` | 1 年到不滿 3 年 | 1 to less than 3 years ago |
| `acute_pancreatitis_last_episode.option_03` | 3 年到不滿 5 年 | 3 to less than 5 years ago |
| `acute_pancreatitis_last_episode.option_04` | 5 年以上 | 5 or more years ago |
| `unknown` | 不記得 | I do not remember |

**審核結果**

- [ ] 保留
- [ ] 修改
- [ ] 刪除
- [ ] 待臨床／模型／法規確認
- 修改說明：

---

## 128. 醫師說急性胰臟炎主要是什麼原因引起的？

- **段落**：病史與家族史
- **question_id**：`acute_pancreatitis_cause`
- **資料欄位**：`medical_history.acute_pancreatitis_cause`
- **中文題目**：醫師說急性胰臟炎主要是什麼原因引起的？
- **English**：What did the clinician say mainly caused the acute pancreatitis?
- **資料處理方式**：去識別化後納入研究資料；依對應欄位進入模型特徵或文獻規則引擎輸入。
- **題型**：單選
- **必填性**：適用時必填，但可使用「不確定怎麼回答」
- **出現條件**：無額外條件，依題序顯示。
- **作答文字規則**：依題目文字與選項作答。
- **後續追問／影響**：無直接觸發的額外畫面追問。
- **儲存規則**：以固定答案代碼儲存；不確定為 null；條件不適用為 null。

**選項與固定代碼**

| code | 中文選項 | English |
|---|---|---|
| `acute_pancreatitis_cause.option_01` | 膽結石或膽道結石 | Gallstones or bile duct stones |
| `acute_pancreatitis_cause.option_02` | 喝酒 | Alcohol |
| `acute_pancreatitis_cause.option_03` | 血中三酸甘油酯很高 | Very high blood triglycerides |
| `acute_pancreatitis_cause.option_04` | 藥物引起 | A medication |
| `acute_pancreatitis_cause.option_05` | 其他原因 | Another cause |
| `acute_pancreatitis_cause.option_06` | 醫師沒有說明，或找不到原因 | No cause was given or found |
| `unknown` | 不記得 | I do not remember |

**審核結果**

- [ ] 保留
- [ ] 修改
- [ ] 刪除
- [ ] 待臨床／模型／法規確認
- 修改說明：

---

## 129. 醫師是否曾診斷您有睪丸炎或副睪炎？

- **段落**：病史與家族史
- **question_id**：`orchitis_epididymitis`
- **資料欄位**：`rule_inputs.dx_orchitis_epididymitis`
- **中文題目**：醫師是否曾診斷您有睪丸炎或副睪炎？
- **English**：Has a clinician ever diagnosed you with orchitis or epididymitis?
- **資料處理方式**：去識別化後納入研究資料；依對應欄位進入模型特徵或文獻規則引擎輸入。
- **題型**：單選
- **必填性**：適用時必填，但可使用「不確定怎麼回答」
- **出現條件**：僅性別選擇「男性」時顯示。
- **作答文字規則**：依題目文字與選項作答。
- **後續追問／影響**：無直接觸發的額外畫面追問。
- **儲存規則**：以固定答案代碼儲存；不確定為 null；條件不適用為 null。

**選項與固定代碼**

| code | 中文選項 | English |
|---|---|---|
| `orchitis_epididymitis.option_01` | 是，曾由醫師診斷 | Yes, diagnosed by a clinician |
| `no` | 否 | No |
| `unknown` | 不確定 | Not sure |

**審核結果**

- [ ] 保留
- [ ] 修改
- [ ] 刪除
- [ ] 待臨床／模型／法規確認
- 修改說明：

---

## 130. 醫師是否曾告訴您有鼻息肉？目前處理狀況是？

- **段落**：病史與家族史
- **question_id**：`nasal_polyp`
- **資料欄位**：`rule_inputs.nasal_polyp_untreated`
- **中文題目**：醫師是否曾告訴您有鼻息肉？目前處理狀況是？
- **English**：Has a clinician ever told you that you have a nasal polyp, and was it treated?
- **資料處理方式**：去識別化後納入研究資料；依對應欄位進入模型特徵或文獻規則引擎輸入。
- **題型**：單選
- **必填性**：適用時必填，但可使用「不確定怎麼回答」
- **出現條件**：無額外條件，依題序顯示。
- **作答文字規則**：依題目文字與選項作答。
- **後續追問／影響**：無直接觸發的額外畫面追問。
- **儲存規則**：以固定答案代碼儲存；不確定為 null；條件不適用為 null。

**選項與固定代碼**

| code | 中文選項 | English |
|---|---|---|
| `nasal_polyp.option_01` | 是，但尚未治療 | Yes, but it has not been treated |
| `nasal_polyp.option_02` | 是，已接受治療 | Yes, and it has been treated |
| `no` | 否 | No |
| `unknown` | 不確定 | Not sure |

**審核結果**

- [ ] 保留
- [ ] 修改
- [ ] 刪除
- [ ] 待臨床／模型／法規確認
- 修改說明：

---

## 131. 您過去是否做過 PSA（攝護腺特異抗原）檢查？結果是否曾被告知偏高？

- **段落**：病史與家族史
- **question_id**：`psa_history`
- **資料欄位**：`rule_inputs.screen_psa_elevated`
- **中文題目**：您過去是否做過 PSA（攝護腺特異抗原）檢查？結果是否曾被告知偏高？
- **English**：Have you previously had a PSA (prostate-specific antigen) test, and were you told that the result was elevated?
- **資料處理方式**：去識別化後納入研究資料；依對應欄位進入模型特徵或文獻規則引擎輸入。
- **題型**：單選
- **必填性**：適用時必填，但可使用「不確定怎麼回答」
- **出現條件**：僅性別為男性，且由出生年推算年齡滿 50 歲時顯示。
- **作答文字規則**：依題目文字與選項作答。
- **後續追問／影響**：無直接觸發的額外畫面追問。
- **儲存規則**：以固定答案代碼儲存；不確定為 null；條件不適用為 null。

**選項與固定代碼**

| code | 中文選項 | English |
|---|---|---|
| `psa_history.option_01` | 做過且曾被告知偏高 | Tested and was told the result was elevated |
| `psa_history.option_02` | 做過且結果正常 | Tested and the result was normal |
| `psa_history.option_03` | 沒做過 | Never tested |
| `unknown` | 不記得 | I do not remember |

**審核結果**

- [ ] 保留
- [ ] 修改
- [ ] 刪除
- [ ] 待臨床／模型／法規確認
- 修改說明：

---

## 132. 家族成員（一等親內）是否有癌症史？

- **段落**：病史與家族史
- **question_id**：`family_cancer`
- **資料欄位**：`family_history.has_cancer_history`
- **中文題目**：家族成員（一等親內）是否有癌症史？
- **English**：Has any first-degree family member had cancer?
- **資料處理方式**：去識別化後納入研究資料；依對應欄位進入模型特徵或文獻規則引擎輸入。
- **題型**：單選
- **必填性**：適用時必填，但可使用「不確定怎麼回答」
- **出現條件**：無額外條件，依題序顯示。
- **作答文字規則**：依題目文字與選項作答。
- **後續追問／影響**：回答「是」時，追問一等親癌別。
- **儲存規則**：以固定答案代碼儲存；不確定為 null；條件不適用為 null。

**選項與固定代碼**

| code | 中文選項 | English |
|---|---|---|
| `yes` | 是 | Yes |
| `no` | 否 | No |
| `unknown` | 不清楚 | Not sure |

**審核結果**

- [ ] 保留
- [ ] 修改
- [ ] 刪除
- [ ] 待臨床／模型／法規確認
- 修改說明：

---

## 133. 承上題，若有家族成員（一等親內）癌症史，請列出是什麼癌症？

- **段落**：病史與家族史
- **question_id**：`family_self_types`
- **資料欄位**：`family_history.cancer_types_self_side`
- **中文題目**：承上題，若有家族成員（一等親內）癌症史，請列出是什麼癌症？
- **English**：If yes, what type of cancer did your first-degree family member have?
- **資料處理方式**：去識別化後納入研究資料；依對應欄位進入模型特徵或文獻規則引擎輸入。
- **題型**：複選
- **必填性**：選填
- **出現條件**：僅「一等親內是否有癌症史」回答「是」時顯示。
- **作答文字規則**：依題目文字與選項作答。
- **後續追問／影響**：無直接觸發的額外畫面追問。
- **儲存規則**：已回答時：勾選選項=1、未勾選選項=0；整題不確定或不適用時保留 null。

**選項與固定代碼**

| code | 中文選項 | English |
|---|---|---|
| `family_self_types.option_01` | 乳癌 | Breast cancer |
| `family_self_types.option_02` | 攝護腺癌 | Prostate cancer |
| `family_self_types.option_03` | 肺癌 | Lung cancer |
| `family_self_types.option_04` | 頭頸癌 | Head and neck cancer |
| `family_self_types.option_05` | 胰臟癌 | Pancreatic cancer |
| `family_self_types.option_06` | 肝癌 | Liver cancer |
| `family_self_types.option_07` | 大腸直腸癌 | Colorectal cancer |
| `family_self_types.option_08` | 胃癌 | Stomach cancer |
| `family_self_types.option_09` | 子宮內膜癌 | Endometrial cancer |
| `family_self_types.option_10` | 膀胱癌 | Bladder cancer |
| `family_self_types.option_11` | 腎癌 | Kidney cancer |
| `family_self_types.option_12` | 其他癌種 | Other cancer type |
| `family_self_types.option_13` | 鼻咽癌 | Nasopharyngeal cancer |
| `family_self_types.option_14` | 卵巢癌 | Ovarian cancer |
| `family_self_types.option_15` | 食道癌 | Esophageal cancer |

**審核結果**

- [ ] 保留
- [ ] 修改
- [ ] 刪除
- [ ] 待臨床／模型／法規確認
- 修改說明：

---

## 134. 罹患肺癌的一等親是哪一位？

- **段落**：病史與家族史
- **question_id**：`family_lung_relatives`
- **資料欄位**：`rule_inputs.family_cancer_history_lung_sibling`
- **中文題目**：罹患肺癌的一等親是哪一位？
- **English**：Which first-degree relative had lung cancer?
- **資料處理方式**：去識別化後納入研究資料；依對應欄位進入模型特徵或文獻規則引擎輸入。
- **題型**：複選
- **必填性**：適用時必填，但可使用「不確定怎麼回答」
- **出現條件**：無額外條件，依題序顯示。
- **作答文字規則**：依題目文字與選項作答。
- **後續追問／影響**：無直接觸發的額外畫面追問。
- **儲存規則**：已回答時：勾選選項=1、未勾選選項=0；整題不確定或不適用時保留 null。

**選項與固定代碼**

| code | 中文選項 | English |
|---|---|---|
| `family_lung_relatives.option_01` | 父親 | Father |
| `family_lung_relatives.option_02` | 母親 | Mother |
| `family_lung_relatives.option_03` | 兄弟姊妹 | Sibling |
| `family_lung_relatives.option_04` | 子女 | Child |
| `none` | 不確定 | Not sure |

**審核結果**

- [ ] 保留
- [ ] 修改
- [ ] 刪除
- [ ] 待臨床／模型／法規確認
- 修改說明：

---

## 135. 罹患肝癌的一等親是哪一位？

- **段落**：病史與家族史
- **question_id**：`family_liver_relatives`
- **資料欄位**：`rule_inputs.family_cancer_history_liver_mother`
- **中文題目**：罹患肝癌的一等親是哪一位？
- **English**：Which first-degree relative had liver cancer?
- **資料處理方式**：去識別化後納入研究資料；依對應欄位進入模型特徵或文獻規則引擎輸入。
- **題型**：複選
- **必填性**：適用時必填，但可使用「不確定怎麼回答」
- **出現條件**：無額外條件，依題序顯示。
- **作答文字規則**：依題目文字與選項作答。
- **後續追問／影響**：無直接觸發的額外畫面追問。
- **儲存規則**：已回答時：勾選選項=1、未勾選選項=0；整題不確定或不適用時保留 null。

**選項與固定代碼**

| code | 中文選項 | English |
|---|---|---|
| `family_liver_relatives.option_01` | 父親 | Father |
| `family_liver_relatives.option_02` | 母親 | Mother |
| `family_liver_relatives.option_03` | 兄弟姊妹 | Sibling |
| `family_liver_relatives.option_04` | 子女 | Child |
| `none` | 不確定 | Not sure |

**審核結果**

- [ ] 保留
- [ ] 修改
- [ ] 刪除
- [ ] 待臨床／模型／法規確認
- 修改說明：

---

## 136. 請填寫您的 Email

- **段落**：聯絡資料
- **question_id**：`email`
- **資料欄位**：`contact.email`
- **中文題目**：請填寫您的 Email
- **English**：Please enter your email
- **資料處理方式**：**直接識別資料**。僅存於權限受限的聯絡資料表，用於寄送報告；不作為模型特徵，也不納入研究分析。
- **題型**：文字格式輸入
- **必填性**：必填，且不可使用「不確定怎麼回答」
- **出現條件**：無額外條件，依題序顯示。
- **作答文字規則**：必須符合 Email 格式；不提供「不確定」。用於寄送報告，不應作為模型 feature。
- **後續追問／影響**：無直接觸發的額外畫面追問。
- **儲存規則**：保存於受限權限聯絡資料，不應進入模型或研究 feature row。

**審核結果**

- [ ] 保留
- [ ] 修改
- [ ] 刪除
- [ ] 待臨床／模型／法規確認
- 修改說明：

---

## 137. 【收案人員填寫】受試者姓名

- **段落**：staff
- **question_id**：`staff_patient_name`
- **資料欄位**：`contact.staff_full_name`
- **中文題目**：【收案人員填寫】受試者姓名
- **English**：[Research staff] Participant's name
- **資料處理方式**：去識別化後納入研究資料；依對應欄位進入模型特徵或文獻規則引擎輸入。
- **題型**：文字格式輸入
- **必填性**：適用時必填，但可使用「不確定怎麼回答」
- **出現條件**：無額外條件，依題序顯示。
- **作答文字規則**：依題目文字與選項作答。
- **後續追問／影響**：無直接觸發的額外畫面追問。
- **儲存規則**：僅保留於原始作答紀錄（rows）供研究參考，不產生固定答案代碼，也不進入模型或規則引擎輸入。

**審核結果**

- [ ] 保留
- [ ] 修改
- [ ] 刪除
- [ ] 待臨床／模型／法規確認
- 修改說明：

---

## 138. 【收案人員填寫】病歷號碼

- **段落**：staff
- **question_id**：`staff_medical_record_number`
- **資料欄位**：`contact.medical_record_number`
- **中文題目**：【收案人員填寫】病歷號碼
- **English**：[Research staff] Medical record number
- **資料處理方式**：去識別化後納入研究資料；依對應欄位進入模型特徵或文獻規則引擎輸入。
- **題型**：單選
- **必填性**：適用時必填，但可使用「不確定怎麼回答」
- **出現條件**：無額外條件，依題序顯示。
- **作答文字規則**：依題目文字與選項作答。
- **後續追問／影響**：無直接觸發的額外畫面追問。
- **儲存規則**：僅保留於原始作答紀錄（rows）供研究參考，不產生固定答案代碼，也不進入模型或規則引擎輸入。

**審核結果**

- [ ] 保留
- [ ] 修改
- [ ] 刪除
- [ ] 待臨床／模型／法規確認
- 修改說明：

---

## 139. 【收案人員填寫】醫院

- **段落**：staff
- **question_id**：`staff_hospital`
- **資料欄位**：`contact.hospital`
- **中文題目**：【收案人員填寫】醫院
- **English**：[Research staff] Hospital
- **資料處理方式**：去識別化後納入研究資料；依對應欄位進入模型特徵或文獻規則引擎輸入。
- **題型**：單選
- **必填性**：適用時必填，但可使用「不確定怎麼回答」
- **出現條件**：無額外條件，依題序顯示。
- **作答文字規則**：依題目文字與選項作答。
- **後續追問／影響**：無直接觸發的額外畫面追問。
- **儲存規則**：僅保留於原始作答紀錄（rows）供研究參考，不產生固定答案代碼，也不進入模型或規則引擎輸入。

**審核結果**

- [ ] 保留
- [ ] 修改
- [ ] 刪除
- [ ] 待臨床／模型／法規確認
- 修改說明：

---

