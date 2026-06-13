import * as path from 'path';

const IMAGE_MAX = 10 * 1024 * 1024; // 10 MB
const VIDEO_MAX = 200 * 1024 * 1024; // 200 MB
const AUDIO_MAX = 50 * 1024 * 1024; // 50 MB

/**
 * MIME yang diizinkan beserta batas ukurannya. Daftar diperluas agar tahan
 * terhadap format perangkat nyata (iPhone .mov/HEIC, Android 3gp, dll).
 */
export const ALLOWED_MIME: Record<string, number> = {
  // Gambar
  'image/jpeg': IMAGE_MAX,
  'image/png': IMAGE_MAX,
  'image/webp': IMAGE_MAX,
  'image/gif': IMAGE_MAX,
  'image/heic': IMAGE_MAX,
  'image/heif': IMAGE_MAX,
  // Video
  'video/webm': VIDEO_MAX,
  'video/mp4': VIDEO_MAX,
  'video/quicktime': VIDEO_MAX, // .mov (iPhone)
  'video/3gpp': VIDEO_MAX, // .3gp (Android lama)
  'video/x-matroska': VIDEO_MAX, // .mkv
  // Audio
  'audio/webm': AUDIO_MAX,
  'audio/ogg': AUDIO_MAX,
  'audio/mp4': AUDIO_MAX,
  'audio/mpeg': AUDIO_MAX,
  'audio/wav': AUDIO_MAX,
  'audio/aac': AUDIO_MAX,
  'audio/x-m4a': AUDIO_MAX, // .m4a
  'audio/3gpp': AUDIO_MAX,
};

/** Batas terbesar di antara semua tipe — dipakai sebagai limit awal Multer. */
export const ABSOLUTE_MAX_SIZE = VIDEO_MAX;

/** Pemetaan ekstensi -> Content-Type. Dipakai untuk menyajikan file dan
 *  sebagai fallback bila perangkat tidak mengirim MIME (mis. iOS sering
 *  menghasilkan Blob bertipe kosong -> "application/octet-stream"). */
export const EXT_MIME: Record<string, string> = {
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.gif': 'image/gif',
  '.heic': 'image/heic',
  '.heif': 'image/heif',
  '.webm': 'video/webm',
  '.mp4': 'video/mp4',
  '.m4v': 'video/mp4',
  '.mov': 'video/quicktime',
  '.3gp': 'video/3gpp',
  '.3gpp': 'video/3gpp',
  '.mkv': 'video/x-matroska',
  '.ogg': 'audio/ogg',
  '.oga': 'audio/ogg',
  '.mp3': 'audio/mpeg',
  '.wav': 'audio/wav',
  '.aac': 'audio/aac',
  '.m4a': 'audio/x-m4a',
};

/**
 * Direktori penyimpanan file upload (foto/video/suara).
 *
 * Di PRODUKSI, set env `UPLOAD_DIR` ke path persisten DI LUAR folder deploy.
 * Di dev lokal (tanpa UPLOAD_DIR) default ke `./uploads` di dalam project.
 */
export const UPLOADS_ROOT = process.env.UPLOAD_DIR
  ? path.resolve(process.env.UPLOAD_DIR)
  : path.resolve(process.cwd(), 'uploads');

/**
 * Direktori sementara untuk menerima stream upload sebelum dipindah ke lokasi
 * final. Diletakkan di samping UPLOADS_ROOT (filesystem sama) agar `rename`
 * cepat & atomik, dan TIDAK berada di dalam UPLOADS_ROOT sehingga tak pernah
 * ikut tersaji oleh endpoint GET.
 */
export const TMP_ROOT = path.join(path.dirname(UPLOADS_ROOT), '.storage_tmp');

export type ResolvedType = { mime: string; maxSize: number };

/**
 * Tentukan MIME efektif + batas ukuran dari (mimetype, nama file).
 *
 * Banyak perangkat (mis. iOS) menghasilkan Blob bertipe kosong sehingga dikirim
 * sebagai "application/octet-stream". Karena itu, bila MIME tidak dikenali, kita
 * fallback menebak dari ekstensi nama file. Mengembalikan null bila tetap tidak
 * diizinkan. Fungsi murni — dipakai bersama oleh service & multer fileFilter.
 */
export function resolveType(
  mimetype: string | undefined,
  fileName: string,
): ResolvedType | null {
  // Strip codec params, mis. "video/webm;codecs=vp9,opus" -> "video/webm"
  const baseMime = (mimetype || '').split(';')[0].trim().toLowerCase();
  if (baseMime && ALLOWED_MIME[baseMime] !== undefined) {
    return { mime: baseMime, maxSize: ALLOWED_MIME[baseMime] };
  }

  // Fallback: tebak dari ekstensi (menangani type kosong / octet-stream).
  const ext = path.extname(fileName || '').toLowerCase();
  const byExt = EXT_MIME[ext];
  if (byExt && ALLOWED_MIME[byExt] !== undefined) {
    return { mime: byExt, maxSize: ALLOWED_MIME[byExt] };
  }

  return null;
}
