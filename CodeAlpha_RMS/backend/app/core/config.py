from pathlib import Path
from typing import List
from pydantic import field_validator
from pydantic_settings import BaseSettings, SettingsConfigDict


BASE_DIR = Path(__file__).resolve().parent.parent.parent


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=str(BASE_DIR / ".env"),
        env_file_encoding="utf-8",
        extra="ignore",
    )

    APP_NAME: str = "DineFlow"
    ENVIRONMENT: str = "development"
    SECRET_KEY: str = "dineflow-dev-secret-key-change-in-production-9f4e2a1c"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 1440
    ALGORITHM: str = "HS256"

    DATABASE_URL: str = f"sqlite:///{(BASE_DIR / 'dineflow.db').as_posix()}"
    CORS_ORIGINS: str = "http://localhost:3000,http://127.0.0.1:3000,http://localhost:5173,http://127.0.0.1:5173,http://localhost:4173,http://127.0.0.1:4173"

    # Optional initial admin setup overrides via environment variables
    INITIAL_ADMIN_EMAIL: str = ""
    INITIAL_ADMIN_PASSWORD: str = ""
    INITIAL_ADMIN_NAME: str = "Elena Vance"

    PAYMENT_PROVIDER: str = "test_mode"
    STRIPE_SECRET_KEY: str = ""
    STRIPE_WEBHOOK_SECRET: str = ""
    RAZORPAY_KEY_ID: str = ""
    RAZORPAY_KEY_SECRET: str = ""

    UPLOAD_DIR: str = str(BASE_DIR / "uploads")
    MAX_UPLOAD_MB: int = 5
    TAX_RATE: float = 0.05

    @field_validator("DATABASE_URL", mode="before")
    @classmethod
    def _resolve_relative_sqlite_url(cls, v: str) -> str:
        if isinstance(v, str) and v.startswith("sqlite:///./"):
            rel = v[len("sqlite:///./"):]
            return f"sqlite:///{(BASE_DIR / rel).resolve().as_posix()}"
        return v

    @field_validator("UPLOAD_DIR", mode="before")
    @classmethod
    def _resolve_relative_upload_dir(cls, v: str) -> str:
        if isinstance(v, str):
            p = Path(v)
            if not p.is_absolute():
                return str((BASE_DIR / p).resolve())
        return v

    @property
    def cors_origins_list(self) -> List[str]:
        return [origin.strip() for origin in self.CORS_ORIGINS.split(",") if origin.strip()]

    @property
    def is_live_payment_configured(self) -> bool:
        return bool(self.STRIPE_SECRET_KEY or (self.RAZORPAY_KEY_ID and self.RAZORPAY_KEY_SECRET))


settings = Settings()
