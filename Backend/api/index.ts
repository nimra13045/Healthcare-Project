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

if (typeof (globalThis as any).ImageData === 'undefined') {
  (globalThis as any).ImageData = class ImageData {
    width: number;
    height: number;
    data: Uint8ClampedArray;
    constructor(width: number, height: number) {
      this.width = width;
      this.height = height;
      this.data = new Uint8ClampedArray(width * height * 4);
    }
  };
}

if (typeof (globalThis as any).Path2D === 'undefined') {
  (globalThis as any).Path2D = class Path2D {
    constructor() {}
    addPath() {}
    closePath() {}
    moveTo() {}
    lineTo() {}
    bezierCurveTo() {}
    quadraticCurveTo() {}
    rect() {}
  };
}

let cachedHandler: any;

async function getHandler() {
  if (!cachedHandler) {
    const { NestFactory } = await import('@nestjs/core');
    const { AppModule } = await import('../src/app.module.js');

    const app = await NestFactory.create(AppModule);

    const allowedOrigins = [
      'http://localhost:3000',
      'http://localhost:3100',
      'http://127.0.0.1:3100',
      'https://healthcare-project-omega.vercel.app',
      process.env.FRONTEND_URL,
    ].filter(Boolean) as string[];

    app.enableCors({
      origin: (
        origin: string | undefined,
        callback: (err: Error | null, allow?: boolean) => void,
      ) => {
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
    console.error(
      'SERVERLESS_BOOT_ERROR:',
      err?.message || err,
      err?.stack || '',
    );
    cachedHandler = null;
    res.status(500).json({
      message: 'Backend initialization error',
      error: err?.message || String(err),
    });
  }
}