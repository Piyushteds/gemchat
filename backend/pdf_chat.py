from pathlib import Path

try:
    from pypdf import PdfReader
except ImportError:
    PdfReader = None

from agent import chat_with_agent


def extract_pdf_text(path: Path, max_chars: int = 12000) -> str:
    if PdfReader is None:
        return "PDF support needs pypdf. Install requirements.txt first."

    reader = PdfReader(str(path))
    pages = []
    for page in reader.pages:
        pages.append(page.extract_text() or "")
        if sum(len(item) for item in pages) >= max_chars:
            break
    return "\n".join(pages)[:max_chars]


def answer_pdf_question(path: Path, question: str, user_id: int | None = None) -> dict:
    text = extract_pdf_text(path)
    prompt = f"Answer using this PDF content.\n\nPDF:\n{text}\n\nQuestion: {question}"
    return chat_with_agent(prompt, user_id=user_id)
