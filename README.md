# storage_povkita_id

Backend NestJS khusus untuk **upload, menyajikan (get), dan menghapus file**
dari project `povkita_id`. Semua aktivitas upload yang sebelumnya ditangani di
dalam `povkita_id` (Next.js) sekarang dipindahkan ke service ini.

## Endpoint

| Method   | Path                  | Keterangan                                                        |
| -------- | --------------------- | ----------------------------------------------------------------- |
| `POST`   | `/upload`             | Upload file (multipart: field `file` + `fileName`). Return `{ publicUrl }`. |
| `GET`    | `/uploads/<path>`     | Sajikan file. Mendukung HTTP Range (video streaming/seek).        |
| `DELETE` | `/uploads/<path>`     | Hapus file. Idempotent. Return `{ deleted }`.                     |
| `GET`    | `/health`             | Health check.                                                     |

### Validasi upload (identik dengan povkita_id)

- **MIME diizinkan:** JPEG, PNG, WebP, WebM, MP4, dan audio (webm/ogg/mp4/mpeg/wav).
- **Batas ukuran:** gambar 10 MB, video 200 MB, audio 50 MB.
- **Rate limit:** 40 upload / 60 detik per IP.
- **Path traversal:** nama file disanitasi & diverifikasi tetap di dalam `UPLOAD_DIR`.

## Konfigurasi (`.env`)

Salin `.env.example` menjadi `.env`:

```
PORT=4000
UPLOAD_DIR=                       # kosong = ./uploads ; produksi = path persisten di luar deploy
PUBLIC_BASE_URL=http://localhost:4000   # untuk membentuk publicUrl absolut
CORS_ORIGIN=http://localhost:3000       # origin povkita_id, dipisah koma
STORAGE_API_KEY=                  # lindungi POST/DELETE; client kirim header x-api-key
```

## Menjalankan

```bash
yarn install
yarn dev           # mode watch
# atau
yarn build && yarn start:prod
```

## Contoh pemakaian

```bash
# Upload (publik, tanpa API key — sama seperti perilaku lama povkita_id)
curl -F "file=@foto.jpg" -F "fileName=covers/acara.jpg" \
  http://localhost:4000/upload
# -> { "publicUrl": "http://localhost:4000/uploads/covers/acara.jpg" }

# Get
curl http://localhost:4000/uploads/covers/acara.jpg --output out.jpg

# Delete
curl -X DELETE -H "x-api-key: <STORAGE_API_KEY>" \
  http://localhost:4000/uploads/covers/acara.jpg
```

## Integrasi dari povkita_id

Set env di `povkita_id`:

```
NEXT_PUBLIC_STORAGE_URL=http://localhost:4000   # base URL service ini
STORAGE_API_KEY=<key yang sama>                 # untuk delete dari server-side
```

`lib/upload.ts` dan `lib/delete-upload.ts` di povkita_id memanggil service ini.
"# storage_povkita_id" 
