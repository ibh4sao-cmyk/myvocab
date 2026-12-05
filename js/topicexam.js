/* topicexam.js – Kiểm tra cuối chủ đề (bước 7c)
   Mở khi xong toàn bộ bài của chủ đề. 3 cấp Dễ → Vừa → Khó, luật giống bài kiểm tra thường.
   Số câu theo số từ: ≤15 từ → 16 câu, 16–25 từ → 21 câu, nhiều hơn → 34 câu.
   Sao: chủ đề thường 5/7/8 (=20), BASELINE/TOP 8/10/12 (=30). */
const TopicExam = (() => {
  const LV = ['easy', 'medium', 'hard'];
  const big = topicId => ['base', 'top'].includes(Lessons.kind(Store.getTopic(topicId)));
  const size = topicId => { const n = Store.wordsOf(topicId).length; return n <= 15 ? 16 : n <= 25 ? 21 : 34; };   // 16 / 21 / tối đa 34 câu theo số từ
  const starTable = topicId => big(topicId) ? [8, 10, 12] : [5, 7, 8];
  function data(topicId) { const all = Store.examData(); return all[topicId] || (all[topicId] = { stage: 0, best: {}, doneAt: 0 }); }
  const unlocked = topicId => Lessons.count(topicId) > 0 && Lessons.doneCount(topicId) === Lessons.count(topicId);
  const isDone = topicId => data(topicId).stage >= 3;
  function starsEarned(topicId) { const st = Store.examData()[topicId]; if (!st) return 0; return starTable(topicId).slice(0, st.stage).reduce((a, b) => a + b, 0); }
  function starsMax(topicId) { return Lessons.count(topicId) ? starTable(topicId).reduce((a, b) => a + b, 0) : 0; }

  /** Chọn từ cho đề: ưu tiên từ yếu, còn lại ngẫu nhiên, trải đều cả chủ đề */
  function pickWords(topicId, n) {
    const ws = Store.wordsOf(topicId);
    const score = w => { const s = SRS.get(w); return s.lapses * 3 + Math.max(0, 2.5 - s.ef) * 6 + (w.wrong || 0) * 2 + (SRS.isMastered(w) ? 0 : 2) + Math.random() * 3; };
    const sorted = ws.slice().sort((a, b) => score(b) - score(a));
    const weak = sorted.slice(0, Math.ceil(n / 2));
    const rest = sorted.slice(Math.ceil(n / 2)).sort(() => Math.random() - 0.5).slice(0, n - weak.length);
    return [...weak, ...rest];
  }

  let cur = null;
  function open(topicId) {
    if (!unlocked(topicId)) return toast('🔒 Học xong tất cả các bài của chủ đề mới mở bài kiểm tra cuối nha');
    cur = topicId; go('exam');
  }
  function render() {
    const t = Store.getTopic(cur); if (!t) return go('home');
    const d = data(cur), stars = starTable(cur), n = size(cur);
    $('#ex-topic').textContent = t.name;
    $('#ex-stars').innerHTML = `⭐ ${starsEarned(cur)}/${starsMax(cur)} sao · ${n} câu mỗi bài, lấy từ toàn bộ ${Store.wordsOf(cur).length} từ của chủ đề`;
    $('#ex-stages').innerHTML = LV.map((k, i) => {
      const L = Quiz.LEVELS[k];
      const cls = i < d.stage ? 'done' : i === d.stage ? 'current' : 'locked';
      const best = d.best[k] != null ? ` · ${d.best[k]}%` : '';
      const state = i < d.stage ? `✅ +${stars[i]}⭐${best}` : i === d.stage ? `▶️ ${stars[i]}⭐` : `🔒 ${stars[i]}⭐`;
      return `<div class="stage ${cls}"><span class="s-icon">${L.icon}</span><span class="s-name">${L.name.replace('Kiểm tra', 'Thi cuối')}</span><span class="s-state">${state}</span></div>`;
    }).join('');
    const btn = $('#ex-start');
    if (d.stage >= 3) { btn.textContent = '🔁 Thi lại cấp Khó cho vui'; btn.onclick = () => Quiz.startExam(cur, 'hard', n); $('#ex-rule').textContent = '🏆 Anh đã chinh phục trọn chủ đề này!'; }
    else {
      const k = LV[d.stage], L = Quiz.LEVELS[k];
      btn.textContent = `${L.icon} Bắt đầu ${L.name.replace('Kiểm tra', 'thi cuối')}`;
      btn.onclick = () => Quiz.startExam(cur, k, n);
      $('#ex-rule').textContent = `${n} câu · ${L.time}s mỗi câu · ` + (L.stopOnWrong ? 'không gợi ý, sai 1 câu là làm lại' : `sai tối đa ${Math.floor(n * L.maxWrongPct)} câu`);
    }
  }
  /** Gọi từ Quiz khi qua một cấp */
  function complete(topicId, level, score) {
    const d = data(topicId), i = LV.indexOf(level);
    d.best[level] = Math.max(d.best[level] || 0, score);
    let advanced = false;
    if (i === d.stage) { d.stage++; advanced = true; if (d.stage >= 3) d.doneAt = Date.now(); }
    Store.save();
    if (advanced) {
      if (typeof Progress !== 'undefined') Progress.logStage(false);
      if (typeof Rewards !== 'undefined') { Rewards.addXP(d.stage >= 3 ? 150 : 60, 'silent'); Rewards.after(); }
    }
    return advanced;
  }
  function nextLevel(topicId) { const d = data(topicId); return d.stage < 3 ? LV[d.stage] : null; }
  function mapNode(topicId) {
    if (!Lessons.count(topicId)) return '';
    const done = isDone(topicId), open = unlocked(topicId);
    const cls = done ? 'done' : open ? 'cur' : 'lock';
    return `<div class="node exam ${cls}" data-map-exam="${topicId}" title="Kiểm tra cuối chủ đề">${done ? '🏆' : '📝'}<span class="tip">${done ? 'Đã thi xong' : `Thi cuối · ${starsMax(topicId)}⭐`}</span></div>`;
  }
  function listCard(topicId) {
    if (!Lessons.count(topicId)) return '';
    const open = unlocked(topicId), d = data(topicId);
    const icons = LV.map((k, i) => i < d.stage ? Quiz.LEVELS[k].icon : '⚪').join('');
    return `<div class="lesson exam-card ${isDone(topicId) ? 'done' : open ? 'current' : 'locked'}" data-exam="${topicId}">
      <div class="num">${isDone(topicId) ? '🏆' : open ? '📝' : '🔒'}</div>
      <div class="l-body"><div class="l-title">Kiểm tra cuối chủ đề</div><div class="l-words">${size(topicId)} câu × 3 cấp · ${starsEarned(topicId)}/${starsMax(topicId)}⭐${open ? '' : ' · mở khi xong mọi bài'}</div></div>
      <div class="l-stage">${icons}</div></div>`;
  }
  return { open, render, complete, nextLevel, starsEarned, starsMax, mapNode, listCard, pickWords, unlocked, isDone, size, current: () => cur };
})();
