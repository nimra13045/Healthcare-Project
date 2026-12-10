import 'reflect-metadata';

if (typeof (globalThis as any).DOMMatrix === 'undefined') {
  (globalThis as any).DOMMatrix = class DOMMatrix {
    constructor() {}
    transformPoint(p: any) {
      return p;
    }
    scale() {
      return this;
    }
    translate() {
      return this;
    }
    rotate() {
      return this;
    }
    invertSelf() {
      return this;
    }
  };
}

import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { AppModule } from '../src/app.module.js';

let cachedHandler: any;

async function getHandler() {
  if (!cachedHandler) {
    const app = await NestFactory.create<NestExpressApplication>(AppModule);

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
    cachedHandler = app.getHttpAdapter().getInstance();
  }
  return cachedHandler;
}

export default async function handler(req: any, res: any) {
  try {
    const expressApp = await getHandler();
    return expressApp(req, res);
  } catch (err: any) {
    console.error('SERVERLESS_BOOT_ERROR:', err?.message || err, err?.stack || '');
    cachedHandler = null;
    res.status(500).json({
      message: 'Backend initialization error',
      error: err?.message || String(err),
    });
  }
}