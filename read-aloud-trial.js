// Turns the questionnaire page into the ten-question read-aloud trial. Loaded
// only by read-aloud-trial.html, after app.js. It replaces a few of app.js's
// global functions, so the real form is not touched. The confirmation page is
// replaced too, and with it the only path that submits answers.
{
  const { trialQuestionIds, ...clipData } = globalThis.EGReadAloudClips;
  const reader = globalThis.EGReadAloud.create(clipData);
  const trialQuestions = trialQuestionIds.map((id) => questions.find((question) => question.id === id));
  const formRenderQuestion = renderQuestion;
  const formSaveAnswer = saveAnswer;

  getActiveQuestions = () => trialQuestions;
  submitSubmission = () => Promise.reject(new Error("The read-aloud trial never submits."));

  saveAnswer = (value, source, structured) => {
    reader.queueReadBack(source === "uncertain" ? null : value);
    formSaveAnswer(value, source, structured);
  };

  renderQuestion = () => {
    formRenderQuestion();
    const question = getCurrentQuestion();
    if (!question) return;
    const copy = getQuestionCopy(question);
    reader.mount({
      questionArea, quickOptions, title: copy.title, note: copy.note,
      rows: question.type === "matrix" ? getCompositeRows(question) : []
    });
  };

  renderConfirmation = () => {
    inputZone.hidden = true;
    panelFooter.hidden = true;
    questionArea.innerHTML = `
      <h2 class="question-title">試聽完成，謝謝您！</h2>
      <p class="question-note">您的回答沒有儲存，也沒有送出。</p>
      <button class="primary-action" id="trialRestartBtn" type="button">重新開始</button>
    `;
    document.querySelector("#trialRestartBtn").addEventListener("click", () => {
      Object.keys(answers).forEach((field) => delete answers[field]);
      currentIndex = 0;
      renderQuestion();
      enterQuestion();
    });
    reader.playReadBack();
  };

  // Chinese clips only. Not saved, so the real form keeps its own language.
  currentLang = "zh";
  currentIndex = 0;
  applyStaticText();
  document.title = "問卷朗讀試聽";
  renderQuestion();
}
