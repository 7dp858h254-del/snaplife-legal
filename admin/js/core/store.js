import { seedData } from './seed.js';
import { can, canDemote, sanitizePerms, ALL_PERMS } from './rbac.js';
import { uid, hashPassword, randomSalt, passwordIssues, isEmail, sum, groupBy, dayKey } from './util.js';
import { AGENTS, DEPARTMENTS } from './departments.js';

const KEY = 'snaplife_admin_v1';
export const DEMO_OWNER = { email: 'owner@snaplife.local', password: 'SnapLife@Admin2026' };
export const DEPT_PERM = { research: 'announcements.manage', content: 'announcements.manage', design: 'assets.manage', publish: 'announcements.manage', sales: 'announcements.manage', support: 'moderation.manage', finance: 'transfers.approve' };
export class PermissionError extends Error {}
export class ValidationError extends Error {}

export class Store {
  constructor(storage = globalThis.localStorage, now = () => Date.now()) { this.s = storage; this.now = now; this.db = null; this.session = null; this.listeners = new Set(); this.attempts = {}; }
  async init() {
    let raw = null; try { raw = this.s?.getItem(KEY); } catch {}
    this.db = raw ? JSON.parse(raw) : seedData(this.now());
    // forward-migrate older saved demo data: add collections/settings that newer versions need
    const fresh = seedData(this.now()); for (const k of Object.keys(fresh)) if (this.db[k] === undefined) this.db[k] = fresh[k];
    for (const k of Object.keys(fresh.settings)) { if (this.db.settings[k] === undefined) this.db.settings[k] = fresh.settings[k]; else if (typeof fresh.settings[k] === 'object') this.db.settings[k] = { ...fresh.settings[k], ...this.db.settings[k] }; }
    if (this.db.products.some((p) => p.id === 'pro_m')) { this.db.products = fresh.products; this.db.users.forEach((u) => { if (u.plan === 'pro') u.plan = 'premium'; u.theme ||= 'rose'; }); this.db.purchases = fresh.purchases; }
    if (!this.db.staff.length) {
      const salt = randomSalt();
      this.db.staff.push({ id: 'staff_owner', name: 'مالک سیستم', email: DEMO_OWNER.email, roleId: 'owner', status: 'active', salt, hash: await hashPassword(DEMO_OWNER.password, salt), mustChange: true, lastLogin: null, createdAt: new Date(this.now()).toISOString() });
    }
    this.save(); return this;
  }
  save() { try { this.s?.setItem(KEY, JSON.stringify(this.db)); } catch {} this.listeners.forEach((f) => f()); }
  on(f) { this.listeners.add(f); return () => this.listeners.delete(f); }
  reset() { try { this.s?.removeItem(KEY); } catch {} this.session = null; return this.init(); }

  // ---- auth ----
  get me() { return this.session ? this.db.staff.find((x) => x.id === this.session) : null; }
  get role() { const m = this.me; return m ? this.db.roles.find((r) => r.id === m.roleId) : null; }
  can(p) { return can(this.role, p); }
  need(p) { if (!this.can(p)) throw new PermissionError(`دسترسی «${p}» ندارید`); }
  async login(email, password) {
    const k = String(email).trim().toLowerCase(); const cfg = this.db.settings.security; const a = this.attempts[k] || { n: 0, until: 0 };
    if (a.until > this.now()) throw new ValidationError('حساب موقتاً قفل است؛ بعداً تلاش کنید');
    const u = this.db.staff.find((x) => x.email.toLowerCase() === k);
    const ok = u && u.status === 'active' && (await hashPassword(password, u.salt)) === u.hash;
    if (!ok) { a.n++; if (a.n >= cfg.maxAttempts) { a.until = this.now() + cfg.lockMinutes * 60000; a.n = 0; } this.attempts[k] = a; throw new ValidationError('ایمیل یا رمز عبور نادرست است'); }
    delete this.attempts[k]; this.session = u.id; u.lastLogin = new Date(this.now()).toISOString(); this.log('login', 'staff', u.email); this.save(); return u;
  }
  logout() { this.log('logout', 'staff', this.me?.email); this.session = null; this.save(); }
  async changePassword(oldPw, newPw) {
    const u = this.me; if (!u) throw new PermissionError('ورود لازم است');
    if ((await hashPassword(oldPw, u.salt)) !== u.hash) throw new ValidationError('رمز فعلی نادرست است');
    const iss = passwordIssues(newPw); if (iss.length) throw new ValidationError('رمز ضعیف: ' + iss.join('، '));
    u.salt = randomSalt(); u.hash = await hashPassword(newPw, u.salt); u.mustChange = false; this.log('password.change', 'staff', u.email); this.save();
  }

  // ---- audit ----
  log(action, entity, detail = '') { this.db.audit.unshift({ id: uid('log'), at: new Date(this.now()).toISOString(), actor: this.me?.email || 'system', action, entity, detail: String(detail) }); this.db.audit.length = Math.min(this.db.audit.length, 500); }

  // ---- generic CRUD with permission gates ----
  upsert(col, item, perm, label = col) {
    this.need(perm); const list = this.db[col]; const i = item.id ? list.findIndex((x) => x.id === item.id) : -1;
    if (i >= 0) { list[i] = { ...list[i], ...item }; this.log('update', label, item.id); }
    else { item = { ...item, id: item.id || uid(col[0]), createdAt: item.createdAt || new Date(this.now()).toISOString() }; list.unshift(item); this.log('create', label, item.id); }
    this.save(); return i >= 0 ? list[i] : item;
  }
  remove(col, id, perm, label = col) { this.need(perm); this.db[col] = this.db[col].filter((x) => x.id !== id); this.log('delete', label, id); this.save(); }

  // ---- staff & roles ----
  async saveStaff(d) {
    this.need('staff.manage');
    if (!d.name?.trim()) throw new ValidationError('نام الزامی است');
    if (!isEmail(d.email)) throw new ValidationError('ایمیل نامعتبر است');
    if (!this.db.roles.some((r) => r.id === d.roleId)) throw new ValidationError('نقش نامعتبر است');
    if (this.db.staff.some((s) => s.id !== d.id && s.email.toLowerCase() === d.email.toLowerCase())) throw new ValidationError('این ایمیل قبلاً ثبت شده');
    if (d.roleId === 'owner' && this.role.id !== 'owner') throw new PermissionError('فقط مالک می‌تواند مالک بسازد');
    if (d.id) {
      const cur = this.db.staff.find((s) => s.id === d.id);
      if (!canDemote(this.db.staff, d.id, d.roleId, d.status)) throw new ValidationError('حداقل یک مالک فعال باید بماند');
      if (d.id === this.session && d.status !== 'active') throw new ValidationError('نمی‌توانید حساب خود را غیرفعال کنید');
      Object.assign(cur, { name: d.name.trim(), email: d.email.trim(), roleId: d.roleId, status: d.status });
      if (d.password) { const iss = passwordIssues(d.password); if (iss.length) throw new ValidationError('رمز ضعیف: ' + iss.join('، ')); cur.salt = randomSalt(); cur.hash = await hashPassword(d.password, cur.salt); cur.mustChange = true; }
      this.log('staff.update', 'staff', cur.email);
    } else {
      const iss = passwordIssues(d.password); if (iss.length) throw new ValidationError('رمز ضعیف: ' + iss.join('، '));
      const salt = randomSalt();
      this.db.staff.push({ id: uid('staff'), name: d.name.trim(), email: d.email.trim(), roleId: d.roleId, status: d.status || 'active', salt, hash: await hashPassword(d.password, salt), mustChange: true, lastLogin: null, createdAt: new Date(this.now()).toISOString() });
      this.log('staff.create', 'staff', d.email);
    }
    this.save();
  }
  deleteStaff(id) {
    this.need('staff.manage'); if (id === this.session) throw new ValidationError('حساب خودتان را نمی‌توانید حذف کنید');
    if (!canDemote(this.db.staff, id, 'x', 'deleted')) throw new ValidationError('حداقل یک مالک فعال باید بماند');
    this.db.staff = this.db.staff.filter((s) => s.id !== id); this.log('staff.delete', 'staff', id); this.save();
  }
  saveRole(d) {
    this.need('roles.manage'); if (!d.name?.trim()) throw new ValidationError('نام نقش الزامی است');
    const perms = sanitizePerms(d.perms || []); const cur = d.id && this.db.roles.find((r) => r.id === d.id);
    if (cur?.id === 'owner') throw new ValidationError('نقش مالک قابل ویرایش نیست');
    if (perms.includes('*') && this.role.id !== 'owner') throw new PermissionError('فقط مالک');
    if (cur) Object.assign(cur, { name: d.name.trim(), desc: d.desc || '', perms }); else this.db.roles.push({ id: uid('role'), name: d.name.trim(), desc: d.desc || '', perms, system: false });
    this.log('role.save', 'role', d.name); this.save();
  }
  deleteRole(id) {
    this.need('roles.manage'); const r = this.db.roles.find((x) => x.id === id);
    if (!r || r.system) throw new ValidationError('نقش سیستمی قابل حذف نیست');
    if (this.db.staff.some((s) => s.roleId === id)) throw new ValidationError('این نقش به مدیران اختصاص داده شده');
    this.db.roles = this.db.roles.filter((x) => x.id !== id); this.log('role.delete', 'role', id); this.save();
  }

  // ---- business workflows ----
  refund(purchaseId) {
    this.need('purchases.refund'); const p = this.db.purchases.find((x) => x.id === purchaseId);
    if (!p || p.status !== 'paid') throw new ValidationError('فقط خرید پرداخت‌شده قابل بازپرداخت است');
    p.status = 'refunded'; this.log('purchase.refund', 'purchase', purchaseId); this.save();
  }
  createTransfer(d) {
    this.need('transfers.create'); const amt = Number(d.amount);
    if (!(amt > 0)) throw new ValidationError('مبلغ باید بیشتر از صفر باشد'); if (!d.title?.trim()) throw new ValidationError('عنوان الزامی است');
    return this.upsert('transfers', { ...d, amount: amt, currency: 'CAD', status: 'pending', createdBy: this.session, note: d.note || '' }, 'transfers.create', 'transfer');
  }
  decideTransfer(id, decision, note = '') {
    this.need('transfers.approve'); const t = this.db.transfers.find((x) => x.id === id);
    if (!t || t.status !== 'pending') throw new ValidationError('فقط درخواست در انتظار قابل تصمیم است');
    if (t.createdBy === this.session && this.role.id !== 'owner') throw new ValidationError('تأیید درخواست خودتان مجاز نیست (اصل دو نفره)');
    t.status = decision === 'approve' ? 'approved' : 'rejected'; t.note = note; t.decidedBy = this.session; this.log(`transfer.${t.status}`, 'transfer', id); this.save();
  }
  completeTransfer(id) { this.need('transfers.approve'); const t = this.db.transfers.find((x) => x.id === id); if (!t || t.status !== 'approved') throw new ValidationError('ابتدا باید تأیید شود'); t.status = 'completed'; this.log('transfer.completed', 'transfer', id); this.save(); }

  // Brain / approval queue
  decideTask(id, decision, note = '') {
    const t = this.db.tasks.find((x) => x.id === id); if (!t) throw new ValidationError('وظیفه یافت نشد');
    this.need(DEPT_PERM[t.dept] || 'announcements.manage');
    if (t.status !== 'pending' && t.status !== 'revision') throw new ValidationError('این مورد قبلاً تصمیم‌گیری شده');
    if (decision === 'reject' && !note.trim()) throw new ValidationError('برای رد کردن دلیل بنویسید');
    t.status = { approve: 'approved', reject: 'rejected', revise: 'revision' }[decision]; t.note = note; t.decidedBy = this.session; t.decidedAt = new Date(this.now()).toISOString(); this.log(`task.${t.status}`, 'task', t.title); this.save();
  }
  queueTask(agent, title, summary = '', priority = 'normal') {
    const a = AGENTS.find((x) => x.id === agent); if (!a) throw new ValidationError('عامل نامعتبر');
    if (!this.db.settings.agents[agent]?.enabled) throw new ValidationError('این عامل غیرفعال است');
    return this.upsert('tasks', { dept: a.dept, agent, title, summary, priority, status: 'pending', note: '' }, DEPT_PERM[a.dept], 'task');
  }
  setFeatureControl(id, dim, state, reason, stage) {
    this.need('flags.manage'); const f = this.db.features.find((x) => x.id === id); if (!f) throw new ValidationError('قابلیت یافت نشد');
    if (dim) { if (!['required', 'blocked', 'not_applicable'].includes(state)) throw new ValidationError('وضعیت نامعتبر'); if (!f.controls[dim]) throw new ValidationError('بعد نامعتبر'); if ((reason || '').trim().length < 12) throw new ValidationError('دلیل حداقل ۱۲ کاراکتر باشد'); f.controls[dim] = { state, reason: reason.trim() }; }
    if (stage) { if (!['research', 'prototype', 'staging_verified', 'production_verified'].includes(stage)) throw new ValidationError('مرحله نامعتبر'); f.stage = stage; }
    this.log('feature.parity', 'feature', `${id} ${dim || 'stage'}`); this.save();
  }
  setUserStatus(id, status) { this.need('users.manage'); const u = this.db.users.find((x) => x.id === id); if (!u) throw new ValidationError('کاربر یافت نشد'); u.status = status; this.log(`user.${status}`, 'user', u.email); this.save(); }
  setSetting(path, value) { this.need(path.startsWith('ai.') ? 'ai.manage' : path.startsWith('agents.') || path.startsWith('brain.') ? 'flags.manage' : 'settings.manage'); const [a, b, c] = path.split('.'); const o = c ? this.db.settings[a][b] : this.db.settings[a]; o[c || b] = value; this.log('setting', path, JSON.stringify(value)); this.save(); }

  // ---- analytics ----
  kpis() {
    const d = this.db, now = this.now(); const paid = d.purchases.filter((p) => p.status === 'paid'); const since = (days) => now - days * 86400000;
    const rev = (from, to = now) => sum(paid.filter((p) => +new Date(p.createdAt) >= from && +new Date(p.createdAt) < to), (p) => p.amount);
    const exp = (from, to = now) => sum(d.expenses.filter((e) => +new Date(e.date) >= from && +new Date(e.date) < to), (e) => e.amount);
    const r30 = rev(since(30)), r60 = rev(since(60), since(30)), e30 = exp(since(30));
    const active = d.users.filter((u) => u.status === 'active');
    return { users: d.users.length, newUsers30: d.users.filter((u) => +new Date(u.createdAt) >= since(30)).length, active: active.length, paying: d.users.filter((u) => (u.plan === 'premium' || u.plan === 'signature') && u.status === 'active').length,
      revenue30: r30, revenueGrowth: r60 ? ((r30 - r60) / r60) * 100 : 0, expenses30: e30, profit30: r30 - e30, refunds: d.purchases.filter((p) => p.status === 'refunded').length,
      pendingTasks: d.tasks.filter((t) => t.status === 'pending').length, pendingTransfers: d.transfers.filter((t) => t.status === 'pending').length, openReports: d.reports.filter((r) => r.status === 'open').length, liveRooms: d.rooms.filter((r) => r.status === 'live').length,
      aiCost: sum(d.users, (u) => u.aiCost), conversion: d.users.length ? (d.users.filter((u) => u.plan === 'premium' || u.plan === 'signature').length / d.users.length) * 100 : 0 };
  }
  series(days = 30) {
    const now = this.now(); const byR = groupBy(this.db.purchases.filter((p) => p.status === 'paid'), (p) => dayKey(p.createdAt)); const byE = groupBy(this.db.expenses, (e) => dayKey(e.date)); const out = [];
    for (let i = days - 1; i >= 0; i--) { const k = dayKey(now - i * 86400000); out.push({ day: k, revenue: sum(byR[k] || [], (p) => p.amount), expense: sum(byE[k] || [], (e) => e.amount) }); }
    return out;
  }
  deptStats() { return DEPARTMENTS.map((d) => { const t = this.db.tasks.filter((x) => x.dept === d.id); return { id: d.id, pending: t.filter((x) => x.status === 'pending').length, approved: t.filter((x) => x.status === 'approved').length, total: t.length }; }); }
}
export { ALL_PERMS };
