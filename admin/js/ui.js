import { esc, fmtNum, toCSV } from './core/util.js';

export const actions = {};            // data-act handlers, registered by pages
export const tableState = {};          // per-table search/sort/page
export let rerender = () => {};
export const setRerender = (f) => { rerender = f; };

export function toast(msg, kind = 'ok') {
  const el = document.createElement('div'); el.className = `toast ${kind}`; el.setAttribute('role', 'status'); el.textContent = msg;
  document.getElementById('toasts').appendChild(el); setTimeout(() => el.remove(), 3800);
}
export const badge = (text, tone = 'gray') => `<span class="badge ${tone}">${esc(text)}</span>`;
export const STATUS_TONE = { active: 'green', suspended: 'red', paid: 'green', refunded: 'amber', failed: 'red', pending: 'amber', approved: 'blue', completed: 'green', rejected: 'red', revision: 'purple', open: 'amber', resolved: 'green', live: 'green', ended: 'gray', sent: 'green', draft: 'gray', inactive: 'gray' };
export const statusBadge = (s, label) => badge(label || s, STATUS_TONE[s] || 'gray');

export function pageHead(title, sub = '', actionsHtml = '') { return `<div class="page-head"><div><h1>${esc(title)}</h1>${sub ? `<p class="sub">${esc(sub)}</p>` : ''}</div><div class="head-actions">${actionsHtml}</div></div>`; }
export const btn = (label, act, data = {}, cls = '') => `<button type="button" class="btn ${cls}" data-act="${act}" ${Object.entries(data).map(([k, v]) => `data-${k}="${esc(v)}"`).join(' ')}>${label}</button>`;
export const empty = (t) => `<div class="empty">${esc(t)}</div>`;
export const kpi = (label, value, foot = '', tone = '') => `<div class="card kpi ${tone}"><div class="kpi-label">${esc(label)}</div><div class="kpi-value">${value}</div>${foot ? `<div class="kpi-foot">${foot}</div>` : ''}</div>`;

// ---- Table with search / sort / pagination / CSV ----
export function table({ id, cols, rows, searchText, pageSize = 10, rowActions, csvName, canExport = true, emptyText = 'موردی یافت نشد' }) {
  const st = (tableState[id] ||= { q: '', sort: null, dir: 1, page: 1 });
  let r = rows;
  if (st.q) { const q = st.q.toLowerCase(); r = r.filter((x) => (searchText ? searchText(x) : JSON.stringify(x)).toLowerCase().includes(q)); }
  if (st.sort) { const c = cols.find((k) => k.key === st.sort); const f = c?.sortVal || ((x) => x[c.key]); r = [...r].sort((a, b) => (f(a) > f(b) ? 1 : f(a) < f(b) ? -1 : 0) * st.dir); }
  const pages = Math.max(1, Math.ceil(r.length / pageSize)); st.page = Math.min(st.page, pages); const slice = r.slice((st.page - 1) * pageSize, st.page * pageSize);
  tableState[id].export = () => toCSV(r, cols.filter((c) => !c.noCsv).map((c) => ({ label: c.label, key: c.key, csv: c.csv || (c.exportVal ? c.exportVal : undefined) })));
  tableState[id].csvName = csvName || id;
  return `<div class="card table-card"><div class="table-tools"><input class="input search" id="q-${id}" data-act-input="tbl-search" data-t="${id}" placeholder="جستجو…" value="${esc(st.q)}" aria-label="جستجو" />
    <span class="muted">${fmtNum(r.length)} مورد</span>${csvName && canExport ? btn('خروجی CSV', 'tbl-csv', { t: id }, 'ghost sm') : ''}</div>
    <div class="table-wrap"><table><thead><tr>${cols.map((c) => `<th ${c.key && c.sortable !== false ? `class="sortable" data-act="tbl-sort" data-t="${id}" data-k="${c.key}" aria-sort="${st.sort === c.key ? (st.dir > 0 ? 'ascending' : 'descending') : 'none'}"` : ''}>${esc(c.label)}${st.sort === c.key ? (st.dir > 0 ? ' ▲' : ' ▼') : ''}</th>`).join('')}${rowActions ? '<th></th>' : ''}</tr></thead>
    <tbody>${slice.length ? slice.map((x) => `<tr>${cols.map((c) => `<td data-label="${esc(c.label)}">${c.render ? c.render(x) : esc(x[c.key])}</td>`).join('')}${rowActions ? `<td class="row-actions">${rowActions(x)}</td>` : ''}</tr>`).join('') : `<tr><td colspan="${cols.length + 1}">${empty(emptyText)}</td></tr>`}</tbody></table></div>
    <div class="pager"><button class="btn ghost sm" data-act="tbl-page" data-t="${id}" data-d="-1" ${st.page <= 1 ? 'disabled' : ''}>قبلی</button><span>${fmtNum(st.page)} / ${fmtNum(pages)}</span><button class="btn ghost sm" data-act="tbl-page" data-t="${id}" data-d="1" ${st.page >= pages ? 'disabled' : ''}>بعدی</button></div></div>`;
}
actions['tbl-sort'] = (d) => { const s = tableState[d.t]; s.dir = s.sort === d.k ? -s.dir : 1; s.sort = d.k; rerender(); };
actions['tbl-page'] = (d) => { tableState[d.t].page += Number(d.d); rerender(); };
actions['tbl-csv'] = (d) => { const s = tableState[d.t]; download(`${s.csvName}.csv`, s.export(), 'text/csv;charset=utf-8'); };
export function onInput(el) { const t = el.dataset.t; if (el.dataset.actInput === 'tbl-search') { tableState[t].q = el.value; tableState[t].page = 1; rerender({ focus: el.id }); } }
export function download(name, text, type) { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], { type })); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 2000); }

// ---- Modal / forms ----
let modalOnSubmit = null;
export function field(label, name, { type = 'text', value = '', options, required, hint, rows, placeholder, min, max, step } = {}) {
  const id = `f-${name}`; let ctl;
  if (options) ctl = `<select class="input" id="${id}" name="${name}">${options.map(([v, l]) => `<option value="${esc(v)}" ${String(v) === String(value) ? 'selected' : ''}>${esc(l)}</option>`).join('')}</select>`;
  else if (type === 'textarea') ctl = `<textarea class="input" id="${id}" name="${name}" rows="${rows || 3}" ${required ? 'required' : ''}>${esc(value)}</textarea>`;
  else if (type === 'checkbox') return `<label class="check"><input type="checkbox" name="${name}" ${value ? 'checked' : ''}/> ${esc(label)}</label>`;
  else ctl = `<input class="input" id="${id}" name="${name}" type="${type}" value="${esc(value)}" ${required ? 'required' : ''} ${placeholder ? `placeholder="${esc(placeholder)}"` : ''} ${min != null ? `min="${min}"` : ''} ${max != null ? `max="${max}"` : ''} ${step ? `step="${step}"` : ''} ${type === 'email' || type === 'password' ? 'dir="ltr"' : ''}/>`;
  return `<div class="field"><label for="${id}">${esc(label)}${required ? ' <b class="req">*</b>' : ''}</label>${ctl}${hint ? `<small class="muted">${esc(hint)}</small>` : ''}</div>`;
}
export function openModal({ title, body, submitLabel = 'ذخیره', danger = false, onSubmit, wide = false }) {
  closeModal(); modalOnSubmit = onSubmit; const m = document.getElementById('modal');
  m.innerHTML = `<div class="modal-back" data-act="modal-close"></div><form class="modal-box ${wide ? 'wide' : ''}" role="dialog" aria-modal="true" aria-label="${esc(title)}" novalidate><div class="modal-head"><h2>${esc(title)}</h2><button type="button" class="icon-btn" data-act="modal-close" aria-label="بستن">✕</button></div>
  <div class="modal-body">${body}<p class="form-error" id="form-error" role="alert"></p></div><div class="modal-foot">${onSubmit ? `<button class="btn ${danger ? 'danger' : 'primary'}" type="submit">${esc(submitLabel)}</button>` : ''}<button type="button" class="btn ghost" data-act="modal-close">${onSubmit ? 'انصراف' : 'بستن'}</button></div></form>`;
  m.hidden = false; document.body.classList.add('modal-open'); m.querySelector('input,select,textarea,button.primary,button.danger')?.focus();
}
export function closeModal() { const m = document.getElementById('modal'); if (m) { m.hidden = true; m.innerHTML = ''; } document.body.classList.remove('modal-open'); modalOnSubmit = null; }
actions['modal-close'] = closeModal;
export async function submitModal(form) {
  const fd = new FormData(form); const data = {}; for (const el of form.elements) if (el.name) data[el.name] = el.type === 'checkbox' ? el.checked : el.type === 'number' ? (el.value === '' ? '' : Number(el.value)) : fd.get(el.name);
  form.querySelectorAll('input[type=checkbox][data-multi]').forEach(() => {});
  const multi = {}; form.querySelectorAll('input[type=checkbox][data-multi]').forEach((c) => { if (c.checked) (multi[c.dataset.multi] ||= []).push(c.value); }); Object.assign(data, multi);
  try { await modalOnSubmit?.(data); closeModal(); rerender(); } catch (e) { const er = document.getElementById('form-error'); if (er) er.textContent = e.message || 'خطا'; }
}
export function confirmBox(title, message, onYes, label = 'تأیید', danger = true) { openModal({ title, body: `<p>${esc(message)}</p>`, submitLabel: label, danger, onSubmit: onYes }); }
export const guard = (fn) => async (...a) => { try { await fn(...a); } catch (e) { toast(e.message || 'خطا', 'err'); } };

// ---- SVG charts (colors via CSS variables so dark mode works) ----
export function lineChart(series, keys, { h = 220 } = {}) {
  const w = 720, p = { l: 8, r: 8, t: 14, b: 22 }; const max = Math.max(1, ...series.flatMap((s) => keys.map((k) => s[k.key]))) * 1.1; const x = (i) => p.l + (i * (w - p.l - p.r)) / Math.max(1, series.length - 1); const y = (v) => h - p.b - (v / max) * (h - p.t - p.b);
  const grid = [0, 0.25, 0.5, 0.75, 1].map((f) => `<line x1="${p.l}" x2="${w - p.r}" y1="${y(max * f)}" y2="${y(max * f)}" class="grid"/>`).join('');
  const lines = keys.map((k) => { const pts = series.map((s, i) => `${x(i).toFixed(1)},${y(s[k.key]).toFixed(1)}`).join(' '); return `<polyline points="${pts}" fill="none" stroke="var(${k.color})" stroke-width="2.4" stroke-linejoin="round" stroke-linecap="round"/>`; }).join('');
  const last = series.length - 1; const lab = [0, Math.floor(last / 2), last].map((i) => `<text x="${x(i)}" y="${h - 5}" class="axis" text-anchor="${i === 0 ? 'start' : i === last ? 'end' : 'middle'}" direction="ltr">${esc(String(series[i]?.day || '').slice(5))}</text>`).join('');
  return `<svg viewBox="0 0 ${w} ${h}" class="chart" role="img" aria-label="نمودار روند">${grid}${lines}${lab}</svg><div class="legend">${keys.map((k) => `<span><i style="background:var(${k.color})"></i>${esc(k.label)}</span>`).join('')}</div>`;
}
export function barList(items, { fmt = (v) => fmtNum(v, 2) } = {}) {
  const max = Math.max(1, ...items.map((i) => i.value)); return `<ul class="bars">${items.map((i) => `<li><span class="bl">${esc(i.label)}</span><span class="bt"><span class="bf" style="width:${(i.value / max) * 100}%;background:var(${i.color || '--c-blue'})"></span></span><span class="bv">${fmt(i.value)}</span></li>`).join('')}</ul>`;
}
export function donut(items, { size = 150 } = {}) {
  const tot = items.reduce((t, i) => t + i.value, 0) || 1; const r = 54, c = 2 * Math.PI * r; let off = 0;
  const arcs = items.map((i) => { const len = (i.value / tot) * c; const a = `<circle r="${r}" cx="70" cy="70" fill="none" stroke="var(${i.color})" stroke-width="22" stroke-dasharray="${len} ${c - len}" stroke-dashoffset="${-off}" transform="rotate(-90 70 70)"/>`; off += len; return a; }).join('');
  return `<div class="donut"><svg viewBox="0 0 140 140" width="${size}" height="${size}" role="img" aria-label="توزیع">${arcs}<text x="70" y="75" text-anchor="middle" class="donut-n">${fmtNum(tot)}</text></svg><ul class="legend col">${items.map((i) => `<li><i style="background:var(${i.color})"></i>${esc(i.label)} <b>${fmtNum(i.value)}</b></li>`).join('')}</ul></div>`;
}
