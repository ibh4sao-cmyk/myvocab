/* srs.js – lặp lại ngắt quãng theo SM-2 (biến thể giống Anki)
   Điểm: 0 = Quên, 1 = Khó, 2 = Được, 3 = Dễ */
const SRS = (() => {
  const MIN = 60 * 1000, DAY = 24 * 60 * MIN;
  const LEARN_STEPS = [1 * MIN, 10 * MIN];      // các bước học từ mới
  const RELEARN_STEP = 10 * MIN;                // ôn lại khi quên
  const GRAD_GOOD = 1, GRAD_EASY = 4;           // khoảng cách (ngày) khi "tốt nghiệp"
  const EF_START = 2.5, EF_MIN = 1.3;
  const MASTER_DAYS = 21;                       // >= 21 ngày coi như đã thuộc

  const fresh = () => ({ state: 'new', ef: EF_START, interval: 0, step: 0, reps: 0, lapses: 0, due: 0, last: 0 });
  const get = w => w.srs || fresh();

  // Mốc "ngày học" bắt đầu lúc 4 giờ sáng (giống Anki) để học khuya không bị tính sang ngày mới
  function dayKey(t = Date.now()) {
    const d = new Date(t - 4 * 60 * MIN);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  }
  function endOfDay(t = Date.now()) {          // 4 giờ sáng hôm sau
    const d = new Date(t - 4 * 60 * MIN); d.setHours(24 + 4, 0, 0, 0); return d.getTime();
  }
  const fuzz = days => days < 3 ? days : Math.round(days * (0.95 + Math.random() * 0.1));

  /** Tính trạng thái mới sau khi chấm điểm (không thay đổi thẻ gốc) */
  function next(srs, grade, now = Date.now()) {
    const s = Object.assign(fresh(), srs);
    s.last = now; s.reps++;
    if (s.state === 'new' || s.state === 'learning') {
      if (grade === 0) { s.state = 'learning'; s.step = 0; s.due = now + LEARN_STEPS[0]; }
      else if (grade === 1) { s.state = 'learning'; s.due = now + Math.round((LEARN_STEPS[s.step] + (LEARN_STEPS[s.step + 1] || LEARN_STEPS[s.step])) / 2); }
      else if (grade === 2) {
        if (s.state === 'new') s.step = 0;
        s.step++;
        if (s.step >= LEARN_STEPS.length) { s.state = 'review'; s.interval = GRAD_GOOD; s.due = now + s.interval * DAY; }
        else { s.state = 'learning'; s.due = now + LEARN_STEPS[s.step]; }
      } else { s.state = 'review'; s.interval = GRAD_EASY; s.due = now + s.interval * DAY; }
    } else if (s.state === 'relearning') {
      if (grade === 0) s.due = now + RELEARN_STEP;
      else if (grade === 1) s.due = now + RELEARN_STEP;
      else { s.state = 'review'; s.interval = Math.max(1, s.interval) + (grade === 3 ? 1 : 0); s.due = now + s.interval * DAY; }
    } else { // review
      const overdue = Math.max(0, (now - s.due) / DAY);
      if (grade === 0) {
        s.lapses++; s.ef = Math.max(EF_MIN, s.ef - 0.2);
        s.interval = Math.max(1, Math.round(s.interval * 0.3));
        s.state = 'relearning'; s.due = now + RELEARN_STEP;
      } else {
        const ivHard = Math.max(s.interval + 1, Math.round(s.interval * 1.2));
        const ivGood = Math.max(ivHard + 1, Math.round((s.interval + overdue / 2) * s.ef));
        const ivEasy = Math.max(ivGood + 1, Math.round((s.interval + overdue) * (s.ef + 0.15) * 1.3));
        let iv;
        if (grade === 1) { s.ef = Math.max(EF_MIN, s.ef - 0.15); iv = ivHard; }
        else if (grade === 2) iv = ivGood;
        else { s.ef += 0.15; iv = ivEasy; }
        s.interval = Math.min(365, fuzz(iv));
        s.due = now + s.interval * DAY;
      }
    }
    return s;
  }

  /** Nhãn khoảng cách cho 4 nút */
  function label(ms) {
    if (ms < 60 * MIN) return `${Math.max(1, Math.round(ms / MIN))} phút`;
    if (ms < DAY) return `${Math.round(ms / (60 * MIN))} giờ`;
    const d = Math.round(ms / DAY);
    if (d < 30) return `${d} ngày`;
    if (d < 365) return `${Math.round(d / 30)} tháng`;
    return `${(d / 365).toFixed(1)} năm`;
  }
  function previews(srs, now = Date.now()) {
    return [0, 1, 2, 3].map(g => label(next(srs, g, now).due - now));
  }

  const isNew = w => get(w).state === 'new';
  const isDue = (w, now = Date.now()) => !isNew(w) && get(w).due <= now;
  const isDueToday = (w, now = Date.now()) => !isNew(w) && get(w).due < endOfDay(now);
  const isMastered = w => get(w).state === 'review' && get(w).interval >= MASTER_DAYS;
  const isLearning = w => ['learning', 'relearning'].includes(get(w).state);

  return { next, previews, get, fresh, dayKey, endOfDay, isNew, isDue, isDueToday, isMastered, isLearning, MASTER_DAYS };
})();
