const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const { execFileSync } = require("node:child_process");
const {
  AI_API_REPORT_ONLY_FIELDS,
  EXPECTED_VERSIONS,
  answerCodeManifest,
  fieldManifest,
  sanitizeLegacyDirectIdentifiers,
  validateTransitionalSubmission
} = require("./lib/transitional-contract");
const {
  POWER_AUTOMATE_CONTRACT_VERSION,
  POWER_AUTOMATE_UNSUPPORTED_ROOT_FIELDS,
  POWER_AUTOMATE_OPTIONAL_ROOT_FIELDS,
  buildPowerAutomatePayload
} = require("./lib/power-automate-adapter");

function rowFrom(columns, value = null) {
  return Object.fromEntries(columns.map((column) => [column, value]));
}

function buildValidSubmission() {
  const submittedAt = "2026-08-05T08:00:00.000Z";
  const optimized = rowFrom(fieldManifest.optimized_feature_columns, 0);
  Object.assign(optimized, {
    record_id: "WEB-CONTRACT-TEST",
    age: 46,
    height_cm: 165,
    weight_kg: 60,
    bmi: 22,
    diagnosis: "尚未診斷",
    score: "",
    data_source: "interactive_mvp"
  });
  const symptoms = rowFrom(fieldManifest.symptom_feature_columns, null);
  const vnext = rowFrom(fieldManifest.vnext_feature_columns, null);
  const research = rowFrom(fieldManifest.research_feature_columns, 0);
  const rules = rowFrom(fieldManifest.rule_input_columns, null);

  return {
    ...EXPECTED_VERSIONS,
    submitted_at: submittedAt,
    full_name: "王小明",
    email: "contract-test@example.com",
    language: "zh",
    report_language: "zh-Hant",
    consent_record: {
      consent_version: EXPECTED_VERSIONS.consent_version,
      accepted_at: submittedAt,
      accepted_item_ids: ["data_use", "model_limitations", "non_medical_use"]
    },
    answer_code_rows: answerCodeManifest.questions
      .filter((question) => question.answer_type !== "free_text"
        && !["consent_acknowledgement", "email"].includes(question.question_id))
      .map((question) => ({
        question_id: question.question_id,
        status: "unknown",
        value: null
      })),
    rows: [{
      submitted_at: submittedAt,
      question_id: "birth_year",
      question_text: "您的出生年（西元）",
      answer: "1980"
    }],
    optimized_feature_columns: [...fieldManifest.optimized_feature_columns],
    optimized_feature_row: optimized,
    ai_api_feature_row: { ...optimized },
    symptom_feature_columns: [...fieldManifest.symptom_feature_columns],
    symptom_feature_row: symptoms,
    symptom_answers: Array.from({ length: 13 }, (_, index) => ({
      category_id: `category_${index + 1}`,
      category_zh: `症狀類別 ${index + 1}`,
      category_en: `Symptom category ${index + 1}`,
      answer_status: "unknown",
      selected_symptoms: []
    })),
    vnext_feature_columns: [...fieldManifest.vnext_feature_columns],
    vnext_feature_row: vnext,
    vnext_feature_metadata: Object.fromEntries(
      fieldManifest.vnext_feature_metadata_columns.map((column) => [column, null])
    ),
    research_feature_columns: [...fieldManifest.research_feature_columns],
    research_feature_row: research,
    rule_input_columns: [...fieldManifest.rule_input_columns],
    rule_input_row: rules,
    excel_row: {
      ...optimized,
      ...symptoms,
      ...vnext,
      ...rules,
      research_processed_meat: 0,
      submitted_at: submittedAt,
      language: "zh",
      report_language: "zh-Hant"
    },
    contact_row: {
      record_id: optimized.record_id,
      full_name: "王小明",
      email: "contract-test@example.com",
      submitted_at: submittedAt,
      language: "zh",
      report_language: "zh-Hant"
    },
    data_quality: {
      missing_columns: [],
      contradiction_warnings: []
    }
  };
}

function extractStringArray(source, variableName) {
  const start = source.indexOf(`const ${variableName} = [`);
  const end = source.indexOf("];", start);
  assert(start >= 0 && end > start, `Could not locate ${variableName} in app.js`);
  return [...source.slice(start, end).matchAll(/"([a-z][a-z0-9_]*)"/g)].map((match) => match[1]);
}

test("generated answer-code manifest is synchronized with app.js", () => {
  const manifestPath = path.join(__dirname, "contracts", "v1", "answer-code-manifest.json");
  const before = fs.readFileSync(manifestPath, "utf8");
  execFileSync(process.execPath, [path.join(__dirname, "scripts", "generate-answer-code-manifest.js")], {
    cwd: __dirname,
    stdio: "pipe"
  });
  const after = fs.readFileSync(manifestPath, "utf8");
  assert.equal(after, before, "Run the generator, review the changed codes, and bump the questionnaire/code schema version.");
});

test("Power Automate answer-row limits match the canonical answer contract", () => {
  const schema = require("./contracts/power-automate/transitional-submission.schema.json");
  const expectedCount = answerCodeManifest.canonical_answer_question_count;
  assert.equal(fieldManifest.counts.answer_code_rows, expectedCount);
  assert.equal(schema.properties.answer_code_rows.minItems, expectedCount);
  assert.equal(schema.properties.answer_code_rows.maxItems, expectedCount);
});

// The test above pinned one array, answer_code_rows, and that is exactly how
// far the protection went: on 2026-12-01 a questionnaire change added seven
// symptom columns and six rule inputs, answer_code_rows was updated because a
// test said so, and the other two were not. 563 tests passed. Every
// submission was then refused at the Flow's trigger -- "Array item count 91
// exceeds maximum count of 84" -- which from the respondent's side is a
// questionnaire that will not send, and from ours looked like a quiet day.
//
// The manifest even disagreed with itself: its `counts` block still said 84
// while the list of 91 column names sat above it in the same file. So the
// check runs in both directions, for every list, with no file named twice.
test("the field manifest's counts match its own column lists", () => {
  for (const [name, expected] of Object.entries(fieldManifest.counts)) {
    const list = fieldManifest[name];
    if (!Array.isArray(list)) continue;
    assert.equal(
      list.length,
      expected,
      `transitional-field-manifest.json lists ${list.length} ${name} but counts says ${expected}`
    );
  }
});

test("Power Automate array limits match the field manifest, every list of them", () => {
  const schema = require("./contracts/power-automate/transitional-submission.schema.json");
  const deployed = require("./contracts/power-automate/deployed-flow-trigger.schema.json");
  const deployedPublic = require("./contracts/power-automate/deployed-flow-trigger-public.schema.json");

  let checked = 0;
  for (const [name, expected] of Object.entries(fieldManifest.counts)) {
    for (const [label, candidate] of [
      ["transitional-submission.schema.json", schema],
      ["deployed-flow-trigger.schema.json", deployed],
      ["deployed-flow-trigger-public.schema.json", deployedPublic]
    ]) {
      const property = candidate.properties[name];
      if (!property || property.type !== "array" || property.minItems === undefined) continue;
      assert.equal(property.minItems, expected, `${label}: ${name} minItems`);
      assert.equal(property.maxItems, expected, `${label}: ${name} maxItems`);
      checked += 1;
    }
  }
  // Guards the loop itself: a renamed property would otherwise make this test
  // pass by checking nothing at all.
  assert(checked >= 12, `expected the limits to be pinned in several schemas, checked ${checked}`);
});

test("Power Automate adapter converts the validated 1.2 payload to the deployed 1.0 trigger shape", () => {
  const submission = buildValidSubmission();
  const payload = buildPowerAutomatePayload(submission);
  assert.equal(payload.contract_version, POWER_AUTOMATE_CONTRACT_VERSION);
  for (const field of POWER_AUTOMATE_UNSUPPORTED_ROOT_FIELDS) {
    assert(!(field in payload), `${field} must not be forwarded to the deployed Flow trigger`);
  }
  assert.equal(payload.rows, submission.rows);
  assert.equal(payload.optimized_feature_row, submission.optimized_feature_row);
  // Forwarded, not stripped: this is the only record of which questions were
  // skipped, and the Flow is what carries it to the research table.
  for (const field of POWER_AUTOMATE_OPTIONAL_ROOT_FIELDS) {
    assert.equal(payload[field], submission[field], `${field} must reach the Flow unchanged`);
  }
  assert.equal(Object.keys(payload).length, Object.keys(submission).length - POWER_AUTOMATE_UNSUPPORTED_ROOT_FIELDS.length);
  assert.deepEqual(validateTransitionalSubmission(submission), []);
});

// The deployed Power Automate Flow's trigger and Parse JSON schemas must be
// pasted from deployed-flow-trigger.schema.json, NOT from
// transitional-submission.schema.json directly -- every outbound request is
// adapted by buildPowerAutomatePayload() first (see the test above), so the
// Flow only ever receives the adapted shape. Pasting the full schema into
// the Flow makes it require fields the adapter strips and reject the
// version the adapter always sends, producing a real production outage
// (TriggerInputSchemaMismatch on every submission) that this test exists to
// catch before it ships, not just document after the fact.
test("generated deployed-flow trigger schema is synchronized with the adapter", () => {
  const generatedPath = path.join(__dirname, "contracts", "power-automate", "deployed-flow-trigger.schema.json");
  const before = fs.readFileSync(generatedPath, "utf8");
  execFileSync(process.execPath, [path.join(__dirname, "scripts", "generate-power-automate-trigger-schema.js")], {
    cwd: __dirname,
    stdio: "pipe"
  });
  const after = fs.readFileSync(generatedPath, "utf8");
  assert.equal(after, before, "Run npm run generate:power-automate-trigger-schema, then paste its new content into both Flow actions.");

  const deployedSchema = JSON.parse(after);
  const unsupportedSchemaKeywords = new Set(["pattern", "patternProperties"]);
  const assertFlowCompatibleSchema = (value, schemaPath = "$") => {
    if (Array.isArray(value)) {
      value.forEach((entry, index) => assertFlowCompatibleSchema(entry, `${schemaPath}[${index}]`));
      return;
    }
    if (!value || typeof value !== "object") return;

    for (const [key, entry] of Object.entries(value)) {
      assert(!unsupportedSchemaKeywords.has(key), `${schemaPath}.${key} is not supported by Power Automate`);
      assertFlowCompatibleSchema(entry, `${schemaPath}.${key}`);
    }
  };
  assertFlowCompatibleSchema(deployedSchema);

  for (const field of POWER_AUTOMATE_UNSUPPORTED_ROOT_FIELDS) {
    assert(!(field in deployedSchema.properties), `${field} must not appear in the deployed Flow trigger schema`);
    assert(!deployedSchema.required.includes(field), `${field} must not be required by the deployed Flow trigger schema`);
  }

  // Accepted but not demanded. additionalProperties is false, so a field
  // missing from properties is rejected outright -- and a field listed in
  // required is rejected while this service is still not sending it, or after
  // a rollback. Only "present and optional" validates both payloads, which is
  // what lets the Flow and Render be changed on different days.
  for (const field of POWER_AUTOMATE_OPTIONAL_ROOT_FIELDS) {
    assert(field in deployedSchema.properties, `${field} must be accepted by the deployed Flow trigger schema`);
    assert(!deployedSchema.required.includes(field), `${field} must not be required by the deployed Flow trigger schema`);
  }

  assert.deepEqual(deployedSchema.properties.contract_version.enum, [POWER_AUTOMATE_CONTRACT_VERSION]);
});

// The internal contract pins answer_code_rows to exactly one entry per
// canonical question. That number has already moved twice (76, 77, 78), and
// each move would otherwise mean: add a question, and every submission is
// rejected at the trigger until someone re-pastes a schema into the Flow that
// serves paying customers. The Flow does not look inside the array -- it
// forwards it -- so the Flow's copy carries no count and no item shape.
test("the Flow's copy of answer_code_rows is not pinned to today's question count", () => {
  const source = require("./contracts/power-automate/transitional-submission.schema.json");
  assert.equal(typeof source.properties.answer_code_rows.minItems, "number", "the internal contract stopped pinning the count");

  for (const file of ["deployed-flow-trigger.schema.json", "deployed-flow-trigger-public.schema.json"]) {
    const flow = require(`./contracts/power-automate/${file}`);
    const field = flow.properties.answer_code_rows;
    assert.equal(field.type, "array", `${file}: answer_code_rows must still be an array`);
    assert.equal("minItems" in field, false, `${file}: a question count at the trigger is a future outage`);
    assert.equal("maxItems" in field, false, `${file}: a question count at the trigger is a future outage`);
    assert.equal("items" in field, false, `${file}: the Flow does not look inside this array`);
  }
});

test("backend mapping covers the frozen 71 features and references valid answer codes", () => {
  const mapping = require("./contracts/v1/answer-to-feature-mapping.json");
  assert.equal(mapping.mapping_version, EXPECTED_VERSIONS.mapping_version);
  assert.deepEqual(mapping.features.map((entry) => entry.feature), fieldManifest.optimized_feature_columns);

  const questionDefinitions = new Map(answerCodeManifest.questions.map((question) => [question.question_id, question]));
  for (const entry of mapping.features) {
    if (!entry.source || !questionDefinitions.has(entry.source)) continue;
    const definition = questionDefinitions.get(entry.source);
    const allowedCodes = new Set((definition.options || []).map((option) => option.code));
    const referencedCodes = [
      ...(entry.code ? [entry.code] : []),
      ...(entry.codes || []),
      ...(["enum", "female_enum_else_minus_one"].includes(entry.transform) ? Object.keys(entry.map || {}) : [])
    ];
    for (const code of referencedCodes) {
      assert(allowedCodes.has(code), `${entry.feature} references invalid code ${code} from ${entry.source}`);
    }
  }
});

test("frontend vector definitions match the frozen field manifest", () => {
  const source = fs.readFileSync(path.join(__dirname, "app.js"), "utf8");
  const symptomSegment = source.slice(
    source.indexOf("const symptomGroups = ["),
    source.indexOf("const symptomQuestions =")
  );
  const symptomColumns = [...symptomSegment.matchAll(/\["[^"]*", "[^"]*", "([^"]+)"\]/g)]
    .map((match) => match[1]);

  const historySegment = source.slice(
    source.indexOf("const vnextHistoryFeatureDefinitions = ["),
    source.indexOf("const liverEtiologyOptions =")
  );
  const historyColumns = [...historySegment.matchAll(/\["[^"]+", "[^"]+", "([^"]+)"\]/g)]
    .map((match) => match[1]);
  const vnextColumns = [
    ...extractStringArray(source, "vnextSymptomCandidateColumns"),
    ...historyColumns,
    "hx_liver_disease_etiology"
  ];

  const repeatSegment = source.slice(
    source.indexOf("const ruleRepeatDefinitions = ["),
    source.indexOf("const ruleRepeatQuestions =")
  );
  const repeatDefinitions = [...repeatSegment.matchAll(
    /\["([^"]+)", "[^"]+", "[^"]+", "([^"]+)"(?:, "([^"]+)")?\]/g
  )];
  const ruleColumns = [
    ...extractStringArray(source, "ruleDirectFeatureColumns"),
    ...repeatDefinitions.map((match) => match[2]),
    ...repeatDefinitions.flatMap((match) => match[3] ? [match[3]] : [])
  ];

  assert.deepEqual(extractStringArray(source, "optimizedFeatureColumns"), fieldManifest.optimized_feature_columns);
  assert.deepEqual(symptomColumns, fieldManifest.symptom_feature_columns);
  assert.deepEqual(vnextColumns, fieldManifest.vnext_feature_columns);
  assert.deepEqual(extractStringArray(source, "researchFeatureColumns"), fieldManifest.research_feature_columns);
  assert.deepEqual(ruleColumns, fieldManifest.rule_input_columns);

  // frozenSubmissionVectorCounts is a separate hardcoded object app.js uses to
  // validate its own submission before sending (see validateSubmissionBeforeSend).
  // It has no other connection to fieldManifest, so a count edited there can
  // silently drift from the real column list above and break every submission
  // without any test noticing -- this happened once already (vnext stayed at
  // 32 after a 33rd column was added). Pin all five counts to the true lengths.
  const frozenCountsSegment = source.slice(
    source.indexOf("const frozenSubmissionVectorCounts = Object.freeze({"),
    source.indexOf("});", source.indexOf("const frozenSubmissionVectorCounts = Object.freeze({"))
  );
  const frozenCounts = Object.fromEntries(
    [...frozenCountsSegment.matchAll(/(\w+):\s*(\d+)/g)].map(([, key, value]) => [key, Number(value)])
  );
  assert.deepEqual(frozenCounts, {
    optimized_feature_columns: fieldManifest.optimized_feature_columns.length,
    symptom_feature_columns: fieldManifest.symptom_feature_columns.length,
    vnext_feature_columns: fieldManifest.vnext_feature_columns.length,
    research_feature_columns: fieldManifest.research_feature_columns.length,
    rule_input_columns: fieldManifest.rule_input_columns.length
  });
});

test("accepts the frozen v19.5 phase-1 submission", () => {
  assert.deepEqual(validateTransitionalSubmission(buildValidSubmission()), []);
});

test("rejects a changed ordered feature contract", () => {
  const submission = buildValidSubmission();
  submission.rule_input_columns.reverse();
  const errors = validateTransitionalSubmission(submission);
  assert(errors.some((error) => error.path === "$.rule_input_columns" && error.code === "column_order_mismatch"));
});

test("rejects a missing vector field", () => {
  const submission = buildValidSubmission();
  delete submission.rule_input_row.symptom_constipation;
  const errors = validateTransitionalSubmission(submission);
  assert(errors.some((error) => error.path === "$.rule_input_row" && error.code === "row_shape_mismatch"));
});

// ---------------------------------------------------------------------------
// ai_api_feature_row is the only vector allowed to carry keys that are not in
// its columns list, because the Power Automate HTTP action posts that object
// verbatim as the API body, so a report-only field like country has nowhere
// else to live. The tests below exist because that exemption was added to both
// validators only after production broke: on 2026-09-07 a 72-key
// ai_api_feature_row was compared against the frozen 71-column list and every
// submission was rejected before it was even sent, regardless of country --
// while all 15 tests in this file passed. They passed because nothing ever
// executed a validator against a row carrying country: buildValidSubmission()
// above still builds ai_api_feature_row as a bare copy of optimized, and
// test-questionnaire-ui.js only greps app.js as text. So these tests run the
// real client function and the real server validator on a row that has one.
function loadClientSubmissionValidator() {
  // Normalised to LF before anything indexes into it. The repository stores
  // app.js with LF, but a Windows checkout under core.autocrlf=true hands us
  // CRLF, and topLevelFunction below finds a function's end by searching for
  // a line containing only "}". Without this that search never matches and
  // the whole file throws at load -- which is what it did, so these tests
  // silently stopped running on Windows while CI kept passing.
  const source = fs
    .readFileSync(path.join(__dirname, "app.js"), "utf8")
    .replace(/\r\n/g, "\n");
  const line = (header) => {
    const start = source.indexOf(header);
    assert(start >= 0, `Could not locate ${header} in app.js`);
    return source.slice(start, source.indexOf("\n", start));
  };
  const topLevelFunction = (header) => {
    const start = source.indexOf(header);
    assert(start >= 0, `Could not locate ${header} in app.js`);
    const end = source.indexOf("\n}\n", start);
    assert(end > start, `Could not find the end of ${header} in app.js`);
    return source.slice(start, end + 2);
  };

  // The prelude holds SUBMISSION_VERSIONS, the question list,
  // canonicalAnswerQuestions and frozenSubmissionVectorCounts, i.e. everything
  // validateSubmissionBeforeSend reads besides the exemption list itself.
  const sandbox = { EGAnswerCodes: require("./answer-codes") };
  vm.createContext(sandbox);
  vm.runInContext([
    source.slice(0, source.indexOf("const answers = {};")),
    line("const AI_API_REPORT_ONLY_FIELDS = ["),
    topLevelFunction("function validateSubmissionBeforeSend(submission) {"),
    "globalThis.__submissionValidator = { validateSubmissionBeforeSend, AI_API_REPORT_ONLY_FIELDS };"
  ].join("\n"), sandbox);
  return sandbox.__submissionValidator;
}

const clientValidator = loadClientSubmissionValidator();

function submissionWithCountry(code = "US") {
  const submission = buildValidSubmission();
  submission.ai_api_feature_row.country = code;
  return submission;
}

test("the report-only exemption list is identical in app.js and lib/transitional-contract.js", () => {
  // Two separate declarations validate the same object on the two sides of the
  // wire; a field added to one only would be accepted by the browser and then
  // rejected by the server. (.join because vm-realm arrays fail deepEqual.)
  assert.equal(
    clientValidator.AI_API_REPORT_ONLY_FIELDS.join(","),
    AI_API_REPORT_ONLY_FIELDS.join(",")
  );
  // 逐字盯住清單內容，而不是只比兩邊一致：這三個欄位都是刻意放進 ai_api_feature_row
  // 的例外（country 選報告基準、symptoms 餵規則層、personal_cancer_types 決定免費信
  // 的檢測產品推薦要用病史文案還是風險文案），任何第四個欄位混進來都必須是有人明確
  // 決定過的，不能靠 71/72 欄位檢查以外的地方悄悄放行。
  assert.equal(AI_API_REPORT_ONLY_FIELDS.join(","), "country,symptoms,personal_cancer_types");
});

test("both validators accept a submission whose ai_api_feature_row carries country", () => {
  const submission = submissionWithCountry();
  clientValidator.validateSubmissionBeforeSend(submission);
  assert.deepEqual(validateTransitionalSubmission(submission), []);
});

test("both validators still accept a cached client that omits country", () => {
  // Allow but do not require: a browser holding an older app.js must not have
  // its submissions rejected outright. Missing country only makes the report
  // fall back to the Taiwan baseline, which the report states inline.
  const submission = buildValidSubmission();
  assert(!("country" in submission.ai_api_feature_row));
  clientValidator.validateSubmissionBeforeSend(submission);
  assert.deepEqual(validateTransitionalSubmission(submission), []);
});

test("both validators reject an unlisted extra key in ai_api_feature_row", () => {
  const submission = submissionWithCountry();
  submission.ai_api_feature_row.unexpected_field = 1;
  assert.throws(
    () => clientValidator.validateSubmissionBeforeSend(submission),
    /ai_api_feature_row does not match optimized_feature_columns/
  );
  const errors = validateTransitionalSubmission(submission);
  assert(errors.some((error) => error.path === "$.ai_api_feature_row" && error.code === "row_shape_mismatch"));
});

test("the exemption does not leak to the other vectors", () => {
  const submission = submissionWithCountry();
  submission.optimized_feature_row.country = "US";
  assert.throws(
    () => clientValidator.validateSubmissionBeforeSend(submission),
    /optimized_feature_row does not match optimized_feature_columns/
  );
  const errors = validateTransitionalSubmission(submission);
  assert(errors.some((error) => error.path === "$.optimized_feature_row" && error.code === "row_shape_mismatch"));
});

test("both validators still reject a missing model feature even when country is present", () => {
  const submission = submissionWithCountry();
  delete submission.ai_api_feature_row.age;
  assert.throws(
    () => clientValidator.validateSubmissionBeforeSend(submission),
    /ai_api_feature_row does not match optimized_feature_columns/
  );
  const errors = validateTransitionalSubmission(submission);
  assert(errors.some((error) => error.path === "$.ai_api_feature_row" && error.code === "row_shape_mismatch"));
});

test("rejects email leakage into the research row", () => {
  const submission = buildValidSubmission();
  submission.excel_row.email = submission.email;
  const errors = validateTransitionalSubmission(submission);
  assert(errors.some((error) => error.path === "$.excel_row.email" && error.code === "identifier_leak"));
});

test("rejects participant-name leakage into research data", () => {
  const submission = buildValidSubmission();
  submission.excel_row.full_name = submission.full_name;
  const errors = validateTransitionalSubmission(submission);
  assert(errors.some((error) => error.path === "$.excel_row.full_name" && error.code === "identifier_leak"));
});

test("sanitizes legacy contact identifiers before HTTP contract validation", () => {
  const submission = buildValidSubmission();
  submission.rows.push(
    { submitted_at: submission.submitted_at, question_id: "full_name", question_text: "Name", answer: submission.full_name },
    { submitted_at: submission.submitted_at, question_id: "email", question_text: "Email", answer: submission.email }
  );
  submission.rows[0].full_name = submission.full_name;
  submission.rows[0].email = submission.email;
  submission.excel_row.full_name = submission.full_name;
  submission.excel_row.email = submission.email;

  const sanitized = sanitizeLegacyDirectIdentifiers(submission);
  assert.deepEqual(validateTransitionalSubmission(sanitized), []);
  assert(!sanitized.rows.some((row) => ["full_name", "email"].includes(row.question_id)));
  assert(sanitized.rows.every((row) => !("full_name" in row) && !("email" in row)));
  assert(!("full_name" in sanitized.excel_row));
  assert(!("email" in sanitized.excel_row));
  assert.equal(sanitized.full_name, submission.full_name);
  assert.deepEqual(sanitized.contact_row, submission.contact_row);
});

test("rejects an unversioned questionnaire change", () => {
  const submission = buildValidSubmission();
  submission.questionnaire_version = "questionnaire/changed-without-contract-update";
  const errors = validateTransitionalSubmission(submission);
  assert(errors.some((error) => error.path === "$.questionnaire_version" && error.code === "version_mismatch"));
});

test("rejects a translated label in place of an option code", () => {
  const submission = buildValidSubmission();
  const sexIndex = submission.answer_code_rows.findIndex((row) => row.question_id === "sex");
  submission.answer_code_rows[sexIndex] = {
    question_id: "sex",
    status: "answered",
    value: "女性"
  };
  const errors = validateTransitionalSubmission(submission);
  assert(errors.some((error) => error.path === `$.answer_code_rows[${sexIndex}].value`
    && error.code === "invalid_option_code"));
});

test("accepts a stable coded answer independently of display language", () => {
  const submission = buildValidSubmission();
  const sexDefinition = answerCodeManifest.questions.find((question) => question.question_id === "sex");
  const femaleCode = sexDefinition.options.find((option) => option.label_zh === "女性").code;
  const sexIndex = submission.answer_code_rows.findIndex((row) => row.question_id === "sex");
  submission.answer_code_rows[sexIndex] = {
    question_id: "sex",
    status: "answered",
    value: femaleCode
  };
  assert.deepEqual(validateTransitionalSubmission(submission), []);
});

// Flow B has its own trigger schema, and the institution one must stay
// exactly as it is: it is additionalProperties:false and already pasted into
// the Flow that serves every paying vendor, so any change to it would force
// a re-paste -- an edit on the one Flow this design promises never to edit.
test("the free line's trigger schema adds three fields and the institution one adds none", () => {
  const dir = path.join(__dirname, "contracts", "power-automate");
  const institutionPath = path.join(dir, "deployed-flow-trigger.schema.json");
  const publicPath = path.join(dir, "deployed-flow-trigger-public.schema.json");

  const institutionBefore = fs.readFileSync(institutionPath, "utf8");
  const publicBefore = fs.readFileSync(publicPath, "utf8");
  execFileSync(process.execPath, [path.join(__dirname, "scripts", "generate-power-automate-trigger-schema.js")], {
    cwd: __dirname,
    stdio: "pipe"
  });
  assert.equal(
    fs.readFileSync(publicPath, "utf8"),
    publicBefore,
    "Run npm run generate:power-automate-trigger-schema, then paste its new content into Flow B's two actions."
  );
  assert.equal(fs.readFileSync(institutionPath, "utf8"), institutionBefore);

  const institution = JSON.parse(institutionBefore);
  const free = JSON.parse(publicBefore);
  const extra = ["delivery_mode", "report_ticket", "grant_id"];

  // The institution Flow must never be shown these fields, because
  // server.js never sends them on that line.
  for (const field of extra) {
    assert.equal(field in institution.properties, false, `${field} must not reach the institution Flow`);
    assert.equal(institution.required.includes(field), false);
    assert.equal(field in free.properties, true, `${field} must reach the free Flow`);
    assert.equal(free.required.includes(field), true, `${field} must be required on the free line`);
  }

  // Everything they share has to stay shared: the free schema is built by
  // copying the institution one, so a drift here means the generator stopped
  // deriving it and started duplicating it.
  for (const [key, value] of Object.entries(institution.properties)) {
    assert.deepEqual(free.properties[key], value, `${key} drifted between the two trigger schemas`);
  }

  // An institution submission reaching Flow B is a routing bug and must fail
  // at the trigger, not send a paying customer an email with no report.
  assert.deepEqual(free.properties.delivery_mode.enum, ["public"]);
  assert.equal(free.additionalProperties, false);
});

// ---------------------------------------------------------------------------
// excel_row carries two things that come from the answer store rather than a
// feature row: what the participant said they have been diagnosed with, and
// what they wrote about recent discomfort. Both were empty in every
// submission until 2026-09-22.
//
// The cause was that `answers` is keyed by question.field, while the entries
// themselves only sometimes repeat that field inside: makeAnswerEntry set it,
// saveAnswer -- the path every question answered in the UI goes through --
// did not. buildExcelRow scanned for the inner property, so it matched
// nothing. Nothing failed, because "" is also what an unanswered optional
// question produces.
//
// These run the real function against entries shaped the way saveAnswer used
// to shape them, with no inner field at all. Looking up by key has to work
// regardless of what an entry chooses to repeat about itself.
function loadExcelRowBuilder() {
  const source = fs
    .readFileSync(path.join(__dirname, "app.js"), "utf8")
    .replace(/\r\n/g, "\n");

  const topLevelFunction = (header) => {
    const start = source.indexOf(header);
    assert(start >= 0, `Could not locate ${header} in app.js`);
    const end = source.indexOf("\n}\n", start);
    assert(end > start, `Could not find the end of ${header} in app.js`);
    return source.slice(start, end + 2);
  };

  const sandbox = { answers: {}, currentLang: "zh", EGI18n: require("./i18n-core") };
  vm.createContext(sandbox);
  vm.runInContext(
    [
      topLevelFunction("function languageInfo() {"),
      topLevelFunction("function getAnswerValue(answerStore, field) {"),
      // excel_row 與 ai_api_feature_row 共用這個運算式，所以它被抽成獨立函式；
      // 少了它 buildExcelRow 會 ReferenceError，而不是回一個看似合理的空字串。
      topLevelFunction("function buildPersonalCancerTypes() {"),
      topLevelFunction("function buildGiFollowUpResearchColumns() {"),
      topLevelFunction("function buildPancreaticResearchColumns() {"),
      topLevelFunction("function buildExcelRow("),
      "globalThis.__excel = { buildExcelRow, answers };"
    ].join("\n"),
    sandbox
  );

  return sandbox.__excel;
}

const excel = loadExcelRowBuilder();

// What saveAnswer produced before the fix: no `field` inside the entry.
function legacyEntry(questionId, value, structured) {
  const entry = { question_id: questionId, label: questionId, value, source: "multi_choice", confirmed: true };
  if (structured) entry.structured = structured;
  return entry;
}

function buildRow() {
  return excel.buildExcelRow({}, "2026-09-22T00:00:00.000Z", {}, [], {}, {}, {}, {});
}

test("a reported cancer history reaches excel_row", () => {
  for (const key of Object.keys(excel.answers)) delete excel.answers[key];
  excel.answers["medical_history.personal_cancer_types"] = legacyEntry(
    "personal_cancer_types",
    ["乳癌", "大腸直腸癌"]
  );

  assert.equal(
    buildRow().personal_cancer_types,
    "乳癌; 大腸直腸癌",
    "the answer store holds it, so the submission must carry it"
  );
});

test("an unreported cancer history is an empty string, not a missing key", () => {
  for (const key of Object.keys(excel.answers)) delete excel.answers[key];

  const row = buildRow();
  assert.equal("personal_cancer_types" in row, true, "the column must always exist");
  assert.equal(row.personal_cancer_types, "");
});

test("recent discomfort reaches excel_row, including its structured parts", () => {
  for (const key of Object.keys(excel.answers)) delete excel.answers[key];
  excel.answers["recent_health.recent_discomfort"] = legacyEntry(
    "recent_discomfort",
    "腹部悶痛",
    { body_parts: ["腹部"], symptoms: ["悶痛"], duration: "2週到不滿6週", no_symptom: false }
  );

  const row = buildRow();
  assert.equal(row.recent_discomfort_text, "腹部悶痛");
  assert.equal(row.recent_discomfort_body_parts, "腹部");
  assert.equal(row.recent_discomfort_duration, "2週到不滿6週");
  assert.equal(row.recent_discomfort_no_symptom, 0);
});

// The two constructors drifted apart once and cost a live feature. Neither is
// wrong on its own; what breaks is a reader that trusts one shape.
test("both answer-entry constructors record the question's field", () => {
  const source = fs
    .readFileSync(path.join(__dirname, "app.js"), "utf8")
    .replace(/\r\n/g, "\n");

  const start = source.indexOf("function saveAnswer(value, source, structured = null) {");
  assert(start > 0, "saveAnswer is gone");
  const saveAnswer = source.slice(start, source.indexOf("\n}\n", start));

  assert.match(
    saveAnswer,
    /field: question\.field/,
    "saveAnswer builds an entry without its field; anything scanning for it will miss these"
  );

  const makeStart = source.indexOf("function makeAnswerEntry(question, value, source) {");
  const makeAnswerEntry = source.slice(makeStart, source.indexOf("\n}\n", makeStart));
  assert.match(makeAnswerEntry, /field: question\.field/);
});
