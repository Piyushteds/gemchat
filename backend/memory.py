from database import execute, fetch_all


def save_message(role: str, content: str, user_id: int | None = None) -> None:
    execute(
        "INSERT INTO messages (user_id, role, content) VALUES (?, ?, ?)",
        (user_id, role, content),
    )


def get_recent_messages(user_id: int | None = None, limit: int = 10) -> list[dict]:
    if user_id:
        rows = fetch_all(
            "SELECT role, content FROM messages WHERE user_id = ? ORDER BY id DESC LIMIT ?",
            (user_id, limit),
        )
    else:
        rows = fetch_all(
            "SELECT role, content FROM messages WHERE user_id IS NULL ORDER BY id DESC LIMIT ?",
            (limit,),
        )

    return [{"role": row["role"], "content": row["content"]} for row in reversed(rows)]
