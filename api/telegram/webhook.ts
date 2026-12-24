import { timingSafeEqual } from 'node:crypto';
import { bot } from '../../apps/bot/src/bot';

let botInitialization: Promise<void> | undefined;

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
        console.error('Telegram command menu setup failed:', error);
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
        console.error('Telegram Mini App menu button setup failed:', error);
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
    catch(error){console.error('Telegram webhook initialization failed:',error);return res.status(503).send('Telegram webhook is not configured');}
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
      if(!botInitialization){try{await ensureBotInitialized();}catch(error){console.error('Telegram webhook secret rotation failed:',error);}}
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
    await bot.handleUpdate(update);
    return res.status(200).send('OK');
  } catch (error) {
    console.error('Telegram webhook update failed:', error);
    return res.status(500).send('Webhook processing failed');
  }
}
