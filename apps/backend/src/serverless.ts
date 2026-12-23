import 'reflect-metadata';
import express,{Request,Response} from 'express';
import {NestFactory} from '@nestjs/core';
import {ExpressAdapter} from '@nestjs/platform-express';
import serverlessExpress from '@vendia/serverless-express';
import {AppModule} from './app.module';
import {bot} from '../../bot/src/bot';

let cachedHandler:ReturnType<typeof serverlessExpress>|undefined;

async function getHandler(){
  if(cachedHandler) return cachedHandler;
  const expressApp=express();
  const app=await NestFactory.create(AppModule,new ExpressAdapter(expressApp),{logger:['error','warn']});
  app.enableCors({origin:process.env.FRONTEND_ORIGIN?.split(',')??true,methods:['GET','POST','PATCH','DELETE','OPTIONS'],allowedHeaders:['Content-Type','Authorization']});
  await app.init();
  const miniAppUrl=process.env.TELEGRAM_MINI_APP_URL;
  if(miniAppUrl){
    const baseUrl=miniAppUrl.endsWith('/')?miniAppUrl.slice(0,-1):miniAppUrl;\n    try { await bot.api.setWebhook(baseUrl+'/api/telegram/webhook'); } catch(error) { console.error('Telegram webhook registration failed:',error); }
  }
  cachedHandler=serverlessExpress({app:expressApp});
  return cachedHandler;
}

export default async function handler(req:Request,res:Response){
  const run=await getHandler();
  return run(req,res);
}
