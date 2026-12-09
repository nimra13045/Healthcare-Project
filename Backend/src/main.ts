import { localBrowserMode } from './database/local-browser.js';
import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import * as fs from 'fs';
import * as path from 'path';
import { AppModule } from './app.module.js';

async function bootstrap() {
  const app = await NestFactory.create<NestExpressApplication>(AppModule);

  const uploadsDir = path.join(process.cwd(), 'uploads');
  fs.mkdirSync(uploadsDir, { recursive: true });
  app.useStaticAssets(uploadsDir, { prefix: '/uploads/' });

 app.enableCors({
    origin: [
      "http://localhost:3000",
      "http://localhost:3100",
      "http://127.0.0.1:3100",
      "https://healthcare-project-omega.vercel.app",
    ],
    methods: ["GET", "POST", "PATCH", "PUT", "DELETE", "OPTIONS"],
    allowedHeaders: ["Content-Type", "Authorization"],
  });

  if (localBrowserMode(process.env)) await app.listen(Number(process.env.PORT) || 3001, '127.0.0.1');
  else await app.listen(process.env.PORT || 3001);

}
bootstrap();
