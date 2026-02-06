import pdf from 'pdf-parse';
import mammoth from 'mammoth';
import fs from 'fs/promises';
import { v4 as uuidv4 } from 'uuid';
import logger from '../utils/logger.js';

class DocumentProcessor {
  constructor() {
    this.chunkSize = 1000;
    this.chunkOverlap = 200;
  }

  async processFile(filePath, filename) {
    const ext = filename.split('.').pop().toLowerCase();
    let text = '';

    try {
      switch (ext) {
        case 'pdf':
          text = await this.processPDF(filePath);
          break;
        case 'txt':
          text = await this.processText(filePath);
          break;
        case 'docx':
          text = await this.processDocx(filePath);
          break;
        default:
          throw new Error(`Unsupported file type: ${ext}`);
      }

      const chunks = this.chunkText(text);
      return chunks.map(chunk => ({
        id: uuidv4(),
        content: chunk,
        metadata: {
          filename,
          timestamp: new Date().toISOString()
        }
      }));
    } catch (error) {
      logger.error(`Error processing file ${filename}:`, error);
      throw error;
    }
  }

  async processPDF(filePath) {
    const dataBuffer = await fs.readFile(filePath);
    const data = await pdf(dataBuffer);
    return data.text;
  }

  async processText(filePath) {
    return await fs.readFile(filePath, 'utf-8');
  }

  async processDocx(filePath) {
    const buffer = await fs.readFile(filePath);
    const result = await mammoth.extractRawText({ buffer });
    return result.value;
  }

  chunkText(text) {
    const chunks = [];
    const sentences = text.match(/[^.!?]+[.!?]+/g) || [text];
    let currentChunk = '';

    for (const sentence of sentences) {
      if ((currentChunk + sentence).length > this.chunkSize && currentChunk) {
        chunks.push(currentChunk.trim());
        currentChunk = currentChunk.slice(-this.chunkOverlap) + sentence;
      } else {
        currentChunk += sentence;
      }
    }

    if (currentChunk) {
      chunks.push(currentChunk.trim());
    }

    return chunks.filter(chunk => chunk.length > 0);
  }
}

export default new DocumentProcessor();
