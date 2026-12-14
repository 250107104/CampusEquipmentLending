"""Настройки из переменных окружения (и файла .env)."""
import os

from dotenv import load_dotenv

load_dotenv()


def get_database_url(name: str = "DATABASE_URL") -> str:
    url = os.getenv(name)
    if not url:
        raise RuntimeError(f"Не задана переменная {name}. Скопируйте .env.example в .env")
    return url
