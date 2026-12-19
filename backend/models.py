from typing import Literal
from pydantic import BaseModel, Field, field_validator
import re


class LoginRequest(BaseModel):
    username: str = Field(min_length=1, max_length=64)
    password: str = Field(min_length=1, max_length=128)


class ChangeCredentialsRequest(BaseModel):
    current_password: str = Field(min_length=1, max_length=128)
    new_username: str = Field(min_length=3, max_length=64)
    new_password: str = Field(min_length=6, max_length=128)


class LogSource(BaseModel):
    type: Literal["file", "docker"] = "file"
    target: str = ""


class ProjectService(BaseModel):
    name: str = Field(min_length=1, max_length=64)
    port: int = Field(ge=1, le=65535)
    route_prefix: str = "/"
    strip_prefix: bool = True
    log_source: LogSource = Field(default_factory=LogSource)

    @field_validator("route_prefix")
    @classmethod
    def normalize_prefix(cls, v: str) -> str:
        v = v.strip()
        if not v.startswith("/"):
            v = "/" + v
        if len(v) > 1 and v.endswith("/"):
            v = v.rstrip("/")
        return v


class ProjectCreate(BaseModel):
    name: str = Field(min_length=1, max_length=100)
    slug: str = Field(min_length=1, max_length=64)
    short_description: str = Field(default="", max_length=300)
    about: str = Field(default="")
    problem_statement: str = Field(default="")
    tech_stack: list[str] = Field(default_factory=list)
    repo_url: str = Field(default="")
    services: list[ProjectService] = Field(default_factory=list)

    @field_validator("slug")
    @classmethod
    def validate_slug(cls, v: str) -> str:
        v = v.strip().lower()
        if not re.match(r"^[a-z0-9][a-z0-9_-]*$", v):
            raise ValueError("Slug must contain only lowercase letters, numbers, hyphens, and underscores")
        if v in {"admin", "api", "p", "projects", "assets"}:
            raise ValueError(f"Slug '{v}' is reserved")
        return v


class ProjectUpdate(ProjectCreate):
    pass


class SettingsUpdate(BaseModel):
    telegram_bot_token: str | None = None
    telegram_chat_id: str | None = None
    ascii_home: str | None = None
    ascii_loading: str | None = None
    tunnel_cron_enabled: bool | None = None
    tunnel_cron_time: str | None = None
    tunnel_notify_delay_seconds: int | None = Field(default=None, ge=5, le=120)
    github_username: str | None = None
    github_sync_enabled: bool | None = None
    github_sync_interval_minutes: int | None = Field(default=None, ge=5, le=1440)

    @field_validator("tunnel_cron_time")
    @classmethod
    def validate_cron_time(cls, v: str | None) -> str | None:
        if v is None:
            return None
        v = v.strip()
        if not re.match(r"^([01]\d|2[0-3]):[0-5]\d$", v):
            raise ValueError("Cron time must be in HH:MM 24-hour format (e.g. 04:00)")
        return v
