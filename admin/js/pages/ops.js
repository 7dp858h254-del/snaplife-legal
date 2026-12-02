import { S } from '../ctx.js';
import { esc, fmtNum, relTime, fmtDate } from '../core/util.js';
import { DEPARTMENTS, agentOf, deptOf, AGENTS, TASK_STATUS } from '../core/departments.js';
import { actions, pageHead, btn, empty, statusBadge, openModal, field, confirmBox, toast, guard, badge, rerender } from '../ui.js';

const chips = (a) => `<div class="chips">${a.map((x) => `<span class="chip">${esc(x)}</span>`).join('')}</div>`;

function commandCenter({ store: s }) {
  const k = s.kpis(), st = s.db.settings, ds = Object.fromEntries(s.deptStats().map((d) => [d.id, d]));
  const lines = [`${k.pendingTasks ? '' : ''}گزارش صبح آماده‌ست`, 'ترندهای امروز خلاصه شد', `${fmtNum(k.pendingTasks)} پیش‌نویس منتظر تأیید`, `${fmtNum(k.openReports)} گزارش باز برای بررسی`, `${fmtNum(k.pendingTransfers)} انتقال مالی در انتظار`];
  const dept = (d) => { const x = ds[d.id]; const on = d.agents.filter((a) => st.agents[a.id]?.enabled).length;
    return `<section class="dept tone-${d.tone}"><div class="dept-head"><div><h3>${esc(d.name)}</h3><p>${esc(d.sub)}</p></div><span class="dept-n">${fmtNum(d.n)}</span></div>
    ${d.agents.map((a) => `<a class="agent ${st.agents[a.id]?.enabled ? '' : 'off'}" href="#/dept/${d.id}" data-act="goto" data-to="dept/${d.id}"><span><b>${esc(a.name)}</b><small>${esc(a.sub)}</small></span><span class="ic" aria-hidden="true">${a.icon}</span></a>`).join('')}
    <div class="dept-foot"><span>خروجی: <b>${esc(d.output)}</b></span><a class="queue-pill ${x.pending ? 'hot' : ''}" href="#/queue" data-act="goto" data-to="queue/${d.id}">صف تأیید · ${fmtNum(x.pending)}</a></div><div class="muted" style="font-size:.76rem">${fmtNum(on)} از ${fmtNum(d.agents.length)} عامل فعال</div></section>`; };
  return `${pageHead('مرکز فرمان SnapLife', 'مغز هوش مصنوعی کار را تقسیم می‌کند؛ هر خروجی پیش از اجرا از صف تأیید شما می‌گذرد.', btn('صف تأیید', 'goto', { to: 'queue' }, 'primary'))}
  <div class="os">
    <div class="signals">
      <div class="chip-card"><h3><span>۰۱ · سیگنال‌ها</span></h3>${chips(['ترندها', 'رقبا', 'سؤال کاربران', 'کامنت‌ها'])}</div>
      <div class="chip-card"><h3><span>۰۲ · حافظهٔ شرکت</span></h3>${chips(['پیشنهادها', 'مخاطب: ' + st.memory.audience.slice(0, 18) + '…', 'صدای برند: ' + st.memory.voice.slice(0, 12) + '…', 'قیمت‌ها'])}</div>
      <div class="chip-card"><h3><span>۰۳ · اولویت‌ها</span></h3>${chips(['هدف ماه: ' + st.priorities.monthlyGoal, 'بودجه: ' + fmtNum(st.priorities.budget) + ' CAD', st.priorities.calendar])}</div>
    </div>
    <div class="brain-row">
      <div class="term" aria-label="وضعیت امروز"><div class="dots"><i style="background:#ff5f57"></i><i style="background:#febc2e"></i><i style="background:#28c840"></i></div><div class="cmd">$ snaplife status --today</div>${lines.map((l) => `<div><span class="ok">✓</span> ${esc(l)}</div>`).join('')}</div>
      <div class="brain"><h2>مغز · هوش مصنوعی</h2><p class="muted" style="margin:0">کار را تقسیم می‌کند، بخش‌ها را وصل می‌کند، کیفیت را چک می‌کند.</p>
        <div class="brain-pillars"><div class="pillar"><b>تقسیم کار</b><span>هر کار به نقش درست</span></div><div class="pillar"><b>اتصال بخش‌ها</b><span>جریان اطلاعات</span></div><div class="pillar"><b>کنترل کیفیت</b><span>قبل از تأیید</span></div></div>
        <div class="brain-foot">حالت: ${st.brain.mode === 'approval' ? 'همه‌چیز با تأیید انسان' : 'خودکار برای کارهای کم‌ریسک'} · بریف هر روز ساعت ${fmtNum(st.brain.briefHour)}</div></div>
      <div class="card kb"><div class="db" aria-hidden="true">🗄</div><b>پایگاه دانش</b><span class="muted" style="font-size:.8rem">پیشنهادها · کاربران · کانال‌ها · گزارش‌ها</span></div>
    </div>
    <div class="depts">${DEPARTMENTS.map(dept).join('')}</div>
    <div class="final"><div class="who"><div class="avatar" aria-hidden="true">✔</div><div><h2 style="margin:0">تصمیم و تأیید نهایی · ${esc(s.me.name)}</h2><span class="muted">هیچ خروجی‌ای بدون تأیید انسان اجرا نمی‌شود.</span></div></div>
      <div><b style="font-size:1.6rem">${fmtNum(k.pendingTasks)}</b> <span class="muted">مورد در صف</span> ${btn('بررسی صف', 'goto', { to: 'queue' }, 'primary')}</div></div>
    <div class="datarow"><span class="muted">داده و گزارش:</span>${['محتوا', 'کاربران ' + fmtNum(k.users), 'درآمد ۳۰ روز ' + fmtNum(k.revenue30, 2) + ' CAD', 'اتاق‌های زنده ' + fmtNum(k.liveRooms), 'گزارش کار هوش مصنوعی'].map((x) => `<span class="chip">${esc(x)}</span>`).join('')}</div>
  </div>`;
}

const taskRow = (t, s) => { const a = agentOf(t.agent), d = deptOf(t.dept); const open = t.status === 'pending' || t.status === 'revision';
  return `<div class="task"><div><h4>${esc(t.title)}</h4><p>${esc(d.name)} · ${esc(a.name)} · ${relTime(t.createdAt, s.now())} ${t.priority === 'high' ? badge('فوری', 'red') : ''}</p>${t.note ? `<p>یادداشت: ${esc(t.note)}</p>` : ''}</div>
  <div class="row-actions">${statusBadge(t.status, TASK_STATUS[t.status])}${open ? `${btn('تأیید', 'task-approve', { id: t.id }, 'primary sm')}${btn('اصلاح', 'task-revise', { id: t.id }, 'sm')}${btn('رد', 'task-reject', { id: t.id }, 'sm')}` : ''}${btn('جزئیات', 'task-view', { id: t.id }, 'ghost sm')}</div></div>`; };

let qFilter = { dept: '', status: 'pending' };
function queue({ store: s, params }) {
  if (params[0] && params[0] !== qFilter.dept && DEPARTMENTS.some((d) => d.id === params[0])) qFilter.dept = params[0];
  const rows = s.db.tasks.filter((t) => (!qFilter.dept || t.dept === qFilter.dept) && (!qFilter.status || t.status === qFilter.status)).sort((a, b) => (b.priority === 'high') - (a.priority === 'high') || new Date(b.createdAt) - new Date(a.createdAt));
  return `${pageHead('صف تأیید', 'خروجی عامل‌ها پیش از اجرا اینجا بررسی می‌شود.')}
  <div class="card" style="margin-bottom:14px;display:flex;gap:10px;flex-wrap:wrap">
   <select class="input" style="max-width:220px" data-act-change="q-dept" aria-label="دپارتمان"><option value="">همهٔ دپارتمان‌ها</option>${DEPARTMENTS.map((d) => `<option value="${d.id}" ${qFilter.dept === d.id ? 'selected' : ''}>${esc(d.name)}</option>`).join('')}</select>
   <select class="input" style="max-width:220px" data-act-change="q-status" aria-label="وضعیت"><option value="">همهٔ وضعیت‌ها</option>${Object.entries(TASK_STATUS).map(([k, v]) => `<option value="${k}" ${qFilter.status === k ? 'selected' : ''}>${v}</option>`).join('')}</select></div>
  <div class="card" style="padding:0">${rows.length ? rows.map((t) => taskRow(t, s)).join('') : empty('صف خالی است ✓')}</div>`;
}
function deptPage({ store: s, params }) {
  const d = deptOf(params[0]); if (!d) return empty('دپارتمان یافت نشد');
  const tasks = s.db.tasks.filter((t) => t.dept === d.id).sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
  return `${pageHead(`${d.n}. ${d.name}`, d.sub, btn('وظیفهٔ جدید برای عامل', 'task-new', { dept: d.id }, 'primary'))}
  <div class="grid g3 tone-${d.tone}" style="margin-bottom:18px">${d.agents.map((a) => { const on = s.db.settings.agents[a.id]?.enabled; const n = tasks.filter((t) => t.agent === a.id && t.status === 'pending').length;
    return `<div class="card"><div style="display:flex;justify-content:space-between;gap:8px"><div><b style="color:var(--tone)">${a.icon} ${esc(a.name)}</b><p class="muted" style="margin:0">${esc(a.sub)}</p></div>
    <label class="switch" title="فعال/غیرفعال"><input type="checkbox" data-act-change="agent-toggle" data-id="${a.id}" ${on ? 'checked' : ''} ${s.can('flags.manage') ? '' : 'disabled'} aria-label="${esc(a.name)}"><span></span></label></div><p style="margin:10px 0 0">${fmtNum(n)} مورد در صف</p></div>`; }).join('')}</div>
  <h2>وظایف این دپارتمان</h2><div class="card" style="padding:0">${tasks.length ? tasks.map((t) => taskRow(t, s)).join('') : empty('هنوز وظیفه‌ای نیست')}</div>`;
}

actions.goto = (d) => { location.hash = `#/${d.to}`; };
actions['q-dept'] = (d) => { qFilter.dept = d.value; location.hash = '#/queue'; rerender(); };
actions['q-status'] = (d) => { qFilter.status = d.value; rerender(); };
actions['agent-toggle'] = guard((d) => { S().setSetting(`agents.${d.id}.enabled`, d.value); toast(d.value ? 'عامل فعال شد' : 'عامل غیرفعال شد'); rerender(); });
actions['task-approve'] = guard((d) => { S().decideTask(d.id, 'approve'); toast('تأیید شد'); rerender(); });
const noteModal = (title, id, decision, req) => openModal({ title, body: field(req ? 'دلیل (الزامی)' : 'یادداشت برای عامل', 'note', { type: 'textarea', required: req }), submitLabel: 'ثبت', danger: decision === 'reject', onSubmit: (f) => { S().decideTask(id, decision, f.note || ''); toast('ثبت شد'); } });
actions['task-reject'] = (d) => noteModal('رد کردن', d.id, 'reject', true);
actions['task-revise'] = (d) => noteModal('درخواست اصلاح', d.id, 'revise', false);
actions['task-view'] = (d) => { const t = S().db.tasks.find((x) => x.id === d.id); openModal({ title: t.title, body: `<p>${esc(t.summary)}</p><p class="muted">ایجاد: ${fmtDate(t.createdAt, true)}${t.decidedAt ? ` · تصمیم: ${fmtDate(t.decidedAt, true)}` : ''}</p>${t.note ? `<p>یادداشت: ${esc(t.note)}</p>` : ''}` }); };
actions['task-new'] = (d) => { const dep = deptOf(d.dept); openModal({ title: `وظیفهٔ جدید · ${dep.name}`, body: field('عامل', 'agent', { options: dep.agents.map((a) => [a.id, a.name]) }) + field('عنوان', 'title', { required: true }) + field('توضیح', 'summary', { type: 'textarea' }) + field('اولویت', 'priority', { options: [['normal', 'عادی'], ['high', 'فوری'], ['low', 'کم']] }),
  onSubmit: (f) => { if (!f.title?.trim()) throw new Error('عنوان الزامی است'); S().queueTask(f.agent, f.title.trim(), f.summary, f.priority); toast('به صف اضافه شد'); } }); };

const DIM = { configuration: 'پیکربندی', access: 'دسترسی', quota: 'سهمیه', telemetryCost: 'هزینه و سنجش', support: 'پشتیبانی', privacyStorage: 'حریم و ذخیره', securityAudit: 'امنیت و ممیزی' };
const PS = { required: ['لازم', 'amber'], blocked: ['مسدود', 'red'], not_applicable: ['نامرتبط', 'gray'] };
const STAGE = { research: 'پژوهش', prototype: 'نمونهٔ اولیه', staging_verified: 'تأییدشده در استیجینگ', production_verified: 'تأییدشده در تولید' };
function parity({ store: s }) {
  const rows = s.db.features; const cnt = (st) => rows.reduce((t, f) => t + Object.values(f.controls).filter((c) => c.state === st).length, 0);
  return `${pageHead('هم‌خوانی با اپ', 'هر قابلیت اپ باید در پنل کنترل، پشتیبانی و ممیزی داشته باشد. این جدول با قرارداد admin-console/parity-contract.mjs در اپ هم‌خوان است.')}
  <div class="grid g3" style="margin-bottom:16px"><div class="card kpi"><div class="kpi-label">کنترل‌های لازم</div><div class="kpi-value">${fmtNum(cnt('required'))}</div></div><div class="card kpi bad"><div class="kpi-label">کنترل‌های مسدود</div><div class="kpi-value">${fmtNum(cnt('blocked'))}</div><div class="kpi-foot">برای آماده‌شدن تولید باید صفر شوند</div></div><div class="card kpi"><div class="kpi-label">قابلیت‌ها</div><div class="kpi-value">${fmtNum(rows.length)}</div></div></div>
  <div class="card table-card"><div class="table-wrap"><table><thead><tr><th>قابلیت</th><th>مرحله</th>${Object.values(DIM).map((d) => `<th>${d}</th>`).join('')}</tr></thead><tbody>${rows.map((f) => `<tr><td><b>${esc(f.name)}</b><br><small class="muted" dir="ltr">${esc(f.source)}</small></td><td>${s.can('flags.manage') ? btn(STAGE[f.stage], 'par-stage', { id: f.id }, 'sm ghost') : esc(STAGE[f.stage])}</td>
  ${Object.keys(DIM).map((d) => { const c = f.controls[d]; return `<td title="${esc(c.reason)}">${s.can('flags.manage') ? `<button class="btn sm ghost" data-act="par-edit" data-id="${f.id}" data-dim="${d}">${badge(PS[c.state][0], PS[c.state][1])}</button>` : badge(PS[c.state][0], PS[c.state][1])}</td>`; }).join('')}</tr>`).join('')}</tbody></table></div></div>`;
}
actions['par-edit'] = (d) => { const f = S().db.features.find((x) => x.id === d.id); const c = f.controls[d.dim]; openModal({ title: `${f.name} · ${DIM[d.dim]}`, body: field('وضعیت', 'state', { options: [['required', 'لازم'], ['blocked', 'مسدود'], ['not_applicable', 'نامرتبط']], value: c.state }) + field('دلیل', 'reason', { type: 'textarea', value: c.reason, hint: 'حداقل ۱۲ کاراکتر' }), onSubmit: (v) => { S().setFeatureControl(d.id, d.dim, v.state, v.reason); toast('ذخیره شد'); } }); };
actions['par-stage'] = (d) => { const f = S().db.features.find((x) => x.id === d.id); openModal({ title: `${f.name} · مرحله`, body: field('مرحله', 'stage', { options: Object.entries(STAGE), value: f.stage }), onSubmit: (v) => { S().setFeatureControl(d.id, null, null, null, v.stage); toast('ذخیره شد'); } }); };
void AGENTS; void confirmBox;

export default [
  { path: 'ops', title: 'مرکز فرمان', icon: '◎', group: 'ops', render: commandCenter },
  { path: 'queue', title: 'صف تأیید', icon: '✔', group: 'ops', render: queue },
  { path: 'parity', title: 'هم‌خوانی با اپ', icon: '⇋', group: 'ops', perm: 'dashboard.view', render: parity },
  { path: 'dept', title: 'دپارتمان', icon: '▦', group: 'ops', nav: false, render: deptPage },
];
