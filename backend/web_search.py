from urllib.parse import quote_plus

import requests


def search_web(query: str) -> dict:
    url = f"https://api.duckduckgo.com/?q={quote_plus(query)}&format=json&no_html=1"
    try:
        response = requests.get(url, timeout=10)
        response.raise_for_status()
        data = response.json()
    except requests.RequestException:
        return {
            "query": query,
            "answer": "Live web search is not reachable right now. Try again when internet access is available.",
            "results": [],
        }

    results = []
    for topic in data.get("RelatedTopics", [])[:5]:
        if "Text" in topic and "FirstURL" in topic:
            results.append({"title": topic["Text"], "url": topic["FirstURL"]})

    return {
        "query": query,
        "answer": data.get("AbstractText") or "No instant answer found.",
        "results": results,
    }
