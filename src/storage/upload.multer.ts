import type { MulterOptions } from '@nestjs/platform-express/multer/interfaces/multer-options.interface';
import { randomUUID } from 'crypto';
import { mkdirSync } from 'fs';
import { diskStorage } from 'multer';
import * as path from 'path';
import { ABSOLUTE_MAX_SIZE, TMP_ROOT } from './storage.constants';

/**
 * Konfigurasi Multer untuk endpoint upload.
 *
 * Menggunakan diskStorage agar file di-STREAM langsung ke disk (di TMP_ROOT),
 * BUKAN ditampung penuh di RAM. Ini penting untuk skala: ribuan upload video
 * besar secara bersamaan tidak akan menghabiskan memori server. Setelah selesai,
 * controller memvalidasi ukuran per-tipe lalu memindahkan file ke lokasi final.
 */
export const uploadMulterOptions: MulterOptions = {
  storage: diskStorage({
    destination: (_req, _file, cb) => {
      try {
        mkdirSync(TMP_ROOT, { recursive: true });
        cb(null, TMP_ROOT);
      } catch (err) {
        cb(err as Error, TMP_ROOT);
      }
    },
    filename: (_req, file, cb) => {
      const ext = path.extname(file.originalname || '').toLowerCase();
      cb(null, `${Date.now()}-${randomUUID()}${ext}`);
    },
  }),
  // Batas keras ukuran file (mencegah disk dipenuhi upload raksasa). Validasi
  // tipe & ukuran per-kategori dilakukan di controller (commit) memakai field
  // `fileName` yang otoritatif. fileFilter sengaja TIDAK memvalidasi tipe di
  // sini karena nama bagian file dari multipart bisa tidak membawa ekstensi
  // (mis. beberapa client), sedangkan `fileName` selalu benar.
  limits: { fileSize: ABSOLUTE_MAX_SIZE, files: 1 },
};
