import { Store, DEMO_OWNER } from './core/store.js';
import { esc, fmtDate } from './core/util.js';
import { ctx } from './ctx.js';
import { actions, onInput, setRerender, submitModal, closeModal, toast, guard } from './ui.js';
import ops from './pages/ops.js';
import analytics from './pages/analytics.js';
import finance from './pages/finance.js';
import content from './pages/content.js';
import system from './pages/system.js';

const PAGES = [...ops, ...analytics, ...finance, ...content, ...system];
const GROUPS = { ops: 'مرکز فرمان', biz: 'کسب‌وکار', fin: 'مالی', content: 'محتوا و گرافیک', sys: 'سیستم' };
const store = new Store(); ctx.store = store;
const root = document.getElementById('root');
let navOpen = false;

const route = () => { const h = location.hash.replace(/^#\/?/, '') || ''; const [path, ...rest] = h.split('/'); return { path, params: rest }; };
const pageFor = (path) => PAGES.find((p) => p.path === path);

function loginView(err = '') {
  return `<div class="login"><form class="card" id="login" novalidate><div class="brand"><i>S</i> SnapLife</div><h1 style="font-size:1.3rem">ورود به پنل مدیریت</h1>
  <p class="demo-note"><b>حالت دمو:</b> داده‌ها و حساب‌ها فقط در همین مرورگر ذخیره می‌شوند. برای استفادهٔ واقعی باید به Supabase Auth و RLS وصل شود (راهنما: <code>supabase/README.md</code>).<br>ایمیل: <code dir="ltr">${DEMO_OWNER.email}</code><br>رمز: <code dir="ltr">${DEMO_OWNER.password}</code></p>
  <div class="field"><label for="le">ایمیل</label><input class="input" id="le" name="email" type="email" dir="ltr" autocomplete="username" required></div>
  <div class="field"><label for="lp">رمز عبور</label><input class="input" id="lp" name="password" type="password" dir="ltr" autocomplete="current-password" required></div>
  <p class="form-error" role="alert" id="login-err">${esc(err)}</p><button class="btn primary" style="width:100%;justify-content:center" type="submit">ورود</button></form></div>`;
}

function shell(page, params) {
  const s = store; const allowed = PAGES.filter((p) => p.nav !== false && (!p.perm || s.can(p.perm)));
  const k = s.kpis(); const counts = { queue: k.pendingTasks, transfers: k.pendingTransfers, reports: k.openReports };
  const groups = Object.keys(GROUPS).map((g) => { const items = allowed.filter((p) => p.group === g); return items.length ? `<div class="nav-group">${GROUPS[g]}</div>${items.map((p) => `<a href="#/${p.path}" class="${page?.path === p.path || (p.path === 'dept' && page?.path === 'dept') ? 'on' : ''}">${p.icon} ${esc(p.title)}${counts[p.path] ? `<span class="cnt">${counts[p.path]}</span>` : ''}</a>`).join('')}` : ''; }).join('');
  const body = !page ? `<div class="empty">صفحه یافت نشد</div>` : page.perm && !s.can(page.perm) ? `<div class="card empty">شما به این بخش دسترسی ندارید.<br><small>(${esc(page.perm)})</small></div>` : page.render({ store: s, params });
  return `<div class="app"><aside class="side ${navOpen ? 'open' : ''}" aria-label="منو"><div class="brand"><i>S</i> SnapLife Ops</div><nav class="nav">${groups}</nav></aside>
  <div class="main"><header class="top"><button class="icon-btn menu-btn" data-act="toggle-nav" aria-label="منو">☰</button><div class="grow"></div>
   <button class="icon-btn" data-act="theme" aria-label="تغییر تم">◐</button><a class="btn ghost sm" href="#/account">${esc(s.me.name)} · ${esc(s.role.name)}</a><button class="btn sm" data-act="logout">خروج</button></header>
  <main class="content" id="main">${body}</main></div></div>`;
}

function render(opts = {}) {
  if (!store.me) { root.innerHTML = loginView(opts.err); document.getElementById('le')?.focus(); return; }
  const { path, params } = route(); const page = pageFor(path || 'ops'); const sc = document.querySelector('.content')?.scrollTop;
  root.innerHTML = shell(page, params);
  if (store.me.mustChange && path !== 'account') { location.hash = '#/account'; return; }
  document.title = `${page?.title || 'پنل'} · SnapLife`;
  if (opts.focus) { const el = document.getElementById(opts.focus); if (el) { el.focus(); el.setSelectionRange?.(el.value.length, el.value.length); } }
  void sc;
}
setRerender(render);

root.addEventListener('submit', guard(async (e) => {
  if (e.target.id === 'login') { e.preventDefault(); const f = new FormData(e.target); try { await store.login(f.get('email'), f.get('password')); try { sessionStorage.setItem('sl_sess', store.session); } catch {} location.hash = location.hash || '#/ops'; render(); } catch (er) { render({ err: er.message }); } }
}));
document.getElementById('modal').addEventListener('submit', (e) => { e.preventDefault(); submitModal(e.target); });
document.addEventListener('keydown', (e) => { if (e.key === 'Escape') closeModal(); });
document.addEventListener('input', (e) => { if (e.target.dataset?.actInput) onInput(e.target); });
document.addEventListener('change', guard(async (e) => { const a = e.target.dataset?.actChange; if (a && actions[a]) await actions[a]({ ...e.target.dataset, value: e.target.type === 'checkbox' ? e.target.checked : e.target.value }, e); }));
document.addEventListener('click', guard(async (e) => {
  const el = e.target.closest('[data-act]'); if (!el) return; const a = actions[el.dataset.act]; if (!a) return;
  if (el.tagName === 'A') e.preventDefault(); await a(el.dataset, e);
}));
actions.logout = () => { store.logout(); try { sessionStorage.removeItem('sl_sess'); } catch {} location.hash = ''; render(); };
actions['toggle-nav'] = () => { navOpen = !navOpen; render(); };
actions.theme = () => { const r = document.documentElement; const n = r.dataset.theme === 'dark' ? 'light' : 'dark'; r.dataset.theme = n; try { localStorage.setItem('snaplife_theme', n); } catch {} };
window.addEventListener('hashchange', () => { navOpen = false; render(); });

(async () => {
  try { const t = localStorage.getItem('snaplife_theme') || (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'); document.documentElement.dataset.theme = t; } catch {}
  await store.init(); try { const id = sessionStorage.getItem('sl_sess'); if (id && store.db.staff.some((x) => x.id === id && x.status === 'active')) store.session = id; } catch {} render(); window.__store = store; void fmtDate; void toast;
})();
