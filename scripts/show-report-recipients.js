// Print what INSTITUTION_REPORT_RECIPIENTS currently resolves to, on the box
// that already holds it.
//
// Why this exists. The value is one long JSON line holding every institution
// at once, and it is edited by pasting a replacement into Render's Environment
// tab. That makes one mistake very easy and very quiet: paste a copy that is
// missing an institution -- a stale copy out of a document, say -- and
// parseReportRecipients reports no problem at all, because the shorter value
// is perfectly valid. The missing entrance simply stops being special. Its
// respondents are asked for their Email again and its staff page disappears,
// which looks like a questionnaire bug, not a configuration one.
//
// So: read the live value here before editing it, and read it again after.
// Never reconstruct it from a document.
//
// It prints the slug, label, recipient mailbox and flags. It never prints a
// usable access code, so the output can go into a ticket or a chat while the
// codes stay where they belong. (A string the parser rejected as not being a
// code can appear in a problem line -- that is the point of the problem line,
// and it is by definition not a working code.)
//
// Usage, from the Render Shell of the service you are about to change:
//   node scripts/show-report-recipients.js

const { parseReportRecipients } = require("../lib/report-recipients");

const FLAGS = ["staffDiagnosis", "collectNationalId"];

// Pure, so the "never prints a code" property can be asserted in a test
// rather than trusted.
function describeRecipients(rawValue) {
  const lines = [];

  if (typeof rawValue !== "string" || !rawValue.trim()) {
    lines.push("INSTITUTION_REPORT_RECIPIENTS is not set.");
    lines.push("Every entrance then asks the respondent for their own Email, which is the");
    lines.push("visible symptom -- the server does not fail, it just has no table to consult.");
    return lines;
  }

  const parsed = parseReportRecipients(rawValue);
  const problems = parsed.problems || [];
  const entries = [];

  for (const [slug, recipient] of parsed.institutions.entries()) {
    entries.push([slug, recipient]);
  }

  lines.push(`institutions: ${entries.length}`);
  lines.push("");

  for (const [slug, recipient] of entries) {
    const flags = FLAGS.filter((flag) => recipient[flag] === true);
    lines.push(`  ${slug}`);
    lines.push(`    label   ${recipient.label || "(none)"}`);
    lines.push(`    email   ${recipient.email || "(none)"}`);
    lines.push(`    flags   ${flags.length ? flags.join(", ") : "(none)"}`);
  }

  if (problems.length) {
    lines.push("");
    lines.push(`problems: ${problems.length}`);
    for (const problem of problems) lines.push(`  ${problem}`);
    lines.push("");
    lines.push("An entry with a problem was dropped, not corrected. A flag written as a");
    lines.push('string ("true" rather than true) drops the whole institution.');
  }

  return lines;
}

module.exports = { describeRecipients };

if (require.main === module) {
  for (const line of describeRecipients(process.env.INSTITUTION_REPORT_RECIPIENTS)) {
    console.log(line);
  }
}
