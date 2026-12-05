/* quiz.js – 3 bài kiểm tra Dễ / Vừa / Khó cho mỗi bài học (bước 6) */
const Quiz = (() => {
  const N = 16;
  const LEVELS = {
    easy:   { stage: 1, name: 'Kiểm tra Dễ', icon: '🟢', time: 60, hints: Infinity, replays: Infinity, retry: true,  options: 4, maxWrongPct: 0.30, stopOnWrong: false,
              mix: { w2m: 5, m2w: 5, listenPick: 3, fillPick: 2, m2type: 1 } },
    medium: { stage: 2, name: 'Kiểm tra Vừa', icon: '🟡', time: 45, hints: 1, replays: 2, retry: false, options: 4, maxWrongPct: 0.20, stopOnWrong: false,
              mix: { w2m: 3, m2w: 3, listenPick: 3, fillPick: 1, dictation: 3, m2type: 3 } },
    hard:   { stage: 3, name: 'Kiểm tra Khó', icon: '🔴', time: 30, hints: 0, replays: 1, retry: false, options: 3, maxWrongPct: 0, stopOnWrong: true,
              mix: { listenPick: 3, dictation: 5, m2type: 6, fillType: 2 } }
  };
  const TYPE_LABEL = {
    w2m: 'Chọn nghĩa đúng', m2w: 'Chọn từ tiếng Anh đúng', listenPick: '🎧 Nghe và chọn từ đúng',
    fillPick: 'Chọn từ điền vào chỗ trống', dictation: '🎧 Nghe và gõ lại từ', m2type: '✍️ Gõ từ tiếng Anh theo nghĩa', fillType: '✍️ Gõ từ còn thiếu trong câu'
  };
  const shuffle = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

  // ---- Xử lý từ ----
  const base = w => w.word.replace(/\s*\([^)]*\)\s*$/, '').trim();           // "Bill of Quantities (BOQ)" -> "Bill of Quantities"
  const abbrOf = w => w.abbr || ((w.word.match(/\(([^)]+)\)\s*$/) || [])[1] || '');
  const spoken = w => base(w);
  const norm = s => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9/]+/g, ' ').trim();
  function accepts(w, input) {
    const x = norm(input);
    if (!x) return false;
    const forms = [base(w), w.word, abbrOf(w)].filter(Boolean).map(norm);
    return forms.includes(x);
  }
  function exampleFor(w) {
    const ex = (w.info && w.info.examples || []).concat(w.note && /[a-z]{3,}.*\s.*[a-z]/i.test(w.note) ? [w.note] : []);
    const b = base(w).toLowerCase();
    if (b.includes(' ') && b.split(' ').length > 3) return null;
    for (const e of ex) {
      const re = new RegExp('\\b(' + b.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + ')(s|es|ed|d|ing)?\\b', 'i');
      const m = e.match(re);
      if (m) return { text: e.replace(re, '_____'), answer: m[0] };
    }
    return null;
  }

  // ---- Sinh đề ----
  function build(level, words, pool, N = 16) {
    const L = LEVELS[level];
    const types = [];
    while (types.length < N) for (const [t, n] of Object.entries(L.mix)) for (let i = 0; i < n; i++) types.push(t);
    types.length = N;
    // mỗi từ xuất hiện ít nhất 1 lần; từ mới được lặp ưu tiên
    const order = [...shuffle(words), ...shuffle(words.filter(w => w._isNew))];
    while (order.length < N) order.push(...shuffle(words));
    const qs = [];
    const used = {};
    const tq = shuffle(types);
    for (let i = 0; i < N; i++) {
      const w = order[i];
      let type = tq[i];
      // không lặp cùng một dạng cho cùng một từ
      if ((used[w.id] || []).includes(type)) { const alt = tq.slice(i + 1).findIndex(t => !(used[w.id] || []).includes(t)); if (alt >= 0) { [tq[i], tq[i + 1 + alt]] = [tq[i + 1 + alt], tq[i]]; type = tq[i]; } }
      if ((type === 'fillPick' || type === 'fillType') && !exampleFor(w)) type = type === 'fillPick' ? 'm2w' : 'm2type';
      if ((type === 'w2m' || type === 'm2w') && !w.meaning) type = 'listenPick';
      if (type === 'm2type' && !w.meaning) type = 'dictation';
      (used[w.id] = used[w.id] || []).push(type);
      qs.push(makeQ(type, w, pool, L.options));
    }
    return qs;
  }
  function distractors(w, pool, n, key) {
    const val = x => key === 'meaning' ? x.meaning : x.word;
    const seen = new Set([norm(val(w))]);
    const out = [];
    for (const x of shuffle(pool)) {
      if (x.id === w.id || !val(x) || seen.has(norm(val(x)))) continue;
      seen.add(norm(val(x))); out.push(x);
      if (out.length >= n) break;
    }
    return out;
  }
  function makeQ(type, w, pool, nOpt) {
    const q = { type, wordId: w.id };
    if (type === 'w2m') { q.prompt = w.word; q.options = shuffle([w, ...distractors(w, pool, nOpt - 1, 'meaning')]).map(x => ({ id: x.id, text: x.meaning })); }
    else if (type === 'm2w' || type === 'listenPick') { q.prompt = type === 'm2w' ? w.meaning : ''; q.options = shuffle([w, ...distractors(w, pool, nOpt - 1, 'word')]).map(x => ({ id: x.id, text: x.word })); }
    else if (type === 'fillPick') { const ex = exampleFor(w); q.prompt = ex.text; q.options = shuffle([w, ...distractors(w, pool, nOpt - 1, 'word')]).map(x => ({ id: x.id, text: base(x) })); }
    else if (type === 'fillType') { const ex = exampleFor(w); q.prompt = ex.text; q.fillAnswer = ex.answer; }
    else if (type === 'm2type') q.prompt = w.meaning;
    else if (type === 'dictation') q.prompt = '';
    q.listen = type === 'listenPick' || type === 'dictation';
    q.typing = type === 'dictation' || type === 'm2type' || type === 'fillType';
    return q;
  }

  // ---- Chạy bài kiểm tra ----
  let Q = null, timer = null;

  function start(topicId, idx, level) {
    const L = LEVELS[level];
    const { newIds, reviewIds } = Lessons.words(topicId, idx);
    const words = [...newIds.map(id => ({ ...Store.getWord(id), _isNew: true })), ...reviewIds.map(id => ({ ...Store.getWord(id) }))].filter(w => w.id);
    const pool = [...words, ...Store.wordsOf(topicId).filter(w => !words.some(x => x.id === w.id))];
    Q = { topicId, idx, level, L, qs: build(level, words, pool), i: -1, wrong: 0, results: [], hintsLeft: L.hints };
    go('quiz');
    next();
  }
  /** Kiểm tra cuối chủ đề: n câu, mỗi câu một từ khác nhau trong chủ đề */
  function startExam(topicId, level, n) {
    const L = LEVELS[level];
    const words = TopicExam.pickWords(topicId, n).map(w => ({ ...w }));
    const pool = Store.wordsOf(topicId).length >= 6 ? Store.wordsOf(topicId) : Store.allWords();
    const nq = Math.min(n, Math.max(words.length, 1) * 3);
    Q = { topicId, idx: -1, exam: true, level, L, qs: build(level, words, pool, nq), i: -1, wrong: 0, results: [], hintsLeft: L.hints === Infinity ? Infinity : L.hints * 2 };
    go('quiz');
    next();
  }

  function next() {
    clearInterval(timer);
    Q.i++;
    if (Q.i >= Q.qs.length) return finish();
    const q = Q.qs[Q.i], w = Store.getWord(q.wordId);
    q.replays = Q.L.replays; q.tries = Q.L.retry ? 2 : 1; q.answered = false;
    $('#qz-level').textContent = `${Q.L.icon} ${Q.exam ? Q.L.name.replace('Kiểm tra', 'Thi cuối') : Q.L.name}`;
    $('#qz-count').textContent = `${Q.i + 1}/${Q.qs.length}`;
    $('#qz-wrong').textContent = `❌ ${Q.wrong}`;
    $('#qz-bar').style.width = Math.round(Q.i / Q.qs.length * 100) + '%';
    $('#qz-type').textContent = TYPE_LABEL[q.type];
    const pr = $('#qz-prompt');
    pr.className = 'qz-prompt ' + (q.type === 'w2m' ? 'en' : q.type.startsWith('fill') ? 'sentence' : 'vi');
    pr.textContent = q.prompt;
    $('#qz-listen').classList.toggle('hidden', !q.listen);
    updateReplay(q);
    $('#qz-hint-box').innerHTML = '';
    const canHint = Q.L.hints > 0;
    $('#qz-hint').classList.toggle('hidden', !canHint);
    updateHintBtn();
    // đáp án
    const opts = $('#qz-options'), typ = $('#qz-typing');
    if (q.typing) {
      opts.innerHTML = ''; typ.classList.remove('hidden');
      const inp = $('#qz-input'); inp.value = ''; inp.className = 'input qz-input'; inp.disabled = false;
      setTimeout(() => inp.focus(), 50);
    } else {
      typ.classList.add('hidden');
      opts.innerHTML = q.options.map((o, k) => `<button class="opt" data-opt="${o.id}"><span class="k">${k + 1}</span>${esc(o.text)}</button>`).join('');
    }
    $('#qz-feedback').innerHTML = '';
    $('#qz-next').classList.add('hidden');
    if (q.listen) setTimeout(() => say(w), 250);
    startTimer();
  }

  function say(w, slow = false) { Enrich.speak(spoken(w), { slow, audioUrl: !slow && base(w) === w.word && w.info ? w.info.audio : '' }); }
  function updateReplay(q) {
    const left = q.replays === Infinity ? '∞' : q.replays;
    $('#qz-replay-left').textContent = `nghe lại: ${left}`;
    $('#qz-play').disabled = $('#qz-slow').disabled = q.replays <= 0;
  }
  function replay(slow) {
    const q = Q.qs[Q.i]; if (q.answered || q.replays <= 0) return;
    q.replays--; updateReplay(q); say(Store.getWord(q.wordId), slow);
  }
  function updateHintBtn() {
    const b = $('#qz-hint');
    const left = Q.hintsLeft === Infinity ? '' : ` (còn ${Q.hintsLeft})`;
    b.textContent = '💡 Gợi ý' + left;
    b.disabled = Q.hintsLeft <= 0;
  }
  function hint() {
    const q = Q.qs[Q.i]; if (q.answered || Q.hintsLeft <= 0) return;
    const w = Store.getWord(q.wordId);
    q.hintStep = (q.hintStep || 0) + 1;
    const parts = [];
    const ipa = w.info && w.info.phonetic;
    const b = base(w);
    if (q.type === 'w2m') { if (ipa) parts.push(`Phiên âm: ${ipa}`); const ex = (w.info && w.info.examples || [])[0]; if (ex) parts.push(`Ví dụ: “${ex}”`); if (!parts.length) parts.push(`Nghĩa bắt đầu bằng: “${w.meaning.slice(0, 3)}...”`); }
    else {
      parts.push(`Chữ cái đầu: <b>${esc(b[0].toUpperCase())}</b> · ${b.length} ký tự${b.includes(' ') ? ` · ${b.split(' ').length} từ` : ''}`);
      if (q.hintStep > 1 && ipa) parts.push(`Phiên âm: ${ipa}`);
      if (q.hintStep > 1 && abbrOf(w)) parts.push(`Viết tắt: ${abbrOf(w)[0]}...`);
      if (q.type !== 'w2m' && q.type !== 'm2type' && q.type !== 'm2w' && w.meaning) parts.push(`Nghĩa: ${esc(w.meaning)}`);
    }
    $('#qz-hint-box').innerHTML = parts.map(p => `<div>${p}</div>`).join('');
    if (Q.hintsLeft !== Infinity) Q.hintsLeft--;
    updateHintBtn();
  }

  function startTimer() {
    const t0 = Date.now(), T = Q.L.time * 1000, el = $('#qz-timer'), bar = $('#qz-time-bar');
    const tick = () => {
      const left = Math.max(0, T - (Date.now() - t0));
      el.textContent = Math.ceil(left / 1000) + 's';
      bar.style.width = (left / T * 100) + '%';
      bar.classList.toggle('low', left < 10000);
      if (left <= 0) { clearInterval(timer); answer(null, true); }
    };
    tick(); timer = setInterval(tick, 200);
  }

  function answer(value, timeout = false) {
    const q = Q.qs[Q.i]; if (!q || q.answered) return;
    const w = Store.getWord(q.wordId);
    let ok;
    if (timeout) ok = false;
    else if (q.typing) ok = q.type === 'fillType' ? (norm(value) === norm(q.fillAnswer) || accepts(w, value)) : accepts(w, value);
    else ok = value === w.id;

    if (!ok && !timeout && q.tries > 1) {     // Dễ: được chọn lại 1 lần
      q.tries--;
      if (!q.typing) { const b = document.querySelector(`[data-opt="${value}"]`); if (b) { b.classList.add('wrong'); b.disabled = true; } }
      else $('#qz-input').classList.add('shake');
      $('#qz-feedback').innerHTML = '<div class="fb retry">😬 Chưa đúng, thử lại 1 lần nữa nhé!</div>';
      return;
    }
    q.answered = true; clearInterval(timer);
    if (!ok) { Q.wrong++; Store.markWrong(w.id); }
    if (typeof Rewards !== 'undefined') Rewards.sound(ok ? 'right' : 'wrong');
    Q.results.push({ wordId: w.id, ok, type: q.type, given: timeout ? '(hết giờ)' : (q.typing ? value : (q.options.find(o => o.id === value) || {}).text) });
    // tô màu đáp án
    if (!q.typing) document.querySelectorAll('#qz-options .opt').forEach(b => {
      b.disabled = true;
      if (b.dataset.opt === w.id) b.classList.add('right'); else if (b.dataset.opt === value) b.classList.add('wrong');
    });
    else { const inp = $('#qz-input'); inp.disabled = true; inp.classList.add(ok ? 'right' : 'wrong'); }
    const correct = q.type === 'fillType' ? q.fillAnswer : (q.type === 'fillPick' ? base(w) : w.word);
    $('#qz-feedback').innerHTML = ok
      ? `<div class="fb ok">✅ Chính xác! <b>${esc(w.word)}</b> = ${esc(w.meaning || '')}</div>`
      : `<div class="fb bad">${timeout ? '⏰ Hết giờ!' : '❌ Sai rồi!'} Đáp án: <b>${esc(correct)}</b>${w.meaning ? ' = ' + esc(w.meaning) : ''}</div>`;
    $('#qz-wrong').textContent = `❌ ${Q.wrong}`;
    if (!q.listen || !ok) say(w);
    const failNow = Q.L.stopOnWrong && !ok;
    const tooMany = Q.wrong > Math.floor(Q.qs.length * Q.L.maxWrongPct + 1e-9) && !Q.L.stopOnWrong;
    const nb = $('#qz-next');
    nb.classList.remove('hidden');
    nb.textContent = failNow || tooMany ? 'Xem kết quả' : (Q.i + 1 >= Q.qs.length ? 'Xem kết quả 🏁' : 'Câu tiếp ➜');
    nb.onclick = () => (failNow || tooMany) ? finish(true) : next();
    setTimeout(() => nb.focus(), 30);
  }

  function finish(early = false) {
    clearInterval(timer);
    const total = Q.qs.length, done = Q.results.length;
    const right = Q.results.filter(r => r.ok).length;
    const limit = Math.floor(total * Q.L.maxWrongPct + 1e-9);
    const pass = !early && done === total && Q.wrong <= limit;
    const score = Math.round(right / total * 100);
    if (pass) { if (Q.exam) TopicExam.complete(Q.topicId, Q.level, score); else Lessons.completeStage(Q.topicId, Q.idx, Q.L.stage, score); }
    if (typeof Rewards !== 'undefined') {
      Rewards.onQuiz(Q.level, right, pass);
      $('#qr-cheer').innerHTML = `<div class="cheer1">${Rewards.congrats()}</div><div class="cheer2">${esc(Rewards.pick(Rewards.LINES[pass ? 'pass' : 'fail']))}</div>`;
    }
    $('#qr-icon').textContent = pass ? '🎉🐸🎉' : '😵‍💫🐸';
    $('#qr-title').textContent = pass ? `Qua ${Q.exam ? Q.L.name.replace('Kiểm tra', 'thi cuối') : Q.L.name}!` : 'Chưa qua, làm lại nhé!';
    const rule = Q.L.stopOnWrong ? 'Bài Khó: sai 1 câu là phải làm lại' : `Được sai tối đa ${limit}/${total} câu`;
    $('#qr-sub').textContent = `${right}/${total} câu đúng · ${score}% · ${rule}`;
    const wrongs = Q.results.filter(r => !r.ok);
    $('#qr-wrong').innerHTML = wrongs.length
      ? `<div class="big">📝 Câu sai</div>` + wrongs.map(r => { const w = Store.getWord(r.wordId); return `<div class="qr-item"><b>${esc(w.word)}</b> = ${esc(w.meaning || '')}<div class="muted">Anh trả lời: ${esc(r.given || '')}</div></div>`; }).join('')
      : '<div class="big">🏆 Không sai câu nào!</div>';
    const p = Q.exam ? null : Lessons.prog(Q.topicId, Q.idx);
    const nextBtn = $('#qr-next'), retry = $('#qr-retry');
    $('#qr-back').textContent = Q.exam ? '← Về bài thi cuối' : '← Về bài học';
    retry.textContent = pass ? '🔁 Làm lại cho chắc' : '🔁 Làm lại ngay';
    retry.onclick = () => Q.exam ? startExam(Q.topicId, Q.level, total) : start(Q.topicId, Q.idx, Q.level);
    retry.className = 'btn ' + (pass ? 'soft' : 'primary');
    if (pass && Q.exam) {
      const nl = TopicExam.nextLevel(Q.topicId);
      nextBtn.textContent = nl ? `➡️ Tiếp: ${LEVELS[nl].icon} ${LEVELS[nl].name.replace('Kiểm tra', 'Thi cuối')}` : '🏆 Xong chủ đề! Xem lộ trình';
      nextBtn.onclick = () => nl ? startExam(Q.topicId, nl, TopicExam.size(Q.topicId)) : go('map');
      nextBtn.classList.remove('hidden');
    } else if (pass) {
      const lessonDone = p.stage >= Lessons.STAGES.length;
      nextBtn.textContent = lessonDone ? '🏆 Hoàn thành bài! Về bài học' : `➡️ Tiếp: ${Lessons.STAGES[p.stage].icon} ${Lessons.STAGES[p.stage].name}`;
      nextBtn.onclick = () => lessonDone ? openLesson(Q.topicId, Q.idx) : start(Q.topicId, Q.idx, Lessons.STAGES[p.stage].key);
      nextBtn.classList.remove('hidden');
    } else nextBtn.classList.add('hidden');
    go('quizresult');
  }

  function quit() {
    if (Q && Q.results.length && !confirm('Thoát bài kiểm tra? Kết quả lần này sẽ không được tính.')) return;
    clearInterval(timer);
    const back = Q; Q = null;
    if (back && back.exam) TopicExam.open(back.topicId); else if (back) openLesson(back.topicId, back.idx); else go('home');
  }

  // Sự kiện
  document.addEventListener('keydown', e => {
    if (!Q || !document.getElementById('screen-quiz').classList.contains('on')) return;
    const q = Q.qs[Q.i]; if (!q) return;
    if (q.answered) { if (e.key === 'Enter' && e.target.id !== 'qz-next') { e.preventDefault(); $('#qz-next').click(); } return; }
    if (!q.typing && /^[1-4]$/.test(e.key)) { const b = document.querySelectorAll('#qz-options .opt')[+e.key - 1]; if (b && !b.disabled) b.click(); }
  });

  return { start, startExam, answer, replay, hint, quit, LEVELS, _test: { accepts, base, exampleFor, build }, _state: () => Q };
})();
