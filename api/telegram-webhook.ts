// Keep Telegram's webhook outside the general /api/* backend rewrite.
// Vercel rewrites /api/telegram/webhook to this fixed function entry point.
export { default } from './telegram/webhook';
