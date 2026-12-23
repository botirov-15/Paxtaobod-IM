import 'reflect-metadata';
import express, { Request, Response } from 'express';
import { NestFactory } from '@nestjs/core';
import { ExpressAdapter } from '@nestjs/platform-express';
import { AppModule } from './app.module';
import { bot } from '../../bot/src/bot';

let cachedApp: ReturnType<typeof express> | undefined;

async function getApp() {
  if (cachedApp) return cachedApp;

  const expressApp = express();
  const app = await NestFactory.create(AppModule, new ExpressAdapter(expressApp), {
    logger: ['error', 'warn'],
  });

  app.enableCors({
    origin: process.env.FRONTEND_ORIGIN?.split(',') ?? true,
    methods: ['GET', 'POST', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization'],
  });

  await app.init();

  const miniAppUrl = process.env.TELEGRAM_MINI_APP_URL;
  if (miniAppUrl) {
    const baseUrl = miniAppUrl.endsWith('/') ? miniAppUrl.slice(0, -1) : miniAppUrl;
    try {
      await bot.api.setWebhook(baseUrl + '/api/telegram/webhook');
    } catch (error) {
      console.error('Telegram webhook registration failed:', error);
    }
  }

  cachedApp = expressApp;
  return cachedApp;
}

export default async function handler(req: Request, res: Response) {
  const app = await getApp();
  return app(req, res);
}
