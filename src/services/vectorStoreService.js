import { ChromaClient } from 'chromadb';
import embeddingService from './embeddingService.js';
import logger from '../utils/logger.js';

class VectorStoreService {
  constructor() {
    this.client = null;
    this.collection = null;
    this.collectionName = 'documents';
  }

  async initialize() {
    if (!this.client) {
      this.client = new ChromaClient({ path: process.env.CHROMA_PATH || './chroma_db' });
      
      try {
        this.collection = await this.client.getOrCreateCollection({
          name: this.collectionName,
          metadata: { 'hnsw:space': 'cosine' }
        });
        logger.info('Vector store initialized');
      } catch (error) {
        logger.error('Vector store initialization error:', error);
        throw error;
      }
    }
  }

  async addDocuments(documents) {
    await this.initialize();
    
    const ids = documents.map(doc => doc.id);
    const texts = documents.map(doc => doc.content);
    const metadatas = documents.map(doc => doc.metadata || {});
    
    const embeddings = await embeddingService.generateEmbeddings(texts);
    
    await this.collection.add({
      ids,
      embeddings,
      documents: texts,
      metadatas
    });
    
    logger.info(`Added ${documents.length} documents to vector store`);
  }

  async search(query, topK = 5) {
    await this.initialize();
    
    const queryEmbedding = await embeddingService.generateEmbedding(query);
    
    const results = await this.collection.query({
      queryEmbeddings: [queryEmbedding],
      nResults: topK
    });
    
    return results.documents[0].map((doc, idx) => ({
      content: doc,
      metadata: results.metadatas[0][idx],
      distance: results.distances[0][idx]
    }));
  }

  async deleteDocument(id) {
    await this.initialize();
    await this.collection.delete({ ids: [id] });
    logger.info(`Deleted document: ${id}`);
  }

  async clearCollection() {
    await this.initialize();
    await this.client.deleteCollection({ name: this.collectionName });
    this.collection = await this.client.createCollection({
      name: this.collectionName,
      metadata: { 'hnsw:space': 'cosine' }
    });
    logger.info('Collection cleared');
  }

  async getStats() {
    await this.initialize();
    const count = await this.collection.count();
    return { documentCount: count };
  }
}

export default new VectorStoreService();
