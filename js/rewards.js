/* rewards.js – sao, rương quà, XP, cấp độ, quà nhỏ, huy hiệu, câu khích lệ, pháo giấy, âm thanh (bước 7b) */
const Rewards = (() => {
  // ---------- Cấu hình ----------
  const LESSON_STARS = [1, 2, 3, 4];               // Flashcard, Dễ, Vừa, Khó = 10 sao / bài
  const CHEST_EVERY = 50;
  const XP = { flashGood: 2, flashHard: 1, review: 1, quizCorrect: { easy: 3, medium: 5, hard: 8 }, quizPass: { easy: 20, medium: 30, hard: 50 }, lessonDone: 50, chest: 100 };
  const LEVELS = [
    { min: 0,     icon: '🥚', name: 'Trứng ếch',     items: [['💧', 'Giọt sương', 300], ['🍃', 'Lá sen', 600], ['🌸', 'Hoa sen', 850]] },
    { min: 1000,  icon: '🐟', name: 'Nòng nọc',      items: [['🐛', 'Con sâu', 1500], ['🫧', 'Bong bóng', 2100], ['🪀', 'Yo-yo', 2600]] },
    { min: 3000,  icon: '🐸', name: 'Ếch con',       items: [['🍭', 'Kẹo mút', 3600], ['🧃', 'Hộp sữa', 4300], ['🎈', 'Bóng bay', 5000], ['🧸', 'Gấu bông', 5600]] },
    { min: 6000,  icon: '💼', name: 'Ếch đi làm',    items: [['☕', 'Cà phê sáng', 7000], ['👔', 'Cà vạt', 8200], ['💻', 'Laptop', 9400], ['💵', 'Lương tháng đầu', 10500]] },
    { min: 11000, icon: '🦺', name: 'Ếch Engineer',  items: [['⛑️', 'Mũ bảo hộ', 12500], ['📐', 'Bộ thước kỹ sư', 14200], ['📜', 'Chứng chỉ hành nghề', 16000], ['💰', 'Thưởng dự án', 17500]] },
    { min: 18000, icon: '📋', name: 'Ếch PM',        items: [['📱', 'Điện thoại mới', 20500], ['🛵', 'Xe máy', 23500], ['✈️', 'Du lịch Nhật Bản', 26500]] },
    { min: 27000, icon: '👑', name: 'Ếch Director',  items: [['🚗', 'Ô tô', 30000], ['🏠', 'Căn nhà', 35000], ['🏝️', 'Kỳ nghỉ Maldives', 40000]] }
  ];
  const CHEST_PRIZES = [['🏅', 'Huy chương đồng'], ['🎟️', 'Vé xem phim'], ['🍣', 'Buffet sushi'], ['🎫', 'Vé concert'], ['🧳', 'Vali du lịch'], ['⌚', 'Đồng hồ xịn'],
    ['🎮', 'Máy chơi game'], ['📚', 'Bộ sách hay'], ['🧧', 'Bao lì xì'], ['🏖️', 'Voucher resort'], ['🎧', 'Tai nghe chống ồn'], ['🍰', 'Bánh kem'], ['🪴', 'Chậu cây văn phòng'], ['🖊️', 'Bút ký sang chảnh']];
  const BADGES = [
    { id: 'streak3', icon: '🔥', name: '3 ngày liên tiếp', test: c => c.bestStreak >= 3 },
    { id: 'streak7', icon: '🔥', name: '7 ngày liên tiếp', test: c => c.bestStreak >= 7 },
    { id: 'streak30', icon: '🌋', name: '30 ngày liên tiếp', test: c => c.bestStreak >= 30 },
    { id: 'lesson1', icon: '🎓', name: 'Bài học đầu tiên', test: c => c.lessonsDone >= 1 },
    { id: 'lesson10', icon: '📗', name: 'Xong 10 bài', test: c => c.lessonsDone >= 10 },
    { id: 'words100', icon: '💯', name: '100 từ đã học', test: c => c.learned >= 100 },
    { id: 'words300', icon: '🧠', name: '300 từ đã học', test: c => c.learned >= 300 },
    { id: 'base', icon: '💬', name: 'Xong Baseline', test: c => c.topicDone.base },
    { id: 'top', icon: '⭐', name: 'Xong TOP', test: c => c.topicDone.top },
    { id: 'topic1', icon: '🏁', name: 'Xong 1 chủ đề', test: c => c.topicsDone >= 1 },
    { id: 'allTopics', icon: '🏗️', name: 'Xong toàn bộ chủ đề', test: c => c.topicsDone >= c.topics && c.topics > 0 }
  ];

  // ---------- Câu khích lệ ----------
  const LINES = {
    item: ['{i} về tay Ếch rồi! Chăm chỉ thế này thì ai cản nổi 😎', 'Ting ting! {i} đã vào tủ đồ. Sếp mà biết chắc tăng lương luôn 💸',
      'Quà xịn {i} cho người chịu khó! Ếch tự hào về anh lắm 🐸💚', '{i} – phần thưởng cho từng phút anh bỏ ra hôm nay ⏱️✨',
      'Woa, {i}! Cứ đà này cuối năm Ếch thành đại gia mất 🤑', 'Ếch nhảy cẫng lên vì {i}! Mai mình học tiếp nhé 🐸🎉'],
    level: ['LÊN CẤP! Ếch giờ đã là {l} 🎊 Danh hiệu mới, khí chất mới!', 'Chúc mừng {l}! Tiếng Anh dự án giờ là "chuyện nhỏ" rồi 💪',
      '{l} đã xuất hiện! Họp với nhà thầu nước ngoài cũng không ngán 😎', 'Level up! {l} – mỗi cấp là một bước gần hơn tới email trôi chảy 📧'],
    chest: ['Mở rương! Ếch nhận được {i} 🎁 Đúng là học chăm thì quà to!', 'Rương báu đã mở: {i}! 50 sao vừa rồi xứng đáng từng sao ⭐',
      'Bùm! {i} rơi ra từ rương 🎁 Rương sau còn xịn hơn nữa đó...', 'Quà từ rương: {i}! Anh đang đi rất nhanh trên lộ trình 🚀'],
    cup: ['🏆 {i}! Một cột mốc cực lớn, Ếch cúi đầu nể phục 🙇', '🏆 {i} thuộc về anh! Chặng đường này không phải ai cũng đi được 👑'],
    badge: ['Huy hiệu mới: {i}! Thêm một kỷ lục cá nhân 🏅', 'Mở khoá huy hiệu {i}! Ếch đeo lên ngực ngay 😤🏅'],
    pass: ['Qua rồi! Não anh vừa nâng cấp thêm một nấc 🧠⬆️', 'Xuất sắc! Từ vựng này giờ là của anh rồi 💚', 'Ngon lành! Ếch vỗ tay rần rần 👏🐸'],
    fail: ['Chưa qua cũng không sao, sai là cách nhớ lâu nhất đó 💪', 'Ếch tin anh làm lại sẽ qua ngay! Xem kỹ các câu sai rồi thử lại nhé 🐸', 'Sắp được rồi! Thêm 1 lượt nữa là "ăn" luôn 🔥']
  };
  const pick = a => a[Math.floor(Math.random() * a.length)];
  const fill = (s, m) => s.replace('{i}', m.i || '').replace('{l}', m.l || '');

  // ---------- Dữ liệu ----------
  function R() { const d = Store.rewardData(); d.items = d.items || []; d.chests = d.chests || []; d.badges = d.badges || []; return d; }
  const xp = () => Store.stats().xp || 0;
  function levelOf(x = xp()) { let i = 0; LEVELS.forEach((L, k) => { if (x >= L.min) i = k; }); return i; }
  const allItems = () => LEVELS.flatMap((L, li) => L.items.map(([e, n, at]) => ({ e, n, at, li })));

  function examStars(topicId) { return typeof TopicExam !== 'undefined' ? TopicExam.starsEarned(topicId) : 0; }
  function examMax(topicId) { return typeof TopicExam !== 'undefined' ? TopicExam.starsMax(topicId) : 0; }
  function stars() {
    let s = 0;
    Store.topics().forEach(t => {
      for (let i = 0; i < Lessons.count(t.id); i++) { const st = Lessons.prog(t.id, i).stage; for (let k = 0; k < Math.min(st, 4); k++) s += LESSON_STARS[k]; }
      s += examStars(t.id);
    });
    return s;
  }
  function starsMax() { return Store.topics().reduce((s, t) => s + Lessons.count(t.id) * 10 + examMax(t.id), 0); }
  function milestones() {
    const max = starsMax(), out = [];
    for (let m = CHEST_EVERY; m < max; m += CHEST_EVERY) out.push({ at: m, type: m === Math.round(max / 2 / CHEST_EVERY) * CHEST_EVERY ? 'silver' : 'chest' });
    if (max) out.push({ at: max, type: 'gold' });
    return out;
  }


  /** Số từ đã học thật: đếm 8 từ mới của mỗi bài đã hoàn thành, theo từng chủ đề */
  function learnedCount() {
    let words = 0, lessons = 0; const per = [];
    Store.topics().forEach(t => {
      const ch = Lessons.chunks(t.id); let n = 0, l = 0;
      ch.forEach((ids, i) => { if (Lessons.isDone(t.id, i)) { n += ids.length; l++; } });
      if (l) per.push({ name: t.name.replace(/^\d+\s*-\s*/, '').replace(/\s*★+$/, ''), n, l });
      words += n; lessons += l;
    });
    return { words, lessons, topics: per.length, per: per.sort((a, b) => b.n - a.n) };
  }
  /** Câu 1: chúc mừng + con số thật, nhiều cảm xúc, không lặp khuôn */
  function wordsToday() {
    const k = SRS.dayKey(), d = Store.daily()[k]; return d ? (d.lessons || 0) * 8 : 0;
  }
  function vibe(n) {   // so sánh vui theo độ lớn
    if (n < 30) return pick(['nhỏ mà có võ', 'khởi đầu ngon lành', 'những viên gạch đầu tiên đã đặt xong']);
    if (n < 80) return pick(['đủ để đọc hiểu một email công việc rồi', 'bằng cả một tờ ghi chú dán kín màn hình', 'Ếch phải dùng cả hai tay mới đếm xuể']);
    if (n < 160) return pick(['đủ để tự tin ngồi họp với nhà thầu', 'nhiều hơn số từ trong một biên bản họp', 'cả một cuốn sổ tay từ vựng nhỏ đó']);
    if (n < 300) return pick(['bằng cả chồng tài liệu dự án dày cộp', 'đủ đọc hiểu phần lớn hồ sơ thiết kế', 'đồng nghiệp bắt đầu phải nể rồi đấy']);
    if (n < 450) return pick(['gần như cả bộ từ điển dự án nằm trong đầu anh', 'đọc spec, viết email, họp hành đều không ngán', 'đúng chất kỹ sư song ngữ']);
    return pick(['cả kho từ vựng dự án giờ thuộc về anh', 'chuẩn "từ điển sống" của công trường', 'Ếch không còn gì để dạy nữa rồi 🥹']);
  }
  function congrats() {
    const c = learnedCount(), today = wordsToday();
    const started = Store.allWords().filter(w => !SRS.isNew(w)).length;
    if (!c.lessons) return started
      ? pick([`🌱 Ôi, những từ đầu tiên đã nảy mầm rồi! Anh đang làm quen <b>${started} từ</b>, sắp xong bài đầu tiên luôn.`,
              `😍 Bước đầu tiên luôn là khó nhất, và anh vừa bước qua nó với <b>${started} từ</b> đầu tiên!`])
      : pick([`🌱 Hạt mầm đầu tiên đã gieo! Xong bài 1 là có ngay <b>8 từ</b> bỏ túi.`, `🥚 Ếch vừa cựa mình trong trứng vì anh bắt đầu học đó!`]);
    const top = c.per[0], N = `<b>${c.words} từ</b>`, L = `<b>${c.lessons} bài</b>`, T = `<b>${c.topics} chủ đề</b>`;
    const topicBit = c.per.length > 1 ? `, nhiều nhất là ${esc(top.name)} với ${top.n} từ` : ` ${esc(top.name)}`;
    const opts = [
      `🎉 Trời ơi, ${N} rồi đó anh! ${vibe(c.words).replace(/^./, m => m.toUpperCase())} 😍`,
      `🥳 Nhìn lại mà xem: ${L} xong xuôi, ${N} đã thành của anh, ${vibe(c.words)}!`,
      `💚 Ếch cảm động thật sự: anh đã chinh phục ${N} qua ${T}${topicBit}.`,
      `🔥 ${N}! Con số này là từng buổi tối anh chịu khó ngồi học đó, ${vibe(c.words)}.`,
      `✨ Wow, ${L} hoàn thành, ${N} bỏ túi. Anh có thấy mình tiến bộ không? Ếch thì thấy rõ lắm!`,
      `🤩 Từ con số 0 đến ${N}, ${vibe(c.words)}. Tự hào ghê!`
    ];
    if (today) opts.push(`🚀 Riêng hôm nay anh đã nạp thêm <b>${today} từ</b>, nâng tổng lên ${N}. Năng suất quá trời!`,
                          `😎 Hôm nay +${today} từ, tổng cộng ${N}. Ai bảo người bận rộn không học được?`);
    if (c.topics > 1) opts.push(`🗺️ ${T} đã có dấu chân anh, ${N} đã được thu phục, ${vibe(c.words)}!`);
    return pick(opts);
  }

  // ---------- Cây từ vựng (lớn dần theo số từ) + vòng sáng XP ----------
  const TREE_STAGES = [[0, '🌰', 'Hạt mầm'], [1, '🌱', 'Mầm non'], [20, '🌿', 'Cây con'], [60, '🪴', 'Cây non'], [150, '🌳', 'Cây trưởng thành'], [300, '🌸', 'Cây ra hoa'], [450, '🍊', 'Cây trĩu quả']];
  function treeStage(n) { let i = 0; TREE_STAGES.forEach((s, k) => { if (n >= s[0]) i = k; }); return i; }
  function rnd(seed) { let x = seed; return () => { x = (x * 16807) % 2147483647; return (x - 1) / 2147483646; }; }
  function treeSVG(size = 220) {
    const n = learnedCount().words, mastered = Store.allWords().filter(SRS.isMastered).length;
    const total = Store.allWords().length || 1;
    const f = Math.min(1, Math.pow(n / Math.max(450, total * 0.8), 0.6));      // độ lớn 0..1
    const x = xp(), li = levelOf(), L = LEVELS[li], nL = LEVELS[li + 1];
    const xpPct = nL ? (x - L.min) / (nL.min - L.min) : 1;
    const R0 = 92, C = 2 * Math.PI * R0, cx = 100, gy = 158;
    const trunkH = n ? 14 + 62 * f : 0, trunkW = 3 + 9 * f;
    const top = gy - trunkH, canR = n ? 12 + 44 * f : 0;
    const r = rnd(7), leaves = [], leafN = Math.min(160, Math.ceil(n / 3));
    const greens = ['#34D399', '#10B981', '#059669', '#6EE7B7', '#047857'];
    for (let i = 0; i < leafN; i++) {
      const a = r() * Math.PI * 2, d = Math.sqrt(r()) * canR;
      const lx = cx + Math.cos(a) * d * 1.15, ly = top - canR * 0.35 + Math.sin(a) * d * 0.8;
      leaves.push(`<circle cx="${lx.toFixed(1)}" cy="${ly.toFixed(1)}" r="${(3 + 4 * f + r() * 2).toFixed(1)}" fill="${greens[i % 5]}" opacity=".92"/>`);
    }
    const blooms = [], fruits = [];
    if (n >= 300) for (let i = 0; i < Math.min(30, Math.floor((n - 280) / 8)); i++) { const a = r() * 6.283, d = Math.sqrt(r()) * canR * 0.95;
      blooms.push(`<circle cx="${(cx + Math.cos(a) * d * 1.1).toFixed(1)}" cy="${(top - canR * 0.35 + Math.sin(a) * d * 0.75).toFixed(1)}" r="2.6" fill="#F9A8D4" stroke="#fff" stroke-width=".8"/>`); }
    for (let i = 0; i < Math.min(40, Math.floor(mastered / 10)); i++) { const a = r() * 6.283, d = Math.sqrt(r()) * canR * 0.9;
      fruits.push(`<circle cx="${(cx + Math.cos(a) * d * 1.1).toFixed(1)}" cy="${(top - canR * 0.35 + Math.sin(a) * d * 0.75).toFixed(1)}" r="3.6" fill="#F59E0B" stroke="#fff" stroke-width="1"/>`); }
    const branches = n >= 20 ? [[-1, .55], [1, .45], [-1, .3], [1, .75]].slice(0, n >= 150 ? 4 : 2).map(([s, k]) => {
      const by = gy - trunkH * k; return `<path d="M${cx} ${by.toFixed(1)} q ${s * canR * .3} ${-canR * .25} ${s * canR * .6} ${-canR * .45}" stroke="#92400E" stroke-width="${(trunkW * .45).toFixed(1)}" fill="none" stroke-linecap="round"/>`; }).join('') : '';
    const seed = !n ? `<ellipse cx="${cx}" cy="${gy - 4}" rx="7" ry="5" fill="#B45309"/><path d="M${cx} ${gy - 8} q 4 -8 9 -6" stroke="#10B981" stroke-width="2.5" fill="none" stroke-linecap="round"/>` : '';
    const glow = 2 + 6 * xpPct;
    return `<svg viewBox="0 0 200 200" width="${size}" height="${size}" class="tree-svg" role="img" aria-label="Cây từ vựng ${n} từ">
      <defs><radialGradient id="tbg" cx="50%" cy="45%" r="55%"><stop offset="0" stop-color="#ECFDF5"/><stop offset="1" stop-color="#D1FAE5"/></radialGradient>
        <linearGradient id="tring" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#6EE7B7"/><stop offset=".6" stop-color="#10B981"/><stop offset="1" stop-color="#FCD34D"/></linearGradient>
        <filter id="tglow" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="${glow.toFixed(1)}" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter>
        <clipPath id="tclip"><circle cx="100" cy="100" r="84"/></clipPath></defs>
      <circle cx="100" cy="100" r="84" fill="url(#tbg)"/>
      <g clip-path="url(#tclip)"><ellipse cx="100" cy="${gy + 22}" rx="110" ry="30" fill="#A7F3D0"/>
        ${n ? `<path d="M${cx - trunkW / 2} ${gy} L${cx - trunkW * .3} ${top + 6} L${cx + trunkW * .3} ${top + 6} L${cx + trunkW / 2} ${gy} Z" fill="#B45309"/>` : ''}${branches}${seed}
        ${leaves.join('')}${blooms.join('')}${fruits.join('')}</g>
      <circle cx="100" cy="100" r="${R0}" fill="none" stroke="#E3EEE7" stroke-width="8"/>
      <circle cx="100" cy="100" r="${R0}" fill="none" stroke="url(#tring)" stroke-width="8" stroke-linecap="round" filter="url(#tglow)"
        stroke-dasharray="${(C * Math.max(.01, xpPct)).toFixed(1)} ${C.toFixed(1)}" transform="rotate(-90 100 100)"/>
    </svg>`;
  }
  function renderTree(sel = '#home-tree') {
    const el = document.querySelector(sel); if (!el) return;
    const c = learnedCount(), total = Store.allWords().length, si = treeStage(c.words), S = TREE_STAGES[si], nS = TREE_STAGES[si + 1];
    const x = xp(), li = levelOf(), L = LEVELS[li], nL = LEVELS[li + 1];
    const mastered = Store.allWords().filter(SRS.isMastered).length;
    el.innerHTML = `<div class="tree-wrap">${treeSVG(170)}
      <div class="tree-info"><div class="big">${S[1]} Cây từ vựng</div>
        <div class="tree-num"><b>${c.words}</b><span>/ ${total} từ đã học</span></div>
        <div class="muted">${S[2]}${nS ? ` · thêm <b>${nS[0] - c.words} từ</b> để thành ${nS[1]} ${nS[2]}` : ' · cây đã lớn hết cỡ!'}</div>
        <div class="muted">🍊 ${mastered} quả = từ đã nhớ lâu (≥ 21 ngày)</div>
        <div class="tree-lv">✨ Vòng sáng: ${L.icon} Lv.${li + 1} ${L.name}<br><small>${nL ? `${(x - L.min).toLocaleString('vi-VN')}/${(nL.min - L.min).toLocaleString('vi-VN')} XP tới ${nL.icon} ${nL.name}` : 'Đã sáng trọn vòng!'}</small></div>
      </div></div>`;
  }

  // ---------- Hàng đợi popup ----------
  const queue = [];
  let showing = false;
  function push(p) { queue.push(p); if (!showing) setTimeout(showNext, 400); }
  function showNext() {
    const p = queue.shift();
    if (!p) { showing = false; return; }
    showing = true;
    $('#rw-icon').textContent = p.icon;
    $('#rw-title').textContent = p.title;
    $('#rw-line1').innerHTML = congrats();
    $('#rw-line').textContent = p.line;
    $('#rw-teaser').innerHTML = teaser();
    const tr = document.getElementById('rw-tree'); if (tr) tr.innerHTML = treeSVG(110);
    $('#reward-modal').classList.remove('hidden');
    confetti(); sound('reward');
  }
  function closePopup() { $('#reward-modal').classList.add('hidden'); setTimeout(showNext, 250); }

  /** Mồi nhử cho mốc gần nhất */
  function teaser() {
    const s = stars(), nextChest = milestones().find(m => m.at > s);
    const x = xp(), nextItem = allItems().find(it => it.at > x);
    const L = LEVELS[levelOf()], nextL = LEVELS[levelOf() + 1];
    const opts = [];
    if (nextChest) { const d = nextChest.at - s; opts.push({ d: d / 10, t: `Chỉ còn <b>${d} sao</b> nữa là mở ${nextChest.type === 'chest' ? 'rương 🎁 tiếp theo' : '🏆 cúp'}${d <= 10 ? ', chừng 1 bài thôi!' : ` (~${Math.ceil(d / 10)} bài)`}` }); }
    if (nextItem) { const d = nextItem.at - x; opts.push({ d: d / 400, t: `Thêm <b>${d.toLocaleString('vi-VN')} XP</b> là Ếch được ${nextItem.e} ${nextItem.n}!` }); }
    if (nextL) { const d = nextL.min - x; opts.push({ d: d / 400 + 0.5, t: `Còn <b>${d.toLocaleString('vi-VN')} XP</b> để lên ${nextL.icon} ${nextL.name}` }); }
    opts.sort((a, b) => a.d - b.d);
    return opts.length ? '👉 ' + opts[0].t : '👑 Anh đã sưu tầm đủ mọi thứ rồi!';
  }
  /** Nhận xét tiến bộ thật */
  function progressNote() {
    const d = Store.daily(), D = 864e5;
    const sumWeek = off => { let n = 0; for (let k = off; k < off + 7; k++) { const v = d[SRS.dayKey(Date.now() - k * D)]; if (v) n += (v.lessons || 0) * 8; } return n; };
    const thisW = sumWeek(0), lastW = sumWeek(7);
    const t = Progress.totals(), st = Progress.currentStreak();
    const notes = [];
    if (thisW && lastW && thisW > lastW) notes.push(`📈 Tuần này anh đã học thêm ${thisW} từ mới, nhiều hơn tuần trước ${thisW - lastW} từ!`);
    else if (thisW) notes.push(`📚 Tuần này anh đã học thêm ${thisW} từ mới.`);
    if (st >= 2) notes.push(`🔥 Streak ${st} ngày liên tiếp, đừng để đứt nha!`);
    notes.push(`🗺️ Đã đi được ${t.pct}% lộ trình · ${t.learned} từ đã học.`);
    return pick(notes);
  }

  // ---------- Cộng XP & kiểm tra mốc ----------
  function addXP(n, src) {
    if (!n) return;
    const st = Store.stats(), before = st.xp || 0, dev = Store.deviceId();
    st.xpBy = st.xpBy || {};
    if (!Object.keys(st.xpBy).length && before) st.xpBy[dev] = before;      // dữ liệu cũ
    st.xpBy[dev] = (st.xpBy[dev] || 0) + n;
    st.xp = Object.values(st.xpBy).reduce((a, b) => a + b, 0);
    Store.save();
    const lb = levelOf(before), la = levelOf(st.xp);
    allItems().filter(it => it.at > before && it.at <= st.xp).forEach(it => {
      R().items.push({ e: it.e, n: it.n, at: Date.now() }); Store.save();
      push({ icon: it.e, title: `Quà mới: ${it.n}`, line: fill(pick(LINES.item), { i: `${it.e} ${it.n}` }) });
    });
    if (la > lb) { const L = LEVELS[la]; push({ icon: L.icon, title: `Lên cấp ${la + 1}: ${L.name}`, line: fill(pick(LINES.level), { l: `${L.icon} ${L.name}` }) }); }
    if (typeof toast === 'function' && src !== 'silent') toast(`⭐ +${n} XP`);
    refreshHeader();
  }
  function checkChests() {
    const s = stars(), d = R();
    milestones().filter(m => m.at <= s && !d.chests.some(c => c.at === m.at)).forEach(m => {
      let prize;
      if (m.type === 'chest') { const left = CHEST_PRIZES.filter(c => !d.chests.some(x => x.n === c[1])); prize = pick(left.length ? left : CHEST_PRIZES); }
      else if (m.type === 'silver') prize = ['🥈', 'Cúp bạc nửa chặng đường'];
      else prize = ['🏆', 'Cúp vàng "Bậc thầy từ vựng dự án"'];
      d.chests.push({ at: m.at, type: m.type, e: prize[0], n: prize[1], time: Date.now() });
      Store.save();
      push({ icon: m.type === 'chest' ? '🎁' : prize[0], title: m.type === 'chest' ? `Mở rương ${m.at} sao!` : prize[1],
        line: fill(pick(m.type === 'chest' ? LINES.chest : LINES.cup), { i: `${prize[0]} ${prize[1]}` }) });
      addXP(XP.chest, 'silent');
    });
  }
  function checkBadges() {
    const d = R(), topics = Store.topics();
    const done = t => Lessons.count(t.id) > 0 && Lessons.doneCount(t.id) === Lessons.count(t.id);
    const ctx = {
      bestStreak: Store.stats().bestStreak || 0,
      lessonsDone: topics.reduce((s, t) => s + Lessons.doneCount(t.id), 0),
      learned: Store.allWords().filter(w => !SRS.isNew(w)).length,
      topicDone: { base: topics.some(t => Lessons.kind(t) === 'base' && done(t)), top: topics.some(t => Lessons.kind(t) === 'top' && done(t)) },
      topicsDone: topics.filter(done).length, topics: topics.length
    };
    BADGES.filter(b => !d.badges.includes(b.id) && b.test(ctx)).forEach(b => {
      d.badges.push(b.id); Store.save();
      push({ icon: b.icon, title: `Huy hiệu: ${b.name}`, line: fill(pick(LINES.badge), { i: `${b.icon} ${b.name}` }) });
    });
  }

  // ---------- Móc vào các sự kiện ----------
  function onStage(topicId, idx, stage) {
    if (stage === 3) addXP(XP.lessonDone, 'silent');
    checkChests(); checkBadges();
  }
  function onQuiz(level, correct, pass) {
    addXP(correct * XP.quizCorrect[level] + (pass ? XP.quizPass[level] : 0), 'quiz');
    checkChests(); checkBadges();
  }
  function after() { checkChests(); checkBadges(); }

  // ---------- Hiển thị ----------
  function refreshHeader() {
    const el = document.getElementById('xp'); if (el) el.textContent = xp().toLocaleString('vi-VN');
    const lv = document.getElementById('lvl'); if (lv) { const L = LEVELS[levelOf()]; lv.textContent = `${L.icon} Lv.${levelOf() + 1}`; lv.title = L.name; }
  }
  function renderStarsCard() {
    const s = stars(), max = starsMax(), ms = milestones();
    const next = ms.find(m => m.at > s);
    const pct = max ? s / max * 100 : 0;
    const R0 = 52, C = 2 * Math.PI * R0;
    const marks = ms.map(m => { const a = m.at / max * 2 * Math.PI - Math.PI / 2; const x = 64 + R0 * Math.cos(a), y = 64 + R0 * Math.sin(a); const got = m.at <= s;
      return `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${m.type === 'chest' ? 3.5 : 6}" fill="${got ? '#10B981' : (m.type === 'chest' ? '#FCD34D' : '#F59E0B')}" stroke="#fff" stroke-width="1.5"/>`; }).join('');
    const track = ms.map(m => `<span class="ms ${m.at <= s ? 'got' : ''} ${next && m.at === next.at ? 'next' : ''}" title="${m.at} sao"><b>${m.type === 'chest' ? (m.at <= s ? '✅' : '🎁') : m.type === 'silver' ? '🥈' : '🏆'}</b>${m.at}</span>`).join('');
    $('#map-stars').innerHTML = `<div class="card stars-card">
      <div class="stars-top">
        <svg viewBox="0 0 128 128" class="star-ring"><circle cx="64" cy="64" r="${R0}" fill="none" stroke="#E3EEE7" stroke-width="12"/>
          <circle cx="64" cy="64" r="${R0}" fill="none" stroke="url(#sg)" stroke-width="12" stroke-linecap="round" stroke-dasharray="${(C * pct / 100).toFixed(1)} ${C.toFixed(1)}" transform="rotate(-90 64 64)"/>
          <defs><linearGradient id="sg"><stop offset="0" stop-color="#FCD34D"/><stop offset="1" stop-color="#F59E0B"/></linearGradient></defs>${marks}
          <text x="64" y="62" text-anchor="middle" class="ring-num">${s}</text><text x="64" y="80" text-anchor="middle" class="ring-sub">/ ${max} ⭐</text></svg>
        <div><div class="big">⭐ Sao lộ trình</div><div class="muted">${next ? `Mốc tiếp theo: <b>${next.at}⭐</b> ${next.type === 'chest' ? '🎁 rương quà' : next.type === 'silver' ? '🥈 cúp bạc' : '🏆 cúp vàng'}<br>Còn ${next.at - s} sao (~${Math.ceil((next.at - s) / 10)} bài)` : '🏆 Đã đạt mọi mốc!'}</div>
          <div class="muted small-note">Mỗi bài: 📇1 · 🟢2 · 🟡3 · 🔴4 = 10⭐<br>Kiểm tra cuối chủ đề: 20–30⭐</div></div>
      </div>
      <div class="ms-track">${track}</div></div>`;
    setTimeout(() => { const n = document.querySelector('.ms.next'); if (n) n.scrollIntoView({ inline: 'center', block: 'nearest' }); }, 50);
  }
  function renderCloset() {
    const x = xp(), li = levelOf(), L = LEVELS[li], nextL = LEVELS[li + 1];
    const pct = nextL ? Math.round((x - L.min) / (nextL.min - L.min) * 100) : 100;
    const d = R();
    $('#cl-level').innerHTML = `<div class="cl-frog">${L.icon}</div><div style="flex:1"><div class="big">Lv.${li + 1} ${L.name}</div>
      <div class="muted">${x.toLocaleString('vi-VN')} XP${nextL ? ` · còn ${(nextL.min - x).toLocaleString('vi-VN')} XP lên ${nextL.icon} ${nextL.name}` : ' · cấp cao nhất!'}</div>
      <div class="bigbar"><i style="width:${pct}%"></i></div></div>`;
    $('#cl-items').innerHTML = LEVELS.map((Lv, k) => `<div class="cl-group"><div class="cl-gname">${Lv.icon} ${Lv.name} <small>từ ${Lv.min.toLocaleString('vi-VN')} XP</small></div>
      <div class="cl-grid">${Lv.items.map(([e, n, at]) => `<div class="cl-item ${x >= at ? 'own' : ''}"><b>${e}</b><span>${n}</span><small>${x >= at ? '✓' : at.toLocaleString('vi-VN') + ' XP'}</small></div>`).join('')}</div></div>`).join('');
    $('#cl-chests').innerHTML = d.chests.length ? d.chests.map(c => `<div class="cl-item own"><b>${c.e}</b><span>${esc(c.n)}</span><small>${c.at}⭐</small></div>`).join('') : '<span class="muted">Chưa mở rương nào. Đạt 50⭐ để mở rương đầu tiên!</span>';
    $('#cl-badges').innerHTML = BADGES.map(b => `<div class="cl-item ${d.badges.includes(b.id) ? 'own' : ''}"><b>${b.icon}</b><span>${b.name}</span></div>`).join('');
  }

  // ---------- Pháo giấy & âm thanh ----------
  function confetti() {
    const box = document.createElement('div'); box.className = 'confetti';
    const colors = ['#10B981', '#FCD34D', '#F59E0B', '#60A5FA', '#F472B6', '#34D399'];
    for (let i = 0; i < 70; i++) {
      const p = document.createElement('i');
      p.style.left = Math.random() * 100 + 'vw'; p.style.background = colors[i % colors.length];
      p.style.animationDelay = Math.random() * 0.4 + 's'; p.style.animationDuration = 1.6 + Math.random() * 1.2 + 's';
      p.style.transform = `rotate(${Math.random() * 360}deg)`;
      box.appendChild(p);
    }
    document.body.appendChild(box); setTimeout(() => box.remove(), 3200);
  }
  let ctx = null;
  function sound(type) {
    if (Store.settings().sounds === false) return;
    try {
      ctx = ctx || new (window.AudioContext || window.webkitAudioContext)();
      const notes = { right: [[660, 0], [880, 0.09]], wrong: [[220, 0], [160, 0.12]], reward: [[523, 0], [659, 0.1], [784, 0.2], [1047, 0.3]] }[type] || [];
      notes.forEach(([f, t]) => {
        const o = ctx.createOscillator(), g = ctx.createGain();
        o.type = type === 'wrong' ? 'square' : 'sine'; o.frequency.value = f;
        g.gain.setValueAtTime(0.0001, ctx.currentTime + t);
        g.gain.exponentialRampToValueAtTime(type === 'wrong' ? 0.05 : 0.12, ctx.currentTime + t + 0.02);
        g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + t + 0.18);
        o.connect(g).connect(ctx.destination); o.start(ctx.currentTime + t); o.stop(ctx.currentTime + t + 0.2);
      });
    } catch (e) { /* trình duyệt chặn âm thanh */ }
  }

  return { XP, LEVELS, LINES, pick, congrats, learnedCount, treeSVG, renderTree, addXP, onStage, onQuiz, after, stars, starsMax, milestones, levelOf, renderStarsCard, renderCloset, refreshHeader, closePopup, confetti, sound, teaser };
})();
