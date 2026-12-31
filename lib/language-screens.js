const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

// Records what a respondent sees and what the platform sends, in one language.
//
// Runs the page's own scripts, in index.html's own order, against a recording
// stand-in for the DOM, and visits every question, validation message, review
// page, result page and entrance. Used by test-i18n.js. To check that a change
// leaves the pages alone, save record("zh") and record("en") before and after
// it and compare the two.
const root = path.join(__dirname, "..");
const read = (file) => fs.readFileSync(path.join(root, file), "utf8").replace(/\r\n/g, "\n");
const FIXED_TIME = Date.parse("2026-12-30T08:00:00.000Z");
const FORCED = { email: "clinic@example.com", label: "測試院所" };

class FixedDate extends Date {
  constructor(...args) { if (args.length) super(...args); else super(FIXED_TIME); }
  static now() { return FIXED_TIME; }
}

function createDocument() {
  const elements = new Map();
  const makeElement = (key) => {
    const listeners = {};
    const element = {
      key,
      listeners,
      innerHTML: "", textContent: "", placeholder: "", value: "", hidden: false, disabled: false,
      dataset: {}, style: { setProperty() {} }, lastChild: { textContent: "" },
      classList: { add() {}, remove() {}, toggle() {}, contains: () => false },
      attributes: {},
      setAttribute(name, value) { this.attributes[name] = String(value); },
      getAttribute(name) {
        if (name.startsWith("data-")) return this.dataset[name.slice(5).replace(/-(\w)/g, (_, c) => c.toUpperCase())];
        return this.attributes[name] ?? null;
      },
      addEventListener(name, listener) { listeners[name] = listener; },
      removeEventListener() {}, append() {}, before(child) { elements.set(`${key} before`, child); },
      remove() {}, focus() {}, scrollIntoView() {},
      getBoundingClientRect: () => ({ top: 0, left: 0, width: 1, height: 1 }),
      querySelector(selector) {
        // Nothing is ever ticked in the stand-in, and no earlier error exists.
        if (selector.includes(":checked") || selector === ".submit-error") return null;
        return find(`${key} ${selector}`);
      },
      querySelectorAll(selector) { return groups.get(selector) || []; }
    };
    return element;
  };
  const find = (selector) => {
    if (!elements.has(selector)) elements.set(selector, makeElement(selector));
    return elements.get(selector);
  };
  const withData = (key, dataset) => Object.assign(find(key), { dataset });
  const languageButtons = ["zh", "en"].map((lang) => withData(`button:${lang}`, { lang }));
  const groups = new Map([
    [".trust-strip span", [0, 1, 2].map((n) => find(`trust:${n}`))],
    [".language-switcher__button", languageButtons],
    ["[data-lang]", languageButtons],
    ["[data-label-zh]", [withData("partner", { labelZh: "服務專線", labelEn: "Service line" })]],
    ["[data-service-copy]", ["zh", "en"].map((serviceCopy) => withData(`service:${serviceCopy}`, { serviceCopy }))]
  ]);
  const document = {
    querySelector: find,
    getElementById: (id) => find(`#${id}`),
    querySelectorAll: (selector) => groups.get(selector) || [],
    createElement: (tag) => makeElement(`<${tag}>`),
    addEventListener() {},
    documentElement: { lang: "" },
    title: ""
  };
  const dump = () => {
    const out = { title: document.title, lang: document.documentElement.lang };
    for (const [key, element] of elements) {
      const seen = {};
      for (const prop of ["innerHTML", "textContent", "placeholder"]) if (element[prop]) seen[prop] = element[prop];
      if (element.lastChild.textContent) seen.lastChild = element.lastChild.textContent;
      if (element.attributes["aria-label"]) seen.aria = element.attributes["aria-label"];
      if (key.startsWith("service:")) seen.hidden = element.hidden;
      if (Object.keys(seen).length) out[key] = seen;
    }
    return JSON.parse(JSON.stringify(out));
  };
  return { document, dump, find, elements };
}

function createPage(lang) {
  const dom = createDocument();
  const state = { response: null };
  const sandbox = {
    document: dom.document,
    console,
    Date: FixedDate,
    localStorage: { getItem: () => lang, setItem() {} },
    navigator: { language: lang },
    requestAnimationFrame: () => 0,
    addEventListener() {}, removeEventListener() {},
    setTimeout, clearTimeout,
    fetch: async (url) => (url === "/api/submit"
      ? { ok: state.response.status < 400, status: state.response.status, json: async () => state.response.body }
      : { ok: false })
  };
  sandbox.window = sandbox;
  sandbox.globalThis = sandbox;
  vm.createContext(sandbox);
  return { ...dom, sandbox, state, run: (code) => vm.runInContext(code, sandbox) };
}

function openQuestionnaire(lang) {
  const page = createPage(lang);
  const scripts = [...read("index.html").matchAll(/<script src="([^"?]+)/g)].map((match) => match[1]);
  scripts.forEach((file) => vm.runInContext(read(file), page.sandbox, { filename: file }));
  return page;
}

const PERSONAS = {
  male: { sex: "男性", pick: "first" },
  female: { sex: "女性", pick: "first" },
  female_all: { sex: "女性", pick: "all" },
  male_all: { sex: "男性", pick: "all" },
  female_last: { sex: "女性", pick: "last" },
  unsure: { sex: "男性", pick: "unsure" }
};

// Answers every question that applies. Repeated, because an answer can make
// further questions applicable.
const ANSWER_ALL = `(function (persona, researchIntake, nationalId) {
  Object.keys(answers).forEach((key) => { delete answers[key]; });
  researchIntakeEntrance = researchIntake;
  collectNationalIdEntrance = nationalId;
  const typed = { birth_year: "1970", height_cm: "165", weight_kg: "60", national_id: "A123456789" };
  for (let pass = 0; pass < 5; pass += 1) questions.forEach((question) => {
    if (question.isComposite || (question.appliesIf && !question.appliesIf(answers))) return;
    const real = (question.options || []).filter((option) => ![question.noneOption, question.unknownOption, "以上皆無"].includes(option));
    let value;
    let source = "baseline";
    if (question.id === "consent_acknowledgement") value = [...question.options];
    else if (question.id === "sex") value = persona.sex;
    else if (question.type === "email") value = "test@example.com";
    else if (question.type === "name") value = "王小明";
    else if (typed[question.id]) value = typed[question.id];
    else if (persona.pick === "unsure") { value = "不確定"; source = "uncertain"; }
    else if (question.type === "number") value = "3";
    else if (question.type === "multi") value = persona.pick === "all" ? real : [persona.pick === "last" ? question.options.at(-1) : real[0]];
    else if (question.type === "single") value = persona.pick === "last" ? question.options.at(-1) : question.options[0];
    else value = "測試文字";
    answers[question.field] = makeAnswerEntry(question, value, source);
  });
})`;

function answerAll(page, persona, researchIntake = false, nationalId = false) {
  page.run(`${ANSWER_ALL}(${JSON.stringify(PERSONAS[persona])}, ${researchIntake}, ${nationalId})`);
}

const SAVE_BUTTONS = [
  "#saveEmailBtn", "#saveFullNameBtn", "#saveShortTextBtn", "#saveLongTextBtn", "#saveNumberBtn",
  "#saveMatrixBtn", "#saveGroupedMatrixBtn", "#saveDietMatrixBtn", "#saveMultiBtn"
];

// setup runs in the page before anything is recorded.
async function recordScreens(lang, setup = "") {
  const screens = {};
  const page = openQuestionnaire(lang);
  if (setup) page.run(setup);
  const { run, find, sandbox } = page;
  screens.landing = page.dump();

  const visitQuestions = (prefix) => {
    const ids = run("questions.map((question) => question.id)");
    ids.forEach((id) => {
      sandbox.__id = id;
      run("var __realCurrent = __realCurrent || getCurrentQuestion; getCurrentQuestion = () => questions.find((question) => question.id === __id);");
      SAVE_BUTTONS.forEach((selector) => { delete find(selector).listeners.click; });
      ["#parseCard", "#questionArea", "#quickOptions", "#consentOptionHint", "#unlockConsentBtn", "#consentScrollStatus"]
        .forEach((selector) => { find(selector).innerHTML = ""; find(selector).textContent = ""; });
      run("renderQuestion()");
      const seen = page.dump();
      screens[`${prefix}/${id}`] = Object.fromEntries(
        ["#questionArea", "#quickOptions", "#guideMessage", "#sectionTitle", "#sectionSummary", "#moduleList",
          "#consentOptionHint", "#unlockConsentBtn", "#consentScrollStatus", "#longTextCounter"]
          .filter((key) => seen[key]).map((key) => [key, seen[key]])
      );
      const button = SAVE_BUTTONS.find((selector) => find(selector).listeners.click);
      if (button && !run("Boolean(forcedReportRecipient)")) {
        find(button).listeners.click();
        screens[`${prefix}/${id}/empty`] = find("#parseCard").innerHTML;
      }
    });
    run("getCurrentQuestion = __realCurrent;");
  };

  visitQuestions("question");
  answerAll(page, "female_all", true, true);
  visitQuestions("answered");
  // The duration titles follow the course answer; "all" picks the first course.
  run("questions.filter((q) => q.id.endsWith('_course')).forEach((q) => { answers[q.field] = makeAnswerEntry(q, q.options[1], 'baseline'); })");
  screens.dynamic_titles = run("JSON.stringify(questions.filter((q) => q.dynamicTitle).map((q) => getQuestionCopy(q).title))");

  for (const [name, read_, end] of [["reached_end", false, true], ["unlocked", true, true]]) {
    run(`consentNoticeRead = ${read_}; consentNoticeReachedEnd = ${end}; setupConsentGate(questions[0]);`);
    screens[`consent/${name}`] = ["#consentOptionHint", "#unlockConsentBtn", "#consentScrollStatus"].map((key) => find(key).textContent);
  }

  run(`forcedReportRecipient = ${JSON.stringify(FORCED)}; applyForcedConsentCopy();`);
  visitQuestions("forced");
  run("forcedReportRecipient = null; consentOptions[0] = consentDataUseOwnEmail;");

  screens.feedback = run("JSON.stringify(modules.map((module) => getModuleFeedback(module.id, 'next')))");
  screens.numbers = run(`JSON.stringify(questions.filter((q) => q.type === "number").map((q) => ["x", "1.5", "0", "99999"].map((value) => getNumberValidationMessage(q, value))))`);
  screens.longtext = run(`JSON.stringify(["", "a".repeat(600)].map((value) => getLongTextValidationMessage({ required: true }, value)))`);
  screens.submit_errors = run(`JSON.stringify([
    buildSubmitErrorMessage({ code: "session_expired", session_ttl_hours: 3 }, 403, currentLang),
    buildSubmitErrorMessage({ code: "session_expired" }, 403, currentLang),
    buildSubmitErrorMessage({}, 502, currentLang)
  ])`);

  for (const persona of ["male", "female_all", "unsure"]) {
    answerAll(page, persona);
    run("renderConfirmation()");
    const seen = page.dump();
    screens[`review/${persona}`] = ["#questionArea", "#sectionTitle", "#sectionSummary", "#guideMessage", "#moduleList"].map((key) => seen[key]);
  }

  const blockers = {
    email: "answers['contact.email'].value = 'broken'",
    birth_year: "answers['demographics.birth_year'].value = '1700'",
    height: "answers['demographics.height_cm'].value = '20'",
    weight: "answers['demographics.weight_kg'].value = '5'",
    bmi: "answers['demographics.height_cm'].value = '250'; answers['demographics.weight_kg'].value = '20'"
  };
  for (const [name, code] of Object.entries(blockers)) {
    answerAll(page, "male");
    run(code);
    screens[`blocked/${name}`] = run("validateContactEmail() || validateCoreMeasurements()");
  }

  const outcomes = {
    sent: { status: 200, body: { record_id: "r1", report_status: "processing" } },
    stored: { status: 202, body: { record_id: "r1", report_status: "pending_model_migration" } },
    expired: { status: 403, body: { code: "session_expired", session_ttl_hours: 2 } },
    failed: { status: 502, body: {} }
  };
  for (const [name, response] of Object.entries(outcomes)) {
    answerAll(page, "male");
    page.state.response = response;
    const pending = run("renderResult()");
    screens[`submitting/${name}`] = find("#runModelBtn").textContent;
    await pending;
    const seen = page.dump();
    screens[`outcome/${name}`] = ["#questionArea", "#sectionTitle", "#sectionSummary", "#guideMessage", "#moduleList", "#runModelBtn",
      ".confirm-panel .result-actions before"].map((key) => seen[key]);
  }

  // The refusal for data that fails the page's own check.
  answerAll(page, "male");
  run("var __validate = validateSubmissionBeforeSend; validateSubmissionBeforeSend = () => { throw new Error('x'); };");
  await run("renderResult()");
  screens["outcome/invalid"] = find(".confirm-panel .result-actions before").textContent;
  run("validateSubmissionBeforeSend = __validate;");
  return screens;
}

// The access-code page carries its own script; see lib/access-gate-view.js.
async function recordGate(lang) {
  const { buildGatedIndexHtml } = require("./access-gate-view");
  const html = buildGatedIndexHtml(read("index.html"));
  const page = createPage(lang);
  const scripts = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map((match) => match[1]);
  scripts.forEach((script) => page.run(script));
  const screens = { page: page.dump() };
  const submit = page.find("#code-form").listeners.submit;
  await submit({ preventDefault() {} });
  screens.invalid = page.find("#code-error").textContent;
  page.sandbox.fetch = async () => { throw new Error("offline"); };
  await submit({ preventDefault() {} });
  screens.offline = page.find("#code-error").textContent;
  return screens;
}

function recordSubmissions(lang) {
  const page = openQuestionnaire(lang);
  const entrances = { normal: [false, false], research: [true, false], national_id: [false, true] };
  const submissions = {};
  const record = (name, persona, entrance) => {
    answerAll(page, persona, ...entrances[entrance]);
    submissions[name] = JSON.parse(page.run("JSON.stringify(storeSubmissionForIntegration())"));
  };
  Object.keys(PERSONAS).forEach((persona) => record(persona, persona, "normal"));
  record("research_intake", "male", "research");
  record("national_id", "female", "national_id");
  return submissions;
}

const decode = (text) => text.replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&amp;/g, "&");

// The words out of the markup: text plus the attributes that are read aloud or
// shown. Markup may be refactored freely; words may not change unnoticed.
function visibleText(value) {
  if (typeof value === "string") {
    const html = value.replace(/<script[\s\S]*?<\/script>/g, " ");
    const attributes = [...html.matchAll(/\b(?:aria-label|placeholder)="([^"]+)"/g)].map((match) => match[1]);
    return [...html.replace(/<[^>]+>/g, "\n").split("\n"), ...attributes]
      .map((line) => decode(line).replace(/\s+/g, " ").trim()).filter(Boolean);
  }
  if (Array.isArray(value)) return value.map(visibleText);
  if (value && typeof value === "object") {
    return Object.fromEntries(Object.entries(value).map(([key, item]) => [key, typeof item === "boolean" ? item : visibleText(item)]));
  }
  return value ?? null;
}

async function record(lang) {
  return { screens: await recordScreens(lang), gate: await recordGate(lang), submissions: recordSubmissions(lang) };
}

module.exports = { createPage, openQuestionnaire, answerAll, record, recordGate, recordScreens, recordSubmissions, visibleText };
