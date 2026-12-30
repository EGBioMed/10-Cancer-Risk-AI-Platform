const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const answerCodes = require("./answer-codes");
const english = require("./locales/en");
const chinese = require("./locales/zh");

const source = fs.readFileSync(path.join(__dirname, "app.js"), "utf8");
const cutoff = source.indexOf("const answers = {};");
const sandbox = { EGAnswerCodes: answerCodes };
vm.createContext(sandbox);
vm.runInContext(`${source.slice(0, cutoff)}
globalThis.__uiDefinitions = { questions, symptomGroups, symptomOptionTranslations, canonicalAnswerQuestions, optionIllustrations, illustrationFor, answerIconFor, questionIllustrations, questionIllustrationFor, cancerOptions, consentOptions, consentDataUseOwnEmail, consentDataUseForcedRecipient, derivedSymptomParents };`, sandbox);

const { questions, symptomGroups, symptomOptionTranslations, canonicalAnswerQuestions, optionIllustrations, illustrationFor, answerIconFor, questionIllustrations, questionIllustrationFor, cancerOptions, consentOptions, consentDataUseOwnEmail, consentDataUseForcedRecipient, derivedSymptomParents } = sandbox.__uiDefinitions;
const byId = (id) => questions.find((question) => question.id === id);

test("mental matrix preserves all three canonical answer fields", () => {
  const matrix = byId("mental_frequency_matrix");
  assert.deepEqual([...matrix.rowQuestionIds], ["stress", "sleep_problem", "low_mood"]);
  assert.deepEqual(Array.from(matrix.rowQuestionIds, (id) => byId(id).field), [
    "mental_health.weekly_stress_frequency",
    "mental_health.weekly_sleep_problem_frequency",
    "mental_health.weekly_low_mood_frequency"
  ]);
  assert(matrix.rowQuestionIds.every((id) => byId(id).displayInComposite));
});

test("diet matrix preserves all four canonical multi-select fields", () => {
  const matrix = byId("diet_frequency_matrix");
  assert.deepEqual([...matrix.rowQuestionIds], [
    "meat_processed_foods",
    "sugar_fat_foods",
    "plant_dairy_habits",
    "beverage_habits"
  ]);
  assert(matrix.rowQuestionIds.every((id) => byId(id).type === "multi" && byId(id).displayInComposite));
});

test("constipation is presented in the bowel group while retaining its rule field", () => {
  const bowelGroup = symptomGroups.find((group) => group.id === "symptoms_bowel_abdominal");
  const constipationLabel = "便秘（排便困難或排便次數減少）";
  assert(bowelGroup.extraOptions.some(([label]) => label === constipationLabel));
  assert.equal(symptomOptionTranslations[constipationLabel], "Constipation (difficulty passing stool or fewer bowel movements)");
  assert.equal(byId("constipation").field, "rule_inputs.symptom_constipation");
  assert.equal(byId("constipation").displayInComposite, true);
});

test("breast pain is presented in the breast group while retaining its rule field", () => {
  const breastGroup = symptomGroups.find((group) => group.id === "symptoms_breast");
  const mastalgiaLabel = "乳房疼痛或脹痛";
  assert(breastGroup.extraOptions.some(([label]) => label === mastalgiaLabel));
  assert.equal(symptomOptionTranslations[mastalgiaLabel], "Breast pain or tenderness");
  assert.equal(byId("mastalgia").field, "rule_inputs.symptom_mastalgia");
  assert.equal(byId("mastalgia").ruleField, "symptom_mastalgia");
  assert.equal(byId("mastalgia").displayInComposite, true);

  // The point of extraOptions rather than a fifth entry in options: an
  // ordinary group option becomes one of the 84 symptom feature columns,
  // which would move symptom_mastalgia out of the 30 rule input columns the
  // rule engine reads. symptomDefinitions must stay the four real options.
  assert.equal(breastGroup.options.length, 4);
  assert(!breastGroup.options.some(([label]) => label === mastalgiaLabel));
  const rendered = questions.find((question) => question.id === "symptoms_breast");
  assert.equal(rendered.symptomDefinitions.length, 4);
  assert(rendered.options.includes(mastalgiaLabel));

  const fieldManifest = JSON.parse(fs.readFileSync(
    path.join(__dirname, "contracts", "power-automate", "transitional-field-manifest.json"),
    "utf8"
  ));
  assert(fieldManifest.rule_input_columns.includes("symptom_mastalgia"));
  assert(!fieldManifest.symptom_feature_columns.includes("symptom_mastalgia"));
});

test("symptom groups write their extraOption answers back to the standalone questions", () => {
  // saveAnswer resolves these through symptomGroupExtraOptionQuestions; every
  // pairing must name a real group, a label that group actually offers, and a
  // question that exists, or the answer silently never reaches its rule field.
  const table = source.match(/const symptomGroupExtraOptionQuestions = \{[\s\S]*?\n\};/);
  assert(table, "symptomGroupExtraOptionQuestions not found");
  const pairs = vm.runInNewContext(`(${table[0].replace(/^const symptomGroupExtraOptionQuestions = /, "").replace(/;$/, "")})`);

  for (const [groupId, entries] of Object.entries(pairs)) {
    const group = symptomGroups.find((item) => item.id === groupId);
    assert(group, `unknown symptom group ${groupId}`);
    for (const [label, questionId] of entries) {
      assert(
        (group.extraOptions || []).some(([extraLabel]) => extraLabel === label),
        `${groupId} does not offer "${label}"`
      );
      assert(byId(questionId), `unknown question ${questionId}`);
      assert.equal(byId(questionId).displayInComposite, true);
    }
  }

  assert.deepEqual(Object.keys(pairs).sort(), ["symptoms_bowel_abdominal", "symptoms_breast"]);
});

test("race question provides the requested bilingual choices", () => {
  const race = byId("race");
  assert.deepEqual([...race.options], ["亞洲裔", "白人", "黑人或非洲裔", "其他族群", "選擇不回答"]);
  assert.deepEqual(Array.from(race.options, (option) => english.options[option]), [
    "Asian",
    "White",
    "Black or of African descent",
    "Another racial group",
    "Prefer not to answer"
  ]);
});

test("participant name is a required contact-only bilingual field", () => {
  const name = byId("full_name");
  const consentIndex = questions.findIndex((question) => question.id === "consent_acknowledgement");
  assert.equal(name.field, "contact.full_name");
  assert.equal(name.module, "basic");
  assert.equal(name.type, "name");
  assert.equal(name.required, true);
  assert.equal(name.excludeFromCanonicalContract, true);
  assert.equal(questions[consentIndex + 1].id, "full_name");
  assert.deepEqual([...english.questions.full_name], [
    "Please enter the participant's full name",
    "The name is used only by the clinic to identify the participant and prepare the report. It is stored with the email in a restricted contact record and is not used as a model feature or research data.",
    "Full name"
  ]);
  assert(!canonicalAnswerQuestions.some((question) => question.id === "full_name"));
  assert(source.includes("field: question.field"));
  assert(source.includes('.filter((entry) => !String(entry.field || "").startsWith("contact.")'));
  assert(source.includes('!["full_name", "email"].includes(entry.question_id)'));
  assert(source.includes('errors.push("direct identifiers must not appear in answer rows")'));
});

test("interval-day number fields provide an English placeholder", () => {
  const intervalQuestions = questions.filter((question) => question.intervalDays);
  assert.deepEqual(Array.from(intervalQuestions, (question) => question.id).sort(), [
    "symptom_mass_interval_days",
    "symptom_mouth_symptoms_interval_days",
    "symptom_oral_ulcer_interval_days"
  ]);
  assert(intervalQuestions.every((question) => question.placeholder === "天數"));
  assert(intervalQuestions.every((question) => question.placeholderEn === "Number of days"));
  assert(source.includes("copy[2] || question.placeholderEn || question.placeholder"));
});

test("submission validation count follows the canonical questionnaire definitions", () => {
  const manifest = JSON.parse(fs.readFileSync(path.join(__dirname, "contracts", "v1", "answer-code-manifest.json"), "utf8"));
  // A literal on purpose: adding a question should have to be stated here, not
  // absorbed silently. 76 -> 77 -> 78 -> 81 (2026-10-27, three psychological
  // items) -> 87 (2026-11-16, six pancreatic early-symptom follow-ups) -> 91
  // (2026-11-16, acute pancreatitis and its three follow-ups) -> 122
  // (2026-11-19, v19.15: the chronic follow-up table's 30 rows and the staff
  // diagnosis basis; the staff diagnosis itself is free text, not a code) -> 124
  // (2026-11-19, v19.16: the other cancer type's care and last episode; the
  // two other-disease names are free text) -> 123 (2026-11-23, v19.17: the
  // staff diagnosis basis removed with the staff page) -> 129 (2026-11-23,
  // v19.18: three bowel rule inputs, an untreated nasal polyp, and which
  // relative had lung or liver cancer -- the clinician review). The contracts
  // that pin the same number are cross-checked against this manifest in
  // test-contract.js.
  assert.equal(canonicalAnswerQuestions.length, 129);
  assert.equal(manifest.canonical_answer_question_count, canonicalAnswerQuestions.length);
  assert.equal(byId("race").excludeFromCanonicalContract, true);
  assert.equal(byId("full_name").excludeFromCanonicalContract, true);
  assert(!canonicalAnswerQuestions.some((question) => question.id === "race"));
  assert(!manifest.questions.some((question) => question.question_id === "race"));
  assert(!manifest.questions.some((question) => question.question_id === "full_name"));
});

test("country question is a canonical dropdown with the requested bilingual choices", () => {
  const country = byId("country");
  assert.equal(country.renderAs, "dropdown");
  assert.equal(country.excludeFromCanonicalContract, undefined);
  assert(canonicalAnswerQuestions.some((question) => question.id === "country"));
  // Order is part of the contract, not presentation: answer codes are
  // positional (country.option_NN), so inserting an option anywhere but the
  // end silently repoints every code after it at a different country, and
  // every answer already stored under the old numbering with it. New
  // options go on the end.
  assert.deepEqual([...country.options], ["臺灣", "香港", "中國", "美國", "日本", "加拿大", "馬來西亞", "越南", "馬紹爾群島", "印度"]);
  assert.deepEqual(Array.from(country.options, (option) => english.options[option]), [
    "Taiwan",
    "Hong Kong",
    "China",
    "United States",
    "Japan",
    "Canada",
    "Malaysia",
    "Vietnam",
    "Marshall Islands",
    "India"
  ]);
  const manifest = JSON.parse(fs.readFileSync(path.join(__dirname, "contracts", "v1", "answer-code-manifest.json"), "utf8"));
  assert(manifest.questions.some((question) => question.question_id === "country"));
});

test("basic-info identity questions (sex, country, race) are asked as a block before weight-change/exercise", () => {
  const basicOrder = questions
    .filter((question) => question.module === "basic")
    .map((question) => question.id);
  const idIndex = (id) => basicOrder.indexOf(id);
  assert(idIndex("sex") < idIndex("country"));
  assert(idIndex("country") < idIndex("race"));
  assert(idIndex("race") < idIndex("weight_change"));
  assert(idIndex("weight_change") < idIndex("exercise_time"));
});

// 這一支測的不是題目定義，而是「答案有沒有真的走到 API body」。之所以必須單獨釘住：
// 2026-09-04 的線上事故是受檢者選了美國、卻拿到以台灣人口校正的報告。後端早就會看
// country 了，問題出在 API body 就是 ai_api_feature_row，而那個物件只由固定的 71 個
// optimizedFeatureColumns 組成，新增的問卷答案只會落到 excel_row，永遠到不了後端。
// v19.6 加了國別題卻沒補這一段，所以題目問了、bug 還在——這就是本測試存在的理由。
test("country reaches the API body and the server fallback agrees with the client", () => {
  const serverSource = fs.readFileSync(path.join(__dirname, "server.js"), "utf8");
  const grab = (text) => {
    const match = text.match(/const AI_API_COUNTRY_CODES = \{([\s\S]*?)\n\};/);
    assert(match, "AI_API_COUNTRY_CODES not found");
    // Round-tripped through JSON: runInNewContext hands back an object from
    // another realm, which deepEqual rejects even when the contents match.
    return JSON.parse(JSON.stringify(vm.runInNewContext(`({${match[1]}})`)));
  };
  // 後端 CALIB_TRUE_INCIDENCE_GLOBOCAN 只有 US 與 CA 兩組人口基準，其餘選項一律 TW
  // （報告走國健署基準，並在該行印出 "(Taiwan baseline)" 說明分母）。
  const expected = {
    "臺灣": "TW", "香港": "TW", "中國": "TW", "美國": "US",
    "日本": "TW", "加拿大": "CA", "馬來西亞": "TW", "越南": "TW",
    // 2026-11-30, 雙和: neither has a population baseline in the backend, so
    // both take the Taiwan one and the report says so on that line.
    "馬紹爾群島": "TW", "印度": "TW"
  };
  assert.deepEqual(grab(source), expected);
  // server.js rebuilds this row when the client did not supply one; if it forgot
  // country, that path alone would silently fall back to the Taiwan baseline.
  assert.deepEqual(grab(serverSource), expected);
  // 對照表的鍵必須與題目選項逐字相同，否則會靜默落到 ?? "TW"。這一項專門擋
  // 「臺灣」寫成「台灣」之類的字形漂移，以及日後增刪選項忘記同步這張表。
  assert.equal(Object.keys(expected).join(","), [...byId("country").options].join(","));
  assert(source.includes('country: AI_API_COUNTRY_CODES[getAnswerValue(answers, "demographics.country")] ?? "TW"'));
  assert(serverSource.includes('row.country = AI_API_COUNTRY_CODES[findAnswer(submission.rows, "country")] ?? "TW"'));
  // The backend accepts exactly these three codes; anything else falls back to TW.
  assert.deepEqual([...new Set(Object.values(expected))].sort(), ["CA", "TW", "US"]);
  // The contract files must record that ai_api_feature_row is no longer a pure
  // model-features/1.0.0 vector, so a future reader does not "fix" this back out.
  const manifest = JSON.parse(fs.readFileSync(path.join(__dirname, "contracts", "vnext", "questionnaire-manifest.json"), "utf8"));
  assert.equal(manifest.report_country.sent_as, "ai_api_feature_row.country");
  assert.deepEqual(manifest.report_country.codes, expected);
  assert(!/unchanged_model-features/.test(manifest.compatibility.ai_api_feature_row));
  const trigger = JSON.parse(fs.readFileSync(path.join(__dirname, "contracts", "power-automate", "deployed-flow-trigger.schema.json"), "utf8"));
  assert.deepEqual(trigger.properties.ai_api_feature_row.properties.country.enum, ["TW", "US", "CA"]);
});

test("local-only acceptance does not falsely claim that a report was emailed", () => {
  assert(source.includes('submitResult.report_status === "pending_model_migration"'));
  assert(source.includes('ui("resultStoredNote")'));
  assert.equal(chinese.ui.resultStoredNote, "地端 AI 模型與寄信服務尚未完成移轉，因此本次暫不會寄出報告。");
  assert.match(english.ui.resultStoredNote, /^The local AI model and email service have not finished migration/);
  assert(!JSON.stringify([source, chinese]).includes("本次健康探索已完成，您的結果已寄送至"));
});

// Visual cues (2026-11-16). A picture keyed to an option that has since been
// reworded would silently stop showing; a picture whose file is missing would
// show a broken image to the person it was meant to help.
test("every symptom picture sits on a live option and its file exists", () => {
  const liveOptions = new Set(questions.flatMap((question) => Array.isArray(question.options) ? question.options : []));
  const entries = Object.entries(optionIllustrations);
  assert(entries.length >= 37, "the illustration set is missing");
  for (const [option, src] of entries) {
    assert(liveOptions.has(option), `a picture is keyed to "${option}", which is no longer an option`);
    assert.match(src, /^assets\/illustrations\/[a-z0-9-]+\.(svg|jpg|png)$/);
    assert(fs.existsSync(path.join(__dirname, src)), `${src} does not exist`);
  }
  assert.equal(illustrationFor("不是任何選項"), null);
});

test("yes / no / not-sure icons mark only those answers", () => {
  assert.equal(answerIconFor("是"), "yes");
  assert.equal(answerIconFor("否"), "no");
  assert.equal(answerIconFor("不確定"), "unsure");
  assert.equal(answerIconFor("不確定怎麼回答"), "unsure");
  assert.equal(answerIconFor("以上皆無"), "no");
  assert.equal(answerIconFor("是，曾由醫師診斷"), "yes");
  assert.equal(answerIconFor("否，從未做過"), "no");
  assert.equal(answerIconFor("對"), "yes");
  assert.equal(answerIconFor("不對"), "no");
  // Words that merely contain 是 or 否 are not answers of that kind.
  assert.equal(answerIconFor("男性"), null);
  assert.equal(answerIconFor("是否"), null);
  assert.equal(answerIconFor(undefined), null);
});

test("every question picture sits on a live question and its file exists", () => {
  const entries = Object.entries(questionIllustrations);
  for (const [id, src] of entries) {
    assert(byId(id), `a picture is keyed to question "${id}", which no longer exists`);
    assert.match(src, /^assets\/illustrations\/(?:basic\/)?[a-z0-9_-]+\.(svg|jpg|png)$/);
    assert(fs.existsSync(path.join(__dirname, src)), `${src} does not exist`);
    assert.equal(questionIllustrationFor(byId(id)), src);
  }
  assert.equal(questionIllustrationFor(byId("email")), "assets/illustrations/remaining-topics-08.jpg");
  assert.equal(questionIllustrationFor(undefined), null);
});

// answer-codes.js numbers an option by indexOf, and the manifest freezes the
// result, so the position of an existing option is part of the data contract.
// 鼻咽癌, 卵巢癌 and 食道癌 were appended after 其他癌種 for that reason, which
// looks wrong and is not: moving them up beside the other cancers would
// renumber every code after them and change what stored rows mean.
test("new cancer options are appended, so existing option codes keep their position", () => {
  assert.equal(cancerOptions.indexOf("乳癌"), 0);
  assert.equal(cancerOptions.indexOf("腎癌"), 10);
  assert.equal(cancerOptions.indexOf("其他癌種"), 11);
  assert.deepEqual(Array.from(cancerOptions.slice(12)), ["鼻咽癌", "卵巢癌", "食道癌"]);
  for (const option of ["鼻咽癌", "卵巢癌", "食道癌"]) {
    assert(typeof english.options[option] === "string", `${option} 沒有英文翻譯`);
  }
});

// The clinician review asked for the nasopharyngeal presentation, which the
// head-and-neck group did not have: it listed masses and nasal blockage only,
// and NPC shows up as bleeding, one-sided ear and cranial nerve signs.
test("the nasopharyngeal cluster sits in the head and neck group with its own columns", () => {
  const group = symptomGroups.find((item) => item.id === "symptoms_head_neck_nasal");
  const columns = Array.from(group.options, ([, , column]) => column);
  assert.deepEqual(Array.from(columns.slice(4)), [
    "symptom_epistaxis",
    "symptom_blood_streaked_nasal_discharge",
    "symptom_unilateral_aural_fullness_or_hearing_loss",
    "symptom_tinnitus",
    "symptom_diplopia",
    "symptom_unilateral_facial_numbness"
  ]);
  assert(group.options.every(([zh, en]) => zh && en), "每個選項都要有中英文");
  // One-sidedness is the point of half of them, so the group note has to say so.
  assert.match(group.note, /單側/);
  assert.match(group.noteEn, /one side/);

  const throat = symptomGroups.find((item) => item.id === "symptoms_oral_throat");
  assert.equal(throat.options.at(-1)[2], "symptom_aspiration_on_liquids");
});

// A 雙和-style entrance forces every report to one mailbox and never asks the
// respondent for an address, so the stock first consent item -- which has them
// agree to us using "my name and Email ... to deliver the result report" --
// describes something that does not happen to them. The forced wording has to
// exist, has to be translated, and has to be reachable: the questions array
// holds a reference to consentOptions, so swapping index 0 in place is what
// makes it show, and a copy would silently keep the stock sentence on screen.
test("the consent item about name and email has a forced-recipient wording", () => {
  const consentQuestion = byId("consent_acknowledgement");
  assert.equal(consentQuestion.options, consentOptions, "the question must hold the live array, not a copy");
  assert.equal(consentOptions[0], consentDataUseOwnEmail);

  assert(consentDataUseOwnEmail.includes("我提供的姓名與 Email"));
  assert(!consentDataUseForcedRecipient.includes("我提供的姓名與 Email"),
    "the forced wording must not have the respondent consent to an address they never give");
  assert(!consentDataUseForcedRecipient.includes("寄送結果報告。"),
    "the forced wording must not promise delivery to the respondent");
  assert(consentDataUseForcedRecipient.includes("機構信箱"));

  for (const sentence of [consentDataUseOwnEmail, consentDataUseForcedRecipient]) {
    const translated = english.options[sentence];
    assert(typeof translated === "string" && translated.length > 0, "both wordings need a translation");
  }
  assert(english.options[consentDataUseOwnEmail].includes("email address"));
  assert(!english.options[consentDataUseForcedRecipient].includes("and email address to identify"));
  assert(english.options[consentDataUseForcedRecipient].includes("institution mailbox"));
});

// 捲動行為只存在於瀏覽器裡，這裡能釘住的是「有沒有漏掉某一條換題路徑」——而那正是
// 原本的毛病：換了題，瀏覽器卻留在上一題選項的位置，題目標題、進度條與「第 N 題」
// 全在畫面上方看不見，一打開就是一個沒有題目的輸入框。
test("every move between questions scrolls the question block to the top of the window", () => {
  const navigationPaths = [
    ["saveAnswer", /\nfunction saveAnswer\([\s\S]*?\n}\n/],
    ["finishCompositeQuestion", /\nfunction finishCompositeQuestion\([\s\S]*?\n}\n/],
    ["the 上一題 button", /\nbackBtn\.addEventListener\("click"[\s\S]*?\n\}\);\n/]
  ];

  for (const [name, pattern] of navigationPaths) {
    const match = source.match(pattern);
    assert(match, `${name} 在 app.js 裡找不到，這條測試已經對不上程式碼了`);
    assert.match(
      match[0],
      /renderQuestion\(\);\n\s*enterQuestion\(\);/,
      `${name} 換了題卻沒有走 enterQuestion——捲動與焦點都會缺一半`
    );
  }
});

// 另一半：renderQuestion() 本身不可以捲。它在首次載入、切換語言，以及入口的寄送旗標
// 從伺服器回來時都會跑，這三件都不是換題；在那些時候捲動，等於把正在讀的人從畫面上
// 拉走。所以 scrollQuestionIntoView 的出現次數必須剛好是「一個定義 ＋ 三條換題路徑」。
test("rendering a question for a reason other than moving to it does not scroll", () => {
  const occurrences = source.match(/enterQuestion\(\)/g) || [];
  assert.equal(
    occurrences.length,
    4,
    "enterQuestion 應該只有一個定義與三個呼叫；多出來的那一個要先確認它真的是換題"
  );

  const languageToggle = source.match(/\nlanguageButtons\.forEach\([\s\S]*?\n\}\);\n/);
  assert(languageToggle, "找不到語言切換的處理");
  assert(
    !languageToggle[0].includes("enterQuestion"),
    "切換語言不是換題，不應該捲動，也不該把焦點搬走"
  );
});

// 捲到定位之後，瀏覽器的 scroll anchoring 會想把「原本看得到的東西」留在原位，於是
// 偶爾把剛剛捲好的位置還原回去——偶爾，比從來不做更難查。
test("the question block is excluded from scroll anchoring", () => {
  const styles = fs.readFileSync(path.join(__dirname, "styles.css"), "utf8");
  const rule = styles.match(/\.question-area \{[\s\S]*?\n\}/);
  assert(rule, "styles.css 裡找不到 .question-area");
  assert.match(rule[0], /overflow-anchor: none;/);
});

// 捲動解決的是看得見的人的問題，焦點解決的是另一半人的問題：剛按下的那個選項按鈕
// 連同舊題目一起消失，焦點掉回 <body>，讀螢幕對新題目一句話都不說，而下一個 Tab
// 要從頁面最上方重新走一遍，才回得到正在作答的地方。
test("arriving at a question moves focus to its heading", () => {
  const entry = source.match(/\nfunction enterQuestion\([\s\S]*?\n}\n/);
  assert(entry, "找不到 enterQuestion");
  assert.match(entry[0], /scrollQuestionIntoView\(\);/, "換題沒有捲動");
  assert.match(entry[0], /focusQuestionHeading\(\);/, "換題沒有把焦點交給題目標題");

  const focusFn = source.match(/\nfunction focusQuestionHeading\([\s\S]*?\n}\n/);
  assert(focusFn, "找不到 focusQuestionHeading");
  assert.match(focusFn[0], /querySelector\("\.question-title"\)/);
  // 標題不是控制項，不可以進 Tab 順序；但必須能被程式聚焦。
  assert.match(focusFn[0], /setAttribute\("tabindex", "-1"\)/);
  // 捲動已經由 scrollQuestionIntoView 負責，focus() 不可以再捲一次跟它搶。
  assert.match(focusFn[0], /focus\(\{ preventScroll: true \}\)/);
});

// 用滑鼠作答的人不該看到焦點框，用鍵盤的人一定要看到。預設的 :focus 關掉之後，
// :focus-visible 必須補回來，否則就是把焦點藏起來——那比不做還糟。
test("the focused question heading is marked only for keyboard users", () => {
  const styles = fs.readFileSync(path.join(__dirname, "styles.css"), "utf8");
  assert.match(styles, /\.question-title:focus \{\n  outline: none;\n\}/);
  const visible = styles.match(/\.question-title:focus-visible \{[\s\S]*?\n\}/);
  assert(visible, "關掉了 :focus 卻沒有補 :focus-visible，鍵盤使用者會看不到焦點在哪");
  assert.match(visible[0], /outline: 3px solid/);
});

// 同意書閱讀框的回饋是「不知道裡面的內容要往下捲到底」。原本的設計沒有任何一個
// 持續存在的訊號：手機不畫捲軸，而底部那條操作列是不透明、絕對定位的，疊在內容
// 上面，看起來就是框的下緣——文字在它底下被切掉，讀起來像是「就這樣而已」。
//
// 下面幾條釘住的是補上的那幾層訊號。它們彼此獨立，所以少任何一層，其他層還在。
const consentNoticeSource = source.match(/\nfunction renderConsentNotice\([\s\S]*?\n}\n/);

test("the consent steps stay outside the box they tell you to scroll", () => {
  assert(consentNoticeSource, "找不到 renderConsentNotice");
  const markup = consentNoticeSource[0];

  // 所有語言共用同一份版面，文字由語言檔提供。
  const guides = [...markup.matchAll(/class="consent-step-guide"/g)].map((m) => m.index);
  const panels = [...markup.matchAll(/class="consent-scroll-panel"/g)].map((m) => m.index);
  assert.equal(guides.length, 1, "應該只有一份步驟條");
  assert.equal(panels.length, 1, "應該只有一個閱讀框");

  for (let i = 0; i < guides.length; i += 1) {
    assert(
      guides[i] < panels[i],
      "步驟條又被放回閱讀框裡了。步驟 1 寫著『在框裡往下滑』，而它一旦在框裡，"
      + "開始往下滑的第一件事就是把這句話捲掉。"
    );
  }
});

test("the consent box shows that there is more below it", () => {
  const markup = consentNoticeSource[0];

  // 漸層：文字看起來是被遮住，不是結束了。
  assert.equal(
    [...markup.matchAll(/consent-reader__veil/g)].length, 1,
    "要有框底的漸層"
  );
  // 一顆真的會幫你往下捲的按鈕——說明只能告訴人要做什麼，按鈕直接做掉。
  assert.equal(
    [...markup.matchAll(/id="consentScrollMoreBtn"/g)].length, 1,
    "要有『繼續往下讀』按鈕"
  );
  assert.equal(
    [...markup.matchAll(/aria-controls="consentScrollPanel"/g)].length, 1,
    "那顆按鈕要指向它捲的那個框"
  );

  const styles = fs.readFileSync(path.join(__dirname, "styles.css"), "utf8");
  // 到底之後兩者都要收起來，否則就是在說一句假話。
  assert.match(styles, /\.consent-reader\.is-at-end \.consent-reader__veil \{[^}]*opacity: 0;/);
  assert.match(styles, /\.consent-reader\.is-at-end \.consent-reader__more \{[^}]*opacity: 0;/);
  // 捲軸自己也是一層訊號：拉桿很短就等於下面還有很多。
  assert.match(styles, /\.consent-scroll-panel::-webkit-scrollbar-thumb \{/);
});

test("reading progress is shown without being read out on every scroll", () => {
  const markup = consentNoticeSource[0];
  assert.equal([...markup.matchAll(/id="consentReadProgressBar"/g)].length, 1);
  assert.equal([...markup.matchAll(/role="progressbar"/g)].length, 1);

  // 百分比每捲一下就變一次，而旁邊的狀態列是 aria-live。把百分比唸出來
  // ——「31%…34%…38%」——本身就會變成另一道障礙。
  const percentTags = [...markup.matchAll(/<span class="consent-read-percent"[^>]*>/g)].map((m) => m[0]);
  assert.equal(percentTags.length, 1);
  for (const tag of percentTags) assert.match(tag, /aria-hidden="true"/);

  const liveTags = [...markup.matchAll(/<span class="consent-scroll-status"[^>]*>/g)].map((m) => m[0]);
  assert.equal(liveTags.length, 1);
  for (const tag of liveTags) assert.match(tag, /aria-live="polite"/);
});

test("the gate still needs the end of the notice, not just the button", () => {
  const gate = source.match(/\nfunction setupConsentGate\([\s\S]*?\n}\n/);
  assert(gate, "找不到 setupConsentGate");
  // 視覺上做得再清楚，閘門本身不能鬆：沒有讀到最後，按鈕按下去也不算。
  assert.match(gate[0], /if \(!consentNoticeReachedEnd\) return;/);
  // 內容短到不需要捲的時候要算已讀，否則閘門會卡在一個永遠到不了的終點。
  assert.match(gate[0], /scrollable <= END_SLACK/);
  // 但「量不到」不等於「不用捲」。還沒排版的框兩個高度都回 0，看起來就像已經讀完
  // ——強制收件者入口會在寄送旗標回來時重繪這一題，實際撞到過。
  assert.match(gate[0], /if \(!scrollPanel\.clientHeight\) return;/);
  assert.match(gate[0], /scrollPanel\.clientHeight > 0 && distanceToEnd\(\) <= END_SLACK/);
});

// A follow-up question -- "how many times did the jaundice happen", "how long
// has the breast lump lasted" -- borrows the picture of the symptom it is
// following up, so the thread stays visible across what can be four screens
// in a row. Nothing new is drawn; the picture is the one already on the
// checkbox the respondent ticked.
const followUps = questions.filter((question) => question.inheritsPictureFrom);

test("every follow-up that borrows a picture either gets one or has a reason not to", () => {
  assert(followUps.length >= 20, `expected the follow-ups to be marked, found ${followUps.length}`);

  const withoutPicture = followUps.filter((question) => !questionIllustrationFor(question));
  for (const question of withoutPicture) {
    const derived = derivedSymptomParents[question.inheritsPictureFrom];
    // The only acceptable reason is that the parent stands for several
    // checkboxes at once: "the oral symptoms selected above" follows an ulcer
    // or a white patch, and either picture would show a symptom the
    // respondent may not have reported. Anything else is a gap, not a choice.
    assert(
      derived && derived.length > 1,
      `${question.id} borrows from ${question.inheritsPictureFrom} but gets no picture, `
      + "and that parent is a single symptom -- so this is a missing picture, not a deliberate blank"
    );
  }
});

test("a follow-up shows the same picture as the checkbox it follows", () => {
  // Built the same way the app builds it, from the groups rather than from a
  // list written out here: a test with its own copy of the mapping stops
  // being evidence the moment the groups change.
  const pictureByRuleField = new Map();
  for (const group of symptomGroups) {
    for (const option of [...(group.options || []), ...(group.extraOptions || [])]) {
      if (!Array.isArray(option)) continue;
      const [label, , field] = option;
      if (field && optionIllustrations[label] && !pictureByRuleField.has(field)) {
        pictureByRuleField.set(field, optionIllustrations[label]);
      }
    }
  }

  let checked = 0;
  for (const question of followUps) {
    // Two of them were given a picture of their own in the 2026-11-18 batch.
    // Their own picture wins, which is the point of the lookup order, so they
    // are not evidence about borrowing either way.
    if (questionIllustrations[question.id]) continue;
    const picture = questionIllustrationFor(question);
    if (!picture) continue;
    const parent = question.inheritsPictureFrom;
    const derived = derivedSymptomParents[parent];
    const source = pictureByRuleField.has(parent)
      ? pictureByRuleField.get(parent)
      : pictureByRuleField.get(derived && derived.length === 1 ? derived[0] : null);
    assert.equal(picture, source, `${question.id} shows a picture that is not its parent's`);
    checked += 1;
  }
  assert(checked >= 20, `expected most follow-ups to borrow, only ${checked} did`);
});

test("the derived-parent table is declared once", () => {
  // It decides both whether a follow-up is asked and which picture it
  // borrows. Two copies would let those two answers disagree, and the
  // disagreement would show up as a picture on a question nobody is asked.
  const copies = source.match(/symptom_back_pain: \["symptom_persistent_back_pain"\]/g) || [];
  assert.equal(copies.length, 1, "derivedSymptomParents has been copied rather than shared");
  assert.match(source, /derivedSymptomParents\[parent\] \|\| \[parent\]/);
});
