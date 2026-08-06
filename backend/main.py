import os
import shutil
from pathlib import Path
from typing import Optional

from fastapi import Depends, FastAPI, File, Header, HTTPException, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field

from agent import brand_safe, chat_with_agent
from auth import authenticate_user, create_token, create_user, verify_token
from database import init_db
from image_chat import describe_image
from ollama_client import OLLAMA_BASE_URL, OLLAMA_MODEL, is_ollama_running
from pdf_chat import answer_pdf_question
from web_search import search_web

try:
    from dotenv import load_dotenv
except ImportError:
    load_dotenv = None

if load_dotenv:
    load_dotenv()

BASE_DIR = Path(__file__).resolve().parent
ROOT_DIR = BASE_DIR.parent
UPLOAD_DIR = ROOT_DIR / "uploads"
UPLOAD_DIR.mkdir(exist_ok=True)

app = FastAPI(title="Gemchat Backend", version="1.0.0")

cors_origins = os.getenv("CORS_ORIGINS", "*").split(",")

app.add_middleware(
    CORSMiddleware,
    allow_origins=cors_origins,
    allow_credentials="*" not in cors_origins,
    allow_methods=["*"],
    allow_headers=["*"],
)


class SignupRequest(BaseModel):
    name: str = Field(..., min_length=2, max_length=80)
    email: str = Field(..., min_length=5, max_length=120, pattern=r"^[^@\s]+@[^@\s]+\.[^@\s]+$")
    password: str = Field(..., min_length=6, max_length=128)


class LoginRequest(BaseModel):
    email: str = Field(..., min_length=5, max_length=120, pattern=r"^[^@\s]+@[^@\s]+\.[^@\s]+$")
    password: str


class ChatRequest(BaseModel):
    message: str = Field(..., min_length=1, max_length=4000)
    language: str = Field(default="auto", pattern=r"^(auto|hinglish|hindi|english)$")


class SearchRequest(BaseModel):
    query: str = Field(..., min_length=2, max_length=300)


def current_user_id(authorization: Optional[str] = Header(default=None)) -> Optional[int]:
    if not authorization:
        return None
    scheme, _, token = authorization.partition(" ")
    if scheme.lower() != "bearer" or not token:
        return None
    return verify_token(token)


@app.on_event("startup")
def startup():
    init_db()


@app.get("/")
def root():
    return {"message": "Gemchat Backend is running"}


@app.get("/health")
def health():
    return {
        "status": "ok",
        "ollama_running": is_ollama_running(),
        "ollama_url": OLLAMA_BASE_URL,
        "ollama_model": OLLAMA_MODEL,
        "uploads": str(UPLOAD_DIR),
    }


@app.post("/auth/signup")
def signup(payload: SignupRequest):
    user = create_user(payload.name, payload.email, payload.password)
    if user is None:
        raise HTTPException(status_code=409, detail="Email already exists")
    return {"user": user, "token": create_token(user["id"])}


@app.post("/auth/login")
def login(payload: LoginRequest):
    user = authenticate_user(payload.email, payload.password)
    if user is None:
        raise HTTPException(status_code=401, detail="Invalid email or password")
    return {"user": user, "token": create_token(user["id"])}


@app.post("/chat")
def chat(payload: ChatRequest, user_id: Optional[int] = Depends(current_user_id)):
    response = chat_with_agent(payload.message, user_id=user_id, language=payload.language)
    if "reply" in response:
        response["reply"] = brand_safe(response["reply"])
    return response


@app.post("/pdf/upload")
def upload_pdf(file: UploadFile = File(...)):
    if not file.filename.lower().endswith(".pdf"):
        raise HTTPException(status_code=400, detail="Only PDF files are allowed")

    destination = UPLOAD_DIR / Path(file.filename).name
    with destination.open("wb") as buffer:
        shutil.copyfileobj(file.file, buffer)

    return {"filename": destination.name, "path": str(destination)}


@app.post("/pdf/chat")
def pdf_chat(
    question: str,
    filename: str,
    user_id: Optional[int] = Depends(current_user_id),
):
    path = UPLOAD_DIR / Path(filename).name
    if not path.exists():
        raise HTTPException(status_code=404, detail="PDF not found")
    return answer_pdf_question(path, question, user_id=user_id)


@app.post("/image/chat")
def image_chat(question: str = "Describe this image.", file: UploadFile = File(...)):
    allowed = {".jpg", ".jpeg", ".png", ".webp"}
    suffix = Path(file.filename).suffix.lower()
    if suffix not in allowed:
        raise HTTPException(status_code=400, detail="Only JPG, PNG, and WEBP images are allowed")

    destination = UPLOAD_DIR / Path(file.filename).name
    with destination.open("wb") as buffer:
        shutil.copyfileobj(file.file, buffer)

    return describe_image(destination, question)


@app.post("/web/search")
def web_search(payload: SearchRequest):
    return search_web(payload.query)
