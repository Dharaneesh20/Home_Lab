import uvicorn
from backend.config import settings


def main() -> None:
    uvicorn.run(
        "backend.main:app",
        host="0.0.0.0",
        port=settings.PORTAL_PORT,
        reload=False,
    )


if __name__ == "__main__":
    main()
