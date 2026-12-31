const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const i18n = require("./i18n-core");
const { applyLanguageSwitcher, parseEnabledLanguages } = require("./lib/language-config");
const { buildGatedIndexHtml } = require("./lib/access-gate-view");
const { recordGate, recordScreens, recordSubmissions, visibleText } = require("./lib/language-screens");

const read = (file) => fs.readFileSync(path.join(__dirname, file), "utf8");
const appSource = read("app.js");
const CHINESE = /[\u3400-\u9fff]/;
const SECTIONS = ["ui", "feedback", "chat", "gate"];
const placeholders = (text) => [...new Set(String(text).match(/\{\w+\}/g) || [])].sort();

// What the stand-in respondent types, and the stand-in clinic. Never translated.
const withoutOwnWords = (text) => ["測試院所", "王小明", "測試文字"].reduce((rest, word) => rest.replaceAll(word, ""), text);

// Every string in a recorded screen, with where it was found.
function strings(value, where = "") {
  if (typeof value === "string") return [[where, value]];
  if (!value || typeof value !== "object") return [];
  return Object.entries(value).flatMap(([key, item]) => strings(item, `${where}/${key}`));
}

test("every language is registered, loaded by both pages, and has the same keys", () => {
  assert.deepEqual(Object.keys(i18n.locales).sort(), i18n.languages.map((language) => language.code).sort());
  for (const page of ["index.html", "chat.html"]) {
    const scripts = [...read(page).matchAll(/<script src="([^"?]+)/g)].map((match) => match[1]);
    const needed = ["locales/registry.js", ...i18n.languages.map(({ code }) => `locales/${code}.js`), "i18n-core.js", "app.js"];
    const positions = needed.map((file) => scripts.indexOf(file));
    assert(positions.every((position) => position >= 0), `${page} is missing one of ${needed.join(", ")}`);
    assert.deepEqual(positions, [...positions].sort((a, b) => a - b), `${page} loads them in the wrong order`);
  }
  for (const { code } of i18n.languages) {
    for (const section of SECTIONS) {
      const own = i18n.locales[code][section];
      const english = i18n.locales.en[section];
      assert.deepEqual(Object.keys(own).sort(), Object.keys(english).sort(), `${code}.${section}`);
      for (const key of Object.keys(english)) {
        assert.deepEqual(placeholders(own[key]), placeholders(english[key]), `${code}.${section}.${key} placeholders`);
        if (code !== "zh") assert.doesNotMatch(String(own[key]), CHINESE, `${code}.${section}.${key}`);
      }
    }
  }
});

test("every text the questionnaire asks for exists, and none is left over", () => {
  const known = Object.keys(i18n.locales.en.ui);
  const used = [...appSource.matchAll(/(?:\bui\(|EGI18n\.text\(lang, )([^)]*)/g)]
    .flatMap((match) => [...match[1].split("{")[0].matchAll(/"(\w+)"/g)].map((key) => key[1]));
  assert(used.length > 150, `only found ${used.length} uses`);
  assert.deepEqual([...new Set(used)].filter((key) => !known.includes(key)), []);
  assert.deepEqual(known.filter((key) => !used.includes(key)), []);
});

test("no code asks whether the language is English", () => {
  // A third language fails such a check and is shown Chinese.
  for (const file of ["app.js", "chat.js", "lib/access-gate-view.js"]) {
    assert.doesNotMatch(read(file), /\b(?:currentLang|lang|language|gateLanguage)\s*[!=]==?\s*["']en["']|isEnglish/, file);
  }
});

test("changing the language changes nothing that is sent except the language itself", () => {
  const [chinese, ...others] = i18n.languages.map(({ code }) => [code, recordSubmissions(code)]);
  // Exactly these two keys may differ, wherever they occur.
  const strip = (submissions) => JSON.parse(JSON.stringify(submissions, (key, value) =>
    (key === "language" || key === "report_language" ? undefined : value)));
  for (const [code, submissions] of others) {
    assert.deepEqual(strip(submissions), strip(chinese[1]), code);
    for (const submission of Object.values(submissions)) {
      assert.equal(submission.language, code);
      assert.equal(submission.report_language, i18n.languageInfo(code).reportLanguage);
    }
  }
});

test("no screen in a language other than Chinese shows Chinese", async () => {
  for (const { code } of i18n.languages.filter((language) => language.code !== "zh")) {
    const seen = strings(visibleText({ screens: await recordScreens(code), gate: await recordGate(code) }));
    assert(seen.length > 5000, `only ${seen.length} strings recorded`);
    const leaked = seen.filter(([, text]) => CHINESE.test(withoutOwnWords(text)));
    assert.deepEqual(leaked.slice(0, 5), [], code);
  }
});

test("a language with missing texts shows its own where it has them and English elsewhere", async () => {
  const screens = visibleText(await recordScreens("en", `
    EGLocales.xx = { ui: { start: "XX start" }, options: { "女性": "XX female" } };
    currentLang = "xx";
    applyStaticText();
  `));
  const seen = strings(screens);
  assert(seen.some(([, text]) => text === "XX start"));
  assert(seen.some(([, text]) => text === "XX female"));
  assert(seen.some(([, text]) => text === "Male"));
  assert.deepEqual(seen.filter(([, text]) => CHINESE.test(withoutOwnWords(text))).slice(0, 5), []);
});

test("the page opens in the saved language only while that language is offered", () => {
  const enabled = ["zh", "en"];
  assert.equal(i18n.pickLanguage("en", "zh-TW", enabled), "en");
  assert.equal(i18n.pickLanguage(null, "zh-TW", enabled), "zh");
  assert.equal(i18n.pickLanguage(null, "id-ID", enabled), "en");
  assert.equal(i18n.pickLanguage("id", "ru", enabled), "en");
  assert.equal(i18n.pickLanguage("id", "en", [...enabled, "id"]), "id");
  assert.equal(i18n.pickLanguage(null, "id-ID", [...enabled, "id"]), "id");
});

test("ENABLED_LANGUAGES adds languages, never removes the two required ones, and survives a typo", () => {
  const warnings = [];
  assert.deepEqual(parseEnabledLanguages(undefined), ["zh", "en"]);
  assert.deepEqual(parseEnabledLanguages("en"), ["zh", "en"]);
  assert.deepEqual(parseEnabledLanguages("zh, en, nope", (text) => warnings.push(text)), ["zh", "en"]);
  assert.match(warnings[0], /nope/);
});

test("the menu is written from the languages on offer", () => {
  const index = read("index.html").replace(/\r\n/g, "\n");
  assert.equal(applyLanguageSwitcher(index, ["zh", "en"]), index, "index.html's own menu should match the default");
  assert.equal(applyLanguageSwitcher("<p>no menu</p>", ["zh", "en"]), "<p>no menu</p>");
  assert.doesNotMatch(applyLanguageSwitcher(index, ["en"]), /data-lang="zh"/);
});

test("the access-code page carries its texts and does not depend on files behind the gate", () => {
  const html = buildGatedIndexHtml(read("index.html"));
  assert.doesNotMatch(html, /src="(?:locales\/|i18n-core)/);
  assert(html.includes(JSON.stringify(i18n.locales.zh.gate.invalidCode)));
  assert(html.includes(JSON.stringify(i18n.locales.en.gate.invalidCode)));
});
