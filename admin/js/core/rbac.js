// Role-based access control. Permissions are grouped for the role editor UI.
export const PERMISSION_GROUPS = [
  { id: 'general', label: 'عمومی', perms: [['dashboard.view', 'مشاهده داشبورد'], ['audit.view', 'مشاهده گزارش فعالیت‌ها']] },
  { id: 'users', label: 'کاربران اپ', perms: [['users.view', 'مشاهده کاربران'], ['users.manage', 'ویرایش / تعلیق کاربران'], ['users.delete', 'حذف کاربران'], ['users.export', 'خروجی CSV کاربران']] },
  { id: 'finance', label: 'مالی', perms: [['purchases.view', 'مشاهده خریدها'], ['purchases.refund', 'بازپرداخت خرید'], ['products.manage', 'مدیریت پلن‌ها و قیمت‌ها'], ['expenses.view', 'مشاهده هزینه‌ها'], ['expenses.manage', 'ثبت / ویرایش هزینه‌ها'], ['transfers.view', 'مشاهده انتقال‌ها'], ['transfers.create', 'ثبت درخواست انتقال'], ['transfers.approve', 'تأیید / رد انتقال'], ['finance.export', 'خروجی گزارش مالی']] },
  { id: 'content', label: 'محتوا و گرافیک', perms: [['assets.manage', 'مدیریت گرافیک و بنرها'], ['announcements.manage', 'مدیریت اعلان‌ها'], ['rooms.view', 'مشاهده اتاق‌های صوتی'], ['rooms.manage', 'بستن اتاق‌ها'], ['moderation.manage', 'رسیدگی به گزارش‌ها']] },
  { id: 'system', label: 'سیستم', perms: [['flags.manage', 'مدیریت فیچرفلگ‌ها'], ['ai.manage', 'مدیریت محدودیت هوش مصنوعی'], ['settings.manage', 'تنظیمات کلی'], ['staff.view', 'مشاهده تیم مدیریت'], ['staff.manage', 'ساخت / ویرایش مدیران'], ['roles.manage', 'مدیریت نقش‌ها و سطوح دسترسی']] },
];
export const ALL_PERMS = PERMISSION_GROUPS.flatMap((g) => g.perms.map((p) => p[0]));
export const PERM_LABEL = Object.fromEntries(PERMISSION_GROUPS.flatMap((g) => g.perms));

const v = (g) => ALL_PERMS.filter((p) => p.endsWith('.view') && (!g || g.includes(p.split('.')[0])));
export const SYSTEM_ROLES = [
  { id: 'owner', name: 'مالک', desc: 'دسترسی کامل و غیرقابل‌کاهش', perms: ['*'], system: true },
  { id: 'admin', name: 'مدیر', desc: 'مدیریت عملیات به‌جز نقش‌ها و حذف کاربران', perms: ALL_PERMS.filter((p) => !['roles.manage', 'users.delete', 'staff.manage'].includes(p)), system: true },
  { id: 'finance', name: 'مالی', desc: 'خرید، هزینه و انتقال', perms: ['dashboard.view', 'purchases.view', 'purchases.refund', 'expenses.view', 'expenses.manage', 'transfers.view', 'transfers.create', 'transfers.approve', 'finance.export', 'products.manage'], system: true },
  { id: 'support', name: 'پشتیبان', desc: 'پشتیبانی کاربران و رسیدگی به گزارش‌ها', perms: ['dashboard.view', 'users.view', 'users.manage', 'purchases.view', 'rooms.view', 'moderation.manage'], system: true },
  { id: 'content', name: 'محتوا / گرافیک', desc: 'بنر، تم، اعلان‌ها', perms: ['dashboard.view', 'assets.manage', 'announcements.manage', 'rooms.view'], system: true },
  { id: 'viewer', name: 'ناظر', desc: 'فقط مشاهده', perms: ['dashboard.view', ...v(['users', 'purchases', 'expenses', 'transfers', 'rooms', 'audit'])], system: true },
];

export function can(role, perm) {
  if (!role) return false;
  if (role.perms.includes('*')) return true;
  return role.perms.includes(perm);
}
export const canAny = (role, perms) => perms.some((p) => can(role, p));
export function sanitizePerms(perms) {
  if (perms.includes('*')) return ['*'];
  return [...new Set(perms.filter((p) => ALL_PERMS.includes(p)))];
}
// Guard rails: never lose the last owner / lock the system out.
export function canDemote(staff, targetId, newRoleId, newStatus) {
  const t = staff.find((s) => s.id === targetId);
  if (!t || t.roleId !== 'owner') return true;
  const owners = staff.filter((s) => s.roleId === 'owner' && s.status === 'active' && s.id !== targetId);
  return (newRoleId === 'owner' && newStatus === 'active') || owners.length > 0;
}
