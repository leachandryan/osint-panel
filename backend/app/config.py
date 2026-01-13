from pydantic_settings import BaseSettings
from typing import List

class Settings(BaseSettings):
    # Server Configuration
    HOST: str = "127.0.0.1"
    PORT: int = 8000
    DEBUG: bool = True

    # CORS Origins
    ALLOWED_ORIGINS: List[str] = [
        "tauri://localhost",
        "http://tauri.localhost",
        "http://localhost:1420",
    ]

    # Model Defaults
    DEFAULT_TEMPERATURE: float = 0.7
    DEFAULT_MAX_TOKENS: int = 2048

    # Default model versions
    CLAUDE_MODEL: str = "claude-3-5-sonnet-20241022"
    GPT_MODEL: str = "gpt-4-turbo"
    GEMINI_MODEL: str = "gemini-pro"

    class Config:
        env_file = ".env"
        case_sensitive = True

settings = Settings()
