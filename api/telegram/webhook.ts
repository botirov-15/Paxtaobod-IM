import { webhookCallback } from 'grammy';
import { bot } from '../../apps/bot/src/bot';

export default webhookCallback(bot, 'http');
