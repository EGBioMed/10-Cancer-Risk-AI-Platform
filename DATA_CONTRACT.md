# EG BioMed Assessment Data Contract

Status: Transitional frontend contract frozen; canonical on-premises contract remains the migration target

Contract version: `assessment-submission/1.1.0`

Questionnaire version: `questionnaire/2026-08-19-v19.5-phase1`

Feature schema version: `model-features/1.0.0`

## 1. Purpose

This document defines the data boundaries shared by the browser, on-premises API,
database, model service, report worker, and the temporary Power Automate adapter.

The production source of truth is the original questionnaire answer set. Model
features are derived server-side from those answers and must never be accepted as
authoritative merely because the browser supplied them.

The machine-readable files are:

- `contracts/v1/assessment-submission.schema.json`
- `contracts/v1/questionnaire-manifest.json` (deprecated stale stub as of 2026-08-20 -- see the file itself; use `answer-code-manifest.json` below instead)
- `contracts/v1/model-feature-manifest.json`
- `contracts/v1/answer-code-manifest.json`
- `contracts/v1/answer-to-feature-mapping.json`
- `contracts/vnext/questionnaire-manifest.json`
- `contracts/vnext/model-feature-extension-candidates.json`
- `contracts/vnext/high-risk-rule-input-v19.4.json`
- `contracts/power-automate/transitional-submission.schema.json`
- `contracts/power-automate/transitional-field-manifest.json`

## 2. Data classes and access boundaries

| Data class | Examples | Storage boundary | Allowed consumers |
|---|---|---|---|
| Contact data | Email | Restricted contact store | Delivery worker and authorized privacy administrators |
| Health assessment data | Age, lifestyle, history, symptoms, answers | Research/assessment store, keyed by server-generated ID | Assessment API and authorized research users |
| Derived model data | Model features, feature hash, inference result | Feature and inference store | Feature service, model service, audit users |
| Operational metadata | Submission status, timestamps, versions, retry count | Operational store | API, worker, operations staff |
| Audit metadata | Actor, action, record ID, outcome | Append-only audit store | Authorized security and compliance staff |

Rules:

1. Email must not appear in health-answer, feature, inference, research-export, or
   model-training records.
2. Contact and assessment records are linked only by the server-generated
   `assessment_id`.
3. Logs must not contain Email, full answers, feature vectors, webhook signatures,
   API keys, or report contents.
4. Browser-generated timestamps and locale are context only. The server creates the
   authoritative ID and receipt timestamp.
5. Database roles for contact delivery and research access must be separate.

## 3. Canonical browser-to-API contract

Endpoint target: `POST /api/v1/assessments`

The browser sends only:

- `contract_version`
- `questionnaire_version`
- `answer_code_schema_version`
- `consent`
- `locale`
- `answers`
- `contact.email`
- optional non-identifying `client_context`

It must not send authoritative `record_id`, age, BMI, model features, risk scores,
or model versions. Birth year, height, and weight remain original question answers;
the server validates them and derives age and BMI.

Each answer uses a stable `question_id` and a typed `value`. Display text,
translated labels, and question wording are not canonical values and should not be
used for feature mapping.

`answers` excludes `consent_acknowledgement` and `email`. Consent is represented by
the versioned `consent` object, and Email is represented only by `contact.email`.

`answers` also excludes `race` (`excludeFromCanonicalContract: true` in `app.js`,
enforced by a `test-questionnaire-ui.js` assertion). The question is still asked
and its raw answer is retained in the transitional `rows` array for research
reference, but it never reaches `answer_code_rows`, the model feature pipeline, or
any risk-scoring input -- self-reported race is not used as a model feature or
rule-engine input in this system.

`country` (added 2026-09-04, `questionnaire/2026-09-04-v19.6-phase1`) is treated
the opposite way from `race`: it is a normal canonical question (no
`excludeFromCanonicalContract`), so it reaches `answer_code_rows` like any other
demographic field, and is also copied into `excel_row.country` for downstream
consumers. Like `race`, it is not used as an AI model feature or rule-engine
input -- adding a feature to the trained model or rule engine is a separate,
much larger change than adding a question here. It exists so a submission
records which of Taiwan / Hong Kong / China / the US / Japan / Canada /
Malaysia the respondent is answering from; using it to localize report content
(e.g. which population's incidence rates to calibrate against, or which
country's screening-program guidance to cite) is a follow-up for the
report-generation system, not something this repo does today.

Example:

```json
{
  "contract_version": "assessment-submission/1.1.0",
  "questionnaire_version": "questionnaire/2026-08-19-v19.5-phase1",
  "answer_code_schema_version": "question-answer-codes/1.0.0",
  "consent": {
    "consent_version": "consent/2026-08-05",
    "accepted_at": "2026-08-05T03:00:00.000Z",
    "accepted_item_ids": ["data_use", "model_limitations", "non_medical_use"]
  },
  "locale": "zh-Hant",
  "answers": [
    { "question_id": "birth_year", "status": "answered", "value": 1980 },
    { "question_id": "sex", "status": "answered", "value": "female" },
    { "question_id": "symptoms_general", "status": "answered", "value": ["symptom_fatigue"] }
  ],
  "contact": { "email": "person@example.com" },
  "client_context": { "timezone": "Asia/Taipei" }
}
```

The API validates the JSON Schema plus domain rules that JSON Schema cannot fully
express, including duplicate question IDs, conditional questions, mutually
exclusive `none` options, complete consent, and cross-answer contradictions.

## 4. Canonical API receipt

After the assessment and contact rows are committed, the API returns:

```json
{
  "assessment_id": "0191e5d8-2b0a-7e21-a40d-05ec3b0dd951",
  "status": "received",
  "received_at": "2026-08-05T03:00:01.225Z"
}
```

`assessment_id` is generated by the server as UUIDv7 (preferred) or UUIDv4. The
current browser value `WEB-${Date.now()}` is a legacy identifier and must not be
used as the production primary key.

## 5. Server-side derived records

The server derives and stores four separate records after validating answers:

### 5.1 Feature snapshot

- `assessment_id`
- `feature_schema_version`
- `mapping_version`
- ordered feature values
- `input_hash`
- `created_at`

The current legacy model has 71 ordered fields. Their order is fixed in
`model-feature-manifest.json`. The feature service, not the browser, owns mapping,
unit conversion, missing-value encoding, and contradiction handling.

Special values such as `-1` are legacy model encodings and are not interchangeable
with SQL `NULL`. Their meaning must be defined per feature before changing them.

### 5.2 Symptom research snapshot

The vNext questionnaire contains 84 binary symptom fields across 13 body-system
groups. Selected symptoms are encoded as `1`; explicitly unselected symptoms are
`0`; unknown or inapplicable categories are `null` in the transitional adapter and
must retain distinct answer statuses in the production contract.

These fields are research inputs and are not part of the current 71-field model
unless a future feature schema version explicitly promotes them.

The v19.5 phase-1 questionnaire also emits a separate 30-field `rule_input_row`:
7 direct questionnaire inputs, 2 new parent symptoms, 9 conditional
course/duration_band/site fields (added 2026-08-19 for lymphadenopathy,
head/neck/nasal lump, breast lump, and testicular lump -- see
`contracts/vnext/high-risk-rule-input-v19.4.json` for the earlier v19.4
fields; this later batch is not yet documented in a companion vnext file),
9 conditional repeat-count fields, and 3 conditional interval fields. This
row is stored for rule-engine alignment and research export, but is not
sent to the current `/predict` model. Seven repeat-count fields (and the
interval field paired with one of them) were removed 2026-08-13 after a
literature review found insufficient evidence for a repeat-count-based
rule (次數間隔追問欄位_文獻實證與存廢建議_20260812.docx); the parent yes/no
symptom questions were not affected.

### 5.3 Research-only snapshot

Current research-only feature:

- `processed_meat` (binary)

Research fields cannot be added to a deployed model request until a new model and
feature schema version are approved together.

### 5.4 vNext feature-gap candidates

The source literature workbook currently identifies 32 additional candidate
fields by light-orange fill in column A of `平台因子缺口分析_建議新增`. They are
catalogued in `contracts/vnext/model-feature-extension-candidates.json`.

These fields are not part of `model-features/1.0.0` or the deployed model request.
Questionnaire collection has started in the transitional payload: symptom options
are stored in `symptom_feature_row`, clinician-confirmed history candidates in
`vnext_feature_row`, and recurrence/duration in `vnext_feature_metadata`. Six
candidates overlap existing concepts and still require an explicit
replace/split/derive decision before the model input shape can be frozen. If every
highlighted candidate becomes one independent model column, the provisional
candidate count would increase from 120 to 152; this is not a committed production
feature count.

### 5.5 Inference run

Every model call records:

- `assessment_id`
- `feature_schema_version`
- `mapping_version`
- `model_version`
- `threshold_version`
- `input_hash`
- response status and latency
- structured model output
- `created_at`

Reports consume a stored inference run. They must not independently recalculate or
reinterpret model output.

## 6. Versioning rules

Versions are immutable strings stored with every assessment.

| Version | Changes when |
|---|---|
| `contract_version` | Transport shape or required semantics change |
| `questionnaire_version` | Question IDs, options, conditions, or wording change materially |
| `consent_version` | Consent or privacy text changes |
| `feature_schema_version` | Feature names, order, types, or missing encodings change |
| `mapping_version` | Answer-to-feature transformation changes without changing feature shape |
| `model_version` | Deployed model artifact changes |
| `threshold_version` | Risk classification thresholds change |
| `report_template_version` | Report interpretation or layout changes |

Never update historical rows in place to make them look as though they used a new
questionnaire, mapping, or model version. Reprocessing creates a new feature
snapshot or inference run linked to the original answers.

## 7. Validation rules requiring application code

At minimum, the API must enforce:

- exactly one answer per `question_id`
- no consent or Email value inside the general answer array
- all required and applicable questions are answered
- non-applicable questions use `not_applicable`, not fabricated values
- multi-select `none` is mutually exclusive with positive selections
- birth year produces age between 0 and 120 at the server receipt date
- height is 100-250 cm, weight is 20-300 kg, and derived BMI is 10-100
- female-only answers agree with the sex path used by the current questionnaire
- smoking quit status is accepted only when smoking history is positive
- cancer types are accepted only when personal/family cancer history is positive
- Email is syntactically valid and stored only in the contact boundary
- request size, array length, and string length limits are enforced

Unknown questions or option codes are rejected for the declared questionnaire
version. They are not silently ignored.

## 8. Current PoC compatibility contract

The existing `/api/submit` payload remains temporarily supported during migration:

- `rows`
- `consent_record`
- `answer_code_rows`
- `optimized_feature_columns`
- `optimized_feature_row`
- `ai_api_feature_row`
- `symptom_feature_columns`
- `symptom_feature_row`
- `symptom_answers`
- `vnext_feature_columns`
- `vnext_feature_row`
- `vnext_feature_metadata`
- `research_feature_columns`
- `research_feature_row`
- `rule_input_columns`
- `rule_input_row`
- `excel_row`
- `contact_row`（僅含 `record_id`、`full_name`、Email 與報告寄送欄位；與醫療／研究資料分開儲存。另有三個只在特定入口出現的直接識別欄位：`medical_record_number`、`hospital`（研究收案入口，v19.17）與 `national_id`（身分證／居留證／護照號碼，2026-11-30，僅機構設定 `collectNationalId` 的入口）。三者都由伺服器依入口決定可否出現，其他入口送來一律 422）
- `data_quality`

These are adapter fields, not the future browser contract. During the transition:

- Power Automate model HTTP uses `ai_api_feature_row`.
- Research Excel uses `excel_row` and must not contain Email.
- Restricted contact storage uses `contact_row`; `full_name`, Email and the entrance-gated direct identifiers (`medical_record_number`, `hospital`, `national_id`) must never appear in the research row or model input.
- `optimized_feature_row` is retained for compatibility and audit comparison only.
- `answer_code_rows` is the language-neutral source for the future backend mapping
  service. It contains all 77 canonical question IDs in frozen order, including
  explicit `unknown` and `not_applicable` statuses.
- `rows` remains temporarily available for Power Automate display/report
  compatibility and must not be used as the future feature-mapping source.

The on-premises API will initially dual-build the legacy adapter from canonical
answers. After database/model/report parity is verified, Power Automate and Excel
adapter fields can be retired without changing the browser contract.

### 8.1 Frozen transitional boundary

Until the canonical `/api/v1/assessments` migration is complete, `/api/submit`
accepts exactly the payload defined by:

- `contracts/power-automate/transitional-submission.schema.json`
- `contracts/power-automate/transitional-field-manifest.json`

The server rejects unknown root properties, missing required payload members,
version mismatches, reordered field lists, row/column shape mismatches, and Email
leakage into `rows` or `excel_row`. The frozen ordered vector counts are:

| Vector | Frozen count |
|---|---:|
| `optimized_feature_columns` | 71 |
| `symptom_feature_columns` | 84 |
| `vnext_feature_columns` | 33 |
| `research_feature_columns` | 1 |
| `rule_input_columns` | 30 |

Any change to names, order, types, missing-value semantics, or conditional meaning
requires a deliberate version change plus synchronized updates to the app, schema,
field manifest, Power Automate Parse JSON action, Office Script/Excel headers, and
contract tests. Adding a field without changing the declared version is invalid.

### 8.2 Stable answer codes and backend mapping

`contracts/v1/answer-code-manifest.json` freezes every question ID, answer type,
option code, and bilingual display label. Display labels are never canonical data
values. Symptom options reuse their symptom feature names; common values use
`yes`, `no`, `none`, and `unknown`; other choices use stable question-scoped codes.

`contracts/v1/answer-to-feature-mapping.json` defines the complete ordered mapping
from coded answers to all 71 fields in `model-features/1.0.0`. It also identifies
legacy missing-value behavior and fields that require model-owner review. The
frontend still generates the legacy feature vectors for compatibility, but the
future backend implementation must reproduce this mapping and pass parity tests
before becoming authoritative.

## 9. Known contract issues to resolve before production

1. The browser currently creates model features and `WEB-${Date.now()}` IDs.
2. Missing flags for anxiety, coffee, tea, and high-fat food currently mix
   "not selected" with "missing" semantics; they must be confirmed against model
   training definitions.
3. Removed pregnancy-count and birth-count questions leave legacy features encoded
   with `-1`; model-owner approval is required before changing this behavior.
4. `diagnosis`, `score`, and `data_source` mix operational/storage values with model
   features; the model API contract must confirm whether they are truly required.
5. The compatibility feature adapter still uses Chinese labels internally. The
   new `answer_code_rows` boundary no longer does; backend mapping must consume the
   coded rows and the versioned mapping specification, not the legacy labels.
6. README and Power Automate documentation describe older payload behavior and must
   be updated as each migration stage is completed.

## 10. Contract verification

Run this before every deployment:

```bash
npm test
```

The tests verify the accepted v19.5 phase-1 payload and rejection of field-order
drift, missing vector fields, identifier leakage, and unversioned questionnaire
changes. A production CI pipeline should make this command a required check.

## 11. v19.15: chronic follow-up and research-intake entrances (2026-11-19)

There is one submission contract for every entrance. (A separate research-intake
contract, `intake-submission/1.0.0` with its own Power Automate flow, existed on
main from 2026-11-18 and was removed before it was ever configured in
production.)

Changes against v19.14:

- `questionnaire_version` is `questionnaire/2026-11-19-v19.15-phase1`.
- `answer_code_rows` has 122 rows (was 91): 30 chronic follow-up cells
  (`chronic_care_<key>`, `chronic_last_episode_<key>`) and
  `staff_diagnosis_basis`. The staff diagnosis itself (`staff_diagnosis`) is
  free text and is listed in the manifest as `answer_type: "free_text"`, never
  in `answer_code_rows`.
- `rows` may hold up to 150 answers (was 100).
- No feature row changes: `ai_api_feature_row` and every other vector are
  exactly as in v19.14.

A research-intake entrance is an `INSTITUTION_REPORT_RECIPIENTS` entry with
`"staffDiagnosis": true` (see `ACCESS_GATE.md`). For a session from such an
entrance the server requires `staff_diagnosis_basis` answered and a non-empty
`staff_diagnosis` row of at most 200 characters; from every other entrance it
requires `staff_diagnosis_basis` to be `not_applicable` and no staff row.
Either mismatch is a 422 before anything is stored or forwarded.

The Power Automate trigger schemas (`contracts/power-automate/deployed-flow-trigger*.schema.json`)
accepted both the v19.15 and the v19.14 questionnaire version at the time (see
§12 for the current pair), so they could be
re-pasted into the flows before the site was deployed; and their `rows` limit is
150.

## 12. v19.16: what the "other" disease is (2026-11-19)

Ticking "其他慢性疾病" (chronic_conditions) or "其他癌種" (personal_cancer_types)
now asks which disease it is.

- `questionnaire_version` is `questionnaire/2026-11-19-v19.16-phase1`.
- Two free-text questions, at most 50 characters each, listed in the manifest
  as `answer_type: "free_text"` and travelling only in `rows`:
  `chronic_other_name` and `personal_cancer_other_name`.
- `answer_code_rows` has 124 rows (was 122): `personal_cancer_other_care` and
  `personal_cancer_other_last_episode`, with the same options as the chronic
  follow-up cells. The other chronic disease keeps its row in the chronic
  follow-up table (`chronic_care_other_unclassified`,
  `chronic_last_episode_other_unclassified`).
- No feature row changes: `ai_api_feature_row` and every other vector are
  exactly as in v19.15.

The Power Automate trigger schemas accept both v19.16 and v19.15, so they can be
re-pasted into the flows before the site is deployed. **Paste
`deployed-flow-trigger.schema.json` into flow A (institution line) and
`deployed-flow-trigger-public.schema.json` into flow B (free line)** -- on
2026-11-19 the public one ended up in flow A and every institution submission
was refused with `TriggerInputSchemaMismatch` until it was swapped back.

## 13. v19.17: the staff page asks for identity, not a diagnosis (2026-11-23)

At a research-intake entrance the research staff's page now asks for the
participant's name, medical record number and hospital. The diagnosis is filled
in later from the medical record, outside the form.

- `questionnaire_version` is `questionnaire/2026-11-23-v19.17-phase1`.
- `staff_diagnosis` (free text) and `staff_diagnosis_basis` (coded) are gone:
  `answer_code_rows` has 123 rows (was 124), and neither question can appear in
  `rows`.
- `contact_row` may carry two more keys, `medical_record_number` (at most 30
  characters) and `hospital` (at most 50). They are present only for a
  research-intake entrance (`"staffDiagnosis": true`); the server requires both
  there and refuses them from every other entrance with a 422. They never
  appear in `rows`, `answer_code_rows` or any feature row.
- At a research-intake entrance the participant's name comes from the staff
  page (`staff_patient_name`); everywhere else from `full_name` as before.
- `/api/session/delivery` returns `research_intake: true` for a research-intake
  entrance (v19.15-v19.16 returned `staff_diagnosis: true`).
- No feature row changes.

Whether the flow writes `medical_record_number` and `hospital` into the research
Excel depends on the flow's own mapping; check it with a Compose action.

The Power Automate trigger schemas accept both v19.17 and v19.16; re-paste them
before the site is deployed (flow A: `deployed-flow-trigger.schema.json`, flow
B: `deployed-flow-trigger-public.schema.json`).

## 14. v19.19: the clinician review of head-and-neck and male reproductive factors (2026-12-01)

Two clinicians reviewed the factor-and-symptom overview and named what was
missing. Everything they asked for that does not need a consent or IRB change
is in this version.

> **Why v19.19 and not v19.18.** This work was written against v19.17 and
> called itself v19.18. While it waited, a different change shipped under
> that number — `questionnaire/2026-11-30-v19.18-phase1`, the identity
> document number and the two added country options — and rows carrying it
> are already stored. Reusing the name for a second, larger field set would
> leave no way to tell from a stored row which questions it was answering.
> So the merged result is v19.19, and it contains both.

- `questionnaire_version` is `questionnaire/2026-12-01-v19.19-phase1`.
- `answer_code_rows` has **129** rows (was 123): six new questions.
- `symptom_feature_row` has **91** columns (was 84): the nasopharyngeal cluster
  (`symptom_epistaxis`, `symptom_blood_streaked_nasal_discharge`,
  `symptom_unilateral_aural_fullness_or_hearing_loss`, `symptom_tinnitus`,
  `symptom_diplopia`, `symptom_unilateral_facial_numbness`) and
  `symptom_aspiration_on_liquids`.
- `rule_input_row` has **36** columns (was 30): `symptom_diarrhea`,
  `symptom_stool_frequency_increased`, `symptom_bowel_urgency`,
  `nasal_polyp_untreated`, `family_cancer_history_lung_sibling`,
  `family_cancer_history_liver_mother`.
- `ai_api_feature_row` and `optimized_feature_row` are **unchanged at 71**, and
  `vnext_feature_row` is unchanged at 33. Nothing here reaches the model.
- `cancerOptions` gains 鼻咽癌, 卵巢癌 and 食道癌, **appended after 其他癌種**.
  `answer-codes.js` derives `option_NN` from `indexOf`, so inserting them beside
  the other cancers would have renumbered every code after them and changed what
  stored rows mean. Display order is the price of code stability; a test pins
  the positions.

Why the three bowel symptoms are rule inputs rather than group options: an
entry in a symptom group's `options` becomes a symptom feature column, and an
entry in `extraOptions` does not. The rule layer asked for 排便急迫感, 排便次數增加
and 腹瀉 separately (B-76, B-77, B-79-B-81); the model did not. They are shown
as checkboxes in the bowel group and stored as rule inputs, the arrangement
便秘 and 乳房疼痛 already use.

Two of the new questions are conditional and relationship-specific:
`family_lung_relatives` and `family_liver_relatives` appear only when 肺癌 or
肝癌 was reported in the family. B-89 is a **sibling's** lung cancer and B-90 a
**mother's** liver cancer, so a relative cannot be read off a general "which
relatives had cancer" question — that would pair the wrong relative with the
wrong cancer. When the cancer was not reported the column is `null`, not `0`.

`nasal_polyp_untreated` has three states on purpose: untreated is `1`, treated
is `0`, 不確定 is `null`. Rule B-87 scores an untreated polyp, so a treated one
is evidence the rule does not fire rather than missing evidence.

Not in this version, and why: 性病史、HIV、梅毒、性經驗 and 男性荷爾蒙用藥 were
also asked for. They are special-category personal data, the consent notice
does not mention collecting anything about sexual history, and the IRB
submission would need changing first. HPV has the strongest evidence of the
group and serves head-and-neck cancer rather than prostate.

The Power Automate trigger schemas accept both v19.19 and
`v19.18-phase1`; **re-paste them before the site is deployed** (flow A:
`deployed-flow-trigger.schema.json`, flow B:
`deployed-flow-trigger-public.schema.json`). The order is not a preference:
the deployed trigger pins `questionnaire_version` to an enum, so a site
sending v19.19 at a Flow that has not been re-pasted is refused at the
trigger — every submission, silently, and looking exactly like "nobody has
filled it in today". Pasting first is safe in the other direction, because
the new schema still accepts what the current site sends.
