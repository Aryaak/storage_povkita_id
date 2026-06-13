import {
  BadRequestException,
  Injectable,
  PayloadTooLargeException,
  UnsupportedMediaTypeException,
} from '@nestjs/common';
import { mkdir, stat, unlink, rename } from 'fs/promises';
import * as path from 'path';
import { EXT_MIME, resolveType, UPLOADS_ROOT } from './storage.constants';

export type StoredFile = {
  /** Path relatif aman di dalam UPLOADS_ROOT, mis. "covers/acara.jpg". */
  safeName: string;
  /** Path absolut di filesystem. */
  absolutePath: string;
};

@Injectable()
export class StorageService {
  readonly root = UPLOADS_ROOT;

  /**
   * Pindahkan file yang sudah ter-stream ke direktori sementara menuju lokasi
   * final di UPLOADS_ROOT, setelah memvalidasi ukuran per-tipe.
   *
   * @param tempPath  Path file sementara (hasil multer diskStorage).
   * @param size      Ukuran file aktual (byte).
   * @param mimetype  MIME dari client (boleh kosong).
   * @param fileName  Path tujuan relatif yang diinginkan client.
   */
  async commit(
    tempPath: string,
    size: number,
    mimetype: string | undefined,
    fileName: string,
  ): Promise<StoredFile> {
    if (!fileName) {
      await unlink(tempPath).catch(() => {});
      throw new BadRequestException('fileName wajib diisi.');
    }

    const resolved = resolveType(mimetype, fileName);
    if (!resolved) {
      await unlink(tempPath).catch(() => {});
      throw new UnsupportedMediaTypeException(
        'Tipe file tidak diizinkan. Gunakan foto (JPEG/PNG/WebP/HEIC), video (MP4/WebM/MOV), atau audio.',
      );
    }

    if (size > resolved.maxSize) {
      await unlink(tempPath).catch(() => {});
      const limitMB = resolved.maxSize / (1024 * 1024);
      throw new PayloadTooLargeException(
        `Ukuran file melebihi batas ${limitMB} MB.`,
      );
    }

    const { safeName, absolutePath } = this.resolveSafe(fileName);
    try {
      await mkdir(path.dirname(absolutePath), { recursive: true });
      await rename(tempPath, absolutePath);
    } catch (err) {
      await unlink(tempPath).catch(() => {});
      throw err;
    }

    return { safeName, absolutePath };
  }

  /**
   * Resolusi path relatif yang aman terhadap path traversal.
   * Throw BadRequest bila keluar dari UPLOADS_ROOT.
   */
  resolveSafe(relativeName: string): StoredFile {
    // Sanitasi: hanya karakter aman, tanpa path traversal.
    const safeName = relativeName.replace(/[^a-zA-Z0-9/_.\-]/g, '_');
    const absolutePath = path.resolve(this.root, safeName);

    if (
      absolutePath !== this.root &&
      !absolutePath.startsWith(this.root + path.sep)
    ) {
      throw new BadRequestException('Path tidak valid.');
    }
    return { safeName, absolutePath };
  }

  /** Statistik file (size, isFile) atau null bila tidak ada. */
  async statFile(relativeName: string) {
    const { absolutePath } = this.resolveSafe(relativeName);
    try {
      const info = await stat(absolutePath);
      if (!info.isFile()) return null;
      return { absolutePath, size: info.size };
    } catch {
      return null;
    }
  }

  /** Content-Type berdasarkan ekstensi file. */
  contentType(absolutePath: string): string {
    const ext = path.extname(absolutePath).toLowerCase();
    return EXT_MIME[ext] ?? 'application/octet-stream';
  }

  /**
   * Hapus file. Aman terhadap path traversal dan mengabaikan error bila file
   * memang sudah tidak ada. Mengembalikan true bila terhapus.
   */
  async delete(relativeName: string): Promise<boolean> {
    const { absolutePath } = this.resolveSafe(relativeName);
    try {
      await unlink(absolutePath);
      return true;
    } catch {
      return false;
    }
  }
}
