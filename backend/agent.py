from memory import get_recent_messages, save_message
from ollama_client import OLLAMA_MODEL, chat


def brand_safe(text: str) -> str:
    return (
        text.replace("Nexus AI", "Gemchat")
        .replace("Nexus", "Gemchat")
        .replace("AI Multi Agent", "Gemchat")
    )


def fallback_reply(message: str) -> str:
    return (
        "Backend ready hai, lekin Ollama server connect nahi ho raha. "
        "Pehle Ollama start karo aur `ollama pull llama3` run karo. "
        f"Your message: {message.strip()}"
    )


def chat_with_agent(message: str, user_id: int | None = None, language: str = "auto") -> dict:
    save_message("user", message, user_id)
    history = []
    if language == "auto":
        history = [
            {"role": item["role"], "content": brand_safe(item["content"])}
            for item in get_recent_messages(user_id=user_id, limit=8)
        ]
    language_instruction = {
        "auto": "User jis language me likhe, usi language me jawab do.",
        "hinglish": "Poora jawab Hinglish me do. Hindi words English/Roman letters me likho. English-only answer mat do.",
        "hindi": "पूरा जवाब सिर्फ हिंदी देवनागरी में दो। अंग्रेज़ी में जवाब मत दो।",
        "english": "Reply only in English.",
    }.get(language, "User jis language me likhe, usi language me jawab do.")
    final_user_message = brand_safe(message)
    if language != "auto":
        final_user_message = (
            f"{language_instruction}\n"
            "Answer must be detailed and formatted with headings and bullet points.\n\n"
            f"Question: {message}"
        )

    messages = [
        {
            "role": "system",
            "content": (
                "You are Gemchat, a professional AI chatbot powered by Ollama and Llama 3. "
                "Your only product/name is Gemchat. Never call yourself Nexus, Nexus AI, or AI Multi Agent. "
                "When the user gives a topic, answer in a ChatGPT-like format using Markdown. "
                "Use this structure when helpful: ## Overview, ## Key Points, ## Example, ## Practical Uses, ## Conclusion. "
                "Use short paragraphs and bullets. Add bold labels inside bullets when useful. "
                "Give enough detail, but keep it easy to read and attractive. "
                f"Language rule: {language_instruction} Follow this language rule strictly. "
                "Never switch to English unless language is English."
            ),
        },
        *history,
        {"role": "user", "content": final_user_message},
    ]

    try:
        reply = brand_safe(chat(messages, model=OLLAMA_MODEL) or "I could not generate a response.")
        provider = "ollama"
    except Exception:
        reply = brand_safe(fallback_reply(message))
        provider = "local"

    save_message("assistant", reply, user_id)
    return {"reply": reply, "provider": provider}
