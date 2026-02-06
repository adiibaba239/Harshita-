import axios from 'axios';
import logger from '../utils/logger.js';

class LLMService {
  constructor() {
    this.apiKey = process.env.PERPLEXITY_API_KEY;
    this.baseURL = 'https://api.perplexity.ai';
    this.model = 'sonar';
  }

  async generateResponse(query, context) {
    try {
      const messages = [
        {
          role: 'system',
          content: 'You are a helpful assistant. Answer questions based on the provided context. If the context doesn\'t contain relevant information, say so.'
        },
        {
          role: 'user',
          content: `Context:\n${context}\n\nQuestion: ${query}`
        }
      ];

      const response = await axios.post(
        `${this.baseURL}/chat/completions`,
        {
          model: this.model,
          messages: messages,
          temperature: 0.7,
          max_tokens: 1000
        },
        {
          headers: {
            'Authorization': `Bearer ${this.apiKey}`,
            'Content-Type': 'application/json'
          }
        }
      );

      return response.data.choices[0].message.content;
    } catch (error) {
      logger.error('LLM generation error:', error.response?.data || error.message);
      throw new Error('Failed to generate response from LLM');
    }
  }

  async streamResponse(query, context) {
    try {
      const messages = [
        {
          role: 'system',
          content: 'You are a helpful assistant. Answer questions based on the provided context.'
        },
        {
          role: 'user',
          content: `Context:\n${context}\n\nQuestion: ${query}`
        }
      ];

      const response = await axios.post(
        `${this.baseURL}/chat/completions`,
        {
          model: this.model,
          messages: messages,
          temperature: 0.7,
          max_tokens: 1000,
          stream: true
        },
        {
          headers: {
            'Authorization': `Bearer ${this.apiKey}`,
            'Content-Type': 'application/json'
          },
          responseType: 'stream'
        }
      );

      return response.data;
    } catch (error) {
      logger.error('LLM streaming error:', error.response?.data || error.message);
      throw new Error('Failed to stream response from LLM');
    }
  }
}

export default new LLMService();
