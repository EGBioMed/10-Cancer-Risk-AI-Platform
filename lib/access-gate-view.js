const { languageInfo, pickLanguage, section } = require("../i18n-core");
const { applyLanguageSwitcher } = require("./language-config");

const GATE_MARKERS = {
  langswitch: ["<!--GATE:LANGSWITCH_START-->", "<!--GATE:LANGSWITCH_END-->"],
  cta: ["<!--GATE:CTA_START-->", "<!--GATE:CTA_END-->"],
  workspace: ["<!--GATE:WORKSPACE_START-->", "<!--GATE:WORKSPACE_END-->"],
  scripts: ["<!--GATE:SCRIPTS_START-->", "<!--GATE:SCRIPTS_END-->"]
};

// The storefront that sells a single assessment. Someone who reaches the
// gate without a code has no way forward otherwise: the support address
// below only helps people whose personal link is broken. Kept here rather
// than in an env var because it is the same public product page for every
// visitor -- the gate is never branded (no session, no partner yet), so
// there is no per-partner variant to configure.
const PURCHASE_URL = "https://mdi.eg-bio.com/product/ai-cancer-risk-assessment/";

// Everything the page's script needs, in the languages on offer. It is written
// into the page because someone without a session cannot load /locales/.
function gateCopy(enabled) {
  const copy = Object.fromEntries(enabled.map((code) => [
    code,
    { ...section(code, "gate"), htmlLang: languageInfo(code).htmlLang }
  ]));
  return JSON.stringify(copy).replace(/</g, "\\u003c");
}

const buildGateFormHtml = (enabled) => `
          <section class="validation-card access-gate-panel" aria-labelledby="accessGateTitle">
            <h2 id="accessGateTitle">需要授權才能使用</h2>
            <p id="accessGateDescription">本服務採授權使用制。請使用您的專屬連結，或在下方輸入所屬機構提供的存取代碼以繼續。</p>
            <form class="access-gate-form" id="code-form">
              <label id="accessCodeLabel" for="code-input">存取代碼</label>
              <div class="access-gate-row">
                <input class="access-gate-input" id="code-input" name="code" type="text" autocomplete="off" required minlength="6" placeholder="請輸入存取代碼" />
                <button class="primary-action" id="accessGateSubmit" type="submit">繼續</button>
              </div>
              <p class="access-gate-error" id="code-error" role="alert" hidden></p>
            </form>
            <div class="access-gate-purchase">
              <span class="access-gate-purchase__lead" id="accessGatePurchaseLead">還沒有存取代碼？可以線上購買，付款完成後代碼會寄到您的信箱。</span>
              <a class="access-gate-purchase__link" id="accessGatePurchaseLink" href="${PURCHASE_URL}" target="_blank" rel="noopener noreferrer">取得存取代碼</a>
            </div>
            <p class="access-gate-support" id="accessGateSupport">
              已經有專屬連結卻無法開啟？請聯繫 <a href="mailto:egbiomedai@eg-bio.com">egbiomedai@eg-bio.com</a>。
            </p>
          </section>
          <script>
            (function () {
              var gateLanguage = "zh";
              var copy = ${gateCopy(enabled)};
              var pickLanguage = ${pickLanguage};

              function setText(selector, value) {
                var element = document.querySelector(selector);
                if (element) element.textContent = value;
              }

              function setGateLanguage(language) {
                gateLanguage = copy[language] ? language : "en";
                var selected = copy[gateLanguage];
                document.documentElement.lang = selected.htmlLang;
                document.title = selected.pageTitle;
                setText("#hero-title", selected.heroTitle);
                setText(".hero__subtitle", selected.heroSubtitle);
                var trustStrip = document.querySelector(".trust-strip");
                if (trustStrip) {
                  trustStrip.setAttribute("aria-label", selected.trustLabel);
                  trustStrip.querySelectorAll("span").forEach(function (item, index) {
                    item.textContent = selected.trust[index] || "";
                  });
                }
                setText("#accessGateTitle", selected.gateTitle);
                setText("#accessGateDescription", selected.gateDescription);
                setText("#accessCodeLabel", selected.codeLabel);
                setText("#accessGateSubmit", selected.continueButton);
                setText("#accessGatePurchaseLead", selected.purchaseLead);
                setText("#accessGatePurchaseLink", selected.purchaseButton);
                setText("#footerSummary", selected.footerSummary);
                setText("#serviceDetailsSummary", selected.serviceSummary);
                document.getElementById("code-input").placeholder = selected.codePlaceholder;
                document.getElementById("accessGateSupport").innerHTML = selected.supportHtml;
                var serviceLanguage = document.querySelector('[data-service-copy="' + gateLanguage + '"]') ? gateLanguage : "en";
                document.querySelectorAll("[data-service-copy]").forEach(function (section) {
                  section.hidden = section.getAttribute("data-service-copy") !== serviceLanguage;
                });
                document.querySelectorAll("[data-lang]").forEach(function (button) {
                  var active = button.getAttribute("data-lang") === gateLanguage;
                  button.classList.toggle("is-active", active);
                  button.setAttribute("aria-pressed", String(active));
                });
                var errorEl = document.getElementById("code-error");
                if (!errorEl.hidden) errorEl.textContent = selected.invalidCode;
                try { localStorage.setItem("egbiomed_lang", gateLanguage); } catch (error) {}
              }

              document.querySelectorAll("[data-lang]").forEach(function (button) {
                button.addEventListener("click", function () {
                  setGateLanguage(button.getAttribute("data-lang"));
                });
              });

              var savedLanguage = "";
              try { savedLanguage = localStorage.getItem("egbiomed_lang") || ""; } catch (error) {}
              setGateLanguage(pickLanguage(savedLanguage, navigator.language, Object.keys(copy)));

              document.getElementById("code-form").addEventListener("submit", async function (event) {
                event.preventDefault();
                var button = document.getElementById("accessGateSubmit");
                var errorEl = document.getElementById("code-error");
                var input = document.getElementById("code-input");
                errorEl.hidden = true;
                button.disabled = true;
                try {
                  var response = await fetch("/api/access/redeem-code", {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    credentials: "same-origin",
                    body: JSON.stringify({ code: input.value })
                  });
                  if (response.ok) {
                    window.location.href = "/";
                    return;
                  }
                  errorEl.textContent = copy[gateLanguage].invalidCode;
                  errorEl.hidden = false;
                } catch (error) {
                  errorEl.textContent = copy[gateLanguage].networkError;
                  errorEl.hidden = false;
                } finally {
                  button.disabled = false;
                }
              });
            })();
          </script>`;

function stripMarkerRegion(html, [startMarker, endMarker], replacement = "") {
  const start = html.indexOf(startMarker);
  const end = html.indexOf(endMarker);
  if (start === -1 || end === -1) return html;
  return html.slice(0, start) + replacement + html.slice(end + endMarker.length);
}

function buildGatedIndexHtml(indexHtml, enabled = ["zh", "en"]) {
  let html = applyLanguageSwitcher(String(indexHtml), enabled);
  html = stripMarkerRegion(html, GATE_MARKERS.cta, buildGateFormHtml(enabled));
  html = stripMarkerRegion(html, GATE_MARKERS.workspace);
  html = stripMarkerRegion(html, GATE_MARKERS.scripts);
  return html;
}

module.exports = { GATE_MARKERS, PURCHASE_URL, stripMarkerRegion, buildGatedIndexHtml };
