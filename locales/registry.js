// The languages this platform knows about. Being listed here does not switch a
// language on: the server decides that with ENABLED_LANGUAGES (see
// lib/language-config.js).
//
//   code           stored in the browser and sent as `language`
//   nativeName     what the language calls itself, for the menu
//   htmlLang       the page's lang attribute
//   reportLanguage sent as `report_language`; only languages the report
//                  backend can write
//   listSeparator  between the items of a multiple answer on the review page
(function attachRegistry(root, languages) {
  if (typeof module === "object" && module.exports) module.exports = languages;
  else root.EGLanguages = languages;
}(typeof globalThis !== "undefined" ? globalThis : this, [
  { code: "zh", nativeName: "中文", htmlLang: "zh-Hant", reportLanguage: "zh-Hant", listSeparator: "、" },
  { code: "en", nativeName: "English", htmlLang: "en", reportLanguage: "en", listSeparator: ", " }
]));
