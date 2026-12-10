import 'reflect-metadata';
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const g = globalThis as any;

function installPolyfills() {
  if (!g.DOMMatrix) {
    class PolyfillDOMMatrix {
      a = 1;
      b = 0;
      c = 0;
      d = 1;
      e = 0;
      f = 0;
      constructor(_init?: any) {}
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
      multiply() {
        return this;
      }
    }
    g.DOMMatrix = PolyfillDOMMatrix;
    (global as any).DOMMatrix = PolyfillDOMMatrix;
  }

  if (!g.ImageData) {
    class PolyfillImageData {
      width: number;
      height: number;
      data: Uint8ClampedArray;
      constructor(width: number, height: number) {
        this.width = width;
        this.height = height;
        this.data = new Uint8ClampedArray(width * height * 4);
      }
    }
    g.ImageData = PolyfillImageData;
    (global as any).ImageData = PolyfillImageData;
  }

  if (!g.Path2D) {
    class PolyfillPath2D {
      constructor(_path?: any) {}
      addPath() {}
      closePath() {}
      moveTo() {}
      lineTo() {}
      bezierCurveTo() {}
      quadraticCurveTo() {}
      rect() {}
    }
    g.Path2D = PolyfillPath2D;
    (global as any).Path2D = PolyfillPath2D;
  }
}

function resolveLoaderUrl(): string {
  const candidates = [
    path.join(process.cwd(), 'api', 'load-app.mjs'),
    path.join(process.cwd(), 'Backend', 'api', 'load-app.mjs'),
    path.resolve('api/load-app.mjs'),
    path.resolve('Backend/api/load-app.mjs'),
  ];

  for (const candidate of candidates) {
    if (fs.existsSync(candidate)) {
      return pathToFileURL(candidate).href;
    }
  }

  return pathToFileURL(path.join(process.cwd(), 'api', 'load-app.mjs')).href;
}

installPolyfills();

let cachedHandler: any;

async function getHandler() {
  if (!cachedHandler) {
    installPolyfills();

    const loaderUrl = resolveLoaderUrl();
    const loader = await import(loaderUrl);
    const { NestFactory } = await loader.loadNestCore();
    const { AppModule } = await loader.loadAppModule();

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