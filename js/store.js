/* store.js – lưu dữ liệu trong localStorage của trình duyệt */
const Store = (() => {
  const KEY = 'myvocab.v1';
  const DEFAULT_SETTINGS = { newPerDay: 15, maxReviews: 150, autoPlay: true, dailyGoal: 1, sounds: true };
  const empty = () => ({ version: 1, topics: [], words: [], stats: { xp: 0, streak: 0, lastStudyDate: null }, settings: { ...DEFAULT_SETTINGS }, daily: {}, lessons: {}, lastTopic: null });
  let db = load();

  function load() {
    try {
      const raw = localStorage.getItem(KEY);
      if (!raw) return empty();
      const d = JSON.parse(raw);
      const db0 = Object.assign(empty(), d);
      db0.settings = Object.assign({ ...DEFAULT_SETTINGS }, d.settings || {});
      return db0;
    } catch (e) { console.error(e); return empty(); }
  }
  const saveHooks = [];
  function save() { localStorage.setItem(KEY, JSON.stringify(db)); saveHooks.forEach(f => { try { f(); } catch (e) { console.error(e); } }); }
  function onSave(f) { saveHooks.push(f); }
  const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
  const norm = s => String(s || '').trim().toLowerCase();

  // ---- Chủ đề ----
  function topics() { return db.topics.slice().sort((a, b) => a.createdAt - b.createdAt); }
  function getTopic(id) { return db.topics.find(t => t.id === id); }
  function findTopicByName(name) { return db.topics.find(t => norm(t.name) === norm(name)); }
  function ensureTopic(name) {
    name = String(name || '').trim() || 'Chưa phân loại';
    let t = findTopicByName(name);
    if (!t) { t = { id: uid(), name, createdAt: Date.now() }; db.topics.push(t); }
    return t;
  }
  function renameTopic(id, name) {
    const t = getTopic(id); if (!t) return false;
    const other = findTopicByName(name);
    if (other && other.id !== id) return false;
    t.name = name.trim(); save(); return true;
  }
  function deleteTopic(id) {
    db.topics = db.topics.filter(t => t.id !== id);
    db.words = db.words.filter(w => w.topicId !== id);
    delete db.lessons[id];
    save();
  }

  // ---- Từ ----
  function wordsOf(topicId) { return db.words.filter(w => w.topicId === topicId); }
  function allWords() { return db.words; }
  function getWord(id) { return db.words.find(w => w.id === id); }
  function findWord(topicId, word) { return db.words.find(w => w.topicId === topicId && norm(w.word) === norm(word)); }

  /** Thêm hoặc cập nhật 1 từ. Trả về 'added' | 'updated' | 'skipped' */
  function upsertWord(topicId, { word, meaning = '', note = '', abbr = '' }, { autosave = true } = {}) {
    word = String(word || '').trim();
    if (!word) return 'skipped';
    meaning = String(meaning || '').trim();
    note = String(note || '').trim();
    abbr = String(abbr || '').trim();
    const ex = findWord(topicId, word);
    let r;
    if (ex) {
      let changed = false;
      if (meaning && ex.meaning !== meaning) { ex.meaning = meaning; changed = true; }
      if (note && ex.note !== note) { ex.note = note; changed = true; }
      if (abbr && ex.abbr !== abbr) { ex.abbr = abbr; changed = true; }
      r = changed ? 'updated' : 'skipped';
    } else {
      db.words.push({
        id: uid(), topicId, word, meaning, note, abbr, createdAt: Date.now(),
        info: null,   // bước 3: phiên âm, ví dụ, cụm từ (app tự lấy)
        srs: null     // bước 4: dữ liệu lặp lại ngắt quãng
      });
      r = 'added';
    }
    if (autosave) save();
    return r;
  }
  function updateWord(id, fields) {
    const w = getWord(id); if (!w) return false;
    if (fields.word !== undefined) {
      const dup = findWord(fields.topicId || w.topicId, fields.word);
      if (dup && dup.id !== id) return false;
    }
    Object.assign(w, fields); save(); return true;
  }
  /** Sai trong bài kiểm tra: tăng số lần sai, kéo ngày ôn về sớm (tối đa 1 ngày) */
  function markWrong(id) {
    const w = getWord(id); if (!w) return;
    w.wrong = (w.wrong || 0) + 1;
    if (w.srs && w.srs.state === 'review') w.srs.due = Math.min(w.srs.due, Date.now() + 24 * 3600 * 1000);
    save();
  }
  function deleteWord(id) { db.words = db.words.filter(w => w.id !== id); save(); }

  function stats() { return db.stats; }
  function settings() { return db.settings; }
  function setSetting(k, v) { db.settings[k] = v; save(); }
  /** Số liệu theo ngày: { new, reviews, correct } */
  function today(key) { return db.daily[key] || (db.daily[key] = { new: 0, reviews: 0, correct: 0 }); }
  function daily() { return db.daily; }
  function lessonData() { return db.lessons || (db.lessons = {}); }
  function rewardData() { return db.rewards || (db.rewards = { items: [], chests: [], badges: [] }); }
  function examData() { return db.exams || (db.exams = {}); }
  /** Mã riêng của máy này (không xuất đi) – để cộng XP của từng máy khi đồng bộ */
  function deviceId() { let d = localStorage.getItem('myvocab.device'); if (!d) { d = 'd' + uid(); localStorage.setItem('myvocab.device', d); } return d; }
  function setLast(topicId) { db.lastTopic = topicId; save(); }
  function getLast() { return db.lastTopic; }

  return { save, topics, getTopic, ensureTopic, renameTopic, deleteTopic, findTopicByName,
           wordsOf, allWords, getWord, upsertWord, updateWord, deleteWord, markWrong, stats, settings, setSetting, today, daily, lessonData, rewardData, examData, _raw: () => db, deviceId, onSave, setLast, getLast };
})();
