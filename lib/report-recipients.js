// The institution whitelist: which entrances deliver their reports to an
// institution's mailbox instead of to the person who answered.
//
// 雙和醫院 collects at a clinic: the respondents are there in person, many have
// no email, and the hospital prints the reports and hands them over. So every
// report from that entrance goes to one hospital mailbox instead of to each
// participant.
//
// One entry per institution, listing the codes that institution enters under:
//
//   INSTITUTION_REPORT_RECIPIENTS={
//     "shuangho": {
//       "label": "雙和醫院",
//       "email": "reports@example.org",
//       "codes": ["egshuangho2026"]
//     }
//   }
//
// Keyed on the institution rather than on a grant id because that is the thing
// that stays the same. A code gets re-minted -- a new year, a new quota, a
// topped-up batch -- and a whitelist keyed on the old grant would quietly stop
// matching, which looks like the hospital's reports simply going somewhere
// else. Here the new code is appended to the same entry. `grants` exists for
// the entrances that have no code at all: a single-use /access/<token> link is
// one person's door, not an institution's.
//
// An entrance, not a request, decides where its reports go: the slug is sealed
// into the signed session cookie at redemption, so a client that posts a
// different address has it overwritten, exactly as its record_id and
// delivery_mode already are.
//
// A research-intake entrance is one of these with "staffDiagnosis": true
// (2026-11-19). Its reports go to the listed mailbox like 雙和's, its page
// shows a 收案平台 badge (lib/institution-branding.js), its chat page sends it
// to the form (server.js), and its questionnaire ends with a page the research
// staff fill in: the participant's name, medical record number and hospital
// (v19.17, 2026-11-23; v19.15-v19.16 asked for a diagnosis there instead, which
// is now filled in later from the medical record). The medical record number
// and hospital ride in contact_row; researchIdentifierProblems below is what
// makes the entrance, not the page, decide whether they may be there.
//
// A second, independent flag is "collectNationalId": true (2026-11-30, asked
// for by 雙和). It adds one question to the basic section -- the participant's
// identity document number -- and nothing else; it does not imply
// staffDiagnosis and is not implied by it. The value rides in contact_row with
// the name and the email, never in `rows`, answer_code_rows or any feature
// row, and nationalIdProblems below is again what makes the entrance decide.
// Turning it on anywhere means that entrance starts collecting an identity
// document number from every respondent, so it is set per institution and
// never by default.
//
// Configuration rather than a column: adding a field to the grant would mean
// changing the gate's schema, its API, the mint script and the repository. If
// this list grows past a handful of institutions, that is the point to move it
// into the grant.

const { normalizeCode } = require("./access-gate");

// Character for character the pattern app.js, server.js and answer-intake.js
// use; test-answer-intake.js collects every copy and requires them identical.
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const MAX_LABEL_LENGTH = 60;

// The slug travels in the signed session cookie, so it is deliberately boring:
// lowercase, short, no punctuation beyond - and _. It is never shown to anyone
// -- that is what `label` is for.
const SLUG_PATTERN = /^[a-z0-9][a-z0-9_-]{0,31}$/;

function listOf(value) {
  if (value === undefined || value === null) return [];
  return Array.isArray(value) ? value : [value];
}

// Returns the whitelist and the problems found in it. Problems are returned
// rather than thrown: a malformed entry must not stop the server from starting
// -- the rest of the questionnaire works without this, and a deployment that
// cannot boot takes down the form page too. The caller logs them, and the
// entrance whose entry was dropped falls back to asking the respondent for an
// address, which is visibly wrong rather than quietly wrong.
function parseReportRecipients(raw) {
  const institutions = new Map();
  const byCode = new Map();
  const byGrant = new Map();
  const problems = [];
  const whitelist = { institutions, byCode, byGrant, problems };

  if (!raw || !String(raw).trim()) return whitelist;

  let parsed;
  try {
    parsed = JSON.parse(raw);
  } catch (error) {
    problems.push(`INSTITUTION_REPORT_RECIPIENTS is not valid JSON: ${error.message}`);
    return whitelist;
  }
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
    problems.push("INSTITUTION_REPORT_RECIPIENTS must be an object keyed by institution slug");
    return whitelist;
  }

  // Collected first, applied second. A code claimed by two institutions cannot
  // be resolved, and guessing would address a health report to the wrong
  // hospital -- so both claimants lose it rather than the first one winning on
  // JSON key order.
  const codeClaims = new Map();
  const grantClaims = new Map();

  for (const [rawSlug, value] of Object.entries(parsed)) {
    const slug = String(rawSlug).trim();
    if (!SLUG_PATTERN.test(slug)) {
      problems.push(`institution key ${JSON.stringify(rawSlug)} must be 1-32 lowercase letters, digits, - or _`);
      continue;
    }

    const entry = value && typeof value === "object" && !Array.isArray(value) ? value : null;
    const email = entry && typeof entry.email === "string" ? entry.email.trim() : "";
    const label = entry && typeof entry.label === "string" ? entry.label.trim() : "";

    if (!EMAIL_PATTERN.test(email)) {
      problems.push(`institution ${slug} has no usable email address`);
      continue;
    }
    // The label is shown to the respondent -- "your report will be sent to X"
    // -- so it is required. Without it the page could only say the address,
    // and an address tells someone standing in a clinic nothing.
    if (!label || label.length > MAX_LABEL_LENGTH) {
      problems.push(`institution ${slug} has no usable label (1-${MAX_LABEL_LENGTH} characters)`);
      continue;
    }

    const codes = [];
    for (const candidate of listOf(entry.codes)) {
      const normalized = typeof candidate === "string" ? normalizeCode(candidate) : null;
      if (!normalized) {
        problems.push(`institution ${slug} lists ${JSON.stringify(candidate)}, which is not a usable access code`);
        continue;
      }
      codes.push(normalized);
    }

    const grants = [];
    for (const candidate of listOf(entry.grants)) {
      const asString = String(candidate).trim();
      if (!/^[0-9]+$/.test(asString)) {
        problems.push(`institution ${slug} lists grant ${JSON.stringify(candidate)}, which is not a grant id`);
        continue;
      }
      grants.push(asString);
    }

    // An entry nothing can match is configuration that looks finished and is
    // not: the hospital is listed, and every one of its reports still asks the
    // respondent for an address.
    if (codes.length === 0 && grants.length === 0) {
      problems.push(`institution ${slug} lists no codes and no grants, so nothing can ever match it`);
      continue;
    }

    // Strictly true or absent: a typo such as "yes" must not quietly turn the
    // staff page off at a research site, nor on at a clinic.
    if (entry.staffDiagnosis !== undefined && typeof entry.staffDiagnosis !== "boolean") {
      problems.push(`institution ${slug} has staffDiagnosis ${JSON.stringify(entry.staffDiagnosis)}; it must be true or false`);
      continue;
    }
    const staffDiagnosis = entry.staffDiagnosis === true;

    // Same strictness, and for the same reason: an identity document number is
    // asked for because one hospital's records are keyed on it, so a typo here
    // must not quietly start collecting one everywhere else, nor stop
    // collecting it where the hospital is relying on it.
    if (entry.collectNationalId !== undefined && typeof entry.collectNationalId !== "boolean") {
      problems.push(`institution ${slug} has collectNationalId ${JSON.stringify(entry.collectNationalId)}; it must be true or false`);
      continue;
    }
    const collectNationalId = entry.collectNationalId === true;

    institutions.set(slug, {
      slug,
      label,
      email,
      ...(staffDiagnosis ? { staffDiagnosis } : {}),
      ...(collectNationalId ? { collectNationalId } : {})
    });
    for (const code of codes) {
      if (!codeClaims.has(code)) codeClaims.set(code, []);
      codeClaims.get(code).push(slug);
    }
    for (const grant of grants) {
      if (!grantClaims.has(grant)) grantClaims.set(grant, []);
      grantClaims.get(grant).push(slug);
    }
  }

  for (const [code, claimants] of codeClaims) {
    if (claimants.length > 1) {
      problems.push(`an access code is claimed by more than one institution (${claimants.join(", ")}); nothing will be routed by it`);
      continue;
    }
    byCode.set(code, claimants[0]);
  }
  for (const [grant, claimants] of grantClaims) {
    if (claimants.length > 1) {
      problems.push(`grant ${grant} is claimed by more than one institution (${claimants.join(", ")}); nothing will be routed by it`);
      continue;
    }
    byGrant.set(grant, claimants[0]);
  }

  // An institution every one of whose codes was disputed or dropped can no
  // longer be entered, and leaving it in the map would let a stale slug in an
  // old cookie still resolve to a mailbox.
  const reachable = new Set([...byCode.values(), ...byGrant.values()]);
  for (const slug of [...institutions.keys()]) {
    if (!reachable.has(slug)) institutions.delete(slug);
  }

  return whitelist;
}

// Which institution an entrance belongs to, decided at the door. The code is
// what was presented -- typed, carried in an /entry/ link, or resolved from a
// partner's hand-off token -- and is preferred over the grant because it is
// the thing an operator configured by hand. The grant covers the one entrance
// that has no code: a single-use /access/<token> link.
function institutionForEntrance(whitelist, { code, grantId } = {}) {
  if (!whitelist) return null;
  if (code) {
    const normalized = normalizeCode(code);
    const slug = normalized ? whitelist.byCode.get(normalized) : null;
    if (slug) return slug;
  }
  if (grantId !== null && grantId !== undefined) {
    return whitelist.byGrant.get(String(grantId)) || null;
  }
  return null;
}

function recipientForInstitution(whitelist, slug) {
  if (!whitelist || !slug) return null;
  return whitelist.institutions.get(String(slug)) || null;
}

// Both places the address appears. submission.email is what the delivery flow
// reads; contact_row.email is what the contact table stores. Leaving either
// behind means the report and the record disagree about who received it.
function applyReportRecipient(submission, recipient) {
  if (!submission || !recipient) return submission;
  submission.email = recipient.email;
  if (submission.contact_row && typeof submission.contact_row === "object") {
    submission.contact_row.email = recipient.email;
  }
  return submission;
}

// The research staff's identifiers in contact_row, checked against the
// entrance. Returns a list of problems, empty when consistent.
// - Not a research-intake entrance: neither key may be present.
// - A research-intake entrance: both present, non-empty, within their limits,
//   with no angle brackets or control characters.
const RESEARCH_IDENTIFIER_LIMITS = Object.freeze({ medical_record_number: 30, hospital: 50 });
const RESEARCH_IDENTIFIER_FORBIDDEN = /[<>\u0000-\u001f\u007f]/u;

function researchIdentifierProblems(contactRow, recipient) {
  const row = contactRow && typeof contactRow === "object" ? contactRow : {};
  const problems = [];
  const keys = Object.keys(RESEARCH_IDENTIFIER_LIMITS);
  if (!recipient || recipient.staffDiagnosis !== true) {
    if (keys.some((key) => key in row)) problems.push("research identifiers are not accepted from this entrance");
    return problems;
  }
  for (const key of keys) {
    const value = typeof row[key] === "string" ? row[key].trim() : "";
    if (!value) problems.push(`${key} is required at this entrance`);
    else if (value.length > RESEARCH_IDENTIFIER_LIMITS[key]) problems.push(`${key} is longer than ${RESEARCH_IDENTIFIER_LIMITS[key]} characters`);
    else if (RESEARCH_IDENTIFIER_FORBIDDEN.test(value)) problems.push(`${key} contains characters that are not allowed`);
  }
  return problems;
}

// The identity document number in contact_row, checked against the entrance,
// exactly as researchIdentifierProblems checks the staff's identifiers.
//
// Deliberately loose about the format. The entrance that asks for this one
// (雙和) also sees patients who hold no 國民身分證 at all -- Marshallese and
// Indian nationals among them, which is why those two were added to the
// country question in the same change. Validating the 身分證字號 checksum
// would reject precisely those people, so this only bounds the length and the
// character set, and the hospital reads the value itself.
const NATIONAL_ID_MIN_LENGTH = 5;
const NATIONAL_ID_MAX_LENGTH = 20;
const NATIONAL_ID_PATTERN = /^[A-Z0-9-]+$/u;

// Upper-cased so "a123456789" and "A123456789" are one value to whoever
// matches these against the hospital's own records.
function normalizeNationalId(value) {
  return typeof value === "string" ? value.trim().toUpperCase() : "";
}

function nationalIdProblems(contactRow, recipient) {
  const row = contactRow && typeof contactRow === "object" ? contactRow : {};
  const problems = [];
  if (!recipient || recipient.collectNationalId !== true) {
    if ("national_id" in row) problems.push("an identity document number is not accepted from this entrance");
    return problems;
  }
  const value = normalizeNationalId(row.national_id);
  if (!value) problems.push("national_id is required at this entrance");
  else if (value.length < NATIONAL_ID_MIN_LENGTH) problems.push(`national_id is shorter than ${NATIONAL_ID_MIN_LENGTH} characters`);
  else if (value.length > NATIONAL_ID_MAX_LENGTH) problems.push(`national_id is longer than ${NATIONAL_ID_MAX_LENGTH} characters`);
  else if (!NATIONAL_ID_PATTERN.test(value)) problems.push("national_id contains characters that are not allowed");
  return problems;
}

module.exports = {
  RESEARCH_IDENTIFIER_LIMITS,
  researchIdentifierProblems,
  NATIONAL_ID_MIN_LENGTH,
  NATIONAL_ID_MAX_LENGTH,
  nationalIdProblems,
  normalizeNationalId,
  EMAIL_PATTERN,
  MAX_LABEL_LENGTH,
  SLUG_PATTERN,
  parseReportRecipients,
  institutionForEntrance,
  recipientForInstitution,
  applyReportRecipient
};
