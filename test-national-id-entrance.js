const test = require("node:test");
const assert = require("node:assert/strict");
const { loadApp } = require("./lib/load-app-sandbox");
const {
  parseReportRecipients,
  recipientForInstitution,
  applyReportRecipient,
  nationalIdProblems,
  normalizeNationalId,
  NATIONAL_ID_MIN_LENGTH,
  NATIONAL_ID_MAX_LENGTH
} = require("./lib/report-recipients");
const {
  sanitizeLegacyDirectIdentifiers,
  validateTransitionalSubmission
} = require("./lib/transitional-contract");

// The identity document number (2026-11-30, asked for by 雙和). An institution
// in INSTITUTION_REPORT_RECIPIENTS carrying "collectNationalId": true gains one
// question in the basic section; every other entrance is unchanged. What these
// tests pin down:
//   1. no other entrance asks it, and its contact_row is byte-for-byte what it
//      was before this feature existed;
//   2. the flag is independent of staffDiagnosis in both directions;
//   3. it is a direct identifier: contact_row only, never rows, answer codes
//      or any feature row;
//   4. the entrance decides, not the page (nationalIdProblems);
//   5. the format is deliberately loose, because the entrance that asks for it
//      also sees patients who hold no 國民身分證 -- the same reason 馬紹爾群島
//      and 印度 were added to the country question in this change.

const plain = (value) => (value === undefined ? undefined : JSON.parse(JSON.stringify(value)));
const TW_ID = "A123456789";
const PASSPORT = "MH0481234";
const BASE_CONTACT_KEYS = ["email", "full_name", "language", "record_id", "report_language", "submitted_at"];

function fillEveryQuestion(app) {
  for (const question of app.questions) {
    if (!question.field || question.matrixGroup || question.type === "longtext" || question.module === "staff") continue;
    let value;
    if (question.type === "multi") value = [question.options?.[0]];
    else if (question.options) value = question.options[0];
    else if (question.type === "email") value = "contract-test@example.com";
    else if (question.type === "name") value = "王小明";
    else if (question.id === "national_id") value = TW_ID;
    else if (question.id.includes("birth_year")) value = "1980";
    else if (question.id.includes("height")) value = "165";
    else if (question.id.includes("weight")) value = "60";
    else value = "1";
    app.answers[question.field] = app.makeAnswerEntry(question, value, "contract_test");
  }
  const consent = app.questions.find((question) => question.id === "consent_acknowledgement");
  app.answers[consent.field] = app.makeAnswerEntry(consent, [...consent.options], "contract_test");
}

const whitelist = () => parseReportRecipients(JSON.stringify({
  shuangho: { label: "雙和醫院", email: "reports@example.org", codes: ["egshuangho2026"], collectNationalId: true },
  plain: { label: "一般院所", email: "plain@example.org", codes: ["egplain0001"] },
  research: { label: "收案", email: "egbiomedai@eg-bio.com", codes: ["egresearch01"], staffDiagnosis: true },
  both: { label: "兩者", email: "both@example.org", codes: ["egboth00001"], staffDiagnosis: true, collectNationalId: true },
  typo: { label: "X", email: "x@example.org", codes: ["egtypo00001"], collectNationalId: "yes" }
}));
const recipient = (slug) => recipientForInstitution(whitelist(), slug);

test("an ordinary entrance never asks for an identity document number", () => {
  const app = loadApp();
  fillEveryQuestion(app);
  assert(!app.getActiveQuestions().some((question) => question.id === "national_id"));
  const posted = plain(app.storeSubmissionForIntegration());
  // Unchanged from before this feature existed: no extra key, not even empty.
  assert.deepEqual(Object.keys(posted.contact_row).sort(), BASE_CONTACT_KEYS);
  assert.deepEqual(nationalIdProblems(posted.contact_row, null), []);
  assert.deepEqual(nationalIdProblems(posted.contact_row, recipient("plain")), []);
});

test("the question is asked at the entrance that wants it, with the basic section and the right copy", () => {
  const app = loadApp({ collectNationalIdEntrance: true });
  fillEveryQuestion(app);
  const active = app.getActiveQuestions().map((question) => question.id);
  assert(active.includes("national_id"));
  // With the name, before the rest of the basic section.
  assert(active.indexOf("national_id") === active.indexOf("full_name") + 1);
  assert(active.indexOf("national_id") < active.indexOf("birth_year"));

  const question = app.questions.find((item) => item.id === "national_id");
  assert.equal(question.module, "basic");
  assert.equal(question.type, "shorttext");
  assert.equal(question.required, true);
  assert.equal(question.maxLength, NATIONAL_ID_MAX_LENGTH);
  // A direct identifier: it must never become a canonical answer.
  assert.equal(question.excludeFromCanonicalContract, true);
  assert(question.titleEn && question.noteEn && question.placeholderEn, "no English copy");
  // The title has to tell a non-national what to put there, or the people the
  // new country options were added for cannot answer it.
  assert(/居留證|護照/.test(question.title), "the title offers no alternative document");
  assert(/resident certificate|passport/i.test(question.titleEn));
});

test("the number travels in contact_row only, and the contract accepts it", () => {
  const app = loadApp({ collectNationalIdEntrance: true });
  fillEveryQuestion(app);
  const submission = app.storeSubmissionForIntegration();
  app.validateSubmissionBeforeSend(submission);
  const posted = plain(submission);

  assert.equal(posted.contact_row.national_id, TW_ID);
  assert(!posted.rows.some((row) => row.question_id === "national_id"), "national_id is in rows");
  assert(!posted.answer_code_rows.some((row) => row.question_id === "national_id"), "national_id has a code row");
  const outside = JSON.stringify({ ...posted, contact_row: null });
  assert(!outside.includes(TW_ID), "the identity document number left contact_row");

  applyReportRecipient(posted, recipient("shuangho"));
  assert.deepEqual(validateTransitionalSubmission(sanitizeLegacyDirectIdentifiers(plain(posted))), []);
  assert.deepEqual(nationalIdProblems(posted.contact_row, recipient("shuangho")), []);
});

test("the entrance decides: refused anywhere else, required where it is on", () => {
  const row = { record_id: "x", full_name: "x", email: "x", submitted_at: "x", language: "zh", report_language: "zh-Hant" };
  const refused = ["an identity document number is not accepted from this entrance"];
  assert.deepEqual(nationalIdProblems({ ...row, national_id: TW_ID }, null), refused);
  assert.deepEqual(nationalIdProblems({ ...row, national_id: TW_ID }, recipient("plain")), refused);
  assert.deepEqual(nationalIdProblems({ ...row, national_id: TW_ID }, recipient("research")), refused);
  // Present but empty is still present: a client that sends the key at an
  // entrance that never asked for it is refused, not quietly trimmed away.
  assert.deepEqual(nationalIdProblems({ ...row, national_id: "" }, recipient("plain")), refused);

  assert.deepEqual(nationalIdProblems(row, recipient("shuangho")), ["national_id is required at this entrance"]);
  assert.deepEqual(nationalIdProblems({ ...row, national_id: "   " }, recipient("shuangho")), ["national_id is required at this entrance"]);
  assert.deepEqual(nationalIdProblems({ ...row, national_id: TW_ID }, recipient("shuangho")), []);
});

test("the format is loose enough for the patients the new country options were added for", () => {
  const row = { record_id: "x", full_name: "x", email: "x", submitted_at: "x", language: "zh", report_language: "zh-Hant" };
  const at = (value) => nationalIdProblems({ ...row, national_id: value }, recipient("shuangho"));
  // A Taiwanese ID, an ARC number and a passport number all pass.
  for (const value of [TW_ID, "AC12345678", PASSPORT, "312345678", "X1-234567"]) {
    assert.deepEqual(at(value), [], `${value} was refused`);
  }
  // Lower case is the same number, so it is stored upper case.
  assert.equal(normalizeNationalId("  a123456789  "), TW_ID);
  assert.deepEqual(at("a123456789"), []);
  // Bounds and character set are all that is checked.
  assert.deepEqual(at("A1"), [`national_id is shorter than ${NATIONAL_ID_MIN_LENGTH} characters`]);
  assert.deepEqual(at("A".repeat(21)), [`national_id is longer than ${NATIONAL_ID_MAX_LENGTH} characters`]);
  assert.deepEqual(at("A123<b>456"), ["national_id contains characters that are not allowed"]);
  assert.deepEqual(at("A123 456"), ["national_id contains characters that are not allowed"]);
});

test("collectNationalId in the whitelist is independent of staffDiagnosis, and a typo is refused", () => {
  assert.deepEqual(plain(recipient("shuangho")),
    { slug: "shuangho", label: "雙和醫院", email: "reports@example.org", collectNationalId: true });
  // An entry without the flag is exactly what it was before the flag existed.
  assert.deepEqual(plain(recipient("plain")),
    { slug: "plain", label: "一般院所", email: "plain@example.org" });
  // staffDiagnosis alone does not switch this on...
  assert.deepEqual(plain(recipient("research")),
    { slug: "research", label: "收案", email: "egbiomedai@eg-bio.com", staffDiagnosis: true });
  // ...and the two can be carried together.
  assert.deepEqual(plain(recipient("both")),
    { slug: "both", label: "兩者", email: "both@example.org", staffDiagnosis: true, collectNationalId: true });
  // Strictly boolean: "yes" drops the entry rather than guessing.
  assert.equal(recipient("typo"), null);
  assert(whitelist().problems.some((problem) => /typo has collectNationalId "yes"/.test(problem)));
});

test("both flags together: the staff page and the identity document number coexist", () => {
  const app = loadApp({ researchIntakeEntrance: true, collectNationalIdEntrance: true });
  const active = app.getActiveQuestions().map((question) => question.id);
  assert(active.includes("national_id"));
  // The staff page replaces the participant's own name question, and the
  // identity number takes its place in the basic section rather than vanishing
  // with it.
  assert(!active.includes("full_name"));
  assert(active.includes("staff_medical_record_number"));
  assert(active.indexOf("national_id") < active.indexOf("birth_year"));
});

test("the consent notice says an identity document number may be collected, in both languages", () => {
  // Said unconditionally, in both language branches of renderConsentNotice().
  // It cannot be conditional: that function runs on the first paint while
  // loadForcedReportRecipient() is still in flight, so a conditional sentence
  // would be wrong at first paint, and re-rendering to correct it would reset
  // the scroll panel the respondent is being asked to read to the end.
  const source = require("node:fs").readFileSync(require("node:path").join(__dirname, "app.js"), "utf8");
  assert(/身分證明文件號碼/.test(source), "the Chinese consent notice does not mention it");
  assert(/identity document number/i.test(source), "the English consent notice does not mention it");
  // Neither mention may be gated on the flag, or it is absent when it matters.
  for (const line of source.split("\n")) {
    if (!/身分證明文件號碼|identity document number/i.test(line)) continue;
    assert(!/collectNationalIdEntrance/.test(line), "the consent sentence is conditional on the entrance flag");
  }
});
