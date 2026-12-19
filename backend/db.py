from motor.motor_asyncio import AsyncIOMotorClient, AsyncIOMotorDatabase
import bcrypt
from backend.config import settings

DEFAULT_ASCII_HOME = r"""
 ____  _                                         _     ____   ___
|  _ \| |__   __ _ _ __ __ _ _ __   ___  ___ ___| |__ |___ \ / _ \
| | | | '_ \ / _` | '__/ _` | '_ \ / _ \/ _ / __| '_ \  __) | | | |
| |_| | | | | (_| | | | (_| | | | |  __|  __\__ | | | |/ __/| |_| |
|____/|_| |_|\__,_|_|  \__,_|_| |_|\___|\___|___|_| |_|_____|\___/
""".strip("\n")

DEFAULT_ASCII_LOADING = r"""
  ____  _   _    _    ____      ____   ___
 |  _ \| | | |  / \  |  _ \    |___ \ / _ \
 | | | | |_| | / _ \ | |_) |     __) | | | |
 | |_| |  _  |/ ___ \|  _ <     / __/| |_| |
 |____/|_| |_/_/   \_\_| \_\   |_____|\___/
   SELF-HOSTED DEVELOPER PORTAL :: INITIALIZING
""".strip("\n")


class Database:
    client: AsyncIOMotorClient | None = None
    db: AsyncIOMotorDatabase | None = None


db_state = Database()


def get_db() -> AsyncIOMotorDatabase:
    if db_state.db is None:
        raise RuntimeError("Database not initialized")
    return db_state.db


async def connect_db() -> None:
    import os
    uri = os.getenv("MONGODB_URI", settings.MONGODB_URI)
    db_name = os.getenv("MONGODB_DB", settings.MONGODB_DB)
    db_state.client = AsyncIOMotorClient(uri)
    db_state.db = db_state.client[db_name]

    # Indexes
    await db_state.db.projects.create_index("slug", unique=True)
    await db_state.db.github_cache.create_index("repo", unique=True)

    # Seed admin user if none exists
    existing_admin = await db_state.db.admin.find_one({"_id": "admin_user"})
    if not existing_admin:
        password_hash = bcrypt.hashpw(b"admin", bcrypt.gensalt()).decode("utf-8")
        await db_state.db.admin.insert_one({
            "_id": "admin_user",
            "username": "admin",
            "password_hash": password_hash,
            "must_change_password": True,
            "failed_attempts": 0,
            "locked_until": None,
        })

    # Seed global settings if none exists
    existing_settings = await db_state.db.settings.find_one({"_id": "global"})
    if not existing_settings:
        await db_state.db.settings.insert_one({
            "_id": "global",
            "telegram_token_encrypted": "",
            "telegram_chat_id": "",
            "ascii_home": DEFAULT_ASCII_HOME,
            "ascii_loading": DEFAULT_ASCII_LOADING,
            "tunnel_cron_enabled": False,
            "tunnel_cron_time": "04:00",
            "tunnel_notify_delay_seconds": 15,
            "github_username": "Dharaneesh20",
            "github_sync_enabled": True,
            "github_sync_interval_minutes": 60,
        })


async def close_db() -> None:
    if db_state.client is not None:
        db_state.client.close()
        db_state.client = None
        db_state.db = None
