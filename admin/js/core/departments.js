// Operating-system map of SnapLife: 7 departments x 3 agents, mirroring the reference org chart.
export const DEPARTMENTS = [
  { id: 'research', n: 1, name: 'تحقیق', sub: 'هر روز، خلاصه برای من', tone: 'rose', output: 'خلاصه‌ی روزانه', agents: [
    { id: 'trend', name: 'ترندیاب', sub: 'چی داغه، چی داره میاد', icon: '↗' },
    { id: 'rival', name: 'تحلیلگر رقبا', sub: 'اپ‌های مشابه چی کار می‌کنن', icon: '◉' },
    { id: 'userres', name: 'پژوهشگر کاربران', sub: 'سؤال‌ها و دغدغه‌ها', icon: '⌕' } ] },
  { id: 'content', n: 2, name: 'محتوا', sub: 'از ایده تا پیش‌نویس', tone: 'blue', output: 'پیش‌نویس آماده', agents: [
    { id: 'ideas', name: 'ایده‌پرداز', sub: 'زاویه و هوک', icon: '✦' },
    { id: 'writer', name: 'نویسنده', sub: 'پیش‌نویس متن و کپشن', icon: '✎' },
    { id: 'script', name: 'سناریونویس', sub: 'متن ریلز و ویدیو', icon: '☰' } ] },
  { id: 'design', n: 3, name: 'طراحی', sub: 'تصویر، کاور و ویدیو', tone: 'amber', output: 'فایل‌های نهایی', agents: [
    { id: 'carousel', name: 'طراح کاروسل', sub: 'اسلاید به اسلاید', icon: '▤' },
    { id: 'cover', name: 'طراح کاور', sub: 'کاور و بنر اپ', icon: '▣' },
    { id: 'edit', name: 'تدوینگر', sub: 'تدوین اولیه', icon: '▶' } ] },
  { id: 'publish', n: 4, name: 'انتشار', sub: 'زمان‌بندی و گفتگو', tone: 'green', output: 'تقویم انتشار', agents: [
    { id: 'schedule', name: 'زمان‌بند', sub: 'پست در بهترین ساعت', icon: '◷' },
    { id: 'comments', name: 'پاسخ به کامنت‌ها', sub: 'جواب‌های آماده‌ی تأیید', icon: '✉' },
    { id: 'channel', name: 'مدیر کانال', sub: 'تلگرام و استوری', icon: '◌' } ] },
  { id: 'sales', n: 5, name: 'فروش و رشد', sub: 'از گفتگو تا اشتراک', tone: 'peach', output: 'پیشنهادهای ارسال‌شدنی', agents: [
    { id: 'follow', name: 'پیگیری کاربر', sub: 'هیچ کاربری جا نمی‌مونه', icon: '☺' },
    { id: 'trial', name: 'مدیر دوره‌ی آزمایشی', sub: 'تبدیل رایگان به پرو', icon: '▦' },
    { id: 'offer', name: 'پیشنهاد قیمت', sub: 'تخفیف و پلن مناسب', icon: '◈' } ] },
  { id: 'support', n: 6, name: 'خدمات کاربران', sub: 'جواب سریع، بازخورد واقعی', tone: 'indigo', output: 'گزارش بازخورد', agents: [
    { id: 'faq', name: 'پاسخگو', sub: 'سؤال‌های تکراری', icon: '☊' },
    { id: 'feedback', name: 'جمع‌آوری بازخورد', sub: 'نظر کاربران', icon: '☆' },
    { id: 'onboard', name: 'راهنمای شروع', sub: 'همراهی کاربر تازه', icon: '➤' } ] },
  { id: 'finance', n: 7, name: 'مالی و عملیات', sub: 'عددها همیشه جلوی چشم', tone: 'gold', output: 'گزارش یک‌صفحه‌ای', agents: [
    { id: 'invoice', name: 'فاکتور', sub: 'صدور و پیگیری', icon: '▥' },
    { id: 'weekly', name: 'گزارش هفتگی', sub: 'یک صفحه، هر دوشنبه', icon: '▮' },
    { id: 'numbers', name: 'تحلیل عددها', sub: 'چی جواب داد، چی نه', icon: '⟋' } ] },
];
export const AGENTS = DEPARTMENTS.flatMap((d) => d.agents.map((a) => ({ ...a, dept: d.id })));
export const deptOf = (id) => DEPARTMENTS.find((d) => d.id === id);
export const agentOf = (id) => AGENTS.find((a) => a.id === id);
export const TASK_STATUS = { pending: 'در صف تأیید', approved: 'تأییدشده', rejected: 'ردشده', revision: 'نیازمند اصلاح' };
