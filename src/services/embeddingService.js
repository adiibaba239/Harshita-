import { pipeline } from '@xenova/transformers';
import logger from '../utils/logger.js';

class EmbeddingService {
  constructor() {
    this.embedder = null;
    this.modelName = 'Xenova/all-MiniLM-L6-v2';
  }

  async initialize() {
    if (!this.embedder) {
      logger.info('Loading embedding model...');
      this.embedder = await pipeline('feature-extraction', this.modelName);
      logger.info('Embedding model loaded successfully');
    }
  }

  async generateEmbedding(text) {
    await this.initialize();
    const output = await this.embedder(text, { pooling: 'mean', normalize: true });
    return Array.from(output.data);
  }

  async generateEmbeddings(texts) {
    return Promise.all(texts.map(text => this.generateEmbedding(text)));
  }
}

export default new EmbeddingService();
