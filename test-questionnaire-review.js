const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

// QUESTIONNAIRE_ITEM_BY_ITEM_REVIEW.md is generated out of app.js and goes to
// clinicians and to ethics review. CI already fails when the committed copy
// has drifted from the generator -- but drift is not the only way this
// document goes wrong. The generator scrapes markup out of app.js as text, so
// a change to how that markup is written can make it emit fragments of the
// program instead of the sentences participants read, and a committed copy of
// that garbage matches its generator perfectly. These tests check the thing
// the drift check cannot: that what came out is prose.
const reviewPath = path.join(__dirname, "QUESTIONNAIRE_ITEM_BY_ITEM_REVIEW.md");
const review = fs.readFileSync(reviewPath, "utf8");

const CONSENT_HEADING = "## 知情同意告知事項全文";

function consentSection() {
  const start = review.indexOf(CONSENT_HEADING);
  assert(start >= 0, "找不到知情同意全文那一節");
  const next = review.indexOf("\n## ", start + CONSENT_HEADING.length);
  return review.slice(start, next < 0 ? undefined : next);
}

test("the consent notice in the review document is prose, not JavaScript", () => {
  // Only the bullets: the section's own introduction legitimately mentions
  // `app.js` in backticks, and that is markdown, not scraped text.
  const scraped = consentSection().split("\n").filter((line) => line.startsWith("- **"));
  assert(scraped.length >= 10, "知情同意全文的條目數量不對，這條測試已經對不上產生器了");

  // Each of these actually appeared in a generated copy: the old `${...}`
  // strip used [^}]*, so it stopped at the first `}` and cut a nested template
  // literal in half, leaving the tail of one branch, a backtick, and the whole
  // of the other branch in the middle of a sentence.
  for (const line of scraped) {
    for (const fragment of ["${", "`", '" :', ': "', "}"]) {
      assert(
        !line.includes(fragment),
        `知情同意全文出現程式碼片段 ${JSON.stringify(fragment)}——產生器把 app.js 的語法當成內文抄進來了：\n${line}`
      );
    }
  }
});

test("both consent wordings reach the review document", () => {
  const section = consentSection();

  // A forced-recipient entrance shows different wording for two of these
  // items, because the respondent never gives an email address there.
  // Printing only one of the two would hide the other from the reviewer --
  // which is the one reader who must see both.
  for (const label of [
    "會收集哪些資料（一般入口）",
    "會收集哪些資料（機構指定收件者入口）",
    "如何保護您的身分（一般入口）",
    "如何保護您的身分（機構指定收件者入口）",
    "What we collect (standard entrance)",
    "What we collect (institution-recipient entrance)",
    "How we protect your identity (standard entrance)",
    "How we protect your identity (institution-recipient entrance)"
  ]) {
    assert(section.includes(label), `知情同意全文少了「${label}」`);
  }

  // The machine-entrance wording must not promise delivery to the respondent.
  const forcedZh = section.split("如何保護您的身分（機構指定收件者入口）")[1].split("\n")[0];
  assert(forcedZh.includes("不是您的個人信箱"));
  // The institution's name is only known at runtime; it is named rather than
  // dropped, so the reviewer can see where it lands.
  assert(forcedZh.includes("〔該機構名稱〕"));
});
