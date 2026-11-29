const express = require('express');
const path = require('path');
const fs = require('fs');
const { requireAuth } = require('../middleware/auth');

const router = express.Router();

const UPLOAD_DIR = path.join(__dirname, '../../uploads');
if (!fs.existsSync(UPLOAD_DIR)) fs.mkdirSync(UPLOAD_DIR, { recursive: true });

const ALLOWED_MIME = ['image/jpeg', 'image/png', 'image/webp', 'application/pdf', 'video/mp4', 'video/quicktime'];
const EXT_MAP = {
  'image/jpeg':       '.jpg',
  'image/png':        '.png',
  'image/webp':       '.webp',
  'application/pdf':  '.pdf',
  'video/mp4':        '.mp4',
  'video/quicktime':  '.mov',
};
const MAX_BYTES          = 10 * 1024 * 1024; // 10 MB for images/docs
const MAX_BYTES_VIDEO    = 80 * 1024 * 1024; // 80 MB for videos

// POST /api/uploads
// Body: { base64: string, fileName: string, mimeType: string }
// Returns: { url, filename, size }
router.post('/', requireAuth, (req, res) => {
  const { base64, fileName, mimeType } = req.body;

  if (!base64 || !mimeType) {
    return res.status(400).json({ error: 'base64 and mimeType are required' });
  }

  if (!ALLOWED_MIME.includes(mimeType)) {
    return res.status(400).json({ error: 'Only JPEG, PNG, WebP, PDF, and MP4/MOV video files are allowed' });
  }

  let buffer;
  try {
    buffer = Buffer.from(base64, 'base64');
  } catch {
    return res.status(400).json({ error: 'Invalid base64 data' });
  }

  const isVideo = mimeType.startsWith('video/');
  const limit   = isVideo ? MAX_BYTES_VIDEO : MAX_BYTES;
  if (buffer.length > limit) {
    return res.status(400).json({ error: isVideo ? 'Video exceeds 80 MB limit' : 'File exceeds 10 MB limit' });
  }

  const ext = EXT_MAP[mimeType] || path.extname(fileName || '').toLowerCase() || '.bin';
  const filename = `${Date.now()}-${Math.random().toString(36).slice(2)}${ext}`;
  const filepath = path.join(UPLOAD_DIR, filename);

  fs.writeFile(filepath, buffer, (err) => {
    if (err) {
      console.error('Upload write error:', err.message);
      return res.status(500).json({ error: 'Failed to save file' });
    }
    // Build a full absolute URL so mobile clients can load it directly.
    // BACKEND_PUBLIC_URL must be set to the LAN address when running on a local network,
    // e.g. http://192.168.100.3:4000
    const base = (process.env.BACKEND_PUBLIC_URL || `http://localhost:${process.env.PORT || 4000}`).replace(/\/$/, '');
    const url  = `${base}/uploads/${filename}`;
    res.json({ url, filename, size: buffer.length });
  });
});

module.exports = router;
