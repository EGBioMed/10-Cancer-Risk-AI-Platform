const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const { loadApp } = require("./lib/load-app-sandbox");
const { collectTexts, toSpokenText, clipFileName, TRIAL_QUESTION_IDS } = require("./lib/read-aloud-texts");
const { buildTrialPage } = require("./lib/read-aloud-trial-page");

const read = (file) => fs.readFileSync(path.join(__dirname, file), "utf8");
const sandbox = {};
vm.runInNewContext(`${read("read-aloud-clips.js")};this.data = globalThis.EGReadAloudClips;`, sandbox);
const data = JSON.parse(JSON.stringify(sandbox.data));
const REGENERATE = "run: node scripts/generate-read-aloud-clips.js";

test("every text of the covered questions has a clip made from its current wording", () => {
  const texts = collectTexts(loadApp({ navigatorLanguage: "zh-TW" }).questions);
  assert.deepEqual(Object.keys(data.clips).sort(), [...texts].sort(), REGENERATE);
  for (const text of texts) {
    assert.equal(data.clips[text], clipFileName(toSpokenText(text), data.voice), `${text} -- ${REGENERATE}`);
  }
  assert.deepEqual(data.trialQuestionIds, TRIAL_QUESTION_IDS);
});

test("clip files exist, are MP3s, and none is left over", () => {
  const wanted = [...new Set(Object.values(data.clips))].sort();
  assert.deepEqual(fs.readdirSync(path.join(__dirname, data.basePath)).sort(), wanted);
  for (const file of wanted) {
    const bytes = fs.readFileSync(path.join(__dirname, data.basePath, file));
    assert(bytes.length > 2000, `${file} is suspiciously small`);
    assert(bytes.subarray(0, 3).toString() === "ID3" || bytes[0] === 0xff, `${file} is not an MP3`);
  }
});

test("symbols are spoken as words", () => {
  assert.equal(toSpokenText("是否明顯「下降」？（超過體重5%）"), "是否明顯下降？超過體重百分之五");
  assert.equal(toSpokenText("30-60 分鐘"), "30到60 分鐘");
});

test("the trial page is the current index.html plus the trial files", () => {
  assert.equal(read("read-aloud-trial.html").replace(/\r\n/gu, "\n"), buildTrialPage(read("index.html")), REGENERATE);
});

test("the real questionnaire and chat pages do not load the trial", () => {
  for (const page of ["index.html", "chat.html"]) assert.doesNotMatch(read(page), /read-aloud/u);
});

test("the trial page says the voice is synthetic", () => {
  assert.match(read("read-aloud-trial.html"), /朗讀聲音由電腦合成/u);
});

test("Azure requests are escaped, retried when throttled, and never leak the key", async () => {
  const { synthesize, VOICE } = require("./lib/azure-speech");
  const calls = [];
  const replies = [new Response("", { status: 429 }), new Response(Buffer.alloc(3000, 1))];
  const options = {
    key: "test-only", region: "eastasia", wait: async () => {},
    fetchImpl: async (url, init) => { calls.push({ url, init }); return replies.shift(); }
  };
  assert.equal((await synthesize("A<B & C", options)).length, 3000);
  assert.equal(calls.length, 2);
  assert.equal(calls[0].url, "https://eastasia.tts.speech.microsoft.com/cognitiveservices/v1");
  assert(calls[0].init.body.includes(`<voice name="${VOICE}">A&lt;B &amp; C</voice>`));

  await assert.rejects(
    synthesize("是", { ...options, fetchImpl: async () => new Response("", { status: 401 }) }),
    (error) => /401/u.test(error.message) && !error.message.includes("test-only")
  );
  await assert.rejects(synthesize("是", { ...options, region: "evil.example/" }), /AZURE_SPEECH_REGION/u);
});
