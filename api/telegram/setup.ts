import { bot } from '../../apps/bot/src/bot';

export default async function handler(_req: any, res: any) {
  const miniAppUrl = process.env.TELEGRAM_MINI_APP_URL;
  if (!miniAppUrl) {
    return res.status(500).json({ ok: false, error: 'TELEGRAM_MINI_APP_URL is not configured' });
  }

  const baseUrl = miniAppUrl.endsWith('/') ? miniAppUrl.slice(0, -1) : miniAppUrl;
  const webhookUrl = baseUrl + '/api/telegram/webhook';

  try {
    await bot.api.setWebhook(webhookUrl);
    const info = await bot.api.getWebhookInfo();
    return res.status(200).json({
      ok: info.url === webhookUrl,
      webhookUrl: info.url,
      pendingUpdates: info.pending_update_count,
      lastError: info.last_error_message ?? null,
    });
  } catch (error) {
    console.error('Telegram webhook setup failed:', error);
    return res.status(500).json({ ok: false, error: 'Telegram webhook setup failed' });
  }
}
