# Zerre Kurmancî

Single-voice Kurmancî text-to-speech. The demo converts your text to phonemes
and synthesizes audio in the browser.

- [Open the browser demo](https://erkinemreta1.github.io/zerre-tts-kurmanci/)
- [Model card, weights and checksums](https://huggingface.co/erkint/zerre-tts-kurmanci)
- [Python and ONNX usage](docs/cli.md)

The ONNX model includes the timing, intonation and consonant excitation
changes. The PyTorch checkpoint was trained for 25,000 steps.

The code is derived from [zerre-tts](https://github.com/erkinemreta1/zerre-tts).
The demo uses [ONNX Runtime Web](https://github.com/microsoft/onnxruntime)
and [Spellophone](https://spellophone.spellingcreator.org/), the GPL-3.0-or-later
WebAssembly port of eSpeak NG, as separate runtime dependencies.
