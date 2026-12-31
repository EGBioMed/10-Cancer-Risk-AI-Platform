const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

// Runs app.js's logic outside a browser, so a test can drive the real
// submission pipeline instead of a fixture that drifts from it.
//
// app.js is one file: question definitions, the answer store, every feature-row
// builder, and the DOM wiring. Everything above the first top-level DOM call is
// pure -- none of the builders touch `document` -- so the file is cut there and
// the top half evaluated in a vm with a stub `document` standing in for the
// handful of lookups that happen during setup.
//
// This was written for test-submission-e2e.js, which needed a completed
// questionnaire to reach the real storeSubmissionForIntegration(). It lives
// here because the chat intake needs the same thing for the opposite reason:
// to prove an answer written conversationally produces the same submission as
// the same answer clicked on the form, which can only be shown by running both
// through this pipeline rather than by comparing two descriptions of it.
//
// Each call builds a fresh sandbox, so one test's answers cannot leak into
// another's -- `answers` is module-scoped inside app.js and would otherwise be
// shared by every caller.
function loadApp(options = {}) {
  const original = fs.readFileSync(path.join(__dirname, "..", "app.js"), "utf8");
  // Test-only hook: lets a test add a question shape the shipped questionnaire
  // does not have yet (test-longtext.js adds a longtext question) and run it
  // through the real pipeline. It must return a string that still contains the
  // bootstrapFormUi marker below.
  const source = typeof options.transformSource === "function"
    ? options.transformSource(original)
    : original;
  // app.js names its own boundary: everything from bootstrapFormUi down is the
  // form page's DOM wiring, and everything above it is pure. Cutting on that
  // marker rather than on the first DOM call means the file says where the line
  // is, instead of this loader inferring it from the first thing that happens to
  // touch `document`.
  const MARKER = "\n(function bootstrapFormUi() {";
  const cutoff = source.indexOf(MARKER) + 1;
  if (cutoff <= 0) {
    throw new Error("Could not find bootstrapFormUi in app.js -- the pure/DOM boundary moved");
  }

  const noop = () => {};
  const element = new Proxy({}, {
    get(_, prop) {
      if (prop === "classList") return { add: noop, remove: noop, toggle: noop, contains: () => false };
      if (prop === "style" || prop === "dataset") return {};
      if (prop === "children") return [];
      if (["innerHTML", "textContent", "value"].includes(prop)) return "";
      if (typeof prop === "string") return () => element;
      return undefined;
    },
    set: () => true
  });

  const sandbox = {
    EGAnswerCodes: require("../answer-codes"),
    // index.html 的 <script> 順序在這裡用 require 重現：app.js 在頂層就取用
    // EGApiSymptoms，少了它整份 app.js 連載入都會 ReferenceError。
    EGApiSymptoms: require("../api-symptoms"),
    EGI18n: require("../i18n-core"),
    document: {
      querySelector: () => element,
      querySelectorAll: () => [],
      createElement: () => element,
      getElementById: () => element,
      addEventListener: noop,
      body: element,
      documentElement: element
    },
    window: {},
    console,
    localStorage: { getItem: () => null, setItem: noop, removeItem: noop },
    // The page picks its language from this. Overridable because the copy a
    // Taiwanese clinic's respondents actually read is the Chinese branch, and
    // a sandbox fixed at "en" can only ever check the other one.
    navigator: { language: options.navigatorLanguage || "en" },
    location: { href: "https://ai-cancer-risk.eg-bio.com/", search: "" },
    setTimeout,
    clearTimeout,
    // Re-rendering a question reaches setupConsentGate, which schedules its
    // first scroll check this way. A browser always has it; without it here a
    // test that re-renders dies with a ReferenceError from inside app.js and
    // reads as a bug in the feature under test. Nothing is painted in the
    // sandbox, so the callback is dropped rather than run.
    requestAnimationFrame: () => 0,
    cancelAnimationFrame: noop,
    Date,
    // Injected per call: loadForcedReportRecipient calls it, and a sandbox
    // with no way to replace it could only ever exercise the failure path.
    fetch: typeof options.fetch === "function"
      ? options.fetch
      : () => Promise.reject(new Error("fetch is not stubbed in this test"))
  };
  sandbox.globalThis = sandbox;
  vm.createContext(sandbox);

  // typeof-guarded: a name that app.js stops defining should surface as a
  // missing export where the test uses it, not as a ReferenceError thrown
  // while the sandbox is still being built, which would read as "app.js is
  // broken" for every test in the file at once.
  const exposed = [
    "questions",
    "answers",
    "makeAnswerEntry",
    "storeSubmissionForIntegration",
    "validateSubmissionBeforeSend",
    "canonicalAnswerQuestions",
    "symptomGroups",
    "getCompositeRows",
    "getNumberBounds",
    "getQuestionCopy",
    "renderQuestionNote",
    "renderConsentNotice",
    "loadForcedReportRecipient",
    "buildSubmissionRows",
    "buildAnswerCodeRows",
    "normalizeLongText",
    "getLongTextValidationMessage",
    "getLongTextMaxLength",
    "getActiveQuestions",
    "getApplicableCompositeRows",
    "saveGroupedMatrixAnswers",
    "getShownModules",
    "normalizeShortText"
  ];
  const assignments = exposed
    .map((name) => `  ${name}: typeof ${name} === "undefined" ? undefined : ${name}`)
    .join(",\n");

  // options.researchIntakeEntrance and options.collectNationalIdEntrance stand
  // in for what /api/session/delivery tells the page at those entrances. They
  // are independent flags, so a test may set either, both or neither.
  vm.runInContext(`${source.slice(0, cutoff)}
${options.researchIntakeEntrance ? "researchIntakeEntrance = true;" : ""}
${options.collectNationalIdEntrance ? "collectNationalIdEntrance = true;" : ""}
globalThis.__app = {
${assignments}
};`, sandbox);
  return sandbox.__app;
}

module.exports = { loadApp };
