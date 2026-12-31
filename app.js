const SUBMISSION_ENDPOINT = "/api/submit";
if (!globalThis.EGAnswerCodes || typeof globalThis.EGAnswerCodes.getOptionCode !== "function") {
  throw new Error("Answer-code module failed to load before app.js.");
}

const SUBMISSION_VERSIONS = Object.freeze({
  contract_version: "assessment-submission/1.2.0",
  // v19.18 (2026-11-23): clinician review of the head-and-neck and male
  // reproductive factor lists. Adds the nasopharyngeal cluster (nosebleed,
  // blood-streaked discharge, one-sided aural fullness or hearing loss,
  // tinnitus, double vision, one-sided facial numbness), choking on liquids,
  // three colorectal symptoms the rule layer asks for separately, an
  // untreated-nasal-polyp history question, 鼻咽癌 / 卵巢癌 / 食道癌 as family
  // cancer options, and which relative had lung or liver cancer.
  // v19.17 (2026-11-23): the research-staff diagnosis page is replaced by a
  // staff page for the participant's identity (name, medical record number,
  // hospital); the diagnosis is filled in later from medical records.
  // v19.16 (2026-11-19): "other chronic disease" and "other cancer type" ask
  // which disease it is, and the other cancer gets the care / last-episode
  // follow-up. v19.15: the chronic follow-up table and the research-staff page.
  questionnaire_version: "questionnaire/2026-12-01-v19.19-phase1",
  consent_version: "consent/2026-08-26",
  answer_code_schema_version: "question-answer-codes/1.0.0",
  feature_schema_version: "model-features/1.0.0",
  mapping_version: "answer-to-feature/1.0.0",
  vnext_feature_schema_version: "feature-gap-candidates/2026-08-05",
  vnext_mapping_version: "answer-mapping-vnext/0.1.0",
  rule_input_schema_version: "high-risk-rules/19.5",
  rule_input_mapping_version: "rule-input-mapping/19.5-phase1",
  report_template_version: "email-report/2026-08-26-name"
});

const zhShortServiceNote = "將您的生活習慣、病史與家族史整理成個人化癌症相關健康風險因子摘要。本服務不作為疾病診斷或篩檢。";
const enShortServiceNote = "Receive a personalized summary of cancer-related health risk factors based on your lifestyle, medical history, and family history. This service is not a medical diagnosis or screening test.";

const modules = [
  { id: "consent", title: "知情同意", summary: "先確認個資告知與非診斷性質。" },
  { id: "basic", title: "基本資料", summary: "收集受試者姓名、年齡、身高體重、運動與性別等基本資訊。" },
  { id: "symptoms", title: "近期症狀", summary: "依身體系統整理近期症狀；一般題目回想最近三個月，v19.4 追問題目會明確標示最近六個月。" },
  { id: "female", title: "女性相關資訊", summary: "依性別條件詢問月經、生育、哺乳、子宮頸抹片與荷爾蒙用藥。" },
  { id: "exposure", title: "菸草與環境暴露", summary: "整理抽菸、二手菸、油煙、空污與輻射等暴露因子。" },
  { id: "mental", title: "心理健康", summary: "記錄近期壓力、睡眠與情緒困擾頻率。" },
  { id: "diet", title: "飲食習慣", summary: "分別整理主要飲食型態、肉類與加工食品、高糖高脂食物、蔬果乳豆類及飲品習慣。" },
  { id: "history", title: "病史與家族史", summary: "確認個人癌症、慢性疾病與家族癌症史。" },
  { id: "contact", title: "聯絡資料", summary: "填寫接收結果報告的 Email。" },
  // Shown only at a research-intake entrance (see researchIntakeEntrance): the
  // research staff enter the participant's identity after the device is handed
  // over, so the record can be matched to the medical record later.
  { id: "staff", title: "收案人員填寫", summary: "由收案人員填寫受試者姓名、病歷號碼與醫院。", staffOnly: true },
  { id: "confirm", title: "資料確認", summary: "送出前，請確認填答內容。" },
  { id: "result", title: "完成送出", summary: "感謝您的填答。" }
];

// The first consent item is the only one that names what the respondent hands
// over and what we do with it. At an entrance whose reports all go to one
// mailbox (INSTITUTION_REPORT_RECIPIENTS) the respondent never supplies an
// email address, so the stock sentence asks them to consent to something that
// does not happen. loadForcedReportRecipient swaps in the forced wording once
// /api/session/delivery answers; both strings are translated in i18n.en.options.
const consentDataUseOwnEmail = "我已閱讀並了解資料使用說明，同意愛立基生醫股份有限公司依上述目的，以去識別化方式處理我的問卷與健康資料，並使用我提供的姓名與 Email 辨識受試者及寄送結果報告。";
const consentDataUseForcedRecipient = "我已閱讀並了解資料使用說明，同意愛立基生醫股份有限公司依上述目的，以去識別化方式處理我的問卷與健康資料，並使用我提供的姓名辨識受試者；我了解結果報告不會寄給我本人，而是統一寄送至本入口指定的機構信箱，再由該機構交付給我。";

const consentOptions = [
  consentDataUseOwnEmail,
  "我了解本評估結果的準確度受限於數據庫與演算法，若風險不高不代表沒有風險，若風險較高也不代表已罹病。",
  "我了解本服務僅提供癌症相關風險因子的個人化整理與健康教育資訊；結果不代表罹患癌症的機率，不用於癌症診斷、篩檢、早期偵測、疾病預測或治療決策，亦不能取代醫師評估或任何標準醫療檢查。"
];

// 鼻咽癌, 卵巢癌 and 食道癌 are appended after 其他癌種 rather than slotted in
// beside the other cancers, because answer-codes.js derives option_NN from
// indexOf: inserting mid-list would renumber every code after it and silently
// change what every stored row means. Display order is the cost; code
// stability is the reason. Added 2026-11-23 for rules B-83 (鼻咽癌 family
// history), B-82 (卵巢癌) and B-88 (食道癌), which could not be derived while
// those three cancers had no option of their own.
const cancerOptions = ["乳癌", "攝護腺癌", "肺癌", "頭頸癌", "胰臟癌", "肝癌", "大腸直腸癌", "胃癌", "子宮內膜癌", "膀胱癌", "腎癌", "其他癌種", "鼻咽癌", "卵巢癌", "食道癌"];

const symptomNoneOption = "以上皆無";
const symptomUnknownOption = "不確定";

// Visual cues (2026-11-16, NSTC reviewer: make the questionnaire easier for
// respondents to operate). An answer that means yes, no or "not sure" gets a
// shape as well as a word, so an older respondent can find it without reading
// the label. Decoration on the button only: the value saved is the option
// string, unchanged. Exact matches, plus the "是，…" / "否，…" option forms.
const ANSWER_ICON_EXACT = Object.freeze({
  "是": "yes", "對": "yes", "Yes": "yes",
  "否": "no", "不對": "no", "No": "no", [symptomNoneOption]: "no",
  [symptomUnknownOption]: "unsure", "不確定怎麼回答": "unsure", "Not sure": "unsure"
});
function answerIconFor(option) {
  const text = String(option ?? "");
  if (Object.prototype.hasOwnProperty.call(ANSWER_ICON_EXACT, text)) return ANSWER_ICON_EXACT[text];
  if (text.startsWith("是，")) return "yes";
  if (text.startsWith("否，")) return "no";
  return null;
}
const symptomReminderZh = "請回想最近 3 個月內的身體狀況。出血、腫塊或其他警示狀況即使只發生一次也請勾選；一般不適則請勾選持續、反覆或明顯新發生的情況。若個別選項或追問題目標示『最近 6 個月』，請以該題標示的時間範圍作答。";
const symptomReminderEn = "Please think about your health during the past 3 months. Select bleeding, a lump, or another warning sign even if it occurred once. For common symptoms, select those that were persistent, recurrent, or clearly new. If an option or follow-up question specifies the past 6 months, answer using that stated timeframe.";

// Declared above the symptom groups on purpose, and it has to stay there.
// test-contract.js pins the frozen symptom vector by reading this file as
// text: it takes the span that begins at the groups and ends at the question
// list, and treats every three-string array inside it as a symptom column.
// This table has a three-string array in it, so inside that span it silently
// added symptom_nasal_mass to the vector.
//
// For the same reason this comment does not quote the two markers that test
// searches for -- quoting them here, above the real ones, made the span
// start in the wrong place and the extracted column list come out empty.
// Some rule parents are not a checkbox of their own: they are true when any
// of several checkboxes is. The follow-up questions hang off the parent, so
// this table is read twice -- once to decide whether to ask, and once to
// decide which picture the question borrows -- and one declaration is what
// stops those two answers from disagreeing.
const derivedSymptomParents = {
  symptom_mass: ["symptom_mass", "symptom_neck_lump", "symptom_head_neck_mass", "symptom_nasal_mass", "symptom_breast_lump", "symptom_testicular_lump"],
  symptom_abdominal_pain: ["symptom_persistent_abdominal_pain", "symptom_epigastric_pain", "symptom_upper_abdominal_discomfort", "symptom_right_upper_abdominal_discomfort"],
  symptom_back_pain: ["symptom_persistent_back_pain"],
  symptom_mouth_symptoms: ["symptom_oral_ulcer", "symptom_oral_white_red_patch"],
  symptom_hn_lump: ["symptom_neck_lump", "symptom_head_neck_mass", "symptom_nasal_mass"]
};

const symptomGroups = [
  {
    id: "symptoms_general",
    title: "全身性症狀",
    titleEn: "General Symptoms",
    field: "symptoms.general",
    options: [
      ["不明原因體重下降（過去 6 個月超過體重 5%）", "Unexplained weight loss of more than 5% in the past 6 months", "symptom_unexplained_weight_loss_6m"],
      ["經常疲倦或體力明顯下降（非因工作或睡眠不足）", "Frequent fatigue or a marked decline in energy not explained by work or lack of sleep", "symptom_fatigue"],
      ["食慾降低或食量明顯減少", "Reduced appetite or a noticeable decrease in food intake", "symptom_appetite_loss"],
      ["曾被診斷貧血，或近期抽血發現血色素偏低", "Diagnosed anemia or a recent blood test showing low hemoglobin", "symptom_anemia"],
      ["夜間盜汗（非因環境過熱或更年期）", "Night sweats not explained by a hot environment or menopause", "symptom_night_sweats"],
      ["不明原因發燒（體溫超過 38°C，持續超過 1 週）", "Unexplained fever above 38°C lasting more than 1 week", "symptom_unexplained_fever"],
      ["最近 6 個月內，身體任何部位新出現原因不明的腫塊（包含腋下、腹股溝、四肢或其他部位）", "A new unexplained lump anywhere on the body during the past 6 months, including the armpit, groin, limbs, or another area", "symptom_mass"]
    ]
  },
  {
    id: "symptoms_upper_digestive",
    title: "上消化道症狀",
    titleEn: "Upper Digestive Symptoms",
    field: "symptoms.upper_digestive",
    note: "吐血即使只發生一次也請勾選；其他不適請勾選持續、反覆或明顯新發生的情況。",
    noteEn: "Select vomiting blood even if it occurred once. For other symptoms, select those that were persistent, recurrent, or clearly new.",
    options: [
      ["容易過早飽足（吃少量就飽）", "Early satiety after eating only a small amount", "symptom_early_satiety"],
      ["上腹部悶脹或不適", "Upper abdominal pressure or discomfort", "symptom_upper_abdominal_discomfort"],
      ["上腹部疼痛", "Pain localized to the upper abdomen", "symptom_epigastric_pain"],
      ["消化不良（餐後脹、噯氣或胃部不舒服）", "Indigestion, such as post-meal fullness, belching, or stomach discomfort", "symptom_dyspepsia"],
      ["噁心感（非懷孕或暈車引起）", "Nausea not caused by pregnancy or motion sickness", "symptom_nausea"],
      ["胃酸逆流到喉嚨或口中", "Stomach acid coming back into the throat or mouth", "symptom_reflux"],
      ["胸口或上腹有灼熱感（火燒心）", "A burning sensation in the chest or upper abdomen (heartburn)", "symptom_heartburn"],
      ["吞嚥困難、吞嚥疼痛或食物卡住感", "Difficulty or pain when swallowing, or a feeling that food is stuck", "symptom_dysphagia"],
      ["吐血或嘔吐物呈咖啡渣樣", "Vomiting blood or coffee-ground-like material", "symptom_hematemesis"]
    ]
  },
  {
    id: "symptoms_bowel_abdominal",
    title: "腸道與下腹部症狀",
    titleEn: "Bowel and Lower Abdominal Symptoms",
    field: "symptoms.bowel_abdominal",
    note: "血便或黑便即使只發生一次也請勾選；其他不適請勾選持續、反覆或明顯新發生的情況。",
    noteEn: "Select bloody or black stools even if they occurred once. For other symptoms, select those that were persistent, recurrent, or clearly new.",
    extraOptions: [
      ["便秘（排便困難或排便次數減少）", "Constipation (difficulty passing stool or fewer bowel movements)"],
      ["經常腹瀉（稀便或水便，持續或反覆）", "Frequent diarrhea with loose or watery stools, persistent or recurrent"],
      ["排便次數明顯增加", "A clear increase in how often you have a bowel movement"],
      ["突然很想排便、難以忍住（排便急迫感）", "A sudden urgent need to have a bowel movement that is hard to hold"]
    ],
    options: [
      ["經常腹脹", "Frequent abdominal bloating", "symptom_bloating"],
      ["持續腹痛", "Persistent abdominal pain", "symptom_persistent_abdominal_pain"],
      ["排便習慣改變（腹瀉與便秘交替，或糞便持續變細）", "Change in bowel habits, alternating diarrhea and constipation, or persistently narrow stools", "symptom_bowel_habit_change"],
      ["血便（鮮紅色血液）", "Bright red blood in the stool", "symptom_hematochezia"],
      ["黑便（柏油狀、黑色糞便）", "Black, tarry stools", "symptom_melena"],
      ["頻繁想排便但感覺排不乾淨（裡急後重）", "Frequent urge to have a bowel movement with incomplete emptying", "symptom_tenesmus"],
      ["糞便潛血檢查曾發現異常", "Previous abnormal fecal occult blood test", "symptom_abnormal_fobt"]
    ]
  },
  {
    id: "symptoms_hepatobiliary",
    title: "肝膽胰症狀",
    titleEn: "Liver, Biliary, and Pancreatic Symptoms",
    field: "symptoms.hepatobiliary",
    // Oily stool (steatorrhoea, a sign of pancreatic exocrine insufficiency),
    // added 2026-11-16 to be recorded apart from pale stool. An extraOption,
    // not an option: ordinary options become symptom feature columns, which
    // are pinned by count in the Flow schema. This one reaches only
    // answer_code_rows and the research column fatty_stool in excel_row.
    extraOptions: [
      ["大便油油亮亮、浮在水面或不容易沖掉（油便）", "Oily or greasy stools that float or are hard to flush away"]
    ],
    options: [
      ["黃疸（皮膚或眼白變黃）", "Jaundice, with yellowing of the skin or whites of the eyes", "symptom_jaundice"],
      ["皮膚搔癢（非皮膚疾病引起）", "Itchy skin not explained by a skin condition", "symptom_pruritus"],
      ["尿液顏色明顯變深（如濃茶色）", "Noticeably dark urine, such as tea-colored urine", "symptom_dark_urine"],
      ["糞便顏色變淺或呈灰白色", "Pale or grayish stools", "symptom_pale_stool"],
      ["右上腹不適或悶痛", "Discomfort or dull pain in the right upper abdomen", "symptom_right_upper_abdominal_discomfort"],
      ["過去 2 年內才被診斷糖尿病", "Diabetes newly diagnosed within the past 2 years", "symptom_recent_diabetes_diagnosis"],
      ["已有糖尿病，但血糖控制突然變差", "Sudden worsening of blood glucose control in existing diabetes", "symptom_worsening_diabetes_control"]
    ]
  },
  {
    id: "symptoms_respiratory",
    title: "呼吸系統症狀",
    titleEn: "Respiratory Symptoms",
    field: "symptoms.respiratory",
    options: [
      ["持續咳嗽超過 3 週（非感冒引起）", "Cough lasting more than 3 weeks and not caused by a cold", "symptom_persistent_cough"],
      ["咳血或痰中帶血", "Coughing up blood or blood-streaked sputum", "symptom_hemoptysis"],
      ["一年內反覆發生肺炎 2 次以上", "Pneumonia occurring 2 or more times within 1 year", "symptom_recurrent_pneumonia"],
      ["持續胸痛或胸悶", "Persistent chest pain or tightness", "symptom_chest_pain"],
      ["最近 6 個月內曾出現呼吸喘、呼吸急促或比平常更容易喘", "Shortness of breath, rapid breathing, or becoming breathless more easily than usual during the past 6 months", "symptom_shortness_of_breath"]
    ]
  },
  {
    id: "symptoms_breast",
    title: "乳房症狀",
    titleEn: "Breast Symptoms",
    field: "symptoms.breast",
    femaleOnly: true,
    // Shown as a checkbox in this group but kept as its own question, the
    // same arrangement constipation has in the bowel group. extraOptions do
    // not enter symptomDefinitions, so this stays out of the 84 symptom
    // feature columns and symptom_mastalgia remains one of the 30 rule input
    // columns the rule engine reads -- turning it into an ordinary group
    // option would have moved it between those two vectors.
    extraOptions: [
      ["乳房疼痛或脹痛", "Breast pain or tenderness"]
    ],
    options: [
      ["乳房腫塊或局部硬塊", "A breast lump or localized hard area", "symptom_breast_lump"],
      ["新發生的乳頭凹陷（非天生）", "New nipple retraction that was not present from birth", "symptom_nipple_retraction"],
      ["乳頭異常分泌物（尤其是血性分泌物）", "Abnormal nipple discharge, especially bloody discharge", "symptom_nipple_discharge"],
      ["乳房皮膚橘皮樣變化或局部凹陷", "Orange-peel-like breast skin changes or localized dimpling", "symptom_breast_skin_change"]
    ]
  },
  {
    id: "symptoms_urinary",
    title: "泌尿系統症狀",
    titleEn: "Urinary Symptoms",
    field: "symptoms.urinary",
    note: "肉眼看到血尿或發生尿滯留，即使只發生一次也請勾選；其他症狀請勾選持續、反覆或明顯新發生的情況。",
    noteEn: "Select visible blood in urine or urinary retention even if it occurred once. For other symptoms, select those that were persistent, recurrent, or clearly new.",
    options: [
      ["頻尿（白天排尿超過 8 次）", "Frequent urination, more than 8 times during the day", "symptom_urinary_frequency"],
      ["夜尿增加（晚上起床排尿超過 2 次）", "Increased nighttime urination, more than 2 times per night", "symptom_nocturia"],
      ["尿流變細或排尿無力", "Weak or narrowed urine stream", "symptom_weak_urine_stream"],
      ["排尿困難（需用力才能排出）", "Difficulty urinating or needing to strain", "symptom_urinary_hesitancy"],
      ["排尿中斷（排尿時尿流突然停止）", "Interrupted urine flow", "symptom_interrupted_urine_flow"],
      ["肉眼可見尿液呈紅色、粉紅色或帶血", "Visible red, pink, or blood-stained urine", "symptom_hematuria_visible"],
      ["尿液外觀看不出血，但尿液檢查曾發現潛血", "Blood found on a urine test without visible blood", "symptom_hematuria"],
      ["排尿疼痛或有灼熱感", "Pain or burning when urinating", "symptom_dysuria"]
    ]
  },
  {
    id: "symptoms_male_reproductive",
    title: "男性生殖系統症狀",
    titleEn: "Male Reproductive Symptoms",
    field: "symptoms.male_reproductive",
    maleOnly: true,
    note: "睪丸或陰囊腫塊、腫大及尿滯留，即使只發生一次也請勾選；疼痛或性功能改變請勾選持續、反覆或明顯新發生的情況。",
    noteEn: "Select a testicular or scrotal lump, swelling, or urinary retention even if it occurred once. For pain or sexual-function changes, select persistent, recurrent, or clearly new symptoms.",
    options: [
      ["睪丸摸到腫塊或硬塊", "A lump or hard area felt in a testicle", "symptom_testicular_lump"],
      ["單側或雙側睪丸明顯腫大", "Noticeable swelling of one or both testicles", "symptom_testicular_swelling"],
      ["陰囊明顯腫大", "Noticeable swelling of the scrotum", "symptom_scrotal_swelling"],
      ["睪丸疼痛或沉重感", "Testicular pain or a feeling of heaviness", "symptom_testicular_pain"],
      ["腹股溝持續或反覆疼痛", "Persistent or recurrent groin pain", "symptom_groin_pain"],
      ["曾突然完全無法排尿，需要就醫處理", "A sudden complete inability to urinate that required medical care", "symptom_urinary_retention"],
      ["新發生或明顯惡化的勃起功能障礙", "New or clearly worsened erectile dysfunction", "symptom_impotence"]
    ]
  },
  {
    id: "symptoms_gynecological",
    title: "婦科相關症狀",
    titleEn: "Gynecological Symptoms",
    field: "symptoms.gynecological",
    femaleOnly: true,
    note: "性交後、兩次月經之間或停經後出血，即使只發生一次也請勾選；其他不適請勾選持續、反覆或明顯新發生的情況。",
    noteEn: "Select bleeding after sex, between periods, or after menopause even if it occurred once. For other symptoms, select those that were persistent, recurrent, or clearly new.",
    options: [
      ["性交後出血", "Bleeding after sexual intercourse", "symptom_postcoital_bleeding"],
      ["兩次月經之間出血", "Bleeding between menstrual periods", "symptom_intermenstrual_bleeding"],
      ["其他月經以外的異常陰道出血", "Other abnormal vaginal bleeding outside menstruation", "symptom_abnormal_vaginal_bleeding"],
      ["停經後陰道出血", "Vaginal bleeding after menopause", "symptom_postmenopausal_bleeding"],
      ["月經異常增多或不規則出血", "Unusually heavy menstruation or irregular bleeding", "symptom_heavy_irregular_menstruation"],
      ["持續或反覆的異常陰道分泌物", "Persistent or recurrent abnormal vaginal discharge", "symptom_abnormal_vaginal_discharge"],
      ["持續或反覆的骨盆腔疼痛", "Persistent or recurrent pelvic pain", "symptom_pelvic_pain"],
      ["骨盆腔不適或腹圍明顯增加", "Pelvic discomfort or a noticeable increase in abdominal girth", "symptom_pelvic_discomfort_or_increased_girth"]
    ]
  },
  {
    id: "symptoms_oral_throat",
    title: "口腔與喉嚨症狀",
    titleEn: "Oral and Throat Symptoms",
    field: "symptoms.oral_throat",
    options: [
      ["口腔潰瘍超過 2 週未癒合", "An oral ulcer that has not healed after more than 2 weeks", "symptom_oral_ulcer"],
      ["持續聲音沙啞超過 3 週（非感冒引起）", "Hoarseness lasting more than 3 weeks and not caused by a cold", "symptom_hoarseness"],
      ["口腔白斑或紅斑", "A white or red patch in the mouth", "symptom_oral_white_red_patch"],
      ["持續或反覆喉嚨痛（非一般感冒）", "Persistent or recurrent sore throat not explained by a common cold", "symptom_sore_throat"],
      ["持續或反覆耳痛，且耳部檢查沒有明確原因", "Persistent or recurrent ear pain without a clear ear-related cause", "symptom_otalgia"],
      ["喝水或喝湯時容易嗆到", "Choking or coughing when drinking water or soup", "symptom_aspiration_on_liquids"]
    ]
  },
  {
    id: "symptoms_head_neck_nasal",
    title: "頭頸與鼻部症狀",
    titleEn: "Head, Neck, and Nasal Symptoms",
    field: "symptoms.head_neck_nasal",
    note: "新出現的腫塊或流鼻血，即使只發生一次也請勾選；鼻塞、鼻漏、耳朵與臉部的症狀，請特別留意是不是只發生在單側。",
    noteEn: "Select a newly found mass or a nosebleed even if it happened once. For nasal, ear, and facial symptoms, note whether they occur on one side only.",
    options: [
      ["頸部摸得到腫塊或硬塊", "A palpable lump or hard mass in the neck", "symptom_neck_lump"],
      ["頭部、臉部或頸部出現新的腫塊", "A new mass in the head, face, or neck", "symptom_head_neck_mass"],
      ["鼻腔內或鼻部出現腫塊", "A mass in or around the nose", "symptom_nasal_mass"],
      ["持續、反覆或單側鼻塞／鼻漏", "Persistent, recurrent, or one-sided nasal blockage or discharge", "symptom_nasal_discharge"],
      ["不明原因流鼻血", "Unexplained nosebleeds", "symptom_epistaxis"],
      ["鼻涕或痰中帶血絲", "Blood-streaked nasal discharge or phlegm", "symptom_blood_streaked_nasal_discharge"],
      ["單側耳朵悶塞感或聽力變差", "A blocked feeling or reduced hearing in one ear", "symptom_unilateral_aural_fullness_or_hearing_loss"],
      ["耳鳴", "Ringing in the ears", "symptom_tinnitus"],
      ["看東西出現雙影（複視）", "Double vision", "symptom_diplopia"],
      ["單側臉部麻木", "Numbness on one side of the face", "symptom_unilateral_facial_numbness"]
    ]
  },
  {
    id: "symptoms_neurological",
    title: "神經系統症狀",
    titleEn: "Neurological Symptoms",
    field: "symptoms.neurological",
    options: [
      ["新發生的持續頭痛（非過去的偏頭痛模式）", "A new persistent headache that differs from a previous migraine pattern", "symptom_new_headache"],
      ["新發生的癲癇或抽搐", "A new seizure or convulsion", "symptom_seizure"],
      ["視力模糊或視野缺損（非近視或老花）", "Blurred vision or visual field loss not explained by myopia or presbyopia", "symptom_visual_change"],
      ["肢體無力或麻木", "Weakness or numbness in an arm or leg", "symptom_limb_weakness_numbness"],
      ["人格改變或記憶力明顯衰退", "Personality change or a marked decline in memory", "symptom_personality_memory_change"]
    ]
  },
  {
    id: "symptoms_bone_hematologic",
    title: "骨骼、血液與淋巴症狀",
    titleEn: "Bone, Blood, and Lymphatic Symptoms",
    field: "symptoms.bone_hematologic",
    options: [
      ["持續背痛（非外傷或肌肉引起）", "Persistent back pain not explained by injury or muscle strain", "symptom_persistent_back_pain"],
      ["持續或反覆的肋骨疼痛", "Persistent or recurrent rib pain", "symptom_rib_pain"],
      ["其他部位持續或反覆的骨骼疼痛", "Persistent or recurrent bone pain elsewhere", "symptom_bone_pain_other"],
      ["持續或反覆的關節疼痛，且原因不明", "Persistent or recurrent unexplained joint pain", "symptom_joint_pain"],
      ["反覆或原因不明的鼻出血", "Recurrent or unexplained nosebleeds", "symptom_nosebleeds"],
      ["一年內反覆感染 3 次以上，或感染久久不癒", "Repeated infections 3 or more times within 1 year, or an infection that does not resolve", "symptom_recurrent_infection"],
      ["容易瘀青或異常出血（小傷口出血久不止）", "Easy bruising or unusual bleeding, including prolonged bleeding from a small wound", "symptom_easy_bruising_bleeding"],
      ["淋巴結腫大（頸部、腋下或鼠蹊部腫塊）", "Enlarged lymph nodes or lumps in the neck, armpit, or groin", "symptom_lymphadenopathy"]
    ]
  }
];

// Pictures on options (2026-11-16/17): the delivered illustration sets -- the
// fifteen diet items and every symptom group (upper digestive,
// liver/biliary/pancreatic with oily stool, respiratory, bowel, urinary,
// general, head/neck/nasal, oral/throat, neurological, bone/blood/lymph,
// breast, gynecological). Breast uses the anatomy cross-section set, chosen over the
// clothed-figure set. Some sets are 4:3, some square. Keyed by the option
// string itself, so a picture can only sit on the option it was drawn for;
// test-questionnaire-ui.js checks every key is a live option and every file
// exists. Converted from the delivered 512px PNGs to JPEG (about 30 KB each,
// a tenth of the PNG size), since nine share one page on a phone. alt="":
// the option's own label already says what the picture shows.
// (The earlier hand-drawn SVG trial was withdrawn; it is in 3a78c28/b6b5b4b.)
const optionIllustrations = Object.freeze({
  "經常腹瀉（稀便或水便，持續或反覆）": "assets/illustrations/bowel-frequent-diarrhea.jpg",
  "排便次數明顯增加": "assets/illustrations/bowel-increased-frequency.jpg",
  "突然很想排便、難以忍住（排便急迫感）": "assets/illustrations/bowel-urgency.jpg",
  "喝水或喝湯時容易嗆到": "assets/illustrations/oral-choking-on-liquids.jpg",
  "不明原因流鼻血": "assets/illustrations/hn-unexplained-nosebleed.jpg",
  "鼻涕或痰中帶血絲": "assets/illustrations/hn-blood-streaked-mucus.jpg",
  "單側耳朵悶塞感或聽力變差": "assets/illustrations/hn-unilateral-ear-fullness.jpg",
  "耳鳴": "assets/illustrations/hn-tinnitus.jpg",
  "看東西出現雙影（複視）": "assets/illustrations/hn-double-vision.jpg",
  "單側臉部麻木": "assets/illustrations/hn-unilateral-facial-numbness.jpg",
  "容易過早飽足（吃少量就飽）": "assets/illustrations/gi-early-satiety-color-v2.jpg",
  "上腹部悶脹或不適": "assets/illustrations/gi-upper-abdominal-discomfort-color-v2.jpg",
  "上腹部疼痛": "assets/illustrations/gi-epigastric-pain-color-v2.jpg",
  "消化不良（餐後脹、噯氣或胃部不舒服）": "assets/illustrations/gi-dyspepsia-color-v2.jpg",
  "噁心感（非懷孕或暈車引起）": "assets/illustrations/gi-nausea-color-v2.jpg",
  "胃酸逆流到喉嚨或口中": "assets/illustrations/gi-reflux-color-v2.jpg",
  "胸口或上腹有灼熱感（火燒心）": "assets/illustrations/gi-heartburn-color-v2.jpg",
  "吞嚥困難、吞嚥疼痛或食物卡住感": "assets/illustrations/gi-dysphagia-color-v2.jpg",
  "吐血或嘔吐物呈咖啡渣樣": "assets/illustrations/gi-hematemesis-color-v2.jpg",
  "紅肉（牛、羊、豬等；平均每週至少 3 次）": "assets/illustrations/diet-red-meat.jpg",
  "燒烤或油炸食品（平均每週至少 3 次）": "assets/illustrations/diet-grilled-fried.jpg",
  "醃漬或鹽漬食品（例如泡菜、鹹魚；平均每週至少 3 次）": "assets/illustrations/diet-pickled-salted.jpg",
  "加工肉品（例如香腸、火腿、培根；平均每週至少 3 次）": "assets/illustrations/diet-processed-meat.jpg",
  "甜食或高糖零食（平均每週至少 3 次）": "assets/illustrations/diet-sweets.jpg",
  "含糖飲料（平均每週至少 3 次）": "assets/illustrations/diet-sugary-drinks.jpg",
  "高脂肪食物（例如速食、肥肉；平均每週至少 3 次）": "assets/illustrations/diet-high-fat.jpg",
  "每天攝取蔬菜或水果": "assets/illustrations/diet-vegetables-fruit.jpg",
  "豆類或豆製品每週至少 3 次": "assets/illustrations/diet-soy.jpg",
  "每天飲用至少一杯 240 ml 牛奶": "assets/illustrations/diet-milk.jpg",
  "其他乳製品每週至少 3 次（例如優格、起司）": "assets/illustrations/diet-other-dairy.jpg",
  "益生菌食品或補充品每週至少 3 次（例如標示含活菌的優格、發酵乳或乳酸菌飲品，以及益生菌粉包、膠囊）": "assets/illustrations/diet-probiotics.jpg",
  "飲酒（每週至少一次）": "assets/illustrations/diet-alcohol.jpg",
  "咖啡（每週至少 3 次）": "assets/illustrations/diet-coffee.jpg",
  "茶（每週至少 3 次）": "assets/illustrations/diet-tea.jpg",
  "黃疸（皮膚或眼白變黃）": "assets/illustrations/hb-jaundice-color-v2.jpg",
  "皮膚搔癢（非皮膚疾病引起）": "assets/illustrations/hb-pruritus-color-v2.jpg",
  "尿液顏色明顯變深（如濃茶色）": "assets/illustrations/hb-dark-urine.jpg",
  "糞便顏色變淺或呈灰白色": "assets/illustrations/hb-pale-stool.jpg",
  "右上腹不適或悶痛": "assets/illustrations/hb-right-upper-abdomen-color-v2.jpg",
  "過去 2 年內才被診斷糖尿病": "assets/illustrations/hb-new-diabetes-color-v2.jpg",
  "已有糖尿病，但血糖控制突然變差": "assets/illustrations/hb-worsening-diabetes-color-v2.jpg",
  "大便油油亮亮、浮在水面或不容易沖掉（油便）": "assets/illustrations/hb-oily-stool.jpg",
  "持續咳嗽超過 3 週（非感冒引起）": "assets/illustrations/resp-persistent-cough-color-v2.jpg",
  "咳血或痰中帶血": "assets/illustrations/resp-hemoptysis-color-v2.jpg",
  "一年內反覆發生肺炎 2 次以上": "assets/illustrations/resp-recurrent-pneumonia-color-v2.jpg",
  "持續胸痛或胸悶": "assets/illustrations/resp-chest-pain-color-v2.jpg",
  "最近 6 個月內曾出現呼吸喘、呼吸急促或比平常更容易喘": "assets/illustrations/resp-shortness-of-breath-color-v2.jpg",
  "經常腹脹": "assets/illustrations/bowel-bloating-color-v2.jpg",
  "持續腹痛": "assets/illustrations/bowel-abdominal-pain-color-v2.jpg",
  "排便習慣改變（腹瀉與便秘交替，或糞便持續變細）": "assets/illustrations/bowel-habit-change.jpg",
  "血便（鮮紅色血液）": "assets/illustrations/bowel-hematochezia.jpg",
  "黑便（柏油狀、黑色糞便）": "assets/illustrations/bowel-melena.jpg",
  "頻繁想排便但感覺排不乾淨（裡急後重）": "assets/illustrations/bowel-tenesmus-color-v2.jpg",
  "糞便潛血檢查曾發現異常": "assets/illustrations/bowel-abnormal-fobt-color-v2.jpg",
  "便秘（排便困難或排便次數減少）": "assets/illustrations/bowel-constipation-color-v2.jpg",
  "頻尿（白天排尿超過 8 次）": "assets/illustrations/uro-frequency.jpg",
  "夜尿增加（晚上起床排尿超過 2 次）": "assets/illustrations/uro-nocturia.jpg",
  "尿流變細或排尿無力": "assets/illustrations/uro-weak-stream.jpg",
  "排尿困難（需用力才能排出）": "assets/illustrations/uro-hesitancy.jpg",
  "排尿中斷（排尿時尿流突然停止）": "assets/illustrations/uro-interrupted-flow.jpg",
  "肉眼可見尿液呈紅色、粉紅色或帶血": "assets/illustrations/uro-visible-hematuria.jpg",
  "尿液外觀看不出血，但尿液檢查曾發現潛血": "assets/illustrations/uro-occult-hematuria.jpg",
  "排尿疼痛或有灼熱感": "assets/illustrations/uro-dysuria.jpg",
  "不明原因體重下降（過去 6 個月超過體重 5%）": "assets/illustrations/gen-weight-loss-color-v2.jpg",
  "經常疲倦或體力明顯下降（非因工作或睡眠不足）": "assets/illustrations/gen-fatigue-color-v2.jpg",
  "食慾降低或食量明顯減少": "assets/illustrations/gen-appetite-loss-color-v2.jpg",
  "曾被診斷貧血，或近期抽血發現血色素偏低": "assets/illustrations/gen-anemia-color-v2.jpg",
  "夜間盜汗（非因環境過熱或更年期）": "assets/illustrations/gen-night-sweats-color-v2.jpg",
  "不明原因發燒（體溫超過 38°C，持續超過 1 週）": "assets/illustrations/gen-fever-color-v2.jpg",
  "最近 6 個月內，身體任何部位新出現原因不明的腫塊（包含腋下、腹股溝、四肢或其他部位）": "assets/illustrations/gen-mass-color-v2.jpg",
  "頸部摸得到腫塊或硬塊": "assets/illustrations/hn-neck-lump-color-v2.jpg",
  "頭部、臉部或頸部出現新的腫塊": "assets/illustrations/hn-head-neck-mass-color-v2.jpg",
  "鼻腔內或鼻部出現腫塊": "assets/illustrations/hn-nasal-mass-color-v2.jpg",
  "持續、反覆或單側鼻塞／鼻漏": "assets/illustrations/hn-nasal-discharge-color-v2.jpg",
  "口腔潰瘍超過 2 週未癒合": "assets/illustrations/oral-ulcer-color-v2.jpg",
  "持續聲音沙啞超過 3 週（非感冒引起）": "assets/illustrations/oral-hoarseness-color-v2.jpg",
  "口腔白斑或紅斑": "assets/illustrations/oral-patch-color-v2.jpg",
  "持續或反覆喉嚨痛（非一般感冒）": "assets/illustrations/oral-sore-throat-color-v2.jpg",
  "持續或反覆耳痛，且耳部檢查沒有明確原因": "assets/illustrations/oral-otalgia-color-v2.jpg",
  "新發生的持續頭痛（非過去的偏頭痛模式）": "assets/illustrations/neuro-headache-color-v2.jpg",
  "新發生的癲癇或抽搐": "assets/illustrations/neuro-seizure-color-v2.jpg",
  "視力模糊或視野缺損（非近視或老花）": "assets/illustrations/neuro-visual-change-color-v2.jpg",
  "肢體無力或麻木": "assets/illustrations/neuro-limb-weakness-color-v2.jpg",
  "人格改變或記憶力明顯衰退": "assets/illustrations/neuro-personality-memory-color-v2.jpg",
  "持續背痛（非外傷或肌肉引起）": "assets/illustrations/bone-back-pain-color-v2.jpg",
  "持續或反覆的肋骨疼痛": "assets/illustrations/bone-rib-pain-color-v2.jpg",
  "其他部位持續或反覆的骨骼疼痛": "assets/illustrations/bone-pain-other-color-v2.jpg",
  "持續或反覆的關節疼痛，且原因不明": "assets/illustrations/bone-joint-pain-color-v2.jpg",
  "反覆或原因不明的鼻出血": "assets/illustrations/blood-nosebleeds-color-v2.jpg",
  "一年內反覆感染 3 次以上，或感染久久不癒": "assets/illustrations/blood-recurrent-infection-color-v2.jpg",
  "容易瘀青或異常出血（小傷口出血久不止）": "assets/illustrations/blood-easy-bruising-color-v2.jpg",
  "淋巴結腫大（頸部、腋下或鼠蹊部腫塊）": "assets/illustrations/lymph-enlarged-nodes-color-v2.jpg",
  "乳房腫塊或局部硬塊": "assets/illustrations/breast-lump.jpg",
  "新發生的乳頭凹陷（非天生）": "assets/illustrations/breast-nipple-retraction.jpg",
  "乳頭異常分泌物（尤其是血性分泌物）": "assets/illustrations/breast-nipple-discharge.jpg",
  "乳房皮膚橘皮樣變化或局部凹陷": "assets/illustrations/breast-skin-change.jpg",
  "乳房疼痛或脹痛": "assets/illustrations/breast-pain.jpg",
  "性交後出血": "assets/illustrations/gyn-postcoital-bleeding.jpg",
  "兩次月經之間出血": "assets/illustrations/gyn-intermenstrual-bleeding.jpg",
  "其他月經以外的異常陰道出血": "assets/illustrations/gyn-abnormal-bleeding.jpg",
  "停經後陰道出血": "assets/illustrations/gyn-postmenopausal-bleeding-color-v2.jpg",
  "月經異常增多或不規則出血": "assets/illustrations/gyn-heavy-irregular.jpg",
  "持續或反覆的異常陰道分泌物": "assets/illustrations/gyn-discharge.jpg",
  "持續或反覆的骨盆腔疼痛": "assets/illustrations/gyn-pelvic-pain-color-v2.jpg",
  "骨盆腔不適或腹圍明顯增加": "assets/illustrations/gyn-pelvic-girth-color-v2.jpg",
  "睪丸摸到腫塊或硬塊": "assets/illustrations/male-testicular-lump.jpg",
  "單側或雙側睪丸明顯腫大": "assets/illustrations/male-testicular-swelling.jpg",
  "陰囊明顯腫大": "assets/illustrations/male-scrotal-swelling.jpg",
  "睪丸疼痛或沉重感": "assets/illustrations/male-testicular-pain.jpg",
  "腹股溝持續或反覆疼痛": "assets/illustrations/male-groin-pain.jpg",
  "曾突然完全無法排尿，需要就醫處理": "assets/illustrations/male-urinary-retention.jpg",
  "新發生或明顯惡化的勃起功能障礙": "assets/illustrations/male-erectile-dysfunction.jpg"
});
// Pictures that belong to one question only (2026-11-17), looked up by
// question id first. Short options such as "不記得" recur across questions,
// so a set keyed here never leaks into another question.
const questionOptionIllustrations = Object.freeze({
  personal_cancer_types: Object.freeze({
  "乳癌": "assets/illustrations/remaining-cancer-01.jpg",
  "攝護腺癌": "assets/illustrations/remaining-cancer-02.jpg",
  "肺癌": "assets/illustrations/remaining-cancer-03.jpg",
  "頭頸癌": "assets/illustrations/remaining-cancer-04.jpg",
  "胰臟癌": "assets/illustrations/remaining-cancer-05.jpg",
  "肝癌": "assets/illustrations/remaining-cancer-06.jpg",
  "大腸直腸癌": "assets/illustrations/remaining-cancer-07.jpg",
  "胃癌": "assets/illustrations/remaining-cancer-08.jpg",
  "子宮內膜癌": "assets/illustrations/remaining-cancer-09.jpg",
  "膀胱癌": "assets/illustrations/remaining-cancer-10.jpg",
  "腎癌": "assets/illustrations/remaining-cancer-11.jpg",
  "其他癌種": "assets/illustrations/remaining-cancer-12.jpg",
  "鼻咽癌": "assets/illustrations/cancer-nasopharyngeal.jpg",
  "卵巢癌": "assets/illustrations/cancer-ovarian.jpg",
  "食道癌": "assets/illustrations/cancer-esophageal.jpg"
}),
  family_self_types: Object.freeze({
  "乳癌": "assets/illustrations/remaining-cancer-01.jpg",
  "攝護腺癌": "assets/illustrations/remaining-cancer-02.jpg",
  "肺癌": "assets/illustrations/remaining-cancer-03.jpg",
  "頭頸癌": "assets/illustrations/remaining-cancer-04.jpg",
  "胰臟癌": "assets/illustrations/remaining-cancer-05.jpg",
  "肝癌": "assets/illustrations/remaining-cancer-06.jpg",
  "大腸直腸癌": "assets/illustrations/remaining-cancer-07.jpg",
  "胃癌": "assets/illustrations/remaining-cancer-08.jpg",
  "子宮內膜癌": "assets/illustrations/remaining-cancer-09.jpg",
  "膀胱癌": "assets/illustrations/remaining-cancer-10.jpg",
  "腎癌": "assets/illustrations/remaining-cancer-11.jpg",
  "其他癌種": "assets/illustrations/remaining-cancer-12.jpg",
  "鼻咽癌": "assets/illustrations/cancer-nasopharyngeal.jpg",
  "卵巢癌": "assets/illustrations/cancer-ovarian.jpg",
  "食道癌": "assets/illustrations/cancer-esophageal.jpg"
}),
  chronic_conditions: Object.freeze({
  "高血壓": "assets/illustrations/remaining-chronic-a-01.jpg",
  "糖尿病／高血糖": "assets/illustrations/remaining-chronic-a-02.jpg",
  "高血脂／高膽固醇": "assets/illustrations/remaining-chronic-a-03.jpg",
  "肝病（B 型肝炎／C 型肝炎／肝硬化）": "assets/illustrations/remaining-chronic-a-04.jpg",
  "胃食道逆流": "assets/illustrations/remaining-chronic-a-05.jpg",
  "心臟病／心律不整": "assets/illustrations/remaining-chronic-a-06.jpg",
  "甲狀腺疾病": "assets/illustrations/remaining-chronic-a-07.jpg",
  "氣喘／慢性肺阻塞（COPD）": "assets/illustrations/remaining-chronic-a-08.jpg",
  "痛風／高尿酸": "assets/illustrations/remaining-chronic-a-09.jpg",
  "關節炎（含類風濕性）": "assets/illustrations/remaining-chronic-b-01.jpg",
  "憂鬱症／焦慮症": "assets/illustrations/remaining-chronic-b-02.jpg",
  "中風病史": "assets/illustrations/remaining-chronic-b-03.jpg",
  "腎臟病／洗腎": "assets/illustrations/remaining-chronic-b-04.jpg",
  "自體免疫疾病（乾燥症、紅斑性狼瘡等）": "assets/illustrations/remaining-chronic-b-05.jpg",
  "其他慢性疾病": "assets/illustrations/remaining-chronic-b-06.jpg"
}),
  liver_disease_etiology: Object.freeze({
  "B 型肝炎": "assets/illustrations/remaining-liver-events-01.jpg",
  "C 型肝炎": "assets/illustrations/remaining-liver-events-02.jpg",
  "肝硬化": "assets/illustrations/remaining-liver-events-03.jpg",
  "代謝功能障礙相關脂肪性肝病（MASLD）": "assets/illustrations/remaining-liver-events-04.jpg",
  "酒精性肝病": "assets/illustrations/remaining-liver-events-05.jpg",
  "其他肝病": "assets/illustrations/remaining-liver-events-06.jpg"
}),
  vnext_diagnosed_conditions: Object.freeze({
  "過去 12 個月內曾發生骨折": "assets/illustrations/remaining-liver-events-07.jpg",
  "曾由醫師診斷深層靜脈栓塞或肺栓塞（DVT／PE）": "assets/illustrations/remaining-liver-events-08.jpg",
  "曾由牙醫或醫師診斷口腔黏膜下纖維化": "assets/illustrations/remaining-liver-events-09.jpg",
  "曾由醫師診斷慢性胰臟炎": "assets/illustrations/remaining-liver-events-10.jpg",
  "曾由醫師診斷膽結石或膽道結石": "assets/illustrations/remaining-liver-events-11.jpg"
}),
  acute_pancreatitis_cause: Object.freeze({
  "膽結石或膽道結石": "assets/illustrations/remaining-acute-causes-01.jpg",
  "喝酒": "assets/illustrations/remaining-acute-causes-02.jpg",
  "血中三酸甘油酯很高": "assets/illustrations/remaining-acute-causes-03.jpg",
  "藥物引起": "assets/illustrations/remaining-acute-causes-04.jpg",
  "其他原因": "assets/illustrations/remaining-acute-causes-05.jpg",
  "醫師沒有說明，或找不到原因": "assets/illustrations/remaining-acute-causes-06.jpg"
}),
  psa_history: Object.freeze({
    "做過且曾被告知偏高": "assets/illustrations/psa-option-elevated.jpg",
    "做過且結果正常": "assets/illustrations/psa-option-normal.jpg",
    "沒做過": "assets/illustrations/psa-option-never-tested.jpg",
    "不記得": "assets/illustrations/psa-option-do-not-remember.jpg"
  }),
  diet_type: Object.freeze({
    "一般飲食（平常會吃肉類或海鮮）": "assets/illustrations/diettype-omnivore.jpg",
    "蔬食為主（主要吃植物性食物，但仍會吃肉類或海鮮）": "assets/illustrations/diettype-mostly-plant.jpg",
    "魚素（不吃肉類，但會吃魚類或海鮮）": "assets/illustrations/diettype-pescatarian.jpg",
    "蛋奶素（不吃肉類及海鮮，但會吃蛋或乳製品）": "assets/illustrations/diettype-lacto-ovo.jpg",
    "全素（不吃肉類、海鮮、蛋及乳製品）": "assets/illustrations/diettype-vegan.jpg"
  })
});
function illustrationFor(option, question) {
  const id = typeof question === "string" ? question : question && question.id;
  const scoped = id && Object.prototype.hasOwnProperty.call(questionOptionIllustrations, id) ? questionOptionIllustrations[id] : null;
  if (scoped && Object.prototype.hasOwnProperty.call(scoped, option)) return scoped[option];
  return Object.prototype.hasOwnProperty.call(optionIllustrations, option) ? optionIllustrations[option] : null;
}

// The male reproductive pictures (2026-11-17) are adapted from Servier Medical
// Art under CC BY 4.0, which requires this credit wherever they are shown --
// so the form and the chat print it under any group that shows one of them.
const servierIllustrations = new Set([
  "assets/illustrations/male-testicular-lump.jpg",
  "assets/illustrations/male-testicular-swelling.jpg",
  "assets/illustrations/male-scrotal-swelling.jpg",
  "assets/illustrations/male-testicular-pain.jpg",
  "assets/illustrations/male-groin-pain.jpg",
  "assets/illustrations/male-urinary-retention.jpg",
  "assets/illustrations/male-erectile-dysfunction.jpg"
]);
const servierCredit = {
  zh: "圖片改作自 Servier Medical Art（smart.servier.com），依 CC BY 4.0 授權使用；修改包含裁切、縮放與症狀標示，Servier 未為本改作背書。",
  en: "Images adapted from Servier Medical Art (smart.servier.com), licensed under CC BY 4.0. Changes: cropping, resizing and symptom markers. No endorsement by Servier is implied."
};
function illustrationCreditFor(options) {
  return (options || []).some((option) => servierIllustrations.has(illustrationFor(option)))
    ? (typeof currentLang !== "undefined" && currentLang === "en" ? servierCredit.en : servierCredit.zh)
    : null;
}
function illustrationCreditHtml(options) {
  const text = illustrationCreditFor(options);
  return text
    ? `<p class="illustration-credit">${text.replace("CC BY 4.0", '<a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noopener">CC BY 4.0</a>')}</p>`
    : "";
}

// Pictures under a question's own title (2026-11-17): the basic-information
// questions, secondhand smoke, first-degree family (who counts as one), and
// (2026-11-18) quit-smoking status, betel nut, cooking fumes, air pollution,
// radiation, hormone medication, social support, stress / sleep / low mood,
// the Pap smear (anatomy and sampling brush only, no person), and first
// pregnancy, breastfeeding, menarche and menopause (topic pictures; they
// encode no age or length).
// They introduce the question without encoding an answer.
const questionIllustrations = Object.freeze({
  pap_smear: "assets/illustrations/pap-smear-history-anatomy.jpg",
  benign_gynae_disease: "assets/illustrations/remaining-topics-01.jpg",
  personal_cancer: "assets/illustrations/remaining-topics-02.jpg",
  psych_rumination: "assets/illustrations/remaining-topics-03.jpg",
  psych_neuroticism_informant: "assets/illustrations/remaining-topics-04.jpg",
  smoking_ever: "assets/illustrations/remaining-topics-05.jpg",
  cooking_frequency: "assets/illustrations/remaining-topics-06.jpg",
  consent_acknowledgement: "assets/illustrations/remaining-topics-07.jpg",
  email: "assets/illustrations/remaining-topics-08.jpg",
  acute_pancreatitis: "assets/illustrations/remaining-liver-events-12.jpg",
  orchitis_epididymitis: "assets/illustrations/remaining-followup-01.jpg",
  stool_loose_or_frequent: "assets/illustrations/remaining-followup-02.jpg",
  appetite_loss_intake_effect: "assets/illustrations/remaining-followup-03.jpg",
  early_satiety_intake_effect: "assets/illustrations/remaining-followup-03.jpg",
  symptom_hn_lump_site: "assets/illustrations/remaining-followup-04.jpg",
  menarche_age: "assets/illustrations/menarche-history.jpg",
  menopause_status: "assets/illustrations/menopause-status.jpg",
  breastfeeding: "assets/illustrations/breastfeeding-history.jpg",
  first_pregnancy_age: "assets/illustrations/first-pregnancy-history.jpg",
  // PSA: one topic picture (2026-11-18, redesigned) in place of the earlier
  // per-answer set; it shows the blood test and the prostate, not a result.
  psa_history: "assets/illustrations/psa-history-redesigned.jpg",
  pap_smear_timing: "assets/illustrations/pap-smear-history-anatomy.jpg",
  hormone_medication: "assets/illustrations/hormone-medication-history.jpg",
  // The three rows of the mood-and-sleep table carry theirs beside the row
  // label in the form, and under the title when the chat asks them one by one.
  stress: "assets/illustrations/mental-stress.jpg",
  sleep_problem: "assets/illustrations/mental-sleep-problem.jpg",
  low_mood: "assets/illustrations/mental-low-mood.jpg",
  psych_social_support: "assets/illustrations/social-support.jpg",
  radiation: "assets/illustrations/radiation-exposure.jpg",
  air_pollution: "assets/illustrations/air-pollution-exposure.jpg",
  cooking_fume: "assets/illustrations/cooking-fume-exposure.jpg",
  betel_nut: "assets/illustrations/betel-nut-habit.jpg",
  smoking_quit: "assets/illustrations/smoking-quit-status-no-text.jpg",
  secondhand_smoke: "assets/illustrations/secondhand-smoke.jpg",
  family_cancer: "assets/illustrations/family-first-degree.jpg",
  full_name: "assets/illustrations/basic/full_name.jpg",
  birth_year: "assets/illustrations/basic/birth_year.jpg",
  height_cm: "assets/illustrations/basic/height_cm.jpg",
  weight_kg: "assets/illustrations/basic/weight_kg.jpg",
  sex: "assets/illustrations/basic/sex.jpg",
  country: "assets/illustrations/basic/country.jpg",
  race: "assets/illustrations/basic/race.jpg",
  weight_change: "assets/illustrations/basic/weight_change.jpg",
  exercise_time: "assets/illustrations/basic/exercise_time.jpg"
});

// A follow-up question asks about one symptom that was already reported --
// "how many times did the jaundice happen", "how long has the breast lump
// lasted". It has no picture of its own and does not need one: the picture
// that belongs on it is the picture of the symptom it is following up, which
// the respondent has already seen on the checkbox they ticked. Borrowing it
// keeps the thread visible across what can be four screens in a row, and
// costs no new artwork.
//
// Built from the symptom groups rather than written out, so a group option
// and its follow-ups cannot drift apart: each option is
// [label, English, rule field], and the picture is looked up by label.
let symptomPicturesByRuleField = null;

function symptomPictureForRuleField(ruleField) {
  if (!ruleField) return null;
  if (!symptomPicturesByRuleField) {
    symptomPicturesByRuleField = {};
    for (const group of symptomGroups) {
      for (const option of [...(group.options || []), ...(group.extraOptions || [])]) {
        if (!Array.isArray(option)) continue;
        const [label, , field] = option;
        if (!field || !Object.prototype.hasOwnProperty.call(optionIllustrations, label)) continue;
        if (!(field in symptomPicturesByRuleField)) symptomPicturesByRuleField[field] = optionIllustrations[label];
      }
    }
  }
  if (Object.prototype.hasOwnProperty.call(symptomPicturesByRuleField, ruleField)) {
    return symptomPicturesByRuleField[ruleField];
  }
  // A parent that stands for several checkboxes at once has no one picture:
  // "how many times did the oral symptoms happen" follows an ulcer or a white
  // patch, and choosing either would illustrate a symptom the respondent may
  // not have reported. Only a parent that resolves to a single symptom
  // borrows, which is why 背痛 does and 上述口腔症狀 does not.
  const derived = derivedSymptomParents[ruleField];
  if (derived && derived.length === 1) {
    return Object.prototype.hasOwnProperty.call(symptomPicturesByRuleField, derived[0])
      ? symptomPicturesByRuleField[derived[0]]
      : null;
  }
  return null;
}

function questionIllustrationFor(question) {
  const id = question && question.id;
  if (id && Object.prototype.hasOwnProperty.call(questionIllustrations, id)) return questionIllustrations[id];
  // An aggregate parent -- a follow-up to "any of these mouth symptoms" --
  // has no single picture, and inventing one would say something the question
  // does not. Those stay without, which is the honest answer.
  return symptomPictureForRuleField(question && question.inheritsPictureFrom);
}

const symptomOptionTranslations = symptomGroups.reduce((translations, group) => {
  group.options.forEach(([label, english]) => {
    translations[label] = english;
  });
  (group.extraOptions || []).forEach(([label, english]) => {
    translations[label] = english;
  });
  return translations;
}, {});

// group id -> [[the group's extraOption label, the standalone question it
// answers]]. These questions are displayed as a checkbox inside the group
// (displayInComposite) but stay separate rule-input questions, so saveAnswer
// has to write the group's answer back to each one. Keeping the pairing in
// one table means adding another such question is a single line here rather
// than another near-identical branch in saveAnswer.
const symptomGroupExtraOptionQuestions = {
  symptoms_bowel_abdominal: [["便秘（排便困難或排便次數減少）", "constipation"]],
  symptoms_breast: [["乳房疼痛或脹痛", "mastalgia"]]
};

const symptomQuestions = symptomGroups.map((group) => ({
  id: group.id,
  module: "symptoms",
  type: "multi",
  required: true,
  title: group.title,
  titleEn: group.titleEn,
  note: group.note || "請勾選符合的症狀；若都沒有請選「以上皆無」，無法判斷請選「不確定」。",
  noteEn: group.noteEn || "Select every symptom that applies. Select “None of the above” if none apply, or “Not sure” if you cannot determine the answer.",
  field: group.field,
  options: [...group.options.map(([label]) => label), ...(group.extraOptions || []).map(([label]) => label), symptomNoneOption, symptomUnknownOption],
  symptomDefinitions: group.options,
  femaleOnly: group.femaleOnly === true,
  maleOnly: group.maleOnly === true,
  noneOption: symptomNoneOption,
  unknownOption: symptomUnknownOption,
  isSymptomGroup: true,
  appliesIf: group.femaleOnly
    ? (answers) => getAnswerValue(answers, "demographics.sex") === "女性"
    : group.maleOnly
      ? (answers) => getAnswerValue(answers, "demographics.sex") === "男性"
      : undefined
}));

const vnextHistoryFeatureDefinitions = [
  ["過去 12 個月內曾發生骨折", "A fracture during the past 12 months", "symptom_fracture"],
  ["曾由醫師診斷深層靜脈栓塞或肺栓塞（DVT／PE）", "A clinician-diagnosed deep vein thrombosis or pulmonary embolism (DVT/PE)", "symptom_vte"],
  ["曾由牙醫或醫師診斷口腔黏膜下纖維化", "Oral submucous fibrosis diagnosed by a dentist or physician", "symptom_oral_submucous_fibrosis"],
  ["曾由醫師診斷慢性胰臟炎", "Chronic pancreatitis diagnosed by a clinician", "hx_chronic_pancreatitis"],
  ["曾由醫師診斷膽結石或膽道結石", "Gallstones or bile duct stones diagnosed by a clinician", "hx_gallstones"]
];

const liverEtiologyOptions = [
  "B 型肝炎",
  "C 型肝炎",
  "肝硬化",
  "代謝功能障礙相關脂肪性肝病（MASLD）",
  "酒精性肝病",
  "其他肝病",
  "不確定肝病種類"
];

// symptom_dysphagia, symptom_abdominal_pain, symptom_oral_white_red_patch,
// symptom_bowel_habit_change, symptom_hematuria_visible, symptom_nocturia, and
// symptom_urinary_frequency previously had a repeat-count follow-up here.
// Removed 2026-08-13 per literature review (次數間隔追問欄位_文獻實證與存廢建議_
// 20260812.docx): evidence for a repeat-count-based rule was insufficient
// (gray-area or no reliable data). The parent yes/no symptom question is
// unaffected; only the "how many times" follow-up was removed.
const ruleRepeatDefinitions = [
  ["symptom_jaundice", "黃疸", "jaundice", "symptom_jaundice_repeat_count"],
  ["symptom_mass", "原因不明的腫塊", "an unexplained lump", "symptom_mass_repeat_count", "symptom_mass_interval_days"],
  ["symptom_sore_throat", "喉嚨痛", "sore throat", "symptom_sore_throat_repeat_count"],
  ["symptom_shortness_of_breath", "呼吸喘或呼吸急促", "shortness of breath", "symptom_shortness_of_breath_repeat_count"],
  ["symptom_hematochezia", "鮮紅色血便", "bright red blood in the stool", "symptom_hematochezia_repeat_count"],
  ["symptom_back_pain", "背痛", "back pain", "symptom_back_pain_repeat_count"],
  ["symptom_pelvic_discomfort_or_increased_girth", "骨盆腔不適或腹圍增加", "pelvic discomfort or increased abdominal girth", "symptom_pelvic_discomfort_or_increased_girth_repeat_count"],
  ["symptom_oral_ulcer", "口腔潰瘍", "an oral ulcer", "symptom_oral_ulcer_repeat_count", "symptom_oral_ulcer_interval_days"],
  ["symptom_mouth_symptoms", "上述口腔症狀", "the oral symptoms selected above", "symptom_mouth_symptoms_repeat_count", "symptom_mouth_symptoms_interval_days"]
];

// Keyed alongside the flat list below so symptomQuestionsWithInlineFollowUps
// can place each repeat-count/interval-days pair right after its trigger
// group instead of leaving them all batched at the end.
const ruleRepeatQuestionsByParent = {};
const ruleRepeatQuestions = ruleRepeatDefinitions.flatMap(([parent, labelZh, labelEn, countField, intervalField]) => {
  const questionsForField = [{
    id: countField,
    module: "symptoms",
    type: "number",
    required: true,
    repeatCount: true,
    title: `最近 6 個月內，${labelZh}總共出現過幾次？`,
    titleEn: `During the past 6 months, how many times did you experience ${labelEn}?`,
    note: "請填寫 1 至 9；若出現 9 次以上請填 9。若無法確認次數，可選「不確定怎麼回答」。",
    noteEn: "Enter a number from 1 to 9. Enter 9 if it occurred 9 or more times. If you cannot determine the count, select “Not sure how to answer.”",
    field: `rule_inputs.${countField}`,
    ruleField: countField,
    inheritsPictureFrom: parent,
    placeholder: "1-9",
    appliesIf: () => isRuleParentPositive(parent)
  }];
  if (intervalField) {
    questionsForField.push({
      id: intervalField,
      module: "symptoms",
      type: "number",
      required: true,
      intervalDays: true,
      title: `最近 6 個月內，兩次${labelZh}之間最短相隔幾天？`,
      titleEn: `During the past 6 months, what was the shortest interval in days between two episodes of ${labelEn}?`,
      note: "僅計算兩次可分開辨識的發生情況，請輸入最短間隔天數。若無法確認，可選「不確定怎麼回答」。",
      noteEn: "Count only episodes that could be identified separately and enter the shortest interval in days. If unsure, select “Not sure how to answer.”",
      field: `rule_inputs.${intervalField}`,
      ruleField: intervalField,
      inheritsPictureFrom: parent,
      placeholder: "天數",
      placeholderEn: "Number of days",
      appliesIf: () => normalizeNumber(getAnswerValue(answers, `rule_inputs.${countField}`)) >= 2
    });
  }
  ruleRepeatQuestionsByParent[parent] = questionsForField;
  return questionsForField;
});

Object.assign(symptomOptionTranslations, Object.fromEntries(
  vnextHistoryFeatureDefinitions.map(([label, english]) => [label, english])
), {
  "僅發生 1 次": "Occurred once",
  "反覆發生 2 次以上": "Occurred 2 or more times",
  "持續存在": "Persisted continuously",
  "不到1個月": "Less than 1 month ago",
  "1個月到不滿3個月": "1 to less than 3 months ago",
  "3個月到不滿6個月": "3 to less than 6 months ago",
  "半年以上": "6 months ago or more",
  "持續存在，沒有好過": "It has been there continuously",
  "反覆出現，時好時壞": "It comes and goes",
  "出現過，現在已經沒有了": "It happened before but has gone now",
  "食量明顯減少": "I eat noticeably less",
  "食量稍微減少": "I eat a little less",
  "食量沒有改變": "How much I eat has not changed",
  "少於 6 週": "Less than 6 weeks",
  "持續或間隔至少 6 週後再次出現": "Persisted or recurred at least 6 weeks apart",
  "B 型肝炎": "Hepatitis B",
  "C 型肝炎": "Hepatitis C",
  "肝硬化": "Cirrhosis",
  "代謝功能障礙相關脂肪性肝病（MASLD）": "Metabolic dysfunction-associated steatotic liver disease (MASLD)",
  "酒精性肝病": "Alcohol-related liver disease",
  "其他肝病": "Other liver disease",
  "不確定肝病種類": "Not sure of the liver disease type",
  "是，曾由醫師診斷": "Yes, diagnosed by a clinician",
  "3 年內": "Within the past 3 years",
  "3 年以上": "More than 3 years ago",
  "從未做過": "Never",
  "不記得": "I do not remember",
  "做過且曾被告知偏高": "Tested and was told the result was elevated",
  "做過且結果正常": "Tested and the result was normal",
  "沒做過": "Never tested",
  "1 次": "Once",
  "2 次": "Twice",
  "3 次以上": "3 or more times",
  "1 年內": "Within the past year",
  "1 年到不滿 3 年": "1 to less than 3 years ago",
  "3 年到不滿 5 年": "3 to less than 5 years ago",
  "5 年以上": "5 or more years ago",
  "膽結石或膽道結石": "Gallstones or bile duct stones",
  "喝酒": "Alcohol",
  "血中三酸甘油酯很高": "Very high blood triglycerides",
  "藥物引起": "A medication",
  "其他原因": "Another cause",
  "醫師沒有說明，或找不到原因": "No cause was given or found"
});

// These three follow-ups used to sit as inline literals batched at the end
// of the symptoms module. Extracted to named consts so
// followUpsAfterSymptomGroup (below) can place each one right after its
// trigger group instead -- content/appliesIf logic is unchanged.
const stoolLooseOrFrequentQuestion = { id: "stool_loose_or_frequent", module: "symptoms", type: "single", required: true, title: "最近 6 個月內，排便習慣改變時，是否主要是大便變稀或排便次數變多？", titleEn: "During the past 6 months, when your bowel habits changed, did you mainly have looser stools or more frequent bowel movements?", note: "此題只在您勾選排便習慣改變後出現。", noteEn: "This question appears only after you report a change in bowel habits.", field: "rule_inputs.symptom_stool_loose_or_frequent", ruleField: "symptom_stool_loose_or_frequent", options: ["是", "否", "不確定"], appliesIf: () => isRuleParentPositive("symptom_bowel_habit_change") };
// Asked in the female-health section, right after the menstrual/menopause
// items, rather than as a breast-symptom follow-up: mastalgia is commonly
// cyclical, so menstrual status is the context a respondent needs in order to
// answer it. Its condition has always been sex alone -- it was never gated on
// having reported a breast symptom -- so it is listed in `questions` directly
// instead of in symptomFollowUps, and carries module "female" so the section
// indicator does not flip back to 近期症狀 for this one question.
const mastalgiaQuestion = { id: "mastalgia", module: "symptoms", type: "single", required: true, displayInComposite: true, title: "最近 6 個月內，您的乳房是否曾有疼痛或脹痛？", titleEn: "During the past 6 months, have you had breast pain or tenderness?", note: "已併入乳房症狀題組。", noteEn: "This item is included in the breast symptom group.", field: "rule_inputs.symptom_mastalgia", ruleField: "symptom_mastalgia", options: ["是", "否", "不確定"], appliesIf: () => getAnswerValue(answers, "demographics.sex") === "女性" };
const testicularPainPatternQuestion = { id: "testicular_pain_pattern", inheritsPictureFrom: "symptom_testicular_pain", module: "symptoms", type: "single", required: true, title: "睪丸疼痛發生的情況", titleEn: "Pattern of testicular pain", note: "此追問會另外保存頻率；主要症狀欄位仍只記錄是否曾出現。", noteEn: "This follow-up stores the pattern separately. The main symptom field remains a yes/no indicator.", field: "symptoms.follow_up.testicular_pain_pattern", options: ["僅發生 1 次", "反覆發生 2 次以上", "持續存在", "不確定"], appliesIf: () => hasSelected("symptoms.male_reproductive", "睪丸疼痛") };

// New 2026-08-19 course/duration follow-ups for lymphadenopathy, head/neck/
// nasal lump (with a site-disambiguation sub-question), breast lump, and
// testicular lump. Each pair asks whether the lump/node has stayed present,
// come-and-gone, or resolved ("course"), and -- only if still relevant --
// roughly how long it has lasted or how far apart the two episodes were
// ("duration_band"). Shared option lists so the four pairs stay identical.
const lumpCourseOptions = ["一直都在，沒有消掉過", "消掉過，但後來又出現", "消掉之後就沒有再出現", "不確定怎麼回答"];
const lumpDurationBandOptions = ["不到2週", "2週到不滿6週", "6週到不滿6個月", "6個月以上", "不確定怎麼回答"];

const symptomLymphadenopathyCourseQuestion = { id: "symptom_lymphadenopathy_course", inheritsPictureFrom: "symptom_lymphadenopathy", module: "symptoms", type: "single", required: true, title: "這個腫起來的淋巴結，情況比較接近哪一種？", titleEn: "Since you first noticed the enlarged lymph node, which of the following best describes what happened?", note: "請依實際感受回答；若不確定，可選「不確定怎麼回答」。", noteEn: "Answer based on what you have experienced. Select \"Not sure how to answer\" if you are unsure.", field: "rule_inputs.symptom_lymphadenopathy_course", ruleField: "symptom_lymphadenopathy_course", options: lumpCourseOptions, appliesIf: () => isRuleParentPositive("symptom_lymphadenopathy") };
const symptomLymphadenopathyDurationBandQuestion = {
  id: "symptom_lymphadenopathy_duration_band", inheritsPictureFrom: "symptom_lymphadenopathy",
  module: "symptoms",
  type: "single",
  required: true,
  title: "這個腫起來的淋巴結，到現在（或第一次到最近一次）大概經過多久？",
  titleEn: "Roughly how much time has passed for the enlarged lymph node, either from onset until now or between the first and most recent occurrence?",
  dynamicTitle: (answers) => getAnswerValue(answers, "rule_inputs.symptom_lymphadenopathy_course") === lumpCourseOptions[1] ? "第一次腫起來和最近一次腫起來，前後大概隔了多久？" : "這個腫起來的淋巴結到現在大概已經多久了？",
  dynamicTitleEn: (answers) => getAnswerValue(answers, "rule_inputs.symptom_lymphadenopathy_course") === lumpCourseOptions[1] ? "Roughly how much time passed between the first and most recent time the lymph node was swollen?" : "Roughly how long has the enlarged lymph node lasted so far?",
  note: "請選擇最接近的區間；若不確定，可選「不確定怎麼回答」。",
  noteEn: "Select the closest range. Select \"Not sure how to answer\" if you are unsure.",
  field: "rule_inputs.symptom_lymphadenopathy_duration_band",
  ruleField: "symptom_lymphadenopathy_duration_band",
  options: lumpDurationBandOptions,
  appliesIf: (answers) => [lumpCourseOptions[0], lumpCourseOptions[1]].includes(getAnswerValue(answers, "rule_inputs.symptom_lymphadenopathy_course"))
};

// symptom_hn_lump's trigger is an OR across 3 checkboxes in the same group
// (symptom_nasal_discharge is deliberately excluded). When 2+ are checked,
// a disambiguation question asks which single lump to answer the course/
// duration questions about; when exactly 1 is checked, that one is used
// automatically and the disambiguation question never appears.
const hnLumpSiteDefinitions = [
  ["symptom_neck_lump", "頸部摸得到腫塊或硬塊", "頸部腫塊"],
  ["symptom_head_neck_mass", "頭部、臉部或頸部出現新的腫塊", "頭臉頸腫塊"],
  ["symptom_nasal_mass", "鼻腔內或鼻部出現腫塊", "鼻部腫塊"]
];
function getCheckedHnLumpSites() {
  return hnLumpSiteDefinitions.filter(([, fullLabel]) => hasSelected("symptoms.head_neck_nasal", fullLabel));
}
const symptomHnLumpSiteQuestion = {
  id: "symptom_hn_lump_site",
  module: "symptoms",
  type: "single",
  required: true,
  title: "你剛才提到不只一處腫塊，接下來想請你針對其中一個回答，請問是哪一個？",
  titleEn: "You mentioned more than one lump earlier. We would like you to answer the next questions about just one of them -- which one?",
  note: "請選擇其中一處回答；若不只一處讓您在意，請選擇最讓您在意的一處。",
  noteEn: "Select one location to answer about. If more than one concerns you, choose the one you are most concerned about.",
  field: "rule_inputs.symptom_hn_lump_site",
  ruleField: "symptom_hn_lump_site",
  options: hnLumpSiteDefinitions.map(([, , shortLabel]) => shortLabel),
  filterOptions: (option) => getCheckedHnLumpSites().some(([, , shortLabel]) => shortLabel === option),
  appliesIf: () => getCheckedHnLumpSites().length >= 2
};
const symptomHnLumpCourseQuestion = { id: "symptom_hn_lump_course", inheritsPictureFrom: "symptom_hn_lump", module: "symptoms", type: "single", required: true, title: "這個腫塊，情況比較接近哪一種？", titleEn: "Since you first noticed the lump, which of the following best describes what happened?", note: "請針對前面選擇的那一處腫塊回答；若不確定，可選「不確定怎麼回答」。", noteEn: "Answer about the location you selected earlier. Select \"Not sure how to answer\" if you are unsure.", field: "rule_inputs.symptom_hn_lump_course", ruleField: "symptom_hn_lump_course", options: lumpCourseOptions, appliesIf: () => isRuleParentPositive("symptom_hn_lump") };
const symptomHnLumpDurationBandQuestion = {
  id: "symptom_hn_lump_duration_band", inheritsPictureFrom: "symptom_hn_lump",
  module: "symptoms",
  type: "single",
  required: true,
  title: "這個腫塊，到現在（或第一次到最近一次）大概經過多久？",
  titleEn: "Roughly how much time has passed for the lump, either from onset until now or between the first and most recent occurrence?",
  dynamicTitle: (answers) => getAnswerValue(answers, "rule_inputs.symptom_hn_lump_course") === lumpCourseOptions[1] ? "第一次出現和最近一次出現，前後大概隔了多久？" : "這個腫塊到現在大概已經存在多久了？",
  dynamicTitleEn: (answers) => getAnswerValue(answers, "rule_inputs.symptom_hn_lump_course") === lumpCourseOptions[1] ? "Roughly how much time passed between the first and most recent time the lump appeared?" : "Roughly how long has the lump been present so far?",
  note: "請選擇最接近的區間；若不確定，可選「不確定怎麼回答」。",
  noteEn: "Select the closest range. Select \"Not sure how to answer\" if you are unsure.",
  field: "rule_inputs.symptom_hn_lump_duration_band",
  ruleField: "symptom_hn_lump_duration_band",
  options: lumpDurationBandOptions,
  appliesIf: (answers) => [lumpCourseOptions[0], lumpCourseOptions[1]].includes(getAnswerValue(answers, "rule_inputs.symptom_hn_lump_course"))
};

const symptomBreastLumpCourseQuestion = { id: "symptom_breast_lump_course", inheritsPictureFrom: "symptom_breast_lump", module: "symptoms", type: "single", required: true, title: "這個乳房腫塊，情況比較接近哪一種？", titleEn: "Since you first noticed the breast lump, which of the following best describes what happened?", note: "請依實際感受回答；若不確定，可選「不確定怎麼回答」。", noteEn: "Answer based on what you have experienced. Select \"Not sure how to answer\" if you are unsure.", field: "rule_inputs.symptom_breast_lump_course", ruleField: "symptom_breast_lump_course", options: lumpCourseOptions, appliesIf: () => isRuleParentPositive("symptom_breast_lump") };
const symptomBreastLumpDurationBandQuestion = {
  id: "symptom_breast_lump_duration_band", inheritsPictureFrom: "symptom_breast_lump",
  module: "symptoms",
  type: "single",
  required: true,
  title: "這個乳房腫塊，到現在（或第一次到最近一次）大概經過多久？",
  titleEn: "Roughly how much time has passed for the breast lump, either from onset until now or between the first and most recent occurrence?",
  dynamicTitle: (answers) => getAnswerValue(answers, "rule_inputs.symptom_breast_lump_course") === lumpCourseOptions[1] ? "第一次腫起來和最近一次腫起來，前後大概隔了多久？" : "這個乳房腫塊到現在大概已經多久了？",
  dynamicTitleEn: (answers) => getAnswerValue(answers, "rule_inputs.symptom_breast_lump_course") === lumpCourseOptions[1] ? "Roughly how much time passed between the first and most recent time the breast lump appeared?" : "Roughly how long has the breast lump lasted so far?",
  note: "請選擇最接近的區間；若不確定，可選「不確定怎麼回答」。",
  noteEn: "Select the closest range. Select \"Not sure how to answer\" if you are unsure.",
  field: "rule_inputs.symptom_breast_lump_duration_band",
  ruleField: "symptom_breast_lump_duration_band",
  options: lumpDurationBandOptions,
  appliesIf: (answers) => [lumpCourseOptions[0], lumpCourseOptions[1]].includes(getAnswerValue(answers, "rule_inputs.symptom_breast_lump_course"))
};

const symptomTesticularLumpCourseQuestion = { id: "symptom_testicular_lump_course", inheritsPictureFrom: "symptom_testicular_lump", module: "symptoms", type: "single", required: true, title: "這個睪丸腫塊，情況比較接近哪一種？", titleEn: "Since you first noticed the testicular lump, which of the following best describes what happened?", note: "請依實際感受回答；若不確定，可選「不確定怎麼回答」。", noteEn: "Answer based on what you have experienced. Select \"Not sure how to answer\" if you are unsure.", field: "rule_inputs.symptom_testicular_lump_course", ruleField: "symptom_testicular_lump_course", options: lumpCourseOptions, appliesIf: () => isRuleParentPositive("symptom_testicular_lump") };
const symptomTesticularLumpDurationBandQuestion = {
  id: "symptom_testicular_lump_duration_band", inheritsPictureFrom: "symptom_testicular_lump",
  module: "symptoms",
  type: "single",
  required: true,
  title: "這個睪丸腫塊，到現在（或第一次到最近一次）大概經過多久？",
  titleEn: "Roughly how much time has passed for the testicular lump, either from onset until now or between the first and most recent occurrence?",
  dynamicTitle: (answers) => getAnswerValue(answers, "rule_inputs.symptom_testicular_lump_course") === lumpCourseOptions[1] ? "第一次腫起來和最近一次腫起來，前後大概隔了多久？" : "這個睪丸腫塊到現在大概已經多久了？",
  dynamicTitleEn: (answers) => getAnswerValue(answers, "rule_inputs.symptom_testicular_lump_course") === lumpCourseOptions[1] ? "Roughly how much time passed between the first and most recent time the testicular lump appeared?" : "Roughly how long has the testicular lump lasted so far?",
  note: "請選擇最接近的區間；若不確定，可選「不確定怎麼回答」。",
  noteEn: "Select the closest range. Select \"Not sure how to answer\" if you are unsure.",
  field: "rule_inputs.symptom_testicular_lump_duration_band",
  ruleField: "symptom_testicular_lump_duration_band",
  options: lumpDurationBandOptions,
  appliesIf: (answers) => [lumpCourseOptions[0], lumpCourseOptions[1]].includes(getAnswerValue(answers, "rule_inputs.symptom_testicular_lump_course"))
};

// Pancreatic-cancer early-symptom follow-ups (2026-11-16). Reduced appetite
// (symptoms_general) and early satiety (symptoms_upper_digestive) were
// already asked as checkboxes and are model features; these ask, only when
// one is checked, when it began, whether it persists or comes and goes, and
// whether it has cut how much the person eats.
//
// Research data only, like the psychological items: excel_row and
// answer_code_rows, never the model request, the 33 vNext columns or the 30
// rule inputs -- each of those is pinned by count in the Flow trigger schema.
// Hence the symptoms.follow_up.* fields rather than rule_inputs.*.
//
// Shared option lists, defined once: answer codes come from each array's
// order (scripts/generate-answer-code-manifest.js). Append, never insert.
const giSymptomOnsetOptions = ["不到1個月", "1個月到不滿3個月", "3個月到不滿6個月", "半年以上", "不確定怎麼回答"];
const giSymptomCourseOptions = ["持續存在，沒有好過", "反覆出現，時好時壞", "出現過，現在已經沒有了", "不確定怎麼回答"];
const giSymptomIntakeOptions = ["食量明顯減少", "食量稍微減少", "食量沒有改變", "不確定怎麼回答"];

function giSymptomFollowUps(column, key, labelZh, labelEn) {
  const fieldBase = `symptoms.follow_up.${key}`;
  const applies = () => isRuleParentPositive(column);
  const note = "此題只在您勾選這個症狀後出現；若不確定，可選「不確定怎麼回答」。";
  const noteEn = "This question appears only because you selected this symptom. Select \"Not sure how to answer\" if you are unsure.";
  return [
    { id: `${key}_onset`, inheritsPictureFrom: column, module: "symptoms", type: "single", required: true, title: `「${labelZh}」第一次出現，大約是多久以前？`, titleEn: `Roughly how long ago did ${labelEn} first start?`, note, noteEn, field: `${fieldBase}_onset`, options: giSymptomOnsetOptions, appliesIf: applies },
    { id: `${key}_course`, inheritsPictureFrom: column, module: "symptoms", type: "single", required: true, title: `「${labelZh}」的情況比較接近哪一種？`, titleEn: `Which best describes ${labelEn} since it began?`, note, noteEn, field: `${fieldBase}_course`, options: giSymptomCourseOptions, appliesIf: applies },
    { id: `${key}_intake_effect`, inheritsPictureFrom: column, module: "symptoms", type: "single", required: true, title: `「${labelZh}」有沒有讓您平常吃的量變少？`, titleEn: `Has ${labelEn} reduced how much you usually eat?`, note, noteEn, field: `${fieldBase}_intake_effect`, options: giSymptomIntakeOptions, appliesIf: applies }
  ];
}
const appetiteLossFollowUpQuestions = giSymptomFollowUps("symptom_appetite_loss", "appetite_loss", "食慾比平常下降", "the drop in appetite");
const earlySatietyFollowUpQuestions = giSymptomFollowUps("symptom_early_satiety", "early_satiety", "吃比較少就飽", "feeling full after eating only a little");

// Acute pancreatitis (2026-11-16). The questionnaire asked only about chronic
// pancreatitis; a clinician-diagnosed acute episode is asked here, and when
// the answer is yes, how many episodes, the most recent, and the known cause.
// Research data only, for the same reason as the follow-ups above: field
// medical_history.acute_pancreatitis*, never rule_inputs.* or the model.
// Option lists: append, never insert (answer codes come from the order).
const isAcutePancreatitisYes = () => getAnswerValue(answers, "medical_history.acute_pancreatitis") === "是，曾由醫師診斷";
const acutePancreatitisQuestions = [
  { id: "acute_pancreatitis", module: "history", type: "single", required: true, title: "醫師是否曾診斷您得過「急性胰臟炎」？", titleEn: "Has a clinician ever diagnosed you with acute pancreatitis?", note: "急性胰臟炎通常是突然上腹劇痛、需要住院。請依醫療人員曾告知的診斷回答。", noteEn: "Acute pancreatitis usually means sudden, severe upper abdominal pain that needs a hospital stay. Answer based on a diagnosis given by a healthcare professional.", field: "medical_history.acute_pancreatitis", options: ["是，曾由醫師診斷", "否", "不確定"] },
  { id: "acute_pancreatitis_episodes", module: "history", type: "single", required: true, title: "急性胰臟炎總共發作過幾次？", titleEn: "How many times have you had acute pancreatitis?", note: "此題只在您回答曾被診斷後出現。", noteEn: "This question appears only because you said you had been diagnosed.", field: "medical_history.acute_pancreatitis_episodes", options: ["1 次", "2 次", "3 次以上", "不記得"], appliesIf: isAcutePancreatitisYes },
  { id: "acute_pancreatitis_last_episode", module: "history", type: "single", required: true, title: "最近一次急性胰臟炎發作，大約是多久以前？", titleEn: "Roughly how long ago was your most recent episode of acute pancreatitis?", note: "請選擇最接近的時間。", noteEn: "Choose the closest timeframe.", field: "medical_history.acute_pancreatitis_last_episode", options: ["1 年內", "1 年到不滿 3 年", "3 年到不滿 5 年", "5 年以上", "不記得"], appliesIf: isAcutePancreatitisYes },
  { id: "acute_pancreatitis_cause", module: "history", type: "single", required: true, title: "醫師說急性胰臟炎主要是什麼原因引起的？", titleEn: "What did the clinician say mainly caused the acute pancreatitis?", note: "若發作過多次，請以最近一次為準。", noteEn: "If you have had more than one episode, answer for the most recent.", field: "medical_history.acute_pancreatitis_cause", options: ["膽結石或膽道結石", "喝酒", "血中三酸甘油酯很高", "藥物引起", "其他原因", "醫師沒有說明，或找不到原因", "不記得"], appliesIf: isAcutePancreatitisYes }
];

// Explicit group -> follow-up map, replacing the old design where every
// follow-up was batched after all 13 symptom groups regardless of which
// one triggered it. symptom_mass is the one case whose trigger spans four
// non-adjacent groups (general, breast, male-reproductive, head/neck/nasal
// -- see getRuleParentState's derivedParents); symptoms_head_neck_nasal is
// declared last among those four for every user regardless of sex, so
// placing it there means it always appears as soon as every possible
// trigger has already been asked.
const followUpsAfterSymptomGroup = {
  symptoms_general: [...appetiteLossFollowUpQuestions],
  symptoms_upper_digestive: [...earlySatietyFollowUpQuestions],
  symptoms_bowel_abdominal: [stoolLooseOrFrequentQuestion, ...ruleRepeatQuestionsByParent.symptom_hematochezia],
  symptoms_hepatobiliary: [...ruleRepeatQuestionsByParent.symptom_jaundice],
  symptoms_respiratory: [...ruleRepeatQuestionsByParent.symptom_shortness_of_breath],
  symptoms_breast: [symptomBreastLumpCourseQuestion, symptomBreastLumpDurationBandQuestion],
  symptoms_male_reproductive: [symptomTesticularLumpCourseQuestion, symptomTesticularLumpDurationBandQuestion, testicularPainPatternQuestion],
  symptoms_gynecological: [...ruleRepeatQuestionsByParent.symptom_pelvic_discomfort_or_increased_girth],
  symptoms_oral_throat: [
    ...ruleRepeatQuestionsByParent.symptom_oral_ulcer,
    ...ruleRepeatQuestionsByParent.symptom_sore_throat,
    ...ruleRepeatQuestionsByParent.symptom_mouth_symptoms
  ],
  symptoms_head_neck_nasal: [
    symptomHnLumpSiteQuestion, symptomHnLumpCourseQuestion, symptomHnLumpDurationBandQuestion,
    ...ruleRepeatQuestionsByParent.symptom_mass
  ],
  symptoms_bone_hematologic: [
    ...ruleRepeatQuestionsByParent.symptom_back_pain,
    symptomLymphadenopathyCourseQuestion, symptomLymphadenopathyDurationBandQuestion
  ]
};

const symptomQuestionsWithInlineFollowUps = symptomQuestions.flatMap((question) => [
  question,
  ...(followUpsAfterSymptomGroup[question.id] || [])
]);

// Five-point frequency scale, shared by the three psychological items added
// 2026-10-27. Defined once: the answer codes are derived from this array's
// order by scripts/generate-answer-code-manifest.js, so a copy that drifted
// would silently renumber one question's codes and not the others'.
const psychFrequencyOptions = ["從不", "很少", "有時", "經常", "總是"];

// Follow-up on chronic_conditions (2026-11-18; every entrance since v19.15,
// 2026-11-19): for every condition the
// respondent checked, whether they have seen a doctor for it and how long ago
// it last flared up. One table (chronic_followup_matrix) instead of two
// questions per condition, so checking five conditions costs one page, not
// ten. Each cell is still its own single-choice question underneath -- the
// pattern mental_frequency_matrix uses -- so every answer gets a frozen code
// and a not_applicable row when its condition was not checked.
//
// Each entry: key; the keyword chronic_* in buildOptimizedFeatureRow matches on
// (reused so "which conditions count as checked" is defined the same way in
// both); the chronic_conditions option label; its English label.
const chronicFollowUpConditions = [
  ["hypertension", "高血壓", "高血壓", "Hypertension"],
  ["diabetes", "糖尿病", "糖尿病／高血糖", "Diabetes / high blood sugar"],
  ["hyperlipidemia", "高血脂", "高血脂／高膽固醇", "High lipids / cholesterol"],
  ["liver_disease", "肝病", "肝病（B 型肝炎／C 型肝炎／肝硬化）", "Liver disease"],
  ["gerd", "胃食道逆流", "胃食道逆流", "Gastroesophageal reflux"],
  ["heart_disease", "心臟病", "心臟病／心律不整", "Heart disease / arrhythmia"],
  ["thyroid", "甲狀腺", "甲狀腺疾病", "Thyroid disease"],
  ["asthma_copd", "氣喘", "氣喘／慢性肺阻塞（COPD）", "Asthma / COPD"],
  ["gout", "痛風", "痛風／高尿酸", "Gout / high uric acid"],
  ["arthritis", "關節炎", "關節炎（含類風濕性）", "Arthritis"],
  ["mental", "憂鬱症", "憂鬱症／焦慮症", "Depression / anxiety"],
  ["stroke", "中風", "中風病史", "Stroke"],
  ["kidney", "腎臟病", "腎臟病／洗腎", "Kidney disease / dialysis"],
  ["autoimmune", "自體免疫", "自體免疫疾病（乾燥症、紅斑性狼瘡等）", "Autoimmune disease"],
  ["other_unclassified", "其他慢性疾病", "其他慢性疾病", "Other chronic disease"]
];
const chronicCareOptions = ["是", "否", "不確定"];
const chronicLastEpisodeOptions = ["1 個月內", "1–6 個月", "6–12 個月", "1 年以上", "不確定"];
const chronicFollowUpRowQuestions = chronicFollowUpConditions.flatMap(([key, keyword, labelZh, labelEn]) => {
  const appliesIf = () => hasSelected("medical_history.chronic_conditions", keyword);
  return [
    {
      id: `chronic_care_${key}`, module: "history", type: "single", required: true, displayInComposite: true,
      dropWhenInapplicable: true, matrixGroup: key, matrixGroupLabel: labelZh, matrixGroupLabelEn: labelEn,
      matrixColumn: "care", matrixColumnLabel: "是否已就診", matrixColumnLabelEn: "Seen a doctor for it?",
      title: `${labelZh}：是否已就診？`, titleEn: `${labelEn}: have you seen a doctor for it?`,
      field: `medical_history.chronic_followup.${key}.care`, options: chronicCareOptions, appliesIf
    },
    {
      id: `chronic_last_episode_${key}`, module: "history", type: "single", required: true, displayInComposite: true,
      dropWhenInapplicable: true, matrixGroup: key, matrixGroupLabel: labelZh, matrixGroupLabelEn: labelEn,
      matrixColumn: "last_episode", matrixColumnLabel: "最近一次發病距今", matrixColumnLabelEn: "Last flare-up",
      title: `${labelZh}：最近一次發病距今多久？`, titleEn: `${labelEn}: how long ago was the last flare-up?`,
      field: `medical_history.chronic_followup.${key}.last_episode`, options: chronicLastEpisodeOptions, appliesIf
    }
  ];
});
const chronicFollowUpQuestions = [
  {
    id: "chronic_followup_matrix", module: "history", type: "grouped-matrix", required: true, isComposite: true,
    dropWhenInapplicable: true,
    title: "您勾選的慢性疾病：就診狀況與最近一次發病",
    titleEn: "The chronic conditions you selected: care and last flare-up",
    note: "請針對每一項疾病回答。「最近一次發病」指最近一次症狀明顯或需要就醫處理的時間；不記得請選「不確定」。",
    noteEn: "Answer for each condition. \"Last flare-up\" means the most recent time symptoms were noticeable or needed medical care; choose \"Not sure\" if you do not remember.",
    rowQuestionIds: chronicFollowUpRowQuestions.map((question) => question.id),
    appliesIf: () => chronicFollowUpConditions.some(([, keyword]) => hasSelected("medical_history.chronic_conditions", keyword))
  },
  ...chronicFollowUpRowQuestions
];

// "Other" is the one option whose answer says nothing about what the person
// has (v19.16, 2026-11-19). Ticking "其他慢性疾病" or "其他癌種" now asks which
// disease it is -- a short text ("longtext": in `rows` only, never a code or a
// feature) -- before the care and last-episode follow-up. The chronic one
// keeps its row in the follow-up table above; the cancer one asks the same two
// questions on its own, for that cancer only.
const OTHER_CONDITION_NAME_MAX_LENGTH = 50;
const otherChronicNameQuestion = {
  id: "chronic_other_name", module: "history", type: "longtext", required: true, maxLength: OTHER_CONDITION_NAME_MAX_LENGTH,
  dropWhenInapplicable: true,
  title: "您勾選的「其他慢性疾病」是什麼疾病？", titleEn: "Which disease is the \"other chronic disease\" you selected?",
  note: "請填寫疾病名稱；有多項請用頓號（、）分開。", noteEn: "Enter the name of the disease; separate several with commas.",
  placeholder: "請填寫疾病名稱", placeholderEn: "Name of the disease",
  field: "medical_history.chronic_other_name",
  appliesIf: () => hasSelected("medical_history.chronic_conditions", "其他慢性疾病")
};
const isOtherPersonalCancer = () => isPersonalCancerYes(getAnswerValue(answers, "medical_history.personal_cancer_history"))
  && hasSelected("medical_history.personal_cancer_types", "其他癌種");
const otherCancerQuestions = [
  {
    id: "personal_cancer_other_name", module: "history", type: "longtext", required: true, maxLength: OTHER_CONDITION_NAME_MAX_LENGTH,
    dropWhenInapplicable: true,
    title: "您勾選的「其他癌種」是什麼癌症？", titleEn: "Which cancer is the \"other cancer type\" you selected?",
    note: "請填寫癌症名稱；有多項請用頓號（、）分開。", noteEn: "Enter the name of the cancer; separate several with commas.",
    placeholder: "請填寫癌症名稱", placeholderEn: "Name of the cancer",
    field: "medical_history.personal_cancer_other_name", appliesIf: isOtherPersonalCancer
  },
  {
    id: "personal_cancer_other_care", module: "history", type: "single", required: true, dropWhenInapplicable: true,
    title: "您勾選的「其他癌種」：是否已就診？", titleEn: "The \"other cancer type\" you selected: have you seen a doctor for it?",
    field: "medical_history.personal_cancer_other.care", options: chronicCareOptions, appliesIf: isOtherPersonalCancer
  },
  {
    id: "personal_cancer_other_last_episode", module: "history", type: "single", required: true, dropWhenInapplicable: true,
    title: "您勾選的「其他癌種」：最近一次發病距今多久？", titleEn: "The \"other cancer type\" you selected: how long ago was the last episode?",
    note: "「最近一次發病」指最近一次症狀明顯或需要就醫處理的時間；不記得請選「不確定」。",
    noteEn: "\"Last episode\" means the most recent time symptoms were noticeable or needed medical care; choose \"Not sure\" if you do not remember.",
    field: "medical_history.personal_cancer_other.last_episode", options: chronicLastEpisodeOptions, appliesIf: isOtherPersonalCancer
  }
];

// Set at startup from /api/session/delivery: true only for a session from a
// research-intake entrance (INSTITUTION_REPORT_RECIPIENTS, "staffDiagnosis":
// true). The browser cannot switch it on in a way that counts: the server
// accepts the staff page's medical record number and hospital only from such
// an entrance, and requires them there (lib/report-recipients.js).
let researchIntakeEntrance = false;
const isResearchIntakeEntrance = () => researchIntakeEntrance;

// An entrance whose institution carries "collectNationalId": true (2026-11-30,
// 雙和). Independent of researchIntakeEntrance: either, both or neither.
let collectNationalIdEntrance = false;
const isNationalIdEntrance = () => collectNationalIdEntrance;
const NATIONAL_ID_MAX_LENGTH = 20;

// The research staff's page at a research-intake entrance (v19.17,
// 2026-11-23): the participant's name, medical record number and hospital, so
// the diagnosis can be filled in later from the medical record. All three are
// direct identifiers: they live in the contact data with the email
// (contact_row), never in `rows`, answer_code_rows or any feature row. The
// name replaces the participant's own name question at this entrance
// (getParticipantFullName).
const STAFF_MEDICAL_RECORD_NUMBER_MAX_LENGTH = 30;
const STAFF_HOSPITAL_MAX_LENGTH = 50;
const staffIdentityQuestions = [
  {
    id: "staff_patient_name", module: "staff", type: "name", required: true, excludeFromCanonicalContract: true,
    title: "【收案人員填寫】受試者姓名", titleEn: "[Research staff] Participant's name",
    note: "以下由收案人員填寫：受試者請到此停止，將裝置交給收案人員。姓名、病歷號碼與醫院會與 Email 一起存放於限制權限的聯絡資料，與研究資料分開，不會作為模型特徵。",
    noteEn: "To be completed by research staff: participants, please stop here and hand the device to the staff. The name, medical record number and hospital are kept with the email in the restricted contact data, apart from the research data, and are never used as model features.",
    placeholder: "請輸入受試者姓名", placeholderEn: "Participant's full name",
    field: "contact.staff_full_name", appliesIf: isResearchIntakeEntrance
  },
  {
    id: "staff_medical_record_number", module: "staff", type: "shorttext", required: true, excludeFromCanonicalContract: true,
    maxLength: STAFF_MEDICAL_RECORD_NUMBER_MAX_LENGTH,
    title: "【收案人員填寫】病歷號碼", titleEn: "[Research staff] Medical record number",
    note: "請依醫院病歷系統填寫。", noteEn: "As recorded in the hospital's medical record system.",
    placeholder: "請輸入病歷號碼", placeholderEn: "Medical record number",
    field: "contact.medical_record_number", appliesIf: isResearchIntakeEntrance
  },
  {
    id: "staff_hospital", module: "staff", type: "shorttext", required: true, excludeFromCanonicalContract: true,
    maxLength: STAFF_HOSPITAL_MAX_LENGTH,
    title: "【收案人員填寫】醫院", titleEn: "[Research staff] Hospital",
    note: "請填寫病歷所屬醫院的名稱。", noteEn: "The hospital that holds this medical record.",
    placeholder: "請輸入醫院名稱", placeholderEn: "Hospital name",
    field: "contact.hospital", appliesIf: isResearchIntakeEntrance
  }
];

const questions = [
  {
    id: "consent_acknowledgement",
    module: "consent",
    type: "multi",
    required: true,
    title: "在開始填寫前，請確認您已閱讀並同意以下事項",
    note: "請先閱讀個人資料告知與服務說明，再完成下方三項確認。",
    field: "consent.acknowledgement",
    options: consentOptions,
    minSelected: 3
  },
  { id: "full_name", module: "basic", type: "name", required: true, excludeFromCanonicalContract: true, title: "請填寫受試者姓名", note: "姓名僅用於診所辨識受試者與製作報告，會與 Email 一起存放於限制權限的聯絡資料表，並與醫療資料分開，不會作為模型特徵或研究資料。", field: "contact.full_name", placeholder: "請輸入姓名", appliesIf: () => !researchIntakeEntrance },
  // Only where the institution asked for it, and the server refuses it from
  // anywhere else (lib/report-recipients.js, nationalIdProblems). Deliberately
  // not 身分證字號 alone: the entrance that wants this also sees patients who
  // hold no 國民身分證, which is why 馬紹爾群島 and 印度 joined the country
  // question in the same change.
  {
    id: "national_id", module: "basic", type: "shorttext", required: true, excludeFromCanonicalContract: true,
    maxLength: NATIONAL_ID_MAX_LENGTH,
    title: "身分證字號（外籍請填居留證或護照號碼）",
    titleEn: "National ID number (non-nationals: resident certificate or passport number)",
    note: "本欄由院方與病歷核對使用，會與姓名、Email 一起存放於限制權限的聯絡資料，與醫療及研究資料分開，不會作為模型特徵或研究資料。",
    noteEn: "Used by the hospital to match this questionnaire to your medical record. It is kept with your name and email in the restricted contact data, apart from the medical and research data, and is never used as a model feature or in research.",
    placeholder: "例如 A123456789", placeholderEn: "For example A123456789",
    field: "contact.national_id", appliesIf: isNationalIdEntrance
  },
  { id: "birth_year", module: "basic", type: "number", required: true, title: "您的出生年（西元）", note: "請輸入 4 位數西元年，例如 1980。", field: "demographics.birth_year", placeholder: "輸入您的答案" },
  { id: "height_cm", module: "basic", type: "number", required: true, title: "身高（公分）", note: "請輸入目前身高。", field: "demographics.height_cm", placeholder: "例如 165" },
  { id: "weight_kg", module: "basic", type: "number", required: true, title: "體重（公斤）", note: "請輸入目前體重。", field: "demographics.weight_kg", placeholder: "例如 60" },
  { id: "sex", module: "basic", type: "single", required: true, title: "您的性別？", note: "系統會依您的選擇顯示適用題目。", field: "demographics.sex", options: ["男性", "女性"] },
  { id: "country", module: "basic", type: "single", renderAs: "dropdown", required: true, title: "您目前居住的國家／地區？", titleEn: "Which country/region do you currently live in?", note: "請選擇最符合您目前居住地的選項。", noteEn: "Select the option that best matches where you currently live.", field: "demographics.country", options: ["臺灣", "香港", "中國", "美國", "日本", "加拿大", "馬來西亞", "越南", "馬紹爾群島", "印度"] },
  { id: "race", module: "basic", type: "single", required: true, excludeFromCanonicalContract: true, title: "您認為自己屬於哪一個人種？", note: "請選擇最符合您的選項；若不希望提供，可選擇不回答。", field: "demographics.race", options: ["亞洲裔", "白人", "黑人或非洲裔", "其他族群", "選擇不回答"] },
  { id: "weight_change", module: "basic", type: "single", required: true, title: "近半年內，您的體重是否明顯「下降」？（超過體重5%）", note: "若不確定，請選不確定。", field: "demographics.weight_change_over_5_percent", options: ["是", "否", "不確定"] },
  { id: "exercise_time", module: "basic", type: "single", required: true, title: "每週運動時間", note: "請選擇最接近您一般狀況的選項。", field: "lifestyle.weekly_exercise_time", options: ["幾乎不運動", "30-60 分鐘", "1-2 小時", "多於 2 小時"] },

  ...symptomQuestionsWithInlineFollowUps,

  { id: "constipation", module: "symptoms", type: "single", required: true, displayInComposite: true, title: "最近 6 個月內，您是否曾有便秘，例如排便困難或排便次數減少？", titleEn: "During the past 6 months, have you had constipation, such as difficulty passing stool or fewer bowel movements?", note: "已併入腸道與下腹部症狀題組。", noteEn: "This item is included in the bowel and lower abdominal symptom group.", field: "rule_inputs.symptom_constipation", ruleField: "symptom_constipation", options: ["是", "否", "不確定"] },
  // Three bowel symptoms the rule layer scores separately (B-76, B-77,
  // B-79-B-81). Shown as checkboxes in the bowel group and kept as rule-input
  // questions for the same reason constipation is: an ordinary group option
  // would have added three columns to the 84-column symptom vector the model
  // reads, and the model takes a fixed feature set.
  { id: "diarrhea", module: "symptoms", type: "single", required: true, displayInComposite: true, title: "最近 6 個月內，您是否經常腹瀉（稀便或水便，持續或反覆）？", titleEn: "During the past 6 months, have you often had diarrhea with loose or watery stools, persistent or recurrent?", note: "已併入腸道與下腹部症狀題組。", noteEn: "This item is included in the bowel and lower abdominal symptom group.", field: "rule_inputs.symptom_diarrhea", ruleField: "symptom_diarrhea", options: ["是", "否", "不確定"] },
  { id: "stool_frequency_increased", module: "symptoms", type: "single", required: true, displayInComposite: true, title: "最近 6 個月內，您的排便次數是否明顯增加？", titleEn: "During the past 6 months, has the number of bowel movements you have clearly increased?", note: "已併入腸道與下腹部症狀題組。", noteEn: "This item is included in the bowel and lower abdominal symptom group.", field: "rule_inputs.symptom_stool_frequency_increased", ruleField: "symptom_stool_frequency_increased", options: ["是", "否", "不確定"] },
  { id: "bowel_urgency", module: "symptoms", type: "single", required: true, displayInComposite: true, title: "最近 6 個月內，您是否曾突然很想排便、難以忍住？", titleEn: "During the past 6 months, have you had a sudden urgent need to have a bowel movement that was hard to hold?", note: "已併入腸道與下腹部症狀題組。", noteEn: "This item is included in the bowel and lower abdominal symptom group.", field: "rule_inputs.symptom_bowel_urgency", ruleField: "symptom_bowel_urgency", options: ["是", "否", "不確定"] },
  // Sits with constipation, the other question answered through a symptom
  // group's extraOptions rather than on its own screen.
  mastalgiaQuestion,

  { id: "menarche_age", module: "female", type: "single", required: true, title: "初經（第一次月經）來潮年齡", note: "若不確定，可使用下方不確定選項。", field: "female_health.menarche_age", options: ["12 歲以前（含 12 歲）", "13 歲以後（含 13 歲）"], appliesIf: (answers) => getAnswerValue(answers, "demographics.sex") === "女性" },
  { id: "menopause_status", module: "female", type: "single", required: true, title: "目前停經（更年期）狀態", note: "請選擇最接近目前狀況的選項。", field: "female_health.menopause_status", options: ["尚未停經（仍有月經）", "已停經（55 歲或以前停經）", "已停經（55 歲或以後停經）", "已切除子宮或卵巢"], appliesIf: (answers) => getAnswerValue(answers, "demographics.sex") === "女性" },
  { id: "first_pregnancy_age", module: "female", type: "single", required: false, title: "第一胎懷孕年齡", note: "若未曾懷孕可選從未懷孕。", field: "female_health.first_pregnancy_age", options: ["從未懷孕", "20 歲以下", "20-30 歲", "31-35 歲", "36 歲以上"], appliesIf: (answers) => getAnswerValue(answers, "demographics.sex") === "女性" },
  { id: "breastfeeding", module: "female", type: "single", required: true, title: "產後是否曾哺餵母乳？若有，哺乳時間多長？", note: "若尚未生產，此題請選不適用。", field: "female_health.breastfeeding_history", options: ["從未哺乳", "有哺乳，但少於 6 個月", "有哺乳，超過 6 個月（含 6 個月）", "尚未生產，此題不適用"], appliesIf: (answers) => getAnswerValue(answers, "demographics.sex") === "女性" },
  { id: "pap_smear", module: "female", type: "single", required: true, title: "是否曾做過子宮頸抹片檢查？結果如何？", note: "此題用於子宮頸相關風險因子整理。", field: "female_health.pap_smear_history", options: ["是，歷次結果均正常", "是，曾有異常報告（如 CIN、HPV 陽性等）", "否，從未做過"], appliesIf: (answers) => getAnswerValue(answers, "demographics.sex") === "女性" },
  { id: "pap_smear_timing", module: "female", type: "single", required: true, title: "您最近一次子宮頸抹片檢查是在什麼時候？", titleEn: "When was your most recent Pap smear?", note: "請選擇最接近的時間；若不記得可直接選不記得。", noteEn: "Choose the closest timeframe. Select “I do not remember” if you are unsure.", field: "rule_inputs.screen_pap_overdue_or_out_of_range", ruleField: "screen_pap_overdue_or_out_of_range", options: ["3 年內", "3 年以上", "從未做過", "不記得"], appliesIf: () => getAnswerValue(answers, "demographics.sex") === "女性" && calculateAge() >= 18 },
  { id: "hormone_medication", module: "female", type: "single", required: true, title: "過去是否曾使用賀爾蒙藥物？", note: "包含避孕藥、更年期賀爾蒙補充療法 HRT 等。", field: "female_health.hormone_medication", options: ["是，使用超過 1 年", "是，使用不到 1 年", "否，從未使用"], appliesIf: (answers) => getAnswerValue(answers, "demographics.sex") === "女性" },
  { id: "benign_gynae_disease", module: "female", type: "single", required: true, title: "醫師是否曾診斷您有子宮肌瘤、卵巢囊腫、子宮內膜異位或其他婦科良性疾病？", titleEn: "Has a clinician ever diagnosed you with uterine fibroids, an ovarian cyst, endometriosis, or another benign gynecological condition?", note: "請依醫療人員曾告知的診斷回答。", noteEn: "Answer based on a diagnosis previously given by a healthcare professional.", field: "rule_inputs.hx_benign_gynae_disease", ruleField: "hx_benign_gynae_disease", options: ["是，曾由醫師診斷", "否", "不確定"], appliesIf: () => getAnswerValue(answers, "demographics.sex") === "女性" },

  { id: "smoking_ever", module: "exposure", type: "single", required: true, title: "是否有抽菸習慣（現在或過去）？", note: "請選擇最接近您狀況的選項。", field: "exposure.smoking_ever", options: ["是", "否"] },
  { id: "smoking_quit", module: "exposure", type: "single", required: false, title: "若有抽菸習慣，是否已戒菸？", note: "承上題，若選是請補充目前狀態。", field: "exposure.smoking_quit_status", options: ["是，已戒菸", "否，仍在抽菸"], appliesIf: (answers) => getAnswerValue(answers, "exposure.smoking_ever") === "是" },
  { id: "secondhand_smoke", module: "exposure", type: "single", required: true, title: "是否長期處在二手菸的生活或工作環境？", note: "例如同住者、工作場域或長期固定暴露。", field: "exposure.secondhand_smoke", options: ["是", "否"] },
  { id: "betel_nut", module: "exposure", type: "single", required: true, title: "是否有嚼檳榔習慣（現在或過去）？", note: "此題用於頭頸癌等相關風險因子。", field: "exposure.betel_nut_ever", options: ["是", "否"] },
  { id: "cooking_fume", module: "exposure", type: "single", required: true, title: "工作或生活環境是否經常接觸油煙？", note: "例如廚師、長期在廚房烹飪。", field: "exposure.cooking_fume", options: ["是", "否"] },
  { id: "cooking_frequency", module: "exposure", type: "single", required: false, title: "每週平均烹調次數", note: "若很少烹調，請選少於一次。", field: "exposure.weekly_cooking_frequency", options: ["少於一次", "每週 1-3 次", "每週 4-6 次", "每週 6 次以上"] },
  { id: "air_pollution", module: "exposure", type: "single", required: true, title: "工作或生活是否長期暴露在空氣污染環境？", note: "例如工廠、交通繁忙區域。", field: "exposure.air_pollution", options: ["是", "否"] },
  { id: "radiation", module: "exposure", type: "single", required: true, title: "工作或生活是否常接觸輻射？", note: "例如放射科人員。", field: "exposure.radiation_exposure", options: ["是", "否"] },

  { id: "mental_frequency_matrix", module: "mental", type: "matrix", required: true, isComposite: true, title: "過去一個月的情緒與睡眠頻率", titleEn: "Emotional wellbeing and sleep frequency in the past month", note: "請為每一列選擇每週最接近的頻率；本題僅作為健康風險因子整理，不是心理診斷。", noteEn: "Select the closest weekly frequency for every row. This is used only to organize health risk factors and is not a mental health diagnosis.", rowQuestionIds: ["stress", "sleep_problem", "low_mood"] },
  { id: "stress", module: "mental", type: "single", required: true, displayInComposite: true, matrixLabel: "感到緊張或焦慮", matrixLabelEn: "Feeling tense or anxious", title: "過去一個月，每週感到緊張或焦慮的頻率", note: "請以最近一個月的一般狀況回答。", field: "mental_health.weekly_stress_frequency", options: ["不到 1 天", "2-3 天", "4-5 天", "幾乎每天"] },
  { id: "sleep_problem", module: "mental", type: "single", required: true, displayInComposite: true, matrixLabel: "睡不好或失眠", matrixLabelEn: "Poor sleep or insomnia", title: "過去一個月，每週睡不好或失眠的頻率", note: "請以最近一個月的一般狀況回答。", field: "mental_health.weekly_sleep_problem_frequency", options: ["不到 1 天", "2-3 天", "4-5 天", "幾乎每天"] },
  { id: "low_mood", module: "mental", type: "single", required: true, displayInComposite: true, matrixLabel: "情緒低落或憂鬱", matrixLabelEn: "Feeling low or depressed", title: "過去一個月，每週情緒低落或憂鬱的頻率", note: "此題僅作為健康風險因子整理，不是心理診斷。", field: "mental_health.weekly_low_mood_frequency", options: ["不到 1 天", "2-3 天", "4-5 天", "幾乎每天"] },

  { id: "psych_rumination", module: "mental", type: "single", required: true, title: "過去一個月，我會反覆回想已經發生的事，想著當時應該怎麼說或怎麼做才對。", note: "請以最近一個月的一般狀況回答。本題僅作為健康風險因子整理，不是心理診斷。", field: "mental_health.psych_rumination", options: psychFrequencyOptions },
  { id: "psych_social_support", module: "mental", type: "single", required: true, title: "當我遇到困難或需要幫助時，身邊有人可以依靠。", note: "請依您平常的實際狀況回答。本題僅作為健康風險因子整理，不是心理診斷。", field: "mental_health.psych_social_support", options: psychFrequencyOptions },
  { id: "psych_neuroticism_informant", module: "mental", type: "single", required: true, title: "身邊的人（家人、朋友、同事）曾說過我容易緊張、想太多，或太容易受影響。", note: "請依他人曾對您說過的話回答，不是您對自己的評價。本題僅作為健康風險因子整理，不是心理診斷。", field: "mental_health.psych_neuroticism_informant", options: psychFrequencyOptions },

  { id: "diet_type", module: "diet", type: "single", required: true, title: "以下哪一項最接近您平常的飲食方式？", note: "請依長期飲食型態選擇一項。若主要吃蔬食但仍會吃肉類或海鮮，請選「蔬食為主」。", field: "diet.current_diet_type", options: ["一般飲食（平常會吃肉類或海鮮）", "蔬食為主（主要吃植物性食物，但仍會吃肉類或海鮮）", "魚素（不吃肉類，但會吃魚類或海鮮）", "蛋奶素（不吃肉類及海鮮，但會吃蛋或乳製品）", "全素（不吃肉類、海鮮、蛋及乳製品）"] },
  { id: "diet_frequency_matrix", module: "diet", type: "diet-matrix", required: true, isComposite: true, title: "過去三個月的飲食頻率", titleEn: "Diet frequency during the past three months", note: "各項目預設為未達標示頻率；請將符合日常狀況的項目改選為「達到頻率」，再儲存並繼續。", noteEn: "Items default to below the stated frequency. Change the items that match your usual habits to “Meets frequency,” then save and continue.", rowQuestionIds: ["meat_processed_foods", "sugar_fat_foods", "plant_dairy_habits", "beverage_habits"] },
  { id: "meat_processed_foods", module: "diet", type: "multi", required: true, displayInComposite: true, title: "肉類、加工及高溫烹調食物", note: "請依過去三個月的一般飲食狀況作答。", field: "diet.meat_processed_foods", noneOption: "以上皆未達每週 3 次", options: ["紅肉（牛、羊、豬等；平均每週至少 3 次）", "燒烤或油炸食品（平均每週至少 3 次）", "醃漬或鹽漬食品（例如泡菜、鹹魚；平均每週至少 3 次）", "加工肉品（例如香腸、火腿、培根；平均每週至少 3 次）", "以上皆未達每週 3 次"] },
  { id: "sugar_fat_foods", module: "diet", type: "multi", required: true, displayInComposite: true, title: "高糖與高脂食物", note: "請依過去三個月的一般飲食狀況作答。", field: "diet.sugar_fat_foods", noneOption: "以上皆未達每週 3 次", options: ["甜食或高糖零食（平均每週至少 3 次）", "含糖飲料（平均每週至少 3 次）", "高脂肪食物（例如速食、肥肉；平均每週至少 3 次）", "以上皆未達每週 3 次"] },
  { id: "plant_dairy_habits", module: "diet", type: "multi", required: true, displayInComposite: true, title: "蔬果、豆類與乳製品", note: "請依過去三個月的一般飲食狀況作答。", field: "diet.plant_dairy_habits", noneOption: "以上皆無", options: ["每天攝取蔬菜或水果", "豆類或豆製品每週至少 3 次", "每天飲用至少一杯 240 ml 牛奶", "其他乳製品每週至少 3 次（例如優格、起司）", "益生菌食品或補充品每週至少 3 次（例如標示含活菌的優格、發酵乳或乳酸菌飲品，以及益生菌粉包、膠囊）", "以上皆無"] },
  { id: "beverage_habits", module: "diet", type: "multi", required: true, displayInComposite: true, title: "飲品習慣", note: "請依過去三個月的一般飲食狀況作答。", field: "diet.beverage_habits", noneOption: "以上皆無", options: ["飲酒（每週至少一次）", "咖啡（每週至少 3 次）", "茶（每週至少 3 次）", "以上皆無"] },

  { id: "personal_cancer", module: "history", type: "single", required: true, title: "您目前是否正在罹患癌症，或過去曾被診斷為癌症？", note: "請依照目前或過去是否曾被醫療人員診斷為癌症回答。", field: "medical_history.personal_cancer_history", options: ["是，目前正在治療或追蹤中", "是，過去曾被診斷，目前已完成治療或追蹤", "否，未曾被診斷為癌症"] },
  { id: "personal_cancer_types", module: "history", type: "multi", required: true, title: "目前或過去曾被診斷的癌別為何？", note: "可複選；若不確定癌別，請選其他癌種。", field: "medical_history.personal_cancer_types", options: cancerOptions, appliesIf: (answers) => isPersonalCancerYes(getAnswerValue(answers, "medical_history.personal_cancer_history")) },
  ...otherCancerQuestions,
  { id: "chronic_conditions", module: "history", type: "multi", required: true, title: "是否有以下慢性疾病？", note: "可複選；若無相關病史可選以上皆無。", field: "medical_history.chronic_conditions", options: ["高血壓", "糖尿病／高血糖", "高血脂／高膽固醇", "肝病（B 型肝炎／C 型肝炎／肝硬化）", "胃食道逆流", "心臟病／心律不整", "甲狀腺疾病", "氣喘／慢性肺阻塞（COPD）", "痛風／高尿酸", "關節炎（含類風濕性）", "憂鬱症／焦慮症", "中風病史", "腎臟病／洗腎", "自體免疫疾病（乾燥症、紅斑性狼瘡等）", "以上皆無", "其他慢性疾病"] },
  { id: "liver_disease_etiology", module: "history", type: "multi", required: true, title: "您曾被診斷的肝病種類為何？", titleEn: "Which liver condition were you diagnosed with?", note: "可複選；請依醫療人員告知的診斷回答。", noteEn: "Select all that apply based on diagnoses given by a healthcare professional.", field: "medical_history.liver_disease_etiology", noneOption: "不確定肝病種類", options: liverEtiologyOptions, appliesIf: () => hasSelected("medical_history.chronic_conditions", "肝病") },
  otherChronicNameQuestion,
  ...chronicFollowUpQuestions,
  { id: "vnext_diagnosed_conditions", module: "history", type: "multi", required: true, title: "是否曾有以下經醫療人員確認的病史或事件？", titleEn: "Have you had any of the following clinician-confirmed conditions or events?", note: "可複選。骨折依最近 12 個月回答，其餘依是否曾被醫療人員診斷回答。", noteEn: "Select all that apply. For fracture, consider the past 12 months; for the others, report whether a clinician has ever diagnosed the condition.", field: "medical_history.vnext_diagnosed_conditions", noneOption: symptomNoneOption, unknownOption: symptomUnknownOption, options: [...vnextHistoryFeatureDefinitions.map(([label]) => label), symptomNoneOption, symptomUnknownOption] },
  // Sits after vnext_diagnosed_conditions, which asks about chronic pancreatitis.
  ...acutePancreatitisQuestions,
  { id: "orchitis_epididymitis", module: "history", type: "single", required: true, title: "醫師是否曾診斷您有睪丸炎或副睪炎？", titleEn: "Has a clinician ever diagnosed you with orchitis or epididymitis?", note: "請依醫療人員曾告知的診斷回答。", noteEn: "Answer based on a diagnosis previously given by a healthcare professional.", field: "rule_inputs.dx_orchitis_epididymitis", ruleField: "dx_orchitis_epididymitis", options: ["是，曾由醫師診斷", "否", "不確定"], appliesIf: () => getAnswerValue(answers, "demographics.sex") === "男性" },
  // Rule B-87 (鼻咽癌) scores an untreated nasal polyp, so "has one" is not the
  // question the rule asks -- whether it was dealt with is. Three answers, not
  // two, for that reason.
  { id: "nasal_polyp", module: "history", type: "single", required: true, title: "醫師是否曾告訴您有鼻息肉？目前處理狀況是？", titleEn: "Has a clinician ever told you that you have a nasal polyp, and was it treated?", note: "請依醫療人員曾告知的診斷回答。", noteEn: "Answer based on a diagnosis previously given by a healthcare professional.", field: "rule_inputs.nasal_polyp_untreated", ruleField: "nasal_polyp_untreated", options: ["是，但尚未治療", "是，已接受治療", "否", "不確定"] },
  { id: "psa_history", module: "history", type: "single", required: true, title: "您過去是否做過 PSA（攝護腺特異抗原）檢查？結果是否曾被告知偏高？", titleEn: "Have you previously had a PSA (prostate-specific antigen) test, and were you told that the result was elevated?", note: "本題只詢問既往檢查紀錄，不要求您另外接受抽血檢查。", noteEn: "This asks only about a previous test result and does not ask you to undergo a new blood test.", field: "rule_inputs.screen_psa_elevated", ruleField: "screen_psa_elevated", options: ["做過且曾被告知偏高", "做過且結果正常", "沒做過", "不記得"], appliesIf: () => getAnswerValue(answers, "demographics.sex") === "男性" && calculateAge() >= 50 },
  { id: "family_cancer", module: "history", type: "single", required: true, title: "家族成員（一等親內）是否有癌症史？", note: "一等親包含父母、兄弟姊妹、子女。", field: "family_history.has_cancer_history", options: ["是", "否", "不清楚"] },
  { id: "family_self_types", module: "history", type: "multi", required: false, title: "承上題，若有家族成員（一等親內）癌症史，請列出是什麼癌症？", note: "可複選。", field: "family_history.cancer_types_self_side", options: cancerOptions, appliesIf: (answers) => getAnswerValue(answers, "family_history.has_cancer_history") === "是" },
  // Asked only for lung and liver, and only when that cancer was selected,
  // because those are the two rules whose evidence is relationship-specific:
  // B-89 is a sibling's lung cancer and B-90 is a mother's liver cancer. A
  // general "which relatives had cancer" question would not answer either --
  // it cannot pair a relative with a cancer, so a household with a sibling's
  // breast cancer and a parent's lung cancer would satisfy B-89 falsely.
  { id: "family_lung_relatives", module: "history", type: "multi", required: true, title: "罹患肺癌的一等親是哪一位？", titleEn: "Which first-degree relative had lung cancer?", note: "可複選。研究中，兄弟姊妹罹患肺癌與本人風險的關聯最明確，因此需要分辨是哪一位。", noteEn: "Select all that apply. A sibling's lung cancer has the clearest link to personal risk, which is why the relationship is asked.", field: "rule_inputs.family_cancer_history_lung_sibling", ruleField: "family_cancer_history_lung_sibling", noneOption: symptomUnknownOption, options: ["父親", "母親", "兄弟姊妹", "子女", symptomUnknownOption], appliesIf: () => hasSelected("family_history.cancer_types_self_side", "肺癌") },
  { id: "family_liver_relatives", module: "history", type: "multi", required: true, title: "罹患肝癌的一等親是哪一位？", titleEn: "Which first-degree relative had liver cancer?", note: "可複選。研究中，母親罹患肝癌與本人風險的關聯最明確，因此需要分辨是哪一位。", noteEn: "Select all that apply. A mother's liver cancer has the clearest link to personal risk, which is why the relationship is asked.", field: "rule_inputs.family_cancer_history_liver_mother", ruleField: "family_cancer_history_liver_mother", noneOption: symptomUnknownOption, options: ["父親", "母親", "兄弟姊妹", "子女", symptomUnknownOption], appliesIf: () => hasSelected("family_history.cancer_types_self_side", "肝癌") },

  { id: "email", module: "contact", type: "email", required: true, title: "請填寫您的 Email", note: "結果報告將寄送至此 Email。", field: "contact.email", placeholder: "name@example.com" },

  ...staffIdentityQuestions
];

const i18n = {
  en: {
    ui: {
      // Not a literal rendering of the Chinese title: "AI Ten-Cancer Health
      // Risk Factor Assessment" does not read as English, and this is the
      // name the product is already sold under everywhere else the customer
      // meets it -- the store listing, the ai-cancer-risk.eg-bio.com domain,
      // and the report PDF. Someone who has just paid for "AI Cancer Risk
      // Assessment" should not land on a page calling itself something else.
      // The Chinese title is unchanged; the deliberately hedged "risk factor"
      // framing still runs through the subtitle, trust badges and disclaimer
      // directly below this, and through the consent items.
      appTitle: "AI Cancer Risk Assessment",
      heroTitle: "AI Cancer Risk Assessment",
      heroSubtitle: "Complete an 8-12 minute guided health exploration to understand your cancer-related risk factor profile.",
      trust1: "Personalized factor summary",
      trust2: "Submit only after review",
      trust3: "Bilingual email report",
      start: "Start Assessment",
      disclaimer: enShortServiceNote,
      serviceInfo: "View full service information",
      validationBadge: "Internal research validation",
      validationTitle: "How was the model evaluated?",
      validationIntro: "The summary below presents the current model's internal research validation and assessment framework.",
      validationPerformanceLabel: "Research performance",
      validationEvidenceLabel: "Research foundation",
      validationScopeLabel: "Assessment framework",
      metricAucNote: "Risk ranking and discrimination ability",
      metricSensitivity: "Sensitivity",
      metricSensitivityNote: "Ability to reduce missed cases under the selected setting",
      trainingDatasetLabel: "training records",
      trainingDatasetNote: "Covering ten cancer types and healthy controls",
      modelTrainingLabel: "validation runs",
      modelTrainingNote: "Repeated evaluation of model performance and stability",
      modelValidationLabel: "random forest models",
      modelValidationNote: "1 Pan-Cancer plus 10 cancer-specific models",
      assessmentItemLabel: "Assessment items",
      modelFeatureLabel: "Model features",
      imbalanceCorrectionLabel: "Class imbalance correction",
      validationNote: "This is a summary of model development and validation using internal research data. It is not an individual's probability of developing cancer or the accuracy of each personal report.",
      validationInfo: "Learn about model validation",
      currentSection: "Current Section",
      quick: "Quick Options",
      text: "Text Answer",
      voice: "Voice Answer (In progress)",
      back: "Back",
      uncertain: "Not sure how to answer",
      selectPlaceholder: "Please select",
      guideIntro: "I will guide you through a few simple questions to organize lifestyle habits, family history, and health status related to cancer risk.",
      guideDefault: "Previous question completed. Please answer based on your closest everyday situation.",
      lifestyle: "Lifestyle",
      familyHistory: "Family History",
      bodyStatus: "Body Status",
      progress: "Health exploration progress",
      questionCount: "Question",
      of: "of",
      saveContinue: "Save and Continue",
      submitReview: "Confirm and Submit",
      voiceUnavailable: "Voice answer is in progress. Please use text answer for now.",
      aiTypePrompt: "After you type, I will immediately organize the key points of your physical symptoms and ask one follow-up question if needed.",
      aiSummaryReady: "I have organized your information",
      aiSummaryDraft: "I am organizing your current information",
      aiShortText: "The text is still brief. Please add the main discomfort if applicable.",
      aiDisclaimer: "This only helps organize what you entered. It is not a medical diagnosis.",
      confirmTitle: "Please Review Your Answers",
      confirmSection: "Data Review",
      confirmSummary: "Your answers have not been submitted yet. Please review all answers and press the final submit button.",
      confirmGuide: "This is the final review step. Your information will be submitted only after you confirm all answers and press the button below.",
      confirmPendingTitle: "Not submitted yet",
      confirmPendingBody: "Please review every answer on this page. After you confirm the content is correct, press the button at the bottom to submit your information.",
      submitFinal: "I have reviewed all answers. Submit now",
      completedSection: "Completed",
      completedSummary: "Thank you for your response.",
      completedGuide: "Your answers have been submitted. Please check the email address you provided.",
      completedTitle: "Thank you for completing the assessment",
      completedNote: "This health exploration is complete. Your results have been sent to",
      completedInbox: "Please check your inbox and spam folder.",
      completedServiceInfo: "About the report and service limitations",
      required: "Please enter your answer. If you have had no physical discomfort in the past three months, please enter \"None\".",
      invalidEmail: "Please enter a valid email address.",
      numberRequired: "Please enter a number, or use \"Not sure how to answer\".",
      multiRequired: "Please select at least one option, or use \"Not sure how to answer\".",
      consentRequired: "Please select all three confirmation statements before continuing.",
      consentStepsTitle: "How to complete this page",
      consentStep1: "Scroll through the whole notice inside the box below",
      consentStep2: "Press the button once it unlocks",
      consentStep3: "Select all three confirmation items",
      consentKeepReading: "Keep reading",
      consentReadProgress: "Reading progress",
      consentReadPercent: "{percent}% read",
      consentOptionsLocked: "The three confirmation items are locked. Scroll to the end inside the notice box above, then press the button below it.",
      consentOptionsReady: "Now select all three confirmation items below.",
      consentScrollPrompt: "Scroll to the bottom to finish reading and unlock this button.",
      consentScrollReady: "You have reached the end. Press the button to continue.",
      consentUnlock: "I have read this notice. Let me select the consent items",
      consentUnlocked: "Consent items are now available",
      consentContinue: "All three items are selected. Continue",
      none: "None",
      notFilled: "Not answered"
    },
    modules: {
      consent: ["Informed Consent", "Review privacy notice and non-diagnostic nature."],
      basic: ["Basic Information", "Collect the participant name, age, height, weight, exercise, sex, and race."],
      symptoms: ["Recent Symptoms", "Review symptoms by body system. General questions use the past 3 months, while v19.4 follow-ups explicitly use the past 6 months."],
      female: ["Female Health Information", "Questions on menstruation, pregnancy, breastfeeding, Pap smear, and hormone use."],
      exposure: ["Tobacco and Environmental Exposure", "Record smoking, secondhand smoke, cooking fumes, air pollution, and radiation exposure."],
      mental: ["Mental Health", "Record recent stress, sleep, and low mood frequency."],
      diet: ["Dietary Habits", "Review dietary pattern, meat and processed foods, high-sugar and high-fat foods, plant foods, dairy, and beverages."],
      history: ["Medical and Family History", "Confirm personal cancer history, chronic diseases, and family cancer history."],
      contact: ["Contact Information", "Enter the email address for the report."],
      staff: ["Research staff", "Participant's name, medical record number and hospital, entered by the research staff."],
      confirm: ["Data Review", "Please review your answers before submission."],
      result: ["Completed", "Thank you for your response."]
    },
    feedback: {
      consent: "Informed consent completed. Next, we will organize basic information.",
      basic: "Basic information completed. Next, we will review your recent physical symptoms.",
      symptoms: "Recent symptom review completed. Next, we will continue with other health information.",
      female: "Female health information completed. Next, we will ask about tobacco and environmental exposure.",
      exposure: "Tobacco and environmental exposure completed. Next, we will ask about stress, sleep, and mood.",
      mental: "Mental health completed. Next, we will ask about dietary habits.",
      diet: "Dietary habits completed. Next, we will ask about personal and family medical history.",
      history: "Medical and family history completed. Next, please enter the email address for the report.",
      contact: "Contact information completed. Finally, please review your answers."
    },
    symptom: {
      "最近三個月：無明顯身體不適": "Past three months: no obvious physical discomfort",
      "部位": "Area",
      "狀況": "Symptom",
      "持續時間": "Duration",
      "影響程度": "Impact level",
      "就醫狀態": "Care status",
      "尚未就醫": "Not yet seen a clinician",
      "已就醫或已安排檢查": "Seen a clinician or arranged examination",
      "明顯影響日常": "Clearly affects daily life",
      "輕微或偶發": "Mild or occasional",
      "影響程度未明": "Impact level unclear",
      "頭頸部": "Head or neck",
      "胸部或呼吸道": "Chest or respiratory tract",
      "腹部或腸胃": "Abdomen or gastrointestinal tract",
      "泌尿系統": "Urinary system",
      "乳房": "Breast",
      "皮膚或淋巴": "Skin or lymph nodes",
      "全身狀況": "General condition",
      "疼痛": "Pain",
      "腫塊或硬塊": "Lump or hard mass",
      "出血": "Bleeding",
      "咳嗽或呼吸不適": "Cough or breathing discomfort",
      "腸胃不適": "Gastrointestinal discomfort",
      "體重或食慾改變": "Weight or appetite change",
      "疲倦或睡眠受影響": "Fatigue or sleep affected"
    },
    questions: {
      consent_acknowledgement: ["Before starting, please confirm that you have read and agree to the following items", "Please read the personal data notice and service information before completing the three confirmations below."],
      birth_year: ["Year of birth", "Please enter a 4-digit year, for example 1980.", "Enter your answer"],
      height_cm: ["Height (cm)", "Please enter your current height.", "For example, 165"],
      weight_kg: ["Weight (kg)", "Please enter your current weight.", "For example, 60"],
      weight_change: ["In the past six months, has your weight decreased significantly (more than 5%)?", "If you are unsure, please select not sure."],
      exercise_time: ["Weekly exercise time", "Please select the option closest to your usual situation."],
      sex: ["What is your sex?", "Applicable questions will be shown based on your selection."],
      race: ["Which racial group do you identify with?", "Select the option that best describes you. You may choose not to answer."],
      // 這一列會蓋掉題目物件上的 titleEn／noteEn（渲染時 copy[0] 優先），所以選項一旦增減，
      // 這裡的文字也要跟著改。目前後端只有美國與加拿大的人口基準，其餘選項一律走台灣基準，
      // 且英文報告會在人口尺度風險那一行印出 "(Taiwan baseline)"，故此處明講。
      // 標題刻意與題目物件的 titleEn 逐字相同：contracts/v1/answer-code-manifest.json 的
      // title_en 由這裡產生，改動字面會讓 canonical 合約檔跟著變動，而題目文字本身沒有要改。
      country: ["Which country/region do you currently live in?", "This determines the population baseline used for the population-scale risk figure in your report and which country's screening guidance is cited. It does not affect your AI risk score. Selections other than the United States and Canada use the Taiwan baseline, which the report states explicitly."],
      menarche_age: ["Age at first menstruation", "If unsure, you may use the not sure option."],
      menopause_status: ["Current menopause status", "Please select the option closest to your current situation."],
      first_pregnancy_age: ["Age at first pregnancy", "If you have never been pregnant, select never pregnant."],
      breastfeeding: ["Have you breastfed after childbirth? If yes, for how long?", "If you have not given birth, select not applicable."],
      pap_smear: ["Have you ever had a Pap smear? What was the result?", "This is used to organize cervical cancer-related risk factors."],
      hormone_medication: ["Have you ever used hormone medication?", "Includes contraceptive pills and menopausal hormone replacement therapy (HRT)."],
      smoking_ever: ["Have you ever had a smoking habit (currently or in the past)?", "Please select the option closest to your situation."],
      smoking_quit: ["If you have smoked, have you quit?", "If yes to the previous question, please add your current status."],
      secondhand_smoke: ["Have you been in a long-term secondhand smoke environment at home or work?", "For example, household members, workplace, or regular long-term exposure."],
      betel_nut: ["Have you ever had a betel nut chewing habit (currently or in the past)?", "This is used for head and neck cancer-related risk factors."],
      cooking_fume: ["Are you often exposed to cooking fumes at work or in daily life?", "For example, chefs or long-term cooking in the kitchen."],
      cooking_frequency: ["Average weekly cooking frequency", "If you rarely cook, select less than once."],
      air_pollution: ["Are you chronically exposed to air pollution at work or in daily life?", "For example, factory areas or heavy traffic areas."],
      radiation: ["Are you often exposed to radiation at work or in daily life?", "For example, radiology staff."],
      stress: ["In the past month, how often did you feel tense or anxious each week?", "Please answer based on your general situation in the past month."],
      sleep_problem: ["In the past month, how often did you sleep poorly or have insomnia each week?", "Please answer based on your general situation in the past month."],
      low_mood: ["In the past month, how often did you feel low or depressed each week?", "This is only for health risk factor organization and is not a mental health diagnosis."],
      psych_rumination: ["In the past month, I have replayed past events in my mind, thinking about what I should have said or done differently.", "Answer based on your general situation in the past month. This is only for health risk factor organization and is not a mental health diagnosis."],
      psych_social_support: ["When I have problems or need help, there is someone I can rely on.", "Answer based on your usual situation. This is only for health risk factor organization and is not a mental health diagnosis."],
      psych_neuroticism_informant: ["People close to me (family, friends, colleagues) have told me that I worry too much, overthink, or take things too hard.", "Answer based on what others have said to you, not on how you see yourself. This is only for health risk factor organization and is not a mental health diagnosis."],
      mental_frequency_matrix: ["Emotional wellbeing and sleep frequency in the past month", "Select the closest weekly frequency for every row. This is used only to organize health risk factors and is not a mental health diagnosis."],
      diet_type: ["Which option best describes your usual dietary pattern?", "Choose one long-term pattern. If you mainly eat plant-based foods but still consume meat or seafood, select Mostly plant-based."],
      meat_processed_foods: ["Meat, processed foods, and high-temperature cooking", "Answer based on your usual diet during the past 3 months. In this question, “frequent consumption” means an average of at least 3 times per week; each eating occasion counts as one time. You may select multiple."],
      sugar_fat_foods: ["High-sugar and high-fat foods", "Answer based on your usual diet during the past 3 months. In this question, “frequent consumption” means an average of at least 3 times per week; each eating occasion counts as one time. You may select multiple."],
      plant_dairy_habits: ["Fruit, vegetables, soy, and dairy", "Based on your usual diet during the past 3 months, select every item that meets the stated frequency. You may select multiple."],
      beverage_habits: ["Beverage habits", "Select every item that matches your usual habits. You may select multiple."],
      diet_frequency_matrix: ["Diet frequency during the past three months", "Items default to below the stated frequency. Change the items that match your usual habits to “Meets frequency,” then save and continue."],
      personal_cancer: ["Are you currently living with cancer, or have you ever been diagnosed with cancer in the past?", "Please answer based on whether a healthcare professional has diagnosed you with cancer, either currently or in the past."],
      personal_cancer_types: ["What type of cancer are you currently living with, or have you been diagnosed with in the past?", "You may select multiple. If you are unsure of the exact type, please select other cancer type."],
      chronic_conditions: ["Do you have any of the following chronic diseases?", "You may select multiple. If none apply, select none of the above."],
      family_cancer: ["Has any first-degree family member had cancer?", "First-degree relatives include parents, siblings, and children."],
      family_self_types: ["If yes, what type of cancer did your first-degree family member have?", "You may select multiple."],
      full_name: ["Please enter the participant's full name", "The name is used only by the clinic to identify the participant and prepare the report. It is stored with the email in a restricted contact record and is not used as a model feature or research data.", "Full name"],
      email: ["Please enter your email", "The result report will be sent to this email.", "name@example.com"]
    },
    options: {
      "我已閱讀並了解資料使用說明，同意愛立基生醫股份有限公司依上述目的，以去識別化方式處理我的問卷與健康資料，並使用我提供的姓名與 Email 辨識受試者及寄送結果報告。": "I have read and understood the data use notice. I consent to EG BioMed Co. Ltd. processing my questionnaire and health data in de-identified form for the purposes stated above and using my name and email address to identify the participant and deliver the result report.",
      "我已閱讀並了解資料使用說明，同意愛立基生醫股份有限公司依上述目的，以去識別化方式處理我的問卷與健康資料，並使用我提供的姓名辨識受試者；我了解結果報告不會寄給我本人，而是統一寄送至本入口指定的機構信箱，再由該機構交付給我。": "I have read and understood the data use notice. I consent to EG BioMed Co. Ltd. processing my questionnaire and health data in de-identified form for the purposes stated above and using my name to identify the participant. I understand that the result report is not sent to me directly: it goes to the institution mailbox set for this entrance, and that institution gives me my copy.",
      "我了解本評估結果的準確度受限於數據庫與演算法，若風險不高不代表沒有風險，若風險較高也不代表已罹病。": "I understand that the accuracy of this assessment is limited by the database and algorithm. A lower risk does not mean no risk, and a higher risk does not mean I have cancer.",
      "我了解本服務僅提供癌症相關風險因子的個人化整理與健康教育資訊；結果不代表罹患癌症的機率，不用於癌症診斷、篩檢、早期偵測、疾病預測或治療決策，亦不能取代醫師評估或任何標準醫療檢查。": "I understand that this service only provides personalized organization of cancer-related risk factors and health education information. The result does not represent the probability of developing cancer, is not used for cancer diagnosis, screening, early detection, disease prediction, or treatment decision-making, and cannot replace a physician’s evaluation or any standard medical examination.",
      "從不": "Never", "很少": "Rarely", "有時": "Sometimes", "經常": "Often", "總是": "Always",
      "是": "Yes", "否": "No", "不確定": "Not sure", "不清楚": "Not sure",
      "1 個月內": "Within 1 month", "1–6 個月": "1-6 months ago", "6–12 個月": "6-12 months ago", "1 年以上": "Over 1 year ago",
      "男性": "Male", "女性": "Female",
      "亞洲裔": "Asian", "白人": "White", "黑人或非洲裔": "Black or of African descent", "其他族群": "Another racial group", "選擇不回答": "Prefer not to answer",
      // 本對照表以中文原字串為鍵、全表共用，故泛用詞一旦在別題也拿來當選項就會互相蓋台。
      // 下列國別字串目前全檔僅國別題使用（人種題用的是「其他族群」），新增選項前請先 grep。
      "臺灣": "Taiwan", "香港": "Hong Kong", "中國": "China", "美國": "United States", "日本": "Japan", "加拿大": "Canada", "馬來西亞": "Malaysia", "越南": "Vietnam", "馬紹爾群島": "Marshall Islands", "印度": "India",
      "幾乎不運動": "Almost no exercise", "30-60 分鐘": "30-60 minutes", "1-2 小時": "1-2 hours", "多於 2 小時": "More than 2 hours",
      "12 歲以前（含 12 歲）": "Age 12 or younger", "13 歲以後（含 13 歲）": "Age 13 or older",
      "尚未停經（仍有月經）": "Not menopausal (still menstruating)", "已停經（55 歲或以前停經）": "Menopause at age 55 or earlier", "已停經（55 歲或以後停經）": "Menopause after age 55", "已切除子宮或卵巢": "Uterus or ovaries removed",
      "從未懷孕": "Never pregnant", "20 歲以下": "Age 20 or younger", "20-30 歲": "Age 20-30", "31-35 歲": "Age 31-35", "36 歲以上": "Age 36 or older",
      "從未哺乳": "Never breastfed", "有哺乳，但少於 6 個月": "Breastfed, less than 6 months", "有哺乳，超過 6 個月（含 6 個月）": "Breastfed, 6 months or longer", "尚未生產，此題不適用": "Not applicable, have not given birth",
      "是，歷次結果均正常": "Yes, all previous results were normal", "是，曾有異常報告（如 CIN、HPV 陽性等）": "Yes, had an abnormal report (such as CIN or HPV positive)", "否，從未做過": "No, never had one",
      "是，使用超過 1 年": "Yes, used for more than 1 year", "是，使用不到 1 年": "Yes, used for less than 1 year", "否，從未使用": "No, never used",
      "是，已戒菸": "Yes, quit smoking", "否，仍在抽菸": "No, still smoking",
      "少於一次": "Less than once", "每週 1-3 次": "1-3 times per week", "每週 4-6 次": "4-6 times per week", "每週 6 次以上": "6 or more times per week",
      "不到 1 天": "Less than 1 day", "2-3 天": "2-3 days", "4-5 天": "4-5 days", "幾乎每天": "Almost every day",
      "一般飲食（平常會吃肉類或海鮮）": "General diet (usually includes meat or seafood)", "蔬食為主（主要吃植物性食物，但仍會吃肉類或海鮮）": "Mostly plant-based (still includes meat or seafood)", "魚素（不吃肉類，但會吃魚類或海鮮）": "Pescatarian (no meat, but includes fish or seafood)", "蛋奶素（不吃肉類及海鮮，但會吃蛋或乳製品）": "Ovo-lacto vegetarian (no meat or seafood, but includes eggs or dairy)", "全素（不吃肉類、海鮮、蛋及乳製品）": "Vegan (no meat, seafood, eggs, or dairy)",
      "葷食（會食用肉類或海鮮，無特別飲食限制）": "Omnivorous diet (includes meat or seafood; no specific dietary restriction)", "全素": "Vegan", "蛋奶素": "Ovo-lacto vegetarian", "蛋素": "Ovo vegetarian", "奶素": "Lacto vegetarian", "植物五辛素": "Vegetarian including five pungent vegetables",
      "地中海飲食（以蔬果、全穀、豆類、橄欖油、堅果為主，適量魚類）": "Mediterranean diet", "彈性蔬食（以植物性食物為主，但仍會食用肉類、魚類或海鮮）": "Flexitarian diet (mostly plant-based but still includes meat, fish, or seafood)", "健康蔬食／全植物飲食（以天然植物性食物為主，少加工食品）": "Whole-food plant-based diet", "高蔬果、低鹽飲食（以蔬菜、水果、全穀類、低脂乳品為主，減少鹽分及加工食品）": "High fruit/vegetable, low-salt diet", "生酮飲食（大幅減少澱粉與糖分，以肉類、蛋類、油脂及高脂肪食物為主）": "Ketogenic diet", "低醣飲食（減少飯、麵、麵包及含糖飲料攝取）": "Low-carbohydrate diet", "間歇性斷食（限制進食時間，例如每天只在固定時段進食）": "Intermittent fasting",
      "飲酒（每週至少一次）": "Alcohol (at least once per week)", "燒烤或油炸食品": "Grilled or fried foods", "紅肉（牛、羊、豬等）": "Red meat (beef, lamb, pork, etc.)", "紅肉（牛、羊、豬等；平均每週至少 3 次）": "Red meat (beef, lamb, pork, etc.; at least 3 times per week on average)", "燒烤或油炸食品（平均每週至少 3 次）": "Grilled or fried foods (at least 3 times per week on average)", "醃漬類食品（泡菜、鹹魚等）": "Pickled foods", "醃漬或鹽漬食品（例如泡菜、鹹魚）": "Pickled or salted foods (such as kimchi or salted fish)", "醃漬或鹽漬食品（例如泡菜、鹹魚；平均每週至少 3 次）": "Pickled or salted foods (such as kimchi or salted fish; at least 3 times per week on average)", "加工肉品（例如香腸、火腿、培根）": "Processed meat (such as sausage, ham, or bacon)", "加工肉品（例如香腸、火腿、培根；平均每週至少 3 次）": "Processed meat (such as sausage, ham, or bacon; at least 3 times per week on average)", "甜食或高糖零食": "Sweets or high-sugar snacks", "甜食或高糖零食（平均每週至少 3 次）": "Sweets or high-sugar snacks (at least 3 times per week on average)", "含糖飲料": "Sugary drinks", "含糖飲料（平均每週至少 3 次）": "Sugary drinks (at least 3 times per week on average)", "高脂肪食物（速食、肥肉等）": "High-fat foods", "高脂肪食物（例如速食、肥肉）": "High-fat foods (such as fast food or fatty meat)", "高脂肪食物（例如速食、肥肉；平均每週至少 3 次）": "High-fat foods (such as fast food or fatty meat; at least 3 times per week on average)", "乳製品（起司、優格等）": "Dairy products", "蔬菜水果（每日攝取）": "Vegetables and fruits (daily)", "每天攝取蔬菜或水果": "Eat vegetables or fruit every day", "豆類或豆製品每週至少 3 次": "Soybeans or soy products at least 3 times per week", "每天飲用至少一杯 240 ml 牛奶": "At least one 240 ml cup of milk every day", "其他乳製品每週至少 3 次（例如優格、起司）": "Other dairy products at least 3 times per week (such as yogurt or cheese)", "益生菌食品或補充品每週至少 3 次": "Probiotic foods or supplements at least 3 times per week", "益生菌食品或補充品每週至少 3 次（例如標示含活菌的優格、發酵乳或乳酸菌飲品，以及益生菌粉包、膠囊）": "Probiotic foods or supplements at least 3 times per week (such as yogurt labeled with live cultures, fermented milk or probiotic drinks, and probiotic powder sachets or capsules)", "咖啡（每週至少 3 次）": "Coffee (at least 3 times per week)", "茶（每週至少 3 次）": "Tea (at least 3 times per week)", "素食飲食（不吃肉類與海鮮；含全素、蛋奶素、蛋素、奶素或植物五辛素）": "Vegetarian diet (no meat or seafood; includes vegan, ovo-lacto, ovo, lacto, or five-pungent vegetarian diets)", "無固定或少量": "No fixed pattern or small amount", "以上皆無或很少食用": "None of the above or rarely eaten", "以上皆無或很少攝取": "None of the above or rarely consumed", "以上皆未達每週 3 次": "None of the above reached 3 times per week",
      "是，每天飲用": "Yes, daily", "否，偶爾或不飲用": "No, occasional or none", "是，每週 3 次以上": "Yes, at least 3 times per week", "否，較少食用": "No, rarely", "否，較少補充": "No, rarely",
      "是，目前正在治療或追蹤中": "Yes, currently under treatment or follow-up",
      "是，過去曾被診斷，目前已完成治療或追蹤": "Yes, diagnosed in the past; treatment or follow-up has been completed",
      "否，未曾被診斷為癌症": "No, never diagnosed with cancer",
      // Nasal polyp (PR #12). The two "yes" answers differ only by whether it
      // was treated, and that difference is the rule input itself:
      // nasal_polyp_untreated scores 1 for untreated and 0 for treated. Left
      // untranslated, an English reader met two Chinese strings they could not
      // tell apart and had to guess between them -- answering a different
      // question from the Chinese reader, on a field that feeds the score. Both
      // halves therefore carry the treatment status explicitly.
      "是，但尚未治療": "Yes, but it has not been treated",
      "是，已接受治療": "Yes, and it has been treated",
      "高血壓": "Hypertension", "糖尿病／高血糖": "Diabetes / high blood glucose", "高血脂／高膽固醇": "Hyperlipidemia / high cholesterol", "肝病（B 型肝炎／C 型肝炎／肝硬化）": "Liver disease (HBV / HCV / cirrhosis)", "胃食道逆流": "Gastroesophageal reflux disease", "心臟病／心律不整": "Heart disease / arrhythmia", "甲狀腺疾病": "Thyroid disease", "氣喘／慢性肺阻塞（COPD）": "Asthma / COPD", "痛風／高尿酸": "Gout / high uric acid", "關節炎（含類風濕性）": "Arthritis (including rheumatoid arthritis)", "憂鬱症／焦慮症": "Depression / anxiety", "中風病史": "History of stroke", "腎臟病／洗腎": "Kidney disease / dialysis", "自體免疫疾病（乾燥症、紅斑性狼瘡等）": "Autoimmune disease", "以上皆無": "None of the above", "其他慢性疾病": "Other chronic disease",
      "乳癌": "Breast cancer", "攝護腺癌": "Prostate cancer", "肺癌": "Lung cancer", "頭頸癌": "Head and neck cancer", "胰臟癌": "Pancreatic cancer", "肝癌": "Liver cancer", "大腸直腸癌": "Colorectal cancer", "胃癌": "Stomach cancer", "子宮內膜癌": "Endometrial cancer", "膀胱癌": "Bladder cancer", "腎癌": "Kidney cancer", "其他癌種": "Other cancer type", "鼻咽癌": "Nasopharyngeal cancer", "卵巢癌": "Ovarian cancer", "食道癌": "Esophageal cancer",
      "父親": "Father", "母親": "Mother", "兄弟姊妹": "Sibling", "子女": "Child",
      "一直都在，沒有消掉過": "It has stayed present the whole time and never went away", "消掉過，但後來又出現": "It went away but came back later", "消掉之後就沒有再出現": "It went away and has not come back", "不確定怎麼回答": "Not sure how to answer",
      "不到2週": "Less than 2 weeks", "2週到不滿6週": "2 to less than 6 weeks", "6週到不滿6個月": "6 weeks to less than 6 months", "6個月以上": "6 months or more",
      "頸部腫塊": "Neck lump", "頭臉頸腫塊": "Head/face/neck lump", "鼻部腫塊": "Nasal lump"
    }
  }
};

const optimizedFeatureColumns = [
  "record_id", "sex", "age", "height_cm", "weight_kg", "bmi", "diagnosis", "is_cancer_patient",
  "prev_cancer", "family_cancer_history", "first_degree_relative_cancer", "chronic_hypertension",
  "chronic_diabetes", "chronic_hyperlipidemia", "chronic_liver_disease", "chronic_gerd",
  "chronic_heart_disease", "chronic_thyroid", "chronic_asthma_copd", "chronic_gout",
  "chronic_arthritis", "chronic_mental", "chronic_stroke", "chronic_kidney", "chronic_autoimmune",
  "chronic_other_unclassified", "chronic_disease_count", "smoking", "quit_smoking",
  "secondhand_smoke", "betel_nut", "radiation_exposure", "cooking_fumes", "air_pollution",
  "cooking_freq_missing", "cooking_freq_per_week", "weight_change_6m", "exercise_per_week",
  "anxiety_freq_missing", "anxiety_freq", "insomnia_freq_missing", "insomnia_freq",
  "depression_freq_missing", "depression_freq", "alcohol", "vegetarian", "grilled_fried_food",
  "pickled_food", "red_meat", "sweets_junk", "sugary_drinks", "vegetables_fruits",
  "high_fat_food_missing", "high_fat_food", "dairy_missing", "dairy", "coffee_habit_missing",
  "tea_habit_missing", "coffee_habit", "tea_habit", "menarche_early", "menopause_ordinal",
  "first_pregnancy_age_ordinal", "num_pregnancies", "num_births", "breastfed", "pap_smear_done",
  "pap_smear_abnormal", "hormone_drug", "score", "data_source"
];

const symptomFeatureColumns = symptomGroups.flatMap((group) => group.options.map(([, , column]) => column));
const vnextHistoryFeatureColumns = vnextHistoryFeatureDefinitions.map(([, , column]) => column);
const vnextSymptomCandidateColumns = [
  "symptom_testicular_lump", "symptom_testicular_swelling", "symptom_scrotal_swelling",
  "symptom_testicular_pain", "symptom_groin_pain", "symptom_postcoital_bleeding",
  "symptom_intermenstrual_bleeding", "symptom_abnormal_vaginal_discharge", "symptom_pelvic_pain",
  "symptom_epigastric_pain", "symptom_dyspepsia", "symptom_reflux", "symptom_heartburn",
  "symptom_hematemesis", "symptom_rib_pain", "symptom_bone_pain_other", "symptom_joint_pain",
  "symptom_nosebleeds", "symptom_urinary_retention", "symptom_impotence", "symptom_sore_throat",
  "symptom_otalgia", "symptom_nasal_mass", "symptom_nasal_discharge", "symptom_head_neck_mass",
  "symptom_hematuria_visible", "symptom_dysuria"
];
const vnextFeatureColumns = [...vnextSymptomCandidateColumns, ...vnextHistoryFeatureColumns, "hx_liver_disease_etiology"];
const researchFeatureColumns = ["processed_meat"];
const ruleDirectFeatureColumns = [
  "symptom_stool_loose_or_frequent", "symptom_mastalgia", "symptom_constipation",
  "dx_orchitis_epididymitis", "hx_benign_gynae_disease",
  "screen_pap_overdue_or_out_of_range", "screen_psa_elevated",
  "symptom_mass", "symptom_shortness_of_breath",
  "symptom_lymphadenopathy_course", "symptom_lymphadenopathy_duration_band",
  "symptom_hn_lump_course", "symptom_hn_lump_duration_band", "symptom_hn_lump_site",
  "symptom_breast_lump_course", "symptom_breast_lump_duration_band",
  "symptom_testicular_lump_course", "symptom_testicular_lump_duration_band",
  "symptom_diarrhea", "symptom_stool_frequency_increased", "symptom_bowel_urgency",
  "nasal_polyp_untreated",
  "family_cancer_history_lung_sibling", "family_cancer_history_liver_mother"
];
const ruleRepeatFeatureColumns = ruleRepeatDefinitions.map(([, , , countField]) => countField);
const ruleIntervalFeatureColumns = ruleRepeatDefinitions.flatMap(([, , , , intervalField]) => intervalField ? [intervalField] : []);
const ruleInputColumns = [...ruleDirectFeatureColumns, ...ruleRepeatFeatureColumns, ...ruleIntervalFeatureColumns];
const frozenSubmissionVectorCounts = Object.freeze({
  optimized_feature_columns: 71,
  symptom_feature_columns: 91,
  vnext_feature_columns: 33,
  research_feature_columns: 1,
  rule_input_columns: 36
});
// Long free-text answers ("longtext") are a different kind of data from every
// other answer: not a code and not a number. Since v19.17 (2026-11-23) they are
// the names of an "other" chronic disease or cancer type (the research staff's
// diagnosis, v19.15-v19.16, was removed). Each travels in
// `rows` (question, text) like every other answer, and is kept out of
// answer_code_rows (which promises codes) and out of every feature row.
const LONGTEXT_DEFAULT_MAX_LENGTH = 500;
const longTextQuestionIds = new Set(
  questions.filter((question) => question.type === "longtext").map((question) => question.id)
);
const canonicalAnswerQuestions = questions.filter(
  (question) => !question.isComposite
    && !question.excludeFromCanonicalContract
    && !longTextQuestionIds.has(question.id)
    && !["consent_acknowledgement", "email"].includes(question.id)
);

function getLongTextMaxLength(question) {
  const configured = Number(question?.maxLength);
  return Number.isInteger(configured) && configured > 0 ? configured : LONGTEXT_DEFAULT_MAX_LENGTH;
}

// Same treatment on every path a value takes: CRLF folded to LF, control
// characters other than newline dropped, tabs to spaces, runs of blank lines
// capped at one, ends trimmed. Length is counted after normalizing, in UTF-16
// units -- what the textarea's maxlength attribute counts too, so the counter
// the respondent sees and the limit enforced here cannot disagree.
function normalizeShortText(value) {
  return String(value ?? "").replace(/[\u0000-\u001f\u007f]/gu, "").replace(/\s+/gu, " ").trim();
}

function normalizeLongText(value) {
  return String(value ?? "")
    .replace(/\r\n?/gu, "\n")
    .replace(/\t/gu, " ")
    .replace(/[\u0000-\u0009\u000b-\u001f\u007f]/gu, "")
    .replace(/\n{3,}/gu, "\n\n")
    .trim();
}

function getLongTextValidationMessage(question, value) {
  const normalized = normalizeLongText(value);
  const maxLength = getLongTextMaxLength(question);
  if (!normalized && question.required) {
    return currentLang === "en" ? "Please enter your answer." : "請輸入您的回答。";
  }
  if (normalized.length > maxLength) {
    return currentLang === "en"
      ? `Please keep your answer within ${maxLength} characters.`
      : `請將回答控制在 ${maxLength} 字以內。`;
  }
  return "";
}

const answers = {};
let currentIndex = 0;
let activeMode = "quick";
let multiSelection = new Set();
let moduleFeedback = "";
let llmDraft = null;
let consentNoticeRead = false;
let consentNoticeReachedEnd = false;
const savedLang = localStorage.getItem("egbiomed_lang");
let currentLang = savedLang || ((navigator.language || "").toLowerCase().startsWith("zh") ? "zh" : "en");

const startBtn = document.querySelector("#startBtn");
const assessment = document.querySelector("#assessment");
const moduleList = document.querySelector("#moduleList");
const sectionTitle = document.querySelector("#sectionTitle");
const sectionSummary = document.querySelector("#sectionSummary");
const guideMessage = document.querySelector("#guideMessage");
const questionArea = document.querySelector("#questionArea");
const quickOptions = document.querySelector("#quickOptions");
const freeAnswer = document.querySelector("#freeAnswer");
const voiceAnswer = document.querySelector("#voiceAnswer");
const freeText = document.querySelector("#freeText");
const parseCard = document.querySelector("#parseCard");
const backBtn = document.querySelector("#backBtn");
const skipBtn = document.querySelector("#skipBtn");
const parseTextBtn = document.querySelector("#parseTextBtn");
const voiceBtn = document.querySelector("#voiceBtn");
const inputZone = document.querySelector("#inputZone");
const panelFooter = document.querySelector(".panel-footer");
const guideStage = document.querySelector("#guideStage");
const languageButtons = document.querySelectorAll(".language-switcher__button");
const serviceDetails = document.querySelector("#serviceDetails");

const zhUi = {
  guideIntro: "接下來我會用幾個簡單問題，幫你整理和癌症風險相關的生活習慣、家族史與健康狀況。",
  guideDefault: "已完成前一題。請依照最接近日常狀況的答案填寫。",
  progress: "健康探索進度",
  questionCount: "第",
  of: "題 / 共",
  voice: "語音回答（建立中）",
  saveContinue: "儲存並繼續",
  consentKeepReading: "繼續往下讀",
  consentReadProgress: "閱讀進度",
  consentUnlock: "我已閱讀上述告知事項",
  consentUnlocked: "已可勾選同意事項",
  consentScrollPrompt: "請向下滑動閱讀完整內容，即可開啟此按鈕。",
  consentScrollReady: "已閱讀至最後，請按下按鈕繼續。",
  submitReview: "確認並送出",
  notFilled: "未填寫",
  selectPlaceholder: "請選擇"
};

function ui(key) {
  return currentLang === "en" ? i18n.en.ui[key] || key : zhUi[key] || key;
}

function tx(value) {
  if (currentLang !== "en") return value;
  return symptomOptionTranslations[value] || i18n.en.options[value] || i18n.en.symptom[value] || value;
}

function getModuleCopy(module) {
  if (currentLang !== "en") return [module.title, module.summary];
  return i18n.en.modules[module.id] || [module.title, module.summary];
}

// The entrance this session came through, when its reports go to one mailbox
// instead of to each respondent. Null everywhere else, which is every entrance
// that existed before this one. Filled in from /api/session/delivery at
// startup; see renderQuickInput's email branch and lib/report-recipients.js.
let forcedReportRecipient = null;

// The section list without the research staff's section, except at a
// research-intake entrance: everyone else would see a numbered step they never
// reach.
function getShownModules() {
  return modules.filter((module) => !module.staffOnly || researchIntakeEntrance);
}

async function loadForcedReportRecipient() {
  try {
    const response = await fetch("/api/session/delivery");
    if (!response.ok) return;
    const payload = await response.json();
    if (!payload || payload.forced !== true || !payload.email || !payload.label) return;
    forcedReportRecipient = { email: payload.email, label: payload.label };
    // currentIndex is a position into getActiveQuestions(), and both flags
    // below change which questions that returns. Nothing guarantees the
    // respondent is still on the first screen when this lands, so hold the
    // question by id across the change rather than by its index.
    const idBefore = getCurrentQuestion()?.id;
    researchIntakeEntrance = payload.research_intake === true;
    collectNationalIdEntrance = payload.collect_national_id === true;
    if (idBefore && getCurrentQuestion()?.id !== idBefore) {
      const moved = getActiveQuestions().findIndex((question) => question.id === idBefore);
      // -1 means the flags removed the very question on screen (full_name at a
      // research-intake entrance, where the staff page replaces it). Staying
      // put is right there: the same index is now the question after it.
      if (moved >= 0) currentIndex = moved;
    }
  } catch (error) {
    // Unreachable or unparseable: fall back to asking for an address. The
    // server still redirects the report, so nothing is delivered wrongly --
    // the respondent is simply asked for something that will not be used,
    // which is the state this whole branch exists to avoid, and is visible to
    // anyone testing the entrance.
    return;
  }
  applyForcedConsentCopy();
  // The question on screen may already be one this changes (the email, or the
  // participant's own name question, which the staff page replaces here), and
  // the section list gains the staff section at a research-intake entrance.
  const onScreen = getCurrentQuestion();
  if (onScreen?.type === "email" || (researchIntakeEntrance && onScreen?.id === "full_name")) renderQuestion();
  else if (researchIntakeEntrance && typeof renderModules === "function" && onScreen) renderModules();
}

// Swapping the first consent item in place keeps the questions array -- which
// holds a reference to consentOptions -- in step without rebuilding it. Left
// alone once anything is selected, because multiSelection stores the option
// label itself and would be holding a string that no longer exists. In
// practice this runs at startup, long before the notice has been read.
function applyForcedConsentCopy() {
  if (!forcedReportRecipient) return;
  if (consentOptions[0] === consentDataUseForcedRecipient) return;
  if (multiSelection.size > 0) return;
  consentOptions[0] = consentDataUseForcedRecipient;
  if (getCurrentQuestion()?.id === "consent_acknowledgement") renderQuestion();
}

function getQuestionCopy(question) {
  // Said plainly, on the question itself: the stock note promises the report
  // goes to the address shown, and for this entrance it goes to the clinic.
  if (question.type === "email" && forcedReportRecipient) {
    const label = forcedReportRecipient.label;
    return {
      title: currentLang === "en" ? "Where your report will be sent" : "您的報告將寄送至",
      note: currentLang === "en"
        ? `This entrance delivers every report to ${label}, which prints them and gives you yours. You do not need an email address.`
        : `此入口的報告統一寄送至${label}，由院方印出後交付給您。您不需要提供個人 Email。`,
      placeholder: ""
    };
  }

  const dynamicTitle = question.dynamicTitle ? question.dynamicTitle(answers) : null;
  const dynamicTitleEn = question.dynamicTitleEn ? question.dynamicTitleEn(answers) : null;
  if (currentLang !== "en") return {
    title: dynamicTitle || question.title,
    note: question.note,
    placeholder: question.placeholder
  };
  const copy = i18n.en.questions[question.id] || [];
  return {
    title: dynamicTitleEn || copy[0] || question.titleEn || question.title,
    note: copy[1] || question.noteEn || question.note,
    placeholder: copy[2] || question.placeholderEn || question.placeholder
  };
}

function formatDisplayValue(value) {
  if (Array.isArray(value)) return value.map((item) => tx(item)).join(currentLang === "en" ? ", " : "、");
  return value ? tx(value) : ui("notFilled");
}

function getEntryDisplayLabel(entry) {
  const question = questions.find((item) => item.id === entry.question_id);
  return question ? getQuestionCopy(question).title : currentLang === "en" ? entry.display_label || entry.label : entry.label;
}

function applyStaticText() {
  document.documentElement.lang = currentLang === "en" ? "en" : "zh-Hant";
  document.title = currentLang === "en" ? i18n.en.ui.appTitle : "AI十大癌症健康風險因子評估";
  document.querySelector("#hero-title").textContent = currentLang === "en" ? i18n.en.ui.heroTitle : "AI十大癌症健康風險因子評估";
  document.querySelector(".hero__subtitle").textContent = currentLang === "en" ? i18n.en.ui.heroSubtitle : "透過 8-12 分鐘的互動問答，了解與你相關的癌症風險因子組合。";
  const trustItems = document.querySelectorAll(".trust-strip span");
  const trustCopy = currentLang === "en" ? [i18n.en.ui.trust1, i18n.en.ui.trust2, i18n.en.ui.trust3] : ["個人化因子整理", "資料確認後才送出", "中英文 Email 報告"];
  trustItems.forEach((item, index) => { item.textContent = trustCopy[index]; });
  startBtn.textContent = currentLang === "en" ? i18n.en.ui.start : "開始互動評估";
  document.querySelector(".disclaimer").textContent = currentLang === "en" ? i18n.en.ui.disclaimer : zhShortServiceNote;
  document.querySelector("#heroServiceInfoBtn").textContent = currentLang === "en" ? i18n.en.ui.serviceInfo : "查看完整服務說明";
  document.querySelector("#validationBadge").textContent = currentLang === "en" ? i18n.en.ui.validationBadge : "內部研究驗證";
  document.querySelector("#validationTitle").textContent = currentLang === "en" ? i18n.en.ui.validationTitle : "模型如何被評估？";
  document.querySelector("#validationIntro").textContent = currentLang === "en" ? i18n.en.ui.validationIntro : "以下為目前模型的內部研究驗證與評估架構摘要。";
  document.querySelector("#validationPerformanceLabel").textContent = currentLang === "en" ? i18n.en.ui.validationPerformanceLabel : "研究表現";
  document.querySelector("#validationEvidenceLabel").textContent = currentLang === "en" ? i18n.en.ui.validationEvidenceLabel : "研究基礎";
  document.querySelector("#validationScopeLabel").textContent = currentLang === "en" ? i18n.en.ui.validationScopeLabel : "評估架構";
  document.querySelector("#metricAucNote").textContent = currentLang === "en" ? i18n.en.ui.metricAucNote : "風險排序與區分能力";
  document.querySelector("#metricSensitivity").textContent = currentLang === "en" ? i18n.en.ui.metricSensitivity : "敏感度";
  document.querySelector("#metricSensitivityNote").textContent = currentLang === "en" ? i18n.en.ui.metricSensitivityNote : "在既定設定下降低遺漏個案的能力";
  document.querySelector("#trainingDatasetLabel").textContent = currentLang === "en" ? i18n.en.ui.trainingDatasetLabel : "筆訓練資料";
  document.querySelector("#trainingDatasetNote").textContent = currentLang === "en" ? i18n.en.ui.trainingDatasetNote : "涵蓋十種癌症與健康對照";
  document.querySelector("#modelTrainingLabel").textContent = currentLang === "en" ? i18n.en.ui.modelTrainingLabel : "次驗證";
  document.querySelector("#modelTrainingNote").textContent = currentLang === "en" ? i18n.en.ui.modelTrainingNote : "重複評估模型表現與穩定性";
  document.querySelector("#modelValidationLabel").textContent = currentLang === "en" ? i18n.en.ui.modelValidationLabel : "個隨機森林模型";
  document.querySelector("#modelValidationNote").textContent = currentLang === "en" ? i18n.en.ui.modelValidationNote : "1 個 Pan-Cancer 加 10 個癌別模型";
  document.querySelector("#assessmentItemLabel").textContent = currentLang === "en" ? i18n.en.ui.assessmentItemLabel : "評估項目";
  document.querySelector("#modelFeatureLabel").textContent = currentLang === "en" ? i18n.en.ui.modelFeatureLabel : "模型特徵";
  document.querySelector("#imbalanceCorrectionLabel").textContent = currentLang === "en" ? i18n.en.ui.imbalanceCorrectionLabel : "類別不平衡校正";
  document.querySelector("#validationNote").textContent = currentLang === "en" ? i18n.en.ui.validationNote : "以上為模型於內部研究資料中的驗證與建置摘要，不是個人罹癌機率，也不代表每份個人報告的準確率。";
  document.querySelector("#validationInfoBtn").textContent = currentLang === "en" ? i18n.en.ui.validationInfo : "了解模型驗證方式";
  document.querySelector("#footerSummary").textContent = currentLang === "en"
    ? "Personalized organization of cancer-related health risk factors and health education information."
    : "個人化癌症相關健康風險因子整理與健康教育資訊。";
  document.querySelector("#serviceDetailsSummary").textContent = currentLang === "en" ? "Service information and limitations" : "服務說明與使用限制";
  // Only present on a co-branded entrance -- the server injects this block for
  // partners and leaves the page untouched for everyone else, so it is looked
  // up rather than assumed. The partner's own name is never translated.
  const partnerLabel = document.querySelector("#partnerLabel");
  if (partnerLabel) partnerLabel.textContent = currentLang === "en" ? "In partnership with" : "合作夥伴";
  // Everything the server wrote into the partner block in two languages --
  // the contact labels and the partner's own summary. Only those elements
  // carry these attributes, so this can be asked for by attribute rather than
  // by keeping a list of them here. Chinese left sitting on the English page
  // is how both of them first shipped.
  document.querySelectorAll("[data-label-zh]").forEach((element) => {
    const text = currentLang === "en" ? element.dataset.labelEn : element.dataset.labelZh;
    if (text) element.textContent = text;
  });
  document.querySelectorAll("[data-service-copy]").forEach((copy) => {
    copy.hidden = copy.dataset.serviceCopy !== currentLang;
  });
  document.querySelector(".progress-panel .eyebrow").textContent = currentLang === "en" ? i18n.en.ui.currentSection : "目前章節";
  document.querySelector('[data-mode="quick"]').textContent = currentLang === "en" ? i18n.en.ui.quick : "快速選項";
  document.querySelector('[data-mode="text"]').textContent = currentLang === "en" ? i18n.en.ui.text : "文字回答";
  document.querySelector('[data-mode="voice"]').textContent = currentLang === "en" ? i18n.en.ui.voice : "語音回答（建立中）";
  voiceBtn.lastChild.textContent = currentLang === "en" ? i18n.en.ui.voice : "語音回答（建立中）";
  document.querySelector(".voice-answer p").textContent = currentLang === "en" ? i18n.en.ui.voiceUnavailable : "語音回答功能（建立中），請先使用文字回答。";
  backBtn.textContent = currentLang === "en" ? i18n.en.ui.back : "上一題";
  skipBtn.textContent = currentLang === "en" ? i18n.en.ui.uncertain : "不確定怎麼回答";
  document.querySelector(".guide-stage__chip--one").textContent = currentLang === "en" ? i18n.en.ui.lifestyle : "生活習慣";
  document.querySelector(".guide-stage__chip--two").textContent = currentLang === "en" ? i18n.en.ui.familyHistory : "家族史";
  document.querySelector(".guide-stage__chip--three").textContent = currentLang === "en" ? i18n.en.ui.bodyStatus : "身體狀況";
  languageButtons.forEach((button) => button.classList.toggle("is-active", button.dataset.lang === currentLang));
}

function getAnswerValue(answerStore, field) {
  return answerStore[field]?.value;
}

function escapeHtml(value) {
  return String(value ?? "").replace(/[&<>"']/g, (character) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  }[character]));
}

function getActiveQuestions() {
  return questions.filter((question) => !question.displayInComposite && (!question.appliesIf || question.appliesIf(answers)));
}

function getCurrentQuestion() {
  return getActiveQuestions()[currentIndex];
}

function formatValue(value) {
  if (Array.isArray(value)) return value.join("、");
  return value ?? "未填寫";
}

function normalizeNumber(value) {
  const number = Number(String(value ?? "").replace(/[^\d.]/g, ""));
  return Number.isFinite(number) ? number : null;
}

function normalizeSingleChoice(value) {
  if (value == null || value === "") return { value: null, missing: true };
  const text = String(value);
  const yesNoMap = {
    是: 1,
    否: 0,
    不清楚: null,
    不確定: null
  };
  if (Object.prototype.hasOwnProperty.call(yesNoMap, text)) {
    return { value: yesNoMap[text], label: text, missing: yesNoMap[text] === null };
  }
  return { value: text, label: text, missing: false };
}

function encodeMultiChoice(value, options = []) {
  const selected = Array.isArray(value) ? value : value ? [value] : [];
  return {
    selected,
    encoded: options.reduce((acc, option) => {
      acc[option] = selected.includes(option) ? 1 : 0;
      return acc;
    }, {}),
    missing: selected.length === 0
  };
}

function getQuestionByField(field) {
  return questions.find((question) => question.field === field);
}

function detectDuration(text) {
  const durationMatch = text.match(/(一|二|兩|三|四|五|六|七|八|九|十|\d+|one|two|three|four|five|six|seven|eight|nine|ten)\s*(天|週|周|個月|月|年|day|days|week|weeks|month|months|year|years)/i);
  return durationMatch ? durationMatch[0] : "";
}

function parseSymptomText(text) {
  const normalized = text.trim();
  const noSymptom = /^(無|沒有|無不適|沒有不舒服|目前沒有|none|no|no symptoms|no discomfort)$/iu.test(normalized);
  const bodyPartMap = [
    ["頭頸部", /頭|喉|喉嚨|脖|頸|口腔|牙齦|head|neck|throat|mouth|gum/i],
    ["胸部或呼吸道", /胸|咳|喘|呼吸|痰|肺|chest|cough|breath|breathing|lung|phlegm/i],
    ["腹部或腸胃", /胃|腹|肚|腸|便|排便|脹|噁心|嘔吐|stomach|abdomen|abdominal|bowel|bloating|nausea|vomit|diarrhea|constipation/i],
    ["泌尿系統", /尿|膀胱|腎|血尿|urine|urinary|bladder|kidney/i],
    ["乳房", /乳|胸部硬塊|breast/i],
    ["皮膚或淋巴", /皮膚|痣|淋巴|腫塊|硬塊|skin|mole|lymph|lump|mass/i],
    ["全身狀況", /體重|疲倦|發燒|夜汗|食慾|weight|fatigue|fever|night sweat|appetite/i]
  ];
  const symptomMap = [
    ["疼痛", /痛|疼|刺痛|悶痛|pain|ache|sore/i],
    ["腫塊或硬塊", /腫塊|硬塊|摸到|lump|mass|hard/i],
    ["出血", /血|出血|血便|血尿|blood|bleeding/i],
    ["咳嗽或呼吸不適", /咳|喘|呼吸|cough|breath|breathing|wheez/i],
    ["腸胃不適", /脹|腹瀉|便秘|噁心|嘔吐|胃酸|bloating|diarrhea|constipation|nausea|vomit|reflux/i],
    ["體重或食慾改變", /體重|變瘦|變胖|食慾|weight|appetite/i],
    ["疲倦或睡眠受影響", /疲倦|累|睡|fatigue|tired|sleep/i]
  ];
  const bodyParts = bodyPartMap.filter(([, pattern]) => pattern.test(normalized)).map(([label]) => label);
  const symptoms = symptomMap.filter(([, pattern]) => pattern.test(normalized)).map(([label]) => label);
  const duration = detectDuration(normalized);
  const careSeeking = /未就醫|沒看醫生|尚未就醫|沒有就醫|not yet|have not seen|haven't seen|no doctor|not seen/i.test(normalized)
      ? "尚未就醫"
      : /就醫|看醫生|看診|檢查|門診|急診|doctor|clinic|exam|examination|checked|hospital/i.test(normalized)
        ? "已就醫或已安排檢查"
        : "";
  const severity = /嚴重|很痛|劇痛|影響生活|睡不著|severe|very painful|affect.*daily|cannot sleep/i.test(normalized)
      ? "明顯影響日常"
    : /偶爾|輕微|一點|occasional|mild|slight/i.test(normalized)
      ? "輕微或偶發"
      : "";
  const missing = [];
  if (!noSymptom && !duration) missing.push("持續多久");
  if (!noSymptom && !careSeeking) missing.push("是否已就醫或檢查");
  if (!noSymptom && bodyParts.length === 0 && symptoms.length === 0) missing.push("主要不適內容");
  const followUp = noSymptom
    ? "了解，目前先記錄為最近三個月無明顯身體不適。"
    : missing.length > 0
      ? `我想再確認${missing.join("、")}，可以補充一句嗎？`
      : "我已整理好這段身體狀況補充，接下來可以進行聯絡資料填寫。";

  return {
    raw_text: normalized,
    no_symptom: noSymptom,
    body_parts: bodyParts,
    symptoms,
    duration,
    severity,
    care_seeking: careSeeking,
    missing,
    follow_up: followUp,
    ready_to_close: noSymptom || missing.length === 0
  };
}

function translateFollowUp(parsed) {
  if (parsed.no_symptom) return "Thank you. I have recorded that you have had no obvious physical discomfort in the past three months.";
  if (!parsed.body_parts.length && !parsed.symptoms.length) return "Could you add the main area of discomfort and what it feels like?";
  if (!parsed.duration) return "Could you add approximately how long this has lasted?";
  if (!parsed.care_seeking) return "I would like to confirm whether you have already seen a clinician or had any examination. Could you add one sentence?";
  return "I have enough information for this section. You can save and continue.";
}

function getCurrentModuleIndex() {
  const question = getCurrentQuestion();
  if (!question) return getShownModules().findIndex((item) => item.id === "confirm");
  return getShownModules().findIndex((item) => item.id === question.module);
}

function getModuleFeedback(fromModuleId, toModuleId) {
  const feedback = {
    consent: "已完成知情同意確認。接下來會整理基本資料。",
    basic: "已完成基本資料。接下來會依身體系統詢問最近三個月的症狀。",
    symptoms: "已完成近期症狀整理。接下來會繼續詢問其他健康資訊。",
    female: "已完成女性相關資訊。接下來會詢問菸草與環境暴露。",
    exposure: "已完成菸草與環境暴露評估。接下來會詢問近期壓力、睡眠與情緒狀況。",
    mental: "已完成心理健康評估。接下來會詢問飲食習慣。",
    diet: "已完成飲食習慣評估。接下來會詢問個人病史與家族史。",
    history: "已完成病史與家族史評估。接下來請填寫接收報告的 Email。",
    contact: "已完成聯絡資料。最後請確認本次填答內容。"
  };
  if (!fromModuleId || fromModuleId === toModuleId) return "";
  return currentLang === "en" ? i18n.en.feedback[fromModuleId] || "" : feedback[fromModuleId] || "";
}

function renderConsentNotice() {
  if (currentLang === "en") {
    return `
      <section class="consent-notice" aria-labelledby="consentNoticeTitle">
        <div class="consent-step-guide" id="consentStepGuide" aria-label="${i18n.en.ui.consentStepsTitle}">
          <strong>${i18n.en.ui.consentStepsTitle}</strong>
          <ol>
            <li class="is-current"><span>${i18n.en.ui.consentStep1}</span></li>
            <li><span>${i18n.en.ui.consentStep2}</span></li>
            <li><span>${i18n.en.ui.consentStep3}</span></li>
          </ol>
        </div>
        <div class="consent-reader" id="consentReader">
        <div class="consent-scroll-panel" id="consentScrollPanel" tabindex="0" aria-label="Consent notice. Scroll to the bottom to continue.">
        <div class="consent-notice__section">
          <h3 id="consentNoticeTitle">Data Use and Privacy Notice</h3>
          <dl>
            <div><dt>Who handles the data</dt><dd>EG BioMed Co. Ltd.</dd></div>
            <div><dt>Why we collect it</dt><dd>To organize personalized cancer-related health risk factors, produce your health information report, and support model training and validation.</dd></div>
            <div><dt>What we collect</dt><dd>${forcedReportRecipient
              ? "Basic information such as age, sex, height, and weight; self-reported health information such as recent symptoms, medical history, family history, and lifestyle habits; and the participant name for identification and report preparation. This entrance does not ask you for a personal email address."
              : "Basic information such as age, sex, height, and weight; self-reported health information such as recent symptoms, medical history, family history, and lifestyle habits; and the participant name and email address for identification and report delivery."} Some partner institutions also ask for an identity document number (national ID, resident certificate or passport number), used only to match the questionnaire to that institution's medical record and kept in the same restricted contact record as the participant name.</dd></div>
            <div><dt>How we protect your identity</dt><dd>${forcedReportRecipient
              ? `All questionnaire and health data are de-identified, with a coded record ID used in place of the participant name. The name and code mapping is stored separately in a restricted contact record and is used only to identify the participant and prepare the result report; it is not used as a model feature or included in research analysis. Reports are delivered to the mailbox for ${escapeHtml(forcedReportRecipient.label)}, not to a personal address.`
              : "All questionnaire and health data are de-identified, with a coded record ID used in place of the participant name and email address. The name, email, and code mapping are stored separately in a restricted contact record. The name and email are used only to identify the participant and prepare or deliver the report; they are not used as model features or included in research analysis."}</dd></div>
            <div><dt>Where it is stored</dt><dd>Microsoft cloud servers in the United States, which meet GDPR and SOC 2 Type II security standards.</dd></div>
            <div><dt>How long it is kept</dt><dd>Research and contact records are kept separately for 5 years from the date of completion. At the end of this period, the contact record and the mapping between your identity and coded record ID will be deleted. The research record will either be destroyed or retained only in a form that can no longer be linked back to you.</dd></div>
            <div><dt>Who may use it</dt><dd>Only authorized EG BioMed staff responsible for research and model validation may use the de-identified data. We will not sell your data or provide it to other companies for advertising, marketing, or unrelated commercial use.</dd></div>
            <div><dt>Overseas processing</dt><dd>Your data are transmitted to and processed on Microsoft servers in the United States.</dd></div>
            <div><dt>Questions and your rights</dt><dd>During the 5-year retention period, authorized privacy staff can use the separately stored code mapping to locate your record and assist with a request to access, correct, or delete it. Contact egbiomedai@eg-bio.com; we aim to respond within 15 business days. After the retention period ends and the code mapping has been deleted, we will no longer be able to identify a specific record as yours.</dd></div>
          </dl>
        </div>
        <div class="consent-notice__section consent-notice__section--warning">
          <h3>Model and response information</h3>
          <p>Please answer according to your actual situation. Incomplete or inaccurate self-reported information may affect the personalized summary.</p>
          <p>This service uses models at an internal proof-of-concept stage. Results may be affected by research data and methodological limitations and require continued validation. The report provides health risk factor organization and health education information, not a diagnosis or screening result.</p>
          <button class="text-link inline-info-link" type="button" data-open-service-info>View full service information and limitations</button>
        </div>
        </div>
        <div class="consent-reader__veil" aria-hidden="true"></div>
        <button class="consent-reader__more" id="consentScrollMoreBtn" type="button" aria-controls="consentScrollPanel">${i18n.en.ui.consentKeepReading}</button>
        </div>
        <div class="consent-read-dock" id="consentReadDock">
          <div class="consent-read-meter">
            <div class="consent-read-progress" id="consentReadProgress" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0" aria-label="${i18n.en.ui.consentReadProgress}">
              <span class="consent-read-progress__bar" id="consentReadProgressBar"></span>
            </div>
            <span class="consent-read-percent" id="consentReadPercent" aria-hidden="true">0%</span>
          </div>
          <span class="consent-scroll-status" id="consentScrollStatus" aria-live="polite">${ui("consentScrollPrompt")}</span>
          <button class="secondary-action consent-read-action" id="unlockConsentBtn" type="button" disabled>${i18n.en.ui.consentUnlock}</button>
        </div>
      </section>
    `;
  }
  return `
    <section class="consent-notice" aria-labelledby="consentNoticeTitle">
      <div class="consent-step-guide" id="consentStepGuide" aria-label="本頁操作方式">
        <strong>請依照以下 3 個步驟完成知情同意</strong>
        <ol>
          <li class="is-current"><span>在下面這個框<b>裡面</b>往下滑，讀完告知事項</span></li>
          <li><span>按下開啟後的按鈕</span></li>
          <li><span>勾選三個確認項目</span></li>
        </ol>
      </div>
      <div class="consent-reader" id="consentReader">
      <div class="consent-scroll-panel" id="consentScrollPanel" tabindex="0" aria-label="知情同意告知事項，請滑動至最後以繼續">
      <div class="consent-notice__section">
        <h3 id="consentNoticeTitle">資料使用與隱私告知事項</h3>
        <dl>
          <div><dt>由誰處理資料</dt><dd>愛立基生醫股份有限公司（EG BioMed Co. Ltd.）。</dd></div>
          <div><dt>為什麼收集</dt><dd>用來整理個人化癌症相關健康風險因子、製作您的健康資訊報告，以及進行模型訓練與驗證。</dd></div>
          <div><dt>會收集哪些資料</dt><dd>${forcedReportRecipient
            ? "年齡、性別、身高、體重等基本資料；近期症狀、病史、家族史與生活習慣等自行填寫的健康資料；以及辨識受試者與製作報告所需的姓名。此入口不會向您索取個人 Email。"
            : "年齡、性別、身高、體重等基本資料；近期症狀、病史、家族史與生活習慣等自行填寫的健康資料；以及辨識受試者與寄送報告所需的姓名及 Email。"}部分合作院所另會要求身分證明文件號碼（身分證字號，或居留證、護照號碼），僅用於與該院病歷核對，與姓名存放在同一份限制權限的聯絡資料表中。</dd></div>
          <div><dt>如何保護您的身分</dt><dd>${forcedReportRecipient
            ? `問卷與健康資料皆已去識別化處理，並以代碼編號取代姓名。姓名與代碼的對應資料會另外存放在限制權限的聯絡資料表中，只用來辨識受試者與製作結果報告，不會作為模型特徵，也不會納入研究分析。報告寄送使用的是${escapeHtml(forcedReportRecipient.label)}的信箱，不是您的個人信箱。`
            : "問卷與健康資料皆已去識別化處理，並以代碼編號取代姓名與 Email。姓名、Email 與代碼的對應資料會另外存放在限制權限的聯絡資料表中。姓名與 Email 只用來辨識受試者、製作及寄送結果報告，不會作為模型特徵，也不會納入研究分析。"}</dd></div>
          <div><dt>資料存放在哪裡</dt><dd>Microsoft 位於美國的雲端伺服器，符合 GDPR 與 SOC 2 Type II 安全標準。</dd></div>
          <div><dt>保存多久</dt><dd>研究資料與聯絡資料會分開保存，自填寫日起保存 5 年。期滿後會刪除聯絡資料及可將代碼連回個人的對應關係；研究資料則會銷毀，或僅以無法再連回您的形式保留。</dd></div>
          <div><dt>誰可以使用</dt><dd>只有愛立基生醫內部經授權、負責研究與模型驗證的工作人員可以使用去識別化資料。我們不會販售您的資料，也不會提供其他公司作廣告、行銷或與本服務無關的商業用途。</dd></div>
          <div><dt>資料會傳到國外嗎</dt><dd>資料會傳送至 Microsoft 位於美國的伺服器儲存及處理。</dd></div>
          <div><dt>有問題或想行使權利</dt><dd>在 5 年保存期間內，經授權的個資管理人員可透過分開保存的代碼對應資料找到您的紀錄，並協助辦理查閱、更正或刪除。請聯繫 egbiomedai@eg-bio.com，我們預計於 15 個工作日內回覆。保存期滿並刪除代碼對應關係後，我們將無法再確認哪一筆研究資料屬於您。</dd></div>
        </dl>
      </div>
      <div class="consent-notice__section consent-notice__section--warning">
        <h3>模型與填答說明</h3>
        <p>請依照實際狀況填答。自行填寫的資料若不完整或不正確，可能影響個人化整理結果。</p>
        <p>本服務使用內部概念驗證階段的模型，結果會受研究資料與方法限制影響，並仍需持續驗證。報告提供健康風險因子整理與健康教育資訊，不是診斷或篩檢結果。</p>
        <button class="text-link inline-info-link" type="button" data-open-service-info>查看完整服務說明與限制</button>
      </div>
      </div>
      <div class="consent-reader__veil" aria-hidden="true"></div>
      <button class="consent-reader__more" id="consentScrollMoreBtn" type="button" aria-controls="consentScrollPanel">繼續往下讀</button>
      </div>
      <div class="consent-read-dock" id="consentReadDock">
        <div class="consent-read-meter">
          <div class="consent-read-progress" id="consentReadProgress" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0" aria-label="閱讀進度">
            <span class="consent-read-progress__bar" id="consentReadProgressBar"></span>
          </div>
          <span class="consent-read-percent" id="consentReadPercent" aria-hidden="true">0%</span>
        </div>
        <span class="consent-scroll-status" id="consentScrollStatus" aria-live="polite">${ui("consentScrollPrompt")}</span>
        <button class="secondary-action consent-read-action" id="unlockConsentBtn" type="button" disabled>我已閱讀上述告知事項</button>
      </div>
    </section>
  `;
}

function renderModules() {
  const activeModuleIndex = getCurrentModuleIndex();
  moduleList.innerHTML = getShownModules().map((module, index) => {
    const state = index < activeModuleIndex ? "is-done" : index === activeModuleIndex ? "is-active" : "";
    const [moduleTitle] = getModuleCopy(module);
    return `
      <li class="${state}">
        <span class="module-index">${index < activeModuleIndex ? "✓" : index + 1}</span>
        <span>${moduleTitle}</span>
      </li>
    `;
  }).join("");

  const activeModule = getShownModules()[activeModuleIndex] || modules.at(-1);
  const [title, summary] = getModuleCopy(activeModule);
  sectionTitle.textContent = title;
  sectionSummary.textContent = summary;
}

// A note is optional. Printed unconditionally, a question without one showed
// the word "undefined" under its title (personal_cancer_other_care).
function renderQuestionNote(note) {
  return note ? `<p class="question-note">${note}</p>` : "";
}

function renderQuestion() {
  const question = getCurrentQuestion();
  parseCard.hidden = true;
  const savedValue = question ? answers[question.field]?.value : null;
  multiSelection = new Set(Array.isArray(savedValue) ? savedValue : []);

  if (!question) {
    renderConfirmation();
    return;
  }

  renderModules();
  inputZone.hidden = false;
  inputZone.classList.toggle("input-zone--consent", question.id === "consent_acknowledgement");
  panelFooter.hidden = false;
  const cannotSkip = question.id === "consent_acknowledgement" || ["name", "email"].includes(question.type) || question.module === "staff";
  skipBtn.hidden = !question.required || cannotSkip;
  skipBtn.disabled = cannotSkip;
  guideMessage.textContent = question.module === "symptoms"
    ? (currentLang === "en"
      ? "I will help you review recent symptoms by body system. Select all symptoms that match your situation."
      : "接下來會依身體系統整理近期症狀，請勾選所有符合您狀況的項目。")
    : currentIndex === 0 ? ui("guideIntro") : ui("guideDefault");

  const activeQuestions = getActiveQuestions();
  const progress = Math.round(((currentIndex + 1) / activeQuestions.length) * 100);
  const questionCopy = getQuestionCopy(question);
  questionArea.innerHTML = `
    <div class="exploration-progress" aria-label="${currentLang === "en" ? ui("progress") : "健康探索進度"} ${progress}%">
      <div class="exploration-progress__track">
        <span class="exploration-progress__bar" style="--progress:${progress}%"></span>
      </div>
    </div>
    ${moduleFeedback ? `<p class="module-feedback">${moduleFeedback}</p>` : ""}
    <p class="question-meta">${currentLang === "en" ? `${ui("questionCount")} ${currentIndex + 1} ${ui("of")} ${activeQuestions.length}` : `第 ${currentIndex + 1} 題 / 共 ${activeQuestions.length} 題`}</p>
    <h2 class="question-title">${questionCopy.title}${question.required ? '<span class="required-mark"> *</span>' : ""}</h2>
    ${questionIllustrationFor(question) ? `<img class="question-illustration" src="${questionIllustrationFor(question)}" alt="" />` : ""}
    ${question.isSymptomGroup ? `
      <div class="symptom-reminder" role="note">
        <strong>${currentLang === "en" ? "How to answer" : "填答提醒"}</strong>
        <p>${currentLang === "en" ? symptomReminderEn : symptomReminderZh}</p>
        <p>${currentLang === "en"
          ? "On this page, select the symptom items directly. If none apply, select “None of the above.”"
          : "本頁以症狀項目呈現，請直接勾選符合的項目；若都沒有，請選「以上皆無」。"}</p>
      </div>
    ` : ""}
    ${renderQuestionNote(questionCopy.note)}
    ${question.id === "consent_acknowledgement" ? renderConsentNotice() : ""}
  `;
  moduleFeedback = "";

  configureAnswerModes(question);
  renderQuickInput(question);
  setupConsentGate(question);
  freeText.value = "";
  backBtn.disabled = currentIndex === 0;
}

// Air left above the question block so it does not sit flush against the top
// of the window.
const questionScrollOffset = 12;

// How long the alignment is held against late layout shifts above the panel.
// Long enough for a question illustration or a landing-page image to finish
// arriving and push the panel down; short enough that it is over before the
// next answer.
const questionScrollHoldMs = 400;

// Every move between questions lands the question block at the top of the
// window, so the first thing read is the question itself.
//
// Without this the browser keeps the old scroll position, and the position
// that suited the previous question's options is wrong for the next
// question's title: the title, the progress bar and the counter all end up
// above the fold, and the page opens on an input box with nothing on screen
// explaining it. Measured after the consent block, the next question starts
// nearly 300px too high.
//
// Deliberately NOT called from renderQuestion(). That also runs on first
// paint, on the language toggle, and when the entrance's delivery flags come
// back from the server -- none of those is a move to a new question, and
// scrolling on any of them would pull the page out from under someone who is
// mid-sentence. The three places that really do change question call this
// themselves.
function scrollQuestionIntoView() {
  if (!questionArea) return;

  let released = false;
  const release = () => { released = true; };
  // Anything that means "I am steering now" ends the hold immediately. The
  // page must never fight the person using it, and this is the only reason it
  // could.
  const releaseEvents = ["wheel", "pointerdown", "keydown"];
  releaseEvents.forEach((name) => window.addEventListener(name, release, { passive: true }));
  const stopListening = () => releaseEvents.forEach((name) => window.removeEventListener(name, release));

  const deadline = Date.now() + questionScrollHoldMs;

  const align = () => {
    if (released) return stopListening();

    // The block itself is measured with offsetTop, not with a rect: one frame
    // in, it is part-way through its 220ms entry animation, which translates
    // it. A rect reports that translation and offsetTop does not, so a rect
    // parks the question a few pixels high -- by a different few pixels each
    // time, depending where in the animation the frame landed.
    //
    // Its container is measured with a rect rather than by walking offsetTop
    // up to the document, because that walk needs every ancestor above to
    // have its final height. A rect is relative to the window, so it is
    // whatever is true in this frame.
    const anchor = questionArea.offsetParent;
    if (!anchor) return stopListening();
    const top = Math.max(0, anchor.getBoundingClientRect().top + window.scrollY + questionArea.offsetTop - questionScrollOffset);
    if (Math.abs(window.scrollY - top) > 1) window.scrollTo(0, top);

    // Held across frames rather than done once, and the first frame is not
    // optional either.
    //
    // The first frame: answering a long question for a short one makes the
    // document shorter, and the browser has a scroll correction of its own
    // pending for that -- clamping the old offset to the new maximum.
    // Scrolling synchronously loses that race and the correction puts the
    // page back where it was.
    //
    // The later frames: the panel can still move afterwards, when an image
    // above it finally claims its height. Re-reading the position each frame
    // costs nothing and turns an intermittent near miss into a landing.
    if (Date.now() < deadline) requestAnimationFrame(align);
    else stopListening();
  };

  requestAnimationFrame(align);
}

// Arriving at a new question is two things, and they belong together: the
// block goes to the top of the window, and its heading takes focus. One entry
// point, so a path cannot pick up one half and miss the other.
function enterQuestion() {
  scrollQuestionIntoView();
  focusQuestionHeading();
}

// Without this, whoever is not using a mouse loses the thread. The option
// button just pressed is gone with the rest of the old question, so focus
// falls back to <body>: a screen reader says nothing about the question that
// replaced it, and the next Tab restarts from the top of the page -- through
// the language buttons and the whole landing page -- to get back to the
// answer being given.
//
// The heading is the right thing to focus, not the first option: it is what
// the question actually is, it is read out on focus, and Tab from there goes
// straight into the options. Focusing the input instead would be convenient
// on a desktop and wrong on a phone, where it raises the keyboard over a
// question nobody has read yet.
function focusQuestionHeading() {
  const heading = questionArea?.querySelector(".question-title");
  if (!heading) return;
  // Reachable by script, never by Tab: it is a heading, not a control.
  heading.setAttribute("tabindex", "-1");
  // preventScroll because scrollQuestionIntoView is already handling where
  // the page sits. A browser without it ignores the option and scrolls the
  // heading into view instead -- the same destination by a rougher road, and
  // the held alignment corrects it on the next frame.
  heading.focus({ preventScroll: true });
}

function setupConsentGate(question) {
  if (question.id !== "consent_acknowledgement") return;
  const unlockButton = document.querySelector("#unlockConsentBtn");
  const optionHint = document.querySelector("#consentOptionHint");
  const scrollPanel = document.querySelector("#consentScrollPanel");
  const scrollStatus = document.querySelector("#consentScrollStatus");
  const reader = document.querySelector("#consentReader");
  const readDock = document.querySelector("#consentReadDock");
  const progressTrack = document.querySelector("#consentReadProgress");
  const progressBar = document.querySelector("#consentReadProgressBar");
  const progressLabel = document.querySelector("#consentReadPercent");
  const moreButton = document.querySelector("#consentScrollMoreBtn");
  const steps = Array.from(document.querySelectorAll("#consentStepGuide li"));
  consentNoticeReachedEnd = consentNoticeReachedEnd || consentNoticeRead;

  // 12px rather than 0: sub-pixel layout, a trailing margin, or a browser that
  // rounds the scroll position can leave a couple of pixels that nobody can
  // scroll away, and the gate would never open.
  const END_SLACK = 12;
  const distanceToEnd = () => (scrollPanel
    ? scrollPanel.scrollHeight - scrollPanel.scrollTop - scrollPanel.clientHeight
    : 0);

  // Which of the three steps is being done right now. The strip sits outside
  // the scrolling box, so this is on screen the whole time -- the previous
  // version put the instructions inside the box, where step 1 told you to
  // scroll and then scrolled away.
  const markCurrentStep = () => {
    const current = consentNoticeRead ? 2 : consentNoticeReachedEnd ? 1 : 0;
    steps.forEach((step, index) => {
      step.classList.toggle("is-current", index === current);
      step.classList.toggle("is-done", index < current);
    });
  };

  // The bar answers the question the old design left open: how much of this is
  // there? A short thumb on a scrollbar says it too, but only on a desktop --
  // a phone draws no scrollbar at all until the finger is already moving,
  // which is exactly when it is too late to be a hint.
  const updateReadingMeter = () => {
    if (!scrollPanel) return;
    // A panel that is not laid out yet reports 0 for both heights, which reads
    // as "there is nothing left to scroll". Until it can be measured, saying
    // nothing is the only honest answer. This is reachable: at a forced-
    // recipient entrance applyForcedConsentCopy re-renders this question when
    // the delivery flags arrive, and the meter was then showing 100% at the
    // top of a notice nobody had read.
    if (!scrollPanel.clientHeight) return;
    const scrollable = scrollPanel.scrollHeight - scrollPanel.clientHeight;
    const atEnd = scrollable <= END_SLACK || distanceToEnd() <= END_SLACK;
    const ratio = scrollable <= END_SLACK ? 1 : Math.min(1, Math.max(0, scrollPanel.scrollTop / scrollable));
    // Position drives the veil and the pill, because both are claims about
    // what is below the fold right now. The bar follows the gate instead: once
    // the end has been reached it stays full, so scrolling back to re-read
    // something never looks like progress being taken away.
    const percent = consentNoticeReachedEnd ? 100 : Math.round(ratio * 100);

    if (progressBar) progressBar.style.width = `${percent}%`;
    if (progressTrack) progressTrack.setAttribute("aria-valuenow", String(percent));
    // aria-hidden, and deliberately: the percentage changes on every frame of
    // a scroll, and the status line beside it is a live region. Announcing
    // "31%... 34%... 38%" over the top of the notice would be its own barrier.
    if (progressLabel) progressLabel.textContent = `${percent}%`;
    reader?.classList.toggle("is-at-end", atEnd);
    readDock?.classList.toggle("is-complete", consentNoticeReachedEnd);
  };
  const updateConsentControls = () => {
    document.querySelectorAll(".option-button").forEach((button) => {
      button.disabled = !consentNoticeRead;
      button.classList.toggle("is-disabled", !consentNoticeRead);
    });
    const saveButton = document.querySelector("#saveMultiBtn");
    if (saveButton) saveButton.disabled = !consentNoticeRead || multiSelection.size < 3;
    if (optionHint) {
      optionHint.textContent = consentNoticeRead
        ? (currentLang === "en" ? i18n.en.ui.consentOptionsReady : "現在請勾選下方三個確認項目。三項都勾選後，再按「三項都已勾選，繼續填寫」。")
        : (currentLang === "en" ? i18n.en.ui.consentOptionsLocked : "下方三個確認項目目前尚未開啟。請在上方的閱讀框「裡面」往下滑到最後，再按下框下方的按鈕。");
      optionHint.classList.toggle("is-ready", consentNoticeRead);
    }
    if (unlockButton) {
      unlockButton.disabled = consentNoticeRead || !consentNoticeReachedEnd;
      unlockButton.classList.toggle("is-ready", consentNoticeReachedEnd && !consentNoticeRead);
      unlockButton.textContent = consentNoticeRead
        ? ui("consentUnlocked")
        : (currentLang === "en" ? ui("consentUnlock") : "我已閱讀，開始勾選同意事項");
    }
    if (scrollStatus) {
      scrollStatus.textContent = consentNoticeRead
        ? (currentLang === "en" ? i18n.en.ui.consentOptionsReady : "已完成閱讀，請勾選下方三個確認項目。")
        : ui(consentNoticeReachedEnd ? "consentScrollReady" : "consentScrollPrompt");
    }
    markCurrentStep();
    updateReadingMeter();
  };
  updateConsentControls();
  const checkScrollProgress = () => {
    if (!scrollPanel) return;
    // Runs on every scroll now, not only until the gate opens: the veil and
    // the pill describe where the reader is, and someone who scrolls back up
    // to check a sentence does have content below them again.
    // Same measurement, same reason to distrust it -- and here the stakes are
    // higher: an unmeasurable panel would open the gate on its own, which is
    // the one thing this gate exists to prevent.
    if (!consentNoticeReachedEnd && scrollPanel.clientHeight > 0 && distanceToEnd() <= END_SLACK) {
      consentNoticeReachedEnd = true;
      updateConsentControls();
      return;
    }
    updateReadingMeter();
  };
  scrollPanel?.addEventListener("scroll", checkScrollProgress, { passive: true });
  requestAnimationFrame(checkScrollProgress);

  // An instruction tells people what to do; this does it for them. "Scroll
  // inside the box" is the step the feedback said nobody realised was being
  // asked of them, and on a phone the box and the page scroll the same way,
  // so the instruction alone is ambiguous in a way a button is not.
  moreButton?.addEventListener("click", () => {
    if (!scrollPanel) return;
    // Just under a full screenful, so the last couple of lines stay on screen
    // and the sentence can be picked back up -- the same overlap Page Down
    // has always had.
    const step = Math.max(120, Math.round(scrollPanel.clientHeight * 0.82));
    // Assigning scrollTop, not scrollBy({ behavior: "smooth" }). Measured in
    // the preview: with smooth, every other press was swallowed -- the scroll
    // position did not move at all, twice out of four presses. A button whose
    // whole purpose is "move me down" cannot do nothing half the time; that
    // is the same dead end the feedback is about. Instant and certain beats
    // animated and occasionally ignored.
    scrollPanel.scrollTop += step;
    // Update straight away rather than waiting for the scroll event. The
    // browser coalesces those and can deliver them a frame or two later, and
    // a meter that does not move the instant the button is pressed reads as a
    // button that did not work.
    checkScrollProgress();
  });
  unlockButton?.addEventListener("click", () => {
    if (!consentNoticeReachedEnd) return;
    consentNoticeRead = true;
    updateConsentControls();
    document.querySelector("#consentOptionHint")?.scrollIntoView({ behavior: "smooth", block: "center" });
  });
}

function configureAnswerModes(question) {
  const modeTabs = document.querySelector(".mode-tabs");
  const quickTab = document.querySelector('[data-mode="quick"]');
  const textTab = document.querySelector('[data-mode="text"]');
  const voiceTab = document.querySelector('[data-mode="voice"]');
  const textAvailable = question.type === "text";

  modeTabs.hidden = !textAvailable;
  quickTab.hidden = textAvailable;
  textTab.hidden = !textAvailable;
  voiceTab.hidden = !textAvailable;
  voiceTab.textContent = currentLang === "en" ? ui("voice") : "語音回答（建立中）";

  activeMode = textAvailable ? "text" : "quick";
  document.querySelectorAll(".mode-tab").forEach((item) => {
    item.classList.toggle("is-active", item.dataset.mode === activeMode);
  });

  quickOptions.hidden = textAvailable;
  freeAnswer.hidden = !textAvailable;
  voiceAnswer.hidden = true;
  parseTextBtn.textContent = currentLang === "en" ? ui("saveContinue") : "儲存並繼續";
}

function renderLlmPanel(parsed) {
  if (!parsed || !parsed.raw_text) {
    parseCard.innerHTML = `
      <div class="llm-chat">
        <div class="llm-chat-row llm-chat-row--guide">
          <div class="llm-chat-avatar" aria-hidden="true">
            <img src="assets/ai-health-guide-character.png" alt="" />
          </div>
          <div class="llm-chat-bubble">
            <p class="eyebrow">AI Health Guide</p>
            <p>${currentLang === "en" ? i18n.en.ui.aiTypePrompt : "你輸入後，我會即時整理身體不適的重點，必要時再提出一個追問。"}</p>
          </div>
        </div>
      </div>
    `;
    parseCard.hidden = false;
    return;
  }

  const joiner = currentLang === "en" ? ", " : "、";
  const fieldLabel = (label) => currentLang === "en" ? i18n.en.symptom[label] || label : label;
  const summaryItems = parsed.no_symptom
    ? [tx("最近三個月：無明顯身體不適")]
    : [
      parsed.body_parts.length ? `${fieldLabel("部位")}：${parsed.body_parts.map(tx).join(joiner)}` : "",
      parsed.symptoms.length ? `${fieldLabel("狀況")}：${parsed.symptoms.map(tx).join(joiner)}` : "",
      parsed.duration ? `${fieldLabel("持續時間")}：${parsed.duration}` : "",
      parsed.severity ? `${fieldLabel("影響程度")}：${tx(parsed.severity)}` : "",
      parsed.care_seeking ? `${fieldLabel("就醫狀態")}：${tx(parsed.care_seeking)}` : ""
    ].filter(Boolean);

  parseCard.innerHTML = `
    <div class="llm-chat">
      <div class="llm-chat-row llm-chat-row--user">
        <div class="llm-chat-bubble llm-chat-bubble--user">${escapeHtml(parsed.raw_text)}</div>
      </div>
      <div class="llm-chat-row llm-chat-row--guide">
        <div class="llm-chat-avatar" aria-hidden="true">
          <img src="assets/ai-health-guide-character.png" alt="" />
        </div>
        <div class="llm-chat-bubble">
          <p class="eyebrow">AI Health Guide</p>
          <h3>${parsed.ready_to_close ? (currentLang === "en" ? i18n.en.ui.aiSummaryReady : "我先幫你整理好了") : (currentLang === "en" ? i18n.en.ui.aiSummaryDraft : "我先幫你整理目前資訊")}</h3>
          <ul class="llm-summary-list">
            ${summaryItems.length ? summaryItems.map((item) => `<li>${escapeHtml(item)}</li>`).join("") : `<li>${currentLang === "en" ? i18n.en.ui.aiShortText : "目前文字較簡短，尚需要補充主要不適內容。"}</li>`}
          </ul>
        </div>
      </div>
      <div class="llm-chat-row llm-chat-row--guide">
        <div class="llm-chat-avatar llm-chat-avatar--small" aria-hidden="true">
          <img src="assets/ai-health-guide-character.png" alt="" />
        </div>
        <div class="llm-chat-bubble llm-chat-bubble--follow">${escapeHtml(currentLang === "en" ? translateFollowUp(parsed) : parsed.follow_up)}</div>
      </div>
      <p class="helper-text">${currentLang === "en" ? i18n.en.ui.aiDisclaimer : "這只是協助整理你輸入的內容，不代表醫療診斷。"}</p>
    </div>
  `;
  parseCard.hidden = false;
}

function renderQuickInput(question) {
  quickOptions.innerHTML = "";
  const questionCopy = getQuestionCopy(question);

  if (question.type === "email") {
    // Some entrances deliver every report to one mailbox rather than to the
    // person answering -- a clinic collecting in person, where respondents
    // often have no email and the clinic prints the reports and hands them
    // over. The server overwrites the address either way
    // (lib/report-recipients.js), so the questionnaire would work without this
    // branch: the person would be asked for an email, give one, and never
    // learn it was disregarded. Being asked for something that is then thrown
    // away is not a small wrinkle on a form that also collects consent.
    if (forcedReportRecipient) {
      quickOptions.innerHTML = `
        <div class="number-entry">
          <input id="emailInput" type="email" value="${escapeHtml(forcedReportRecipient.email)}" readonly aria-readonly="true" />
          <button class="secondary-action" id="saveEmailBtn" type="button">${ui("saveContinue")}</button>
        </div>
      `;
      document.querySelector("#saveEmailBtn").addEventListener("click", () => {
        saveAnswer(forcedReportRecipient.email, "email_forced");
      });
      return;
    }

    quickOptions.innerHTML = `
      <div class="number-entry">
        <input id="emailInput" type="email" inputmode="email" autocomplete="email" placeholder="${questionCopy.placeholder || "name@example.com"}" />
        <button class="secondary-action" id="saveEmailBtn" type="button">${ui("saveContinue")}</button>
      </div>
    `;
    document.querySelector("#saveEmailBtn").addEventListener("click", () => {
      const value = document.querySelector("#emailInput").value.trim();
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) {
        showInlineNotice(currentLang === "en" ? i18n.en.ui.invalidEmail : "請輸入有效的 Email。");
        return;
      }
      saveAnswer(value, "email_input");
    });
    return;
  }

  if (question.type === "name") {
    quickOptions.innerHTML = `
      <div class="number-entry">
        <input id="fullNameInput" type="text" autocomplete="name" maxlength="100" placeholder="${questionCopy.placeholder || (currentLang === "en" ? "Full name" : "請輸入姓名")}" />
        <button class="secondary-action" id="saveFullNameBtn" type="button">${ui("saveContinue")}</button>
      </div>
    `;
    document.querySelector("#saveFullNameBtn").addEventListener("click", () => {
      const value = document.querySelector("#fullNameInput").value.replace(/\s+/gu, " ").trim();
      if (!value || value.length > 100 || /[<>\u0000-\u001f\u007f]/u.test(value)) {
        showInlineNotice(currentLang === "en" ? "Please enter a valid participant name." : "請輸入有效的受試者姓名。");
        return;
      }
      saveAnswer(value, "name_input");
    });
    return;
  }

  // A short one-line text: the research staff's medical record number and
  // hospital. Same treatment as the name field -- whitespace collapsed, no
  // angle brackets or control characters -- with the question's own maxLength.
  if (question.type === "shorttext") {
    const maxLength = Number.isInteger(question.maxLength) ? question.maxLength : 50;
    const placeholder = questionCopy.placeholder || (currentLang === "en" ? "Please enter your answer" : "請輸入您的回答");
    quickOptions.innerHTML = `
      <div class="number-entry">
        <input id="shortTextInput" type="text" autocomplete="off" maxlength="${maxLength}" placeholder="${escapeHtml(placeholder)}" />
        <button class="secondary-action" id="saveShortTextBtn" type="button">${ui("saveContinue")}</button>
      </div>
    `;
    const input = document.querySelector("#shortTextInput");
    const saved = answers[question.field]?.value;
    input.value = typeof saved === "string" ? saved : "";
    document.querySelector("#saveShortTextBtn").addEventListener("click", () => {
      const value = normalizeShortText(input.value);
      if (!value || value.length > maxLength || /[<>]/u.test(value)) {
        showInlineNotice(currentLang === "en"
          ? `Please enter up to ${maxLength} characters, without < or >.`
          : `請輸入 ${maxLength} 字以內，且不含 < 或 >。`);
        return;
      }
      saveAnswer(value, "shorttext_input");
    });
    return;
  }

  if (question.type === "longtext") {
    const maxLength = getLongTextMaxLength(question);
    const savedValue = answers[question.field]?.source === "uncertain" ? "" : answers[question.field]?.value;
    const placeholder = questionCopy.placeholder || (currentLang === "en" ? "Please enter your answer" : "請輸入您的回答");
    quickOptions.innerHTML = `
      <div class="longtext-entry">
        <textarea id="longTextInput" rows="5" maxlength="${maxLength}" placeholder="${escapeHtml(placeholder)}" aria-describedby="longTextCounter"></textarea>
        <p class="longtext-counter" id="longTextCounter" aria-live="polite"></p>
        <button class="secondary-action" id="saveLongTextBtn" type="button">${ui("saveContinue")}</button>
      </div>
    `;
    const input = document.querySelector("#longTextInput");
    const counter = document.querySelector("#longTextCounter");
    // Set as a property, not inside the template: the respondent's own words
    // never pass through innerHTML.
    input.value = typeof savedValue === "string" ? savedValue : "";
    const updateCounter = () => {
      counter.textContent = currentLang === "en"
        ? `${input.value.length} / ${maxLength} characters`
        : `${input.value.length} / ${maxLength} 字`;
    };
    input.addEventListener("input", updateCounter);
    updateCounter();
    document.querySelector("#saveLongTextBtn").addEventListener("click", () => {
      const validationMessage = getLongTextValidationMessage(question, input.value);
      if (validationMessage) {
        showInlineNotice(validationMessage);
        return;
      }
      const value = normalizeLongText(input.value);
      saveAnswer(value, value ? "longtext_input" : "longtext_blank");
    });
    return;
  }

  if (question.type === "text") {
    freeText.placeholder = questionCopy.placeholder || (currentLang === "en" ? "Please enter your answer" : "請輸入您的回答");
    llmDraft = null;
    renderLlmPanel(null);
    return;
  }

  if (question.type === "number") {
    const bounds = getNumberBounds(question);
    quickOptions.innerHTML = `
      <div class="number-entry">
        <input id="numberInput" type="number" inputmode="numeric"${bounds ? ` min="${bounds.min}" max="${bounds.max}" step="${bounds.step}"` : ""} placeholder="${questionCopy.placeholder || (currentLang === "en" ? "Enter a number" : "輸入數字")}" />
        <button class="secondary-action" id="saveNumberBtn" type="button">${ui("saveContinue")}</button>
      </div>
    `;
    document.querySelector("#saveNumberBtn").addEventListener("click", () => {
      const value = document.querySelector("#numberInput").value.trim();
      if (!value) {
        showInlineNotice(currentLang === "en" ? i18n.en.ui.numberRequired : "請先輸入數字，或使用「不確定怎麼回答」。");
        return;
      }
      const validationMessage = getNumberValidationMessage(question, value);
      if (validationMessage) {
        showInlineNotice(validationMessage);
        return;
      }
      saveAnswer(value, "number_input");
    });
    return;
  }

  if (question.type === "matrix") {
    renderFrequencyMatrix(question);
    return;
  }

  if (question.type === "diet-matrix") {
    renderDietMatrix(question);
    return;
  }

  if (question.type === "grouped-matrix") {
    renderGroupedMatrix(question);
    return;
  }

  if (question.type === "multi") {
    const isConsentQuestion = question.id === "consent_acknowledgement";
    const isSymptomQuestion = question.isSymptomGroup === true;
    const hasExclusiveNoneOption = Boolean(question.noneOption);
    const exclusiveOptions = new Set([question.noneOption, question.unknownOption].filter(Boolean));
    const visibleOptions = question.options.filter((option) => {
      if (!isSymptomQuestion || getAnswerValue(answers, "demographics.sex") === "女性") return true;
      const definition = question.symptomDefinitions?.find(([label]) => label === option);
      return !definition?.[3];
    });
    quickOptions.innerHTML = `
      ${isConsentQuestion ? `<div class="consent-option-hint" id="consentOptionHint"></div>` : ""}
      <div class="multi-options${isSymptomQuestion ? " multi-options--symptoms" : ""}${visibleOptions.some((option) => illustrationFor(option, question)) ? " multi-options--pictures" : ""}">
        ${visibleOptions.map((option) => `
          <button class="option-button option-button--multi${isConsentQuestion ? " option-button--consent" : ""}${isSymptomQuestion ? " option-button--symptom" : ""}${option === question.noneOption ? " option-button--none" : ""}${illustrationFor(option, question) ? " option-button--illustrated" : ""}" type="button" data-value="${option}" aria-pressed="false">${illustrationFor(option, question) ? `<img class="option-illustration" src="${illustrationFor(option, question)}" alt="" />` : ""}<span class="option-label">${tx(option)}</span></button>
        `).join("")}
      </div>
      ${illustrationCreditHtml(visibleOptions)}
      <button class="secondary-action" id="saveMultiBtn" type="button">${isConsentQuestion ? (currentLang === "en" ? i18n.en.ui.consentContinue : "三項都已勾選，繼續填寫") : ui("saveContinue")}</button>
    `;

    const updateMultiButtons = () => {
      quickOptions.querySelectorAll(".option-button--multi").forEach((button) => {
        const selected = multiSelection.has(button.dataset.value);
        button.classList.toggle("is-selected", selected);
        button.setAttribute("aria-pressed", String(selected));
      });
    };

    quickOptions.querySelectorAll(".option-button--multi").forEach((button) => {
      button.addEventListener("click", () => {
        const value = button.dataset.value;
        if (multiSelection.has(value)) {
          multiSelection.delete(value);
        } else if (exclusiveOptions.has(value)) {
          multiSelection.clear();
          multiSelection.add(value);
        } else {
          exclusiveOptions.forEach((exclusiveOption) => multiSelection.delete(exclusiveOption));
          multiSelection.add(value);
        }
        updateMultiButtons();
        if (isConsentQuestion) {
          const saveButton = document.querySelector("#saveMultiBtn");
          if (saveButton) saveButton.disabled = !consentNoticeRead || multiSelection.size < (question.minSelected || 1);
        }
      });
    });
    updateMultiButtons();

    document.querySelector("#saveMultiBtn").addEventListener("click", () => {
      const selected = [...multiSelection];
      const minSelected = question.minSelected || 1;
      if (selected.length < minSelected) {
        showInlineNotice(question.minSelected
          ? (currentLang === "en" ? i18n.en.ui.consentRequired : "請完整勾選三項確認聲明後再繼續。")
          : (currentLang === "en" ? i18n.en.ui.multiRequired : "請至少選擇一項，或使用「不確定怎麼回答」。"));
        return;
      }
      saveAnswer(selected, "multi_choice");
    });
    return;
  }

  const singleOptions = question.filterOptions
    ? question.options.filter((option) => question.filterOptions(option, answers))
    : question.options;

  if (question.renderAs === "dropdown") {
    quickOptions.innerHTML = `
      <select class="option-select" id="singleDropdown">
        <option value="" disabled selected>${ui("selectPlaceholder")}</option>
        ${singleOptions.map((option) => `<option value="${option}">${tx(option)}</option>`).join("")}
      </select>
    `;
    document.querySelector("#singleDropdown").addEventListener("change", (event) => {
      saveAnswer(event.target.value, "single_choice");
    });
    return;
  }

  // Single choice with pictures (diet type, PSA history): the same cards as
  // the symptom groups, one tap answers.
  if (singleOptions.some((option) => illustrationFor(option, question))) {
    quickOptions.innerHTML = `
      <div class="multi-options multi-options--pictures">
        ${singleOptions.map((option) => `
          <button class="option-button${illustrationFor(option, question) ? " option-button--illustrated" : ""}" type="button" data-value="${option}">${illustrationFor(option, question) ? `<img class="option-illustration" src="${illustrationFor(option, question)}" alt="" />` : ""}<span class="option-label">${tx(option)}</span></button>
        `).join("")}
      </div>
    `;
    quickOptions.querySelectorAll(".option-button").forEach((button) => {
      button.addEventListener("click", () => saveAnswer(button.dataset.value, "single_choice"));
    });
    return;
  }

  quickOptions.innerHTML = singleOptions.map((option) => `
    <button class="option-button${answerIconFor(option) ? " option-button--icon" : ""}" type="button" data-value="${option}">${answerIconFor(option) ? `<span class="answer-icon answer-icon--${answerIconFor(option)}" aria-hidden="true"></span>` : ""}${tx(option)}</button>
  `).join("");

  quickOptions.querySelectorAll(".option-button").forEach((button) => {
    button.addEventListener("click", () => saveAnswer(button.dataset.value, "single_choice"));
  });
}

function getCompositeRows(question) {
  return question.rowQuestionIds.map((id) => questions.find((item) => item.id === id)).filter(Boolean);
}

function makeAnswerEntry(question, value, source) {
  return {
    question_id: question.id,
    field: question.field,
    label: question.title,
    display_label: getQuestionCopy(question).title,
    value,
    source,
    confirmed: true
  };
}

function finishCompositeQuestion(question) {
  currentIndex += 1;
  const nextQuestion = getCurrentQuestion();
  moduleFeedback = getModuleFeedback(question.module, nextQuestion?.module || "confirm");
  renderQuestion();
  enterQuestion();
}

function renderFrequencyMatrix(question) {
  const rows = getCompositeRows(question);
  const options = rows[0]?.options || [];
  quickOptions.innerHTML = `
    <div class="frequency-matrix" role="group" aria-label="${escapeHtml(getQuestionCopy(question).title)}">
      <div class="frequency-matrix__header" aria-hidden="true">
        <span></span>
        ${options.map((option) => `<span>${escapeHtml(tx(option))}</span>`).join("")}
      </div>
      ${rows.map((row) => `
        <div class="frequency-matrix__row" data-matrix-row="${row.id}" role="radiogroup" aria-labelledby="matrix-label-${row.id}">
          <span class="matrix-row-label" id="matrix-label-${row.id}">${questionIllustrationFor(row) ? `<img class="mental-row-picture" src="${questionIllustrationFor(row)}" alt="" />` : ""}<span>${escapeHtml(currentLang === "en" ? row.matrixLabelEn : row.matrixLabel)}</span></span>
          ${row.options.map((option) => {
            const checked = getAnswerValue(answers, row.field) === option;
            return `<label class="matrix-choice"><input type="radio" name="matrix-${row.id}" value="${escapeHtml(option)}"${checked ? " checked" : ""}><span>${escapeHtml(tx(option))}</span></label>`;
          }).join("")}
        </div>
      `).join("")}
    </div>
    <button class="secondary-action matrix-save" id="saveMatrixBtn" type="button">${ui("saveContinue")}</button>
  `;
  document.querySelector("#saveMatrixBtn").addEventListener("click", () => {
    const selections = rows.map((row) => quickOptions.querySelector(`input[name="matrix-${row.id}"]:checked`)?.value);
    if (selections.some((value) => !value)) {
      showInlineNotice(currentLang === "en" ? "Please answer every row before continuing." : "請完成每一列後再繼續。");
      return;
    }
    rows.forEach((row, index) => { answers[row.field] = makeAnswerEntry(row, selections[index], "matrix_choice"); });
    finishCompositeQuestion(question);
  });
}

// A matrix whose rows come and go with earlier answers, laid out as one card
// per group (here: one per chronic condition the respondent checked), each card
// holding that group's questions as radio rows. Cards rather than a table
// because each row has up to five choices and the page has to work on a phone.
// Only rows whose own appliesIf passes are shown or required; a row that no
// longer applies (the condition was unchecked after answering) is dropped from
// the answer store on save, so a stale answer cannot ride along.
function getApplicableCompositeRows(question) {
  return getCompositeRows(question).filter((row) => !row.appliesIf || row.appliesIf(answers));
}

function renderGroupedMatrix(question) {
  const rows = getApplicableCompositeRows(question);
  const groups = [];
  rows.forEach((row) => {
    let group = groups.find((item) => item.key === row.matrixGroup);
    if (!group) {
      group = { key: row.matrixGroup, label: currentLang === "en" ? row.matrixGroupLabelEn : row.matrixGroupLabel, rows: [] };
      groups.push(group);
    }
    group.rows.push(row);
  });
  quickOptions.innerHTML = `
    <div class="grouped-matrix" role="group" aria-label="${escapeHtml(getQuestionCopy(question).title)}">
      ${groups.map((group) => `
        <section class="grouped-matrix__group" aria-labelledby="grouped-matrix-${group.key}">
          <h3 id="grouped-matrix-${group.key}">${escapeHtml(group.label)}</h3>
          ${group.rows.map((row) => `
            <div class="grouped-matrix__row" data-matrix-row="${row.id}" role="radiogroup" aria-labelledby="grouped-matrix-label-${row.id}">
              <span class="grouped-matrix__label" id="grouped-matrix-label-${row.id}">${escapeHtml(currentLang === "en" ? row.matrixColumnLabelEn : row.matrixColumnLabel)}</span>
              <div class="grouped-matrix__choices">
                ${row.options.map((option) => {
                  const checked = getAnswerValue(answers, row.field) === option;
                  return `<label class="matrix-choice"><input type="radio" name="matrix-${row.id}" value="${escapeHtml(option)}"${checked ? " checked" : ""}><span>${escapeHtml(tx(option))}</span></label>`;
                }).join("")}
              </div>
            </div>
          `).join("")}
        </section>
      `).join("")}
    </div>
    <button class="secondary-action matrix-save" id="saveGroupedMatrixBtn" type="button">${ui("saveContinue")}</button>
  `;
  document.querySelector("#saveGroupedMatrixBtn").addEventListener("click", () => {
    const selections = rows.map((row) => quickOptions.querySelector(`input[name="matrix-${row.id}"]:checked`)?.value);
    if (selections.some((value) => !value)) {
      showInlineNotice(currentLang === "en" ? "Please answer every row before continuing." : "請完成每一列後再繼續。");
      return;
    }
    saveGroupedMatrixAnswers(question, selections, "matrix_choice");
    finishCompositeQuestion(question);
  });
}

// Pure (no DOM), so tests can drive it: writes one answer per applicable row
// and removes answers left on rows that no longer apply.
function saveGroupedMatrixAnswers(question, selections, source) {
  const applicable = getApplicableCompositeRows(question);
  getCompositeRows(question).forEach((row) => {
    if (!applicable.includes(row)) delete answers[row.field];
  });
  applicable.forEach((row, index) => {
    answers[row.field] = makeAnswerEntry(row, selections[index], source);
  });
}

function renderDietMatrix(question) {
  const groups = getCompositeRows(question);
  quickOptions.innerHTML = `
    <div class="diet-frequency-matrix" role="group" aria-label="${escapeHtml(getQuestionCopy(question).title)}">
      <div class="diet-frequency-matrix__header" aria-hidden="true"><span>${currentLang === "en" ? "Item" : "飲食項目"}</span><span>${currentLang === "en" ? "Meets frequency" : "達到頻率"}</span><span>${currentLang === "en" ? "Below frequency" : "未達頻率"}</span></div>
      ${groups.map((group) => {
        const selected = getAnswerValue(answers, group.field);
        const selectedItems = Array.isArray(selected) ? selected : [];
        return `<section class="diet-frequency-group" aria-labelledby="diet-group-${group.id}">
          <h3 id="diet-group-${group.id}">${escapeHtml(getQuestionCopy(group).title)}</h3>
          ${group.options.filter((option) => option !== group.noneOption).map((option, optionIndex) => {
            const isMet = selectedItems.includes(option);
            return `<div class="diet-frequency-row" role="radiogroup" aria-labelledby="diet-label-${group.id}-${optionIndex}">
              <span class="matrix-row-label" id="diet-label-${group.id}-${optionIndex}">${illustrationFor(option) ? `<img class="diet-row-picture" src="${illustrationFor(option)}" alt="" />` : ""}<span>${escapeHtml(tx(option))}</span></span>
              <label class="matrix-choice"><input type="radio" name="diet-${group.id}-${optionIndex}" value="met"${isMet ? " checked" : ""}><span>${currentLang === "en" ? "Meets" : "達到"}</span></label>
              <label class="matrix-choice"><input type="radio" name="diet-${group.id}-${optionIndex}" value="below"${!isMet ? " checked" : ""}><span>${currentLang === "en" ? "Below" : "未達"}</span></label>
            </div>`;
          }).join("")}
        </section>`;
      }).join("")}
    </div>
    <button class="secondary-action matrix-save" id="saveDietMatrixBtn" type="button">${ui("saveContinue")}</button>
  `;
  document.querySelector("#saveDietMatrixBtn").addEventListener("click", () => {
    const incomplete = groups.some((group) => group.options.filter((option) => option !== group.noneOption).some((_, optionIndex) => !quickOptions.querySelector(`input[name="diet-${group.id}-${optionIndex}"]:checked`)));
    if (incomplete) {
      showInlineNotice(currentLang === "en" ? "Please answer every row before continuing." : "請完成每一列後再繼續。");
      return;
    }
    groups.forEach((group) => {
      const itemOptions = group.options.filter((option) => option !== group.noneOption);
      const selected = itemOptions.filter((_, optionIndex) => quickOptions.querySelector(`input[name="diet-${group.id}-${optionIndex}"]:checked`)?.value === "met");
      answers[group.field] = makeAnswerEntry(group, selected.length ? selected : [group.noneOption], "diet_matrix_choice");
    });
    finishCompositeQuestion(question);
  });
}

function showInlineNotice(message) {
  parseCard.innerHTML = `<p class="helper-text">${message}</p>`;
  parseCard.hidden = false;
}

function getNumberBounds(question) {
  const currentYear = new Date().getFullYear();
  if (question.repeatCount) return { min: 1, max: 9, step: 1 };
  if (question.intervalDays) return { min: 1, max: 180, step: 1 };
  const bounds = {
    birth_year: { min: currentYear - 120, max: currentYear, step: 1 },
    height_cm: { min: 100, max: 250, step: 0.1 },
    weight_kg: { min: 20, max: 300, step: 0.1 },
  };
  return bounds[question.id] || null;
}

function getNumberValidationMessage(question, rawValue) {
  const value = Number(rawValue);
  if (!Number.isFinite(value)) {
    return currentLang === "en" ? "Please enter a valid number." : "請輸入有效的數字。";
  }

  const bounds = getNumberBounds(question);
  if (!bounds) return "";

  if (bounds.step === 1 && !Number.isInteger(value)) {
    return currentLang === "en" ? "Please enter a whole number." : "請輸入整數。";
  }

  if (value < bounds.min || value > bounds.max) {
    if (question.id === "birth_year") {
      return currentLang === "en"
        ? `Please enter a four-digit year between ${bounds.min} and ${bounds.max}.`
        : `請輸入 ${bounds.min} 至 ${bounds.max} 之間的四位數西元出生年。`;
    }
    if (question.id === "height_cm") {
      return currentLang === "en"
        ? "Please enter a height between 100 and 250 cm."
        : "請確認身高，應輸入 100 至 250 公分之間的數值。";
    }
    if (question.id === "weight_kg") {
      return currentLang === "en"
        ? "Please enter a weight between 20 and 300 kg."
        : "請確認體重，應輸入 20 至 300 公斤之間的數值。";
    }
    return currentLang === "en"
      ? `Please enter a value between ${bounds.min} and ${bounds.max}.`
      : `請輸入 ${bounds.min} 至 ${bounds.max} 之間的數值。`;
  }

  return "";
}

function saveAnswer(value, source, structured = null) {
  const question = getCurrentQuestion();
  const fromModuleId = question.module;
  const questionCopy = getQuestionCopy(question);
  const entry = {
    question_id: question.id,
    // Kept in step with makeAnswerEntry. The two used to disagree, and
    // anything that read an entry's own `field` instead of the key it is
    // stored under saw only half the answers -- see buildExcelRow.
    field: question.field,
    label: question.title,
    display_label: questionCopy.title,
    value,
    source,
    confirmed: true
  };
  if (question.id === "consent_acknowledgement") entry.accepted_at = new Date().toISOString();
  if (structured) entry.structured = structured;
  answers[question.field] = entry;
  // Questions shown as a checkbox inside a symptom group (the group's
  // extraOptions) but kept as separate rule-input questions: the group's
  // answer is what the participant actually gives, so it is translated back
  // into the standalone question's yes/no/unsure field here. A table rather
  // than a branch per group -- there are two of these now, and the mapping
  // is the kind of thing that silently rots when it is copy-pasted.
  const compositeExtraOptions = symptomGroupExtraOptionQuestions[question.id];
  if (compositeExtraOptions) {
    const selected = Array.isArray(value) ? value : [];
    const groupIsUnknown = source === "uncertain" || selected.includes(symptomUnknownOption);
    compositeExtraOptions.forEach(([optionLabel, questionId]) => {
      const target = questions.find((item) => item.id === questionId);
      if (!target) return;
      const answer = groupIsUnknown ? "不確定" : selected.includes(optionLabel) ? "是" : "否";
      answers[target.field] = makeAnswerEntry(target, answer, groupIsUnknown ? "uncertain" : "symptom_group_choice");
    });
  }
  currentIndex += 1;
  const nextQuestion = getCurrentQuestion();
  moduleFeedback = getModuleFeedback(fromModuleId, nextQuestion?.module || "confirm");
  renderQuestion();
  enterQuestion();
}

function renderConfirmation() {
  const moduleIndex = getShownModules().findIndex((item) => item.id === "confirm");
  moduleList.innerHTML = getShownModules().map((module, index) => `
    <li class="${index < moduleIndex ? "is-done" : index === moduleIndex ? "is-active" : ""}">
      <span class="module-index">${index < moduleIndex ? "✓" : index + 1}</span>
      <span>${getModuleCopy(module)[0]}</span>
    </li>
  `).join("");
  sectionTitle.textContent = currentLang === "en" ? i18n.en.ui.confirmSection : "資料確認";
  sectionSummary.textContent = currentLang === "en" ? i18n.en.ui.confirmSummary : "目前資料尚未送出。請確認所有填答答案後，按下頁面下方按鈕才會完成送出。";
  guideMessage.textContent = currentLang === "en" ? i18n.en.ui.confirmGuide : "這是最後確認步驟。請逐項檢查本次填寫的題目與答案，確認無誤後按下送出按鈕，資料才會送出。";

  questionArea.innerHTML = `
    <div class="confirm-panel">
      ${moduleFeedback ? `<p class="module-feedback">${moduleFeedback}</p>` : ""}
      <h2 class="question-title">${currentLang === "en" ? i18n.en.ui.confirmTitle : "請確認您的填答內容"}</h2>
      <div class="confirm-submit-notice" role="status">
        <strong>${currentLang === "en" ? i18n.en.ui.confirmPendingTitle : "目前尚未送出"}</strong>
        <p>${currentLang === "en" ? i18n.en.ui.confirmPendingBody : "請先逐項確認本頁所有答案。確認內容正確後，請按最下方「我已確認所有答案，送出資料」按鈕，系統才會正式送出您的資料。"}</p>
      </div>
      <div class="analysis-use-note">
        <strong>${currentLang === "en" ? "How your information will be used" : "送出後如何整理資料"}</strong>
        <p>${currentLang === "en"
          ? "After submission, the information listed on this page will be converted into structured health risk factors and used to create a personalized summary with the ten-cancer models. The service does not use this information to determine whether you have cancer."
          : "送出後，系統會將本頁資料轉換為結構化健康風險因子，並使用十大癌症模型產生個人化摘要。本服務不會依據這些資料判斷您是否罹患癌症。"}</p>
      </div>
      <div class="answer-review-list">
        ${Object.values(answers).filter((entry) => !isDroppedInapplicableEntry(entry)).map((entry) => `
          <div class="answer-review-item">
            <b>${getEntryDisplayLabel(entry)}</b>
            ${longTextQuestionIds.has(entry.question_id)
              ? `<span class="answer-review-longtext">${normalizeLongText(entry.value) ? escapeHtml(normalizeLongText(entry.value)) : ui("notFilled")}</span>`
              : `<span>${formatDisplayValue(entry.value)}</span>`}
          </div>
        `).join("")}
      </div>
      <div class="result-actions">
        <button class="secondary-action" id="runModelBtn" type="button">${currentLang === "en" ? i18n.en.ui.submitFinal : "我已確認所有答案，送出資料"}</button>
      </div>
    </div>
  `;
  moduleFeedback = "";
  inputZone.hidden = true;
  parseCard.hidden = true;
  backBtn.disabled = false;
  skipBtn.hidden = true;
  document.querySelector("#runModelBtn").addEventListener("click", renderResult);
}

function calculateBmi() {
  const height = Number(getAnswerValue(answers, "demographics.height_cm"));
  const weight = Number(getAnswerValue(answers, "demographics.weight_kg"));
  if (height >= 100 && height <= 250 && weight >= 20 && weight <= 300) {
    return Number((weight / ((height / 100) ** 2)).toFixed(1));
  }
  return "";
}

function calculateAge() {
  const birthYear = normalizeNumber(getAnswerValue(answers, "demographics.birth_year"));
  if (!birthYear) return "";
  const currentYear = new Date().getFullYear();
  const age = currentYear - birthYear;
  return Number.isInteger(birthYear) && age >= 0 && age <= 120 ? age : "";
}

function validateContactEmail() {
  const email = String(getAnswerValue(answers, "contact.email") || "").trim();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return currentLang === "en"
      ? "Please go back and enter a valid email address. The report cannot be sent without one."
      : "請返回修改 Email 並輸入有效的電子郵件地址，否則系統無法寄送報告。";
  }
  return "";
}

function validateCoreMeasurements() {
  const currentYear = new Date().getFullYear();
  const birthYear = normalizeNumber(getAnswerValue(answers, "demographics.birth_year"));
  const height = normalizeNumber(getAnswerValue(answers, "demographics.height_cm"));
  const weight = normalizeNumber(getAnswerValue(answers, "demographics.weight_kg"));
  const bmi = calculateBmi();

  if (!Number.isInteger(birthYear) || birthYear < currentYear - 120 || birthYear > currentYear) {
    return currentLang === "en"
      ? `Please go back and enter a valid four-digit birth year between ${currentYear - 120} and ${currentYear}.`
      : `請返回修改出生年，並輸入 ${currentYear - 120} 至 ${currentYear} 之間的四位數西元年份。`;
  }
  if (height == null || height < 100 || height > 250) {
    return currentLang === "en"
      ? "Please go back and enter a height between 100 and 250 cm."
      : "請返回修改身高，並輸入 100 至 250 公分之間的數值。";
  }
  if (weight == null || weight < 20 || weight > 300) {
    return currentLang === "en"
      ? "Please go back and enter a weight between 20 and 300 kg."
      : "請返回修改體重，並輸入 20 至 300 公斤之間的數值。";
  }
  if (bmi === "" || bmi < 10 || bmi > 100) {
    return currentLang === "en"
      ? "The calculated BMI is outside the supported range. Please go back and verify your height and weight."
      : "依身高與體重計算的 BMI 超出可接受範圍，請返回確認身高與體重是否正確。";
  }
  return "";
}

function boolFromYesNo(value) {
  if (value === "是" || String(value || "").startsWith("是，")) return 1;
  if (value === "否" || String(value || "").startsWith("否，")) return 0;
  return 0;
}

function isPersonalCancerYes(value) {
  return String(value || "").startsWith("是，");
}

function isCurrentCancerPatient(value) {
  return String(value || "").includes("目前正在");
}

function hasSelected(field, keyword) {
  const value = getAnswerValue(answers, field);
  const list = Array.isArray(value) ? value : value ? [value] : [];
  return list.some((item) => String(item).includes(keyword));
}

function getSymptomColumnState(column) {
  for (const group of symptomGroups) {
    const definition = group.options.find(([, , featureColumn]) => featureColumn === column);
    if (!definition) continue;
    const entry = answers[group.field];
    const selected = Array.isArray(entry?.value) ? entry.value : [];
    if (!entry || entry.source === "uncertain" || selected.includes(symptomUnknownOption)) return null;
    return selected.includes(definition[0]) ? 1 : 0;
  }
  return null;
}

function combineSymptomStates(columns) {
  const states = columns.map(getSymptomColumnState);
  if (states.includes(1)) return 1;
  if (states.every((state) => state === 0)) return 0;
  return null;
}

function getRuleParentState(parent) {
  return combineSymptomStates(derivedSymptomParents[parent] || [parent]);
}

function isRuleParentPositive(parent) {
  return getRuleParentState(parent) === 1;
}

function mapExercise(value) {
  return {
    "幾乎不運動": 0,
    "30-60 分鐘": 1,
    "1-2 小時": 2,
    "多於 2 小時": 3
  }[value] ?? 0;
}

function mapFrequency(value) {
  return {
    "不到 1 天": 0,
    "2-3 天": 2,
    "4-5 天": 4,
    "幾乎每天": 6
  }[value] ?? 0;
}

function mapCookingFrequency(value) {
  return {
    "少於一次": 0,
    "每週 1-3 次": 2,
    "每週 4-6 次": 5,
    "每週 6 次以上": 7
  }[value] ?? 0;
}

function mapFemaleValue(valueMap, field) {
  const sex = getAnswerValue(answers, "demographics.sex");
  if (sex !== "女性") return -1;
  const value = getAnswerValue(answers, field);
  return valueMap[value] ?? 0;
}

function buildOptimizedFeatureRow() {
  const sex = getAnswerValue(answers, "demographics.sex");
  const dietType = getAnswerValue(answers, "diet.current_diet_type");
  const legacyFrequentFoods = getAnswerValue(answers, "diet.frequent_foods");
  const meatProcessedFoods = getAnswerValue(answers, "diet.meat_processed_foods");
  const sugarFatFoods = getAnswerValue(answers, "diet.sugar_fat_foods");
  const plantDairyHabits = getAnswerValue(answers, "diet.plant_dairy_habits");
  const beverageHabits = getAnswerValue(answers, "diet.beverage_habits");
  const foodList = [
    ...(Array.isArray(legacyFrequentFoods) ? legacyFrequentFoods : []),
    ...(Array.isArray(meatProcessedFoods) ? meatProcessedFoods : []),
    ...(Array.isArray(sugarFatFoods) ? sugarFatFoods : []),
    ...(Array.isArray(plantDairyHabits) ? plantDairyHabits : []),
    ...(Array.isArray(beverageHabits) ? beverageHabits : [])
  ];
  const cookingFrequency = getAnswerValue(answers, "exposure.weekly_cooking_frequency");
  const anxiety = getAnswerValue(answers, "mental_health.weekly_stress_frequency");
  const insomnia = getAnswerValue(answers, "mental_health.weekly_sleep_problem_frequency");
  const depression = getAnswerValue(answers, "mental_health.weekly_low_mood_frequency");
  const firstPregnancyAge = getAnswerValue(answers, "female_health.first_pregnancy_age");
  const breastfeedingHistory = getAnswerValue(answers, "female_health.breastfeeding_history");
  const vegetarianDietTypes = [
    "全素",
    "蛋奶素",
    "蛋素",
    "奶素",
    "植物五辛素",
    "蛋奶素（不吃肉類及海鮮，但會吃蛋或乳製品）",
    "全素（不吃肉類、海鮮、蛋及乳製品）"
  ];
  const explicitlyVegetarian = vegetarianDietTypes.includes(dietType) || dietType?.startsWith("健康蔬食／全植物飲食");
  const plantDairyAnswered = Boolean(answers["diet.plant_dairy_habits"] || answers["diet.daily_milk"]);
  const personalCancerHistory = getAnswerValue(answers, "medical_history.personal_cancer_history");
  const row = {
    record_id: `WEB-${Date.now()}`,
    sex: sex === "女性" ? 1 : 0,
    age: calculateAge(),
    height_cm: normalizeNumber(getAnswerValue(answers, "demographics.height_cm")),
    weight_kg: normalizeNumber(getAnswerValue(answers, "demographics.weight_kg")),
    bmi: calculateBmi(),
    diagnosis: "尚未診斷",
    is_cancer_patient: isCurrentCancerPatient(personalCancerHistory) ? 1 : 0,
    prev_cancer: isPersonalCancerYes(personalCancerHistory) ? 1 : 0,
    family_cancer_history: boolFromYesNo(getAnswerValue(answers, "family_history.has_cancer_history")),
    first_degree_relative_cancer: boolFromYesNo(getAnswerValue(answers, "family_history.has_cancer_history")),
    chronic_hypertension: hasSelected("medical_history.chronic_conditions", "高血壓") ? 1 : 0,
    chronic_diabetes: hasSelected("medical_history.chronic_conditions", "糖尿病") ? 1 : 0,
    chronic_hyperlipidemia: hasSelected("medical_history.chronic_conditions", "高血脂") ? 1 : 0,
    chronic_liver_disease: hasSelected("medical_history.chronic_conditions", "肝病") ? 1 : 0,
    chronic_gerd: hasSelected("medical_history.chronic_conditions", "胃食道逆流") ? 1 : 0,
    chronic_heart_disease: hasSelected("medical_history.chronic_conditions", "心臟病") ? 1 : 0,
    chronic_thyroid: hasSelected("medical_history.chronic_conditions", "甲狀腺") ? 1 : 0,
    chronic_asthma_copd: hasSelected("medical_history.chronic_conditions", "氣喘") ? 1 : 0,
    chronic_gout: hasSelected("medical_history.chronic_conditions", "痛風") ? 1 : 0,
    chronic_arthritis: hasSelected("medical_history.chronic_conditions", "關節炎") ? 1 : 0,
    chronic_mental: hasSelected("medical_history.chronic_conditions", "憂鬱症") ? 1 : 0,
    chronic_stroke: hasSelected("medical_history.chronic_conditions", "中風") ? 1 : 0,
    chronic_kidney: hasSelected("medical_history.chronic_conditions", "腎臟病") ? 1 : 0,
    chronic_autoimmune: hasSelected("medical_history.chronic_conditions", "自體免疫") ? 1 : 0,
    chronic_other_unclassified: hasSelected("medical_history.chronic_conditions", "其他慢性疾病") ? 1 : 0,
    chronic_disease_count: 0,
    smoking: boolFromYesNo(getAnswerValue(answers, "exposure.smoking_ever")),
    quit_smoking: getAnswerValue(answers, "exposure.smoking_quit_status") === "是，已戒菸" ? 1 : 0,
    secondhand_smoke: boolFromYesNo(getAnswerValue(answers, "exposure.secondhand_smoke")),
    betel_nut: boolFromYesNo(getAnswerValue(answers, "exposure.betel_nut_ever")),
    radiation_exposure: boolFromYesNo(getAnswerValue(answers, "exposure.radiation_exposure")),
    cooking_fumes: boolFromYesNo(getAnswerValue(answers, "exposure.cooking_fume")),
    air_pollution: boolFromYesNo(getAnswerValue(answers, "exposure.air_pollution")),
    cooking_freq_missing: cookingFrequency ? 0 : 1,
    cooking_freq_per_week: mapCookingFrequency(cookingFrequency),
    weight_change_6m: boolFromYesNo(getAnswerValue(answers, "demographics.weight_change_over_5_percent")),
    exercise_per_week: mapExercise(getAnswerValue(answers, "lifestyle.weekly_exercise_time")),
    anxiety_freq_missing: anxiety === "不到 1 天" ? 1 : 0,
    anxiety_freq: mapFrequency(anxiety),
    insomnia_freq_missing: insomnia === "不到 1 天" ? 1 : 0,
    insomnia_freq: mapFrequency(insomnia),
    depression_freq_missing: depression === "不到 1 天" ? 1 : 0,
    depression_freq: mapFrequency(depression),
    alcohol: foodList.some((item) => item.includes("飲酒")) ? 1 : 0,
    vegetarian: explicitlyVegetarian || foodList.some((item) => item.startsWith("素食飲食")) ? 1 : 0,
    grilled_fried_food: foodList.some((item) => item.includes("燒烤") || item.includes("油炸")) ? 1 : 0,
    pickled_food: foodList.some((item) => item.includes("醃漬")) ? 1 : 0,
    red_meat: foodList.some((item) => item.includes("紅肉")) ? 1 : 0,
    sweets_junk: foodList.some((item) => item.includes("甜食")) ? 1 : 0,
    sugary_drinks: foodList.some((item) => item.includes("含糖飲料")) ? 1 : 0,
    vegetables_fruits: foodList.some((item) => item.includes("蔬菜水果") || item.includes("蔬菜或水果")) ? 1 : 0,
    high_fat_food_missing: foodList.some((item) => item.includes("高脂肪")) ? 0 : 1,
    high_fat_food: foodList.some((item) => item.includes("高脂肪")) ? 1 : 0,
    dairy_missing: plantDairyAnswered ? 0 : 1,
    dairy: getAnswerValue(answers, "diet.daily_milk") === "是，每天飲用"
      || foodList.some((item) => item.includes("牛奶") || item.includes("乳製品")) ? 1 : 0,
    coffee_habit_missing: foodList.some((item) => item.includes("咖啡")) ? 0 : 1,
    tea_habit_missing: foodList.some((item) => item.includes("茶")) ? 0 : 1,
    coffee_habit: foodList.some((item) => item.includes("咖啡")) ? 1 : 0,
    tea_habit: foodList.some((item) => item.includes("茶")) ? 1 : 0,
    menarche_early: mapFemaleValue({ "12 歲以前（含 12 歲）": 1, "13 歲以後（含 13 歲）": 0 }, "female_health.menarche_age"),
    menopause_ordinal: mapFemaleValue({ "尚未停經（仍有月經）": 0, "已停經（55 歲或以前停經）": 1, "已停經（55 歲或以後停經）": 2, "已切除子宮或卵巢": 3 }, "female_health.menopause_status"),
    first_pregnancy_age_ordinal: mapFemaleValue({ "從未懷孕": 0, "20 歲以下": 1, "20-30 歲": 2, "31-35 歲": 3, "36 歲以上": 4 }, "female_health.first_pregnancy_age"),
    num_pregnancies: sex !== "女性" ? -1 : firstPregnancyAge === "從未懷孕" ? 0 : -1,
    num_births: sex !== "女性" ? -1 : firstPregnancyAge === "從未懷孕" || breastfeedingHistory === "尚未生產，此題不適用" ? 0 : -1,
    breastfed: mapFemaleValue({ "從未哺乳": 0, "有哺乳，但少於 6 個月": 1, "有哺乳，超過 6 個月（含 6 個月）": 1, "尚未生產，此題不適用": 0 }, "female_health.breastfeeding_history"),
    pap_smear_done: mapFemaleValue({ "是，歷次結果均正常": 1, "是，曾有異常報告（如 CIN、HPV 陽性等）": 1, "否，從未做過": 0 }, "female_health.pap_smear_history"),
    pap_smear_abnormal: mapFemaleValue({ "是，歷次結果均正常": 0, "是，曾有異常報告（如 CIN、HPV 陽性等）": 1, "否，從未做過": 0 }, "female_health.pap_smear_history"),
    hormone_drug: mapFemaleValue({ "是，使用超過 1 年": 1, "是，使用不到 1 年": 1, "否，從未使用": 0 }, "female_health.hormone_medication"),
    score: "",
    data_source: "interactive_mvp"
  };
  row.chronic_disease_count = [
    row.chronic_hypertension, row.chronic_diabetes, row.chronic_hyperlipidemia, row.chronic_liver_disease,
    row.chronic_gerd, row.chronic_heart_disease, row.chronic_thyroid, row.chronic_asthma_copd,
    row.chronic_gout, row.chronic_arthritis, row.chronic_mental, row.chronic_stroke,
    row.chronic_kidney, row.chronic_autoimmune, row.chronic_other_unclassified
  ].reduce((sum, value) => sum + value, 0);
  return optimizedFeatureColumns.reduce((ordered, column) => {
    ordered[column] = row[column] ?? "";
    return ordered;
  }, {});
}

function checkOptimizedFeatureRow(row) {
  const messages = [];
  const sex = getAnswerValue(answers, "demographics.sex");
  const smokingEver = getAnswerValue(answers, "exposure.smoking_ever");
  const smokingQuit = getAnswerValue(answers, "exposure.smoking_quit_status");

  if (sex === "男性" && optimizedFeatureColumns.slice(60, 69).some((column) => row[column] !== -1)) {
    messages.push("男性路徑中不應出現女性相關題組答案。");
  }
  if (smokingEver === "否" && smokingQuit) {
    messages.push("抽菸習慣填否，但仍出現戒菸狀態。");
  }
  return messages;
}

// An answer whose question no longer applies -- the respondent answered a
// chronic-condition follow-up, then went back and unchecked the condition.
// answer_code_rows already reports it as not_applicable; this keeps it out of
// `rows` and the confirmation page as well. Limited to questions marked
// dropWhenInapplicable on purpose: every older question keeps its existing
// behavior.
function isDroppedInapplicableEntry(entry) {
  const question = questions.find((item) => item.id === entry.question_id);
  return Boolean(question?.dropWhenInapplicable && question.appliesIf && !question.appliesIf(answers));
}

function buildSubmissionRows() {
  const submittedAt = new Date().toISOString();
  return Object.values(answers)
    // Every contact.* field -- the name, the email, and the research staff's
    // medical record number and hospital -- is a direct identifier and stays
    // out of the research rows.
    .filter((entry) => !String(entry.field || "").startsWith("contact.")
      && !["full_name", "email"].includes(entry.question_id)
      && !isDroppedInapplicableEntry(entry))
    .map((entry) => ({
    submitted_at: submittedAt,
    question_id: entry.question_id,
    question_text: entry.label,
    answer: Array.isArray(entry.value) ? entry.value.join("; ") : String(entry.value)
  })).concat([
    {
      submitted_at: submittedAt,
      question_id: "derived_bmi",
      question_text: "BMI",
      answer: String(calculateBmi())
    }
  ]);
}

function getStableOptionCode(question, option) {
  return EGAnswerCodes.getOptionCode(question, option);
}

function buildConsentRecord(submittedAt) {
  const entry = answers["consent.acknowledgement"];
  const selected = Array.isArray(entry?.value) ? entry.value : [];
  const acceptedItemIds = ["data_use", "model_limitations", "non_medical_use"];
  return {
    consent_version: SUBMISSION_VERSIONS.consent_version,
    accepted_at: entry?.accepted_at || submittedAt,
    accepted_item_ids: acceptedItemIds.filter((code) => selected.some(
      (option) => getStableOptionCode(questions[0], option) === code
    ))
  };
}

function buildAnswerCodeRows() {
  return canonicalAnswerQuestions
    .map((question) => {
      const applicable = !question.appliesIf || question.appliesIf(answers);
      if (!applicable) return { question_id: question.id, status: "not_applicable", value: null };

      const entry = answers[question.field];
      if (!entry || entry.source === "uncertain") {
        return { question_id: question.id, status: "unknown", value: null };
      }
      if (question.type === "number") {
        return { question_id: question.id, status: "answered", value: normalizeNumber(entry.value) };
      }
      if (question.type === "multi") {
        const selected = Array.isArray(entry.value) ? entry.value : [];
        if (selected.some((option) => getStableOptionCode(question, option) === "unknown")) {
          return { question_id: question.id, status: "unknown", value: null };
        }
        return {
          question_id: question.id,
          status: "answered",
          value: selected.map((option) => getStableOptionCode(question, option)).filter(Boolean)
        };
      }
      if (question.type === "single") {
        const code = getStableOptionCode(question, entry.value);
        return code === "unknown"
          ? { question_id: question.id, status: "unknown", value: null }
          : { question_id: question.id, status: "answered", value: code };
      }
      return { question_id: question.id, status: "answered", value: String(entry.value ?? "") };
    });
}

function buildSymptomFeatureRow() {
  const row = symptomGroups.reduce((featureRow, group) => {
    const answerEntry = answers[group.field];
    const selected = Array.isArray(answerEntry?.value) ? answerEntry.value : [];
    const isUnknown = !answerEntry || answerEntry.source === "uncertain" || selected.includes(symptomUnknownOption);
    group.options.forEach(([label, , column]) => {
      featureRow[column] = isUnknown ? null : selected.includes(label) ? 1 : 0;
    });
    return featureRow;
  }, {});

  if (row.symptom_hematuria_visible === 1) row.symptom_hematuria = 1;
  return row;
}

function buildSymptomAnswers() {
  return symptomGroups.map((group) => {
    const entry = answers[group.field];
    const selected = Array.isArray(entry?.value) ? entry.value : [];
    return {
      category_id: group.id,
      category_zh: group.title,
      category_en: group.titleEn,
      answer_status: !entry || entry.source === "uncertain"
        ? "unknown"
        : selected.includes(symptomUnknownOption) ? "unknown"
          : selected.includes(symptomNoneOption) ? "none" : "reported",
      selected_symptoms: selected.filter((value) => value !== symptomNoneOption && value !== symptomUnknownOption)
    };
  });
}

function buildVnextFeatureRow(symptomFeatureRow) {
  const historyEntry = answers["medical_history.vnext_diagnosed_conditions"];
  const historySelected = Array.isArray(historyEntry?.value) ? historyEntry.value : [];
  const historyUnknown = !historyEntry || historyEntry.source === "uncertain" || historySelected.includes(symptomUnknownOption);
  const row = Object.fromEntries(
    vnextSymptomCandidateColumns.map((column) => [column, symptomFeatureRow[column] ?? null])
  );

  vnextHistoryFeatureDefinitions.forEach(([label, , column]) => {
    row[column] = historyUnknown ? null : historySelected.includes(label) ? 1 : 0;
  });

  const liverEntry = answers["medical_history.liver_disease_etiology"];
  const liverSelected = Array.isArray(liverEntry?.value) ? liverEntry.value : [];
  row.hx_liver_disease_etiology = !liverEntry || liverSelected.includes("不確定肝病種類")
    ? null
    : liverSelected.join("|");

  return row;
}

function buildVnextFeatureMetadata() {
  const soreThroatCount = normalizeNumber(getAnswerValue(answers, "rule_inputs.symptom_sore_throat_repeat_count"));
  const visibleHematuriaCount = normalizeNumber(getAnswerValue(answers, "rule_inputs.symptom_hematuria_visible_repeat_count"));
  const massCount = normalizeNumber(getAnswerValue(answers, "rule_inputs.symptom_mass_repeat_count"));
  const massInterval = normalizeNumber(getAnswerValue(answers, "rule_inputs.symptom_mass_interval_days"));
  return {
    testicular_pain_pattern: getAnswerValue(answers, "symptoms.follow_up.testicular_pain_pattern") || null,
    sore_throat_pattern: soreThroatCount === 1 ? "僅發生 1 次" : soreThroatCount >= 2 ? "反覆發生 2 次以上" : null,
    head_neck_mass_pattern: massCount >= 2 && massInterval >= 42 ? "持續或間隔至少 6 週後再次出現" : massCount === 1 ? "少於 6 週" : null,
    visible_hematuria_pattern: visibleHematuriaCount === 1 ? "僅發生 1 次" : visibleHematuriaCount >= 2 ? "反覆發生 2 次以上" : null
  };
}

function mapRuleBinary(field) {
  const entry = answers[field];
  if (!entry || entry.source === "uncertain" || ["不確定", "不記得"].includes(entry.value)) return null;
  if (entry.value === "是" || String(entry.value).startsWith("是，")) return 1;
  if (entry.value === "否" || String(entry.value).startsWith("否，")) return 0;
  return null;
}

function mapRuleNumber(field) {
  const entry = answers[field];
  if (!entry || entry.source === "uncertain") return null;
  return normalizeNumber(entry.value);
}

// Shared by the 4 lump/node course+duration_band pairs (see lumpCourseOptions/
// lumpDurationBandOptions near the question definitions above): course codes
// 1/2 mean the lump/node is still relevant, so only then does duration_band
// get a code -- otherwise it stays null, matching how it's never shown.
const courseCodeMap = Object.fromEntries(lumpCourseOptions.slice(0, 3).map((option, index) => [option, index + 1]));
const durationBandCodeMap = Object.fromEntries(lumpDurationBandOptions.slice(0, 4).map((option, index) => [option, index + 1]));

function buildCourseDurationPair(prefix) {
  const course = courseCodeMap[getAnswerValue(answers, `rule_inputs.${prefix}_course`)] ?? null;
  const duration = [1, 2].includes(course)
    ? (durationBandCodeMap[getAnswerValue(answers, `rule_inputs.${prefix}_duration_band`)] ?? null)
    : null;
  return { [`${prefix}_course`]: course, [`${prefix}_duration_band`]: duration };
}

// symptom_hn_lump_site: 1 = neck lump, 2 = head/face/neck lump, 3 = nasal
// lump. If only one of the three checkboxes was checked, that site is used
// automatically (the disambiguation question never appeared); if two or
// more were checked, the disambiguation answer decides.
function resolveHnLumpSite() {
  const checkedSites = getCheckedHnLumpSites();
  if (checkedSites.length === 1) return hnLumpSiteDefinitions.indexOf(checkedSites[0]) + 1;
  if (checkedSites.length >= 2) {
    const answer = getAnswerValue(answers, "rule_inputs.symptom_hn_lump_site");
    const index = hnLumpSiteDefinitions.findIndex(([, , shortLabel]) => shortLabel === answer);
    return index >= 0 ? index + 1 : null;
  }
  return null;
}

// A relationship answer is a list, and the rule wants one relative out of it.
// Not asked and "不確定" are both null: neither is evidence that this relative
// did not have that cancer. Whether it was asked is decided by the family
// cancer list rather than by whether an answer is sitting in `answers`, the
// same way symptom_stool_loose_or_frequent consults its parent -- an answer
// given before the respondent went back and unticked that cancer would
// otherwise be read as a real 0.
function relativeFlag(field, relative, cancerLabel) {
  if (!hasSelected("family_history.cancer_types_self_side", cancerLabel)) return null;
  const value = getAnswerValue(answers, field);
  if (!Array.isArray(value) || value.length === 0) return null;
  if (value.length === 1 && value[0] === symptomUnknownOption) return null;
  return value.includes(relative) ? 1 : 0;
}

function buildRuleInputRow(symptomFeatureRow) {
  const papTiming = getAnswerValue(answers, "rule_inputs.screen_pap_overdue_or_out_of_range");
  const psaHistory = getAnswerValue(answers, "rule_inputs.screen_psa_elevated");
  const nasalPolyp = getAnswerValue(answers, "rule_inputs.nasal_polyp_untreated");
  const row = {
    symptom_stool_loose_or_frequent: getRuleParentState("symptom_bowel_habit_change") === 0
      ? 9
      : mapRuleBinary("rule_inputs.symptom_stool_loose_or_frequent"),
    symptom_mastalgia: mapRuleBinary("rule_inputs.symptom_mastalgia"),
    symptom_constipation: mapRuleBinary("rule_inputs.symptom_constipation"),
    symptom_diarrhea: mapRuleBinary("rule_inputs.symptom_diarrhea"),
    symptom_stool_frequency_increased: mapRuleBinary("rule_inputs.symptom_stool_frequency_increased"),
    symptom_bowel_urgency: mapRuleBinary("rule_inputs.symptom_bowel_urgency"),
    dx_orchitis_epididymitis: mapRuleBinary("rule_inputs.dx_orchitis_epididymitis"),
    hx_benign_gynae_disease: mapRuleBinary("rule_inputs.hx_benign_gynae_disease"),
    screen_pap_overdue_or_out_of_range: ({ "3 年內": 1, "3 年以上": 2, "從未做過": 3 }[papTiming] ?? null),
    screen_psa_elevated: ({ "做過且曾被告知偏高": 1, "做過且結果正常": 2, "沒做過": 0 }[psaHistory] ?? null),
    // "treated" is a 0, not a null: the rule is about an untreated polyp, and
    // a treated one is evidence the rule does not fire, not missing evidence.
    nasal_polyp_untreated: ({ "是，但尚未治療": 1, "是，已接受治療": 0, "否": 0 }[nasalPolyp] ?? null),
    family_cancer_history_lung_sibling: relativeFlag("rule_inputs.family_cancer_history_lung_sibling", "兄弟姊妹", "肺癌"),
    family_cancer_history_liver_mother: relativeFlag("rule_inputs.family_cancer_history_liver_mother", "母親", "肝癌"),
    symptom_mass: getRuleParentState("symptom_mass"),
    symptom_shortness_of_breath: symptomFeatureRow.symptom_shortness_of_breath ?? null,
    ...buildCourseDurationPair("symptom_lymphadenopathy"),
    ...buildCourseDurationPair("symptom_hn_lump"),
    ...buildCourseDurationPair("symptom_breast_lump"),
    ...buildCourseDurationPair("symptom_testicular_lump"),
    symptom_hn_lump_site: resolveHnLumpSite()
  };

  ruleRepeatDefinitions.forEach(([parent, , , countField, intervalField]) => {
    const parentState = getRuleParentState(parent);
    row[countField] = parentState === 0 ? 0 : mapRuleNumber(`rule_inputs.${countField}`);
    if (intervalField) {
      const count = row[countField];
      row[intervalField] = count >= 2 ? mapRuleNumber(`rule_inputs.${intervalField}`) : null;
    }
  });

  return ruleInputColumns.reduce((ordered, column) => {
    ordered[column] = row[column] ?? null;
    return ordered;
  }, {});
}

function buildResearchFeatureRow() {
  const selected = getAnswerValue(answers, "diet.meat_processed_foods");
  const foodList = Array.isArray(selected) ? selected : [];
  return {
    processed_meat: foodList.some((item) => item.includes("加工肉品")) ? 1 : 0
  };
}

// The six pancreatic early-symptom follow-ups (2026-11-16), as research
// columns named after their question ids. Spelled out rather than read off
// the question objects so this stays a self-contained function; the e2e test
// checks every column here has a question with the matching field.
function buildGiFollowUpResearchColumns() {
  const columns = {};
  for (const symptom of ["appetite_loss", "early_satiety"]) {
    for (const part of ["onset", "course", "intake_effect"]) {
      columns[`${symptom}_${part}`] = getAnswerValue(answers, `symptoms.follow_up.${symptom}_${part}`) || "";
    }
  }
  return columns;
}

// Oily stool and acute pancreatitis (2026-11-16), research columns only.
// fatty_stool: 1 checked, 0 group answered without it, "" not answered or
// "not sure". Self-contained like the function above; the e2e test checks
// the acute_pancreatitis* columns against the question fields.
function buildPancreaticResearchColumns() {
  const group = getAnswerValue(answers, "symptoms.hepatobiliary");
  const selected = Array.isArray(group) ? group : [];
  const fattyStool = !selected.length || selected.includes(symptomUnknownOption)
    ? ""
    : selected.includes("大便油油亮亮、浮在水面或不容易沖掉（油便）") ? 1 : 0;
  const columns = { fatty_stool: fattyStool };
  for (const part of ["", "_episodes", "_last_episode", "_cause"]) {
    columns[`acute_pancreatitis${part}`] = getAnswerValue(answers, `medical_history.acute_pancreatitis${part}`) || "";
  }
  return columns;
}

function buildExcelRow(optimizedFeatureRow, submittedAt, symptomFeatureRow, symptomAnswers, vnextFeatureRow, vnextFeatureMetadata, researchFeatureRow, ruleInputRow) {
  // Looked up by key, not by scanning for entry.field. `answers` is keyed by
  // question.field, but the two places that build an entry disagree about
  // whether to repeat it inside: makeAnswerEntry sets `field`, saveAnswer --
  // the path every question answered in the UI takes -- does not. Scanning
  // for it therefore matched nothing, and both of these came out empty in
  // every submission, silently, because "" is what an unanswered optional
  // question looks like too.
  //
  // Found on 2026-09-22: the free email's product recommendation reads
  // personal_cancer_types, and a participant who had reported breast cancer
  // got no button. prev_cancer was 1 in the same row, because that one is
  // read with getAnswerValue, which goes by key.
  const symptomEntry = answers["recent_health.recent_discomfort"];
  const structured = symptomEntry?.structured || {};
  const join = (value) => Array.isArray(value) ? value.join("; ") : "";
  // 與 ai_api_feature_row 共用同一個運算式（buildPersonalCancerTypes 的說明）。
  const personalCancerTypes = buildPersonalCancerTypes();
  const researchExcelFields = Object.fromEntries(
    Object.entries(researchFeatureRow).map(([column, value]) => [`research_${column}`, value])
  );

  return {
    ...optimizedFeatureRow,
    ...symptomFeatureRow,
    ...vnextFeatureRow,
    ...ruleInputRow,
    ...Object.fromEntries(Object.entries(vnextFeatureMetadata).map(([key, value]) => [`research_${key}`, value])),
    ...researchExcelFields,
    submitted_at: submittedAt,
    language: currentLang,
    report_language: currentLang === "en" ? "en" : "zh-Hant",
    country: getAnswerValue(answers, "demographics.country") || "",
    psych_rumination: getAnswerValue(answers, "mental_health.psych_rumination") || "",
    ...buildGiFollowUpResearchColumns(),
    ...buildPancreaticResearchColumns(),
    psych_social_support: getAnswerValue(answers, "mental_health.psych_social_support") || "",
    psych_neuroticism_informant: getAnswerValue(answers, "mental_health.psych_neuroticism_informant") || "",
    personal_cancer_types: personalCancerTypes,
    symptom_positive_count: Object.values(symptomFeatureRow).filter((value) => value === 1).length,
    symptom_answers_json: JSON.stringify(symptomAnswers),
    recent_discomfort_text: symptomEntry?.value ? String(symptomEntry.value) : "",
    recent_discomfort_no_symptom: structured.no_symptom === true ? 1 : 0,
    recent_discomfort_body_parts: join(structured.body_parts),
    recent_discomfort_symptoms: join(structured.symptoms),
    recent_discomfort_duration: structured.duration || "",
    recent_discomfort_severity: structured.severity || "",
    recent_discomfort_care_seeking: structured.care_seeking || "",
    recent_discomfort_follow_up: structured.follow_up || "",
    recent_discomfort_ready_to_close: structured.ready_to_close === true ? 1 : 0
  };
}

// 問卷的中文國別選項 → 後端 main.normalize_country() 認得的代碼。鍵必須與國別題的
// options 逐字相同（注意是「臺灣」而非「台灣」），否則會靜默落到下方的 ?? "TW"。
// 後端目前只有美國與加拿大的人口基準（CALIB_TRUE_INCIDENCE_GLOBOCAN 僅此兩鍵），其餘
// 選項與未填一律回 TW：報告走台灣（國健署）基準，並在人口尺度風險那一行明寫分母是台灣，
// 香港、日本等地的讀者看得出自己拿到的是什麼。後端本身也會把未知值 fallback 成 TW，
// 這裡對齊只是讓行為顯式；日後若補上其他國別基準，改這張表與後端常數即可。
const AI_API_COUNTRY_CODES = {
  "臺灣": "TW",
  "香港": "TW",
  "中國": "TW",
  "美國": "US",
  "日本": "TW",
  "加拿大": "CA",
  "馬來西亞": "TW",
  "越南": "TW",
  "馬紹爾群島": "TW",
  "印度": "TW"
};

// ai_api_feature_row 是唯一容許超出所屬 columns 清單的向量：這些欄位不是模型特徵，
// 但必須待在這個物件裡，因為 Power Automate 的 HTTP action 是把它原封不動當 API body
// 送出。validateSubmissionBeforeSend() 與 lib/transitional-contract.js 的形狀檢查都要
// 讀這份清單，否則 71 欄的 optimized_feature_columns 對不上 72 個鍵，每一筆送件都會被
// 自己的合約檢查擋掉——2026-09-07 就是這樣壞的。
const AI_API_REPORT_ONLY_FIELDS = ["country", "symptoms", "personal_cancer_types"];

// 症狀區塊的組法（含代碼翻譯與 9 哨兵值）在 api-symptoms.js，瀏覽器與 server.js 共用
// 同一份實作，理由見該檔開頭。index.html 必須在 app.js 之前載入它。
const buildApiSymptoms = EGApiSymptoms.buildApiSymptoms;

function buildAiApiFeatureRow(optimizedFeatureRow, symptomFeatureRow, ruleInputRow) {
  return {
    ...optimizedFeatureRow,
    // AI API schema currently rejects negative quit_smoking values.
    // Keep raw modeling/storage features in optimized_feature_row and excel_row.
    quit_smoking: Math.max(0, normalizeNumber(optimizedFeatureRow.quit_smoking) ?? 0),
    // 症狀欄位不是模型特徵（原模型的 48 個 pan-cancer 與 10 個 OvR 特徵集完全不含症狀），
    // 只餵規則層。理由與代價同 country，見上方說明。
    symptoms: buildApiSymptoms(symptomFeatureRow, ruleInputRow),
    // country 不是模型特徵，模型不吃這一欄；它決定的是報告裡人口尺度風險的分母（該國
    // 年齡標準化發生率）與篩檢建議依據。刻意放進 ai_api_feature_row 而不是併到 submission
    // 的其他層級，因為 Power Automate 的 HTTP action 是把這個物件原封不動當 body 送出，
    // 這樣就不必改 flow。代價是這個物件已不再是純粹的 model-features/1.0.0，
    // contracts/vnext/ 下三份宣告該不變式的檔案必須同步更正（見 schema 註記）。
    country: AI_API_COUNTRY_CODES[getAnswerValue(answers, "demographics.country")] ?? "TW",
    // 自述癌症病史，分號串接的中文癌別。同樣不是模型特徵：API 只拿它決定免費信裡
    // 的檢測產品推薦要用病史文案還是風險文案（SPEC_INLINE_RECOMMENDATION.md §3.2），
    // 不參與任何計算。放這裡的理由與 country／symptoms 相同——flow 不必改。
    //
    // 與 excel_row 取同一份值而不是各自組：那一欄在 2026-09-22 之前因為用掃描
    // entry.field 的方式讀取而永遠是空字串（saveAnswer 建立的條目裡沒有 field），
    // 修正於 0938952。兩邊共用同一個運算式，才不會再出現一邊對一邊錯而沒人發現。
    personal_cancer_types: buildPersonalCancerTypes()
  };
}

// excel_row 與 ai_api_feature_row 共用。回傳分號串接的中文癌別字串，未作答為空字串。
// 一定要用鍵查 answers，不可以掃描 entry.field：answers 以 question.field 為鍵，而
// saveAnswer（UI 上每一題實際走的路徑）建立的條目裡並沒有重複帶 field，掃描會全部
// 落空——而落空的結果是空字串，與「沒作答」長得一模一樣，所以不會有任何告警。
function buildPersonalCancerTypes() {
  const entry = answers["medical_history.personal_cancer_types"];
  if (!entry?.value) return "";
  return Array.isArray(entry.value) ? entry.value.join("; ") : String(entry.value);
}

// The participant's name: typed by the research staff at a research-intake
// entrance (staff_patient_name), by the participant everywhere else
// (full_name). Two fields rather than one shared one, so each question is
// answered or not on its own -- the conversation's progress counts by field.
function getParticipantFullName() {
  return getAnswerValue(answers, researchIntakeEntrance ? "contact.staff_full_name" : "contact.full_name") || "";
}

function buildContactRow(optimizedFeatureRow, submittedAt) {
  return {
    record_id: optimizedFeatureRow.record_id,
    full_name: getParticipantFullName(),
    email: getAnswerValue(answers, "contact.email") || "",
    submitted_at: submittedAt,
    language: currentLang,
    report_language: currentLang === "en" ? "en" : "zh-Hant",
    // Only at a research-intake entrance, and only there does the server
    // accept them (lib/report-recipients.js, researchIdentifierProblems).
    ...(researchIntakeEntrance ? {
      medical_record_number: getAnswerValue(answers, "contact.medical_record_number") || "",
      hospital: getAnswerValue(answers, "contact.hospital") || ""
    } : {}),
    // Likewise: present only where the entrance asks for it, and refused by
    // the server anywhere else (nationalIdProblems).
    ...(collectNationalIdEntrance ? {
      national_id: getAnswerValue(answers, "contact.national_id") || ""
    } : {})
  };
}

function storeSubmissionForIntegration() {
  const submittedAt = new Date().toISOString();
  const rows = buildSubmissionRows();
  const consentRecord = buildConsentRecord(submittedAt);
  const answerCodeRows = buildAnswerCodeRows();
  const optimizedFeatureRow = buildOptimizedFeatureRow();
  const symptomFeatureRow = buildSymptomFeatureRow();
  const symptomAnswers = buildSymptomAnswers();
  const vnextFeatureRow = buildVnextFeatureRow(symptomFeatureRow);
  const vnextFeatureMetadata = buildVnextFeatureMetadata();
  const researchFeatureRow = buildResearchFeatureRow();
  const ruleInputRow = buildRuleInputRow(symptomFeatureRow);
  // 必須排在 symptomFeatureRow／ruleInputRow 之後：ai_api_feature_row 現在也帶 symptoms。
  const aiApiFeatureRow = buildAiApiFeatureRow(optimizedFeatureRow, symptomFeatureRow, ruleInputRow);
  const missingColumns = optimizedFeatureColumns.filter((column) => optimizedFeatureRow[column] === "" && column !== "score");
  const submission = {
    ...SUBMISSION_VERSIONS,
    submitted_at: submittedAt,
    full_name: getParticipantFullName(),
    email: getAnswerValue(answers, "contact.email") || "",
    language: currentLang,
    report_language: currentLang === "en" ? "en" : "zh-Hant",
    consent_record: consentRecord,
    answer_code_rows: answerCodeRows,
    rows,
    optimized_feature_columns: optimizedFeatureColumns,
    optimized_feature_row: optimizedFeatureRow,
    ai_api_feature_row: aiApiFeatureRow,
    symptom_feature_columns: symptomFeatureColumns,
    symptom_feature_row: symptomFeatureRow,
    symptom_answers: symptomAnswers,
    vnext_feature_columns: vnextFeatureColumns,
    vnext_feature_row: vnextFeatureRow,
    vnext_feature_metadata: vnextFeatureMetadata,
    research_feature_columns: researchFeatureColumns,
    research_feature_row: researchFeatureRow,
    rule_input_columns: ruleInputColumns,
    rule_input_row: ruleInputRow,
    excel_row: buildExcelRow(optimizedFeatureRow, submittedAt, symptomFeatureRow, symptomAnswers, vnextFeatureRow, vnextFeatureMetadata, researchFeatureRow, ruleInputRow),
    contact_row: buildContactRow(optimizedFeatureRow, submittedAt),
    data_quality: {
      missing_columns: missingColumns,
      contradiction_warnings: checkOptimizedFeatureRow(optimizedFeatureRow)
    }
  };
  window.latestSubmission = submission;
  return submission;
}

function safeJsonForHtml(value) {
  return JSON.stringify(value).replace(/</g, "\\u003c");
}

function validateSubmissionBeforeSend(submission) {
  const vectorPairs = [
    ["optimized_feature_columns", "optimized_feature_row"],
    ["optimized_feature_columns", "ai_api_feature_row"],
    ["symptom_feature_columns", "symptom_feature_row"],
    ["vnext_feature_columns", "vnext_feature_row"],
    ["research_feature_columns", "research_feature_row"],
    ["rule_input_columns", "rule_input_row"]
  ];
  const errors = [];

  Object.entries(SUBMISSION_VERSIONS).forEach(([key, value]) => {
    if (submission[key] !== value) errors.push(`${key} version mismatch`);
  });
  const expectedAnswerQuestionIds = new Set(canonicalAnswerQuestions.map((question) => question.id));
  const submittedAnswerQuestionIds = new Set(
    Array.isArray(submission.answer_code_rows)
      ? submission.answer_code_rows.map((row) => row.question_id)
      : []
  );
  if (!Array.isArray(submission.answer_code_rows)
      || submission.answer_code_rows.length !== expectedAnswerQuestionIds.size
      || submittedAnswerQuestionIds.size !== expectedAnswerQuestionIds.size
      || [...expectedAnswerQuestionIds].some((id) => !submittedAnswerQuestionIds.has(id))) {
    errors.push(`answer_code_rows must contain ${expectedAnswerQuestionIds.size} canonical question IDs`);
  }
  if (!submission.consent_record
      || submission.consent_record.accepted_item_ids?.length !== 3) {
    errors.push("consent_record must contain all three consent items");
  }
  Object.entries(frozenSubmissionVectorCounts).forEach(([columnsName, expectedCount]) => {
    const columns = submission[columnsName];
    if (!Array.isArray(columns) || columns.length !== expectedCount || new Set(columns).size !== expectedCount) {
      errors.push(`${columnsName} must contain ${expectedCount} unique fields`);
    }
  });
  vectorPairs.forEach(([columnsName, rowName]) => {
    const columns = submission[columnsName] || [];
    const row = submission[rowName];
    const rowKeys = row && typeof row === "object" ? Object.keys(row) : [];
    // 只有 ai_api_feature_row 可以多帶欄位，且僅限 AI_API_REPORT_ONLY_FIELDS 這幾個。
    // 「允許但不強制」是刻意的：瀏覽器還握著上一版 app.js 的舊分頁不該被整批拒收，
    // 少了 country 只會讓報告退回台灣基準（並在報告上明寫分母），少了 symptoms 只會讓
    // 規則層回到 2026-09-08 之前的狀態（一律印「未觸發」），比擋掉送件溫和得多。
    const allowedExtras = rowName === "ai_api_feature_row" ? AI_API_REPORT_ONLY_FIELDS : [];
    if (columns.some((column) => !(column in (row || {})))
        || rowKeys.some((key) => !columns.includes(key) && !allowedExtras.includes(key))) {
      errors.push(`${rowName} does not match ${columnsName}`);
    }
  });
  if (submission.excel_row && "email" in submission.excel_row) {
    errors.push("email must not appear in excel_row");
  }
  if (submission.excel_row && "full_name" in submission.excel_row) {
    errors.push("full_name must not appear in excel_row");
  }
  if (Array.isArray(submission.rows)
      && submission.rows.some((row) => row?.full_name != null || row?.email != null
        || ["full_name", "email"].includes(row?.question_id))) {
    errors.push("direct identifiers must not appear in answer rows");
  }
  if (submission.contact_row?.full_name !== submission.full_name) {
    errors.push("contact_row full_name mismatch");
  }
  if (submission.contact_row?.email !== submission.email) {
    errors.push("contact_row email mismatch");
  }
  if (errors.length > 0) {
    throw new Error(`Submission contract validation failed: ${errors.join("; ")}`);
  }
}

// What the participant is told when a submission is refused.
//
// Separated from the request so the wording can be tested. The one case
// worth distinguishing is the gate's time limit: it lands at the worst
// possible moment -- every question answered, then refused -- and
// "reference 403, please try again" is wrong twice over, because it does
// not say what happened and because trying again does not work.
//
// The number of hours comes from the response, not from a constant here,
// so this sentence cannot drift away from the limit actually enforced.
function buildSubmitErrorMessage(responsePayload, status, lang) {
  if (responsePayload && responsePayload.code === "session_expired") {
    const hours = Number(responsePayload.session_ttl_hours) || 2;
    return lang === "en"
      ? `You have exceeded the ${hours}-hour limit for completing this questionnaire, so these answers were not sent. Please reload the page and answer again.`
      : `已超過 ${hours} 小時的填答時間限制，這次的作答並未送出。請重新整理頁面後再次填答。`;
  }

  return lang === "en"
    ? `Submission failed (reference ${status}). Please try again or contact support.`
    : `資料送出失敗（參考代碼 ${status}），請再試一次或聯繫服務人員。`;
}

async function submitSubmission(submission) {
  validateSubmissionBeforeSend(submission);
  const response = await fetch(SUBMISSION_ENDPOINT, {
    method: "POST",
    headers: {
      "Content-Type": "application/json"
    },
    body: JSON.stringify(submission)
  });
  const responsePayload = await response.json().catch(() => ({}));

  if (!response.ok) {
    const error = new Error(responsePayload.error || `Submission failed: ${response.status}`);
    error.status = response.status;
    error.userMessage = buildSubmitErrorMessage(responsePayload, response.status, currentLang);
    throw error;
  }

  const result = {
    ...responsePayload,
    ok: true,
    submitted_at: new Date().toISOString()
  };
  window.latestSubmissionSubmit = result;
  window.latestPowerAutomateSubmit = result;
  return result;
}

function showSubmitError(message) {
  const panel = document.querySelector(".confirm-panel");
  if (!panel) return;
  const existing = panel.querySelector(".submit-error");
  if (existing) existing.remove();
  const error = document.createElement("p");
  error.className = "submit-error";
  error.textContent = message;
  panel.querySelector(".result-actions")?.before(error);
}

async function renderResult() {
  const emailError = validateContactEmail();
  if (emailError) {
    showSubmitError(emailError);
    return;
  }
  const measurementError = validateCoreMeasurements();
  if (measurementError) {
    showSubmitError(measurementError);
    return;
  }
  const submission = storeSubmissionForIntegration();
  const runButton = document.querySelector("#runModelBtn");
  if (runButton) {
    runButton.disabled = true;
    runButton.textContent = currentLang === "en" ? "Submitting..." : "送出中...";
  }

  let submitResult;
  try {
    submitResult = await submitSubmission(submission);
  } catch (error) {
    window.latestPowerAutomateSubmit = {
      ok: false,
      error: error.message
    };
    if (runButton) {
      runButton.disabled = false;
      runButton.textContent = currentLang === "en" ? i18n.en.ui.submitReview : "確認並送出";
    }
    showSubmitError(error.userMessage || (currentLang === "en"
      ? "Submission data validation failed. Please refresh the page and try again."
      : "送出資料格式驗證失敗，請重新整理頁面後再試一次。"));
    return;
  }

  const storedLocallyOnly = submitResult.report_status === "pending_model_migration";
  const referenceId = submitResult.record_id || submission.optimized_feature_row?.record_id || "";
  const resultGuide = storedLocallyOnly
    ? (currentLang === "en"
      ? "Your information has been securely stored on the on-premises server."
      : "您的資料已安全保存於地端伺服器。")
    : (currentLang === "en"
      ? "Your submission was received. Please watch the email address you provided."
      : "您的填答已完成送出。請留意您填寫的 Email 信箱。");
  const resultPrimaryNote = storedLocallyOnly
    ? (currentLang === "en"
      ? `Your submission has been stored locally. Reference: ${referenceId}.`
      : `本次填答已保存於地端，參考編號：${referenceId}。`)
    : (currentLang === "en"
      ? `Your submission was received. The report will be sent to ${submission.email} after processing.`
      : `本次健康探索已收件，報告處理完成後將寄送至 ${submission.email}。`);
  const resultSecondaryNote = storedLocallyOnly
    ? (currentLang === "en"
      ? "The local AI model and email service have not finished migration, so this submission will not generate an email report yet."
      : "地端 AI 模型與寄信服務尚未完成移轉，因此本次暫不會寄出報告。")
    : (currentLang === "en" ? i18n.en.ui.completedInbox : "請留意信箱收件匣與垃圾郵件匣。");

  const moduleIndex = getShownModules().findIndex((item) => item.id === "result");
  moduleList.innerHTML = getShownModules().map((module, index) => `
    <li class="${index < moduleIndex ? "is-done" : index === moduleIndex ? "is-active" : ""}">
      <span class="module-index">${index < moduleIndex ? "✓" : index + 1}</span>
      <span>${getModuleCopy(module)[0]}</span>
    </li>
  `).join("");
  sectionTitle.textContent = currentLang === "en" ? i18n.en.ui.completedSection : "完成送出";
  sectionSummary.textContent = currentLang === "en" ? i18n.en.ui.completedSummary : "感謝您的填答。";
  guideMessage.textContent = resultGuide;

  questionArea.innerHTML = `
    <div class="result-panel">
      <p class="eyebrow">${currentLang === "en" ? i18n.en.ui.completedSection : "已完成"}</p>
      <h2 class="question-title">${currentLang === "en" ? i18n.en.ui.completedTitle : "感謝您的填答"}</h2>
      <p class="question-note">${resultPrimaryNote}</p>
      <p class="question-note">${resultSecondaryNote}</p>
      <button class="text-link result-info-link" type="button" data-open-service-info>${currentLang === "en" ? i18n.en.ui.completedServiceInfo : "了解報告內容與服務限制"}</button>
      <script type="application/json" id="submissionRowsJson">${safeJsonForHtml(submission.rows)}</script>
      <script type="application/json" id="structuredFeaturesJson">${safeJsonForHtml({
        schema_version: "10Cancer_AI_structure_data_v1_compatible",
        columns: submission.optimized_feature_columns,
        row: submission.optimized_feature_row,
        ai_api_row: submission.ai_api_feature_row,
        symptom_columns: submission.symptom_feature_columns,
        symptom_row: submission.symptom_feature_row,
        symptom_answers: submission.symptom_answers,
        research_columns: submission.research_feature_columns,
        research_row: submission.research_feature_row,
        data_quality: submission.data_quality
      })}</script>
    </div>
  `;
  inputZone.hidden = true;
  panelFooter.hidden = true;
}

// Everything from here down wires the form page. The conversational intake
// (chat.html) loads this file for its question definitions and its submission
// builders -- which is the point: one questionnaire, not two -- and has none
// of this markup. Without the guard, the first addEventListener on a null
// element throws and takes the whole file with it, including the parts that
// page actually needs.
//
// Guarded rather than split into two files: moving 2800 lines is a change the
// contract tests cannot check, and the question definitions are the one thing
// in this repository that must not quietly drift.
(function bootstrapFormUi() {
if (!questionArea) return;

document.querySelectorAll(".mode-tab").forEach((tab) => {
  tab.addEventListener("click", () => {
    if (tab.hidden) return;
    activeMode = tab.dataset.mode;
    document.querySelectorAll(".mode-tab").forEach((item) => item.classList.toggle("is-active", item === tab));
    quickOptions.hidden = activeMode !== "quick";
    freeAnswer.hidden = activeMode !== "text";
    voiceAnswer.hidden = activeMode !== "voice";
    parseCard.hidden = true;
  });
});

freeText.addEventListener("input", () => {
  const question = getCurrentQuestion();
  if (question?.type !== "text") return;
  freeText.dataset.followupShown = "";
  llmDraft = parseSymptomText(freeText.value);
  renderLlmPanel(llmDraft);
});

parseTextBtn.addEventListener("click", () => {
  const question = getCurrentQuestion();
  if (question?.type === "text") {
    const value = freeText.value.trim();
    if (!value) {
      showInlineNotice(currentLang === "en" ? i18n.en.ui.required : "請輸入您的回答。若最近三個月沒有身體不適，請填寫「無」。");
      return;
    }
    const parsed = parseSymptomText(value);
    llmDraft = parsed;
    renderLlmPanel(parsed);
    if (!parsed.ready_to_close && !freeText.dataset.followupShown) {
      freeText.dataset.followupShown = "true";
      return;
    }
    freeText.dataset.followupShown = "";
    saveAnswer(value, "free_text_llm_assisted", parsed);
    return;
  }
});

voiceBtn.addEventListener("click", () => {
  const question = getCurrentQuestion();
  if (question?.type === "text") showInlineNotice(currentLang === "en" ? i18n.en.ui.voiceUnavailable : "語音回答功能（建立中），請先使用文字回答。");
});

if (guideStage) {
  guideStage.addEventListener("pointermove", (event) => {
    const rect = guideStage.getBoundingClientRect();
    const x = (event.clientX - rect.left) / rect.width - 0.5;
    const y = (event.clientY - rect.top) / rect.height - 0.5;
    guideStage.style.setProperty("--tilt-y", `${x * 7}deg`);
    guideStage.style.setProperty("--tilt-x", `${y * -6}deg`);
  });

  guideStage.addEventListener("pointerleave", () => {
    guideStage.style.setProperty("--tilt-y", "0deg");
    guideStage.style.setProperty("--tilt-x", "0deg");
  });
}

backBtn.addEventListener("click", () => {
  if (currentIndex > 0) {
    currentIndex -= 1;
    inputZone.hidden = false;
    skipBtn.hidden = false;
    panelFooter.hidden = false;
    renderQuestion();
    enterQuestion();
  }
});

skipBtn.addEventListener("click", () => {
  const question = getCurrentQuestion();
  if (question?.id === "consent_acknowledgement" || ["name", "email"].includes(question?.type) || question?.module === "staff") return;
  if (question?.type === "grouped-matrix") {
    saveGroupedMatrixAnswers(question, getApplicableCompositeRows(question).map(() => "不確定"), "uncertain");
    finishCompositeQuestion(question);
    return;
  }
  if (question?.isComposite) {
    getCompositeRows(question).forEach((row) => {
      answers[row.field] = makeAnswerEntry(row, "不確定", "uncertain");
    });
    finishCompositeQuestion(question);
    return;
  }
  saveAnswer("不確定", "uncertain");
});

startBtn.addEventListener("click", () => {
  assessment.scrollIntoView({ behavior: "smooth", block: "start" });
});

languageButtons.forEach((button) => {
  button.addEventListener("click", () => {
    currentLang = button.dataset.lang;
    localStorage.setItem("egbiomed_lang", currentLang);
    applyStaticText();
    renderQuestion();
  });
});

document.addEventListener("click", (event) => {
  const trigger = event.target.closest("[data-open-service-info]");
  if (!trigger || !serviceDetails) return;
  serviceDetails.open = true;
  serviceDetails.scrollIntoView({ behavior: "smooth", block: "start" });
});

applyStaticText();
renderModules();
renderQuestion();

// Asynchronous and deliberately not awaited: the questionnaire must render
// immediately whether or not this answers. If it arrives while the email
// question is showing, it re-renders that one question.
loadForcedReportRecipient();

}());
