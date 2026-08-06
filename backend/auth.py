import hashlib
import hmac
import os
import secrets
import time
from typing import Optional

from database import execute_optional, fetch_one

TOKEN_TTL_SECONDS = 60 * 60 * 24 * 7


def _secret_key() -> str:
    return os.getenv("SECRET_KEY", "change-this-secret-key")


def hash_password(password: str) -> str:
    salt = secrets.token_hex(16)
    digest = hashlib.pbkdf2_hmac("sha256", password.encode(), salt.encode(), 120000)
    return f"{salt}${digest.hex()}"


def verify_password(password: str, stored_hash: str) -> bool:
    salt, digest = stored_hash.split("$", 1)
    check = hashlib.pbkdf2_hmac("sha256", password.encode(), salt.encode(), 120000).hex()
    return hmac.compare_digest(check, digest)


def create_user(name: str, email: str, password: str) -> Optional[dict]:
    user_id = execute_optional(
        "INSERT INTO users (name, email, password_hash) VALUES (?, ?, ?)",
        (name, email.lower(), hash_password(password)),
    )
    if user_id is None:
        return None
    return {"id": user_id, "name": name, "email": email.lower()}


def authenticate_user(email: str, password: str) -> Optional[dict]:
    user = fetch_one("SELECT * FROM users WHERE email = ?", (email.lower(),))
    if not user or not verify_password(password, user["password_hash"]):
        return None
    return {"id": user["id"], "name": user["name"], "email": user["email"]}


def create_token(user_id: int) -> str:
    expires = int(time.time()) + TOKEN_TTL_SECONDS
    payload = f"{user_id}:{expires}"
    signature = hmac.new(_secret_key().encode(), payload.encode(), hashlib.sha256).hexdigest()
    return f"{payload}:{signature}"


def verify_token(token: str) -> Optional[int]:
    try:
        user_id, expires, signature = token.split(":", 2)
        payload = f"{user_id}:{expires}"
    except ValueError:
        return None

    expected = hmac.new(_secret_key().encode(), payload.encode(), hashlib.sha256).hexdigest()
    if not hmac.compare_digest(expected, signature) or int(expires) < int(time.time()):
        return None
    return int(user_id)
