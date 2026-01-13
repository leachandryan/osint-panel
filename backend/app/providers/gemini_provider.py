from langchain_google_genai import ChatGoogleGenerativeAI
from langchain_core.messages import HumanMessage, AIMessage, SystemMessage
from app.models import Message, ModelConfig, ChatResponse, TokenUsage, FileContext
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

    def _format_file_context(self, files: List[FileContext]) -> str:
        """Format file contents for inclusion in the prompt"""
        if not files:
            return ""

        context = "\n\n--- ATTACHED FILES ---\n"
        context += "The user has attached the following files for context:\n\n"

        for file in files:
            context += f"File: {file.name}\n"
            context += f"Path: {file.path}\n"
            context += f"Content:\n```\n{file.content}\n```\n\n"

        context += "--- END ATTACHED FILES ---\n"
        return context

    async def chat(
        self,
        message: str,
        history: List[Message],
        config: ModelConfig,
        files: List[FileContext] = []
    ) -> ChatResponse:
        """Send a message and get a complete response"""
        llm = ChatGoogleGenerativeAI(
            model=self.model_name,
            google_api_key=self.api_key,
            temperature=config.temperature,
            max_tokens=config.max_tokens,
        )

        messages = self._convert_history(history)

        # Add file context to the message if files are provided
        full_message = message
        if files:
            full_message = message + self._format_file_context(files)

        messages.append(HumanMessage(content=full_message))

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
        config: ModelConfig,
        files: List[FileContext] = []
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

        # Add file context to the message if files are provided
        full_message = message
        if files:
            full_message = message + self._format_file_context(files)

        messages.append(HumanMessage(content=full_message))

        async for chunk in llm.astream(messages):
            if hasattr(chunk, "content") and chunk.content:
                yield {
                    "type": "token",
                    "content": chunk.content
                }
