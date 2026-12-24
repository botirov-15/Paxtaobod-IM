import { bot } from '../../apps/bot/src/bot';

let botInitialization: Promise<void> | undefined;

async function ensureBotInitialized(): Promise<void> {
  if (!botInitialization) {
    botInitialization = (async () => {
      await bot.init();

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
  if (req.method !== 'POST') {
    return res.status(200).send('Telegram webhook is active');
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
