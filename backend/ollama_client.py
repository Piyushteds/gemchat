import os
from typing import Any

import requests

OLLAMA_BASE_URL = os.getenv("OLLAMA_BASE_URL", "http://127.0.0.1:11434")
OLLAMA_MODEL = os.getenv("OLLAMA_MODEL", "llama3")
OLLAMA_VISION_MODEL = os.getenv("OLLAMA_VISION_MODEL", "llava")


def is_ollama_running() -> bool:
    try:
        response = requests.get(f"{OLLAMA_BASE_URL}/api/tags", timeout=3)
        return response.ok
    except requests.RequestException:
        return False


def chat(messages: list[dict[str, str]], model: str | None = None) -> str:
    response = requests.post(
        f"{OLLAMA_BASE_URL}/api/chat",
        json={
            "model": model or OLLAMA_MODEL,
            "messages": messages,
            "stream": False,
        },
        timeout=120,
    )
    response.raise_for_status()
    data: dict[str, Any] = response.json()
    return data.get("message", {}).get("content", "").strip()


def generate_with_images(prompt: str, images: list[str], model: str | None = None) -> str:
    response = requests.post(
        f"{OLLAMA_BASE_URL}/api/generate",
        json={
            "model": model or OLLAMA_VISION_MODEL,
            "prompt": prompt,
            "images": images,
            "stream": False,
        },
        timeout=180,
    )
    response.raise_for_status()
    return response.json().get("response", "").strip()
