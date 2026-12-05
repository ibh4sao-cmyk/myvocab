/* sync.js – Đồng bộ thủ công giữa các máy: Xuất (file / mã) → Nhập ở máy kia, GỘP thông minh chứ không ghi đè.
   Ghép theo tên chủ đề + chữ của từ (id mỗi máy khác nhau). Từ: lấy lần ôn mới nhất. Bài/thi: lấy chặng xa nhất.
   XP, sao, quà, huy hiệu: lấy lớn nhất / hợp lại, không bao giờ mất. */
const Sync = (() => {
  const norm = s => String(s || '').trim().toLowerCase();

  function snapshot() {
    const db = Store._raw();
    const copy = JSON.parse(JSON.stringify(db));
    copy.words.forEach(w => { delete w.info; });      // phiên âm/ví dụ tự tải lại, bỏ cho nhẹ
    return { app: 'myvocab', v: 1, exportedAt: Date.now(), device: deviceName(), db: copy };
  }
  function deviceName() { return /Android|iPhone|iPad|Mobile/i.test(navigator.userAgent) ? 'điện thoại' : 'máy tính'; }

  // ---- Mã hoá ngắn gọn (gzip + base64) ----
  const b64 = bytes => { let s = ''; for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000)); return btoa(s); };
  const unb64 = str => Uint8Array.from(atob(str), c => c.charCodeAt(0));
  async function encode(obj) {
    const json = JSON.stringify(obj);
    if (typeof CompressionStream === 'undefined') return 'MV0:' + b64(new TextEncoder().encode(json));
    const buf = await new Response(new Blob([json]).stream().pipeThrough(new CompressionStream('gzip'))).arrayBuffer();
    return 'MV1:' + b64(new Uint8Array(buf));
  }
  async function decode(text) {
    text = String(text || '').trim();
    if (text.startsWith('{')) return JSON.parse(text);
    const m = text.replace(/\s+/g, '').match(/^MV([01]):(.+)$/);
    if (!m) throw new Error('Mã không hợp lệ');
    const bytes = unb64(m[2]);
    if (m[1] === '0') return JSON.parse(new TextDecoder().decode(bytes));
    const out = await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))).text();
    return JSON.parse(out);
  }

  // ---- Xuất ----
  const fname = () => { const d = new Date(); const p = n => String(n).padStart(2, '0'); return `MyVocab_tiendo_${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}_${p(d.getHours())}${p(d.getMinutes())}.json`; };
  async function exportFile() {
    const blob = new Blob([JSON.stringify(snapshot())], { type: 'application/json' });
    const file = new File([blob], fname(), { type: 'application/json' });
    if (navigator.canShare && navigator.canShare({ files: [file] }) && /Android|iPhone|iPad|Mobile/i.test(navigator.userAgent)) {
      try { await navigator.share({ files: [file], title: 'Tiến độ MyVocab' }); markExported(); return; } catch (e) { if (e.name === 'AbortError') return; }
    }
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = file.name;
    document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
    markExported(); toast('📤 Đã lưu file tiến độ. Gửi file này sang máy kia rồi bấm "Nhập file" nhé!');
  }
  async function copyCode() {
    const code = await encode(snapshot());
    try { await navigator.clipboard.writeText(code); toast(`📋 Đã sao chép mã (${Math.round(code.length / 1024)} KB). Dán vào Zalo/Ghi chú rồi mở ở máy kia nhé!`); }
    catch (e) { const ta = $('#sync-code'); ta.value = code; ta.classList.remove('hidden'); ta.select(); toast('Trình duyệt không cho tự sao chép, anh bấm giữ ô mã để copy nhé'); }
    markExported();
  }
  function markExported() { const st = Store.stats(); st.lastExport = Date.now(); Store.save(); renderInfo(); }

  // ---- Nhập & gộp ----
  async function importText(text) {
    let data;
    try { data = await decode(text); } catch (e) { return toast('⚠️ Mã hoặc file không đúng định dạng MyVocab'); }
    if (!data || data.app !== 'myvocab' || !data.db) return toast('⚠️ Đây không phải dữ liệu MyVocab');
    const r = merge(data.db);
    const st = Store.stats(); st.lastImport = Date.now(); st.lastImportFrom = data.device || ''; Store.save();
    toast(`🔄 Gộp xong: +${r.newWords} từ mới, ${r.newerSrs} từ cập nhật tiến độ, ${r.lessons} bài/thi tiến lên`);
    $('#sync-paste-box').classList.add('hidden'); $('#sync-paste').value = '';
    renderInfo();
    if (typeof Enrich !== 'undefined') Enrich.runQueue(Store.allWords());
    if (typeof Rewards !== 'undefined') Rewards.refreshHeader();
    return r;
  }
  async function importFile(file) { if (file) return importText(await file.text()); }

  function merge(R) {
    const L = Store._raw();
    const res = { newWords: 0, newerSrs: 0, lessons: 0 };
    // Chủ đề
    const tmap = {};
    (R.topics || []).forEach(rt => {
      let lt = L.topics.find(t => norm(t.name) === norm(rt.name));
      if (!lt) { lt = { ...rt, id: rt.id + 's' }; while (L.topics.some(t => t.id === lt.id)) lt.id += 'x'; L.topics.push(lt); }
      tmap[rt.id] = lt.id;
    });
    // Từ
    const wmap = {}, key = (tid, word) => tid + '|' + norm(word);
    const index = new Map(L.words.map(w => [key(w.topicId, w.word), w]));
    (R.words || []).forEach(rw => {
      const tid = tmap[rw.topicId]; if (!tid) return;
      let lw = index.get(key(tid, rw.word));
      if (!lw) {
        lw = { ...rw, id: rw.id + 's', topicId: tid, info: null };
        while (L.words.some(w => w.id === lw.id)) lw.id += 'x';
        L.words.push(lw); index.set(key(tid, rw.word), lw); res.newWords++;
      } else {
        const rl = rw.srs ? rw.srs.last || 0 : 0, ll = lw.srs ? lw.srs.last || 0 : 0;
        if (rw.srs && rl > ll) { lw.srs = rw.srs; res.newerSrs++; }
        lw.wrong = Math.max(lw.wrong || 0, rw.wrong || 0);
        ['meaning', 'note', 'abbr'].forEach(f => { if (!lw[f] && rw[f]) lw[f] = rw[f]; });
      }
      wmap[rw.id] = lw.id;
    });
    // Bài học & thi cuối
    const mergeProg = (src, dst, isExam) => {
      Object.entries(src || {}).forEach(([rtid, obj]) => {
        const tid = tmap[rtid]; if (!tid) return;
        dst[tid] = dst[tid] || {};
        const apply = (rp, lp) => {
          const out = lp ? { ...lp } : { stage: 0, best: {}, doneAt: 0 };
          if ((rp.stage || 0) > (out.stage || 0)) { out.stage = rp.stage; out.doneAt = rp.doneAt || out.doneAt; res.lessons++; }
          out.best = { ...(out.best || {}) };
          Object.entries(rp.best || {}).forEach(([k, v]) => { out.best[k] = Math.max(out.best[k] || 0, v); });
          if (!isExam && !out.reviewIds && rp.reviewIds) out.reviewIds = rp.reviewIds.map(id => wmap[id]).filter(Boolean);
          return out;
        };
        if (isExam) dst[tid] = apply(obj, dst[tid] && dst[tid].stage != null ? dst[tid] : null);
        else Object.entries(obj).forEach(([idx, rp]) => { dst[tid][idx] = apply(rp, dst[tid][idx]); });
      });
    };
    L.lessons = L.lessons || {}; mergeProg(R.lessons, L.lessons, false);
    L.exams = L.exams || {}; mergeProg(R.exams, L.exams, true);
    // Thống kê, streak
    const ls = L.stats, rs = R.stats || {};
    // XP: mỗi máy giữ phần XP của mình, gộp = cộng các máy (không mất XP của máy nào)
    const lb = ls.xpBy && Object.keys(ls.xpBy).length ? ls.xpBy : (ls.xp ? { [Store.deviceId()]: ls.xp } : {});
    const rb = rs.xpBy && Object.keys(rs.xpBy).length ? rs.xpBy : (rs.xp ? { remote: rs.xp } : {});
    Object.entries(rb).forEach(([k, v]) => { lb[k] = Math.max(lb[k] || 0, v); });
    ls.xpBy = lb; ls.xp = Object.values(lb).reduce((a, b) => a + b, 0);
    ls.bestStreak = Math.max(ls.bestStreak || 0, rs.bestStreak || 0, ls.streak || 0, rs.streak || 0);
    if ((rs.lastStudyDate || '') > (ls.lastStudyDate || '')) { ls.lastStudyDate = rs.lastStudyDate; ls.streak = rs.streak; }
    else if (rs.lastStudyDate && rs.lastStudyDate === ls.lastStudyDate) ls.streak = Math.max(ls.streak || 0, rs.streak || 0);
    if ((rs.freezeUsed || '') > (ls.freezeUsed || '')) ls.freezeUsed = rs.freezeUsed;
    // Theo ngày: lấy lớn nhất từng chỉ số
    L.daily = L.daily || {};
    Object.entries(R.daily || {}).forEach(([k, v]) => { const d = L.daily[k] || (L.daily[k] = {}); Object.entries(v).forEach(([f, n]) => { if (typeof n === 'number') d[f] = Math.max(d[f] || 0, n); }); });
    // Phần thưởng
    const lr = L.rewards || (L.rewards = { items: [], chests: [], badges: [] }), rr = R.rewards || {};
    lr.items = lr.items || []; lr.chests = lr.chests || []; lr.badges = lr.badges || [];
    (rr.items || []).forEach(it => { if (!lr.items.some(x => x.n === it.n)) lr.items.push(it); });
    (rr.chests || []).forEach(c => { if (!lr.chests.some(x => x.at === c.at)) lr.chests.push(c); });
    (rr.badges || []).forEach(b => { if (!lr.badges.includes(b)) lr.badges.push(b); });
    if (!L.lastTopic && R.lastTopic) L.lastTopic = tmap[R.lastTopic] || null;
    Store.save();
    return res;
  }

  // ---- Giao diện ----
  function ago(t) { if (!t) return 'chưa có'; const m = Math.round((Date.now() - t) / 60000); return m < 1 ? 'vừa xong' : m < 60 ? `${m} phút trước` : m < 1440 ? `${Math.round(m / 60)} giờ trước` : `${Math.round(m / 1440)} ngày trước`; }
  function renderInfo() {
    const el = document.getElementById('sync-info'); if (!el) return;
    const st = Store.stats();
    el.textContent = `Máy này (${deviceName()}): xuất lần cuối ${ago(st.lastExport)} · nhập lần cuối ${ago(st.lastImport)}${st.lastImportFrom ? ' từ ' + st.lastImportFrom : ''}`;
  }
  return { exportFile, copyCode, importText, importFile, merge, snapshot, encode, decode, renderInfo };
})();
