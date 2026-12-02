import { AGENTS } from './departments.js';
import { SYSTEM_ROLES } from './rbac.js';

function rng(seed) { let s = seed >>> 0; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); }
const DAY = 86400000;
const NAMES = ['سارا', 'مهسا', 'نیلوفر', 'Emma', 'Olivia', 'Liam', 'Noah', 'Mia', 'آرزو', 'کیانا', 'Chloe', 'Ava', 'پریسا', 'Sophia', 'Lucas', 'Zoe', 'دانیال', 'Ethan'];
const FAM = ['رضایی', 'Tremblay', 'Smith', 'کریمی', 'Roy', 'Brown', 'احمدی', 'Martin', 'Wilson', 'موسوی'];
const COUNTRIES = ['CA', 'CA', 'CA', 'US', 'IR', 'GB', 'FR', 'DE'];
const TASKS = {
  trend: ['خلاصه ترندهای ظاهر و استایل این هفته', 'ترند رنگ‌های پاییزی در کمد لباس'],
  rival: ['مقایسه قیمت‌گذاری سه اپ مشابه'], userres: ['۵ سؤال پرتکرار کاربران درباره کمد لباس'],
  ideas: ['۱۰ ایده برای معرفی ویژگی «استایل از کمد من»'], writer: ['کپشن معرفی اتاق‌های صوتی'], script: ['اسکریپت ریلز ۳۰ ثانیه‌ای «برنامه روزانه»'],
  carousel: ['کاروسل ۷ اسلایدی: چطور کمد کپسولی بسازیم'], cover: ['بنر فصلی زمستان برای صفحه اصلی اپ'], edit: ['تدوین اولیه ویدیوی معرفی پیش‌نمایش مانیکور'],
  schedule: ['پیشنهاد زمان انتشار هفته آینده'], comments: ['۸ پاسخ پیشنهادی به کامنت‌های اینستاگرام'], channel: ['پست تلگرام: آپدیت نسخه جدید'],
  follow: ['پیام پیگیری برای ۱۲ کاربری که ثبت‌نام را نیمه‌کاره گذاشتند'], trial: ['ایمیل پایان دوره آزمایشی (۳ روز مانده)'], offer: ['پیشنهاد تخفیف بلک‌فرایدی برای پلن پرو'],
  faq: ['پاسخ آماده: بازیابی رمز عبور'], feedback: ['خلاصه بازخوردهای هفته (۲۴ نظر)'], onboard: ['متن راهنمای شروع برای کاربر تازه'],
  invoice: ['صدور ۳ فاکتور معوق'], weekly: ['گزارش هفتگی عملکرد (دوشنبه)'], numbers: ['تحلیل افت تبدیل در هفته گذشته'],
};

export function seedData(now = Date.now()) {
  const r = rng(2026);
  const pick = (a) => a[Math.floor(r() * a.length)];
  const roles = SYSTEM_ROLES.map((x) => ({ ...x }));
  const users = Array.from({ length: 64 }, (_, i) => {
    const created = now - Math.floor(r() * 120) * DAY - Math.floor(r() * DAY);
    const plan = pick(['free', 'free', 'free', 'trial', 'premium', 'premium', 'signature']);
    return { id: `u${i + 1}`, name: `${pick(NAMES)} ${pick(FAM)}`, email: `user${i + 1}@example.com`, country: pick(COUNTRIES), plan,
      theme: pick(['rose', 'slate', 'natural']), status: r() < 0.06 ? 'suspended' : 'active', createdAt: new Date(created).toISOString(),
      lastActive: new Date(now - Math.floor(r() * 20) * DAY).toISOString(), aiCost: +(r() * 2.4).toFixed(2), notes: '' };
  });
  // Canonical offers: docs/THREE_TIER_PRICING_APPROVED_2026-11-20.md in snaplife-mobile (CAD, pilot proposal, not live store prices)
  const products = [
    { id: 'premium_m', tier: 'premium', name: 'پریمیوم ماهانه', price: 14.99, period: 'month', active: true },
    { id: 'premium_y', tier: 'premium', name: 'پریمیوم سالانه', price: 143.9, period: 'year', active: true },
    { id: 'signature_m', tier: 'signature', name: 'سیگنچر ماهانه', price: 39.99, period: 'month', active: true },
    { id: 'signature_y', tier: 'signature', name: 'سیگنچر سالانه', price: 383.9, period: 'year', active: true },
    { id: 'childcare_ca', tier: 'addon', name: 'افزونهٔ مهدکودک کانادا (جداگانه)', price: 0, period: 'month', active: false },
  ];
  const purchases = [];
  users.filter((u) => u.plan === 'premium' || u.plan === 'signature').forEach((u) => {
    const n = 1 + Math.floor(r() * 4);
    for (let k = 0; k < n; k++) {
      const p = pick(products.filter((x) => x.tier === u.plan)); const st = r() < 0.07 ? 'refunded' : r() < 0.04 ? 'failed' : 'paid';
      purchases.push({ id: `p${purchases.length + 1}`, userId: u.id, product: p.id, amount: p.price, currency: 'CAD', status: st,
        store: pick(['apple', 'apple', 'google']), createdAt: new Date(now - Math.floor(r() * 90) * DAY - Math.floor(r() * DAY)).toISOString() });
    }
  });
  const exp = [['ai', 'OpenAI', 'مصرف API'], ['infra', 'Supabase', 'پلن Pro'], ['email', 'Resend', 'ایمیل تراکنشی'], ['voice', 'LiveKit', 'اتاق‌های صوتی'], ['store', 'Apple Developer', 'عضویت سالانه'], ['marketing', 'Meta Ads', 'تبلیغات']];
  const expenses = [];
  for (let m = 0; m < 3; m++) exp.forEach(([c, v, note], i) => expenses.push({ id: `e${expenses.length + 1}`, category: c, vendor: v, note,
    amount: +([180, 35, 20, 60, 99, 220][i] * (0.8 + r() * 0.5)).toFixed(2), currency: 'CAD', date: new Date(now - m * 30 * DAY - i * DAY).toISOString(), recurring: c !== 'marketing' && c !== 'store' }));
  const transfers = [
    { id: 't1', type: 'payout', title: 'برداشت درآمد اپ‌استور به حساب شرکت', from: 'Apple', to: 'حساب شرکت', amount: 1840, status: 'pending' },
    { id: 't2', type: 'transfer', title: 'انتقال بودجه تبلیغات', from: 'حساب شرکت', to: 'Meta Ads', amount: 300, status: 'pending' },
    { id: 't3', type: 'refund', title: 'بازپرداخت دستی خرید', from: 'حساب شرکت', to: 'کاربر', amount: 12.99, status: 'approved' },
    { id: 't4', type: 'payout', title: 'برداشت درآمد گوگل‌پلی', from: 'Google', to: 'حساب شرکت', amount: 720, status: 'completed' },
  ].map((t, i) => ({ ...t, currency: 'CAD', createdBy: 'staff_owner', note: '', createdAt: new Date(now - i * 2 * DAY).toISOString() }));
  const assets = [
    { id: 'a1', name: 'بنر زمستان', type: 'banner', placement: 'صفحه اصلی', c1: '#85314f', c2: '#d98aa6', active: true },
    { id: 'a2', name: 'بلک‌فرایدی', type: 'banner', placement: 'پرداخت', c1: '#2a2327', c2: '#b8873a', active: false },
    { id: 'a3', name: 'تم مینیمال', type: 'theme', placement: 'تنظیمات ظاهر', c1: '#e9e1de', c2: '#faf6f5', active: true },
    { id: 'a4', name: 'اسپلش جدید', type: 'splash', placement: 'ورود', c1: '#4a5f87', c2: '#a9b8d6', active: true },
  ];
  const announcements = [
    { id: 'n1', title: 'اتاق‌های صوتی در مرحله آزمایشی', body: 'اتاق صوتی خصوصی با کد دعوت.', audience: 'all', status: 'sent', at: new Date(now - 5 * DAY).toISOString() },
    { id: 'n2', title: 'تخفیف بلک‌فرایدی', body: '۳۰٪ تخفیف پلن سالانه.', audience: 'free', status: 'draft', at: new Date(now + 2 * DAY).toISOString() },
  ];
  const rooms = Array.from({ length: 6 }, (_, i) => ({ id: `r${i + 1}`, name: pick(['استایل شبانه', 'برنامه‌ریزی هفته', 'آشپزی با هم', 'مشاوره مو']), ownerId: pick(users).id,
    participants: 1 + Math.floor(r() * 5), status: i < 2 ? 'live' : 'ended', createdAt: new Date(now - i * 4 * 3600000).toISOString() }));
  const reports = [
    { id: 'rp1', kind: 'room', target: 'r3', reason: 'محتوای نامناسب در اتاق', status: 'open', createdAt: new Date(now - DAY).toISOString() },
    { id: 'rp2', kind: 'user', target: 'u9', reason: 'اسپم', status: 'open', createdAt: new Date(now - 2 * DAY).toISOString() },
    { id: 'rp3', kind: 'user', target: 'u14', reason: 'نام کاربری توهین‌آمیز', status: 'resolved', createdAt: new Date(now - 6 * DAY).toISOString() },
  ];
  const flags = [
    { id: 'ai_assistant', key: 'ai_assistant', label: 'دستیار هوش مصنوعی', enabled: true, rollout: 30 },
    { id: 'voice_notes', key: 'voice_notes', label: 'یادداشت صوتی', enabled: true, rollout: 50 },
    { id: 'voice_rooms', key: 'voice_rooms', label: 'اتاق‌های صوتی', enabled: true, rollout: 20 },
    { id: 'ai_manicure', key: 'ai_manicure', label: 'پیش‌نمایش مانیکور با AI', enabled: false, rollout: 0 },
    { id: 'wardrobe_styling', key: 'wardrobe_styling', label: 'استایل از کمد من', enabled: true, rollout: 40 },
  ];
  const tasks = []; const statuses = ['pending', 'approved', 'approved', 'rejected', 'revision', 'approved'];
  AGENTS.forEach((a, i) => (TASKS[a.id] || []).forEach((title, j) => {
    const st = j === 0 && i % 3 === 0 ? 'pending' : pick(statuses);
    tasks.push({ id: `k${tasks.length + 1}`, dept: a.dept, agent: a.id, title, summary: 'پیش‌نویس تولیدشده توسط عامل؛ پیش از اجرا نیازمند تأیید انسانی است.',
      priority: pick(['low', 'normal', 'high']), status: st, note: '', createdAt: new Date(now - Math.floor(r() * 5 * 24) * 3600000).toISOString(), decidedBy: st === 'pending' ? null : 'staff_owner', decidedAt: st === 'pending' ? null : new Date(now - 3600000).toISOString() });
  }));
  const settings = {
    general: { appName: 'SnapLife', supportEmail: 'support@ghadimdeveloper.com', currency: 'CAD', timezone: 'America/Vancouver', maintenance: false },
    brain: { mode: 'approval', briefHour: 8, requireApprovalFor: ['publish', 'sales', 'finance'] },
    agents: Object.fromEntries(AGENTS.map((a) => [a.id, { enabled: true }])),
    // AI units are SHARED per account (docs/PRICING_QUOTAS_CANONICAL_V2.md). Free has 0 cloud AI.
    ai: { globalKill: false, trialText: 3, trialImage: 1, premiumText: 60, premiumImage: 8, signatureText: 180, signatureImage: 24, signatureCeiling: 14, monthlyBudget: 300, voiceMaxSeconds: 30, roomMaxPeople: 6, roomMaxHours: 12 },
    quotas: { free: { clothes: 30, outfits: 10, beauty: 20, recipes: 15, groceryLists: 2, plans: 30 }, trial: { clothes: 100, outfits: 30, beauty: 100, recipes: 100, groceryLists: 10, plans: 100 } },
    security: { sessionMinutes: 60, maxAttempts: 5, lockMinutes: 15, minPasswordLength: 10 },
    priorities: { monthlyGoal: 'رسیدن به ۱٬۰۰۰ کاربر فعال', budget: 800, calendar: 'هفته‌ای ۴ پست' },
    memory: { voice: 'گرم، ساده، بدون اغراق', audience: 'زنان ۲۵ تا ۴۵ سال، علاقه‌مند استایل و برنامه‌ریزی', prices: 'پرو ۶٫۹۹ / سال ۵۹٫۹۹' },
  };
  const dims = ['configuration', 'access', 'quota', 'telemetryCost', 'support', 'privacyStorage', 'securityAudit'];
  const F = (id, name, stage, src, st) => ({ id, name, stage, source: src, controls: Object.fromEntries(dims.map((d, i) => [d, { state: { r: 'required', b: 'blocked', n: 'not_applicable' }[st[i]], reason: 'مطابق قرارداد هم‌خوانی اپ (admin-console/parity-contract.mjs)' }])) });
  const features = [F('style', 'My Style', 'prototype', 'N05 / PR #18', 'rbbbrbb'), F('beauty', 'My Beauty', 'prototype', 'N06 / PR #18', 'rbbnrbb'), F('kitchen', 'My Kitchen', 'prototype', 'N07 / PR #28', 'rbbnrbb'), F('account-auth', 'Account & recovery', 'prototype', 'N02 / PR #29', 'rbrnrbb'), F('free-trial-premium', 'Free / trial / paid', 'prototype', 'N14-N17 / PR #27', 'rbbbrrb'), F('childcare-ca', 'Childcare Canada add-on', 'prototype', 'N18 / PR #23', 'rbbbrbb'), F('voice-rooms', 'Invite-only voice rooms', 'research', 'N19 / PR #24', 'rbbbrrb'), F('themes', 'Appearance themes', 'prototype', 'N04 / PR #14', 'nnnnrrn')];
  return { roles, features, staff: [], users, products, purchases, expenses, transfers, assets, announcements, rooms, reports, flags, tasks, audit: [], settings };
}
