/* study.js – buổi học flashcard (bước 4) */
const Study = (() => {
  const LEARN_AHEAD = 20 * 60 * 1000;   // nếu hết thẻ, cho học trước thẻ đến hạn trong 20 phút
  const PRAISE = ['Đỉnh! 😎', 'Nhớ dai ghê 🐸', 'Chuẩn không cần chỉnh ✨', 'Não anh đang lên level ⬆️', 'Ngon lành 👌'];
  const TEASE = ['Không sao, quên mới nhớ lâu 😜', 'Ếch nhắc lại sau 1 phút nha 🐸', 'Lần sau là nhớ thôi 💪', 'Từ này láu cá ghê 😏'];
  const pick = a => a[Math.floor(Math.random() * a.length)];

  let S = null;   // trạng thái buổi học

  /** Đếm số thẻ hôm nay cho 1 chủ đề (hoặc tất cả) */
  function counts(topicId = null) {
    const now = Date.now();
    const words = topicId ? Store.wordsOf(topicId) : Store.allWords();
    const st = Store.settings(), td = Store.today(SRS.dayKey());
    const newLeft = Math.max(0, st.newPerDay - td.new);
    const newAvail = words.filter(SRS.isNew).length;
    const due = words.filter(w => SRS.isDueToday(w, now)).length;
    return { newCount: 0, due: Math.min(due, st.maxReviews), newAvail };   // từ mới chỉ học qua bài học (bước 5)
  }

  function build(topicId) {
    const now = Date.now();
    const words = topicId ? Store.wordsOf(topicId) : Store.allWords();
    const c = counts(topicId);
    const learning = words.filter(w => SRS.isLearning(w) && SRS.get(w).due < SRS.endOfDay(now)).sort((a, b) => SRS.get(a).due - SRS.get(b).due);
    const reviews = words.filter(w => SRS.get(w).state === 'review' && SRS.isDueToday(w, now))
      .sort((a, b) => SRS.get(a).due - SRS.get(b).due).slice(0, c.due);
    // từ mới: theo thứ tự chủ đề rồi thứ tự nhập
    const topicOrder = Object.fromEntries(Store.topics().map((t, i) => [t.id, i]));
    const fresh = words.filter(SRS.isNew).sort((a, b) => (topicOrder[a.topicId] - topicOrder[b.topicId]) || (a.createdAt - b.createdAt)).slice(0, c.newCount);
    // trộn: cứ 2 thẻ ôn thì chen 1 từ mới
    const queue = [];
    let r = 0, n = 0;
    while (r < reviews.length || n < fresh.length) {
      for (let k = 0; k < 2 && r < reviews.length; k++) queue.push(reviews[r++].id);
      if (n < fresh.length) queue.push(fresh[n++].id);
    }
    return { mode: 'review', topicId, queue, waiting: learning.map(w => w.id), current: null, flipped: false, done: 0, correct: 0, newSeen: 0, hard: {}, startedAt: now };
  }

  function nextCard() {
    if (S.mode === 'lesson' || S.mode === 'custom') return S.queue.shift() || null;
    const now = Date.now();
    S.waiting.sort((a, b) => SRS.get(Store.getWord(a)).due - SRS.get(Store.getWord(b)).due);
    const wDue = S.waiting.length ? SRS.get(Store.getWord(S.waiting[0])).due : Infinity;
    if (wDue <= now) return S.waiting.shift();
    if (S.queue.length) return S.queue.shift();
    if (wDue <= now + LEARN_AHEAD) return S.waiting.shift();
    return null;
  }

  /** Chặng Flashcard của một bài học: lần lượt 13 từ, từ nào Quên / Khó thì quay lại sau 3 thẻ */
  function startLesson(topicId, idx) {
    const { newIds, reviewIds } = Lessons.words(topicId, idx);
    const queue = [];
    let r = 0;
    newIds.forEach((id, i) => { queue.push(id); if (i % 2 === 1 && r < reviewIds.length) queue.push(reviewIds[r++]); });
    while (r < reviewIds.length) queue.push(reviewIds[r++]);
    S = { mode: 'lesson', topicId, idx, queue, waiting: [], current: null, flipped: false, done: 0, correct: 0, newSeen: 0, hard: {}, startedAt: Date.now(), passed: new Set(), total: queue.length };
    go('study');
    show();
  }

  /** Ôn riêng một danh sách từ (vd: từ hay sai) */
  function startCustom(ids) {
    if (!ids.length) return;
    S = { mode: 'custom', topicId: null, queue: ids.slice(), waiting: [], current: null, flipped: false, done: 0, correct: 0, newSeen: 0, hard: {}, startedAt: Date.now(), passed: new Set(), total: ids.length };
    go('study'); show();
  }

  function start(topicId = null) {
    S = build(topicId);
    if (!S.queue.length && !S.waiting.length) { toast('Hôm nay hết bài rồi, đi chơi thôi 🎉'); return false; }
    go('study');
    show();
    return true;
  }

  function remaining() {
    const cur = S.current ? Store.getWord(S.current) : null;
    const all = [...S.queue, ...S.waiting].map(id => Store.getWord(id)).filter(Boolean);
    if (cur) all.push(cur);
    return {
      n: all.filter(SRS.isNew).length,
      l: all.filter(SRS.isLearning).length,
      r: all.filter(w => SRS.get(w).state === 'review').length
    };
  }

  function show() {
    S.current = nextCard();
    S.flipped = false;
    if (!S.current) return finish();
    const w = Store.getWord(S.current);
    if (!w) return show();
    const rm = remaining();
    $('#st-new').textContent = rm.n; $('#st-learn').textContent = rm.l; $('#st-rev').textContent = rm.r;
    const total = S.done + rm.n + rm.l + rm.r;
    $('#st-bar').style.width = (S.mode !== 'review' && S.passed ? Math.round(S.passed.size / S.total * 100) : (total ? Math.round(S.done / total * 100) : 0)) + '%';

    $('#fc-word').textContent = w.word;
    $('#fc-ipa').textContent = w.info && w.info.phonetic ? w.info.phonetic : '';
    $('#fc-tag').textContent = SRS.isNew(w) ? '🆕 Từ mới' : SRS.isLearning(w) ? '🔁 Đang học' : '📖 Ôn tập';
    $('#fc-tag').className = 'fc-tag ' + (SRS.isNew(w) ? 'new' : SRS.isLearning(w) ? 'learn' : 'rev');
    $('#fc-back').classList.add('hidden');
    $('#fc-hint').classList.remove('hidden');
    $('#fc-flip').classList.remove('hidden');
    $('#fc-grades').classList.add('hidden');
    $('#fc-react').textContent = '';
    const card = $('#flashcard');
    card.classList.remove('pop'); void card.offsetWidth; card.classList.add('pop');
    if (Store.settings().autoPlay) Enrich.speak(w.word, { audioUrl: w.info && w.info.audio });
    // chưa có dữ liệu từ điển thì lấy ngầm
    if (!w.info) Enrich.ensure(w).then(() => { if (S && S.current === w.id) { const nw = Store.getWord(w.id); $('#fc-ipa').textContent = nw.info.phonetic || ''; if (S.flipped) renderBack(nw); } }).catch(() => {});
  }

  function renderBack(w) {
    const m = $('#fc-meaning');
    m.textContent = w.meaning || '(chưa có nghĩa tiếng Việt)';
    m.classList.toggle('missing', !w.meaning);
    $('#fc-note').textContent = w.note ? '📝 ' + w.note : '';
    const i = w.info || {};
    const ex = (i.examples || [])[0];
    $('#fc-example').innerHTML = ex ? `<div class="d-ex" data-speak="${esc(ex)}">${highlight(ex, w.word)}</div>` : '';
    const col = (i.collocations || []).slice(0, 4);
    $('#fc-col').innerHTML = col.length ? `<div class="fc-sub">🔗 Cụm hay đi kèm</div>${chips(col)}` : '';
  }

  function flip() {
    if (!S || !S.current || S.flipped) return;
    S.flipped = true;
    const w = Store.getWord(S.current);
    renderBack(w);
    $('#fc-back').classList.remove('hidden');
    $('#fc-hint').classList.add('hidden');
    $('#fc-flip').classList.add('hidden');
    const pv = SRS.previews(SRS.get(w));
    document.querySelectorAll('#fc-grades button').forEach((b, g) => b.querySelector('small').textContent = pv[g]);
    $('#fc-grades').classList.remove('hidden');
  }

  function grade(g) {
    if (!S || !S.current || !S.flipped) return;
    const w = Store.getWord(S.current);
    const wasNew = SRS.isNew(w);
    const ns = SRS.next(SRS.get(w), g);
    Store.updateWord(w.id, { srs: ns });
    const td = Store.today(SRS.dayKey());
    if (wasNew) { td.new++; S.newSeen++; }
    td.reviews++; if (g >= 2) td.correct++;
    Store.save();
    S.done++; if (g >= 2) S.correct++;
    S.xp = (S.xp || 0) + (S.mode === 'lesson' ? (g >= 2 ? 2 : g === 1 ? 1 : 0) : 1);
    if (g <= 1) S.hard[w.id] = (S.hard[w.id] || 0) + 1;
    if (S.mode === 'lesson' || S.mode === 'custom') {
      if (g >= 2) S.passed.add(w.id);
      else S.queue.splice(Math.min(3, S.queue.length), 0, w.id);   // quay lại sau 3 thẻ
    } else if ((ns.state === 'learning' || ns.state === 'relearning') && ns.due < SRS.endOfDay()) S.waiting.push(w.id);
    $('#fc-react').textContent = g >= 2 ? pick(PRAISE) : pick(TEASE);
    S.flipped = false;
    setTimeout(show, 450);
  }

  function finish() {
    const acc = S.done ? Math.round(S.correct / S.done * 100) : 0;
    const mins = Math.max(1, Math.round((Date.now() - S.startedAt) / 60000));
    $('#sum-cards').textContent = S.done;
    $('#sum-new').textContent = S.newSeen;
    $('#sum-acc').textContent = acc + '%';
    $('#sum-time').textContent = mins + "'";
    const hard = Object.entries(S.hard).sort((a, b) => b[1] - a[1]).slice(0, 6).map(([id]) => Store.getWord(id)).filter(Boolean);
    $('#sum-hard').innerHTML = hard.length ? `<div class="big">😈 Từ "khó ưa" hôm nay</div>${chips(hard.map(w => w.word))}` : '<div class="big">🏆 Không quên từ nào, quá đỉnh!</div>';
    $('#sum-title').textContent = acc >= 85 ? 'Xong rồi, quá đỉnh! 🎉' : acc >= 60 ? 'Xong buổi học rồi! 👏' : 'Xong rồi! Mai ôn tiếp nhé 💪';
    S.current = null;
    const nextBtn = $('#sum-next');
    if (S.mode === 'lesson') {
      Lessons.completeStage(S.topicId, S.idx, 0, acc);
      nextBtn.classList.remove('hidden');
      nextBtn.textContent = '➡️ Quay lại bài học';
      nextBtn.onclick = () => openLesson(S.topicId, S.idx);
    } else {
      nextBtn.classList.add('hidden');
      if (S.mode !== 'custom' && counts().due === 0) Progress.onReviewCleared();
    }
    if (typeof Rewards !== 'undefined') Rewards.addXP(S.xp || 0, 'study');
    go('summary');
  }

  function quit() {
    if (S && S.done && !confirm('Dừng buổi học? Kết quả các thẻ đã làm vẫn được lưu.')) return;
    const back = S && S.mode === 'lesson' ? [S.topicId, S.idx] : null;
    S = null;
    if (back) openLesson(back[0], back[1]); else go('home');
  }

  // Phím tắt: Space/Enter = lật thẻ, 1-4 = chấm điểm
  document.addEventListener('keydown', e => {
    if (!document.getElementById('screen-study').classList.contains('on')) return;
    if (e.target.matches('input,textarea,select')) return;
    if ((e.code === 'Space' || e.key === 'Enter') && !S.flipped) { e.preventDefault(); flip(); }
    else if (S && S.flipped && ['1', '2', '3', '4'].includes(e.key)) grade(+e.key - 1);
    else if (e.key.toLowerCase() === 'r' && S && S.current) { const w = Store.getWord(S.current); Enrich.speak(w.word, { audioUrl: w.info && w.info.audio }); }
  });

  return { start, startLesson, startCustom, flip, grade, quit, counts, current: () => S && S.current, isLesson: () => S && S.mode === 'lesson' };
})();
