// Looks up display text. Shared by the questionnaire, the conversational page,
// the access-code page (through the server) and the tests.
//
// Two rules hold everywhere:
//   1. A text missing from a language is shown in English, never in Chinese.
//   2. Only display text goes through here. The Chinese option strings in
//      app.js are the stored values, and they stay the same in every language.
(function attachI18n(root, factory) {
  const isNode = typeof module === "object" && module.exports;
  const api = isNode
    ? factory(require("./locales/registry"), { zh: require("./locales/zh"), en: require("./locales/en") })
    : factory(root.EGLanguages, root.EGLocales);
  if (isNode) module.exports = api;
  else root.EGI18n = api;
}(typeof globalThis !== "undefined" ? globalThis : this, function createI18n(languages, locales) {
  const FALLBACK = "en";

  function languageInfo(code) {
    return languages.find((language) => language.code === code)
      || languages.find((language) => language.code === FALLBACK);
  }

  function lookup(lang, section, key) {
    return locales[lang]?.[section]?.[key] ?? locales[FALLBACK][section]?.[key];
  }

  // Fills {name} placeholders. A name that was not supplied stays visible,
  // so a misspelt placeholder is noticed rather than printed as "undefined".
  function format(template, params = {}) {
    return String(template).replace(/\{(\w+)\}/g, (match, name) => (name in params ? String(params[name]) : match));
  }

  function text(lang, key, params) {
    return format(lookup(lang, "ui", key) ?? key, params);
  }

  // A whole section, with English underneath it.
  function section(lang, name) {
    return { ...locales[FALLBACK][name], ...locales[lang]?.[name] };
  }

  // The language to open in: the saved choice if it is still offered, then the
  // browser's, then English. Self-contained on purpose: the access-code page
  // is sent this function's source (lib/access-gate-view.js).
  function pickLanguage(saved, browserLanguage, enabled) {
    if (enabled.includes(saved)) return saved;
    const preferred = String(browserLanguage || "").toLowerCase().split("-")[0];
    return enabled.includes(preferred) ? preferred : "en";
  }

  return Object.freeze({ languages, locales, languageInfo, lookup, format, text, section, pickLanguage });
}));
