import { S } from '../ctx.js';
import { esc, fmtNum, fmtDate, relTime, generatePassword } from '../core/util.js';
import { PERMISSION_GROUPS } from '../core/rbac.js';
import { actions, pageHead, btn, table, statusBadge, badge, openModal, field, confirmBox, toast, guard, rerender } from '../ui.js';

function staff({ store: s }) {
  const R = Object.fromEntries(s.db.roles.map((r) => [r.id, r.name]));
  return `${pageHead('تیم مدیریت', 'ساخت و مدیریت حساب مدیران', s.can('staff.manage') ? btn('+ مدیر جدید', 'st-edit', {}, 'primary') : '')}
  ${table({ id: 'staff', rows: s.db.staff, searchText: (r) => `${r.name} ${r.email}`, cols: [{ key: 'name', label: 'نام' }, { key: 'email', label: 'ایمیل', render: (r) => `<span dir="ltr">${esc(r.email)}</span>` }, { key: 'roleId', label: 'نقش', render: (r) => badge(R[r.roleId] || r.roleId, 'purple'), csv: (r) => R[r.roleId] }, { key: 'status', label: 'وضعیت', render: (r) => statusBadge(r.status, r.status === 'active' ? 'فعال' : 'غیرفعال') }, { key: 'lastLogin', label: 'آخرین ورود', render: (r) => (r.lastLogin ? relTime(r.lastLogin, s.now()) : '—') }],
    rowActions: (r) => (s.can('staff.manage') ? btn('ویرایش', 'st-edit', { id: r.id }, 'sm') + (r.id !== s.session ? btn('حذف', 'st-del', { id: r.id }, 'sm ghost') : '') : '') })}`;
}
actions['st-edit'] = (d) => { const st = S(); const m = st.db.staff.find((x) => x.id === d.id) || {}; const roles = st.db.roles.filter((r) => r.id !== 'owner' || st.role.id === 'owner');
  openModal({ title: m.id ? 'ویرایش مدیر' : 'مدیر جدید', body: field('نام', 'name', { value: m.name, required: true }) + field('ایمیل', 'email', { type: 'email', value: m.email, required: true }) + field('نقش', 'roleId', { options: roles.map((r) => [r.id, r.name]), value: m.roleId || 'viewer' }) + field('وضعیت', 'status', { options: [['active', 'فعال'], ['disabled', 'غیرفعال']], value: m.status || 'active' }) +
  field(m.id ? 'رمز جدید (اختیاری)' : 'رمز اولیه', 'password', { type: 'text', value: m.id ? '' : generatePassword(), hint: 'حداقل ۱۰ کاراکتر با حروف بزرگ/کوچک، عدد و نماد؛ کاربر در اولین ورود باید آن را تغییر دهد.' }),
  onSubmit: async (f) => { await S().saveStaff({ ...f, id: m.id }); toast('ذخیره شد'); } }); };
actions['st-del'] = (d) => confirmBox('حذف مدیر', 'این حساب حذف شود؟', () => { S().deleteStaff(d.id); toast('حذف شد'); });

function roles({ store: s }) {
  const cnt = (id) => s.db.staff.filter((x) => x.roleId === id).length;
  return `${pageHead('نقش‌ها و سطوح دسترسی', 'هر مجوز مستقل قابل تنظیم است؛ نقش مالک ثابت است.', s.can('roles.manage') ? btn('+ نقش جدید', 'role-edit', {}, 'primary') : '')}
  <div class="grid g3">${s.db.roles.map((r) => `<div class="card"><div style="display:flex;justify-content:space-between"><h2>${esc(r.name)}</h2>${r.system ? badge('سیستمی', 'gray') : badge('سفارشی', 'blue')}</div><p class="muted">${esc(r.desc || '—')}</p><p>${r.perms.includes('*') ? 'همهٔ مجوزها' : `${fmtNum(r.perms.length)} مجوز`} · ${fmtNum(cnt(r.id))} مدیر</p>
  ${s.can('roles.manage') && r.id !== 'owner' ? btn('ویرایش', 'role-edit', { id: r.id }, 'sm') + (!r.system ? btn('حذف', 'role-del', { id: r.id }, 'sm ghost') : '') : ''}</div>`).join('')}</div>`;
}
actions['role-edit'] = (d) => { const r = S().db.roles.find((x) => x.id === d.id) || { perms: [] };
  openModal({ title: r.id ? 'ویرایش نقش' : 'نقش جدید', wide: true, body: field('نام نقش', 'name', { value: r.name, required: true }) + field('توضیح', 'desc', { value: r.desc }) + PERMISSION_GROUPS.map((g) => `<fieldset class="perm-group"><legend>${esc(g.label)}</legend><div class="perm-grid">${g.perms.map(([k, l]) => `<label class="check"><input type="checkbox" data-multi="perms" value="${k}" ${r.perms.includes(k) ? 'checked' : ''}> ${esc(l)}</label>`).join('')}</div></fieldset>`).join(''),
  onSubmit: (f) => { S().saveRole({ id: r.id, name: f.name, desc: f.desc, perms: f.perms || [] }); toast('ذخیره شد'); } }); };
actions['role-del'] = (d) => confirmBox('حذف نقش', 'حذف شود؟', () => { S().deleteRole(d.id); toast('حذف شد'); });

function flags({ store: s }) {
  return `${pageHead('فیچرفلگ‌ها', 'کنترل قابلیت‌ها و درصد انتشار تدریجی')}<div class="card">${s.db.flags.map((f) => `<div class="row"><div><b>${esc(f.label)}</b><div class="muted" dir="ltr" style="font-size:.8rem">${f.key}</div></div>
  <div style="display:flex;gap:12px;align-items:center"><label class="muted" style="font-size:.85rem">انتشار <input class="input" style="width:80px;display:inline-block" type="number" min="0" max="100" value="${f.rollout}" data-act-change="flag-rollout" data-key="${f.key}" ${s.can('flags.manage') ? '' : 'disabled'} aria-label="درصد"> ٪</label>
  <label class="switch"><input type="checkbox" data-act-change="flag-toggle" data-key="${f.key}" ${f.enabled ? 'checked' : ''} ${s.can('flags.manage') ? '' : 'disabled'} aria-label="${esc(f.label)}"><span></span></label></div></div>`).join('')}</div>`;
}
actions['flag-toggle'] = guard((d) => { S().upsert('flags', { id: S().db.flags.find((f) => f.key === d.key).id || d.key, key: d.key, enabled: d.value }, 'flags.manage', 'flag'); });
actions['flag-rollout'] = guard((d) => { const v = Math.max(0, Math.min(100, Number(d.value) || 0)); const f = S().db.flags.find((x) => x.key === d.key); S().need('flags.manage'); f.rollout = v; S().log('flag.rollout', 'flag', `${d.key}=${v}`); S().save(); toast('ذخیره شد'); });
// flags have no id field in seed: give them one on first load
export const prepareFlags = (db) => db.flags.forEach((f) => { f.id ||= f.key; });

function ai({ store: s }) {
  const a = s.db.settings.ai, q = s.db.settings.quotas; const ro = s.can('ai.manage') ? '' : 'disabled';
  const num = (path, v, w = 90) => `<input class="input" style="width:${w}px;display:inline-block" type="number" min="0" value="${v}" data-act-change="ai-set" data-path="${path}" ${ro} aria-label="${path}">`;
  const row = (label, k, unit) => `<div class="row"><label>${label}</label><span>${num('ai.' + k, a[k], 110)} ${unit}</span></div>`;
  const rec = [['clothes', 'لباس'], ['outfits', 'ست ذخیره‌شده'], ['beauty', 'محصول زیبایی'], ['recipes', 'دستور پخت'], ['groceryLists', 'لیست خرید'], ['plans', 'برنامه‌ها']];
  return `${pageHead('هوش مصنوعی و سهمیه‌ها', 'مطابق سیاست واحد پلن‌های اپ؛ واحدهای هوش مصنوعی بین همهٔ ابزارها مشترک است.')}
  <div class="card" style="margin-bottom:16px;border-color:${a.globalKill ? 'var(--err)' : 'var(--line)'}"><div class="row" style="border:0"><div><b>کلید قطع اضطراری سراسری</b><br><small class="muted">با روشن شدن، هیچ درخواست هوش مصنوعی به ارائه‌دهنده ارسال نمی‌شود.</small></div>
   <label class="switch"><input type="checkbox" data-act-change="ai-set" data-path="ai.globalKill" data-bool="1" ${a.globalKill ? 'checked' : ''} ${ro} aria-label="kill switch"><span></span></label></div></div>
  <div class="grid g2"><div class="card"><h2>واحدهای هوش مصنوعی (متن / تصویر)</h2>
   <table><thead><tr><th>پلن</th><th>متن</th><th>تصویر</th><th>دوره</th></tr></thead><tbody>
   <tr><td>رایگان</td><td>۰</td><td>۰</td><td>—</td></tr>
   <tr><td>آزمایشی ۷ روزه</td><td>${num('ai.trialText', a.trialText, 70)}</td><td>${num('ai.trialImage', a.trialImage, 70)}</td><td>کل دوره</td></tr>
   <tr><td>پریمیوم</td><td>${num('ai.premiumText', a.premiumText, 70)}</td><td>${num('ai.premiumImage', a.premiumImage, 70)}</td><td>هر ماه</td></tr>
   <tr><td>سیگنچر</td><td>${num('ai.signatureText', a.signatureText, 70)}</td><td>${num('ai.signatureImage', a.signatureImage, 70)}</td><td>هر ماه</td></tr></tbody></table>
   <p class="muted" style="font-size:.82rem">اعداد پیش‌فرض: از سند قیمت‌گذاری اپ. این‌ها پیشنهاد پایلوت‌اند و هنوز فروشگاه یا ارائه‌دهندهٔ AI فعال نیست.</p>
   ${row('سقف هزینهٔ ماهانهٔ هر حساب سیگنچر', 'signatureCeiling', 'CAD')}${row('بودجهٔ ماهانهٔ کل', 'monthlyBudget', 'CAD')}</div>
  <div class="card"><h2>سهمیهٔ رکوردها</h2><table><thead><tr><th></th><th>رایگان</th><th>آزمایشی</th></tr></thead><tbody>${rec.map(([k, l]) => `<tr><td>${l}</td><td>${num('quotas.free.' + k, q.free[k], 70)}</td><td>${num('quotas.trial.' + k, q.trial[k], 70)}</td></tr>`).join('')}</tbody></table>
   <p class="muted" style="font-size:.82rem">پس از تنزل پلن، داده‌های ذخیره‌شده حذف نمی‌شوند؛ فقط ساخت مورد جدید محدود می‌شود.</p>
   <h2 style="margin-top:14px">اتاق و صدا</h2>${row('حداکثر مدت یادداشت صوتی', 'voiceMaxSeconds', 'ثانیه')}${row('حداکثر نفرات اتاق', 'roomMaxPeople', 'نفر')}${row('حداکثر مدت اتاق', 'roomMaxHours', 'ساعت')}</div></div>`;
}
actions['ai-set'] = guard((d) => { if (d.bool) { S().setSetting(d.path, d.value); toast(d.value ? 'کلید قطع فعال شد' : 'کلید قطع غیرفعال شد'); rerender(); return; } const v = Number(d.value); if (!(v >= 0)) throw new Error('عدد نامعتبر'); S().setSetting(d.path, v); toast('ذخیره شد'); });

function settings({ store: s }) {
  const g = s.db.settings.general, sec = s.db.settings.security, b = s.db.settings.brain, p = s.db.settings.priorities, m = s.db.settings.memory; const dis = s.can('settings.manage') ? '' : 'disabled';
  const inp = (path, v, type = 'text') => `<input class="input" type="${type}" value="${esc(v)}" data-act-change="set-val" data-path="${path}" data-type="${type}" ${dis}>`;
  return `${pageHead('تنظیمات', 'تنظیمات عمومی، امنیت و مغز هوش مصنوعی')}
  <div class="grid g2"><div class="card"><h2>عمومی</h2>${[['نام اپ', 'general.appName', g.appName], ['ایمیل پشتیبانی', 'general.supportEmail', g.supportEmail], ['منطقهٔ زمانی', 'general.timezone', g.timezone]].map(([l, p2, v]) => `<div class="field"><label>${l}</label>${inp(p2, v)}</div>`).join('')}
   <div class="row"><span><b>حالت تعمیر</b><br><small class="muted">اپ پیام «در حال به‌روزرسانی» نشان می‌دهد</small></span><label class="switch"><input type="checkbox" data-act-change="set-val" data-path="general.maintenance" data-type="checkbox" ${g.maintenance ? 'checked' : ''} ${dis}><span></span></label></div></div>
  <div class="card"><h2>امنیت</h2><div class="field"><label>مدت نشست (دقیقه)</label>${inp('security.sessionMinutes', sec.sessionMinutes, 'number')}</div><div class="field"><label>حداکثر تلاش ناموفق</label>${inp('security.maxAttempts', sec.maxAttempts, 'number')}</div><div class="field"><label>مدت قفل (دقیقه)</label>${inp('security.lockMinutes', sec.lockMinutes, 'number')}</div></div>
  <div class="card"><h2>مغز هوش مصنوعی</h2><div class="field"><label>حالت اجرا</label><select class="input" data-act-change="set-val" data-path="brain.mode" ${s.can('flags.manage') ? '' : 'disabled'}><option value="approval" ${b.mode === 'approval' ? 'selected' : ''}>همه‌چیز با تأیید انسان</option><option value="auto" ${b.mode === 'auto' ? 'selected' : ''}>خودکار برای کارهای کم‌ریسک</option></select></div><div class="field"><label>ساعت بریف روزانه</label>${inp('brain.briefHour', b.briefHour, 'number')}</div></div>
  <div class="card"><h2>اولویت‌ها و حافظهٔ شرکت</h2>${[['هدف ماه', 'priorities.monthlyGoal', p.monthlyGoal], ['تقویم محتوا', 'priorities.calendar', p.calendar], ['صدای برند', 'memory.voice', m.voice], ['مخاطب', 'memory.audience', m.audience], ['قیمت‌ها', 'memory.prices', m.prices]].map(([l, p2, v]) => `<div class="field"><label>${l}</label>${inp(p2, v)}</div>`).join('')}</div></div>
  ${s.role.id === 'owner' ? `<div class="card" style="margin-top:16px"><h2>داده‌های دمو</h2><p class="muted">بازنشانی تمام داده‌ها به حالت اولیه (فقط حالت دمو).</p>${btn('بازنشانی داده‌ها', 'reset-demo', {}, 'danger')}</div>` : ''}`;
}
actions['set-val'] = guard((d) => { let v = d.value; if (d.type === 'number') { v = Number(v); if (!(v >= 0)) throw new Error('عدد نامعتبر'); } S().setSetting(d.path, v); toast('ذخیره شد'); });
actions['reset-demo'] = () => confirmBox('بازنشانی', 'همهٔ داده‌ها و حساب‌های دمو پاک و از نو ساخته می‌شود.', async () => { await S().reset(); location.hash = ''; }, 'بازنشانی');

function audit({ store: s }) {
  return `${pageHead('گزارش فعالیت‌ها', 'ثبت همهٔ تغییرات مهم')}${table({ id: 'audit', rows: s.db.audit, csvName: 'audit', canExport: s.can('audit.view'), searchText: (r) => `${r.actor} ${r.action} ${r.entity} ${r.detail}`, pageSize: 15, emptyText: 'هنوز فعالیتی ثبت نشده',
    cols: [{ key: 'at', label: 'زمان', render: (r) => fmtDate(r.at, true), csv: (r) => r.at }, { key: 'actor', label: 'کاربر', render: (r) => `<span dir="ltr">${esc(r.actor)}</span>` }, { key: 'action', label: 'عملیات', render: (r) => `<code dir="ltr">${esc(r.action)}</code>` }, { key: 'entity', label: 'مورد' }, { key: 'detail', label: 'جزئیات', render: (r) => `<span dir="ltr">${esc(r.detail)}</span>` }] })}`;
}

function account({ store: s }) {
  const m = s.me;
  return `${pageHead('حساب من', `${m.name} · ${s.role.name}`)}${m.mustChange ? '<div class="demo-note">برای ادامه، رمز عبور را تغییر دهید.</div>' : ''}
  <form class="card" id="pw-form" style="max-width:480px">${field('رمز فعلی', 'old', { type: 'password', required: true })}${field('رمز جدید', 'new', { type: 'password', required: true, hint: 'حداقل ۱۰ کاراکتر، حروف بزرگ و کوچک، عدد و نماد' })}<p class="form-error" id="pw-err" role="alert"></p><button class="btn primary" type="submit" data-act="pw-change">تغییر رمز</button></form>`;
}
actions['pw-change'] = async (d, e) => { e.preventDefault(); const f = document.getElementById('pw-form'); try { await S().changePassword(f.elements.old.value, f.elements.new.value); toast('رمز تغییر کرد'); location.hash = '#/ops'; rerender(); } catch (er) { document.getElementById('pw-err').textContent = er.message; } };
void relTime;

export default [
  { path: 'flags', title: 'فیچرفلگ‌ها', icon: '⚑', group: 'sys', perm: 'flags.manage', render: flags },
  { path: 'ai', title: 'هوش مصنوعی و سهمیه‌ها', icon: '✦', group: 'sys', perm: 'ai.manage', render: ai },
  { path: 'staff', title: 'تیم مدیریت', icon: '☻', group: 'sys', perm: 'staff.view', render: staff },
  { path: 'roles', title: 'نقش‌ها و دسترسی', icon: '⚿', group: 'sys', perm: 'roles.manage', render: roles },
  { path: 'settings', title: 'تنظیمات', icon: '⚙', group: 'sys', perm: 'settings.manage', render: settings },
  { path: 'audit', title: 'گزارش فعالیت‌ها', icon: '☰', group: 'sys', perm: 'audit.view', render: audit },
  { path: 'account', title: 'حساب من', icon: '☺', group: 'sys', render: account },
];
