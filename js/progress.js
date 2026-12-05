/* progress.js – streak, mục tiêu ngày, sơ đồ lộ trình, trang tiến độ (bước 7a) */
const Progress = (() => {
  const DAY = 864e5;
  const keyToDate = k => { const [y, m, d] = k.split('-').map(Number); return new Date(y, m - 1, d); };
  const daysBetween = (a, b) => Math.round((keyToDate(b) - keyToDate(a)) / DAY);

  // ---------- Streak ----------
  /** Gọi khi có hoạt động đủ điều kiện (xong 1 chặng, hoặc ôn hết phần ôn hôm nay) */
  function markActive() {
    const st = Store.stats(), today = SRS.dayKey();
    if (st.lastStudyDate === today) return false;
    let msg = null;
    if (!st.lastStudyDate) st.streak = 1;
    else {
      const gap = daysBetween(st.lastStudyDate, today);
      const freezeOk = !st.freezeUsed || daysBetween(st.freezeUsed, today) >= 7;
      if (gap === 1) st.streak++;
      else if (gap === 2 && freezeOk) { st.streak++; st.freezeUsed = today; msg = '🧊 Hôm qua anh bận nên Ếch dùng 1 lần đóng băng, streak vẫn được giữ!'; }
      else st.streak = 1;
    }
    st.lastStudyDate = today;
    st.bestStreak = Math.max(st.bestStreak || 0, st.streak);
    Store.save();
    if (typeof toast === 'function') toast(msg || `🔥 Streak ${st.streak} ngày! Giữ lửa nhé!`);
    return true;
  }
  /** Streak hiển thị: nếu đã lỡ quá lâu thì về 0 */
  function currentStreak() {
    const st = Store.stats();
    if (!st.lastStudyDate) return 0;
    const gap = daysBetween(st.lastStudyDate, SRS.dayKey());
    const freezeOk = !st.freezeUsed || daysBetween(st.freezeUsed, SRS.dayKey()) >= 7;
    if (gap <= 1 || (gap === 2 && freezeOk)) return st.streak;
    return 0;
  }

  // ---------- Hoạt động theo ngày ----------
  function logStage(isLessonDone) {
    const td = Store.today(SRS.dayKey());
    td.stages = (td.stages || 0) + 1;
    if (isLessonDone) td.lessons = (td.lessons || 0) + 1;
    Store.save();
    markActive();
  }
  function onReviewCleared() { markActive(); }

  // ---------- Thống kê ----------
  function totals() {
    const topics = Store.topics();
    let lessons = 0, done = 0;
    topics.forEach(t => { lessons += Lessons.count(t.id); done += Lessons.doneCount(t.id); });
    const words = Store.allWords();
    const learned = words.filter(w => !SRS.isNew(w)).length;
    const mastered = words.filter(SRS.isMastered).length;
    return { lessons, done, learned, mastered, words: words.length, pct: lessons ? Math.round(done / lessons * 100) : 0 };
  }
  function pace() {   // số bài / ngày trung bình 14 ngày gần nhất (ngày có học)
    const d = Store.daily(); const keys = Object.keys(d).sort().slice(-14);
    const active = keys.filter(k => (d[k].lessons || 0) > 0);
    const sum = active.reduce((s, k) => s + d[k].lessons, 0);
    return Math.max(Store.settings().dailyGoal || 1, active.length ? sum / active.length : 0);
  }
  function eta() {
    const t = totals(); const left = t.lessons - t.done;
    if (!left) return null;
    const days = Math.ceil(left / pace());
    const dt = new Date(Date.now() + days * DAY);
    return dt.toLocaleDateString('vi-VN', { day: '2-digit', month: '2-digit', year: 'numeric' });
  }
  function lessonsToday() { return (Store.today(SRS.dayKey()).lessons || 0); }

  // ---------- Sơ đồ lộ trình ----------
  const ZIG = [150, 210, 230, 190, 120, 70, 50, 90];
  let expanded = null;
  function renderMap() {
    const t = totals();
    $('#map-pct').textContent = t.pct + '%';
    $('#map-learned').textContent = t.learned;
    $('#map-lessons').textContent = `${t.done}/${t.lessons}`;
    $('#map-bar').style.width = t.pct + '%';
    if (typeof Rewards !== 'undefined') Rewards.renderStarsCard();
    const e = eta();
    $('#map-eta').textContent = e ? `Với nhịp ${Math.round(pace() * 10) / 10} bài/ngày → dự kiến xong toàn bộ: ${e}` : '🏆 Đã xong toàn bộ lộ trình!';
    const topics = Store.topics();
    const cont = continueTarget();
    if (expanded === null && cont) expanded = cont.topicId;
    $('#map-body').innerHTML = topics.map((tp, ti) => {
      const n = Lessons.count(tp.id), d = Lessons.doneCount(tp.id), open = expanded === tp.id;
      let nodes = '';
      if (open) {
        const W = Math.min(window.innerWidth, 480) - 32, scale = Math.max(0.6, (W - 60) / 290);
        for (let i = 0; i < n; i++) {
          const done = Lessons.isDone(tp.id, i), un = Lessons.isUnlocked(tp.id, i);
          const cls = done ? 'done' : un ? 'cur' : 'lock';
          const p = Lessons.prog(tp.id, i);
          const tip = done ? `${'⭐'.repeat(1)} xong` : un ? Lessons.STAGES.map((s, k) => k < p.stage ? s.icon : '⚪').join('') : '';
          nodes += `<div class="node ${cls}" style="margin-left:${Math.round(ZIG[i % ZIG.length] * scale)}px" data-map-lesson="${tp.id}|${i}">${done ? '✓' : i + 1}${cls === 'cur' ? '<span class="frog">🐸</span>' : ''}${tip && cls !== 'done' ? `<span class="tip">${tip}</span>` : ''}</div>`;
        }
        if (typeof TopicExam !== 'undefined') nodes += TopicExam.mapNode(tp.id);
      }
      return `<div class="sec ${d === n && n ? 'sec-done' : ''}" data-map-topic="${tp.id}">
          <span>${emojiFor(tp.name, ti)} ${esc(tp.name.replace(/\s*★+$/, ''))}</span><small>${d}/${n} bài ${open ? '▾' : '▸'}</small></div>
        ${open ? `<div class="path">${nodes}</div>` : ''}`;
    }).join('') || '<div class="empty">Chưa có chủ đề nào</div>';
    // cuộn tới bài đang học
    setTimeout(() => { const c = document.querySelector('#map-body .node.cur'); if (c) c.scrollIntoView({ block: 'center', behavior: 'smooth' }); }, 100);
  }
  function toggleTopic(id) { expanded = expanded === id ? '' : id; renderMap(); }

  // ---------- Trang tiến độ ----------
  function renderStats() {
    const goal = Store.settings().dailyGoal || 1, got = lessonsToday();
    const pct = Math.min(100, Math.round(got / goal * 100));
    $('#pg-ring').style.background = `conic-gradient(var(--primary-mid) 0 ${pct}%, #E3EEE7 0)`;
    $('#pg-ring-num').textContent = `${got}/${goal}`;
    const td = Store.today(SRS.dayKey());
    const due = Study.counts().due;
    $('#pg-goal-text').innerHTML = `${got}/${goal} bài · ${td.reviews || 0} lượt ôn hôm nay<br>` +
      (Store.stats().lastStudyDate === SRS.dayKey() ? `🔥 Đã giữ streak hôm nay (${currentStreak()} ngày)` : `Xong 1 chặng hoặc ôn hết ${due} từ để giữ streak 🔥`);
    // lưới
    const topics = Store.topics();
    $('#pg-grid').innerHTML = topics.map((tp, ti) => {
      const n = Lessons.count(tp.id);
      let cells = '';
      for (let i = 0; i < n; i++) cells += `<i class="${Lessons.isDone(tp.id, i) ? 'd' : Lessons.isUnlocked(tp.id, i) ? 'c' : ''}" title="Bài ${i + 1}"></i>`;
      return `<div class="row" data-grid-topic="${tp.id}"><div class="t">${emojiFor(tp.name, ti)} ${esc(tp.name.replace(/^\d+-/, '').replace(/\s*★+$/, ''))} <small>${Lessons.doneCount(tp.id)}/${n}</small></div><div class="grid">${cells}</div></div>`;
    }).join('');
    // 7 ngày qua
    const d = Store.daily(); const days = [];
    for (let k = 6; k >= 0; k--) { const key = SRS.dayKey(Date.now() - k * DAY); days.push({ key, v: d[key] || {} }); }
    const val = x => (x.stages || 0) * 10 + (x.reviews || 0);
    const max = Math.max(1, ...days.map(x => val(x.v)));
    const wd = ['CN', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7'];
    $('#pg-week-note') && ($('#pg-week-note').textContent = 'Cột cao = học nhiều (chặng bài học + lượt ôn)');
    $('#pg-week').innerHTML = days.map(x => `<div class="bcol"><span class="bval">${x.v.lessons ? x.v.lessons + ' bài' : ''}</span><i style="height:${Math.round(val(x.v) / max * 100)}%"></i><span>${wd[keyToDate(x.key).getDay()]}</span></div>`).join('');
    // lịch ôn 7 ngày tới
    const ws = Store.allWords().filter(w => !SRS.isNew(w));
    const next = [];
    for (let k = 0; k < 7; k++) {
      const end = SRS.endOfDay(Date.now() + k * DAY);
      const start = k === 0 ? 0 : SRS.endOfDay(Date.now() + (k - 1) * DAY);
      next.push(ws.filter(w => SRS.get(w).due >= start && SRS.get(w).due < end).length);
    }
    const mx = Math.max(1, ...next);
    $('#pg-next').innerHTML = next.map((n, k) => `<div class="bcol"><span class="bval">${n || ''}</span><i class="alt" style="height:${Math.round(n / mx * 100)}%"></i><span>${k === 0 ? 'Nay' : wd[new Date(Date.now() + k * DAY).getDay()]}</span></div>`).join('');
    // từ hay sai
    const hard = Store.allWords().filter(w => (w.wrong || 0) + SRS.get(w).lapses > 0)
      .sort((a, b) => ((b.wrong || 0) + SRS.get(b).lapses * 2) - ((a.wrong || 0) + SRS.get(a).lapses * 2)).slice(0, 10);
    $('#pg-hard').innerHTML = hard.length ? hard.map(w => `<span class="chip" data-detail="${w.id}">${esc(w.word)} <small>×${(w.wrong || 0) + SRS.get(w).lapses}</small></span>`).join('') : '<span class="muted">Chưa có từ nào hay sai 👍</span>';
    $('#pg-hard-btn').classList.toggle('hidden', !hard.length);
    $('#pg-hard-btn').onclick = () => Study.startCustom(hard.map(w => w.id));
    // số liệu tổng
    const t = totals();
    $('#pg-sum').innerHTML = `<div><b>${t.learned}</b><span>từ đã học</span></div><div><b>${t.mastered}</b><span>từ đã thuộc (≥21 ngày)</span></div><div><b>${currentStreak()}</b><span>streak hiện tại</span></div><div><b>${Store.stats().bestStreak || 0}</b><span>streak dài nhất</span></div>`;
  }

  return { markActive, currentStreak, logStage, onReviewCleared, totals, eta, lessonsToday, renderMap, toggleTopic, renderStats };
})();
