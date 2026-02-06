import express from 'express';
import ragService from '../services/ragService.js';
import logger from '../utils/logger.js';

const router = express.Router();

router.post('/query', express.json(), async (req, res) => {
  try {
    const { question } = req.body;

    if (!question) {
      return res.status(400).json({ error: 'Question is required' });
    }

    logger.info(`Received query: ${question}`);

    const result = await ragService.query(question);

    res.json(result);
  } catch (error) {
    logger.error('Query error:', error);
    res.status(500).json({ error: error.message });
  }
});

router.post('/query-stream', express.json(), async (req, res) => {
  try {
    const { question } = req.body;

    if (!question) {
      return res.status(400).json({ error: 'Question is required' });
    }

    logger.info(`Received streaming query: ${question}`);

    const { stream, sources } = await ragService.streamQuery(question);

    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Connection', 'keep-alive');

    res.write(`data: ${JSON.stringify({ type: 'sources', sources })}\n\n`);

    stream.on('data', (chunk) => {
      const lines = chunk.toString().split('\n').filter(line => line.trim());
      for (const line of lines) {
        if (line.startsWith('data: ')) {
          res.write(`${line}\n\n`);
        }
      }
    });

    stream.on('end', () => {
      res.write('data: [DONE]\n\n');
      res.end();
    });

    stream.on('error', (error) => {
      logger.error('Stream error:', error);
      res.write(`data: ${JSON.stringify({ type: 'error', error: error.message })}\n\n`);
      res.end();
    });
  } catch (error) {
    logger.error('Query stream error:', error);
    res.status(500).json({ error: error.message });
  }
});

export default router;
