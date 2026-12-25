import 'reflect-metadata';
import express, { Request, Response } from 'express';
import { NestFactory } from '@nestjs/core';
import { ExpressAdapter } from '@nestjs/platform-express';
import { AppModule } from './app.module';

let cachedApp: ReturnType<typeof express> | undefined;

async function getApp() {
  if (cachedApp) return cachedApp;

  const expressApp = express();
  // A PDF of up to 3 MB is sent as base64 JSON (about 4 MB).
  // Nest's default 100 KB parser limit rejects this upload with HTTP 413.
  // Keep the limit below Vercel's 4.5 MB request-body ceiling.
  expressApp.use(express.json({ limit: '4.4mb' }));
  expressApp.use(express.urlencoded({ extended: true, limit: '4.4mb' }));

  const app = await NestFactory.create(AppModule, new ExpressAdapter(expressApp), {
    bodyParser: false,
    logger: ['error', 'warn'],
  });

  app.enableCors({
    origin: process.env.FRONTEND_ORIGIN?.split(',').map(origin => origin.trim()).filter(Boolean) ?? false,
    methods: ['GET', 'POST', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization'],
  });

  await app.init();
  cachedApp = expressApp;
  return cachedApp;
}

export default async function handler(req: Request, res: Response) {
  try {
    const app = await getApp();
    if (req.url) {
      req.url = req.url.replace(/^\/api(?=\/|$)/, '') || '/';
    }
    return app(req, res);
  } catch (error) {
    console.error('[Paxtaobod API bootstrap/handler failure]', {
      method: req.method,
      path: req.url?.split('?')[0] ?? '/',
      error: error instanceof Error ? error.message : String(error),
    });
    if (!res.headersSent) {
      return res.status(500).json({
        message: 'Server API vaqtincha ishga tushmadi. Xatolik qayd etildi.',
        code: 'API_HANDLER_FAILURE',
      });
    }
    return res.end();
  }
}
