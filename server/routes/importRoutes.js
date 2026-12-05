import { Router } from 'express';
import multer from 'multer';
import { requireAuth } from '../middleware/authMiddleware.js';
import { previewImport, confirmImport } from '../controllers/importController.js';
import { AppError } from '../utils/AppError.js';

const router = Router();

const MAX_FILE_SIZE_BYTES = 5 * 1024 * 1024; // 5 MB

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: MAX_FILE_SIZE_BYTES,
    files: 1,
  },
  fileFilter(_req, file, cb) {
    const allowedMime = [
      'text/csv',
      'application/csv',
      'application/vnd.ms-excel',
      'text/plain',
      'application/octet-stream',
    ];
    const hasCsvExt = file.originalname?.toLowerCase().endsWith('.csv');
    if (hasCsvExt || allowedMime.includes(file.mimetype)) {
      return cb(null, true);
    }
    return cb(new AppError('Only CSV files are accepted.', 400));
  },
});

function handleSingleUpload(req, res, next) {
  upload.single('file')(req, res, (err) => {
    if (!err) return next();
    if (err instanceof multer.MulterError && err.code === 'LIMIT_FILE_SIZE') {
      return next(new AppError('CSV file exceeds the 5 MB upload limit.', 400));
    }
    return next(err);
  });
}

router.use(requireAuth);

router.post('/preview', handleSingleUpload, previewImport);
router.post('/confirm', confirmImport);

export default router;
