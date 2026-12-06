/* app.js – điều khiển giao diện */
const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

const TOPIC_EMOJI = ['📘', '📗', '📙', '📕', '📓', '📔'];
const EMOJI_RULES = [[/baseline|giao tiếp/i, '💬'], [/\btop\b/i, '⭐'], [/pccc|cháy|fire/i, '🔥'], [/hóa chất|hoá chất|môi trường|ehs/i, '🧪'],
  [/thiết kế|design/i, '✏️'], [/thi công|tiến độ|construction/i, '🏗️'], [/utility|mep|nước/i, '🚰'], [/phòng sạch|hvac|cleanroom/i, '🌬️'],
  [/pháp lý|giấy phép|permit/i, '📜'], [/điện|electrical/i, '⚡'], [/mua sắm|hợp đồng|procurement|capex/i, '🤝'], [/travel|du lịch/i, '✈️'], [/work|office/i, '💼']];
const emojiFor = (name, i) => (EMOJI_RULES.find(([re]) => re.test(name)) || [0, TOPIC_EMOJI[i % TOPIC_EMOJI.length]])[1];
const MASCOT_LINES = [
  'Chào anh! Hôm nay học vài từ cho não tập gym nhé 💪',
  'Ếch này nhảy giỏi, anh thì nhớ từ giỏi 🐸✨',
  'Một ngày một ít, cuối năm thành "dictionary" sống 📖',
  'Đừng để từ vựng "ghost" anh như crush cũ nha 👻',
  'Bấm vào em hoài vậy, đi học đi chứ 😆',
  'Mỗi từ mới là một level up! ⬆️'
];

let currentTopicId = null;
let editingWordId = null;

// ---------- Điều hướng ----------
function go(name) {
  document.querySelectorAll('.screen').forEach(s => s.classList.toggle('on', s.id === 'screen-' + name));
  if (name === 'home') renderHome();
  if (name === 'add') renderAdd();
  if (name === 'topic') renderTopic();
  if (name === 'lesson') renderLesson();
  if (name === 'map') Progress.renderMap();
  if (name === 'stats') Progress.renderStats();
  if (name === 'exam') TopicExam.render();
  if (name === 'closet' && typeof Rewards !== 'undefined') { Rewards.renderTree('#cl-tree'); Rewards.renderCloset(); }
  if (name === 'topic' || name === 'home') { /* refresh */ }
  window.scrollTo(0, 0);
}
document.addEventListener('click', e => {
  const t = e.target.closest('[data-go]');
  if (t) go(t.dataset.go);
});

function toast(msg) {
  const el = $('#toast');
  el.textContent = msg; el.classList.remove('hidden');
  clearTimeout(toast._t); toast._t = setTimeout(() => el.classList.add('hidden'), 2500);
}

// ---------- Trang chủ ----------
function renderHome() {
  const st = Store.stats();
  $('#streak').textContent = Progress.currentStreak();
  $('#xp').textContent = st.xp.toLocaleString('vi-VN');
  if (typeof Rewards !== 'undefined') { Rewards.refreshHeader(); Rewards.renderTree('#home-tree'); }
  const topics = Store.topics();
  const total = Store.allWords().length;
  $('#total-words').textContent = total ? `${total} từ` : '';
  const c = Study.counts();
  const lessonsToday = Object.values(Store.lessonData()).flatMap(o => Object.values(o)).filter(p => p.doneAt && SRS.dayKey(p.doneAt) === SRS.dayKey()).length;
  $('#td-due').textContent = c.due;
  $('#td-lessons').textContent = lessonsToday;
  $('#td-min').textContent = Math.round(c.due * 0.4) + "'";
  $('#today-stats').classList.toggle('hidden', !total);
  const rev = $('#btn-study');
  rev.disabled = !c.due;
  rev.textContent = c.due ? `🔁 Ôn tập hôm nay (${c.due} từ)` : '✅ Không có từ cần ôn hôm nay';
  rev.classList.toggle('hidden', !total);
  const cont = continueTarget();
  const cb = $('#btn-continue');
  cb.classList.toggle('hidden', !cont);
  if (cont) cb.textContent = `▶️ Học tiếp: ${Store.getTopic(cont.topicId).name.replace(/\s*★+$/, '')} · Bài ${cont.idx + 1}`;
  $('#today-summary').textContent = !total ? 'Chưa có từ nào. Nạp Excel để bắt đầu nhé!' : (cont ? '' : 'Đã học xong tất cả các bài 🎉 Nạp thêm từ để học tiếp nhé!');
  $('#mascot-text').textContent = total ? MASCOT_LINES[Math.floor(Math.random() * MASCOT_LINES.length)]
                                        : 'Chào anh! Cho em ăn file Excel đi, em đói từ vựng quá 🐸🍽️';

  $('#btn-builtin-home').classList.toggle('hidden', !!topics.length);
  const list = $('#topic-list');
  if (!topics.length) { list.innerHTML = '<div class="empty">Chưa có chủ đề nào</div>'; return; }
  list.innerHTML = topics.map((t, i) => {
    const words = Store.wordsOf(t.id);
    const nL = Lessons.count(t.id), dL = Lessons.doneCount(t.id);
    const learned = dL, pct = nL ? Math.round(dL / nL * 100) : 0;
    return `<div class="topic" data-topic="${t.id}">
      <span class="emoji">${emojiFor(t.name, i)}</span>
      <div class="t-body">
        <div class="t-row"><span class="name">${esc(t.name)}</span><span class="count">${learned}/${nL} bài</span></div>
        <div class="bar"><i style="width:${pct}%"></i></div>
      </div>
      <span class="chev">›</span></div>`;
  }).join('');
}
$('#topic-list').addEventListener('click', e => {
  const t = e.target.closest('[data-topic]');
  if (t) { currentTopicId = t.dataset.topic; go('topic'); }
});
$('.face').addEventListener('click', () => {
  $('#mascot-text').textContent = MASCOT_LINES[Math.floor(Math.random() * MASCOT_LINES.length)];
});

// ---------- Thêm từ ----------
function topicOptions(selectedId, withNew) {
  const opts = Store.topics().map(t => `<option value="${t.id}" ${t.id === selectedId ? 'selected' : ''}>${esc(t.name)}</option>`);
  if (withNew) opts.push(`<option value="__new">＋ Chủ đề mới...</option>`);
  return opts.join('');
}
function renderAdd() {
  const sel = $('#add-topic');
  sel.innerHTML = topicOptions(currentTopicId, true);
  if (!Store.topics().length) sel.value = '__new';
  $('#add-new-topic').classList.toggle('hidden', sel.value !== '__new');
}
$('#add-topic').addEventListener('change', e => {
  $('#add-new-topic').classList.toggle('hidden', e.target.value !== '__new');
  if (e.target.value === '__new') $('#add-new-topic').focus();
});
$('#add-form').addEventListener('submit', e => {
  e.preventDefault();
  let topicId = $('#add-topic').value;
  if (topicId === '__new') {
    const name = $('#add-new-topic').value.trim();
    if (!name) { toast('Anh nhập tên chủ đề mới nhé'); $('#add-new-topic').focus(); return; }
    topicId = Store.ensureTopic(name).id;
    Store.save();
  }
  const r = Store.upsertWord(topicId, { word: $('#add-word').value, meaning: $('#add-meaning').value, note: $('#add-note').value });
  const w = $('#add-word').value.trim();
  if (r === 'added') { const nw = Store.allWords().find(x => x.topicId === topicId && x.word.toLowerCase() === w.toLowerCase()); if (nw) Enrich.ensure(nw).catch(() => {}); }
  toast(r === 'added' ? `Đã thêm "${w}" 🎉` : r === 'updated' ? `Đã cập nhật "${w}"` : `"${w}" đã có trong chủ đề rồi`);
  currentTopicId = topicId;
  ['#add-word', '#add-meaning', '#add-note', '#add-new-topic'].forEach(s => $(s).value = '');
  renderAdd();
  $('#add-word').focus();
});

// Kéo thả / chọn file
const drop = $('#drop');
['dragenter', 'dragover'].forEach(ev => drop.addEventListener(ev, e => { e.preventDefault(); drop.classList.add('over'); }));
['dragleave', 'drop'].forEach(ev => drop.addEventListener(ev, e => { e.preventDefault(); drop.classList.remove('over'); }));
drop.addEventListener('drop', e => handleFiles(e.dataTransfer.files));
$('#file-input').addEventListener('change', e => { handleFiles(e.target.files); e.target.value = ''; });

async function handleFiles(fileList) {
  const files = [...fileList];
  if (!files.length) return;
  const box = $('#import-result');
  box.innerHTML = '<div class="result">⏳ Đang đọc file...</div>';
  const rep = await Importer.importFiles(files);
  let html = '';
  for (const f of rep.files) {
    const lines = f.topics.map(t => `• <b>${esc(t.name)}</b>: thêm ${t.added}, cập nhật ${t.updated}, trùng ${t.skipped}`).join('<br>');
    html += `<div class="result">📄 <b>${esc(f.name)}</b><br>${lines || 'Không thấy sheet nào có dữ liệu'}</div>`;
  }
  for (const err of rep.errors) html += `<div class="result err">⚠️ ${esc(err)}</div>`;
  box.innerHTML = html;
  const added = rep.files.flatMap(f => f.topics).reduce((s, t) => s + t.added, 0);
  if (added) {
    toast(`Nạp xong ${added} từ mới 🐸🎉 Ếch đang tra từ điển ở chế độ nền...`);
    Enrich.runQueue(Store.allWords());
  }
  renderAdd();
}

// Bộ từ chuẩn đi kèm trang web (data/TuVung_UP.xlsx). Nạp lại nhiều lần chỉ thêm từ mới, không mất tiến độ.
async function loadBuiltin() {
  go('add');
  const box = $('#import-result');
  box.innerHTML = '<div class="result">⏳ Đang tải bộ từ chuẩn...</div>';
  try {
    const res = await fetch('data/TuVung_UP.xlsx', { cache: 'no-cache' });
    if (!res.ok) throw new Error('HTTP ' + res.status);
    const blob = await res.blob();
    await handleFiles([new File([blob], 'TuVung_UP.xlsx')]);
  } catch (e) {
    box.innerHTML = '<div class="result err">⚠️ Không tải được bộ từ chuẩn. Nút này chỉ chạy khi mở app qua link web; khi mở file trên máy, anh chọn file Excel ở ô phía trên nhé.</div>';
  }
}
$('#btn-builtin').addEventListener('click', loadBuiltin);
$('#btn-builtin-home').addEventListener('click', loadBuiltin);

// ---------- Chi tiết chủ đề ----------
function renderTopic() {
  const t = Store.getTopic(currentTopicId);
  if (!t) return go('home');
  $('#topic-title').textContent = t.name;
  $('#topic-menu').classList.add('hidden');
  const n = Lessons.count(t.id), d = Lessons.doneCount(t.id);
  $('#topic-sub').textContent = `${Store.wordsOf(t.id).length} từ · ${n} bài · đã xong ${d} bài`;
  renderLessonList();
  renderWordList();
}
function renderWordList() {
  const q = $('#word-search').value.trim().toLowerCase();
  const words = Store.wordsOf(currentTopicId)
    .filter(w => !q || w.word.toLowerCase().includes(q) || (w.meaning || '').toLowerCase().includes(q))
    .sort((a, b) => a.word.localeCompare(b.word));
  $('#word-list').innerHTML = words.length
    ? words.map(w => `<div class="word-item" data-word="${w.id}">
        <div><div class="w">${esc(w.word)}${w.info && w.info.phonetic ? `<span class="ipa">${esc(w.info.phonetic)}</span>` : ''}</div>
        <div class="m">${esc(w.meaning || '(chưa có nghĩa)')}${w.note ? ' · 📝 ' + esc(w.note) : ''}</div></div>
        <button class="say" data-say="${w.id}" title="Nghe">🔊</button></div>`).join('')
    : '<div class="empty">Không có từ nào</div>';
}
$('#word-search').addEventListener('input', renderWordList);
$('#btn-topic-menu').addEventListener('click', () => $('#topic-menu').classList.toggle('hidden'));
$('#btn-rename-topic').addEventListener('click', () => {
  const t = Store.getTopic(currentTopicId);
  const name = prompt('Tên mới cho chủ đề:', t.name);
  if (!name || !name.trim()) return;
  if (!Store.renameTopic(t.id, name)) return toast('Tên này trùng với chủ đề khác');
  renderTopic(); toast('Đã đổi tên');
});
$('#btn-delete-topic').addEventListener('click', () => {
  const t = Store.getTopic(currentTopicId);
  const n = Store.wordsOf(t.id).length;
  if (!confirm(`Xoá chủ đề "${t.name}" và ${n} từ trong đó? Không hoàn tác được.`)) return;
  Store.deleteTopic(t.id); currentTopicId = null; toast('Đã xoá chủ đề'); go('home');
});

// ---------- Sửa từ ----------
$('#word-list').addEventListener('click', e => {
  const say = e.target.closest('[data-say]');
  if (say) { const w = Store.getWord(say.dataset.say); Enrich.speak(w.word, { audioUrl: w.info && w.info.audio }); return; }
  const it = e.target.closest('[data-word]');
  if (it) openDetail(it.dataset.word);
});
function openEdit(id) {
  const w = Store.getWord(id);
  editingWordId = w.id;
  $('#edit-word').value = w.word;
  $('#edit-meaning').value = w.meaning || '';
  $('#edit-note').value = w.note || '';
  $('#edit-topic').innerHTML = topicOptions(w.topicId, false);
  $('#edit-modal').classList.remove('hidden');
}
const closeEdit = () => { $('#edit-modal').classList.add('hidden'); editingWordId = null; };
$('#edit-cancel').addEventListener('click', closeEdit);
$('#edit-modal').addEventListener('click', e => { if (e.target.id === 'edit-modal') closeEdit(); });
$('#edit-save').addEventListener('click', () => {
  const word = $('#edit-word').value.trim();
  if (!word) return toast('Từ không được để trống');
  const ok = Store.updateWord(editingWordId, {
    word, meaning: $('#edit-meaning').value.trim(), note: $('#edit-note').value.trim(), topicId: $('#edit-topic').value
  });
  if (!ok) return toast('Từ này đã có trong chủ đề đó');
  closeEdit(); renderWordList(); toast('Đã lưu ✅');
});
$('#edit-delete').addEventListener('click', () => {
  const w = Store.getWord(editingWordId);
  if (!confirm(`Xoá từ "${w.word}"?`)) return;
  Store.deleteWord(w.id); closeEdit(); renderWordList(); toast('Đã xoá');
});


// ---------- Chi tiết từ (bước 3) ----------
let detailId = null;
function highlight(text, word) {
  const t = esc(text);
  const stem = word.toLowerCase().replace(/(e|y|s|ed|ing)$/, '');
  if (stem.length < 3) return t;
  return t.replace(new RegExp('\\b(' + stem.replace(/[^a-z]/g, '') + '\\w*)', 'gi'), '<b>$1</b>');
}
function chips(arr) { return arr.map(x => `<span class="chip" data-speak="${esc(x.replace(/ \((n|v|adj|adv)\)$/, ''))}">${esc(x)}</span>`).join(''); }
function renderDetailBody(w) {
  const i = w.info;
  $('#d-ipa').textContent = i && i.phonetic ? i.phonetic : '';
  const body = $('#d-body');
  if (!i) { body.innerHTML = '<div class="loading"><span class="spin">🐸</span><br>Ếch đang đi tra từ điển...</div>'; return; }
  if (i.error && !i.meanings.length && !i.collocations.length) {
    body.innerHTML = `<div class="loading">😿 Không lấy được dữ liệu (${esc(i.error)}).<br>Kiểm tra internet rồi bấm "Lấy lại" nhé.</div>`; return;
  }
  let h = '';
  if (i.notFound && !i.collocations.length && !i.synonyms.length && !i.examples.length) h += '<div class="loading">🤷 Từ điển không có từ này. Có thể là cụm từ hoặc viết sai chính tả?</div>';
  if (i.examples.length) h += `<div class="d-sec"><h4>📝 Ví dụ</h4>${i.examples.map(x => `<div class="d-ex" data-speak="${esc(x)}">${highlight(x, w.word)}</div>`).join('')}</div>`;
  if (i.collocations.length) h += `<div class="d-sec"><h4>🔗 Cụm hay đi kèm</h4>${chips(i.collocations)}</div>`;
  if (i.family.length) h += `<div class="d-sec"><h4>👪 Họ từ</h4>${chips(i.family)}</div>`;
  if (i.synonyms.length) h += `<div class="d-sec"><h4>🟰 Đồng nghĩa</h4>${chips(i.synonyms)}</div>`;
  if (i.antonyms.length) h += `<div class="d-sec"><h4>↔️ Trái nghĩa</h4>${chips(i.antonyms)}</div>`;
  if (i.meanings.length) h += `<div class="d-sec"><h4>📖 Định nghĩa (tiếng Anh)</h4>${i.meanings.map(m =>
      `<span class="d-pos">${esc(m.pos)}</span>${m.defs.map(d => `<div class="d-def">• ${esc(d.d)}</div>`).join('')}`).join('')}</div>`;
  body.innerHTML = h || '<div class="loading">Không có thêm thông tin.</div>';
}
async function openDetail(id, force = false) {
  const w = Store.getWord(id); if (!w) return;
  detailId = id;
  $('#d-word').textContent = w.word;
  const m = $('#d-meaning');
  m.textContent = w.meaning || 'Chưa có nghĩa tiếng Việt. Anh bổ sung trong file Excel hoặc bấm Sửa.';
  m.classList.toggle('missing', !w.meaning);
  $('#detail-modal').classList.remove('hidden');
  if (force) w.info = null;
  renderDetailBody(w);
  if (!w.info || w.info.error || force) {
    try { await Enrich.ensure(w, true); } catch (e) { Store.updateWord(id, { info: { error: e.message, meanings: [], collocations: [], synonyms: [], antonyms: [], examples: [], family: [] } }); }
    if (detailId === id) renderDetailBody(Store.getWord(id));
    renderWordList();
  }
}
const closeDetail = () => { $('#detail-modal').classList.add('hidden'); detailId = null; };
$('#d-close').addEventListener('click', closeDetail);
$('#detail-modal').addEventListener('click', e => {
  if (e.target.id === 'detail-modal') return closeDetail();
  const sp = e.target.closest('[data-speak]');
  if (sp) Enrich.speak(sp.dataset.speak);
});
$('#d-speak').addEventListener('click', () => { const w = Store.getWord(detailId); Enrich.speak(w.word, { audioUrl: w.info && w.info.audio }); });
$('#d-slow').addEventListener('click', () => { const w = Store.getWord(detailId); Enrich.speak(w.word, { slow: true }); });
$('#d-refresh').addEventListener('click', () => openDetail(detailId, true));
$('#d-edit').addEventListener('click', () => { const id = detailId; closeDetail(); openEdit(id); });

// Lấy dữ liệu cho cả chủ đề
async function enrichWords(words) {
  const box = $('#enrich-progress');
  const todo = words.filter(w => !w.info || w.info.error).length;
  if (!todo) { toast('Tất cả các từ đã có dữ liệu rồi ✅'); return; }
  if (Enrich.isRunning()) { toast('Ếch đang tra từ điển ở chế độ nền, đợi chút nhé 🐸'); return; }
  box.classList.remove('hidden');
  $('#btn-enrich-topic').disabled = true;
  await Enrich.runQueue(words, (d, n, w) => {
    $('#enrich-bar').style.width = Math.round(d / n * 100) + '%';
    $('#enrich-text').textContent = `${d}/${n} · ${w.word}`;
    if (document.getElementById('screen-topic').classList.contains('on')) renderWordList();
  });
  $('#btn-enrich-topic').disabled = false;
  box.classList.add('hidden');
  toast('Ếch đã tra xong từ điển 🐸📚');
}
$('#btn-enrich-topic').addEventListener('click', () => enrichWords(Store.wordsOf(currentTopicId)));


// ---------- Học (bước 4) ----------
$('#btn-study').addEventListener('click', () => Study.start(null));
$('#st-quit').addEventListener('click', () => Study.quit());
$('#fc-flip').addEventListener('click', () => Study.flip());
$('#flashcard').addEventListener('click', e => {
  const sp = e.target.closest('[data-speak]');
  if (sp) return Enrich.speak(sp.dataset.speak);
  if (!e.target.closest('button')) Study.flip();
});
$('#fc-grades').addEventListener('click', e => { const b = e.target.closest('[data-grade]'); if (b) Study.grade(+b.dataset.grade); });
$('#fc-speak').addEventListener('click', () => { const w = Store.getWord(Study.current()); Enrich.speak(w.word, { audioUrl: w.info && w.info.audio }); });
$('#fc-slow').addEventListener('click', () => { const w = Store.getWord(Study.current()); Enrich.speak(w.word, { slow: true }); });
$('#sum-hard').addEventListener('click', e => { const sp = e.target.closest('[data-speak]'); if (sp) Enrich.speak(sp.dataset.speak); });

// ---------- Cài đặt ----------
$('#btn-settings').addEventListener('click', () => {
  const st = Store.settings();
  $('#set-autoplay').checked = st.autoPlay;
  $('#set-sounds').checked = st.sounds !== false;
  $('#set-goal').value = st.dailyGoal || 1;
  $('#settings-modal').classList.remove('hidden'); Sync.renderInfo(); Cloud.render();
});
$('#set-autoplay').addEventListener('change', e => Store.setSetting('autoPlay', e.target.checked));
$('#set-sounds').addEventListener('change', e => Store.setSetting('sounds', e.target.checked));
$('#set-goal').addEventListener('change', e => Store.setSetting('dailyGoal', +e.target.value));
$('#sync-export').addEventListener('click', () => Sync.exportFile());
$('#cloud-pill').addEventListener('click', () => Cloud.openLogin());
$('#cloud-login').addEventListener('click', () => Cloud.login($('#cloud-name').value));
$('#cloud-name').addEventListener('keydown', e => { if (e.key === 'Enter') Cloud.login($('#cloud-name').value); });
$('#cloud-sync-now').addEventListener('click', () => Cloud.sync(true));
$('#cloud-logout').addEventListener('click', () => Cloud.logout());
$('#sync-copy').addEventListener('click', () => Sync.copyCode());
$('#sync-file').addEventListener('change', async e => { await Sync.importFile(e.target.files[0]); e.target.value = ''; });
$('#sync-paste-open').addEventListener('click', () => { $('#sync-paste-box').classList.toggle('hidden'); $('#sync-paste').focus(); });
$('#sync-paste-go').addEventListener('click', () => Sync.importText($('#sync-paste').value));
$('#set-close').addEventListener('click', () => { $('#settings-modal').classList.add('hidden'); renderHome(); });
$('#settings-modal').addEventListener('click', e => { if (e.target.id === 'settings-modal') { $('#settings-modal').classList.add('hidden'); renderHome(); } });


// ---------- Bài học (bước 5) ----------
let currentLessonIdx = 0;
function continueTarget() {
  const topics = Store.topics();
  const last = Store.getLast();
  const order = last ? [Store.getTopic(last), ...topics.filter(t => t.id !== last)] : topics;
  for (const t of order) { if (!t) continue; const i = Lessons.nextIdx(t.id); if (i >= 0) return { topicId: t.id, idx: i }; }
  return null;
}
$('#btn-continue').addEventListener('click', () => { const c = continueTarget(); if (c) openLesson(c.topicId, c.idx); });
function stageIcons(topicId, idx) {
  const p = Lessons.prog(topicId, idx);
  return Lessons.STAGES.map((st, i) => i < p.stage ? st.icon : '⚪').join('');
}
function renderLessonList() {
  const t = Store.getTopic(currentTopicId), chunks = Lessons.chunks(t.id);
  $('#lesson-list').innerHTML = chunks.map((ids, i) => {
    const done = Lessons.isDone(t.id, i), open = Lessons.isUnlocked(t.id, i);
    const cls = done ? 'done' : open ? 'current' : 'locked';
    const preview = ids.map(id => Store.getWord(id)).filter(Boolean).map(w => w.word.replace(/\s*\(.*\)$/, '')).join(', ');
    return `<div class="lesson ${cls}" data-lesson="${i}">
      <div class="num">${done ? '✓' : open ? i + 1 : '🔒'}</div>
      <div class="l-body"><div class="l-title">Bài ${i + 1}</div><div class="l-words">${esc(preview)}</div></div>
      <div class="l-stage">${stageIcons(t.id, i)}</div></div>`;
  }).join('') + (typeof TopicExam !== 'undefined' ? TopicExam.listCard(t.id) : '') || '<div class="empty">Chủ đề chưa có từ</div>';
}
$('#lesson-list').addEventListener('click', e => {
  const ex = e.target.closest('[data-exam]'); if (ex) return TopicExam.open(ex.dataset.exam);
  const el = e.target.closest('[data-lesson]'); if (!el) return;
  const i = +el.dataset.lesson;
  if (!Lessons.isUnlocked(currentTopicId, i)) return toast('🔒 Học xong bài trước mới mở bài này nha');
  openLesson(currentTopicId, i);
});
$('#btn-toggle-words').addEventListener('click', () => {
  const sec = $('#word-section'); sec.classList.toggle('hidden');
  $('#btn-toggle-words').textContent = sec.classList.contains('hidden') ? '📋 Xem danh sách từ' : '📋 Ẩn danh sách từ';
});
function openLesson(topicId, idx) { currentTopicId = topicId; currentLessonIdx = idx; Store.setLast(topicId); go('lesson'); }
function wordChips(ids) {
  return ids.map(id => Store.getWord(id)).filter(Boolean)
    .map(w => `<span class="chip" data-detail="${w.id}" title="${esc(w.meaning)}">${esc(w.word)}</span>`).join('');
}
function renderLesson() {
  const t = Store.getTopic(currentTopicId), i = currentLessonIdx;
  if (!t) return go('home');
  const { newIds, reviewIds } = Lessons.words(t.id, i);
  const p = Lessons.prog(t.id, i);
  $('#ls-title').textContent = `Bài ${i + 1}/${Lessons.count(t.id)}`;
  $('#ls-topic').textContent = t.name;
  $('#ls-stages').innerHTML = Lessons.STAGES.map((st, k) => {
    const cls = k < p.stage ? 'done' : k === p.stage ? 'current' : 'locked';
    const best = p.best[st.key] != null ? ` · ${p.best[st.key]}%` : '';
    const state = k < p.stage ? '✅ Đã qua' + best : k === p.stage ? '▶️ Đang ở đây' : '🔒';
    return `<div class="stage ${cls}"><span class="s-icon">${st.icon}</span><span class="s-name">${st.name}</span><span class="s-state">${state}</span></div>`;
  }).join('');
  const startBtn = $('#ls-start');
  if (p.stage >= Lessons.STAGES.length) {
    startBtn.textContent = '🔁 Học lại flashcard bài này';
    const nxt = i + 1 < Lessons.count(t.id);
    startBtn.onclick = () => Study.startLesson(t.id, i);
    $('#ls-topic').textContent = `${t.name} · 🎉 Đã hoàn thành` + (nxt ? '' : ' · Hết bài của chủ đề này');
  } else if (p.stage === 0) {
    startBtn.textContent = '📇 Bắt đầu Flashcard';
    startBtn.onclick = () => Study.startLesson(t.id, i);
  } else {
    const st = Lessons.STAGES[p.stage];
    startBtn.textContent = `${st.icon} Bắt đầu ${st.name}`;
    startBtn.onclick = () => Quiz.start(t.id, i, st.key);
  }
  const L = p.stage >= 1 && p.stage <= 3 ? Quiz.LEVELS[Lessons.STAGES[p.stage].key] : null;
  $('#ls-rule').textContent = L ? `16 câu · ${L.time}s mỗi câu · ` + (L.stopOnWrong ? 'không gợi ý, sai 1 câu là làm lại' : `sai tối đa ${Math.floor(16 * L.maxWrongPct)} câu`) : (p.stage === 0 ? 'Lật thẻ cả 13 từ, từ nào quên sẽ quay lại cho đến khi nhớ.' : '');
  $('#ls-new').innerHTML = wordChips(newIds);
  $('#ls-rev').innerHTML = reviewIds.length ? wordChips(reviewIds) : '<span class="muted">Chưa có từ ôn (bài đầu tiên)</span>';
  $('#ls-new-count').textContent = `(${newIds.length})`;
  $('#ls-rev-count').textContent = `(${reviewIds.length})`;
}
$('#ls-back').addEventListener('click', () => go('topic'));
$('#ex-back').addEventListener('click', () => { currentTopicId = TopicExam.current(); go('topic'); });
$('#screen-lesson').addEventListener('click', e => { const c = e.target.closest('[data-detail]'); if (c) openDetail(c.dataset.detail); });


// ---------- Kiểm tra (bước 6) ----------
$('#qz-quit').addEventListener('click', () => Quiz.quit());
$('#qz-options').addEventListener('click', e => { const b = e.target.closest('[data-opt]'); if (b && !b.disabled) Quiz.answer(b.dataset.opt); });
$('#qz-typing').addEventListener('submit', e => { e.preventDefault(); Quiz.answer($('#qz-input').value); });
$('#qz-play').addEventListener('click', () => Quiz.replay(false));
$('#qz-slow').addEventListener('click', () => Quiz.replay(true));
$('#qz-hint').addEventListener('click', () => Quiz.hint());
$('#qr-back').addEventListener('click', () => { const q = Quiz._state(); if (q && q.exam) TopicExam.open(q.topicId); else go('lesson'); });


// ---------- Lộ trình & tiến độ (bước 7a) ----------
$('#map-body').addEventListener('click', e => {
  const n = e.target.closest('[data-map-lesson]');
  if (n) { const [tid, i] = n.dataset.mapLesson.split('|'); if (!Lessons.isUnlocked(tid, +i)) return toast('🔒 Học xong bài trước mới mở bài này nha'); return openLesson(tid, +i); }
  const ex = e.target.closest('[data-map-exam]');
  if (ex && typeof TopicExam !== 'undefined') return TopicExam.open(ex.dataset.mapExam);
  const s = e.target.closest('[data-map-topic]');
  if (s) Progress.toggleTopic(s.dataset.mapTopic);
});
$('#pg-grid').addEventListener('click', e => { const r = e.target.closest('[data-grid-topic]'); if (r) { currentTopicId = r.dataset.gridTopic; go('topic'); } });
$('#screen-stats').addEventListener('click', e => { const c = e.target.closest('[data-detail]'); if (c) openDetail(c.dataset.detail); });

// ---------- Khởi động ----------
go('home');
Cloud.init();
