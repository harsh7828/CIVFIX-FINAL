const multer = require('multer');
const cloudinary = require('../config/cloudinary');
const path = require('path');
const fs = require('fs');

// ─── Custom Cloudinary v2 Storage Engine ──────────────────────────────────────
// Replaces multer-storage-cloudinary which only supports cloudinary v1.
// Uses cloudinary v2's upload_stream API directly.
class CloudinaryStorageV2 {
  constructor(options = {}) {
    this.folder = options.folder || 'civiq';
    this.allowedFormats = options.allowedFormats || ['jpg', 'jpeg', 'png', 'webp'];
    this.transformation = options.transformation || [
      { width: 1200, height: 1200, crop: 'limit', quality: 'auto' },
    ];
  }

  _handleFile(req, file, cb) {
    const uploadStream = cloudinary.uploader.upload_stream(
      {
        folder: this.folder,
        allowed_formats: this.allowedFormats,
        transformation: this.transformation,
        resource_type: 'image',
      },
      (error, result) => {
        if (error) {
          return cb(new Error(`Cloudinary upload failed: ${error.message}`));
        }
        // Expose result fields so controllers can access them via req.files[i]
        cb(null, {
          fieldname: file.fieldname,
          originalname: file.originalname,
          encoding: file.encoding,
          mimetype: file.mimetype,
          path: result.secure_url,       // URL — used as imageUrl in controllers
          filename: result.public_id,    // public_id for deletion
          public_id: result.public_id,
          location: result.secure_url,   // alias used by some controllers
          size: result.bytes,
          width: result.width,
          height: result.height,
          format: result.format,
        });
      }
    );

    file.stream.pipe(uploadStream);
  }

  _removeFile(req, file, cb) {
    if (file.public_id) {
      cloudinary.uploader.destroy(file.public_id, cb);
    } else {
      cb(null);
    }
  }
}

// ─── Storage Selection ────────────────────────────────────────────────────────
let storage;

const hasCloudinary =
  process.env.CLOUDINARY_CLOUD_NAME &&
  process.env.CLOUDINARY_API_KEY &&
  process.env.CLOUDINARY_API_SECRET &&
  process.env.CLOUDINARY_CLOUD_NAME !== 'your_cloud_name';

if (hasCloudinary) {
  console.log('📁 Upload storage: Cloudinary');
  storage = new CloudinaryStorageV2({
    folder: 'civiq',
    allowedFormats: ['jpg', 'jpeg', 'png', 'webp'],
    transformation: [{ width: 1200, height: 1200, crop: 'limit', quality: 'auto' }],
  });
} else {
  console.log('📁 Upload storage: Local disk (Cloudinary not configured)');
  const uploadsDir = path.join(__dirname, '..', 'uploads');
  if (!fs.existsSync(uploadsDir)) {
    fs.mkdirSync(uploadsDir, { recursive: true });
  }

  storage = multer.diskStorage({
    destination: (req, file, cb) => {
      cb(null, uploadsDir);
    },
    filename: (req, file, cb) => {
      const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1e9);
      const ext = path.extname(file.originalname);
      cb(null, `civiq-${uniqueSuffix}${ext}`);
    },
  });
}

// ─── File Filter ──────────────────────────────────────────────────────────────
const fileFilter = (req, file, cb) => {
  const allowedTypes = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp'];
  if (allowedTypes.includes(file.mimetype)) {
    cb(null, true);
  } else {
    cb(new Error('Only JPEG, PNG, and WebP images are allowed'), false);
  }
};

// ─── Multer Instance ──────────────────────────────────────────────────────────
const upload = multer({
  storage,
  fileFilter,
  limits: {
    fileSize: 10 * 1024 * 1024, // 10 MB
    files: 5,
  },
});

module.exports = upload;
