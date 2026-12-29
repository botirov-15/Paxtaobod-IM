import { Bot, InlineKeyboard } from 'grammy';

const token = process.env.TELEGRAM_BOT_TOKEN;
const miniAppUrl = process.env.TELEGRAM_MINI_APP_URL;

if (!token) throw new Error('TELEGRAM_BOT_TOKEN sozlanmagan.');
if (!miniAppUrl) throw new Error('TELEGRAM_MINI_APP_URL sozlanmagan.');

export const bot = new Bot(token);

const mainKeyboard = new InlineKeyboard()
  .webApp('🚀 Platformani ochish', miniAppUrl)
  .row()
  .text('ℹ️ Qanday foydalaniladi?', 'platform_help');

const adminKeyboard = new InlineKeyboard().webApp('🛡 Administrator paneli', `${miniAppUrl.replace(/\/$/, '')}/admin`);

const welcomeText = [
  '🌾 <b>PAXTAOBOD</b>',
  '<i>Ixtisoslashgan maktab platformasi</i>',
  '',
  'Assalomu alaykum!',
  '',
  '📢 <b>Platformadagi yangilanish</b>',
  'Bugun Mini ilovada kuzatilgan ayrim texnik nosozliklar ustida ish olib borilib, tegishli tuzatishlar kiritildi. Yuzaga kelgan noqulayliklar uchun uzr so‘rayman.',
  '',
  'Men, <b>Botirov Abdurasul</b> — Senior Developer, loyiha ustida ishlash va uni yanada takomillashtirish uchun mas’ulman.',
  'Ishonchingiz, sabringiz va to‘g‘ri tushunganingiz uchun rahmat!',
  '',
  'Platformani yanada qulay qilish bo‘yicha fikr yoki taklifingiz bo‘lsa, bevosita dasturchiga yozishingiz mumkin: @Batirovdev',
  '',
  'Bilim olish, kitob mutolaa qilish, testlarda qatnashish va maktab yangiliklarini kuzatish uchun platformaga xush kelibsiz.',
  '',
  '👇 Boshlash uchun quyidagi tugmani bosing:',
].join('\n');

bot.command(['start', 'open'], async (ctx) => {
  await ctx.reply(welcomeText, {
    parse_mode: 'HTML',
    reply_markup: mainKeyboard,
    link_preview_options: { is_disabled: true },
  });
});

bot.callbackQuery('platform_help', async (ctx) => {
  await ctx.answerCallbackQuery();
  await ctx.reply(
    [
      '📘 <b>Platformadan foydalanish</b>',
      '',
      '1. “Platformani ochish” tugmasini bosing.',
      '2. Telegram profilingiz orqali tizimga kiring.',
      '3. Birinchi kirishda ism, familiya, nickname va sinfingizni kiriting.',
      '4. Kitoblar, testlar va boshqa bo‘limlardan foydalaning.',
      '',
      'Agar kirishda muammo bo‘lsa, maktab administratori bilan bog‘laning.',
    ].join('\n'),
    { parse_mode: 'HTML' },
  );
});

bot.command('admin', async (ctx) => {
  await ctx.reply('Administrator paneli. Kirish huquqi tizim tomonidan tekshiriladi.', { reply_markup: adminKeyboard });
});

bot.command('help', async (ctx) => {
  await ctx.reply(
    'Platformani ochish: /start yoki /open. Qo‘llanma: /help. Administrator paneli: /admin. Telegram ID: /myid.',
    { reply_markup: mainKeyboard },
  );
});

bot.command('myid', async (ctx) => {
  if (!ctx.from) {
    await ctx.reply('Foydalanuvchi ma’lumoti topilmadi.');
    return;
  }
  await ctx.reply('Sizning Telegram ID: ' + ctx.from.id);
});

bot.catch((err) => {
  // Grammy errors can contain request configuration, including the bot token.
  // Never serialize the raw error object into production logs.
  const errorType = err.error instanceof Error ? err.error.name : 'UnknownError';
  console.error('Telegram bot update failed:', errorType);
});
