/* importer.js – đọc file Excel: mỗi sheet = 1 chủ đề */
const Importer = (() => {
  const strip = s => String(s || '').replace(/\(.*?\)/g, '').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/gi, 'd').trim().toLowerCase();
  const HEADERS = {
    word: ['word', 'words', 'tu', 'tu vung', 'vocabulary', 'vocab', 'english', 'tieng anh'],
    meaning: ['meaning', 'nghia', 'y nghia', 'vietnamese', 'tieng viet', 'definition'],
    note: ['note', 'notes', 'ghi chu', 'chu thich'],
    abbr: ['abbr', 'abbreviation', 'viet tat', 'tu viet tat']
  };

  function detectColumns(headerRow) {
    const cols = { word: -1, meaning: -1, note: -1, abbr: -1 };
    headerRow.forEach((h, i) => {
      const k = strip(h);
      for (const key of Object.keys(HEADERS)) if (cols[key] < 0 && HEADERS[key].includes(k)) cols[key] = i;
    });
    return cols;
  }

  /** Đọc 1 file, trả về [{topic, rows:[{word,meaning,note}], skippedSheet?}] */
  async function readFile(file) {
    if (typeof XLSX === 'undefined') throw new Error('Không tải được thư viện đọc Excel (cần internet).');
    const buf = await file.arrayBuffer();
    const wb = XLSX.read(buf, { type: 'array' });
    const out = [];
    for (const name of wb.SheetNames) {
      if (name.trim().startsWith('_')) continue;
      const rows = XLSX.utils.sheet_to_json(wb.Sheets[name], { header: 1, blankrows: false, defval: '' });
      if (!rows.length) continue;
      let cols = detectColumns(rows[0]);
      let start = 1;
      if (cols.word < 0) {           // không có tiêu đề: cột 1 = từ, cột 2 = nghĩa, cột 3 = ghi chú
        cols = { word: 0, meaning: 1, note: 2, abbr: -1 };
        start = 0;
      }
      const items = [];
      for (let r = start; r < rows.length; r++) {
        const row = rows[r];
        const word = String(row[cols.word] ?? '').trim();
        if (!word) continue;
        items.push({
          word,
          meaning: cols.meaning >= 0 ? String(row[cols.meaning] ?? '').trim() : '',
          note: cols.note >= 0 ? String(row[cols.note] ?? '').trim() : '',
          abbr: cols.abbr >= 0 ? String(row[cols.abbr] ?? '').trim() : ''
        });
      }
      // file CSV chỉ có 1 sheet tên "Sheet1": dùng tên file làm chủ đề
      const topic = (/^sheet\d*$/i.test(name) && wb.SheetNames.length === 1) ? file.name.replace(/\.[^.]+$/, '') : name;
      out.push({ topic: topic.trim(), rows: items });
    }
    return out;
  }

  /** Nạp nhiều file vào Store, trả về báo cáo */
  async function importFiles(files) {
    const report = { files: [], errors: [] };
    for (const f of files) {
      try {
        const sheets = await readFile(f);
        const fr = { name: f.name, topics: [] };
        for (const s of sheets) {
          const t = Store.ensureTopic(s.topic);
          const c = { name: t.name, added: 0, updated: 0, skipped: 0 };
          for (const row of s.rows) c[Store.upsertWord(t.id, row, { autosave: false })]++;
          fr.topics.push(c);
        }
        Store.save();
        report.files.push(fr);
      } catch (e) {
        console.error(e);
        report.errors.push(`${f.name}: ${e.message}`);
      }
    }
    return report;
  }

  return { importFiles, readFile };
})();
