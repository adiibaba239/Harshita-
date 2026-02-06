import express from 'express';
import multer from 'multer';
import { v4 as uuidv4 } from 'uuid';
import path from 'path';
import fs from 'fs/promises';
import documentProcessor from '../services/documentProcessor.js';
import vectorStoreService from '../services/vectorStoreService.js';
import logger from '../utils/logger.js';

const router = express.Router();

const storage = multer.diskStorage({
  destination: async (req, file, cb) => {
    const uploadDir = process.env.UPLOAD_DIR || './uploads';
    await fs.mkdir(uploadDir, { recursive: true });
    cb(null, uploadDir);
  },
  filename: (req, file, cb) => {
    const uniqueName = `${uuidv4()}${path.extname(file.originalname)}`;
    cb(null, uniqueName);
  }
});

const upload = multer({
  storage,
  limits: { fileSize: parseInt(process.env.MAX_FILE_SIZE) || 10485760 },
  fileFilter: (req, file, cb) => {
    const allowedTypes = ['.pdf', '.txt', '.docx'];
    const ext = path.extname(file.originalname).toLowerCase();
    if (allowedTypes.includes(ext)) {
      cb(null, true);
    } else {
      cb(new Error('Invalid file type. Only PDF, TXT, and DOCX are allowed.'));
    }
  }
});

router.post('/upload', upload.single('file'), async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ error: 'No file uploaded' });
    }

    logger.info(`Processing uploaded file: ${req.file.originalname}`);

    const documents = await documentProcessor.processFile(
      req.file.path,
      req.file.originalname
    );

    await vectorStoreService.addDocuments(documents);

    await fs.unlink(req.file.path);

    res.json({
      message: 'File uploaded and processed successfully',
      filename: req.file.originalname,
      chunks: documents.length
    });
  } catch (error) {
    logger.error('Upload error:', error);
    res.status(500).json({ error: error.message });
  }
});

router.post('/upload-text', express.json(), async (req, res) => {
  try {
    const { text, metadata = {} } = req.body;

    if (!text) {
      return res.status(400).json({ error: 'Text content is required' });
    }

    const chunks = documentProcessor.chunkText(text);
    const documents = chunks.map(chunk => ({
      id: uuidv4(),
      content: chunk,
      metadata: {
        ...metadata,
        timestamp: new Date().toISOString()
      }
    }));

    await vectorStoreService.addDocuments(documents);

    res.json({
      message: 'Text uploaded successfully',
      chunks: documents.length
    });
  } catch (error) {
    logger.error('Text upload error:', error);
    res.status(500).json({ error: error.message });
  }
});

router.delete('/document/:id', async (req, res) => {
  try {
    await vectorStoreService.deleteDocument(req.params.id);
    res.json({ message: 'Document deleted successfully' });
  } catch (error) {
    logger.error('Delete error:', error);
    res.status(500).json({ error: error.message });
  }
});

router.delete('/clear', async (req, res) => {
  try {
    await vectorStoreService.clearCollection();
    res.json({ message: 'All documents cleared successfully' });
  } catch (error) {
    logger.error('Clear error:', error);
    res.status(500).json({ error: error.message });
  }
});

router.get('/stats', async (req, res) => {
  try {
    const stats = await vectorStoreService.getStats();
    res.json(stats);
  } catch (error) {
    logger.error('Stats error:', error);
    res.status(500).json({ error: error.message });
  }
});

export default router;
