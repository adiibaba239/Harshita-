import vectorStoreService from './vectorStoreService.js';
import llmService from './llmService.js';
import logger from '../utils/logger.js';

class RAGService {
  constructor() {
    this.topK = 5;
    this.relevanceThreshold = 0.7;
  }

  async query(question) {
    try {
      logger.info(`Processing query: ${question}`);

      // Retrieve relevant documents
      const relevantDocs = await vectorStoreService.search(question, this.topK);

      if (relevantDocs.length === 0) {
        return {
          answer: 'I don\'t have enough information to answer this question.',
          sources: [],
          confidence: 0
        };
      }

      // Filter by relevance threshold
      const filteredDocs = relevantDocs.filter(
        doc => (1 - doc.distance) >= this.relevanceThreshold
      );

      if (filteredDocs.length === 0) {
        return {
          answer: 'I couldn\'t find relevant information to answer this question.',
          sources: [],
          confidence: 0
        };
      }

      // Prepare context
      const context = filteredDocs
        .map((doc, idx) => `[${idx + 1}] ${doc.content}`)
        .join('\n\n');

      // Generate response
      const answer = await llmService.generateResponse(question, context);

      return {
        answer,
        sources: filteredDocs.map(doc => ({
          content: doc.content.substring(0, 200) + '...',
          metadata: doc.metadata,
          relevance: (1 - doc.distance).toFixed(2)
        })),
        confidence: Math.max(...filteredDocs.map(doc => 1 - doc.distance)).toFixed(2)
      };
    } catch (error) {
      logger.error('RAG query error:', error);
      throw error;
    }
  }

  async streamQuery(question) {
    try {
      const relevantDocs = await vectorStoreService.search(question, this.topK);

      if (relevantDocs.length === 0) {
        throw new Error('No relevant documents found');
      }

      const context = relevantDocs
        .map((doc, idx) => `[${idx + 1}] ${doc.content}`)
        .join('\n\n');

      const stream = await llmService.streamResponse(question, context);

      return {
        stream,
        sources: relevantDocs.map(doc => ({
          content: doc.content.substring(0, 200) + '...',
          metadata: doc.metadata,
          relevance: (1 - doc.distance).toFixed(2)
        }))
      };
    } catch (error) {
      logger.error('RAG stream query error:', error);
      throw error;
    }
  }
}

export default new RAGService();
