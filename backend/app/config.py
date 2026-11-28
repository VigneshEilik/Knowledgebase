"""Application settings, read from environment variables (or backend/.env locally)."""
from functools import lru_cache

from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", env_file_encoding="utf-8", extra="ignore")

    # --- Groq (LLM: only the final answer step + follow-up question rewriting) ---
    groq_api_key: str = ""
    groq_model: str = "openai/gpt-oss-120b"
    groq_fast_model: str = "openai/gpt-oss-20b"  # rewrites follow-up questions

    # --- Supabase (auth + Postgres/pgvector) ---
    supabase_url: str = ""
    supabase_anon_key: str = ""
    database_url: str = ""

    # --- App / security ---
    allowed_origins: str = "http://localhost:3000"  # comma-separated
    chat_rate_per_minute: int = 20
    upload_rate_per_minute: int = 30

    # --- RAG tuning ---
    embedding_model: str = "BAAI/bge-small-en-v1.5"
    embedding_dim: int = 384
    fastembed_cache_dir: str = ".cache/fastembed"
    embedding_threads: int = 1  # raise on bigger servers for faster indexing
    embedding_batch_size: int = 8  # small batches keep peak memory low
    chunk_size: int = 1200  # characters
    chunk_overlap: int = 150  # characters
    top_k: int = 5
    history_turns: int = 6  # previous messages used for follow-up questions
    max_upload_mb: int = 10
    redact_pii: bool = True

    @property
    def origins(self) -> list[str]:
        return [o.strip().rstrip("/") for o in self.allowed_origins.split(",") if o.strip()]


@lru_cache
def get_settings() -> Settings:
    return Settings()
