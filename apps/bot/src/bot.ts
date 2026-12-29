import { Bot, InlineKeyboard } from 'grammy';
import { createClient } from '@supabase/supabase-js';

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


const UPDATE_BROADCAST_KEY = 'developer-update-apology-2026-12-29';
const UPDATE_BROADCAST_TEXT = [
  'Assalomu alaykum, hurmatli o‘quvchilar!',
  '',
  'Bugun Mini ilovada kuzatilgan ayrim texnik nosozliklar ustida ish olib borilib, tegishli tuzatishlar kiritildi. Yuzaga kelgan noqulayliklar uchun uzr so‘rayman.',
  '',
  'Men, Botirov Abdurasul, loyiha ustida ishlash va uni yanada takomillashtirishda davom etaman.',
  '',
  'Ishonchingiz, sabringiz va to‘g‘ri tushunganingiz uchun rahmat!',
  '',
  'Fikr va takliflaringizni bevosita yuborishingiz mumkin: https://t.me/Batirovdev',
].join('\\n');

function getBroadcastSupabase() {
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY ?? process.env.SUPABASE_SECRET_KEY;
  if (!url || !key) throw new Error('Broadcast database configuration missing');
  return createClient(url, key, {
    auth: { autoRefreshToken: false, persistSession: false, detectSessionInUrl: false },
  });
}

bot.command('send_update_notice', async (ctx) => {
  if (!ctx.from || ctx.from.is_bot) return;

  try {
    const supabase = getBroadcastSupabase();
    const { data: user, error: userError } = await supabase
      .from('app_users')
      .select('id')
      .eq('telegram_id', String(ctx.from.id))
      .maybeSingle();
    if (userError || !user) {
      await ctx.reply('Bu buyruq faqat faol Super Admin uchun mavjud.');
      return;
    }

    const { data: admin, error: adminError } = await supabase
      .from('admin_accounts')
      .select('id, admin_roles!inner(code)')
      .eq('user_id', user.id)
      .eq('status', 'active')
      .eq('admin_roles.code', 'super_admin')
      .maybeSingle();
    if (adminError || !admin) {
      await ctx.reply('Bu buyruq faqat faol Super Admin uchun mavjud.');
      return;
    }

    const { data: existingRun } = await supabase
      .from('telegram_broadcast_runs')
      .select('id, status, sent_count, failed_count')
      .eq('broadcast_key', UPDATE_BROADCAST_KEY)
      .maybeSingle();

    let broadcastId: string;
    if (existingRun) {
      if (existingRun.status !== 'running') {
        await ctx.reply('Bu e’lon bo‘yicha yuborish jarayoni avval bajarilgan. Takroriy yuborish bloklandi.');
        return;
      }
      broadcastId = existingRun.id;
    } else {
      const { data: run, error: runError } = await supabase
        .from('telegram_broadcast_runs')
        .insert({
          broadcast_key: UPDATE_BROADCAST_KEY,
          title: 'Mini ilova yangilanishi va uzr xabari',
          started_by_telegram_id: String(ctx.from.id),
          status: 'running',
        })
        .select('id')
        .single();
      if (runError || !run) {
        await ctx.reply('Yuborish jarayonini boshlashda xatolik yuz berdi.');
        return;
      }
      broadcastId = run.id;

      const { data: recipients, error: recipientsError } = await supabase
        .from('telegram_bot_activity')
        .select('telegram_id');
      if (recipientsError || !recipients?.length) {
        await supabase.from('telegram_broadcast_runs').update({ status: 'completed_with_errors', completed_at: new Date().toISOString() }).eq('id', broadcastId);
        await ctx.reply('Yuborish uchun Telegram foydalanuvchilari topilmadi.');
        return;
      }

      const rows = recipients.map((recipient) => ({
        broadcast_id: broadcastId,
        telegram_id: String(recipient.telegram_id),
        status: 'pending',
      }));
      const { error: insertError } = await supabase.from('telegram_broadcast_deliveries').insert(rows);
      if (insertError) {
        await supabase.from('telegram_broadcast_runs').update({ status: 'completed_with_errors', completed_at: new Date().toISOString() }).eq('id', broadcastId);
        await ctx.reply('Qabul qiluvchilar ro‘yxatini tayyorlashda xatolik yuz berdi.');
        return;
      }
    }

    await ctx.reply('E’lon yuborish boshlandi. Natija yakunlangach shu yerga xabar beraman.');
    const { data: pending, error: pendingError } = await supabase
      .from('telegram_broadcast_deliveries')
      .select('telegram_id')
      .eq('broadcast_id', broadcastId)
      .eq('status', 'pending');
    if (pendingError || !pending) {
      await ctx.reply('Qabul qiluvchilar ro‘yxatini o‘qishda xatolik yuz berdi.');
      return;
    }

    for (const recipient of pending) {
      const telegramId = String(recipient.telegram_id);
      const { data: claimed } = await supabase
        .from('telegram_broadcast_deliveries')
        .update({ status: 'sending', updated_at: new Date().toISOString() })
        .eq('broadcast_id', broadcastId)
        .eq('telegram_id', telegramId)
        .eq('status', 'pending')
        .select('telegram_id')
        .maybeSingle();
      if (!claimed) continue;

      try {
        await ctx.api.sendMessage(telegramId, UPDATE_BROADCAST_TEXT, { link_preview_options: { is_disabled: true } });
        await supabase.from('telegram_broadcast_deliveries')
          .update({ status: 'sent', sent_at: new Date().toISOString(), updated_at: new Date().toISOString() })
          .eq('broadcast_id', broadcastId).eq('telegram_id', telegramId);
      } catch (error) {
        const errorCode = typeof error === 'object' && error !== null && 'error_code' in error
          ? String((error as { error_code: unknown }).error_code)
          : 'send_failed';
        await supabase.from('telegram_broadcast_deliveries')
          .update({ status: 'failed', error_code: errorCode, updated_at: new Date().toISOString() })
          .eq('broadcast_id', broadcastId).eq('telegram_id', telegramId);
      }
      await new Promise((resolve) => setTimeout(resolve, 40));
    }

    const { data: deliveries } = await supabase
      .from('telegram_broadcast_deliveries')
      .select('status')
      .eq('broadcast_id', broadcastId);
    const sentCount = deliveries?.filter((item) => item.status === 'sent').length ?? 0;
    const failedCount = deliveries?.filter((item) => item.status === 'failed' || item.status === 'sending' || item.status === 'pending').length ?? 0;
    await supabase.from('telegram_broadcast_runs').update({
      status: failedCount === 0 ? 'completed' : 'completed_with_errors',
      total_recipients: deliveries?.length ?? 0,
      sent_count: sentCount,
      failed_count: failedCount,
      completed_at: new Date().toISOString(),
    }).eq('id', broadcastId);

    await ctx.reply(`E’lon yuborish yakunlandi.\\nYuborildi: ${sentCount}\\nYetkazilmadi yoki holati noaniq: ${failedCount}`);
  } catch (error) {
    const errorType = error instanceof Error ? error.name : 'UnknownError';
    console.error('Telegram update broadcast failed:', errorType);
    await ctx.reply('Yuborish jarayonida texnik xatolik yuz berdi. Takroriy yuborishdan oldin administrator loglarni tekshirishi kerak.');
  }
});
