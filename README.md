# Gemchat

Gemchat is an AI chatbot powered by FastAPI, Ollama, and Llama 3. It includes chat, login/signup, memory, PDF chat, image chat, and web search.

## Run From VS Code

Open this folder in VS Code:

```text
C:\Users\Piyush\OneDrive\Desktop\AI chatbot
```

Then run:

```powershell
.\start.ps1
```

Open:

```text
http://127.0.0.1:5500/index.html
```

## Ollama

Required model:

```powershell
ollama pull llama3
```

Optional image model:

```powershell
ollama pull llava
```

## Endpoints

- `GET /health`
- `POST /auth/signup`
- `POST /auth/login`
- `POST /chat`
- `POST /pdf/upload`
- `POST /pdf/chat`
- `POST /image/chat`
- `POST /web/search`
