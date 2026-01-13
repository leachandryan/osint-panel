from pydantic import BaseModel, Field
from typing import List, Literal, Optional

class Message(BaseModel):
    role: Literal["user", "assistant", "system"]
    content: str

class FileContext(BaseModel):
    name: str
    path: str
    content: str

class ModelConfig(BaseModel):
    temperature: float = Field(default=0.7, ge=0.0, le=2.0)
    max_tokens: int = Field(default=2048, ge=1, le=4096)

class ChatRequest(BaseModel):
    message: str = Field(..., min_length=1)
    model: Literal["claude", "gpt", "gemini"]
    api_key: str = Field(..., min_length=10)
    conversation_history: List[Message] = Field(default_factory=list)
    model_config: ModelConfig = Field(default_factory=ModelConfig)
    files: List[FileContext] = Field(default_factory=list)

class TokenUsage(BaseModel):
    prompt: int
    completion: int
    total: int

class ChatResponse(BaseModel):
    content: str
    model: str
    tokens_used: Optional[TokenUsage] = None
    finish_reason: Optional[str] = None
