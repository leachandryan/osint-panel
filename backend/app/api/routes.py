from fastapi import APIRouter, HTTPException
from fastapi.responses import StreamingResponse
from app.models import ChatRequest, ChatResponse
from app.services.chat_service import ChatService
import json

router = APIRouter()
chat_service = ChatService()

@router.post("/chat/send", response_model=ChatResponse)
async def send_message(request: ChatRequest):
    """Send a message and get a complete AI response"""
    try:
        response = await chat_service.send_message(request)
        return response
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Internal server error: {str(e)}")

@router.post("/chat/stream")
async def stream_message(request: ChatRequest):
    """Send a message and stream the AI response via Server-Sent Events"""
    async def event_generator():
        try:
            async for chunk in chat_service.stream_message(request):
                event_data = json.dumps(chunk)
                yield f"event: token\ndata: {event_data}\n\n"

            yield f"event: done\ndata: {json.dumps({'status': 'complete'})}\n\n"
        except Exception as e:
            error_data = json.dumps({"error": str(e)})
            yield f"event: error\ndata: {error_data}\n\n"

    return StreamingResponse(
        event_generator(),
        media_type="text/event-stream",
        headers={
            "Cache-Control": "no-cache",
            "Connection": "keep-alive",
            "X-Accel-Buffering": "no",
        }
    )

@router.get("/health")
async def health_check():
    """Health check endpoint"""
    return {
        "status": "healthy",
        "version": "0.1.0"
    }

@router.get("/models")
async def list_models():
    """List available AI models and their configurations"""
    return {
        "models": [
            {
                "id": "claude",
                "name": "Claude (Anthropic)",
                "provider": "anthropic",
                "versions": ["claude-3-5-sonnet-20241022", "claude-3-opus-20240229"]
            },
            {
                "id": "gpt",
                "name": "GPT (OpenAI)",
                "provider": "openai",
                "versions": ["gpt-4-turbo", "gpt-3.5-turbo"]
            },
            {
                "id": "gemini",
                "name": "Gemini (Google)",
                "provider": "google",
                "versions": ["gemini-pro", "gemini-1.5-pro"]
            }
        ]
    }
