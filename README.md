# Zerre Kurmancî

**Single-voice text-to-speech for Kurmancî (Northern Kurdish), running in your browser.**

*Zerre Kurmancî nivîsên Kurmancî li gerokê vediguherîne deng.*

[Try the browser demo](https://erkinemreta1.github.io/zerre-tts-kurmanci/) · [Model card on Hugging Face](https://huggingface.co/erkint/zerre-tts-kurmanci) · [CLI guide](docs/cli.md)

The demo converts text into phonemes with eSpeak NG and synthesizes speech with ONNX Runtime Web. Both steps run on your device. Select **Speak** to hear the sample, or enter your own Kurmancî text.

| Kurmancî · Biceribîne | English |
| --- | --- |
| **Silav, tu çawa yî?** | Hello, how are you? |
| **Imro hewa gelek xweş e.** | The weather is very nice today. |
| **Sibê em ê biçin bajar.** | We will go to town tomorrow. |

## Download and run

| File | Contents |
| --- | --- |
| [model.onnx](https://huggingface.co/erkint/zerre-tts-kurmanci/resolve/main/model.onnx) | 21.4 MB FP32 ONNX graph with the timing and intonation adjustments. |
| [model.json](https://huggingface.co/erkint/zerre-tts-kurmanci/resolve/main/model.json) | Phoneme inventory, voice ID `KM01`, and 24 kHz output metadata. |
| [inference.pt](https://huggingface.co/erkint/zerre-tts-kurmanci/resolve/main/inference.pt) | 18.2 MB PyTorch inference weights from step 25,000. |
| [SHA256SUMS](https://huggingface.co/erkint/zerre-tts-kurmanci/resolve/main/SHA256SUMS) | SHA-256 checksums for the model downloads. |

Local ONNX inference requires Python 3.10+ and eSpeak NG with the `ku` voice. The commands below use Bash. [CLI guide](https://github.com/erkinemreta1/zerre-tts-kurmanci/blob/main/docs/cli.md)

```sh
git clone https://github.com/erkinemreta1/zerre-tts-kurmanci.git
cd zerre-tts-kurmanci
python -m pip install -e '.[export]'
curl -fL https://huggingface.co/erkint/zerre-tts-kurmanci/resolve/main/model.onnx -o model.onnx
curl -fL https://huggingface.co/erkint/zerre-tts-kurmanci/resolve/main/model.json -o model.json
ZERRE_LANG=ku python scripts/say_onnx.py --onnx model.onnx --voice KM01 \
  --text 'Silav, tu çawa yî?' --output silav.wav
```

## Training and data

The model was initialized from Zerre Turkish and trained for 25,000 steps. Quality screening and deduplication retained **3,636 clips and 6 hours 9 seconds of audio** from 11,650 candidates across 114 surahs. The training, validation, and test splits use separate surahs. [Base model](https://huggingface.co/erkint/zerre-tts)

| Split | Clips | Audio duration |
| --- | ---: | ---: |
| Training | 3,463 | 5 h 43 m 44 s |
| Validation | 83 | 7 m 50 s |
| Test | 90 | 8 m 35 s |

The source credits Abdullah Baykal for the Kurmancî translation and Mehmet Emin Yiğit for the narration. [Qur’an bi Kurdî](https://quranbikurdi.com/)

## Output and limitations

- The ONNX graph reduces periodic buzz on voiceless consonants and adjusts pauses, vowel durations, and pitch during synthesis.
- The model has one voice. Conversational speech can retain the cadence of the read religious material used for training. Listening quality across dialects and speaking styles remains unmeasured.
- The model takes Kurmancî text in the Latin alphabet. The browser demo provides a speaking-rate control.

## Credits

The code is derived from [zerre-tts](https://github.com/erkinemreta1/zerre-tts). The demo uses [ONNX Runtime Web](https://github.com/microsoft/onnxruntime) and [Spellophone](https://spellophone.spellingcreator.org/), the GPL-3.0-or-later WebAssembly port of eSpeak NG, as separate runtime dependencies.
