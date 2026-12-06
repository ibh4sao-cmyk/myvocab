/* cloud.js – Tự đồng bộ qua Firebase Firestore (REST, không cần thư viện).
   Đăng nhập bằng tên (không mật khẩu). Mỗi lần đồng bộ: tải bản trên mây → gộp vào máy (Sync.merge) → đẩy bản đã gộp lên.
   Tự đồng bộ: sau khi học (chờ 4 giây), khi mở lại app/chuyển tab, và mỗi 2 phút khi đang mở. */
const Cloud = (() => {
  const USER_KEY = 'myvocab.user';
  const cfg = () => window.MYVOCAB_FIREBASE;
  const enabled = () => !!(cfg() && cfg().apiKey && cfg().projectId);
  const user = () => localStorage.getItem(USER_KEY) || '';
  const clean = s => String(s || '').trim().toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/g, 'd').replace(/[^a-z0-9._-]+/g, '-').replace(/^-+|-+$/g, '');
  const url = () => `https://firestore.googleapis.com/v1/projects/${cfg().projectId}/databases/(default)/documents/myvocab/${encodeURIComponent(user())}?key=${cfg().apiKey}`;

  let state = 'off', lastSync = 0, timer = null, busy = false, again = false, applying = false, err = '';

  async function pull() {
    const r = await fetch(url(), { cache: 'no-store' });
    if (r.status === 404) return null;
    if (!r.ok) throw new Error('HTTP ' + r.status);
    const doc = await r.json();
    const code = doc.fields && doc.fields.data && doc.fields.data.stringValue;
    return code ? Sync.decode(code) : null;
  }
  async function push() {
    const code = await Sync.encode(Sync.snapshot());
    const body = { fields: { data: { stringValue: code }, updatedAt: { integerValue: String(Date.now()) }, device: { stringValue: navigator.userAgent.slice(0, 120) } } };
    const r = await fetch(url(), { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
    if (!r.ok) throw new Error('HTTP ' + r.status);
  }
  /** Đồng bộ 2 chiều */
  async function sync(manual = false) {
    if (!enabled() || !user()) return;
    if (busy) { again = true; return; }
    busy = true; setState('busy');
    try {
      const remote = await pull();
      let changed = null;
      if (remote && remote.db) {
        applying = true;
        changed = Sync.merge(remote.db);
        applying = false;
      }
      await push();
      lastSync = Date.now(); err = ''; setState('ok');
      if (changed && (changed.newWords || changed.newerSrs || changed.lessons)) {
        if (typeof go === 'function' && document.getElementById('screen-home').classList.contains('on')) renderHome();
        if (typeof Rewards !== 'undefined') Rewards.refreshHeader();
        if (manual || changed.lessons) toast(`☁️ Đã lấy tiến độ từ máy khác: ${changed.lessons} bài/thi, ${changed.newerSrs} từ cập nhật`);
      } else if (manual) toast('☁️ Đã đồng bộ, mọi máy đều giống nhau rồi!');
    } catch (e) {
      applying = false; err = navigator.onLine ? e.message : 'offline'; setState('err');
      if (manual) toast(navigator.onLine ? '⚠️ Chưa đồng bộ được: ' + e.message : '📴 Đang mất mạng, có mạng lại Ếch tự đồng bộ nhé');
    } finally {
      busy = false;
      if (again) { again = false; schedule(1500); }
    }
  }
  /** Hẹn đồng bộ (gom nhiều lần lưu liên tiếp thành 1 lần, tối thiểu 15 giây/lần khi tự động) */
  let due = 0;
  function schedule(ms = 4000, auto = false) {
    if (!enabled() || !user() || applying) return;
    const at = Math.max(Date.now() + ms, auto ? lastSync + 15000 : 0);
    if (timer && due <= at) return;
    clearTimeout(timer); due = at;
    timer = setTimeout(() => { timer = null; sync(); }, at - Date.now());
  }

  // ---- Trạng thái hiển thị ----
  function ago(t) { const m = Math.round((Date.now() - t) / 60000); return m < 1 ? 'vừa xong' : m < 60 ? `${m} phút trước` : `${Math.round(m / 60)} giờ trước`; }
  function setState(s) { state = s; render(); }
  function render() {
    const pill = document.getElementById('cloud-pill');
    if (pill) {
      pill.classList.toggle('hidden', !enabled());
      pill.className = 'pill cloud ' + (!user() ? 'off' : state) + (enabled() ? '' : ' hidden');
      pill.textContent = !user() ? '☁️ Đăng nhập' : state === 'busy' ? '☁️ ⏳' : state === 'err' ? '☁️ ⚠️' : '☁️ ✓';
      pill.title = !user() ? 'Đăng nhập để tự đồng bộ điện thoại ⇄ máy tính' : `Đã đăng nhập: ${user()}`;
    }
    const box = document.getElementById('cloud-status');
    if (box) box.innerHTML = !enabled() ? 'Chưa cấu hình máy chủ đồng bộ.'
      : !user() ? 'Chưa đăng nhập. Nhập cùng một tên trên điện thoại và máy tính để tự đồng bộ.'
      : `Đang đăng nhập: <b>${esc(user())}</b> · ${state === 'busy' ? 'đang đồng bộ...' : state === 'err' ? (err === 'offline' ? '📴 mất mạng, sẽ tự thử lại' : '⚠️ lỗi: ' + esc(err)) : lastSync ? 'đồng bộ ' + ago(lastSync) : 'chờ đồng bộ'}`;
    const li = document.getElementById('cloud-login-row'), lo = document.getElementById('cloud-user-row');
    if (li) li.classList.toggle('hidden', !!user() || !enabled());
    if (lo) lo.classList.toggle('hidden', !user() || !enabled());
  }

  // ---- Đăng nhập / đăng xuất ----
  async function login(name) {
    const n = clean(name);
    if (n.length < 4 || n.length > 40) return toast('Tên cần 4–40 ký tự (chữ, số, dấu - _ .), ví dụ: linh-ech');
    localStorage.setItem(USER_KEY, n);
    render();
    await sync(true);
  }
  function logout() {
    if (!confirm('Đăng xuất? Tiến độ vẫn giữ trên máy này, chỉ ngừng tự đồng bộ.')) return;
    localStorage.removeItem(USER_KEY); lastSync = 0; setState('off');
  }
  function openLogin() { $('#settings-modal').classList.remove('hidden'); Sync.renderInfo(); render(); setTimeout(() => { const i = document.getElementById('cloud-name'); if (i && !user()) i.focus(); }, 50); }

  function init() {
    render();
    if (!enabled()) return;
    Store.onSave(() => { if (!applying) schedule(4000, true); });
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') schedule(300); });
    window.addEventListener('online', () => schedule(500));
    setInterval(() => { if (document.visibilityState === 'visible') sync(); }, 120000);
    setInterval(render, 30000);
    if (user()) schedule(800);
  }
  return { init, sync, login, logout, openLogin, render, enabled, user, clean, _pull: pull };
})();
