import { bot } from '../../apps/bot/src/bot';

let botInitialization: Promise<void> | undefined;

async function ensureBotInitialized(): Promise<void> {
  if (!botInitialization) {
    botInitialization = bot.init().catch((error) => {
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
