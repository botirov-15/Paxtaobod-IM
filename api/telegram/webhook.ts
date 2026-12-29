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
