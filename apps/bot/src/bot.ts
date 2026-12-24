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

bot.command('start', async (ctx) => {
  await ctx.reply(
    [
      '🌾 <b>PAXTAOBOD</b>',
      '<i>Ixtisoslashgan maktab platformasi</i>',
      '',
      'Assalomu alaykum!',
      'Bilim olish, kitob mutolaa qilish, testlarda qatnashish va maktab yangiliklarini kuzatish uchun platformaga xush kelibsiz.',
      '',
      '👇 Boshlash uchun quyidagi tugmani bosing:',
    ].join('\n'),
    {
      parse_mode: 'HTML',
      reply_markup: mainKeyboard,
      link_preview_options: { is_disabled: true },
    },
  );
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

bot.command('help', async (ctx) => {
  await ctx.reply(
    'Platformani ochish uchun /start buyrug‘ini yuboring. Qo‘llanma: /help. Telegram ID: /myid.',
  );
});

bot.command('myid', async (ctx) => {
  if (!ctx.from) {
    await ctx.reply('Foydalanuvchi ma’lumoti topilmadi.');
    return;
  }
  await ctx.reply('Sizning Telegram ID: ' + ctx.from.id);
});

bot.catch((err) => console.error('Telegram bot xatosi:', err.error));
