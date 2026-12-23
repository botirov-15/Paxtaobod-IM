import 'reflect-metadata';
import express,{Request,Response} from 'express';
import {NestFactory} from '@nestjs/core';
import {ExpressAdapter} from '@nestjs/platform-express';
import serverlessExpress from '@vendia/serverless-express';
import {AppModule} from './app.module';

let cachedHandler:ReturnType<typeof serverlessExpress>|undefined;

async function getHandler(){
  if(cachedHandler) return cachedHandler;
  const expressApp=express();
  const app=await NestFactory.create(AppModule,new ExpressAdapter(expressApp),{logger:['error','warn']});
  app.enableCors({origin:process.env.FRONTEND_ORIGIN?.split(',')??true,methods:['GET','POST','PATCH','DELETE','OPTIONS'],allowedHeaders:['Content-Type','Authorization']});
  await app.init();
  cachedHandler=serverlessExpress({app:expressApp});
  return cachedHandler;
}

export default async function handler(req:Request,res:Response){
  const run=await getHandler();
  return run(req,res);
}
