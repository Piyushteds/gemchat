import base64
from pathlib import Path

from ollama_client import OLLAMA_VISION_MODEL, generate_with_images


def describe_image(path: Path, question: str = "Describe this image.") -> dict:
    encoded = base64.b64encode(path.read_bytes()).decode("utf-8")

    try:
        reply = generate_with_images(question, [encoded], model=OLLAMA_VISION_MODEL)
        return {
            "reply": reply or "I could not read the image.",
            "provider": "ollama",
        }
    except Exception:
        return {
            "reply": "Image uploaded successfully. For image understanding, start Ollama and pull a vision model such as `llava`.",
            "provider": "local",
        }
