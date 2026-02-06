# RAG Backend Architecture

## System Overview

```
┌─────────────────────────────────────────────────────────────────┐
│                         Client Layer                             │
│  (Frontend: Web/Mobile App with Audio Recording Capability)     │
└────────────────────┬────────────────────────────────────────────┘
                     │
                     ▼
┌─────────────────────────────────────────────────────────────────┐
│                      API Gateway Layer                           │
│  • Express.js Server                                             │
│  • Rate Limiting & Security (Helmet)                             │
│  • CORS & Request Validation                                     │
└────────────────────┬────────────────────────────────────────────┘
                     │
        ┌────────────┴────────────┐
        ▼                         ▼
┌──────────────────┐    ┌──────────────────────┐
│  Document Routes │    │    Query Routes      │
│  /api/documents  │    │    /api/query        │
└────────┬─────────┘    └──────────┬───────────┘
         │                         │
         ▼                         ▼
┌─────────────────────────────────────────────────────────────────┐
│                      Service Layer                               │
│                                                                   │
│  ┌──────────────────┐  ┌──────────────────┐  ┌───────────────┐ │
│  │   Document       │  │   RAG Service    │  │  LLM Service  │ │
│  │   Processor      │  │                  │  │  (Perplexity) │ │
│  │  • PDF Parser    │  │  • Query Handler │  │  • Sonar      │ │
│  │  • TXT Parser    │  │  • Context Build │  │  • Streaming  │ │
│  │  • DOCX Parser   │  │  • Relevance     │  └───────────────┘ │
│  │  • CSV Parser    │  │    Filtering     │                     │
│  │  • Chunking      │  └──────────────────┘                     │
│  └──────────────────┘                                            │
│                                                                   │
│  ┌──────────────────┐  ┌──────────────────┐                     │
│  │   Embedding      │  │  Vector Store    │                     │
│  │   Service        │  │  Service         │                     │
│  │  • MiniLM-L6-v2  │  │  • ChromaDB      │                     │
│  │  • Local Model   │  │  • HNSW Index    │                     │
│  │  • Caching       │  │  • Cosine Sim    │                     │
│  └──────────────────┘  └──────────────────┘                     │
└─────────────────────────────────────────────────────────────────┘
                     │
                     ▼
┌─────────────────────────────────────────────────────────────────┐
│                      Storage Layer                               │
│  • ChromaDB (Vector Database)                                    │
│  • File System (Temporary Uploads)                               │
│  • Logs (Winston)                                                │
└─────────────────────────────────────────────────────────────────┘
```

## Current Architecture Components

### 1. API Layer
- **Express.js**: REST API framework
- **Security**: Helmet, CORS, rate limiting
- **Validation**: File type, size, input validation
- **Error Handling**: Centralized error middleware

### 2. Document Processing Pipeline
```
File Upload → Type Detection → Parser Selection → Text Extraction → 
Chunking (1000 chars, 200 overlap) → Embedding Generation → Vector Storage
```

**Supported Formats:**
- PDF (pdf-parse)
- TXT (native fs)
- DOCX (mammoth)
- CSV (needs implementation)

### 3. Embedding Service
- **Model**: all-MiniLM-L6-v2 (384 dimensions)
- **Runtime**: Local, no API calls
- **Caching**: In-memory model cache
- **Performance**: ~80MB model, fast inference

### 4. Vector Store
- **Database**: ChromaDB (in-process)
- **Index**: HNSW for fast similarity search
- **Distance**: Cosine similarity
- **Features**: Add, search, delete, clear

### 5. RAG Service
- **Retrieval**: Top-K (5) relevant documents
- **Filtering**: Relevance threshold (0.7)
- **Context Building**: Concatenated chunks with numbering
- **Generation**: Perplexity Sonar model

### 6. LLM Integration
- **Provider**: Perplexity API
- **Model**: Sonar
- **Modes**: Standard & streaming responses
- **Context**: System prompt + retrieved context + user query

---

## Audio Input Integration Plan

### Architecture Extension for Audio

```
┌─────────────────────────────────────────────────────────────────┐
│                    Audio Input Flow                              │
└─────────────────────────────────────────────────────────────────┘

Client (Browser/Mobile)
    │
    ├─ Record Audio (MediaRecorder API / Native)
    │  • Format: WebM, WAV, MP3
    │  • Max Duration: 60s
    │
    ▼
Upload Audio File
    │
    ▼
┌─────────────────────────────────────────────────────────────────┐
│              NEW: Audio Processing Service                       │
│                                                                   │
│  ┌──────────────────────────────────────────────────────────┐   │
│  │  Speech-to-Text (STT) Service                            │   │
│  │                                                           │   │
│  │  Option 1: OpenAI Whisper API (Recommended)             │   │
│  │  • Endpoint: /v1/audio/transcriptions                    │   │
│  │  • Model: whisper-1                                      │   │
│  │  • Accuracy: High, multilingual                          │   │
│  │  • Cost: $0.006/minute                                   │   │
│  │                                                           │   │
│  │  Option 2: AssemblyAI                                    │   │
│  │  • Real-time & batch transcription                       │   │
│  │  • Speaker diarization                                   │   │
│  │  • Cost: $0.00025/second                                 │   │
│  │                                                           │   │
│  │  Option 3: Google Cloud Speech-to-Text                   │   │
│  │  • High accuracy                                         │   │
│  │  • 60 min/month free                                     │   │
│  │                                                           │   │
│  │  Option 4: Whisper (Local - Free)                        │   │
│  │  • Run locally using whisper.cpp or faster-whisper      │   │
│  │  • No API costs                                          │   │
│  │  • Requires GPU for real-time performance               │   │
│  └──────────────────────────────────────────────────────────┘   │
└─────────────────────────────────────────────────────────────────┘
    │
    ▼
Text Query → Existing RAG Pipeline → Response
```

### Implementation Options

#### **Option 1: OpenAI Whisper API (Recommended for Production)**

**Pros:**
- High accuracy across languages
- Simple API integration
- No infrastructure management
- Fast processing

**Cons:**
- Requires API key & costs money
- External dependency

**Implementation:**
```javascript
// New service: src/services/audioService.js
import FormData from 'form-data';
import axios from 'axios';

async function transcribeAudio(audioFilePath) {
  const formData = new FormData();
  formData.append('file', fs.createReadStream(audioFilePath));
  formData.append('model', 'whisper-1');
  
  const response = await axios.post(
    'https://api.openai.com/v1/audio/transcriptions',
    formData,
    {
      headers: {
        'Authorization': `Bearer ${process.env.OPENAI_API_KEY}`,
        ...formData.getHeaders()
      }
    }
  );
  
  return response.data.text;
}
```

**New Endpoint:**
```
POST /api/query-audio
Content-Type: multipart/form-data
Body: audio file (webm, mp3, wav)

Response: Same as /api/query
```

---

#### **Option 2: Local Whisper (Free, Self-Hosted)**

**Pros:**
- Completely free
- No external API calls
- Privacy-friendly

**Cons:**
- Requires more server resources
- Slower without GPU
- More complex setup

**Implementation:**
```javascript
// Using faster-whisper (Python binding)
import { spawn } from 'child_process';

async function transcribeAudioLocal(audioFilePath) {
  return new Promise((resolve, reject) => {
    const python = spawn('python3', [
      'scripts/transcribe.py',
      audioFilePath
    ]);
    
    let output = '';
    python.stdout.on('data', (data) => {
      output += data.toString();
    });
    
    python.on('close', (code) => {
      if (code === 0) resolve(output.trim());
      else reject(new Error('Transcription failed'));
    });
  });
}
```

**Python Script (scripts/transcribe.py):**
```python
from faster_whisper import WhisperModel
import sys

model = WhisperModel("base", device="cpu")
segments, info = model.transcribe(sys.argv[1])
text = " ".join([segment.text for segment in segments])
print(text)
```

---

#### **Option 3: AssemblyAI (Good Balance)**

**Pros:**
- Competitive pricing
- Good accuracy
- Real-time streaming support

**Cons:**
- Requires API key

---

### Recommended Architecture Addition

```
src/
├── services/
│   ├── audioService.js          # NEW: Audio transcription
│   ├── embeddingService.js
│   ├── llmService.js
│   ├── vectorStoreService.js
│   ├── documentProcessor.js
│   └── ragService.js
├── routes/
│   ├── documents.js
│   ├── query.js
│   └── audio.js                 # NEW: Audio query routes
└── utils/
    ├── logger.js
    └── audioValidator.js        # NEW: Audio file validation
```

### New Route Implementation

```javascript
// src/routes/audio.js
import express from 'express';
import multer from 'multer';
import audioService from '../services/audioService.js';
import ragService from '../services/ragService.js';

const router = express.Router();

const upload = multer({
  storage: multer.diskStorage({
    destination: './uploads/audio',
    filename: (req, file, cb) => {
      cb(null, `${Date.now()}-${file.originalname}`);
    }
  }),
  limits: { fileSize: 25 * 1024 * 1024 }, // 25MB
  fileFilter: (req, file, cb) => {
    const allowed = ['audio/webm', 'audio/wav', 'audio/mp3', 'audio/mpeg'];
    if (allowed.includes(file.mimetype)) {
      cb(null, true);
    } else {
      cb(new Error('Invalid audio format'));
    }
  }
});

router.post('/query-audio', upload.single('audio'), async (req, res) => {
  try {
    // Transcribe audio to text
    const transcription = await audioService.transcribe(req.file.path);
    
    // Process through RAG pipeline
    const result = await ragService.query(transcription);
    
    // Cleanup
    await fs.unlink(req.file.path);
    
    res.json({
      transcription,
      ...result
    });
  } catch (error) {
    logger.error('Audio query error:', error);
    res.status(500).json({ error: error.message });
  }
});

export default router;
```

### Frontend Integration Example

```javascript
// Client-side audio recording
async function recordAndQuery() {
  const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
  const mediaRecorder = new MediaRecorder(stream);
  const chunks = [];
  
  mediaRecorder.ondataavailable = (e) => chunks.push(e.data);
  
  mediaRecorder.onstop = async () => {
    const blob = new Blob(chunks, { type: 'audio/webm' });
    const formData = new FormData();
    formData.append('audio', blob, 'recording.webm');
    
    const response = await fetch('http://localhost:3000/api/query-audio', {
      method: 'POST',
      body: formData
    });
    
    const result = await response.json();
    console.log('Transcription:', result.transcription);
    console.log('Answer:', result.answer);
  };
  
  mediaRecorder.start();
  setTimeout(() => mediaRecorder.stop(), 5000); // 5 sec recording
}
```

---

## Deployment Considerations

### Current Setup
- Single Node.js process
- In-process ChromaDB
- Local embeddings
- External LLM API

### Production Recommendations

1. **Containerization**: Docker for consistent deployment
2. **Vector DB**: Consider hosted ChromaDB or Pinecone for scale
3. **Caching**: Redis for embedding cache
4. **Load Balancing**: Multiple instances behind nginx
5. **Monitoring**: Prometheus + Grafana
6. **Audio Storage**: S3 for temporary audio files

### Environment Variables (Updated)

```env
# Existing
PORT=3000
PERPLEXITY_API_KEY=xxx
CHROMA_PATH=./chroma_db
UPLOAD_DIR=./uploads
MAX_FILE_SIZE=10485760

# New for Audio
OPENAI_API_KEY=xxx              # For Whisper API
AUDIO_UPLOAD_DIR=./uploads/audio
MAX_AUDIO_SIZE=26214400         # 25MB
MAX_AUDIO_DURATION=60           # seconds
WHISPER_MODEL=whisper-1
```

---

## Performance Metrics

### Current System
- **Document Upload**: ~2-5s (depends on file size)
- **Embedding Generation**: ~100ms per chunk
- **Vector Search**: ~50ms for top-5
- **LLM Response**: ~2-5s (Perplexity API)
- **Total Query Time**: ~3-6s

### With Audio (Estimated)
- **Audio Upload**: ~1-2s (5s audio file)
- **Transcription (Whisper API)**: ~2-4s
- **RAG Pipeline**: ~3-6s
- **Total Audio Query Time**: ~6-12s

---

## Security Considerations

### Audio-Specific
1. **File Size Limits**: Prevent large file uploads
2. **Duration Limits**: Max 60 seconds
3. **Format Validation**: Only allow safe audio formats
4. **Rate Limiting**: Stricter limits for audio endpoints
5. **Temporary Storage**: Auto-delete after processing
6. **Content Filtering**: Check transcription for malicious content

---

## Cost Analysis (Monthly Estimates)

### Current System
- **Hosting**: $10-50 (VPS/Cloud)
- **Perplexity API**: ~$0.001/query × 10,000 = $10
- **Total**: ~$20-60/month

### With Audio (Whisper API)
- **Transcription**: $0.006/min × 5,000 queries × 0.5 min = $15
- **Total**: ~$35-75/month

### With Local Whisper
- **Additional Compute**: +$20-40/month (GPU instance)
- **Total**: ~$40-100/month

---

## Future Enhancements

1. **Real-time Streaming**: WebSocket for live audio transcription
2. **Multi-language**: Automatic language detection
3. **Voice Response**: Text-to-Speech for audio output
4. **Speaker Diarization**: Multiple speaker support
5. **Noise Reduction**: Pre-processing for better accuracy
6. **Conversation History**: Multi-turn audio conversations
