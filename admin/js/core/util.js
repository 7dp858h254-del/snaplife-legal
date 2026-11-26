// Pure helpers (no DOM) — shared by UI and tests.
const faDigits = '۰۱۲۳۴۵۶۷۸۹';
export const toFa = (v) => String(v).replace(/\d/g, (d) => faDigits[d]);
export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const fmtNum = (n, d = 0) => toFa(Number(n || 0).toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d }));
export const fmtMoney = (n, cur = 'CAD') => `${fmtNum(n, 2)} ${cur === 'CAD' ? 'CAD' : cur}`;
export const fmtPct = (n) => `${fmtNum(n, 1)}٪`;
export function fmtDate(iso, withTime = false) {
  if (!iso) return '—';
  const d = new Date(iso);
  if (isNaN(d)) return '—';
  const o = { year: 'numeric', month: '2-digit', day: '2-digit' };
  if (withTime) Object.assign(o, { hour: '2-digit', minute: '2-digit' });
  try { return new Intl.DateTimeFormat('fa-IR-u-ca-persian', o).format(d); } catch { return d.toISOString().slice(0, 10); }
}
export function relTime(iso, now = Date.now()) {
  const s = Math.round((now - new Date(iso)) / 1000);
  if (s < 60) return 'همین الان';
  if (s < 3600) return `${fmtNum(Math.floor(s / 60))} دقیقه پیش`;
  if (s < 86400) return `${fmtNum(Math.floor(s / 3600))} ساعت پیش`;
  return `${fmtNum(Math.floor(s / 86400))} روز پیش`;
}
export const uid = (p = 'id') => `${p}_${Math.random().toString(36).slice(2, 8)}${Date.now().toString(36).slice(-4)}`;
export const isEmail = (s) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(String(s || '').trim());

export function toCSV(rows, cols) {
  const q = (v) => { const s = String(v ?? ''); return /[",\n\r]/.test(s) || /^[=+\-@]/.test(s) ? `"${(/^[=+\-@]/.test(s) ? "'" : '') + s.replace(/"/g, '""')}"` : s; };
  return '﻿' + [cols.map((c) => q(c.label)).join(','), ...rows.map((r) => cols.map((c) => q(c.csv ? c.csv(r) : r[c.key])).join(','))].join('\r\n');
}

export async function sha256(text) {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
}
export const randomSalt = () => [...crypto.getRandomValues(new Uint8Array(12))].map((b) => b.toString(16).padStart(2, '0')).join('');
export async function hashPassword(pw, salt) {
  let h = pw + salt;
  for (let i = 0; i < 2000; i++) h = await sha256(h + salt);
  return h;
}
export function passwordIssues(pw) {
  const out = [];
  if (!pw || pw.length < 10) out.push('حداقل ۱۰ کاراکتر');
  if (!/[a-z]/.test(pw || '') || !/[A-Z]/.test(pw || '')) out.push('ترکیب حروف بزرگ و کوچک');
  if (!/\d/.test(pw || '')) out.push('حداقل یک عدد');
  if (!/[^A-Za-z0-9]/.test(pw || '')) out.push('حداقل یک نماد');
  return out;
}
export function generatePassword() {
  const sets = ['abcdefghjkmnpqrstuvwxyz', 'ABCDEFGHJKMNPQRSTUVWXYZ', '23456789', '!@#$%^&*?'];
  const r = crypto.getRandomValues(new Uint32Array(16));
  const all = sets.join('');
  let p = sets.map((s, i) => s[r[i] % s.length]).join('');
  for (let i = 4; i < 16; i++) p += all[r[i] % all.length];
  return p;
}
export const sum = (a, f = (x) => x) => a.reduce((t, x) => t + (Number(f(x)) || 0), 0);
export const groupBy = (a, f) => a.reduce((m, x) => { (m[f(x)] ||= []).push(x); return m; }, {});
export const dayKey = (iso) => new Date(iso).toISOString().slice(0, 10);
