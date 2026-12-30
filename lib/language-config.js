const { languages } = require("../i18n-core");

// Chinese is the language the questionnaire is defined in and English is the
// fallback for every other one, so neither can be switched off.
const REQUIRED = ["zh", "en"];

const SWITCHER_START = "<!--GATE:LANGSWITCH_START-->";
const SWITCHER_END = "<!--GATE:LANGSWITCH_END-->";

// ENABLED_LANGUAGES is a comma-separated list such as "zh,en,id". Unset means
// Chinese and English. A code this build does not know is reported and
// skipped: a typo must not take the site down, or offer a language with no text.
function parseEnabledLanguages(value, warn = console.warn) {
  const requested = String(value || "").split(",").map((code) => code.trim()).filter(Boolean);
  const known = languages.map((language) => language.code);
  const unknown = requested.filter((code) => !known.includes(code));
  if (unknown.length) warn(`ENABLED_LANGUAGES: ignoring unknown language ${unknown.join(", ")}`);
  return known.filter((code) => REQUIRED.includes(code) || requested.includes(code));
}

// Writes the language menu into a page. The browser takes its list of allowed
// languages from this menu, so a saved choice that has since been switched off
// is not used. A page without the markers is returned unchanged.
function applyLanguageSwitcher(html, enabled) {
  const start = html.indexOf(SWITCHER_START);
  const end = html.indexOf(SWITCHER_END);
  if (start === -1 || end === -1) return html;
  const buttons = languages.filter((language) => enabled.includes(language.code)).map((language, index) =>
    `            <button class="language-switcher__button${index === 0 ? " is-active" : ""}" type="button" data-lang="${language.code}">${language.nativeName}</button>`);
  return `${html.slice(0, start)}${SWITCHER_START}
          <div class="language-switcher" aria-label="Language">
${buttons.join("\n")}
          </div>
          ${html.slice(end)}`;
}

module.exports = { parseEnabledLanguages, applyLanguageSwitcher };
