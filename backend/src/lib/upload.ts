import multer from 'multer';
import { badRequest } from './errors';

const ALLOWED: Record<string, Buffer[]> = {
  'image/jpeg': [Buffer.from([0xff, 0xd8, 0xff])],
  'image/png': [Buffer.from([0x89, 0x50, 0x4e, 0x47])],
  'image/webp': [Buffer.from('RIFF')],
  'image/gif': [Buffer.from('GIF8')],
  'application/pdf': [Buffer.from('%PDF')],
  'application/dicom': [],
};

export const uploader = (maxMb: number, imagesOnly = false) =>
  multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: maxMb * 1024 * 1024, files: 1 },
    fileFilter: (_req, file, cb) => {
      const ok = file.mimetype in ALLOWED && (!imagesOnly || file.mimetype.startsWith('image/'));
      if (ok) cb(null, true);
      else cb(badRequest('Unsupported file type'));
    },
  });

/** Check magic bytes so a renamed file cannot pass as an image/PDF. */
export function assertFileContent(file: Express.Multer.File) {
  const sigs = ALLOWED[file.mimetype];
  if (!sigs) throw badRequest('Unsupported file type');
  if (sigs.length && !sigs.some((s) => file.buffer.subarray(0, s.length).equals(s)))
    throw badRequest('File content does not match its type');
}
