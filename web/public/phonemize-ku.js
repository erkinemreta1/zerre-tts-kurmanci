const punctuation = new Set([",", ".", "?", "!", ";", ":", '"', "'", "(", ")", "—", "…"]);
const separator = "_";
const licenceNote = "eSpeak NG via Spellophone, GPL-3.0-or-later";

async function loadPhonemizer(modelSymbols) {
  const { createEspeak } = await import(
    "https://cdn.jsdelivr.net/npm/@spelling-creator/spellophone@0.2.1/dist/browser.js"
  );
  const espeak = await createEspeak({ cdn: "jsdelivr", languages: ["ku"] });
  espeak.setVoice("ku");
  const ids = new Map(modelSymbols.map((symbol, id) => [symbol, id]));
  const phones = new Set(modelSymbols.filter(symbol => !symbol.startsWith("<") && !punctuation.has(symbol)));

  function canonical(phone) {
    const bare = phone.normalize("NFD").replace(/\p{M}/gu, "");
    const long = phone.length === 2 && phone[0] === phone[1] ? phone[0] + "ː" : "";
    for (const value of [phone, long, bare, bare.replaceAll("ː", ""), bare + "ː"]) {
      const mapped = value === "ɡ" ? "g" : value;
      if (phones.has(mapped)) return mapped;
    }
    return "<unk>";
  }

  function phonemize(text) {
    const symbols = ["<bos>"];
    const stress = [0];
    const append = (symbol, level = 0) => { symbols.push(symbol); stress.push(level); };
    function words(piece) {
      if (!/[\p{L}\p{N}]/u.test(piece)) return;
      const output = espeak.phonemes(piece, { separator })
        .replace(/\((?:_?[a-z0-9]_?){2,3}(?:-(?:_?[a-z0-9]_?)+)*\)/g, "");
      for (const word of output.trim().split(/\s+/)) {
        const units = word.split(separator).map(unit => {
          const level = unit.includes("ˈ") ? 1 : unit.includes("ˌ") ? 2 : 0;
          return [unit.replace(/[ˈˌ()\p{Cf}]/gu, ""), level];
        }).filter(([unit]) => unit);
        if (!units.length) continue;
        if (phones.has(symbols.at(-1)) || symbols.at(-1) === "<unk>") append("<sp>");
        for (const [unit, level] of units) append(canonical(unit), level);
      }
    }
    const value = text.normalize("NFKC").replace(/[‘’]/g, "'").replace(/[“”]/g, '"')
      .replace(/\.{3,}/g, "…").replace(/-{2,}|\s-\s/g, "—")
      .replace(/š/g, "ş").replace(/Š/g, "Ş").replace(/&/g, " û ");
    let start = 0;
    for (let i = 0; i < value.length; i++) {
      const mark = value[i];
      if (!punctuation.has(mark)) continue;
      const prev = value[i - 1] || "";
      const next = value[i + 1] || "";
      if (mark === "'" && /[\p{L}\p{N}]/u.test(prev) && /[\p{L}\p{N}]/u.test(next)) continue;
      if (".,:".includes(mark) && /\d/.test(prev) && /\d/.test(next)) continue;
      if (mark === "." && /\p{L}/u.test(prev) && /\p{L}/u.test(next)) continue;
      words(value.slice(start, i));
      if (symbols.at(-1) !== mark) append(mark);
      start = i + 1;
    }
    words(value.slice(start));
    const hasPhones = symbols.some(symbol => phones.has(symbol) || symbol === "<unk>");
    if (!hasPhones) return null;
    append("<eos>");
    return { symbols, stress, ids: symbols.map(symbol => ids.get(symbol)) };
  }

  return phonemize;
}
globalThis.loadKurmanciPhonemizer = loadPhonemizer;
