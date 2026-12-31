(function conversationalIntake() {
  "use strict";

  // The conversational front end. It owns the words and the markup and nothing
  // else: what to ask next is chat-session.js, what a reply means is
  // answer-resolver.js, and what may be written is answer-intake.js.
  //
  // It borrows app.js's question definitions and submission builders rather
  // than restating them. Classic scripts share a global lexical environment, so
  // the `const questions` / `const answers` at the top of app.js are reachable
  // here by name -- which is the whole design: one questionnaire, one set of
  // feature-row builders, one contract. A second copy of 84 questions is a
  // second thing to keep in step with the manifest, and it would drift.
  //
  // Everything is built with textContent and createElement rather than
  // innerHTML. The text going onto this page includes what the person just
  // typed, and a questionnaire that renders a respondent's own words is not a
  // place to be clever about escaping.

  const CLASSIFY_ENDPOINT = "/api/chat/classify";

  const transcript = document.querySelector("#transcript");
  const optionsArea = document.querySelector("#options");
  const composer = document.querySelector("#composer");
  const input = document.querySelector("#reply");
  const progressBar = document.querySelector("#progressBar");
  const progressText = document.querySelector("#progressText");

  const lang = typeof currentLang === "string" ? currentLang : "zh";
  const copy = EGI18n.section(lang, "chat");

  // Escalation goes to the server, which holds the API key and builds the
  // request from its own copy of the questionnaire. This function sends the
  // question's id and the sentence, and gets back indices, or a number for a
  // number question -- never text. If
  // the endpoint is unconfigured, unreachable, rate-limited or slow, it
  // answers null, which the resolver reads as unresolved and the session turns
  // into asking again: the questionnaire works whether or not a model is
  // behind it, and a bad day for the model is a slightly more repetitive
  // conversation rather than a broken one.
  async function classifyRemotely(question, utterance, context) {
    const text = Array.isArray(utterance) ? utterance.join("；") : String(utterance ?? "");
    const body = { question_id: question.id, utterance: text };
    // What the page actually said, when that was not the question itself --
    // "您的意思比較接近哪一個？" after an ambiguity, say. The server caps it.
    if (context && typeof context.asked === "string" && context.asked.trim()) {
      body.asked = context.asked.slice(0, 300);
    }
    let payload;
    try {
      const response = await fetch(CLASSIFY_ENDPOINT, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body)
      });
      if (!response.ok) return null;
      payload = await response.json();
    } catch (error) {
      return null;
    }

    // A number question comes back as { value }: a number, never text, and
    // the resolver still holds it to the form's bounds.
    if (question.type === "number") {
      if (!payload || payload.ok !== true) return null;
      return typeof payload.value === "number" && Number.isFinite(payload.value) ? payload.value : null;
    }
    if (!payload || payload.ok !== true || !Array.isArray(payload.indices)) return null;
    if (payload.indices.length === 0) return null;
    if (question.type === "multi") return payload.indices;
    return payload.indices.length === 1 ? payload.indices[0] : null;
  }

  const session = EGChatSession.createChatSession({
    app: { questions, answers, makeAnswerEntry },
    numberBounds: getNumberBounds,
    classifier: classifyRemotely,
    // Numbers and model-interpreted answers are said back before they count.
    readBack: EGChatSession.readBackPolicy,
    source: "chat"
  });

  let awaitingMultiSelection = null;

  function say(text, who) {
    const line = document.createElement("div");
    line.className = `bubble bubble--${who}`;
    line.textContent = text;
    transcript.appendChild(line);
    transcript.scrollTop = transcript.scrollHeight;
    return line;
  }

  // The question's own picture, if app.js gives it one, as a bubble of its
  // own right under the question.
  function showQuestionPicture(question) {
    const picture = typeof questionIllustrationFor === "function" ? questionIllustrationFor(question) : null;
    if (!picture) return;
    const bubble = document.createElement("div");
    bubble.className = "bubble bubble--bot bubble--picture";
    const image = document.createElement("img");
    image.src = picture;
    image.alt = "";
    bubble.appendChild(image);
    transcript.appendChild(bubble);
    transcript.scrollTop = transcript.scrollHeight;
  }

  function note(text) {
    const line = document.createElement("div");
    line.className = "note";
    line.textContent = text;
    transcript.appendChild(line);
    transcript.scrollTop = transcript.scrollHeight;
  }

  function questionText(question) {
    if (typeof getQuestionCopy === "function") {
      const written = getQuestionCopy(question);
      if (written && written.title) return written.title;
    }
    return lang !== "zh" && question.titleEn ? question.titleEn : question.title;
  }

  function clearOptions() {
    optionsArea.replaceChildren();
    awaitingMultiSelection = null;
  }

  // A chip is the option's words, plus -- where app.js has one -- a shape for
  // yes / no / not sure, or a picture of the symptom. Both are decoration: what
  // a tap sends is still the option string, set by the caller.
  function chip(label, onClick, selected, question) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "chip";
    if (selected) button.classList.add("chip--on");

    const picture = typeof illustrationFor === "function" ? illustrationFor(label, question) : null;
    const icon = typeof answerIconFor === "function" ? answerIconFor(label) : null;
    if (picture) {
      button.classList.add("chip--card");
      const image = document.createElement("img");
      image.src = picture;
      image.alt = "";
      image.className = "chip__picture";
      button.appendChild(image);
    } else if (icon) {
      button.classList.add("chip--icon");
      const mark = document.createElement("span");
      mark.className = `answer-icon answer-icon--${icon}`;
      mark.setAttribute("aria-hidden", "true");
      button.appendChild(mark);
    }
    const words = document.createElement("span");
    words.textContent = label;
    button.appendChild(words);

    button.addEventListener("click", onClick);
    return button;
  }

  // Tapping an option sends the option -- the exact string out of
  // question.options, not the label as rendered and not a reconstruction of it.
  // That is what makes the tap path incapable of the near-miss that
  // answer-intake.js exists to catch, and it is why the chips are offered at
  // all rather than insisting on free text.
  function renderOptions(question, turn) {
    clearOptions();
    const offered = turn.kind === "disambiguate" && turn.pending && turn.pending.candidates
      ? turn.pending.candidates
      : question.options;
    if (!Array.isArray(offered) || offered.length === 0) return;

    if (question.type === "multi") {
      const chosen = new Set();
      awaitingMultiSelection = chosen;
      const hint = document.createElement("p");
      hint.className = "options__hint";
      hint.textContent = copy.multiHint;
      optionsArea.appendChild(hint);

      for (const option of offered) {
        const button = chip(option, () => {
          if (chosen.has(option)) chosen.delete(option);
          else chosen.add(option);
          button.classList.toggle("chip--on", chosen.has(option));
        }, false, question);
        optionsArea.appendChild(button);
      }

      const confirm = document.createElement("button");
      confirm.type = "button";
      confirm.className = "chip chip--confirm";
      confirm.textContent = copy.multiConfirm;
      confirm.addEventListener("click", () => {
        if (chosen.size === 0) return;
        reply([...chosen], [...chosen].join("、"));
      });
      optionsArea.appendChild(confirm);
      // CC BY pictures need their credit beside them (see app.js).
      const credit = typeof illustrationCreditFor === "function" ? illustrationCreditFor(offered) : null;
      if (credit) {
        const note = document.createElement("p");
        note.className = "options__hint illustration-credit";
        note.textContent = credit;
        optionsArea.appendChild(note);
      }
      return;
    }

    for (const option of offered) {
      optionsArea.appendChild(chip(option, () => reply(option, option), false, question));
    }
  }

  function renderProgress() {
    const { answered, applicable } = session.progress();
    const percent = applicable === 0 ? 0 : Math.round((answered / applicable) * 100);
    progressBar.style.width = `${percent}%`;
    progressBar.parentElement.setAttribute("aria-valuenow", String(percent));
    progressText.textContent = EGI18n.format(copy.progress, { done: answered, total: applicable });
  }

  function retryLine(question) {
    if (question.type === "number") return copy.retryNumber;
    if (!Array.isArray(question.options) || question.options.length === 0) return copy.retryNoOptions;
    return copy.retry;
  }

  function readBackText(value) {
    return Array.isArray(value) ? value.join("、") : String(value ?? "");
  }

  // Units for the big read-back figure. Said aloud, "46" is easy to mishear as
  // "40"; written large with its unit, the mistake is visible (test 2's
  // weight error was exactly this).
  function readBackUnit(question) {
    if (!question) return { before: "", after: "" };
    if (question.id === "birth_year") return { before: copy.birthYearBefore, after: copy.birthYearAfter };
    if (question.id === "height_cm") return { before: "", after: copy.heightAfter };
    if (question.id === "weight_kg") return { before: "", after: copy.weightAfter };
    if (question.repeatCount) return { before: "", after: copy.countAfter };
    if (question.intervalDays) return { before: "", after: copy.daysAfter };
    return { before: "", after: "" };
  }

  // The read-back: the answer as understood, shown large, and two buttons.
  // Typing works too ("著", "毋著", "對", "不對"); the buttons send the same
  // words. The card's text is the whole sentence, so the log still reads as
  // one line to a screen reader.
  function readBackCard(turn, unclear) {
    const card = document.createElement("div");
    card.className = "bubble bubble--bot readback";
    const lead = document.createElement("p");
    lead.className = "readback__lead";
    lead.textContent = unclear ? copy.readBackLeadUnclear : copy.readBackLead;
    const value = document.createElement("p");
    value.className = "readback__value";
    const unit = turn.question && turn.question.type === "number" ? readBackUnit(turn.question) : { before: "", after: "" };
    value.textContent = `${unit.before}${readBackText(turn.value)}${unit.after}`;
    const picture = typeof illustrationFor === "function" && !Array.isArray(turn.value) ? illustrationFor(turn.value, turn.question) : null;
    const ask = document.createElement("p");
    ask.className = "readback__ask";
    ask.textContent = copy.readBackAsk;
    card.append(lead, value);
    if (picture) {
      const image = document.createElement("img");
      image.src = picture;
      image.alt = "";
      image.className = "readback__picture";
      card.appendChild(image);
    }
    card.appendChild(ask);
    transcript.appendChild(card);
    transcript.scrollTop = transcript.scrollHeight;
  }

  function askConfirmation(turn, unclear) {
    readBackCard(turn, unclear);
    clearOptions();
    optionsArea.appendChild(chip(copy.confirmYes, () => reply(copy.confirmYes, copy.confirmYes)));
    optionsArea.appendChild(chip(copy.confirmNo, () => reply(copy.confirmNo, copy.confirmNo)));
    input.disabled = false;
    input.focus();
  }

  function ask(previous) {
    renderProgress();
    const turn = session.next();
    if (turn.done) return finish();

    if (turn.kind === "confirm") {
      askConfirmation(turn, previous && previous.status === "confirm_unclear");
      return undefined;
    }
    if (turn.kind === "correct") say(copy.corrected, "bot");

    // The words the reply will be answering, for the classifier. After an
    // ambiguity that is the follow-up and the readings offered, not the
    // original question.
    lastAsked = turn.kind === "disambiguate" && turn.pending && turn.pending.candidates
      ? `${copy.disambiguate} ${turn.pending.candidates.join("／")}`
      : questionText(turn.question);

    // The generic retry line points at options. On a question that has none,
    // that is an instruction the page cannot honour, so it gets its own wording.
    if (turn.kind === "retry") {
      say(turn.pending && turn.pending.reason === "contradictory_selection"
        ? copy.contradictory
        : turn.pending && turn.pending.reason === "too_long"
          ? EGI18n.format(copy.tooLong, { max: turn.question.maxLength })
          : retryLine(turn.question), "bot");
    }
    else if (turn.kind === "disambiguate") say(copy.disambiguate, "bot");
    // A correction lands here too: after "好的，那我們再一次。" the question
    // itself is repeated, not just "try again".
    else {
      say(questionText(turn.question), "bot");
      showQuestionPicture(turn.question);
    }

    renderOptions(turn.question, turn);
    input.disabled = false;
    input.focus();
    return undefined;
  }

  // Async now that a reply may wait on the server. The composer is disabled
  // while it does: without that, pressing send twice attributes the second
  // sentence to whichever question the first one advanced to.
  let inFlight = false;
  let lastAsked = "";
  async function reply(utterance, shown) {
    if (inFlight) return;
    inFlight = true;
    say(shown, "me");
    clearOptions();
    input.disabled = true;

    let result;
    try {
      result = await session.receiveAsync(utterance, { asked: lastAsked });
    } finally {
      inFlight = false;
      input.disabled = false;
    }

    if (result.status === "declined" || result.status === "gave_up") {
      note(result.status === "declined" ? copy.declined : copy.gaveUp);
    } else if (result.status === "blocked") {
      // Say what is still needed. "This cannot be skipped" is true and useless
      // to someone who did answer -- they ticked two of three consent items,
      // or gave an address with a typo in it.
      const reason = result.pending && result.pending.reason;
      const missing = reason === "incomplete_consent" ? result.pending.detail : null;
      say(
        missing ? copy.consentIncomplete + "\n\n" + missing.join("\n\n")
          : reason === "invalid_email" ? copy.invalidEmail
          : copy.blocked,
        "bot"
      );
      // Re-render the same question's options so the way forward is visible
      // rather than implied.
      const turn = session.next();
      if (!turn.done) renderOptions(turn.question, turn);
      renderProgress();
      return;
    }

    ask(result);
  }

  // The two checks app.js runs in renderResult() before it will submit. The
  // conversation reached submission without them, so an address like "王小明"
  // or a height and weight that cannot belong to the same person went through
  // -- and for the free line the email is the deliverable, so an unreachable
  // address means answering eighty questions and receiving nothing.
  //
  // Both are now prevented when the answer is given (answer-intake.js checks
  // the address, answer-resolver.js the ranges), so this is a backstop for
  // what only becomes visible once several answers exist: the BMI implied by
  // height and weight together. It reopens the questions rather than refusing
  // to submit, because in a conversation there is no "go back" -- refusing
  // would leave the person finished and stuck.
  //
  // All three measurements are reopened rather than the one at fault: the
  // check reports a message, not a field, and asking one extra question is
  // better than guessing wrong and looping.
  const FINAL_CHECKS = [
    { validate: () => validateContactEmail(), reopen: ["email"] },
    { validate: () => validateCoreMeasurements(), reopen: ["birth_year", "height_cm", "weight_kg"] }
  ];

  function firstFinalProblem() {
    for (const check of FINAL_CHECKS) {
      let message = "";
      try {
        message = check.validate();
      } catch (error) {
        continue;
      }
      if (message) return { message, reopen: check.reopen };
    }
    return null;
  }

  async function finish() {
    const problem = firstFinalProblem();
    if (problem && session.reopen(problem.reopen) > 0) {
      say(problem.message, "bot");
      ask();
      return;
    }

    clearOptions();
    input.disabled = true;
    say(copy.done, "bot");
    try {
      const submission = storeSubmissionForIntegration();
      await submitSubmission(submission);
      say(copy.submitted, "bot");
    } catch (error) {
      // userMessage is the wording app.js already writes for a lapsed session
      // or a rejected submission; repeating it here keeps one explanation of
      // each failure rather than a second one that drifts.
      say(copy.failed + (error.userMessage || error.message), "bot");
    }
  }

  composer.addEventListener("submit", (event) => {
    event.preventDefault();
    const text = input.value.trim();
    if (!text) return;
    input.value = "";
    // Free text on a multi question is handed over as one item: the rules match
    // it whole if it is an option, and otherwise it escalates. Splitting a
    // sentence into items is the classifier's job, and guessing at it here
    // with a comma split would quietly drop whatever did not split cleanly.
    reply(awaitingMultiSelection ? [text] : text, text);
  });

  document.querySelector("#skip").addEventListener("click", () => {
    reply(lang === "zh" ? "不確定" : "unknown", copy.skip);
  });

  say(copy.intro, "bot");
  ask();
}());
