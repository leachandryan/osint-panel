# LangChain Starter - Backend API

Python backend for the LangChain Starter desktop application. Provides REST API endpoints for multi-AI chat functionality using LangChain.

## Features

- **Multi-AI Support**: Claude (Anthropic), GPT (OpenAI), Gemini (Google)
- **LangChain Integration**: Unified interface for multiple AI providers
- **Streaming Responses**: Real-time AI response streaming via Server-Sent Events
- **CORS Enabled**: Configured for Tauri desktop app
- **Type Safety**: Pydantic models for request/response validation
- **Auto-Documentation**: Swagger UI at `/docs`

## Setup

### Prerequisites

- Python 3.10 or higher
- pip (Python package manager)

### Installation

1. Create and activate virtual environment:
```bash
cd backend
python -m venv venv

# On macOS/Linux:
source venv/bin/activate

# On Windows:
venv\Scripts\activate
```

2. Install dependencies:
```bash
pip install -r requirements.txt
```

3. (Optional) Copy environment file:
```bash
cp .env.example .env
```

### Running the Server

Development mode (with auto-reload):
```bash
python main.py
```

Or using uvicorn directly:
```bash
uvicorn main:app --host 127.0.0.1 --port 8000 --reload
```

The API will be available at `http://localhost:8000`

## API Endpoints

### POST `/api/chat/send`
Send a message and receive complete AI response.

**Request Body:**
```json
{
  "message": "Hello!",
  "model": "claude",
  "api_key": "sk-ant-...",
  "conversation_history": [],
  "model_config": {
    "temperature": 0.7,
    "max_tokens": 2048
  }
}
```

**Response:**
```json
{
  "content": "Hello! How can I help you today?",
  "model": "claude",
  "tokens_used": {
    "prompt": 10,
    "completion": 15,
    "total": 25
  },
  "finish_reason": "stop"
}
```

### POST `/api/chat/stream`
Send a message and receive streaming AI response via Server-Sent Events.

Same request body as `/api/chat/send`, but response is streamed as SSE events.

### GET `/api/health`
Health check endpoint.

### GET `/api/models`
List available AI models.

## API Documentation

Interactive API documentation (Swagger UI) is available at:
- `http://localhost:8000/docs`

Alternative documentation (ReDoc):
- `http://localhost:8000/redoc`

## Architecture

```
backend/
├── main.py                 # FastAPI application entry point
├── requirements.txt        # Python dependencies
│
└── app/
    ├── config.py          # Configuration and settings
    ├── models.py          # Pydantic request/response models
    │
    ├── api/
    │   └── routes.py      # API endpoint definitions
    │
    ├── services/
    │   └── chat_service.py    # Chat orchestration logic
    │
    └── providers/
        ├── anthropic_provider.py  # Claude integration
        ├── openai_provider.py     # GPT integration
        └── gemini_provider.py     # Gemini integration
```

## Security Notes

- API keys are passed per-request from the frontend and not stored server-side
- CORS is restricted to Tauri app origins only
- All inputs are validated using Pydantic models
- Never log or expose API keys in error messages

## Development

Run tests:
```bash
pytest
```

Format code:
```bash
black .
```

## Troubleshooting

**Port already in use:**
```bash
# Check what's using port 8000
lsof -i :8000

# Or change the port in .env or main.py
```

**Import errors:**
Make sure you're in the activated virtual environment and dependencies are installed.

**CORS errors:**
Check that the frontend origin is included in `ALLOWED_ORIGINS` in `app/config.py`.
