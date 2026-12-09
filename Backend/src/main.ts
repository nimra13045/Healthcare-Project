import { localBrowserMode } from './database/local-browser.js';
import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { AppModule } from './app.module.js';

async function bootstrap() {
  const app = await NestFactory.create<NestExpressApplication>(AppModule);

  app.enableCors({
    origin: [
      'http://localhost:3000',
      'http://localhost:3100',
      'http://127.0.0.1:3100',
      'https://healthcare-project-omega.vercel.app',
    ],
    methods: ['GET', 'POST', 'PATCH', 'PUT', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization'],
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

bootstrap();


