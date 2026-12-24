// Speech from Azure's prebuilt neural voices. Microsoft's Product Terms allow
// commercial use of this audio for the paid tier (S0) only, so do not generate
// production clips with a free (F0) resource.
const VOICE = "zh-TW-HsiaoChenNeural";
const OUTPUT_FORMAT = "audio-24khz-96kbitrate-mono-mp3";
const MAX_ATTEMPTS = 4;

const escapeXml = (text) => text.replace(/&/gu, "&amp;").replace(/</gu, "&lt;").replace(/>/gu, "&gt;");

function buildSsml(text, voice = VOICE) {
  return `<speak version="1.0" xmlns="http://www.w3.org/2001/10/synthesis" xml:lang="zh-TW"><voice name="${voice}">${escapeXml(text)}</voice></speak>`;
}

// Never puts the key in an error message.
async function synthesize(text, { key, region, fetchImpl = fetch, wait = (ms) => new Promise((done) => setTimeout(done, ms)) }) {
  if (!key || !region) throw new Error("AZURE_SPEECH_KEY and AZURE_SPEECH_REGION are required");
  if (!/^[a-z0-9]+$/u.test(region)) throw new Error("AZURE_SPEECH_REGION must look like: eastasia");
  for (let attempt = 1; ; attempt += 1) {
    const response = await fetchImpl(`https://${region}.tts.speech.microsoft.com/cognitiveservices/v1`, {
      method: "POST",
      headers: {
        "Ocp-Apim-Subscription-Key": key,
        "Content-Type": "application/ssml+xml",
        "X-Microsoft-OutputFormat": OUTPUT_FORMAT,
        "User-Agent": "read-aloud-clips"
      },
      body: buildSsml(text),
      signal: AbortSignal.timeout(30000)
    });
    if (response.ok) {
      const audio = Buffer.from(await response.arrayBuffer());
      if (audio.length < 2000) throw new Error(`Azure Speech returned no usable audio for: ${text}`);
      return audio;
    }
    const retryable = response.status === 429 || response.status >= 500;
    if (!retryable || attempt === MAX_ATTEMPTS) {
      const hint = response.status === 401 || response.status === 403 ? " (check the key and that the region matches it)" : "";
      throw new Error(`Azure Speech answered ${response.status}${hint}`);
    }
    await wait(attempt * 5000);
  }
}

module.exports = { VOICE, buildSsml, synthesize };
