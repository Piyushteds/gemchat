import sqlite3
from pathlib import Path
from typing import Iterable, Optional

BASE_DIR = Path(__file__).resolve().parent
DB_PATH = BASE_DIR / "app.db"


def get_connection():
    connection = sqlite3.connect(DB_PATH)
    connection.row_factory = sqlite3.Row
    return connection


def init_db():
    with get_connection() as connection:
        connection.executescript(
            """
            CREATE TABLE IF NOT EXISTS users (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                name TEXT NOT NULL,
                email TEXT NOT NULL UNIQUE,
                password_hash TEXT NOT NULL,
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
            );

            CREATE TABLE IF NOT EXISTS messages (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                user_id INTEGER,
                role TEXT NOT NULL,
                content TEXT NOT NULL,
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                FOREIGN KEY (user_id) REFERENCES users(id)
            );
            """
        )


def fetch_one(query: str, params: Iterable = ()):
    with get_connection() as connection:
        return connection.execute(query, tuple(params)).fetchone()


def fetch_all(query: str, params: Iterable = ()):
    with get_connection() as connection:
        return connection.execute(query, tuple(params)).fetchall()


def execute(query: str, params: Iterable = ()) -> int:
    with get_connection() as connection:
        cursor = connection.execute(query, tuple(params))
        connection.commit()
        return cursor.lastrowid


def execute_optional(query: str, params: Iterable = ()) -> Optional[int]:
    try:
        return execute(query, params)
    except sqlite3.IntegrityError:
        return None
