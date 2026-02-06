# RAG Backend

Production-ready RAG (Retrieval-Augmented Generation) backend built with Node.js.

## Features

- **Document Processing**: PDF, TXT, DOCX support with intelligent chunking
- **Vector Storage**: ChromaDB for efficient similarity search
- **Embeddings**: MiniLM-L6-v2 (free, runs locally)
- **LLM**: Perplexity API with Sonar model
- **Streaming**: Real-time response streaming
- **Security**: Helmet, rate limiting, file validation
- **Logging**: Winston for comprehensive logging
- **Error Handling**: Robust error handling throughout

## Setup

1. Install dependencies:
```bash
npm install
```

2. Configure environment variables in `.env`:
```env
PORT=3000
PERPLEXITY_API_KEY=your_api_key_here
CHROMA_PATH=./chroma_db
UPLOAD_DIR=./uploads
MAX_FILE_SIZE=10485760
```

3. Start the server:
```bash
npm start
```

For development with auto-reload:
```bash
npm run dev
```

## API Endpoints

### Document Management

**Upload File**
```bash
POST /api/documents/upload
Content-Type: multipart/form-data

file: <PDF/TXT/DOCX file>
```

**Upload Text**
```bash
POST /api/documents/upload-text
Content-Type: application/json

{
  "text": "Your text content here",
  "metadata": {
    "source": "manual",
    "category": "example"
  }
}
```

**Delete Document**
```bash
DELETE /api/documents/document/:id
```

**Clear All Documents**
```bash
DELETE /api/documents/clear
```

**Get Statistics**
```bash
GET /api/documents/stats
```

### Query

**Standard Query**
```bash
POST /api/query
Content-Type: application/json

{
  "question": "What is the main topic?"
}

Response:
{
  "answer": "The answer based on context...",
  "sources": [
    {
      "content": "Relevant excerpt...",
      "metadata": {...},
      "relevance": "0.85"
    }
  ],
  "confidence": "0.85"
}
```

**Streaming Query**
```bash
POST /api/query-stream
Content-Type: application/json

{
  "question": "What is the main topic?"
}

Response: Server-Sent Events (SSE) stream
```

### Health Check
```bash
GET /health
```

## Architecture

```
src/
├── services/
│   ├── embeddingService.js    # MiniLM embeddings
│   ├── llmService.js           # Perplexity API integration
│   ├── vectorStoreService.js   # ChromaDB operations
│   ├── documentProcessor.js    # File processing & chunking
│   └── ragService.js           # RAG orchestration
├── routes/
│   ├── documents.js            # Document management
│   └── query.js                # Query endpoints
├── utils/
│   └── logger.js               # Winston logger
└── server.js                   # Express app
```

## Configuration

- **Chunk Size**: 1000 characters (configurable in documentProcessor.js)
- **Chunk Overlap**: 200 characters
- **Top K Results**: 5 documents
- **Relevance Threshold**: 0.7
- **Rate Limit**: 100 requests per 15 minutes
- **Max File Size**: 10MB

## Error Handling

All endpoints return consistent error responses:
```json
{
  "error": "Error message description"
}
```

## Logging

Logs are stored in:
- `logs/error.log` - Error level logs
- `logs/combined.log` - All logs
- Console output with colors (development)

## Security Features

- Helmet.js for HTTP headers
- Rate limiting per IP
- File type validation
- File size limits
- CORS enabled
- Input validation

## Performance

- Embeddings cached in memory
- Vector search optimized with HNSW
- Streaming responses for better UX
- Efficient chunking strategy

## Notes

- First run downloads MiniLM model (~80MB)
- Requires Perplexity API key
- ChromaDB runs in-process (no separate server needed)
