import { localBrowserMode } from './database/local-browser.js';
import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import express from 'express';
import path from 'node:path';
import { AppModule } from './app.module.js';

let cachedServer: any;

async function createNestServer() {
  const app = await NestFactory.create<NestExpressApplication>(AppModule);
  app.use(express.json({ limit: '10mb' }));
  app.use(express.urlencoded({ extended: true, limit: '10mb' }));
  app.useStaticAssets(path.join(process.cwd(), 'uploads'), { prefix: '/uploads/' });

  const allowedOrigins = [
    'http://localhost:3000',
    'http://localhost:3100',
    'http://127.0.0.1:3100',
    'https://healthcare-project-omega.vercel.app',
    process.env.FRONTEND_URL,
  ].filter(Boolean) as string[];

  app.enableCors({
    origin: (origin, callback) => {
      if (
        !origin ||
        allowedOrigins.includes(origin) ||
        origin.endsWith('.vercel.app')
      ) {
        callback(null, true);
      } else {
        callback(new Error('Not allowed by CORS'));
      }
    },
    methods: ['GET', 'POST', 'PATCH', 'PUT', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization'],
    credentials: true,
  });

  await app.init();
  return app.getHttpAdapter().getInstance();
}

export default async function handler(req: any, res: any) {
  if (!cachedServer) {
    cachedServer = await createNestServer();
  }
  return cachedServer(req, res);
}

async function bootstrapLocal() {
  if (process.env.VERCEL) return;

  const app = await NestFactory.create<NestExpressApplication>(AppModule);
  app.use(express.json({ limit: '10mb' }));
  app.use(express.urlencoded({ extended: true, limit: '10mb' }));
  app.useStaticAssets(path.join(process.cwd(), 'uploads'), { prefix: '/uploads/' });

  app.enableCors({
    origin: [
      'http://localhost:3000',
      'http://localhost:3100',
      'http://127.0.0.1:3100',
      'https://healthcare-project-omega.vercel.app',
      ...(process.env.FRONTEND_URL ? [process.env.FRONTEND_URL] : []),
    ],
    methods: ['GET', 'POST', 'PATCH', 'PUT', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization'],
    credentials: true,
  });

  let isLocalBrowser = false;
  try {
    isLocalBrowser = Boolean(localBrowserMode(process.env));
  } catch {
    isLocalBrowser = false;
  }

  const port = Number(process.env.PORT) || 3001;
  if (isLocalBrowser) {
    await app.listen(port, '127.0.0.1');
  } else {
    await app.listen(port);
  }
}

bootstrapLocal();