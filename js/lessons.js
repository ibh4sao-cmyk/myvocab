/* lessons.js – chia chủ đề thành bài học (bước 5)
   Mỗi bài: 8 từ mới (theo thứ tự trong Excel) + 3 từ của bài trước (từ yếu nhất) + 2 từ ưu tiên (Baseline / TOP).
   Bài học gồm 4 chặng: 0 Flashcard → 1 Kiểm tra Dễ → 2 Vừa → 3 Khó → 4 Hoàn thành. Xong bài trước mới mở bài sau. */
const Lessons = (() => {
  const NEW_PER_LESSON = 8, PREV_REVIEW = 3, PRIORITY_REVIEW = 2;
  const STAGES = [
    { key: 'flash', icon: '📇', name: 'Flashcard' },
    { key: 'easy', icon: '🟢', name: 'Kiểm tra Dễ' },
    { key: 'medium', icon: '🟡', name: 'Kiểm tra Vừa' },
    { key: 'hard', icon: '🔴', name: 'Kiểm tra Khó' }
  ];

  const kind = topic => !topic ? 'normal' : /BASELINE/i.test(topic.name) ? 'base' : /\bTOP\b/i.test(topic.name) ? 'top' : 'normal';
  const ordered = topicId => Store.wordsOf(topicId).slice().sort((a, b) => a.createdAt - b.createdAt || 0);
  const chunks = topicId => {
    const ws = ordered(topicId), out = [];
    for (let i = 0; i < ws.length; i += NEW_PER_LESSON) out.push(ws.slice(i, i + NEW_PER_LESSON).map(w => w.id));
    return out;
  };
  const count = topicId => Math.ceil(Store.wordsOf(topicId).length / NEW_PER_LESSON);

  // Tiến độ lưu trong Store: db.lessons[topicId][idx] = { stage, reviewIds, best: {easy,medium,hard}, doneAt }
  function prog(topicId, idx) {
    const all = Store.lessonData();
    all[topicId] = all[topicId] || {};
    return all[topicId][idx] || (all[topicId][idx] = { stage: 0, reviewIds: null, best: {}, doneAt: 0 });
  }
  const isDone = (topicId, idx) => prog(topicId, idx).stage >= STAGES.length;
  const isUnlocked = (topicId, idx) => idx === 0 || isDone(topicId, idx - 1);
  const doneCount = topicId => { let n = 0; for (let i = 0; i < count(topicId); i++) if (isDone(topicId, i)) n++; return n; };
  const nextIdx = topicId => { for (let i = 0; i < count(topicId); i++) if (!isDone(topicId, i)) return i; return -1; };

  // Điểm "yếu": càng cao càng cần ôn
  function weakness(w) {
    const s = SRS.get(w);
    let sc = s.lapses * 3 + Math.max(0, 2.5 - s.ef) * 6 + (w.wrong || 0) * 2;
    if (SRS.isLearning(w)) sc += 3;
    if (s.state === 'review' && s.due <= Date.now()) sc += 2 + Math.min(5, (Date.now() - s.due) / 864e5);
    return sc + Math.random() * 0.5;
  }
  const byWeak = ws => ws.slice().sort((a, b) => weakness(b) - weakness(a));

  /** Chọn 5 từ ôn cho bài idx (chỉ chọn 1 lần, lưu lại cho tới khi xong bài) */
  function pickReview(topicId, idx) {
    const topics = Store.topics();
    const topic = Store.getTopic(topicId), k = kind(topic);
    const lessonChunks = chunks(topicId);
    const exclude = new Set(lessonChunks[idx] || []);
    const picked = [];
    const take = (list, n) => { for (const w of list) { if (picked.length >= n) break; if (!exclude.has(w.id)) { picked.push(w.id); exclude.add(w.id); } } };

    // 1) 3 từ yếu nhất của bài trước
    if (idx > 0) take(byWeak((lessonChunks[idx - 1] || []).map(Store.getWord).filter(Boolean)), PREV_REVIEW);
    // 2) 2 từ ưu tiên: Baseline + TOP đã học (không phải từ mới)
    const learned = t => t ? Store.wordsOf(t.id).filter(w => !SRS.isNew(w)) : [];
    const base = topics.find(t => kind(t) === 'base'), top = topics.find(t => kind(t) === 'top');
    let pools;
    if (k === 'base') pools = [learned(base).filter(w => !(lessonChunks[idx - 1] || []).includes(w.id))];
    else if (k === 'top') pools = [learned(base), learned(top)];
    else pools = [learned(base), learned(top)];
    const target = picked.length + PRIORITY_REVIEW;
    // xen kẽ: 1 từ mỗi nhóm cho đủ
    const sorted = pools.map(byWeak);
    let guard = 0;
    while (picked.length < target && sorted.some(p => p.length) && guard++ < 50) {
      for (const p of sorted) { const w = p.shift(); if (w && !exclude.has(w.id) && picked.length < target) { picked.push(w.id); exclude.add(w.id); } }
    }
    // 3) bài đầu tiên / chưa đủ: lấy thêm từ các bài trước trong cùng chủ đề hoặc nhóm ưu tiên
    const want = PREV_REVIEW + PRIORITY_REVIEW;
    if (picked.length < want) {
      const earlier = lessonChunks.slice(0, idx).flat().map(Store.getWord).filter(Boolean);
      take(byWeak([...earlier, ...pools.flat()]), want);
    }
    return picked;
  }

  /** Lấy danh sách từ của bài (13 từ) */
  function words(topicId, idx) {
    const p = prog(topicId, idx);
    if (!p.reviewIds) { p.reviewIds = pickReview(topicId, idx); Store.save(); }
    const newIds = chunks(topicId)[idx] || [];
    return { newIds, reviewIds: p.reviewIds.filter(id => Store.getWord(id)) };
  }

  function completeStage(topicId, idx, stage, score) {
    const p = prog(topicId, idx);
    if (score != null) { const key = STAGES[stage].key; p.best[key] = Math.max(p.best[key] || 0, score); }
    let advanced = false;
    if (p.stage === stage) { p.stage = stage + 1; advanced = true; }
    if (p.stage >= STAGES.length && !p.doneAt) p.doneAt = Date.now();
    Store.save();
    if (advanced && typeof Progress !== 'undefined') Progress.logStage(p.stage >= STAGES.length);
    if (advanced && typeof Rewards !== 'undefined') Rewards.onStage(topicId, idx, stage);
    Store.setLast(topicId);
  }

  return { STAGES, NEW_PER_LESSON, kind, count, chunks, prog, isDone, isUnlocked, doneCount, nextIdx, words, completeStage };
})();
