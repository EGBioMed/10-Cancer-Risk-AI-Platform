// Which questions the read-aloud trial covers, and how their on-screen text is
// turned into something a voice can say.
//
// Clips are keyed by the exact text on screen. If a question is reworded and
// nobody regenerates the audio, the new wording simply has no clip, so the
// page can never speak a sentence that differs from the one being shown.
// test-read-aloud.js fails in that case.
const crypto = require("node:crypto");

const TRIAL_QUESTION_IDS = [
  "birth_year",
  "height_cm",
  "weight_change",
  "exercise_time",
  "symptoms_upper_digestive",
  "pap_smear",
  "smoking_ever",
  "smoking_quit",
  "betel_nut",
  "mental_frequency_matrix"
];

// Spoken before the chosen answer. Not part of any question's wording.
const READ_BACK_LEAD = "您選的是";

const DIGITS = ["零", "一", "二", "三", "四", "五", "六", "七", "八", "九"];

// Only how the text sounds changes here, never what it says.
function toSpokenText(text) {
  return text
    .replace(/[「」]/gu, "")
    .replace(/(\d)%/gu, (_, digit) => `百分之${DIGITS[Number(digit)]}`)
    .replace(/(\d+)\s*-\s*(\d+)/gu, "$1到$2")
    .replace(/CIN、HPV/gu, "C I N、H P V")
    .replace(/／/gu, "、")
    .replace(/([？。])（/gu, "$1")
    .replace(/（/gu, "，")
    .replace(/）(?=[？。，；]|$)/gu, "")
    .replace(/）/gu, "，");
}

function clipFileName(spoken, voice) {
  return `${crypto.createHash("sha256").update(`${voice}\n${spoken}`).digest("hex").slice(0, 16)}.mp3`;
}

// Every distinct text the trial questions can put on screen, in Chinese.
function collectTexts(questions, ids = TRIAL_QUESTION_IDS) {
  const byId = (id) => {
    const question = questions.find((item) => item.id === id);
    if (!question) throw new Error(`Read-aloud question no longer exists: ${id}`);
    return question;
  };
  const texts = new Set([READ_BACK_LEAD]);
  for (const id of ids) {
    const question = byId(id);
    texts.add(question.title);
    if (question.note) texts.add(question.note);
    for (const option of question.options || []) texts.add(option);
    for (const rowId of question.rowQuestionIds || []) {
      const row = byId(rowId);
      texts.add(row.matrixLabel);
      for (const option of row.options) texts.add(option);
    }
  }
  return [...texts];
}

module.exports = { TRIAL_QUESTION_IDS, READ_BACK_LEAD, toSpokenText, clipFileName, collectTexts };
