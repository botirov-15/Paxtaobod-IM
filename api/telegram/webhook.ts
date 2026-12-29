import { timingSafeEqual } from 'node:crypto';
import { createClient } from '@supabase/supabase-js';
import { bot } from '../../apps/bot/src/bot';

let botInitialization: Promise<void> | undefined;

function safeErrorType(error: unknown): string {
  // Telegram SDK errors may include request configuration and credentials.
  return error instanceof Error ? error.name : 'UnknownError';
}

function getServerSupabaseKey(): string | undefined {
  const candidates=[process.env.SUPABASE_SERVICE_ROLE_KEY,process.env.SUPABASE_SECRET_KEY]
    .filter((value):value is string=>Boolean(value));
  return candidates.find(key=>{
    if(key.startsWith('sb_secret_'))return true;
    const parts=key.split('.');
    if(parts.length!==3)return false;
    try{
      const payload=JSON.parse(Buffer.from(parts[1],'base64url').toString('utf8')) as {role?:string};
      return payload.role==='service_role';
    }catch{return false;}
  });
}

async function updateTelegramActivity(update: any): Promise<void> {
  const from=update?.message?.from??update?.callback_query?.from;
  if(!from?.id||from.is_bot)return;
  const url=process.env.SUPABASE_URL;
  const key=getServerSupabaseKey();
  if(!url||!key)return;
  try{
    const supabase=createClient(url,key,{auth:{autoRefreshToken:false,persistSession:false,detectSessionInUrl:false}});
    const lastSeenAt=new Date().toISOString();
    const {error:activityError}=await supabase.from('telegram_bot_activity').upsert({
      telegram_id:String(from.id),
      first_name:from.first_name??null,
      last_name:from.last_name??null,
      username:from.username??null,
      last_seen_at:lastSeenAt,
      last_update_type:update?.callback_query?'callback_query':'message',
    },{onConflict:'telegram_id'});
    if(activityError)console.error('Telegram bot activity tracking failed:',activityError.message);
    const {error}=await supabase.from('app_users')
      .update({last_seen_at:lastSeenAt})
      .eq('telegram_id',String(from.id));
    if(error)console.error('Mini App user activity tracking failed:',error.message);
  }catch(error){
    console.error('Telegram activity tracking failed:',safeErrorType(error));
  }
}


const APOLOGY_BROADCAST_KEY = 'developer-update-apology-polished-2026-12-30';
const APOLOGY_BROADCAST_TEXT = [
  '<b>✨ Platformamiz haqida muhim xabar</b>',
  '',
  'Assalomu alaykum, aziz o‘quvchilar! 👋',
  '',
  'Mini ilovamizda yuzaga kelgan texnik muammolar bartaraf etildi. Shu vaqt ichida noqulayliklarga duch kelganingiz uchun chin dildan uzr so‘raymiz.',
  '',
  '🚀 Platformamizni yanada qulay, tezkor va ishonchli qilish ustida ishlashda davom etamiz.',
  '',
  '💙 Sabringiz, tushunishingiz va ishonchingiz uchun katta rahmat!',
  '',
  '💬 <b>Taklif va murojaatlar:</b> @Batirovdev',
].join('\n');

async function runApologyBroadcast(res: any) {
  const url = process.env.SUPABASE_URL;
  const key = getServerSupabaseKey();
  if (!url || !key) return res.status(503).json({ error: 'Broadcast database is not configured' });
  const supabase = createClient(url, key, { auth: { autoRefreshToken: false, persistSession: false, detectSessionInUrl: false } });

  let { data: run, error: runLookupError } = await supabase
    .from('telegram_broadcast_runs')
    .select('id,status')
    .eq('broadcast_key', APOLOGY_BROADCAST_KEY)
    .maybeSingle();
  if (runLookupError) return res.status(500).json({ error: 'Could not check broadcast status' });

  if (!run) {
    const { data: created, error: createError } = await supabase
      .from('telegram_broadcast_runs')
      .insert({ broadcast_key: APOLOGY_BROADCAST_KEY, title: 'Mini ilova yangilanishi va uzr xabari', started_by_telegram_id: 0, status: 'running' })
      .select('id,status')
      .single();
    if (createError || !created) {
      // A concurrent request may have created the unique broadcast row first.
      const retry = await supabase.from('telegram_broadcast_runs').select('id,status').eq('broadcast_key', APOLOGY_BROADCAST_KEY).maybeSingle();
      if (retry.error || !retry.data) return res.status(500).json({ error: 'Could not create broadcast run' });
      run = retry.data;
    } else {
      run = created;
    }
  }

  if (run.status !== 'running') {
    const { data: finalRows } = await supabase.from('telegram_broadcast_runs').select('total_recipients,sent_count,failed_count,status').eq('id', run.id).single();
    return res.status(200).json({ message: 'Broadcast already finished', ...finalRows });
  }

  const { data: recipients, error: recipientsError } = await supabase
    .from('telegram_bot_activity')
    .select('telegram_id');
  if (recipientsError || !recipients?.length) return res.status(500).json({ error: 'Could not load Telegram recipients' });

  const deliveryRows = recipients.map((recipient: { telegram_id: string | number }) => ({
    broadcast_id: run!.id,
    telegram_id: String(recipient.telegram_id),
    status: 'pending',
  }));
  const { error: upsertError } = await supabase
    .from('telegram_broadcast_deliveries')
    .upsert(deliveryRows, { onConflict: 'broadcast_id,telegram_id', ignoreDuplicates: true });
  if (upsertError) return res.status(500).json({ error: 'Could not prepare delivery list' });

  const { data: pending, error: pendingError } = await supabase
    .from('telegram_broadcast_deliveries')
    .select('telegram_id')
    .eq('broadcast_id', run.id)
    .eq('status', 'pending')
    .limit(20);
  if (pendingError || !pending) return res.status(500).json({ error: 'Could not load pending deliveries' });

  const results = await Promise.all(pending.map(async (recipient: { telegram_id: string | number }) => {
    const telegramId = String(recipient.telegram_id);
    const { data: claimed } = await supabase
      .from('telegram_broadcast_deliveries')
      .update({ status: 'sending', updated_at: new Date().toISOString() })
      .eq('broadcast_id', run!.id)
      .eq('telegram_id', telegramId)
      .eq('status', 'pending')
      .select('telegram_id')
      .maybeSingle();
    if (!claimed) return;
    try {
      await bot.api.sendMessage(telegramId, APOLOGY_BROADCAST_TEXT, { parse_mode: 'HTML', link_preview_options: { is_disabled: true } });
      await supabase.from('telegram_broadcast_deliveries')
        .update({ status: 'sent', sent_at: new Date().toISOString(), updated_at: new Date().toISOString() })
        .eq('broadcast_id', run!.id).eq('telegram_id', telegramId);
    } catch (error) {
      const errorCode = typeof error === 'object' && error !== null && 'error_code' in error
        ? String((error as { error_code: unknown }).error_code)
        : 'send_failed';
      await supabase.from('telegram_broadcast_deliveries')
        .update({ status: 'failed', error_code: errorCode, updated_at: new Date().toISOString() })
        .eq('broadcast_id', run!.id).eq('telegram_id', telegramId);
    }
  }));

  const [{ count: total }, { count: sent }, { count: failed }, { count: remaining }] = await Promise.all([
    supabase.from('telegram_broadcast_deliveries').select('*', { count: 'exact', head: true }).eq('broadcast_id', run.id),
    supabase.from('telegram_broadcast_deliveries').select('*', { count: 'exact', head: true }).eq('broadcast_id', run.id).eq('status', 'sent'),
    supabase.from('telegram_broadcast_deliveries').select('*', { count: 'exact', head: true }).eq('broadcast_id', run.id).eq('status', 'failed'),
    supabase.from('telegram_broadcast_deliveries').select('*', { count: 'exact', head: true }).eq('broadcast_id', run.id).in('status', ['pending', 'sending']),
  ]);

  const isComplete = (remaining ?? 0) === 0;
  await supabase.from('telegram_broadcast_runs').update({
    total_recipients: total ?? 0,
    sent_count: sent ?? 0,
    failed_count: failed ?? 0,
    status: isComplete ? ((failed ?? 0) === 0 ? 'completed' : 'completed_with_errors') : 'running',
    completed_at: isComplete ? new Date().toISOString() : null,
  }).eq('id', run.id);

  return res.status(200).json({
    status: isComplete ? 'completed' : 'running',
    total_recipients: total ?? 0,
    sent_count: sent ?? 0,
    failed_count: failed ?? 0,
    remaining: remaining ?? 0,
    processed_this_request: results.length,
  });
}

async function ensureBotInitialized(): Promise<void> {
  if (!botInitialization) {
    botInitialization = (async () => {
      await bot.init();

      const webhookSecret=process.env.TELEGRAM_WEBHOOK_SECRET;
      const miniAppUrl=process.env.TELEGRAM_MINI_APP_URL;
      if(process.env.VERCEL_ENV==='production'&&(!webhookSecret||!miniAppUrl))throw new Error('TELEGRAM_WEBHOOK_SECRET va TELEGRAM_MINI_APP_URL productionda sozlanishi kerak.');
      if(webhookSecret&&miniAppUrl){
        await bot.api.setWebhook(`${miniAppUrl.replace(/\/$/,'')}/api/telegram/webhook`,{
          secret_token:webhookSecret,
          allowed_updates:['message','callback_query'],
        });
      }

      // Keep bot commands and the Telegram chat menu synchronized with the Mini App.
      try {
        await bot.api.setMyCommands([
          { command: 'start', description: 'Platformani boshlash' },
          { command: 'open', description: 'Platformani qayta ochish' },
          { command: 'help', description: 'Foydalanish yo‘riqnomasi' },
          { command: 'myid', description: 'Telegram ID raqamini ko‘rish' },
        ]);
      } catch (error) {
        console.error('Telegram command menu setup failed:', safeErrorType(error));
      }

      try {
        const url = process.env.TELEGRAM_MINI_APP_URL;
        if (url) {
          await bot.api.setChatMenuButton({
            menu_button: {
              type: 'web_app',
              text: 'Platformani ochish',
              web_app: { url },
            },
          });
        }
      } catch (error) {
        console.error('Telegram Mini App menu button setup failed:', safeErrorType(error));
      }
    })().catch((error) => {
      // Do not keep a rejected promise cached: the next webhook request can retry.
      botInitialization = undefined;
      throw error;
    });
  }
  await botInitialization;
}

export default async function handler(req: any, res: any) {
  if(req.method==='GET'){
    const suppliedKey = typeof req.query?.broadcast_key === 'string' ? req.query.broadcast_key : '';
    const expectedKey = process.env.TELEGRAM_APOLOGY_BROADCAST_KEY ?? '';
    if (suppliedKey && expectedKey && suppliedKey.length === expectedKey.length && timingSafeEqual(Buffer.from(suppliedKey), Buffer.from(expectedKey))) {
      try { return await runApologyBroadcast(res); }
      catch (error) { console.error('Apology broadcast failed:', safeErrorType(error)); return res.status(500).json({ error: 'Broadcast failed' }); }
    }
    try{await ensureBotInitialized();return res.status(200).send('Telegram webhook is active');}
    catch(error){console.error('Telegram webhook initialization failed:',safeErrorType(error));return res.status(503).send('Telegram webhook is not configured');}
  }
  if(req.method!=='POST')return res.status(405).send('Method not allowed');

  const expectedSecret=process.env.TELEGRAM_WEBHOOK_SECRET;
  if(process.env.VERCEL_ENV==='production'&&!expectedSecret)return res.status(503).send('Webhook secret is not configured');
  if(expectedSecret){
    const supplied=req.headers?.['x-telegram-bot-api-secret-token'];
    const actual=typeof supplied==='string'?Buffer.from(supplied,'utf8'):Buffer.alloc(0);
    const expected=Buffer.from(expectedSecret,'utf8');
    const valid=actual.length===expected.length&&timingSafeEqual(actual,expected);
    if(!valid){
      // The first request after deployment may still use the previous webhook configuration.
      // Initialize once so Telegram receives the new secret_token, then let Telegram retry.
      if(!botInitialization){try{await ensureBotInitialized();}catch(error){console.error('Telegram webhook secret rotation failed:',safeErrorType(error));}}
      return res.status(401).send('Unauthorized webhook');
    }
  }

  try {
    let update = req.body;
    if (Buffer.isBuffer(update)) update = update.toString('utf8');
    if (typeof update === 'string') update = JSON.parse(update);

    if (!update || typeof update !== 'object' || Array.isArray(update)) {
      return res.status(400).send('Invalid Telegram update');
    }

    await ensureBotInitialized();
    await updateTelegramActivity(update);
    await bot.handleUpdate(update);
    return res.status(200).send('OK');
  } catch (error) {
    console.error('Telegram webhook update failed:', safeErrorType(error));
    return res.status(500).send('Webhook processing failed');
  }
}
