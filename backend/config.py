import base64
import hashlib
import os
import secrets
from pathlib import Path
from dotenv import load_dotenv

BASE_DIR = Path(__file__).resolve().parent.parent
load_dotenv(BASE_DIR / ".env")


def _get_or_create_secret() -> str:
    env_secret = os.getenv("SECRET_KEY", "").strip()
    if env_secret and env_secret != "change-me-to-a-random-32-byte-secret-in-production":
        return env_secret
    secret_file = BASE_DIR / ".portal_secret"
    if secret_file.exists():
        return secret_file.read_text(encoding="utf-8").strip()
    generated = secrets.token_urlsafe(48)
    try:
        secret_file.write_text(generated, encoding="utf-8")
    except OSError:
        pass
    return generated


class Settings:
    PORTAL_PORT: int = int(os.getenv("PORTAL_PORT", "7000"))
    MONGODB_URI: str = os.getenv("MONGODB_URI", "mongodb://127.0.0.1:27017")
    MONGODB_DB: str = os.getenv("MONGODB_DB", "dharaneesh20_portal")
    SECRET_KEY: str = _get_or_create_secret()
    GITHUB_TOKEN: str = os.getenv("GITHUB_TOKEN", "").strip()
    CLOUDFLARED_PATH: str = os.getenv("CLOUDFLARED_PATH", "cloudflared").strip()
    NEXT_FRONTEND_URL: str = os.getenv("NEXT_FRONTEND_URL", "http://127.0.0.1:3001").strip()

    @property
    def fernet_key(self) -> bytes:
        digest = hashlib.sha256(self.SECRET_KEY.encode("utf-8")).digest()
        return base64.urlsafe_b64encode(digest)


settings = Settings()
