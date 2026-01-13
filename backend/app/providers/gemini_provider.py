from langchain_google_genai import ChatGoogleGenerativeAI
from langchain_core.messages import HumanMessage, AIMessage, SystemMessage
from app.models import Message, ModelConfig, ChatResponse, TokenUsage
from app.config import settings
from typing import List, AsyncGenerator, Dict

class GeminiProvider:
    def __init__(self, api_key: str):
        self.api_key = api_key
        self.model_name = settings.GEMINI_MODEL

    def _convert_history(self, history: List[Message]):
        """Convert conversation history to LangChain message format"""
        messages = []
        for msg in history:
            if msg.role == "user":
                messages.append(HumanMessage(content=msg.content))
            elif msg.role == "assistant":
                messages.append(AIMessage(content=msg.content))
            elif msg.role == "system":
                messages.append(SystemMessage(content=msg.content))
        return messages

    async def chat(
        self,
        message: str,
        history: List[Message],
        config: ModelConfig
    ) -> ChatResponse:
        """Send a message and get a complete response"""
        llm = ChatGoogleGenerativeAI(
            model=self.model_name,
            google_api_key=self.api_key,
            temperature=config.temperature,
            max_tokens=config.max_tokens,
        )

        messages = self._convert_history(history)
        messages.append(HumanMessage(content=message))

        response = await llm.ainvoke(messages)

        # Extract token usage if available
        tokens_used = None
        if hasattr(response, "usage_metadata"):
            usage = response.usage_metadata
            tokens_used = TokenUsage(
                prompt=usage.get("input_tokens", 0),
                completion=usage.get("output_tokens", 0),
                total=usage.get("input_tokens", 0) + usage.get("output_tokens", 0)
            )

        return ChatResponse(
            content=response.content,
            model="gemini",
            tokens_used=tokens_used,
            finish_reason="stop"
        )

    async def chat_stream(
        self,
        message: str,
        history: List[Message],
        config: ModelConfig
    ) -> AsyncGenerator[Dict, None]:
        """Send a message and stream the response"""
        llm = ChatGoogleGenerativeAI(
            model=self.model_name,
            google_api_key=self.api_key,
            temperature=config.temperature,
            max_tokens=config.max_tokens,
            streaming=True,
        )

        messages = self._convert_history(history)
        messages.append(HumanMessage(content=message))

        async for chunk in llm.astream(messages):
            if hasattr(chunk, "content") and chunk.content:
                yield {
                    "type": "token",
                    "content": chunk.content
                }
