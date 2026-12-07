const CDNS = [
  "https://cdn.jsdelivr.net/npm/onnxruntime-web@1.20.1/dist/",
  "https://unpkg.com/onnxruntime-web@1.20.1/dist/",
];
let ORT = null;
let session, config, phonemize;
const VERSION = "ku-1";

const status = (text, progress) => postMessage({ type: "status", text, progress });

for (const base of CDNS) {
  try {
    importScripts(base + "ort.wasm.min.js", "phonemize-ku.js");
    if (typeof ort !== "undefined" && typeof globalThis.loadKurmanciPhonemizer === "function") {
      ORT = base;
      break;
    }
  } catch (error) {
    // try the next mirror
  }
}
if (!ORT) {
  postMessage({ type: "error", message: "Could not load the model runtime. Check your connection and browser settings.", plain: true });
}

async function fetchBytes(url, label) {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`${url}: ${response.status}`);
  const total = Number(response.headers.get("content-length")) || 0;
  if (!response.body || !total) return new Uint8Array(await response.arrayBuffer());
  const reader = response.body.getReader();
  const chunks = [];
  let received = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    chunks.push(value);
    received += value.length;
    status(label, received / total);
  }
  const bytes = new Uint8Array(received);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.length;
  }
  return bytes;
}

async function download(url, label) {
  const key = `${url}?v=${VERSION}`;
  let store = null;
  try {
    store = await caches.open("zerre-kurmanci-" + VERSION);
    const hit = await store.match(key);
    if (hit) return new Uint8Array(await hit.arrayBuffer());
  } catch (error) {
    store = null;
  }
  const bytes = await fetchBytes(key, label);
  if (store) store.put(key, new Response(bytes)).catch(() => {});
  return bytes;
}

const PEAK = 0.99;
function limitPeak(samples) {
  let loudest = 0;
  for (let index = 0; index < samples.length; index++) loudest = Math.max(loudest, Math.abs(samples[index]));
  if (loudest > PEAK) for (let index = 0; index < samples.length; index++) samples[index] *= PEAK / loudest;
  return samples;
}

async function synthesize(phones, voice, speed) {
  const count = phones.ids.length;
  const integers = (values) =>
    new ort.Tensor("int64", BigInt64Array.from(values.map(BigInt)), [1, count]);
  const scalar = (value) => new ort.Tensor("float32", Float32Array.from([value]), [1]);
  const output = await session.run({
    tokens: integers(phones.ids),
    stress: integers(phones.stress),
    voice: new ort.Tensor("int64", BigInt64Array.from([BigInt(voice)]), [1]),
    speed: scalar(speed),
    pitch_shift: scalar(0),
    pitch_range: scalar(1),
  });
  return output.audio.data;
}

async function speak({ id, text, voice, speed }) {
  const started = performance.now();
  const sentences = text.replace(/\s+/g, " ").trim().split(/(?<=[.!?…])\s+/).filter(Boolean);
  for (let i = 0; i < sentences.length; i++) {
    if (phonemize(sentences[i])?.ids.length <= 160) continue;
    const words = sentences[i].split(" ");
    if (words.length < 2) continue;
    const middle = Math.ceil(words.length / 2);
    sentences.splice(i--, 1, words.slice(0, middle).join(" "), words.slice(middle).join(" "));
  }
  const chunks = [];
  let phonemeTime = 0;
  let modelTime = 0;
  for (let index = 0; index < sentences.length; index++) {
    const mark = performance.now();
    const phones = phonemize(sentences[index]);
    phonemeTime += performance.now() - mark;
    if (!phones) continue;
    if (phones.ids.length > 160) throw new Error("A word is too long to synthesize.");
    const before = performance.now();
    const audio = await synthesize(phones, voice, speed);
    modelTime += performance.now() - before;
    chunks.push(audio);
    const heard = limitPeak(audio.slice());
    postMessage({ type: "sentence", id, index, total: sentences.length,
      phonemes: phones.symbols.join(" "), audio: heard, sampleRate: config.sample_rate }, [heard.buffer]);
  }
  if (!chunks.length) {
    postMessage({ type: "error", id, message: "No text could be pronounced.", plain: true });
    return;
  }
  const length = chunks.reduce((sum, chunk) => sum + chunk.length, 0);
  const audio = new Float32Array(length);
  let offset = 0;
  for (const chunk of chunks) {
    audio.set(chunk, offset);
    offset += chunk.length;
  }
  postMessage({ type: "done", id, audio: limitPeak(audio), sampleRate: config.sample_rate,
    phonemeTime, modelTime, totalTime: performance.now() - started }, [audio.buffer]);
}

onmessage = async ({ data }) => {
  try {
    if (data.type === "load") {
      if (!ORT) throw new Error("Could not load ONNX Runtime.");
      status("Loading the Kurmancî phonemizer");
      const response = await fetch(`model.json?v=${VERSION}`);
      if (!response.ok) throw new Error(`Could not read the model configuration (${response.status})`);
      config = await response.json();
      if (config.language !== "ku" || !config.kurmanci_prosody) throw new Error("The model file does not match this Kurmancî release.");
      phonemize = await globalThis.loadKurmanciPhonemizer(config.symbols);
      status("Loading model");
      const bytes = await download("model.onnx", "Loading model");
      ort.env.wasm.wasmPaths = ORT;
      ort.env.wasm.numThreads = 1;
      session = await ort.InferenceSession.create(bytes, { executionProviders: ["wasm"] });
      postMessage({ type: "ready", voices: config.voices, sampleRate: config.sample_rate });
    } else if (data.type === "speak") {
      await speak(data);
    }
  } catch (error) {
    postMessage({ type: "error", id: data.id, message: String((error && error.message) || error) });
  }
};
