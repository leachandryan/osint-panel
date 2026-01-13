from app.models import ChatRequest, ChatResponse
from app.providers.anthropic_provider import AnthropicProvider
from app.providers.openai_provider import OpenAIProvider
from app.providers.gemini_provider import GeminiProvider
from typing import AsyncGenerator, Dict

class ChatService:
    def __init__(self):
        self.providers = {
            "claude": AnthropicProvider,
            "gpt": OpenAIProvider,
            "gemini": GeminiProvider,
        }

    async def send_message(self, request: ChatRequest) -> ChatResponse:
        """Send a message and get a complete response"""
        provider_class = self.providers.get(request.model)
        if not provider_class:
            raise ValueError(f"Unsupported model: {request.model}")

        provider = provider_class(api_key=request.api_key)
        response = await provider.chat(
            message=request.message,
            history=request.conversation_history,
            config=request.model_config,
            files=request.files
        )
        return response

    async def stream_message(self, request: ChatRequest) -> AsyncGenerator[Dict, None]:
        """Send a message and stream the response"""
        provider_class = self.providers.get(request.model)
        if not provider_class:
            raise ValueError(f"Unsupported model: {request.model}")

        provider = provider_class(api_key=request.api_key)
        async for chunk in provider.chat_stream(
            message=request.message,
            history=request.conversation_history,
            config=request.model_config,
            files=request.files
        ):
            yield chunk
