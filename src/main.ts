// Muat variabel .env SEBELUM modul lain di-import, karena UPLOADS_ROOT dihitung
// dari process.env.UPLOAD_DIR saat import.
import 'dotenv/config';

import { NestFactory } from '@nestjs/core';
import { Logger } from '@nestjs/common';
import { AppModule } from './app.module';

async function bootstrap() {
  const app = await NestFactory.create(AppModule, { bufferLogs: false });

  // CORS: izinkan origin dari CORS_ORIGIN (dipisah koma), atau semua bila kosong.
  const corsEnv = process.env.CORS_ORIGIN?.trim();
  app.enableCors({
    origin: corsEnv
      ? corsEnv.split(',').map((o) => o.trim()).filter(Boolean)
      : true,
    methods: ['GET', 'POST', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'x-api-key', 'Range'],
    exposedHeaders: ['Content-Range', 'Accept-Ranges', 'Content-Length'],
  });

  const port = parseInt(process.env.PORT ?? '4000', 10);
  await app.listen(port);
  new Logger('Bootstrap').log(
    `storage_povkita_id berjalan di http://localhost:${port}`,
  );
}

void bootstrap();
