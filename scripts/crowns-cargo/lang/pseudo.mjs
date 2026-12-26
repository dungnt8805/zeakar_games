// Stand-ins for translations that do not exist yet. Latin: 40% longer, with marks. th, zh, ja, ko: signs of that script in a likely length, so that fonts, line height and line breaks can be seen early.
const LATIN = Object.fromEntries([...'aeiouyAEIOUYcCnN'].map((c, i) => [c, [...'âẽîộûỹÂẼÎỘÛỸçÇñÑ'][i]]));
const SCRIPT = { th: ['ที่นี้ผู้คนซื้อสินค้าขึ้นเรือไปยังท่าเรือใหญ่ก่อนน้ำขึ้นทุกปี', 1.05], zh: ['船长在港口买进葡萄酒然后驶向远方的海洋用公平的价格出售货物', 0.45], ja: ['船長は港でぶどう酒を買い遠い海へ出て公正な値段で荷を売るのです', 0.6], ko: ['선장은 항구에서 포도주를 사고 먼 바다로 나가 공정한 값에 짐을 판다', 0.6] };
/** @param {string} text @param {string} lang slots like {n} and the bars between paragraphs stay */
export function pseudo(text, lang = 'fr') {
  const parts = text.split(/(\{\w+\}|\|)/), plain = parts.filter((_, i) => !(i % 2)).join('').length;
  if (!/[A-Za-z]{2}/.test(parts.filter((_, i) => !(i % 2)).join(''))) return text;
  if (SCRIPT[lang]) {
    const [signs, part] = SCRIPT[lang], all = lang === 'th' ? [...new Intl.Segmenter('th', { granularity: 'grapheme' }).segment(signs)].map(x => x.segment) : [...signs]; let at = text.length % all.length;
    return parts.map((p, i) => { if (i % 2) return p; const n = Math.round(p.trim().length * part); let out = ''; for (let k = 0; k < Math.max(p.trim() ? 1 : 0, n); k++) out += all[at++ % all.length]; return /[.!?]\s*$/.test(p) && lang !== 'th' && lang !== 'ko' ? `${out}。` : out; }).join('');
  }
  let owed = Math.ceil(plain * 0.4), last = parts.length - 1;
  while (last > 0 && (last % 2 || !/[A-Za-z]/.test(parts[last]))) last--;
  const out = parts.map((p, i) => (i % 2 ? p : p.replace(/[A-Za-zÀ-ỹ]+/g, w => { const more = Math.min(owed, Math.max(1, Math.round(w.length * 0.4))); owed -= more; return [...w].map(c => LATIN[c] ?? c).join('') + 'ẽrãsôlĩ'.repeat(2).slice(0, more); })));
  if (owed > 0) out[last] = out[last].replace(/(?=[^A-Za-zÀ-ỹ]*$)/, 'ê'.repeat(owed > 3 ? 0 : owed) + (owed > 3 ? ` ${'ẽrãs ôlĩê mâ '.repeat(30).slice(0, owed - 1).trim()}` : ''));
  return out.join('');
}
export const pseudoTable = (table, lang) => Object.fromEntries(Object.entries(table).map(([key, text]) => [key, key.startsWith('mark.') ? text : pseudo(text, lang)]));
