import test from 'node:test';
import assert from 'node:assert/strict';
import { Store, DEMO_OWNER, PermissionError, ValidationError } from '../js/core/store.js';
import { can, SYSTEM_ROLES, ALL_PERMS, canDemote } from '../js/core/rbac.js';
import { toCSV, passwordIssues, fmtNum, esc, isEmail, generatePassword } from '../js/core/util.js';
import { DEPARTMENTS, AGENTS } from '../js/core/departments.js';

const mem = () => ({ d: {}, getItem(k) { return this.d[k] ?? null; }, setItem(k, v) { this.d[k] = v; }, removeItem(k) { delete this.d[k]; } });
const fresh = async (login = true) => { const s = await new Store(mem()).init(); if (login) await s.login(DEMO_OWNER.email, DEMO_OWNER.password); return s; };
const asRole = async (s, roleId, email = `${roleId}@x.com`) => { await s.saveStaff({ name: roleId, email, roleId, password: 'Str0ng!Passw0rd', status: 'active' }); s.logout(); await s.login(email, 'Str0ng!Passw0rd'); return s; };

test('structure mirrors reference: 7 departments x 3 agents', () => { assert.equal(DEPARTMENTS.length, 7); assert.equal(AGENTS.length, 21); DEPARTMENTS.forEach((d) => assert.equal(d.agents.length, 3)); });
test('every system role only uses known permissions', () => SYSTEM_ROLES.forEach((r) => r.perms.forEach((p) => assert.ok(p === '*' || ALL_PERMS.includes(p), p))));
test('rbac basics', () => { const by = (id) => SYSTEM_ROLES.find((r) => r.id === id); assert.ok(can(by('owner'), 'anything')); assert.ok(can(by('finance'), 'transfers.approve')); assert.ok(!can(by('support'), 'transfers.approve')); assert.ok(!can(by('viewer'), 'users.manage')); assert.ok(!can(null, 'x')); });
test('login: ok, wrong password, lockout', async () => {
  const s = await fresh(false); await assert.rejects(s.login(DEMO_OWNER.email, 'bad'), ValidationError);
  for (let i = 0; i < 5; i++) await s.login(DEMO_OWNER.email, 'bad').catch(() => {});
  await assert.rejects(s.login(DEMO_OWNER.email, DEMO_OWNER.password), /قفل/);
});
test('login ok and password change enforces strength', async () => {
  const s = await fresh(); assert.ok(s.me.mustChange); await assert.rejects(s.changePassword(DEMO_OWNER.password, 'weak'), /ضعیف/);
  await s.changePassword(DEMO_OWNER.password, 'N3w!Longer#Pass'); assert.equal(s.me.mustChange, false); s.logout(); await s.login(DEMO_OWNER.email, 'N3w!Longer#Pass');
});
test('staff: create, duplicate email, weak password, last owner protected', async () => {
  const s = await fresh(); await s.saveStaff({ name: 'A', email: 'a@x.com', roleId: 'support', password: 'Str0ng!Passw0rd' });
  await assert.rejects(s.saveStaff({ name: 'B', email: 'A@x.com', roleId: 'support', password: 'Str0ng!Passw0rd' }), /قبلاً/);
  await assert.rejects(s.saveStaff({ name: 'B', email: 'b@x.com', roleId: 'support', password: 'short' }), /ضعیف/);
  await assert.rejects(s.saveStaff({ id: 'staff_owner', name: 'M', email: DEMO_OWNER.email, roleId: 'admin', status: 'active' }), /مالک/);
  assert.throws(() => s.deleteStaff('staff_owner'), ValidationError);
  assert.ok(!canDemote([{ id: 'o', roleId: 'owner', status: 'active' }], 'o', 'admin', 'active'));
});
test('support role cannot manage staff/roles/approve transfers', async () => {
  const s = await asRole(await fresh(), 'support');
  await assert.rejects(s.saveStaff({ name: 'x', email: 'x@y.com', roleId: 'viewer', password: 'Str0ng!Passw0rd' }), PermissionError);
  assert.throws(() => s.saveRole({ name: 'r', perms: [] }), PermissionError);
  assert.throws(() => s.decideTransfer('t1', 'approve'), PermissionError);
});
test('custom roles: sanitised, owner immutable, in-use cannot be deleted', async () => {
  const s = await fresh(); s.saveRole({ name: 'Custom', perms: ['users.view', 'bogus.perm', 'users.view'] });
  const r = s.db.roles.find((x) => x.name === 'Custom'); assert.deepEqual(r.perms, ['users.view']);
  assert.throws(() => s.saveRole({ id: 'owner', name: 'o', perms: [] }), /مالک/);
  await s.saveStaff({ name: 'c', email: 'c@x.com', roleId: r.id, password: 'Str0ng!Passw0rd' }); assert.throws(() => s.deleteRole(r.id), /اختصاص/); assert.throws(() => s.deleteRole('admin'), /سیستمی/);
});
test('refund only for paid purchases', async () => {
  const s = await fresh(); const p = s.db.purchases.find((x) => x.status === 'paid'); s.refund(p.id); assert.equal(p.status, 'refunded'); assert.throws(() => s.refund(p.id), ValidationError);
});
test('transfers: validation, approval, two-person rule, completion', async () => {
  const s = await asRole(await fresh(), 'finance'); assert.throws(() => s.createTransfer({ title: 'x', amount: -5 }), /مبلغ/);
  const t = s.createTransfer({ title: 'پرداخت', from: 'a', to: 'b', amount: 50, type: 'transfer' });
  assert.throws(() => s.decideTransfer(t.id, 'approve'), /دو نفره/);
  const o = await fresh(); const t1 = o.db.transfers.find((x) => x.id === 't1'); o.decideTransfer('t1', 'approve'); assert.equal(t1.status, 'approved'); o.completeTransfer('t1'); assert.equal(t1.status, 'completed'); assert.throws(() => o.decideTransfer('t1', 'reject'), ValidationError);
});
test('approval queue: reject needs reason; decided tasks are final; disabled agent cannot queue', async () => {
  const s = await fresh(); const t = s.db.tasks.find((x) => x.status === 'pending' && x.dept === 'content');
  assert.throws(() => s.decideTask(t.id, 'reject', ''), /دلیل/); s.decideTask(t.id, 'approve'); assert.equal(t.status, 'approved'); assert.throws(() => s.decideTask(t.id, 'approve'), /قبلاً/);
  s.setSetting('agents.trend.enabled', false); assert.throws(() => s.queueTask('trend', 'x'), /غیرفعال/);
});
test('department approval permission is enforced', async () => {
  const s = await asRole(await fresh(), 'content'); const fin = s.db.tasks.find((x) => x.dept === 'finance' && x.status === 'pending');
  if (fin) assert.throws(() => s.decideTask(fin.id, 'approve'), PermissionError);
});
test('audit log records actions; persisted across instances', async () => {
  const m = mem(); const s = await new Store(m).init(); await s.login(DEMO_OWNER.email, DEMO_OWNER.password); s.setUserStatus('u1', 'suspended');
  const s2 = await new Store(m).init(); assert.equal(s2.db.users[0].status, 'suspended'); assert.ok(s2.db.audit.some((a) => a.action === 'user.suspended'));
});
test('kpis are consistent', async () => { const k = (await fresh()).kpis(); assert.equal(k.users, 64); assert.ok(Math.abs(k.profit30 - (k.revenue30 - k.expenses30)) < 1e-9); });
test('util: csv injection safe, passwords, persian digits, escape', () => {
  const csv = toCSV([{ a: '=SUM(1)', b: 'x,"y"' }], [{ key: 'a', label: 'A' }, { key: 'b', label: 'B' }]); assert.ok(csv.includes("\"'=SUM(1)\"")); assert.ok(csv.includes('"x,""y"""'));
  assert.ok(passwordIssues('abc').length >= 3); assert.equal(passwordIssues(generatePassword()).length, 0); assert.equal(fmtNum(1234), '۱٬۲۳۴'.replace('٬', ',')); assert.equal(esc('<a href="x">'), '&lt;a href=&quot;x&quot;&gt;'); assert.ok(isEmail('a@b.co') && !isEmail('a@b'));
});

test('plans match the app\'s approved offers (docs/THREE_TIER_PRICING_APPROVED)', async () => {
  const s = await fresh(); const P = Object.fromEntries(s.db.products.map((p) => [p.id, p.price]));
  assert.equal(P.premium_m, 14.99); assert.equal(P.premium_y, 143.9); assert.equal(P.signature_m, 39.99); assert.equal(P.signature_y, 383.9);
  assert.ok(Math.abs(P.premium_y - P.premium_m * 12 * 0.8) < 0.01); assert.ok(Math.abs(P.signature_y - P.signature_m * 12 * 0.8) < 0.01);
  const a = s.db.settings.ai; assert.deepEqual([a.premiumText, a.premiumImage, a.signatureText, a.signatureImage, a.trialText, a.trialImage], [60, 8, 180, 24, 3, 1]);
  assert.deepEqual(s.db.settings.quotas.free, { clothes: 30, outfits: 10, beauty: 20, recipes: 15, groceryLists: 2, plans: 30 });
  assert.equal(s.db.products.find((p) => p.id === 'childcare_ca').active, false);
  s.db.purchases.forEach((p) => assert.ok(['premium_m', 'premium_y', 'signature_m', 'signature_y'].includes(p.product)));
});
test('parity register: 7 dimensions per feature, validated edits, permission gated', async () => {
  const s = await fresh(); assert.equal(s.db.features.length, 8); s.db.features.forEach((f) => assert.equal(Object.keys(f.controls).length, 7));
  assert.throws(() => s.setFeatureControl('style', 'access', 'blocked', 'short'), /۱۲/); assert.throws(() => s.setFeatureControl('style', 'access', 'bogus', 'a long enough reason'), /نامعتبر/);
  s.setFeatureControl('style', 'access', 'required', 'RBAC server enforcement verified in staging', 'staging_verified'); assert.equal(s.db.features[0].controls.access.state, 'required');
  const v = await asRole(s, 'support'); assert.throws(() => v.setFeatureControl('style', 'access', 'blocked', 'twelve+ characters here'), PermissionError);
});
test('AI global kill switch and quotas need ai.manage; migration upgrades old saved data', async () => {
  const s = await fresh(); s.setSetting('ai.globalKill', true); assert.equal(s.db.settings.ai.globalKill, true);
  const f = await asRole(s, 'finance'); assert.throws(() => f.setSetting('ai.premiumText', 1), PermissionError);
  const m = mem(); const old = await new Store(m).init(); delete old.db.features; old.db.products = [{ id: 'pro_m', name: 'x', price: 1, period: 'month', active: true }]; old.save();
  const up = await new Store(m).init(); assert.equal(up.db.features.length, 8); assert.ok(up.db.products.some((p) => p.id === 'premium_m'));
});
