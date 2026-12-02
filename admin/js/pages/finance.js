import { S } from '../ctx.js';
import { esc, fmtNum, fmtMoney, fmtDate, sum } from '../core/util.js';
import { actions, pageHead, btn, table, kpi, statusBadge, openModal, field, confirmBox, toast, guard, rerender, badge } from '../ui.js';
import { CAT_LABEL } from './analytics.js';

const STORE = { apple: 'اپل', google: 'گوگل‌پلی' }, PERIOD = { month: 'ماهانه', year: 'سالانه', once: 'یک‌بار' };
const ST = { paid: 'پرداخت‌شده', refunded: 'بازپرداخت', failed: 'ناموفق' }, TT = { payout: 'برداشت', transfer: 'انتقال', refund: 'بازپرداخت' }, TS = { pending: 'در انتظار', approved: 'تأییدشده', rejected: 'ردشده', completed: 'انجام‌شده' };

function purchases({ store: s }) {
  const u = Object.fromEntries(s.db.users.map((x) => [x.id, x])); const pr = Object.fromEntries(s.db.products.map((x) => [x.id, x]));
  const rows = s.db.purchases.map((p) => ({ ...p, user: u[p.userId]?.name || '—', pname: pr[p.product]?.name || p.product })).sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
  const paid = rows.filter((r) => r.status === 'paid');
  return `${pageHead('خریدها', 'اشتراک‌ها و خریدهای درون‌برنامه‌ای')}
  <div class="grid g4" style="margin-bottom:16px">${kpi('جمع پرداخت‌شده', fmtMoney(sum(paid, (r) => r.amount)))}${kpi('تعداد خرید', fmtNum(paid.length))}${kpi('میانگین سبد', fmtMoney(paid.length ? sum(paid, (r) => r.amount) / paid.length : 0))}${kpi('بازپرداخت', fmtNum(rows.filter((r) => r.status === 'refunded').length))}</div>
  ${table({ id: 'purchases', rows, csvName: 'purchases', canExport: s.can('finance.export'), searchText: (r) => `${r.user} ${r.pname} ${r.id} ${r.store}`,
    cols: [{ key: 'id', label: 'شناسه' }, { key: 'user', label: 'کاربر' }, { key: 'pname', label: 'محصول' }, { key: 'amount', label: 'مبلغ', render: (r) => fmtMoney(r.amount) }, { key: 'store', label: 'فروشگاه', render: (r) => STORE[r.store] }, { key: 'status', label: 'وضعیت', render: (r) => statusBadge(r.status, ST[r.status]), csv: (r) => ST[r.status] }, { key: 'createdAt', label: 'تاریخ', render: (r) => fmtDate(r.createdAt, true), csv: (r) => r.createdAt }],
    rowActions: (r) => (r.status === 'paid' && s.can('purchases.refund') ? btn('بازپرداخت', 'p-refund', { id: r.id }, 'sm') : '') })}`;
}
actions['p-refund'] = (d) => confirmBox('بازپرداخت خرید', 'این خرید بازپرداخت شود؟ این عمل در گزارش فعالیت ثبت می‌شود.', () => { S().refund(d.id); toast('بازپرداخت شد'); }, 'بازپرداخت');

function products({ store: s }) {
  return `${pageHead('پلن‌ها و قیمت‌ها', '', s.can('products.manage') ? btn('+ محصول', 'prod-edit', {}, 'primary') : '')}
  ${table({ id: 'products', rows: s.db.products, searchText: (r) => r.name, cols: [{ key: 'name', label: 'نام' }, { key: 'price', label: 'قیمت', render: (r) => fmtMoney(r.price) }, { key: 'period', label: 'دوره', render: (r) => PERIOD[r.period] }, { key: 'active', label: 'وضعیت', render: (r) => statusBadge(r.active ? 'active' : 'inactive', r.active ? 'فعال' : 'غیرفعال'), noCsv: true }],
    rowActions: (r) => (s.can('products.manage') ? btn('ویرایش', 'prod-edit', { id: r.id }, 'sm') : '') })}`;
}
actions['prod-edit'] = (d) => { const p = S().db.products.find((x) => x.id === d.id) || {}; openModal({ title: p.id ? 'ویرایش محصول' : 'محصول جدید', body: field('نام', 'name', { value: p.name, required: true }) + field('قیمت (CAD)', 'price', { type: 'number', value: p.price ?? '', min: 0, step: '0.01' }) + field('دوره', 'period', { options: Object.entries(PERIOD), value: p.period || 'month' }) + field('فعال', 'active', { type: 'checkbox', value: p.id ? p.active : true }),
  onSubmit: (f) => { if (!f.name?.trim()) throw new Error('نام الزامی است'); if (!(f.price >= 0) || f.price === '') throw new Error('قیمت نامعتبر است'); S().upsert('products', { id: p.id, name: f.name.trim(), price: f.price, period: f.period, active: f.active }, 'products.manage', 'product'); toast('ذخیره شد'); } }); };

function expenses({ store: s }) {
  const rows = [...s.db.expenses].sort((a, b) => new Date(b.date) - new Date(a.date)); const m = s.kpis();
  return `${pageHead('هزینه‌ها', 'هزینه‌های عملیاتی، زیرساخت و تبلیغات', s.can('expenses.manage') ? btn('+ ثبت هزینه', 'exp-edit', {}, 'primary') : '')}
  <div class="grid g3" style="margin-bottom:16px">${kpi('هزینه ۳۰ روز', fmtMoney(m.expenses30))}${kpi('جمع کل ثبت‌شده', fmtMoney(sum(rows, (e) => e.amount)))}${kpi('هزینه‌های تکرارشونده', fmtNum(rows.filter((e) => e.recurring).length))}</div>
  ${table({ id: 'expenses', rows, csvName: 'expenses', canExport: s.can('finance.export'), searchText: (r) => `${r.vendor} ${r.note} ${CAT_LABEL[r.category]}`, cols: [{ key: 'vendor', label: 'تأمین‌کننده' }, { key: 'category', label: 'دسته', render: (r) => CAT_LABEL[r.category] || r.category, csv: (r) => CAT_LABEL[r.category] }, { key: 'note', label: 'توضیح' }, { key: 'amount', label: 'مبلغ', render: (r) => fmtMoney(r.amount) }, { key: 'recurring', label: 'تکرار', render: (r) => (r.recurring ? badge('ماهانه', 'blue') : '—'), csv: (r) => (r.recurring ? 'yes' : 'no') }, { key: 'date', label: 'تاریخ', render: (r) => fmtDate(r.date), csv: (r) => r.date }],
    rowActions: (r) => (s.can('expenses.manage') ? btn('ویرایش', 'exp-edit', { id: r.id }, 'sm') + btn('حذف', 'exp-del', { id: r.id }, 'sm ghost') : '') })}`;
}
actions['exp-edit'] = (d) => { const e = S().db.expenses.find((x) => x.id === d.id) || {}; openModal({ title: e.id ? 'ویرایش هزینه' : 'ثبت هزینه', body: field('تأمین‌کننده', 'vendor', { value: e.vendor, required: true }) + field('دسته', 'category', { options: Object.entries(CAT_LABEL), value: e.category || 'other' }) + field('مبلغ (CAD)', 'amount', { type: 'number', value: e.amount ?? '', min: 0, step: '0.01' }) + field('توضیح', 'note', { value: e.note }) + field('تاریخ', 'date', { type: 'date', value: (e.date || new Date(S().now()).toISOString()).slice(0, 10) }) + field('هزینهٔ تکرارشونده ماهانه', 'recurring', { type: 'checkbox', value: e.recurring }),
  onSubmit: (f) => { if (!f.vendor?.trim()) throw new Error('تأمین‌کننده الزامی است'); if (!(f.amount > 0)) throw new Error('مبلغ باید بیشتر از صفر باشد'); if (!f.date) throw new Error('تاریخ الزامی است'); S().upsert('expenses', { id: e.id, vendor: f.vendor.trim(), category: f.category, amount: f.amount, note: f.note || '', date: new Date(f.date).toISOString(), recurring: f.recurring, currency: 'CAD' }, 'expenses.manage', 'expense'); toast('ذخیره شد'); } }); };
actions['exp-del'] = (d) => confirmBox('حذف هزینه', 'این هزینه حذف شود؟', () => { S().remove('expenses', d.id, 'expenses.manage', 'expense'); toast('حذف شد'); });

function transfers({ store: s }) {
  const rows = [...s.db.transfers].sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt)); const pend = rows.filter((r) => r.status === 'pending');
  return `${pageHead('انتقال‌ها', 'برداشت درآمد، انتقال بودجه و بازپرداخت دستی با گردش تأیید', s.can('transfers.create') ? btn('+ درخواست انتقال', 'tr-new', {}, 'primary') : '')}
  <div class="grid g3" style="margin-bottom:16px">${kpi('در انتظار تأیید', fmtNum(pend.length), fmtMoney(sum(pend, (r) => r.amount)), pend.length ? 'warn' : '')}${kpi('تأییدشده', fmtNum(rows.filter((r) => r.status === 'approved').length))}${kpi('انجام‌شده', fmtNum(rows.filter((r) => r.status === 'completed').length))}</div>
  ${table({ id: 'transfers', rows, csvName: 'transfers', canExport: s.can('finance.export'), searchText: (r) => `${r.title} ${r.from} ${r.to}`, cols: [{ key: 'title', label: 'عنوان' }, { key: 'type', label: 'نوع', render: (r) => TT[r.type], csv: (r) => TT[r.type] }, { key: 'from', label: 'از' }, { key: 'to', label: 'به' }, { key: 'amount', label: 'مبلغ', render: (r) => fmtMoney(r.amount) }, { key: 'status', label: 'وضعیت', render: (r) => statusBadge(r.status, TS[r.status]), csv: (r) => TS[r.status] }, { key: 'createdAt', label: 'تاریخ', render: (r) => fmtDate(r.createdAt), csv: (r) => r.createdAt }],
    rowActions: (r) => (s.can('transfers.approve') ? (r.status === 'pending' ? btn('تأیید', 'tr-approve', { id: r.id }, 'primary sm') + btn('رد', 'tr-reject', { id: r.id }, 'sm') : r.status === 'approved' ? btn('ثبت انجام', 'tr-done', { id: r.id }, 'sm') : '') : '') })}`;
}
actions['tr-new'] = () => openModal({ title: 'درخواست انتقال', body: field('عنوان', 'title', { required: true }) + field('نوع', 'type', { options: Object.entries(TT) }) + field('از', 'from', { required: true }) + field('به', 'to', { required: true }) + field('مبلغ (CAD)', 'amount', { type: 'number', min: 0, step: '0.01' }) + field('یادداشت', 'note', { type: 'textarea' }), onSubmit: (f) => { S().createTransfer(f); toast('درخواست ثبت شد'); } });
actions['tr-approve'] = guard((d) => { S().decideTransfer(d.id, 'approve'); toast('تأیید شد'); rerender(); });
actions['tr-reject'] = (d) => openModal({ title: 'رد انتقال', danger: true, submitLabel: 'رد', body: field('دلیل', 'note', { type: 'textarea', required: true }), onSubmit: (f) => { if (!f.note?.trim()) throw new Error('دلیل الزامی است'); S().decideTransfer(d.id, 'reject', f.note); toast('رد شد'); } });
actions['tr-done'] = guard((d) => { S().completeTransfer(d.id); toast('ثبت شد'); rerender(); });
void esc;

export default [
  { path: 'purchases', title: 'خریدها', icon: '＄', group: 'fin', perm: 'purchases.view', render: purchases },
  { path: 'products', title: 'پلن‌ها و قیمت‌ها', icon: '◈', group: 'fin', perm: 'purchases.view', render: products },
  { path: 'expenses', title: 'هزینه‌ها', icon: '▤', group: 'fin', perm: 'expenses.view', render: expenses },
  { path: 'transfers', title: 'انتقال‌ها', icon: '⇄', group: 'fin', perm: 'transfers.view', render: transfers },
];
