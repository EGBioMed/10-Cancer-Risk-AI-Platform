const fieldManifest = require("../contracts/power-automate/transitional-field-manifest.json");
const answerCodeManifest = require("../contracts/v1/answer-code-manifest.json");

const EXPECTED_VERSIONS = Object.freeze({
  contract_version: "assessment-submission/1.2.0",
  questionnaire_version: "questionnaire/2026-11-30-v19.18-phase1",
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

const ROOT_FIELDS = new Set([
  ...Object.keys(EXPECTED_VERSIONS),
  "submitted_at", "full_name", "email", "language", "report_language", "consent_record",
  "answer_code_rows", "rows",
  "optimized_feature_columns", "optimized_feature_row", "ai_api_feature_row",
  "symptom_feature_columns", "symptom_feature_row", "symptom_answers",
  "vnext_feature_columns", "vnext_feature_row", "vnext_feature_metadata",
  "research_feature_columns", "research_feature_row", "rule_input_columns",
  "rule_input_row", "excel_row", "contact_row", "data_quality"
]);

const VECTOR_DEFINITIONS = [
  ["optimized_feature_columns", "optimized_feature_row"],
  ["optimized_feature_columns", "ai_api_feature_row"],
  ["symptom_feature_columns", "symptom_feature_row"],
  ["vnext_feature_columns", "vnext_feature_row"],
  ["research_feature_columns", "research_feature_row"],
  ["rule_input_columns", "rule_input_row"]
];

function isPlainObject(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function sameOrderedValues(actual, expected) {
  return Array.isArray(actual)
    && actual.length === expected.length
    && actual.every((value, index) => value === expected[index]);
}

function sameKeys(actual, expected) {
  if (!isPlainObject(actual)) return false;
  const keys = Object.keys(actual);
  return keys.length === expected.length && expected.every((key) => keys.includes(key));
}

// 必須與 app.js 的同名常數一致（test-contract.js 會比對兩份）。這些欄位不是模型特徵，
// 但必須待在 ai_api_feature_row 裡，因為 Power Automate 的 HTTP action 把該物件原封不動
// 當 API body 送出。少了這個豁免，71 欄的 columns 對不上 72 個鍵，整批送件會被判
// row_shape_mismatch——2026-09-07 前端與後端就是同時壞在這一點上。
const AI_API_REPORT_ONLY_FIELDS = ["country", "symptoms", "personal_cancer_types"];

// 允許但不強制：舊分頁還握著上一版 app.js 時，強制會讓那些送件全數被拒，
// 而缺 country 只會讓報告退回台灣基準並在報告上明寫分母，缺 symptoms 只會讓規則層
// 回到 2026-09-08 之前的狀態（一律印「未觸發」），兩者都比擋掉送件溫和得多。
function sameKeysAllowingExtras(actual, expected, allowedExtras) {
  if (!isPlainObject(actual)) return false;
  const keys = Object.keys(actual);
  return expected.every((key) => keys.includes(key))
    && keys.every((key) => expected.includes(key) || allowedExtras.includes(key));
}

function validateTransitionalSubmission(submission) {
  const errors = [];
  const add = (path, code, message) => errors.push({ path, code, message });

  if (!isPlainObject(submission)) {
    return [{ path: "$", code: "invalid_type", message: "Submission must be an object." }];
  }

  for (const key of Object.keys(submission)) {
    if (!ROOT_FIELDS.has(key)) add(`$.${key}`, "unknown_property", "Property is not part of the frozen contract.");
  }
  for (const key of ROOT_FIELDS) {
    if (!(key in submission)) add(`$.${key}`, "required", "Required property is missing.");
  }
  for (const [key, expected] of Object.entries(EXPECTED_VERSIONS)) {
    if (submission[key] !== expected) add(`$.${key}`, "version_mismatch", `Expected ${expected}.`);
  }

  if (!Number.isFinite(Date.parse(submission.submitted_at))) {
    add("$.submitted_at", "invalid_datetime", "submitted_at must be an ISO date-time string.");
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(submission.email || ""))) {
    add("$.email", "invalid_email", "A valid report email is required.");
  }
  if (typeof submission.full_name !== "string"
      || !submission.full_name.trim()
      || submission.full_name.length > 100
      || /[<>\u0000-\u001f\u007f]/u.test(submission.full_name)) {
    add("$.full_name", "invalid_name", "A valid participant name is required.");
  }
  if (!["zh", "en"].includes(submission.language)) {
    add("$.language", "invalid_enum", "language must be zh or en.");
  }
  if (!["zh-Hant", "en"].includes(submission.report_language)) {
    add("$.report_language", "invalid_enum", "report_language must be zh-Hant or en.");
  }

  const consent = submission.consent_record;
  const requiredConsentItems = ["data_use", "model_limitations", "non_medical_use"];
  if (!isPlainObject(consent)
      || !sameKeys(consent, ["consent_version", "accepted_at", "accepted_item_ids"])) {
    add("$.consent_record", "invalid_type", "consent_record does not match the frozen contract.");
  } else {
    if (consent.consent_version !== EXPECTED_VERSIONS.consent_version) {
      add("$.consent_record.consent_version", "version_mismatch", "Consent version does not match the submission.");
    }
    if (!Number.isFinite(Date.parse(consent.accepted_at))) {
      add("$.consent_record.accepted_at", "invalid_datetime", "Consent acceptance time is invalid.");
    }
    if (!Array.isArray(consent.accepted_item_ids)
        || consent.accepted_item_ids.length !== requiredConsentItems.length
        || new Set(consent.accepted_item_ids).size !== requiredConsentItems.length
        || requiredConsentItems.some((item) => !consent.accepted_item_ids.includes(item))) {
      add("$.consent_record.accepted_item_ids", "incomplete_consent", "All three consent item IDs are required.");
    }
  }

  checkAnswerCodeRows(submission.answer_code_rows, answerCodeManifest, add);

  for (const [columnsName, rowName] of VECTOR_DEFINITIONS) {
    const expected = fieldManifest[columnsName];
    if (!sameOrderedValues(submission[columnsName], expected)) {
      add(`$.${columnsName}`, "column_order_mismatch", `Expected the frozen ${expected.length}-column order.`);
    }
    const allowedExtras = rowName === "ai_api_feature_row" ? AI_API_REPORT_ONLY_FIELDS : [];
    if (!sameKeysAllowingExtras(submission[rowName], expected, allowedExtras)) {
      add(`$.${rowName}`, "row_shape_mismatch", allowedExtras.length
        ? `Row keys must match ${columnsName}, optionally plus ${allowedExtras.join(", ")}.`
        : `Row keys must exactly match ${columnsName}.`);
    }
  }

  if (!Array.isArray(submission.rows) || submission.rows.length < 1 || submission.rows.length > 150) {
    // 150 since v19.15 (2026-11-19): the chronic follow-up table adds up to 30
    // answers and the staff page 2, which can take a full questionnaire past
    // the old 100. v19.16 adds at most 4 more (the "other" disease names and
    // the other cancer's two follow-ups), still well inside 150.
    add("$.rows", "invalid_array", "rows must contain between 1 and 150 answers.");
  } else {
    const ids = new Set();
    submission.rows.forEach((row, index) => {
      if (!isPlainObject(row)) {
        add(`$.rows[${index}]`, "invalid_type", "Answer row must be an object.");
        return;
      }
      for (const key of ["submitted_at", "question_id", "question_text", "answer"]) {
        if (!(key in row)) add(`$.rows[${index}].${key}`, "required", "Answer property is missing.");
      }
      if (row.email != null) add(`$.rows[${index}].email`, "identifier_leak", "Email is not allowed in answer rows.");
      if (row.full_name != null || row.question_id === "full_name") add(`$.rows[${index}].full_name`, "identifier_leak", "Participant name is not allowed in answer rows.");
      if (ids.has(row.question_id)) add(`$.rows[${index}].question_id`, "duplicate", "question_id must be unique.");
      ids.add(row.question_id);
    });
  }

  if (!Array.isArray(submission.symptom_answers) || submission.symptom_answers.length !== 13) {
    add("$.symptom_answers", "invalid_array", "Exactly 13 symptom category summaries are required.");
  }
  if (!isPlainObject(submission.vnext_feature_metadata)
      || !sameKeys(submission.vnext_feature_metadata, fieldManifest.vnext_feature_metadata_columns)) {
    add("$.vnext_feature_metadata", "row_shape_mismatch", "vNext metadata keys do not match the frozen contract.");
  }
  if (!isPlainObject(submission.excel_row)) {
    add("$.excel_row", "invalid_type", "excel_row must be an object.");
  } else {
    if ("email" in submission.excel_row) add("$.excel_row.email", "identifier_leak", "Email is not allowed in the research row.");
    if ("full_name" in submission.excel_row) add("$.excel_row.full_name", "identifier_leak", "Participant name is not allowed in the research row.");
    const requiredExcelColumns = [
      ...fieldManifest.optimized_feature_columns,
      ...fieldManifest.symptom_feature_columns,
      ...fieldManifest.vnext_feature_columns,
      ...fieldManifest.rule_input_columns
    ];
    for (const key of new Set(requiredExcelColumns)) {
      if (!(key in submission.excel_row)) add(`$.excel_row.${key}`, "required", "Frozen research column is missing.");
    }
  }

  if (!isPlainObject(submission.contact_row)) {
    add("$.contact_row", "invalid_type", "contact_row must be an object.");
  } else {
    const contactKeys = ["record_id", "full_name", "email", "submitted_at", "language", "report_language"];
    // Three extras, each allowed here and gated at the entrance, not the page:
    // the research staff's medical record number and hospital (v19.17,
    // researchIdentifierProblems) and the identity document number
    // (2026-11-30, nationalIdProblems) -- both in lib/report-recipients.js.
    // Allowed here is not accepted anywhere: a submission carrying one from an
    // entrance that never asked for it is refused with a 422 by server.js.
    if (!sameKeysAllowingExtras(submission.contact_row, contactKeys, ["medical_record_number", "hospital", "national_id"])) add("$.contact_row", "row_shape_mismatch", "Contact row keys do not match the frozen contract.");
    if (submission.contact_row.full_name !== submission.full_name) add("$.contact_row.full_name", "value_mismatch", "Contact name must match the participant name.");
    if (submission.contact_row.email !== submission.email) add("$.contact_row.email", "value_mismatch", "Contact email must match the report email.");
    if (submission.contact_row.record_id !== submission.optimized_feature_row?.record_id) add("$.contact_row.record_id", "value_mismatch", "Contact and assessment record IDs must match.");
  }

  if (!isPlainObject(submission.data_quality)
      || !Array.isArray(submission.data_quality.missing_columns)
      || !Array.isArray(submission.data_quality.contradiction_warnings)) {
    add("$.data_quality", "invalid_type", "data_quality must contain both warning arrays.");
  }

  return errors;
}

// Compatibility boundary for browser tabs that were opened before direct
// contact fields were split from research answers. Keep the strict validator
// strict, but remove legacy duplicate identifiers before validating or
// persisting an HTTP submission. The canonical root/contact values remain.
function sanitizeLegacyDirectIdentifiers(submission) {
  if (!isPlainObject(submission)) return submission;

  const sanitized = { ...submission };
  if (Array.isArray(submission.rows)) {
    sanitized.rows = submission.rows
      .filter((row) => isPlainObject(row) && !["full_name", "email", "staff_patient_name", "staff_medical_record_number", "staff_hospital"].includes(row.question_id))
      .map((row) => {
        const deidentifiedRow = { ...row };
        delete deidentifiedRow.full_name;
        delete deidentifiedRow.email;
        return deidentifiedRow;
      });
  }
  if (isPlainObject(submission.excel_row)) {
    sanitized.excel_row = { ...submission.excel_row };
    delete sanitized.excel_row.full_name;
    delete sanitized.excel_row.email;
  }
  return sanitized;
}

// The coded-answer rows checked against the answer-code manifest. Free-text
// questions (answer_type "free_text") are listed in the manifest but never
// have a coded row.
function checkAnswerCodeRows(answerCodeRows, manifest, add) {
  const canonicalQuestions = manifest.questions.filter(
    (question) => question.answer_type !== "free_text"
      && !["consent_acknowledgement", "email"].includes(question.question_id)
  );
  if (!Array.isArray(answerCodeRows)
      || answerCodeRows.length !== canonicalQuestions.length) {
    add("$.answer_code_rows", "invalid_array", `Exactly ${canonicalQuestions.length} coded answer rows are required.`);
  } else {
    answerCodeRows.forEach((row, index) => {
      const definition = canonicalQuestions[index];
      const path = `$.answer_code_rows[${index}]`;
      if (!isPlainObject(row) || !sameKeys(row, ["question_id", "status", "value"])) {
        add(path, "row_shape_mismatch", "Coded answer row must contain question_id, status, and value only.");
        return;
      }
      if (row.question_id !== definition.question_id) {
        add(`${path}.question_id`, "question_order_mismatch", `Expected ${definition.question_id}.`);
      }
      if (!["answered", "unknown", "not_applicable"].includes(row.status)) {
        add(`${path}.status`, "invalid_enum", "Unsupported answer status.");
        return;
      }
      if (row.status !== "answered") {
        if (row.value !== null) add(`${path}.value`, "invalid_missing_value", "Unknown and not-applicable answers must use null.");
        return;
      }

      if (definition.answer_type === "number") {
        if (typeof row.value !== "number" || !Number.isFinite(row.value)) {
          add(`${path}.value`, "invalid_type", "Answered number value must be numeric.");
        } else if (definition.number_constraints) {
          const constraints = definition.number_constraints;
          if (row.value < constraints.minimum || row.value > constraints.maximum
              || (constraints.integer && !Number.isInteger(row.value))) {
            add(`${path}.value`, "out_of_range", "Number value violates the frozen constraints.");
          }
        }
        return;
      }
      if (definition.answer_type === "string") {
        if (typeof row.value !== "string" || row.value.length > 1000) {
          add(`${path}.value`, "invalid_type", "Answered string value must be a bounded string.");
        }
        return;
      }

      const allowedCodes = new Set((definition.options || []).map((option) => option.code));
      if (definition.answer_type === "code") {
        if (typeof row.value !== "string" || !allowedCodes.has(row.value) || row.value === "unknown") {
          add(`${path}.value`, "invalid_option_code", "Single-choice answer code is not allowed.");
        }
        return;
      }
      if (!Array.isArray(row.value) || row.value.length < 1 || new Set(row.value).size !== row.value.length
          || row.value.some((code) => !allowedCodes.has(code) || code === "unknown")) {
        add(`${path}.value`, "invalid_option_code", "Multi-choice answer codes are invalid.");
      } else if (row.value.includes("none") && row.value.length > 1) {
        add(`${path}.value`, "exclusive_none", "none cannot be combined with positive option codes.");
      }
    });
  }
}

module.exports = {
  AI_API_REPORT_ONLY_FIELDS,
  EXPECTED_VERSIONS,
  answerCodeManifest,
  checkAnswerCodeRows,
  fieldManifest,
  sanitizeLegacyDirectIdentifiers,
  validateTransitionalSubmission
};
