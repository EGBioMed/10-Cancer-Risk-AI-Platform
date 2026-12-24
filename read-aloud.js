// Reads a question and its options aloud from pre-made clips.
//
// It decorates whatever renderQuestion() has just drawn: a control bar under
// the title, and a small speaker beside each option. It never answers a
// question and never touches the answer store.
globalThis.EGReadAloud = (function () {
  const GAP_MS = 350;
  const SLOW_RATE = 0.8;
  // A few samples of silence. iOS only lets a page play sound later on if the
  // same element was started directly inside a tap, so the first tap plays this.
  const SILENCE = "data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEARKwAAIhYAQACABAAZGF0YQAAAAA=";

  function create({ clips, basePath, readBackLead }) {
    const audio = new Audio();
    const blobUrls = new Map();
    let run = 0;
    let unlocked = false;
    let autoRead = false;
    let slow = false;
    let pendingReadBack = null;
    let view = null;

    const hasClip = (text) => Object.hasOwn(clips, text);

    function unlock() {
      if (unlocked) return;
      unlocked = true;
      audio.src = SILENCE;
      audio.play().catch(() => {});
    }

    // Fetched whole rather than streamed: iOS refuses to stream from a server
    // without byte-range support, which server.js does not have.
    function clipUrl(text) {
      const file = clips[text];
      if (!blobUrls.has(file)) {
        const loading = fetch(basePath + file).then((response) => {
          if (!response.ok) throw new Error(`Clip ${file}: HTTP ${response.status}`);
          return response.blob();
        }).then((blob) => URL.createObjectURL(blob));
        loading.catch(() => blobUrls.delete(file));
        blobUrls.set(file, loading);
      }
      return blobUrls.get(file);
    }

    function clearHighlight() {
      document.querySelectorAll(".is-being-read").forEach((element) => element.classList.remove("is-being-read"));
    }

    function setPlaying(playing) {
      if (!view) return;
      view.playButton.textContent = playing ? "■ 停止" : "🔊 聽題目";
      view.playButton.classList.toggle("is-playing", playing);
    }

    function stop() {
      run += 1;
      audio.pause();
      clearHighlight();
      setPlaying(false);
    }

    function playToEnd(url, isCurrent) {
      return new Promise((resolve, reject) => {
        const finish = (settle, value) => {
          ["ended", "error", "pause"].forEach((name) => audio.removeEventListener(name, listeners[name]));
          settle(value);
        };
        const listeners = {
          ended: () => finish(resolve),
          error: () => finish(reject, new Error("The clip could not be played")),
          // Some browsers also send "pause" just before "ended".
          pause: () => { if (!audio.ended && !isCurrent()) finish(resolve); }
        };
        audio.src = url;
        audio.playbackRate = slow ? SLOW_RATE : 1;
        Object.entries(listeners).forEach(([name, listener]) => audio.addEventListener(name, listener));
        audio.play().catch((error) => finish(isCurrent() ? reject : resolve, error));
      });
    }

    async function play(segments, { follow = false } = {}) {
      stop();
      const mine = run;
      const isCurrent = () => run === mine;
      setPlaying(true);
      if (view) view.status.textContent = "";
      try {
        for (let index = 0; index < segments.length; index += 1) {
          const { text, element } = segments[index];
          if (segments[index + 1]) clipUrl(segments[index + 1].text).catch(() => {});
          const url = await clipUrl(text);
          if (!isCurrent()) return;
          clearHighlight();
          if (element?.isConnected) {
            element.classList.add("is-being-read");
            if (follow) element.scrollIntoView({ block: "nearest", behavior: "smooth" });
          }
          await playToEnd(url, isCurrent);
          if (!isCurrent()) return;
          await new Promise((resolve) => setTimeout(resolve, GAP_MS));
          if (!isCurrent()) return;
        }
        clearHighlight();
        setPlaying(false);
      } catch (error) {
        if (!isCurrent()) return;
        stop();
        console.error("Read aloud failed", error);
        if (view) view.status.textContent = "聲音無法播放，請再按一次「聽題目」。";
      }
    }

    function speakerButton(label, segments) {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "read-aloud-speaker";
      button.textContent = "🔊";
      button.setAttribute("aria-label", `朗讀：${label}`);
      button.addEventListener("click", (event) => {
        // Inside a matrix row the speaker sits in the label area.
        event.preventDefault();
        event.stopPropagation();
        unlock();
        play(segments);
      });
      return button;
    }

    // The speaker cannot go inside the option: a button in a button is
    // invalid, and tapping it would answer the question.
    function decorateOptions(quickOptions) {
      return [...quickOptions.querySelectorAll(".option-button")]
        .filter((option) => hasClip(option.dataset.value))
        .map((option) => {
          const segment = { text: option.dataset.value, element: option };
          const wrapper = document.createElement("div");
          wrapper.className = "read-aloud-option";
          if (option.closest(".multi-options--pictures") && !option.classList.contains("option-button--illustrated")) {
            wrapper.classList.add("read-aloud-option--full");
          }
          option.replaceWith(wrapper);
          wrapper.append(option, speakerButton(segment.text, [segment]));
          return segment;
        });
    }

    function decorateMatrix(quickOptions, rows) {
      return rows.flatMap((row) => {
        const element = quickOptions.querySelector(`[data-matrix-row="${row.id}"]`);
        if (!element || !hasClip(row.matrixLabel)) return [];
        const segments = [
          { text: row.matrixLabel, element },
          ...[...element.querySelectorAll(".matrix-choice")].map((choice) => ({
            text: choice.querySelector("input").value, element: choice
          })).filter((segment) => hasClip(segment.text))
        ];
        element.querySelector(".matrix-row-label").append(speakerButton(row.matrixLabel, segments));
        return segments;
      });
    }

    // Call right after a question is drawn. `title` and `note` are the texts on
    // screen; `rows` are the row questions of a matrix.
    function mount({ questionArea, quickOptions, title, note, rows = [] }) {
      stop();
      view = null;
      const readBack = pendingReadBack;
      pendingReadBack = null;
      if (!hasClip(title)) return;

      const heading = questionArea.querySelector(".question-title");
      const segments = [
        { text: title, element: heading },
        ...(hasClip(note) ? [{ text: note, element: questionArea.querySelector(".question-note") }] : []),
        ...decorateOptions(quickOptions),
        ...decorateMatrix(quickOptions, rows)
      ];

      const bar = document.createElement("div");
      bar.className = "read-aloud-bar";
      bar.innerHTML = `
        <button type="button" class="read-aloud-play">🔊 聽題目</button>
        <button type="button" class="read-aloud-toggle" data-toggle="auto" aria-pressed="${autoRead}">自動朗讀</button>
        <button type="button" class="read-aloud-toggle" data-toggle="slow" aria-pressed="${slow}">慢速</button>
        <p class="read-aloud-status" role="status"></p>
      `;
      heading.after(bar);
      const playButton = bar.querySelector(".read-aloud-play");
      view = { playButton, status: bar.querySelector(".read-aloud-status") };
      const playAll = () => play(segments, { follow: true });

      playButton.addEventListener("click", () => {
        unlock();
        if (playButton.classList.contains("is-playing")) stop();
        else playAll();
      });
      bar.querySelector('[data-toggle="auto"]').addEventListener("click", (event) => {
        unlock();
        autoRead = !autoRead;
        event.currentTarget.setAttribute("aria-pressed", String(autoRead));
        if (autoRead) playAll();
        else stop();
      });
      bar.querySelector('[data-toggle="slow"]').addEventListener("click", (event) => {
        slow = !slow;
        audio.playbackRate = slow ? SLOW_RATE : 1;
        event.currentTarget.setAttribute("aria-pressed", String(slow));
      });

      if (autoRead) play([...(readBack || []), ...segments], { follow: true });
    }

    // Call just before moving on. The chosen answers are spoken ahead of the
    // next question, and only while automatic reading is on.
    function queueReadBack(value) {
      const spoken = (Array.isArray(value) ? value : [value]).filter(hasClip);
      pendingReadBack = autoRead && spoken.length ? [readBackLead, ...spoken].map((text) => ({ text })) : null;
    }

    // For a screen with nothing to read, such as the end of the trial.
    function playReadBack() {
      const readBack = pendingReadBack;
      pendingReadBack = null;
      stop();
      view = null;
      if (readBack) play(readBack);
    }

    return { mount, queueReadBack, playReadBack, stop };
  }

  return { create };
}());
