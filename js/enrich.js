/* enrich.js – tự lấy phiên âm, phát âm, định nghĩa, ví dụ, cụm từ, họ từ
   Nguồn: Free Dictionary API (dictionaryapi.dev) + Datamuse (datamuse.com) + Tatoeba (câu ví dụ). Không dịch tiếng Việt. */
const Enrich = (() => {
  const DICT = 'https://api.dictionaryapi.dev/api/v2/entries/en/';
  const DM = 'https://api.datamuse.com/words?';
  const TATOEBA = 'https://api.tatoeba.org/unstable/sentences?lang=eng&sort=relevance&limit=20&q=';
  const STOP = new Set(('a an the this that these those it its his her their our my your of to in on at for with by from and or but ' +
    'not no is are was were be been as into than then so such any all some each every other which who what when where how ' +
    'up out off over about after before more most very can will would should could may might must do does did has have had . , ; ' +
    'also only least less much many own le la de highest between still just even well too new old same ' +
    'january february march april may june july august september october november december monday tuesday wednesday thursday friday saturday sunday').split(' '));

  const getJSON = async url => {
    const r = await fetch(url);
    if (r.status === 404) return null;
    if (!r.ok) throw new Error('HTTP ' + r.status);
    return r.json();
  };
  const dm = async q => (await getJSON(DM + q)) || [];
  const tags = x => x.tags || [];
  const freq = x => { const t = tags(x).find(t => t.startsWith('f:')); return t ? parseFloat(t.slice(2)) : 0; };
  const uniq = arr => [...new Set(arr.filter(Boolean))];

  function stemOf(w) {
    w = w.toLowerCase();
    const suf = ['ization', 'ation', 'ition', 'tion', 'sion', 'ment', 'ness', 'ity', 'ive', 'ous', 'able', 'ible', 'ing', 'ate', 'ize', 'ise', 'al', 'er', 'or', 'ed', 'ly', 'es', 'e', 'y', 's'];
    for (const s of suf) if (w.endsWith(s) && w.length - s.length >= 4) return w.slice(0, -s.length);
    return w;
  }

  /** Phân tích kết quả Free Dictionary */
  function parseDict(entries) {
    const info = { phonetic: '', audio: '', audioUK: '', meanings: [], examples: [], synonyms: [], antonyms: [] };
    for (const e of entries) {
      for (const p of e.phonetics || []) {
        if (p.text && !info.phonetic) info.phonetic = p.text;
        if (p.audio) {
          if (/-us\.mp3$/.test(p.audio)) { info.audio = p.audio; if (p.text) info.phonetic = p.text; }
          else if (/-uk\.mp3$/.test(p.audio)) info.audioUK = p.audio;
          else if (!info.audio) info.audio = p.audio;
        }
      }
      if (!info.phonetic && e.phonetic) info.phonetic = e.phonetic;
      for (const m of e.meanings || []) {
        let mm = info.meanings.find(x => x.pos === m.partOfSpeech);
        if (!mm) { mm = { pos: m.partOfSpeech, defs: [] }; info.meanings.push(mm); }
        for (const d of m.definitions || []) {
          if (mm.defs.length < 3) mm.defs.push({ d: d.definition, ex: d.example || '' });
          if (d.example) info.examples.push(d.example);
          info.synonyms.push(...(d.synonyms || [])); info.antonyms.push(...(d.antonyms || []));
        }
        info.synonyms.push(...(m.synonyms || [])); info.antonyms.push(...(m.antonyms || []));
      }
    }
    if (!info.audio) info.audio = info.audioUK;
    info.examples = uniq(info.examples).slice(0, 4);
    info.synonyms = uniq(info.synonyms).slice(0, 8);
    info.antonyms = uniq(info.antonyms).slice(0, 6);
    return info;
  }

  /** Cụm từ hay đi kèm, dựa theo loại từ */
  async function collocations(word, posList) {
    const w = encodeURIComponent(word.toLowerCase());
    const jobs = [];
    const good = x => !STOP.has(x.word) && /^[a-z][a-z\- ]*$/.test(x.word);
    if (posList.includes('verb')) {          // negotiate + [danh từ]
      jobs.push(dm(`lc=${w}&sp=*&md=p&max=40`).then(r => r.filter(x => good(x) && tags(x).includes('n')).slice(0, 5).map(x => `${word} ${x.word}`)));
      jobs.push(dm(`rc=${w}&sp=*&md=p&max=40`).then(r => r.filter(x => good(x) && tags(x).includes('adv')).slice(0, 2).map(x => `${x.word} ${word}`)));
    }
    if (posList.includes('noun')) {          // [tính từ] + deadline, [động từ] + deadline
      jobs.push(dm(`rel_jjb=${w}&max=6`).then(r => r.filter(good).slice(0, 4).map(x => `${x.word} ${word}`)));
      jobs.push(dm(`rc=${w}&sp=*&md=p&max=50`).then(r => r.filter(x => good(x) && (tags(x).includes('n') || tags(x).includes('adj'))).slice(0, 3).map(x => `${x.word} ${word}`)));
    }
    if (posList.includes('adjective')) {     // efficient + [danh từ]
      jobs.push(dm(`rel_jja=${w}&max=6`).then(r => r.filter(good).slice(0, 5).map(x => `${word} ${x.word}`)));
    }
    if (!jobs.length) jobs.push(dm(`lc=${w}&sp=*&md=p&max=30`).then(r => r.filter(good).slice(0, 4).map(x => `${word} ${x.word}`)));
    const res = await Promise.allSettled(jobs);
    return uniq(res.flatMap(r => r.status === 'fulfilled' ? r.value : [])).slice(0, 8);
  }

  /** Câu ví dụ đời thường từ Tatoeba (bổ sung khi từ điển ít ví dụ) */
  async function moreExamples(word) {
    const r = await getJSON(TATOEBA + encodeURIComponent(word));
    const list = (r && r.data || []).map(x => x.text)
      .filter(t => { const n = t.split(/\s+/).length; return n >= 5 && n <= 16; })
      .filter(t => new RegExp('\\b' + word.toLowerCase().slice(0, Math.max(4, word.length - 2)), 'i').test(t));
    return list.sort((a, b) => Math.abs(a.split(' ').length - 9) - Math.abs(b.split(' ').length - 9)).slice(0, 4);
  }

  /** Họ từ: các từ cùng gốc, phổ biến */
  async function family(word) {
    const stem = stemOf(word);
    const r = await dm(`sp=${encodeURIComponent(stem)}*&md=pf&max=30`);
    const POS = { n: 'n', v: 'v', adj: 'adj', adv: 'adv' };
    const base = word.toLowerCase();
    const isInflection = x => /(s|ed|ing)$/.test(x) &&
      (x === base + 's' || x === base + 'es' || x === base + 'd' || x === base + 'ed' || /(ed|ing)$/.test(x) || r.some(y => y.word + 's' === x || y.word + 'es' === x));
    return r.filter(x => !x.word.includes(' ') && x.word.toLowerCase() !== base && freq(x) >= 0.5 && !isInflection(x.word.toLowerCase()))
      .sort((a, b) => freq(b) - freq(a)).slice(0, 6)
      .map(x => { const p = tags(x).find(t => POS[t]); return p ? `${x.word} (${p})` : x.word; });
  }

  /** Lấy toàn bộ thông tin cho 1 từ */
  async function fetchInfo(word) {
    const info = { fetchedAt: Date.now(), notFound: false, phonetic: '', audio: '', meanings: [], examples: [], synonyms: [], antonyms: [], collocations: [], family: [] };
    let dict = null;
    try { dict = await getJSON(DICT + encodeURIComponent(word.trim().toLowerCase())); } catch (e) { info.error = e.message; }
    if (Array.isArray(dict) && dict.length) Object.assign(info, parseDict(dict));
    else if (!info.error) info.notFound = true;

    // loại từ chính: nghĩa có nhiều định nghĩa nhất (+ loại thứ hai nếu cũng phổ biến)
    let posList = info.meanings.slice().sort((a, b) => b.defs.length - a.defs.length)
      .filter((m, i, arr) => i === 0 || m.defs.length >= 2 && m.defs.length >= arr[0].defs.length - 1).map(m => m.pos);
    if (!posList.length) {                       // không có trong từ điển: hỏi Datamuse loại từ
      try { const r = await dm(`sp=${encodeURIComponent(word)}&md=p&max=1`); posList = (tags(r[0] || {})).map(t => ({ n: 'noun', v: 'verb', adj: 'adjective' }[t])).filter(Boolean); } catch (e) {}
    }
    const isPhrase = word.trim().includes(' ');
    const [col, fam, syn, exs] = await Promise.allSettled([
      isPhrase ? Promise.resolve([]) : collocations(word.trim(), posList),
      isPhrase ? Promise.resolve([]) : family(word.trim()),
      info.synonyms.length >= 4 ? Promise.resolve([]) : dm(`rel_syn=${encodeURIComponent(word)}&max=6`).then(r => r.map(x => x.word)),
      info.examples.length >= 3 ? Promise.resolve([]) : moreExamples(word.trim())
    ]);
    if (exs.status === 'fulfilled') info.examples = uniq([...info.examples, ...exs.value]).slice(0, 4);
    if (col.status === 'fulfilled') info.collocations = col.value;
    if (fam.status === 'fulfilled') info.family = fam.value;
    if (syn.status === 'fulfilled') info.synonyms = uniq([...info.synonyms, ...syn.value]).slice(0, 8);
    if (info.error && (info.collocations.length || info.synonyms.length)) delete info.error;
    return info;
  }

  /** Lấy cho 1 từ trong Store (có cache). force = lấy lại */
  async function ensure(wordObj, force = false) {
    if (!force && wordObj.info && !wordObj.info.error) return wordObj.info;
    const info = await fetchInfo(wordObj.word);
    Store.updateWord(wordObj.id, { info });
    return info;
  }

  /** Hàng đợi chạy nền cho nhiều từ */
  let running = false;
  async function runQueue(words, onProgress) {
    if (running) return;
    running = true;
    const todo = words.filter(w => !w.info || w.info.error);
    let done = 0;
    for (const w of todo) {
      try { await ensure(w); } catch (e) { console.warn(w.word, e); }
      done++; onProgress && onProgress(done, todo.length, w);
      await new Promise(r => setTimeout(r, 250)); // nhẹ nhàng với máy chủ miễn phí
    }
    running = false;
    return todo.length;
  }

  // ---- Phát âm ----
  let audioEl = null;
  function speak(word, { slow = false, audioUrl = '' } = {}) {
    if (audioUrl && !slow) {
      try {
        audioEl = audioEl || new Audio();
        audioEl.src = audioUrl; audioEl.playbackRate = 1;
        return audioEl.play().catch(() => tts(word, slow));
      } catch (e) { /* rơi xuống TTS */ }
    }
    tts(word, slow);
  }
  function tts(text, slow) {
    if (!('speechSynthesis' in window)) return;
    speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text);
    u.lang = 'en-US'; u.rate = slow ? 0.6 : 0.95;
    const v = speechSynthesis.getVoices().find(v => /en[-_]US/i.test(v.lang) && /Google|Microsoft|Samantha|Aria|Jenny/i.test(v.name))
           || speechSynthesis.getVoices().find(v => /^en/i.test(v.lang));
    if (v) u.voice = v;
    speechSynthesis.speak(u);
  }

  return { fetchInfo, ensure, runQueue, speak, isRunning: () => running };
})();
