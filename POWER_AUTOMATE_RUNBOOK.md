# Power Automate Runbook

## vNext symptom questionnaire transition

Questionnaire version `questionnaire/2026-08-05-v19.4-phase1` adds structured
collection for the 32 literature-derived candidate fields while keeping the
deployed model request backward compatible.

### Parse JSON

Update both the HTTP trigger schema and Parse JSON schema from:

`contracts/power-automate/transitional-submission.schema.json`

The new payload members are:

- `answer_code_schema_version`
- `consent_record`
- `answer_code_rows`
- `vnext_feature_schema_version`
- `vnext_mapping_version`
- `vnext_feature_columns`
- `vnext_feature_row`
- `vnext_feature_metadata`
- `rule_input_columns`
- `rule_input_row`

The exact ordered field lists are frozen in:

`contracts/power-automate/transitional-field-manifest.json`

### Research Excel

Continue passing the complete research row to the Office Script:

```text
string(body('Parse_JSON')?['excel_row'])
```

The table must contain columns for the new symptom and vNext fields before event
testing. The existing header-driven Office Script will place values by matching
the JSON key to the Excel header. Missing or `null` values should be written as a
blank cell, not zero.

### Current model HTTP

Keep the current HTTP body as:

```text
body('Parse_JSON')?['ai_api_feature_row']
```

Do not use `excel_row`, `symptom_feature_row`, or `vnext_feature_row` as the current
model request. They include fields that the deployed model schema does not accept.
Switch to the vNext vector only after the model owner provides a versioned endpoint
and a frozen ordered feature manifest. See `MODEL_VNEXT_HANDOFF.md`.

#### `country` inside `ai_api_feature_row` (added 2026-09-06)

`ai_api_feature_row` now carries one field beyond `model-features/1.0.0`: `country`,
which takes `TW`, `US` or `CA`. It is not a model feature — the model ignores it, and
risk scores, banding and hazard ratios are the same whichever value is sent. It
selects the population baseline for the report's population-scale risk figure and
which country's screening guidance the report cites. Of the questionnaire's ten
options only 美國 and 加拿大 map to `US` and `CA`; 臺灣, 香港, 中國, 日本, 馬來西亞,
越南, 馬紹爾群島 and 印度 all send `TW`, as does an unanswered question, and the English report then prints
`(Taiwan baseline)` inline so the reader can see the denominator.

**No Flow change is required, and that is why the field was placed here.** The HTTP
action already posts this object verbatim, so the new key travels with it. One thing
to confirm on the deployed Flow, though: if the **Parse JSON** action's schema
declares `ai_api_feature_row` with `"additionalProperties": false`, the run will fail
validation on the new key. Either leave that object as a bare `{"type": "object"}` or
add `country` to it. `contracts/power-automate/deployed-flow-trigger.schema.json`
now documents the field with its enum.

Symptom of this field going missing: the report silently falls back to the Taiwan
baseline. That is exactly the defect reported on 2026-09-04 — an examinee selected the
United States and still received a report calibrated against the Taiwanese population,
because at that time `country` was never placed in the request body at all. Note that
adding the questionnaire question did not fix it: `v19.6-phase1` asked for the country
and put the answer in `excel_row`, which the API never sees. When checking a run, look
for `country` in the HTTP action's inputs, not just in the questionnaire answers.

## Unified Transitional Submission Schema

**IMPORTANT (added 2026-08-19, after a real production outage caused by this):**
`contracts/power-automate/transitional-submission.schema.json` is the FULL
internal contract that Render validates browser submissions against. It is
**not** what the deployed Flow's trigger receives. Every outbound request is
passed through `buildPowerAutomatePayload()` (`lib/power-automate-adapter.js`)
first, which strips `answer_code_schema_version` and `consent_record`
(`answer_code_rows` was stripped too until 2026-10-27; see "Sending
`answer_code_rows` to the Flow" below), and rewrites `contract_version` to
`POWER_AUTOMATE_CONTRACT_VERSION` (currently `assessment-submission/1.0.0`)
before the Flow ever sees the request. Pasting the full schema into the
Flow's trigger or Parse JSON action makes it require fields the adapter never
sends and reject the version the adapter always sends -- every submission
then fails with `TriggerInputSchemaMismatch`, in production, immediately.

Always paste the **adapted** schema instead:

```text
contracts/power-automate/deployed-flow-trigger.schema.json
```

This file is generated, not hand-edited. After any change to
`transitional-submission.schema.json` or to
`POWER_AUTOMATE_UNSUPPORTED_ROOT_FIELDS`/`POWER_AUTOMATE_CONTRACT_VERSION` in
`lib/power-automate-adapter.js`, regenerate it:

```text
npm run generate:power-automate-trigger-schema
```

`npm test` fails if this file is stale (see the
"generated deployed-flow trigger schema is synchronized with the adapter"
test in `test-contract.js`), so a stale copy should never reach this step in
the first place -- but always regenerate before pasting, to be sure.

The schema intentionally keeps feature row objects unexpanded. Power Automate
passes those objects to Office Script or the model API as a whole, so expanding all
model and symptom properties would add unnecessary dynamic fields and make the
designer harder to maintain.

The generator also removes the JSON Schema keywords `pattern` and
`patternProperties` recursively. Power Automate's HTTP trigger rejects a Flow save
when either keyword is present and trigger schema validation is enabled. The browser
and Azure API still enforce the full-name character rules; only the Flow-compatible
copy omits those unsupported schema keywords.

Apply it in both locations:

1. Open `When an HTTP request is received`.
2. Replace `Request Body JSON Schema` with the complete contents of
   `contracts/power-automate/deployed-flow-trigger.schema.json`.
3. Open `Parse JSON`.
4. Set `Content` to the Expression:

```text
triggerBody()
```

5. Replace its `Schema` with the exact same generated file's contents.
6. Save the Flow.
7. Submit one Chinese and one English test response.

All version fields are now required. The Render intermediary rejects requests whose
declared versions or ordered field lists do not match the frozen contract.

Contract `assessment-submission/1.1.0` adds language-neutral coded answers, but
this is an **internal** version between the browser and Render only. The
deployed Flow still only ever receives the older adapted shape described
above -- do not expect (or require) it to accept `answer_code_schema_version`
or `consent_record` until the Flow itself is migrated off
`buildPowerAutomatePayload()`'s downgrade path, which has not happened yet.
`answer_code_rows` left that list on 2026-10-27 and is now forwarded; it is
**optional** in both generated trigger schemas, which is what allows the Flow
and this service to be changed on different days. See below.

Do not use `Generate from sample` after installing this schema. A single sample may
infer optional or empty fields incorrectly and cause the trigger and Parse JSON
definitions to drift again.

Before replacing either Power Automate schema, run `npm test` locally. After saving
the Flow, submit one Chinese and one English response and confirm that both Excel
scripts, the current model HTTP action, and both report-language branches succeed.

## Sending `answer_code_rows` to the Flow (2026-10-27)

### Why

A skipped question reaches the model as a `0`. For thirteen questions --
smoking, betel nut, secondhand smoke, radiation, cooking fumes, air pollution,
weight change, personal and family cancer history, and four diet questions --
that is byte-identical to an explicit "no" (`UNKNOWN_ANSWER_AUDIT.md`). Only
the derived row was ever stored, so **every submission taken before this change
is permanently ambiguous**. The column to fix it
(`research_submissions.answer_code_rows_json`) has existed since 2026-10-07 and
is still NULL in every row, because the adapter was stripping the field before
the Flow could see it. Nothing about this is recoverable in hindsight; the only
question is when it stops getting worse.

### Order of operations

There are two `additionalProperties: false` schemas between the browser and the
research table, at opposite ends, and a field that one end has not been told
about is **rejected outright, not ignored**:

- the Flow's trigger schema -- an unknown field fails every submission with
  `TriggerInputSchemaMismatch` (2026-08-19);
- the data API's `research-row.schema.json` -- an unknown field returns
  `400 Invalid research row schema`, and the research row is **not stored at
  all** (2026-10-27; see step 0).

So the field has to be accepted at both ends before either end sends it.

0. **Check that the deployed data API accepts the field**, before touching any
   Flow. In the data API's Azure SSH console:

   ```bash
   grep -c answer_code_rows /home/site/wwwroot/server.js
   ```

   `0` means the deployed copy predates the column and **step 3 will destroy
   research rows rather than enrich them**. That is what happened on
   2026-10-27: `egbiomed-ai-data-api` has no CI/CD, every file is uploaded by
   hand, and the commit adding the column (`05950bb`, 2026-10-07) had been in
   git for twenty days without ever reaching the box, which was still running
   `a20fcae` from 2026-09-18. Nothing in either repository said so; the only
   way to know is to look at the box. See that repo's `DEPLOYMENT.md`.

   If it prints `0`, deploy the data API first and come back.

The field is optional in the generated trigger schemas, so each step below is
safe on its own and safe to stop after:

1. **Paste the regenerated schema into the Flow's two actions**, for each Flow
   that should carry the field. Institution line (Flow A):
   `contracts/power-automate/deployed-flow-trigger.schema.json`. Free line
   (Flow B): `...-public.schema.json`. Nothing changes yet -- the Flow merely
   stops refusing a field it is not yet being sent.
2. **Deploy this service.** The field now arrives. The Flow ignores it.
3. **Add it to the HTTP action that posts to `/api/research-rows`**, as one
   more line in that action's body:

   ```text
   "answer_code_rows": @{triggerBody()?['answer_code_rows']}
   ```

   The Parse JSON action in the deployed Flows is named **`剖析_JSON`**, not
   `Parse_JSON`, so the other form of this is
   `@{body('剖析_JSON')?['answer_code_rows']}`. Both resolve to the same value,
   because that action's Content is `triggerBody()`. **Match whatever that
   action's other lines already use** rather than choosing from this page --
   open the action and look. Action names are editable, so a renamed Parse JSON
   breaks every `body('...')` reference in the Flow at once.

   **This is not the `/predict` or `/generate_report` action.** Those two share
   a body that reads
   `addProperty(addProperty(coalesce(...ai_api_feature_row, ...excel_row), 'lang', ...), 'name', ...)`
   -- if that is what you are looking at, you are in the wrong action.
   `answer_code_rows` must not reach the model request: the model schema takes
   `model-features/1.0.0` plus `country`, and `addProperty` throws outright when
   the key already exists (the 2026-09-08 outage). The action to edit is the one
   whose URI ends in `/api/research-rows`.

   **What that action's body looks like** (read off the deployed Flow on
   2026-10-27; `PIPELINE_READ_FIRST.md`'s diagram predates it and still shows
   research rows going to Excel Online via 執行指令碼). The action's own name is
   not recorded here yet -- find it by URI, not by name:

   ```json
   {
     "record_id": @{body('剖析_JSON')?['optimized_feature_row']?['record_id']},
     "submitted_at": @{body('剖析_JSON')?['submitted_at']},
     "language": @{body('剖析_JSON')?['language']},
     "report_language": @{body('剖析_JSON')?['report_language']},
     "contract_version": @{body('剖析_JSON')?['contract_version']},
     "questionnaire_version": @{body('剖析_JSON')?['questionnaire_version']},
     "excel_row": @{body('剖析_JSON')?['excel_row']},
     "answer_code_rows": @{body('剖析_JSON')?['answer_code_rows']}
   }
   ```

   The last line is the one being added; `excel_row` gains a trailing comma.

   **No quotes around the token**, matching every other line in this body.
   Quoting it sends the array as a string, `Array.isArray` in `storeResearchRow`
   is then false, and the column is written as NULL -- silently, and
   indistinguishably from a Flow that was never edited. `excel_row` on the line
   above posts an object through the same unquoted form, which is the reason to
   expect the array survives as an array; `check-answer-status.js` is what
   settles it. A Flow run with no red marks is not evidence: the API accepts the
   request either way.
4. **Verify** from the data API's SSH console:
   `node /home/site/wwwroot/check-answer-status.js`. It reports whether rows
   are arriving with the field filled in, and how often a question was skipped.

**Step 1 must come before step 2.** That is the whole point of the ordering:
`additionalProperties: false` means a Flow that has not been shown the field
rejects the submission carrying it, so deploying this service first takes
production down until someone finishes pasting. In that direction the steps are
otherwise independent -- days apart is fine, each is safe to stop after, and
rolling this service back is safe at any time because the field is optional.

Step 3 without steps 1-2 stores `null`, silently -- which looks exactly like
"nobody skipped anything".

### Flow A has to be re-pasted, and that was supposed to never happen

`FREEMIUM_SPEC.md` §7.6 promised the institution Flow would never need its
trigger schema re-pasted, and this change breaks that promise. It is the price
of institution-line training data: `additionalProperties: false` admits no
other route. The diff is bounded and worth checking before pasting --
**one added optional property, nothing removed, nothing made stricter**:

```bash
git log -p --follow contracts/power-automate/deployed-flow-trigger.schema.json
```

Skipping step 1 for Flow A is a legitimate choice: the free line then carries
answer status and the institution line does not. Do not skip it by forgetting.

### Why the Flow's copy of the field is loose

The internal contract pins `answer_code_rows` to exactly one entry per
canonical question. That count has already moved twice (76 → 77 → 78). Pinned
at the trigger, it would turn "a question was added" into "every submission is
rejected until someone re-pastes a schema into the Flow serving paying
customers". Render validates the full shape before sending and the Flow only
forwards the array, so the generated copy carries no item shape and no count --
the same reasoning that leaves the feature row objects unexpanded. A test
enforces this (`test-contract.js`).

## QA Flow

QA receiver-only Flow:

```text
HTTP Trigger
→ Compose - Raw Body
→ Response { ok: true }
```

Use this Flow for k6 receiver/load tests.

Render environment variable during QA load tests:

```text
POWER_AUTOMATE_WEBHOOK_URL = QA Flow HTTP POST URL
```

## Production Flow Data Routing

Production Flow should parse the incoming submission and route rows by purpose:

| Destination | Payload field |
|---|---|
| AI API HTTP action | `body('Parse_JSON')?['ai_api_feature_row']` |
| Research Excel / Office Script | `string(body('Parse_JSON')?['excel_row'])` |
| Restricted contact Excel / Office Script | `string(body('Parse_JSON')?['contact_row'])` |
| Email/report content | Report result plus `full_name`, `email`, and human-readable rows as needed |

`answer_code_rows` goes to the data API's `/api/research-rows` action and nowhere
else. Do not flatten it into the current model HTTP body and do not replace
`ai_api_feature_row` until backend parity testing has been completed.

Do not send `optimized_feature_row` directly to the AI API unless the AI API schema accepts all platform encodings.

## Two-Workbook Privacy Routing

Use two separate Excel workbooks so health research data and contact information can have different access permissions.

### Research workbook

- Receives `excel_row`.
- Contains coded `record_id`, questionnaire/model fields, symptoms, timestamps, and language.
- Must not contain `full_name`, an email column, or other direct contact information.
- Can be shared with authorized research and model-validation staff.

### Contact workbook

- Receives `contact_row`.
- Table name: `ContactRecords`.
- Columns, in this order:

```text
record_id
email
full_name
submitted_at
language
report_language
```

- Access should be limited to staff responsible for report delivery and privacy requests.
- Do not use this workbook for model training or research analysis.

Add a second **Run script** action after the research Excel action. Select the restricted contact workbook and the `AppendContactRecord` script. Set `ScriptParameters/contactRowJson` to:

```text
string(body('剖析_JSON')?['contact_row'])
```

Add this property to both the HTTP trigger schema and Parse JSON schema:

```json
"contact_row": {
  "type": "object",
  "properties": {
    "record_id": { "type": "string" },
    "full_name": { "type": "string" },
    "email": { "type": "string" },
    "submitted_at": { "type": "string" },
    "language": { "type": "string" },
    "report_language": { "type": "string" }
  },
  "required": [
    "record_id",
    "full_name",
    "email",
    "submitted_at",
    "language",
    "report_language"
  ]
}
```

Also add `"contact_row"` to the top-level `required` array.

### AI API HTTP 422: Missing Body

If the AI API HTTP action returns:

```json
{
  "statusCode": 422,
  "body": {
    "detail": [
      {
        "type": "missing",
        "loc": ["body"],
        "msg": "Field required",
        "input": null
      }
    ]
  }
}
```

Interpretation:

- The AI API received an empty/null request body.
- This is different from a field validation error such as `quit_smoking = -1`.
- Check the Power Automate AI API HTTP action first, especially the Body field.

Expected AI API HTTP action settings:

```text
Method: POST
URI: https://cancer-risk-api.onrender.com/predict
Headers:
  Content-Type: application/json
  X-API-Key: <AI API key>
Body:
  body('Parse_JSON')?['ai_api_feature_row']
```

For the Chinese action name used in the current production Flow, the Body expression may need to be:

```text
body('剖析_JSON')?['ai_api_feature_row']
```

Do not put the expression inside a JSON string, and do not send a wrapper object such as `{ "model": ... }` unless the AI API contract explicitly changes to require that wrapper.

## Excel 409 Conflict

Observed error:

```text
Conflict
Your file was not saved because we could not merge your changes with changes from someone else.
```

Interpretation:

Multiple Flow runs attempted to write the same Excel workbook at the same time. Excel Online / Office Script could not merge concurrent writes.

Safe production options:

1. Serialize Excel writes in the Flow.
   - In the trigger settings, enable concurrency control and set degree of parallelism to `1` for the production Flow, or otherwise ensure only one run writes to Excel at a time.
   - This protects Excel but reduces throughput.

2. Split receiver and writer.
   - Receiver Flow responds quickly and stores the payload in a queue/list/table.
   - A separate writer Flow processes queued rows one at a time.
   - This is safer for larger events.

3. Disable Excel writes during load tests.
   - Add a QA/load-test condition such as `qa_metadata.test_mode == true`.
   - If true, skip Office Script and email actions.

Do not run high-concurrency production load tests while Office Script writes directly to one shared Excel workbook.

## Current Short-Term Decision

Use trigger concurrency control on the production Flow:

```text
Concurrency control: On
Degree of parallelism: 1
```

Reason:

- Protect the shared Excel workbook from concurrent Office Script writes.
- Avoid 409 merge conflicts during low-volume production use.
- Accept slower throughput and queued Flow runs as a short-term tradeoff.

After enabling this setting, validate routine production behavior with `PROFILE=production_single` or 1-2 manual submissions. Do not run looped 5-minute VU load profiles against the production Flow.

## Production Event Rehearsal

For event-day behavior, test a small number of simultaneous one-time submissions instead of sustained load.

Use these k6 profiles only when the Render environment variable points to the production Flow and the team intentionally wants a controlled production rehearsal:

| Profile | Behavior | Threshold |
|---|---|---|
| `production_single` | 1 user submits 1 record | 30s |
| `production_burst_3` | 3 users each submit 1 record at the same time | 90s |
| `production_burst_4` | 4 users each submit 1 record at the same time | 150s |
| `production_burst_5` | 5 users each submit 1 record at the same time | 180s |
| `production_burst_6` | 6 users each submit 1 record at the same time | 240s |
| `production_burst_7` | 7 users each submit 1 record at the same time | 300s |
| `production_burst_8` | 8 users each submit 1 record at the same time | 360s |
| `production_burst_9` | 9 users each submit 1 record at the same time | 420s |
| `production_burst_10` | 10 users each submit 1 record at the same time | 480s |

Recommended order:

```text
production_single
production_burst_3
production_burst_5
production_burst_10
```

Stop immediately if any profile shows HTTP failures, non-2xx responses, `ok: false`, Excel 409 conflicts, AI API errors, or email send failures.

Because production Flow concurrency is set to `1`, simultaneous submissions may queue. This is expected. The event rehearsal measures the user-facing wait time from submission to completed Flow response and confirms whether reports are sent successfully.

For the updated model, use 150 seconds as the practical event comfort limit. To find the precise simultaneous-user limit, run one profile at a time and inspect the latest matching Power Automate runs:

```text
production_burst_6
production_burst_7
production_burst_8
production_burst_9
production_burst_10
```

Stop when the last completed report exceeds 150 seconds, or earlier if any run fails. The maximum safe event batch is the highest profile whose latest run history shows all AI API, Excel, and email actions succeeded and the last report completed within 150 seconds.

## Current QA Capacity Finding

For Render `/api/submit` routed to QA Flow:

```text
5 VU: passed
10 VU: passed
15 VU: passed
20 VU: failed
```

Current provisional QA receiver safe ceiling:

```text
15 VU / 5-minute profile
p95 < 10s
error rate = 0%
```
