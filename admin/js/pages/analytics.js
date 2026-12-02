import { fmtNum, fmtMoney, fmtPct, groupBy, sum } from '../core/util.js';
import { pageHead, kpi, lineChart, barList, donut } from '../ui.js';

const CAT = { ai: 'هوش مصنوعی', infra: 'زیرساخت', email: 'ایمیل', voice: 'صوت زنده', store: 'استور', marketing: 'تبلیغات', other: 'سایر' };
export const CAT_LABEL = CAT;

function dashboard({ store: s }) {
  const k = s.kpis(), series = s.series(30);
  const exp = Object.entries(groupBy(s.db.expenses, (e) => e.category)).map(([c, a]) => ({ label: CAT[c] || c, value: sum(a, (e) => e.amount), color: '--c-amber' })).sort((a, b) => b.value - a.value);
  const PL = { free: ['رایگان', '--c-indigo'], trial: ['آزمایشی', '--c-green'], premium: ['پریمیوم', '--c-rose'], signature: ['سیگنچر', '--c-gold'] };
  const plans = Object.entries(PL).map(([p, [label, color]]) => ({ label, value: s.db.users.filter((u) => u.plan === p).length, color }));
  const TH = { rose: ['Rose', '--c-rose'], slate: ['Slate', '--c-indigo'], natural: ['Natural', '--c-green'] };
  const themes = Object.entries(TH).map(([t, [label, color]]) => ({ label, value: s.db.users.filter((u) => u.theme === t).length, color }));
  const countries = Object.entries(groupBy(s.db.users, (u) => u.country)).map(([c, a]) => ({ label: c, value: a.length, color: '--c-blue' })).sort((a, b) => b.value - a.value).slice(0, 6);
  return `${pageHead('داشبورد و آمار', 'نمای کلی ۳۰ روز اخیر')}
  <div class="grid g4" style="margin-bottom:16px">
   ${kpi('درآمد ۳۰ روز', fmtMoney(k.revenue30), `${k.revenueGrowth >= 0 ? '▲' : '▼'} ${fmtPct(Math.abs(k.revenueGrowth))} نسبت به ماه قبل`, k.revenueGrowth >= 0 ? 'good' : 'bad')}
   ${kpi('هزینه ۳۰ روز', fmtMoney(k.expenses30))}${kpi('سود / زیان', fmtMoney(k.profit30), '', k.profit30 >= 0 ? 'good' : 'bad')}${kpi('نرخ تبدیل به پولی', fmtPct(k.conversion), `${fmtNum(k.paying)} کاربر پولی`)}
   ${kpi('کاربران', fmtNum(k.users), `${fmtNum(k.newUsers30)} جدید در ۳۰ روز`)}${kpi('کاربران فعال', fmtNum(k.active))}${kpi('هزینهٔ هوش مصنوعی', fmtMoney(k.aiCost))}${kpi('بازپرداخت‌ها', fmtNum(k.refunds), '', k.refunds > 5 ? 'warn' : '')}</div>
  <div class="grid g-main"><div class="card"><h2>درآمد و هزینه</h2>${lineChart(series, [{ key: 'revenue', label: 'درآمد', color: '--c-green' }, { key: 'expense', label: 'هزینه', color: '--c-rose' }])}</div>
   <div class="card"><h2>توزیع پلن‌ها</h2>${donut(plans)}</div></div>
  <div class="grid g2" style="margin-top:16px"><div class="card"><h2>هزینه به تفکیک دسته</h2>${barList(exp)}</div><div class="card"><h2>کاربران به تفکیک کشور</h2>${barList(countries, { fmt: (v) => fmtNum(v) })}</div></div>
  <div class="card" style="margin-top:16px"><h2>تم انتخابی کاربران</h2>${barList(themes, { fmt: (v) => fmtNum(v) })}</div>`;
}
export default [{ path: 'dashboard', title: 'داشبورد و آمار', icon: '▮', group: 'biz', perm: 'dashboard.view', render: dashboard }];
