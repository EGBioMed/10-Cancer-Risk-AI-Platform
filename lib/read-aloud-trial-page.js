// The trial page is index.html with extra files loaded, so it always shows the
// real questionnaire screens rather than a copy that drifts from them.
// index.html itself is not changed by the trial.
function replaceOnce(html, search, replacement) {
  if (html.split(search).length !== 2) throw new Error(`index.html must contain exactly one: ${search}`);
  return html.replace(search, () => replacement);
}

function buildTrialPage(indexHtml) {
  let html = indexHtml.replace(/\r\n/gu, "\n");
  html = replaceOnce(html, "  </head>", '    <link rel="stylesheet" href="read-aloud.css?v=local" />\n  </head>');
  html = replaceOnce(html, "<body>", '<body class="read-aloud-trial">');
  html = replaceOnce(html, "      <!--GATE:WORKSPACE_START-->", `      <header class="trial-banner">
        <h1>問卷朗讀試聽</h1>
        <p>共 10 題，用來試聽國語朗讀。您的回答不會儲存，也不會送出。朗讀聲音由電腦合成。</p>
      </header>

      <!--GATE:WORKSPACE_START-->`);
  return replaceOnce(html, '  <script src="app.js?v=local"></script>', `  <script src="app.js?v=local"></script>
  <script src="read-aloud-clips.js?v=local"></script>
  <script src="read-aloud.js?v=local"></script>
  <script src="read-aloud-trial.js?v=local"></script>`);
}

module.exports = { buildTrialPage };
