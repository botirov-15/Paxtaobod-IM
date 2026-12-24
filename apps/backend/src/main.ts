import 'reflect-metadata';
import express from 'express';
import {NestFactory} from '@nestjs/core';
import {AppModule} from './app.module';

async function bootstrap(){
  const app=await NestFactory.create(AppModule,{bodyParser:false});
  app.use(express.json({limit:'4.4mb'}));
  app.use(express.urlencoded({extended:true,limit:'4.4mb'}));
  app.enableCors({
    origin:process.env.FRONTEND_ORIGIN?.split(',').map(origin=>origin.trim()).filter(Boolean)??['http://localhost:5173'],
    methods:['GET','POST','PATCH','DELETE','OPTIONS'],
    allowedHeaders:['Content-Type','Authorization']
  });
  await app.listen(Number(process.env.PORT??4000),'0.0.0.0');
}
bootstrap();
