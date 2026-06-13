import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  NotFoundException,
  Post,
  Req,
  Res,
  UploadedFile,
  UseFilters,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import type { Request, Response } from 'express';
import { createReadStream } from 'fs';
import { ApiKeyGuard } from '../common/api-key.guard';
import { RateLimitGuard } from '../common/rate-limit.guard';
import { MulterExceptionFilter } from './multer-exception.filter';
import { StorageService } from './storage.service';
import { uploadMulterOptions } from './upload.multer';

@Controller()
export class StorageController {
  constructor(private readonly storage: StorageService) {}

  /**
   * Upload file. Terima multipart/form-data dengan field `file` dan `fileName`.
   * Mengembalikan { publicUrl } — URL absolut bila PUBLIC_BASE_URL di-set,
   * selain itu relatif (/uploads/...).
   */
  @Post('upload')
  @UseGuards(RateLimitGuard)
  @UseFilters(MulterExceptionFilter)
  @UseInterceptors(FileInterceptor('file', uploadMulterOptions))
  async upload(
    @UploadedFile() file: Express.Multer.File,
    @Body('fileName') fileName: string,
  ) {
    if (!file) throw new BadRequestException('File wajib diisi.');
    const { safeName } = await this.storage.commit(
      file.path,
      file.size,
      file.mimetype,
      fileName,
    );
    const base = process.env.PUBLIC_BASE_URL?.replace(/\/+$/, '') ?? '';
    const publicUrl = `${base}/uploads/${safeName}`;
    return { publicUrl };
  }

  /**
   * Sajikan file dari UPLOADS_ROOT. Mendukung HTTP Range agar video bisa
   * di-seek dan diputar streaming.
   */
  @Get('uploads/*path')
  async serve(@Req() req: Request, @Res() res: Response) {
    const relative = this.relativeFromReq(req);
    const info = await this.storage.statFile(relative);
    if (!info) throw new NotFoundException('Not found');

    const { absolutePath, size } = info;
    const contentType = this.storage.contentType(absolutePath);
    // Nama file mengandung timestamp unik -> aman di-cache permanen.
    const cacheControl = 'public, max-age=31536000, immutable';

    const rangeHeader = req.headers['range'];
    if (rangeHeader) {
      const match = /bytes=(\d*)-(\d*)/.exec(rangeHeader);
      let start = match && match[1] ? parseInt(match[1], 10) : 0;
      let end = match && match[2] ? parseInt(match[2], 10) : size - 1;
      if (Number.isNaN(start) || start < 0) start = 0;
      if (Number.isNaN(end) || end >= size) end = size - 1;
      if (start > end) {
        res
          .status(416)
          .set({
            'Content-Range': `bytes */${size}`,
            'Accept-Ranges': 'bytes',
          })
          .end();
        return;
      }

      res.status(206).set({
        'Content-Type': contentType,
        'Content-Length': String(end - start + 1),
        'Content-Range': `bytes ${start}-${end}/${size}`,
        'Accept-Ranges': 'bytes',
        'Cache-Control': cacheControl,
      });
      createReadStream(absolutePath, { start, end }).pipe(res);
      return;
    }

    res.status(200).set({
      'Content-Type': contentType,
      'Content-Length': String(size),
      'Accept-Ranges': 'bytes',
      'Cache-Control': cacheControl,
    });
    createReadStream(absolutePath).pipe(res);
  }

  /**
   * Hapus file berdasarkan path-nya, mis. DELETE /uploads/acara-id/foto.jpg
   * Idempotent: tetap 200 walau file sudah tidak ada.
   */
  @Delete('uploads/*path')
  @HttpCode(200)
  @UseGuards(ApiKeyGuard)
  async remove(@Req() req: Request) {
    const relative = this.relativeFromReq(req);
    const deleted = await this.storage.delete(relative);
    return { deleted };
  }

  /** Ambil path relatif (di bawah /uploads/) dari URL request, sudah di-decode. */
  private relativeFromReq(req: Request): string {
    let pathname: string;
    try {
      pathname = decodeURIComponent(req.path);
    } catch {
      throw new BadRequestException('Path tidak valid.');
    }
    return pathname.replace(/^\/+/, '').replace(/^uploads\/?/, '');
  }
}
