import { S } from '../ctx.js';
import { esc, fmtNum, fmtMoney, fmtDate, relTime, isEmail } from '../core/util.js';
import { actions, pageHead, btn, table, kpi, statusBadge, badge, openModal, field, confirmBox, toast, guard, rerender, empty } from '../ui.js';

const PLAN = { free: 'رایگان', trial: 'آزمایشی ۷ روزه', premium: 'پریمیوم', signature: 'سیگنچر' };
function users({ store: s }) {
  return `${pageHead('کاربران اپ', 'مدیریت حساب‌ها، پلن‌ها و تعلیق', s.can('users.manage') ? btn('+ کاربر', 'user-edit', {}, 'primary') : '')}
  ${table({ id: 'users', rows: s.db.users, csvName: 'users', canExport: s.can('users.export'), searchText: (u) => `${u.name} ${u.email} ${u.country} ${u.id}`, pageSize: 12,
    cols: [{ key: 'name', label: 'نام' }, { key: 'email', label: 'ایمیل', render: (u) => `<span dir="ltr">${esc(u.email)}</span>` }, { key: 'country', label: 'کشور' }, { key: 'plan', label: 'پلن', render: (u) => badge(PLAN[u.plan], u.plan === 'free' ? 'gray' : u.plan === 'trial' ? 'green' : 'purple'), csv: (u) => PLAN[u.plan] }, { key: 'status', label: 'وضعیت', render: (u) => statusBadge(u.status, u.status === 'active' ? 'فعال' : 'تعلیق'), csv: (u) => u.status }, { key: 'theme', label: 'تم' }, { key: 'aiCost', label: 'هزینه AI', render: (u) => fmtMoney(u.aiCost) }, { key: 'lastActive', label: 'آخرین فعالیت', render: (u) => relTime(u.lastActive, s.now()), csv: (u) => u.lastActive }],
    rowActions: (u) => (s.can('users.manage') ? btn('ویرایش', 'user-edit', { id: u.id }, 'sm') + btn(u.status === 'active' ? 'تعلیق' : 'فعال‌سازی', 'user-toggle', { id: u.id }, 'sm ghost') : '') + (s.can('users.delete') ? btn('حذف', 'user-del', { id: u.id }, 'sm ghost') : '') })}`;
}
actions['user-edit'] = (d) => { const u = S().db.users.find((x) => x.id === d.id) || {}; openModal({ title: u.id ? 'ویرایش کاربر' : 'کاربر جدید', body: field('نام', 'name', { value: u.name, required: true }) + field('ایمیل', 'email', { type: 'email', value: u.email, required: true }) + field('کشور (کد ۲حرفی)', 'country', { value: u.country || 'CA' }) + field('پلن', 'plan', { options: Object.entries(PLAN), value: u.plan || 'free' }) + field('یادداشت داخلی', 'notes', { type: 'textarea', value: u.notes }),
  onSubmit: (f) => { if (!f.name?.trim()) throw new Error('نام الزامی است'); if (!isEmail(f.email)) throw new Error('ایمیل نامعتبر است'); if (S().db.users.some((x) => x.id !== u.id && x.email.toLowerCase() === f.email.toLowerCase())) throw new Error('این ایمیل قبلاً ثبت شده'); S().upsert('users', { id: u.id, name: f.name.trim(), email: f.email.trim(), country: (f.country || 'CA').toUpperCase().slice(0, 2), plan: f.plan, notes: f.notes || '', ...(u.id ? {} : { status: 'active', aiCost: 0, lastActive: new Date(S().now()).toISOString() }) }, 'users.manage', 'user'); toast('ذخیره شد'); } }); };
actions['user-toggle'] = guard((d) => { const u = S().db.users.find((x) => x.id === d.id); S().setUserStatus(d.id, u.status === 'active' ? 'suspended' : 'active'); toast('وضعیت تغییر کرد'); rerender(); });
actions['user-del'] = (d) => confirmBox('حذف کاربر', 'کاربر و سوابق خریدش از پنل حذف می‌شود. این عمل بازگشت‌پذیر نیست.', () => { S().remove('users', d.id, 'users.delete', 'user'); toast('حذف شد'); });

const AT = { banner: 'بنر', theme: 'تم', splash: 'اسپلش', icon: 'آیکن' };
const colorOk = (c) => /^#[0-9a-fA-F]{6}$/.test(c || '');
function assets({ store: s }) {
  return `${pageHead('گرافیک و ظاهر اپ', 'بنرها، تم‌ها و صفحهٔ ورود', s.can('assets.manage') ? btn('+ گرافیک جدید', 'as-edit', {}, 'primary') : '')}
  <div class="grid g4">${s.db.assets.map((a) => `<div class="card"><div class="swatch" style="background:linear-gradient(135deg,${colorOk(a.c1) ? a.c1 : '#888'},${colorOk(a.c2) ? a.c2 : '#ccc'})">${esc(a.name)}</div><div style="display:flex;justify-content:space-between;align-items:center"><span>${badge(AT[a.type] || a.type, 'blue')} <span class="muted" style="font-size:.8rem">${esc(a.placement)}</span></span>
  <label class="switch"><input type="checkbox" data-act-change="as-toggle" data-id="${a.id}" ${a.active ? 'checked' : ''} ${s.can('assets.manage') ? '' : 'disabled'} aria-label="فعال"><span></span></label></div>${s.can('assets.manage') ? `<div style="margin-top:10px">${btn('ویرایش', 'as-edit', { id: a.id }, 'sm')}${btn('حذف', 'as-del', { id: a.id }, 'sm ghost')}</div>` : ''}</div>`).join('') || empty('گرافیکی ثبت نشده')}</div>`;
}
actions['as-toggle'] = guard((d) => { S().upsert('assets', { id: d.id, active: d.value }, 'assets.manage', 'asset'); toast('ذخیره شد'); rerender(); });
actions['as-edit'] = (d) => { const a = S().db.assets.find((x) => x.id === d.id) || {}; openModal({ title: a.id ? 'ویرایش گرافیک' : 'گرافیک جدید', body: field('نام', 'name', { value: a.name, required: true }) + field('نوع', 'type', { options: Object.entries(AT), value: a.type || 'banner' }) + field('محل نمایش', 'placement', { value: a.placement }) + field('رنگ اول', 'c1', { type: 'color', value: a.c1 || '#85314f' }) + field('رنگ دوم', 'c2', { type: 'color', value: a.c2 || '#d98aa6' }) + field('فعال', 'active', { type: 'checkbox', value: a.id ? a.active : true }),
  onSubmit: (f) => { if (!f.name?.trim()) throw new Error('نام الزامی است'); if (!colorOk(f.c1) || !colorOk(f.c2)) throw new Error('رنگ نامعتبر است'); S().upsert('assets', { id: a.id, name: f.name.trim(), type: f.type, placement: f.placement || '', c1: f.c1, c2: f.c2, active: f.active }, 'assets.manage', 'asset'); toast('ذخیره شد'); } }); };
actions['as-del'] = (d) => confirmBox('حذف گرافیک', 'حذف شود؟', () => { S().remove('assets', d.id, 'assets.manage', 'asset'); toast('حذف شد'); });

const AUD = { all: 'همه', free: 'رایگان', paid: 'پولی' };
function announcements({ store: s }) {
  return `${pageHead('اعلان‌ها', 'پیام درون‌برنامه و پوش', s.can('announcements.manage') ? btn('+ اعلان', 'an-edit', {}, 'primary') : '')}
  ${table({ id: 'ann', rows: s.db.announcements, searchText: (r) => `${r.title} ${r.body}`, cols: [{ key: 'title', label: 'عنوان' }, { key: 'audience', label: 'مخاطب', render: (r) => AUD[r.audience] }, { key: 'status', label: 'وضعیت', render: (r) => statusBadge(r.status, r.status === 'sent' ? 'ارسال‌شده' : 'پیش‌نویس') }, { key: 'at', label: 'زمان', render: (r) => fmtDate(r.at, true) }],
    rowActions: (r) => (s.can('announcements.manage') ? (r.status === 'draft' ? btn('ارسال', 'an-send', { id: r.id }, 'primary sm') + btn('ویرایش', 'an-edit', { id: r.id }, 'sm') : '') + btn('حذف', 'an-del', { id: r.id }, 'sm ghost') : '') })}`;
}
actions['an-edit'] = (d) => { const a = S().db.announcements.find((x) => x.id === d.id) || {}; openModal({ title: a.id ? 'ویرایش اعلان' : 'اعلان جدید', body: field('عنوان', 'title', { value: a.title, required: true }) + field('متن', 'body', { type: 'textarea', value: a.body }) + field('مخاطب', 'audience', { options: Object.entries(AUD), value: a.audience || 'all' }),
  onSubmit: (f) => { if (!f.title?.trim()) throw new Error('عنوان الزامی است'); S().upsert('announcements', { id: a.id, title: f.title.trim(), body: f.body || '', audience: f.audience, ...(a.id ? {} : { status: 'draft', at: new Date(S().now()).toISOString() }) }, 'announcements.manage', 'announcement'); toast('ذخیره شد'); } }); };
actions['an-send'] = (d) => confirmBox('ارسال اعلان', 'اعلان برای مخاطبان ارسال شود؟', () => { S().upsert('announcements', { id: d.id, status: 'sent', at: new Date(S().now()).toISOString() }, 'announcements.manage', 'announcement'); toast('ارسال شد'); }, 'ارسال', false);
actions['an-del'] = (d) => confirmBox('حذف اعلان', 'حذف شود؟', () => { S().remove('announcements', d.id, 'announcements.manage', 'announcement'); toast('حذف شد'); });

function rooms({ store: s }) {
  const u = Object.fromEntries(s.db.users.map((x) => [x.id, x.name])); const rows = s.db.rooms.map((r) => ({ ...r, owner: u[r.ownerId] || '—' })); const max = s.db.settings.ai.roomMaxPeople;
  return `${pageHead('اتاق‌های صوتی', `هر اتاق تا ${fmtNum(max)} نفر و ${fmtNum(s.db.settings.ai.roomMaxHours)} ساعت`)}
  <div class="grid g3" style="margin-bottom:16px">${kpi('زنده', fmtNum(rows.filter((r) => r.status === 'live').length))}${kpi('کل اتاق‌ها', fmtNum(rows.length))}${kpi('شرکت‌کنندهٔ فعلی', fmtNum(rows.filter((r) => r.status === 'live').reduce((t, r) => t + r.participants, 0)))}</div>
  ${table({ id: 'rooms', rows, searchText: (r) => `${r.name} ${r.owner}`, cols: [{ key: 'name', label: 'اتاق' }, { key: 'owner', label: 'سازنده' }, { key: 'participants', label: 'نفرات' }, { key: 'status', label: 'وضعیت', render: (r) => statusBadge(r.status, r.status === 'live' ? 'زنده' : 'پایان‌یافته') }, { key: 'createdAt', label: 'شروع', render: (r) => relTime(r.createdAt, s.now()), csv: (r) => r.createdAt }],
    rowActions: (r) => (r.status === 'live' && s.can('rooms.manage') ? btn('بستن اتاق', 'room-close', { id: r.id }, 'sm') : '') })}`;
}
actions['room-close'] = (d) => confirmBox('بستن اتاق', 'اتاق برای همه بسته می‌شود.', () => { S().upsert('rooms', { id: d.id, status: 'ended' }, 'rooms.manage', 'room'); toast('بسته شد'); }, 'بستن');

function reports({ store: s }) {
  const KIND = { room: 'اتاق', user: 'کاربر' };
  return `${pageHead('گزارش‌ها و نظارت', 'گزارش‌های کاربران دربارهٔ محتوا و رفتار')}
  ${table({ id: 'reports', rows: s.db.reports, searchText: (r) => `${r.reason} ${r.target}`, cols: [{ key: 'kind', label: 'نوع', render: (r) => KIND[r.kind] }, { key: 'target', label: 'هدف' }, { key: 'reason', label: 'دلیل' }, { key: 'status', label: 'وضعیت', render: (r) => statusBadge(r.status, r.status === 'open' ? 'باز' : 'بسته‌شده') }, { key: 'createdAt', label: 'زمان', render: (r) => relTime(r.createdAt, s.now()) }],
    rowActions: (r) => (r.status === 'open' && s.can('moderation.manage') ? btn('بستن گزارش', 'rep-close', { id: r.id }, 'sm') + (r.kind === 'user' && s.can('users.manage') ? btn('تعلیق کاربر', 'rep-susp', { id: r.id }, 'sm ghost') : '') : '') })}`;
}
actions['rep-close'] = guard((d) => { S().upsert('reports', { id: d.id, status: 'resolved' }, 'moderation.manage', 'report'); toast('بسته شد'); rerender(); });
actions['rep-susp'] = (d) => { const r = S().db.reports.find((x) => x.id === d.id); confirmBox('تعلیق کاربر', `کاربر ${r.target} تعلیق و گزارش بسته شود؟`, () => { S().setUserStatus(r.target, 'suspended'); S().upsert('reports', { id: r.id, status: 'resolved' }, 'moderation.manage', 'report'); toast('انجام شد'); }, 'تعلیق'); };

export default [
  { path: 'users', title: 'کاربران اپ', icon: '☺', group: 'biz', perm: 'users.view', render: users },
  { path: 'rooms', title: 'اتاق‌های صوتی', icon: '☊', group: 'biz', perm: 'rooms.view', render: rooms },
  { path: 'reports', title: 'گزارش‌ها و نظارت', icon: '⚑', group: 'biz', perm: 'moderation.manage', render: reports },
  { path: 'assets', title: 'گرافیک و ظاهر', icon: '◐', group: 'content', perm: 'assets.manage', render: assets },
  { path: 'announcements', title: 'اعلان‌ها', icon: '✉', group: 'content', perm: 'announcements.manage', render: announcements },
];
