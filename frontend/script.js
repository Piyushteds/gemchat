const API_BASE_URL = "http://127.0.0.1:8000";
const chatBox = document.getElementById("chatBox");
const messageInput = document.getElementById("message");
const chatForm = document.getElementById("chatForm");
const clearBtn = document.getElementById("clearBtn");
const speakerBtn = document.getElementById("speakerBtn");
const languageSelect = document.getElementById("languageSelect");
const apiStatus = document.getElementById("apiStatus");
const panelTitle = document.getElementById("panelTitle");
const toolPanel = document.getElementById("toolPanel");
const toolButtons = document.querySelectorAll(".tool-list button");
const pdfPanel = document.getElementById("pdfPanel");
const imagePanel = document.getElementById("imagePanel");
const searchPanel = document.getElementById("searchPanel");
const settingsPanel = document.getElementById("settingsPanel");
const settingsClearBtn = document.getElementById("settingsClearBtn");
const settingsHealthBtn = document.getElementById("settingsHealthBtn");
const authToken = localStorage.getItem("gemchatToken") || localStorage.getItem("nexusToken");
const CHAT_HISTORY_KEY = "gemchatHistory";
const OLD_CHAT_HISTORY_KEY = "chatHistoryOllama";
const SPEAKER_KEY = "gemchatSpeakerEnabled";
const LANGUAGE_KEY = "gemchatLanguage";
let speakerEnabled = localStorage.getItem(SPEAKER_KEY) !== "false";
let selectedLanguage = localStorage.getItem(LANGUAGE_KEY) || "auto";

const starterMessage = {
    role: "bot",
    text: "Hello, I am Gemchat. Ask a question, chat with PDFs, analyze images, or search the web."
};

const panelTitles = {
    chat: "How can I help today?",
    pdf: "Chat with a PDF",
    image: "Analyze an image",
    search: "Search the web",
    settings: "Settings"
};

function getHistory() {
    try {
        const stored = localStorage.getItem(CHAT_HISTORY_KEY) || localStorage.getItem(OLD_CHAT_HISTORY_KEY);
        return JSON.parse(stored) || [starterMessage];
    } catch {
        return [starterMessage];
    }
}

function saveHistory(history) {
    localStorage.setItem(CHAT_HISTORY_KEY, JSON.stringify(history));
}

function createMessage(role, text, id) {
    const wrapper = document.createElement("div");
    wrapper.className = `message ${role}`;
    if (id) wrapper.id = id;

    const avatar = document.createElement("span");
    avatar.className = "avatar";
    avatar.innerHTML = role === "user"
        ? '<i class="fa-solid fa-user"></i>'
        : '<i class="fa-solid fa-robot"></i>';

    const bubble = document.createElement("div");
    bubble.className = "bubble";

    if (role === "bot") {
        renderFormattedText(bubble, text);
    } else {
        bubble.textContent = text;
    }

    wrapper.append(avatar, bubble);
    return wrapper;
}

function renderFormattedText(container, text) {
    const lines = String(text || "").split("\n").map((line) => line.trim()).filter(Boolean);
    let list = null;

    lines.forEach((line) => {
        const heading = line.match(/^#{1,3}\s+(.+)$/);
        const bullet = line.match(/^[-*]\s+(.+)$/);
        const numbered = line.match(/^\d+\.\s+(.+)$/);

        if (heading) {
            list = null;
            const title = document.createElement("strong");
            title.className = "answer-heading";
            title.textContent = cleanMarkdown(heading[1]);
            container.appendChild(title);
            return;
        }

        if (bullet || numbered) {
            if (!list) {
                list = document.createElement(numbered ? "ol" : "ul");
                list.className = "answer-list";
                container.appendChild(list);
            }
            const item = document.createElement("li");
            item.textContent = cleanMarkdown((bullet || numbered)[1]);
            list.appendChild(item);
            return;
        }

        list = null;
        const paragraph = document.createElement("p");
        paragraph.textContent = cleanMarkdown(line);
        container.appendChild(paragraph);
    });
}

function cleanMarkdown(text) {
    return text.replace(/\*\*/g, "").replace(/`/g, "");
}

function renderChat() {
    if (!chatBox) return;

    chatBox.innerHTML = "";
    getHistory().forEach((item) => {
        chatBox.appendChild(createMessage(item.role, item.text));
    });
    chatBox.scrollTop = chatBox.scrollHeight;
}

function setActiveTool(tool) {
    if (!panelTitle || !toolPanel) return;

    toolButtons.forEach((button) => {
        button.classList.toggle("active", button.dataset.tool === tool);
    });

    panelTitle.textContent = panelTitles[tool] || panelTitles.chat;
    toolPanel.classList.toggle("hidden", tool === "chat");
    pdfPanel?.classList.toggle("hidden", tool !== "pdf");
    imagePanel?.classList.toggle("hidden", tool !== "image");
    searchPanel?.classList.toggle("hidden", tool !== "search");
    settingsPanel?.classList.toggle("hidden", tool !== "settings");
}

function addMessage(role, text) {
    const history = getHistory();
    history.push({ role, text });
    saveHistory(history);

    if (chatBox) {
        chatBox.appendChild(createMessage(role, text));
        chatBox.scrollTop = chatBox.scrollHeight;
    }
}

function showTyping() {
    if (!chatBox) return;
    const typing = createMessage("bot", "Thinking...", "typing");
    typing.classList.add("typing");
    chatBox.appendChild(typing);
    chatBox.scrollTop = chatBox.scrollHeight;
}

function removeTyping() {
    document.getElementById("typing")?.remove();
}

async function sendMessage() {
    const text = messageInput?.value.trim();
    if (!text) return;

    addMessage("user", text);
    messageInput.value = "";
    showTyping();

    try {
        const response = await fetch(`${API_BASE_URL}/chat`, {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
                ...(authToken ? { Authorization: `Bearer ${authToken}` } : {})
            },
            body: JSON.stringify({ message: text, language: selectedLanguage })
        });

        if (!response.ok) {
            throw new Error(`Backend returned ${response.status}`);
        }

        const data = await response.json();
        removeTyping();
        addMessage("bot", data.reply || "I received your message.");
        speak(data.reply);
    } catch (error) {
        removeTyping();
        addMessage("bot", "Backend request failed. Make sure http://127.0.0.1:8000/health is online, then refresh this page with Ctrl+F5.");
        console.error(error);
    }
}

async function askPdf(event) {
    event.preventDefault();
    const file = document.getElementById("pdfFile").files[0];
    const question = document.getElementById("pdfQuestion").value.trim();
    if (!file || !question) {
        addMessage("bot", "Please select a PDF and type a question.");
        return;
    }

    addMessage("user", `PDF: ${file.name}\nQuestion: ${question}`);
    showTyping();

    try {
        const formData = new FormData();
        formData.append("file", file);
        const upload = await fetch(`${API_BASE_URL}/pdf/upload`, {
            method: "POST",
            body: formData
        });
        const uploadData = await upload.json();
        if (!upload.ok) throw new Error(uploadData.detail || "PDF upload failed");

        const params = new URLSearchParams({ filename: uploadData.filename, question });
        const response = await fetch(`${API_BASE_URL}/pdf/chat?${params}`, { method: "POST" });
        const data = await response.json();
        if (!response.ok) throw new Error(data.detail || "PDF chat failed");

        removeTyping();
        addMessage("bot", data.reply || "I could not answer from this PDF.");
        speak(data.reply);
    } catch (error) {
        removeTyping();
        addMessage("bot", `PDF feature error: ${error.message}`);
    }
}

async function askImage(event) {
    event.preventDefault();
    const file = document.getElementById("imageFile").files[0];
    const question = document.getElementById("imageQuestion").value.trim() || "Describe this image.";
    if (!file) {
        addMessage("bot", "Please select an image first.");
        return;
    }

    addMessage("user", `Image: ${file.name}\nQuestion: ${question}`);
    showTyping();

    try {
        const formData = new FormData();
        formData.append("file", file);
        const params = new URLSearchParams({ question });
        const response = await fetch(`${API_BASE_URL}/image/chat?${params}`, {
            method: "POST",
            body: formData
        });
        const data = await response.json();
        if (!response.ok) throw new Error(data.detail || "Image chat failed");

        removeTyping();
        addMessage("bot", data.reply || "I could not analyze this image.");
        speak(data.reply);
    } catch (error) {
        removeTyping();
        addMessage("bot", `Image feature error: ${error.message}`);
    }
}

async function runSearch(event) {
    event.preventDefault();
    const query = document.getElementById("searchQuery").value.trim();
    if (!query) {
        addMessage("bot", "Please type a search topic.");
        return;
    }

    addMessage("user", `Search: ${query}`);
    showTyping();

    try {
        const response = await fetch(`${API_BASE_URL}/web/search`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ query })
        });
        const data = await response.json();
        if (!response.ok) throw new Error(data.detail || "Search failed");

        const results = (data.results || [])
            .map((item, index) => `${index + 1}. ${item.title}\n${item.url}`)
            .join("\n\n");
        removeTyping();
        addMessage("bot", `## Search Result\n${data.answer}\n\n## Links\n${results || "No links found."}`);
    } catch (error) {
        removeTyping();
        addMessage("bot", `Search feature error: ${error.message}`);
    }
}

async function checkBackend() {
    if (!apiStatus) return;

    try {
        const response = await fetch(`${API_BASE_URL}/health`);
        const data = await response.json();
        apiStatus.textContent = data.status === "ok" ? "Online" : "Needs attention";
        apiStatus.closest(".status-card")?.querySelector(".status-dot")?.classList.add("online");
    } catch {
        apiStatus.textContent = "Offline";
    }
}

function clearChat() {
    saveHistory([starterMessage]);
    renderChat();
}

function speak(text) {
    if (!speakerEnabled || !text || !("speechSynthesis" in window)) return;
    window.speechSynthesis.cancel();
    const speech = new SpeechSynthesisUtterance(textForSpeech(text));
    speech.lang = getSpeechLanguage(text);
    const voice = getPreferredVoice(speech.lang);
    if (voice) {
        speech.voice = voice;
    }
    speech.rate = selectedLanguage === "hindi" ? 0.9 : 1;
    speech.pitch = 1;
    window.speechSynthesis.speak(speech);
}

function textForSpeech(text) {
    return String(text || "")
        .replace(/^#{1,3}\s+/gm, "")
        .replace(/[-*]\s+/g, "")
        .replace(/\*\*/g, "")
        .replace(/`/g, "")
        .replace(/\s+/g, " ")
        .trim();
}

function getSpeechLanguage(text) {
    if (selectedLanguage === "hindi") {
        return "hi-IN";
    }

    if (selectedLanguage === "hinglish") {
        return "en-US";
    }

    if (selectedLanguage === "english") {
        return "en-US";
    }

    return /[\u0900-\u097F]/.test(text) ? "hi-IN" : "en-US";
}

function getPreferredVoice(lang) {
    const voices = window.speechSynthesis.getVoices();
    const languagePrefix = lang.split("-")[0].toLowerCase();
    const validVoice = (voice) => {
        const voiceLang = String(voice.lang || "").toLowerCase();
        const voiceName = String(voice.name || "").toLowerCase();

        if (lang === "hi-IN") {
            return voiceLang === "hi-in" || voiceName.includes("hindi") || voiceName.includes("india");
        }

        if (lang === "en-IN") {
            return voiceLang === "en-in"
                || voiceName.includes("india")
                || voiceLang === "en-us"
                || voiceLang === "en-gb";
        }

        return voiceLang === lang.toLowerCase() || voiceLang.startsWith(languagePrefix);
    };

    return voices.find(validVoice) || null;
}

function requiresHindiVoice() {
    return selectedLanguage === "hindi";
}

function updateSpeakerButton() {
    if (!speakerBtn) return;
    speakerBtn.classList.toggle("muted", !speakerEnabled);
    speakerBtn.innerHTML = speakerEnabled
        ? '<i class="fa-solid fa-volume-high"></i>'
        : '<i class="fa-solid fa-volume-xmark"></i>';
    speakerBtn.title = speakerEnabled ? "Speaker on" : "Speaker off";
    speakerBtn.setAttribute("aria-label", speakerBtn.title);
}

function updateLanguageButton() {
    if (!languageSelect) return;
    languageSelect.value = selectedLanguage;
}

function togglePassword(id, button) {
    const input = document.getElementById(id);
    if (!input) return;

    const isHidden = input.type === "password";
    input.type = isHidden ? "text" : "password";
    button.innerHTML = isHidden
        ? '<i class="fa-solid fa-eye-slash"></i>'
        : '<i class="fa-solid fa-eye"></i>';
}

function setupAuthForms() {
    document.getElementById("signupForm")?.addEventListener("submit", async (event) => {
        event.preventDefault();
        const payload = {
            name: document.getElementById("name").value.trim(),
            email: document.getElementById("email").value.trim(),
            password: document.getElementById("password").value
        };
        await submitAuth("signup", payload);
    });

    document.getElementById("loginForm")?.addEventListener("submit", async (event) => {
        event.preventDefault();
        const payload = {
            email: document.getElementById("loginEmail").value.trim(),
            password: document.getElementById("loginPassword").value
        };
        await submitAuth("login", payload);
    });
}

async function submitAuth(mode, payload) {
    try {
        const response = await fetch(`${API_BASE_URL}/auth/${mode}`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(payload)
        });

        const data = await response.json();
        if (!response.ok) {
            throw new Error(data.detail || "Authentication failed");
        }

        localStorage.setItem("gemchatToken", data.token);
        localStorage.setItem("gemchatUser", JSON.stringify(data.user));
        window.location.href = "index.html";
    } catch (error) {
        alert(error.message || "Backend is not connected.");
    }
}

chatForm?.addEventListener("submit", (event) => {
    event.preventDefault();
    sendMessage();
});

clearBtn?.addEventListener("click", clearChat);
settingsClearBtn?.addEventListener("click", clearChat);
settingsHealthBtn?.addEventListener("click", async () => {
    await checkBackend();
    addMessage("bot", `Backend status: ${apiStatus?.textContent || "unknown"}`);
});

toolButtons.forEach((button) => {
    button.addEventListener("click", () => setActiveTool(button.dataset.tool || "chat"));
});

pdfPanel?.addEventListener("submit", askPdf);
imagePanel?.addEventListener("submit", askImage);
searchPanel?.addEventListener("submit", runSearch);

speakerBtn?.addEventListener("click", () => {
    speakerEnabled = !speakerEnabled;
    localStorage.setItem(SPEAKER_KEY, String(speakerEnabled));
    if (!speakerEnabled && "speechSynthesis" in window) {
        window.speechSynthesis.cancel();
    }
    updateSpeakerButton();
});

languageSelect?.addEventListener("change", () => {
    selectedLanguage = languageSelect.value;
    localStorage.setItem(LANGUAGE_KEY, selectedLanguage);
    addMessage("bot", `Language set to ${languageSelect.options[languageSelect.selectedIndex].text}.`);
});

window.addEventListener("load", () => {
    if ("speechSynthesis" in window) {
        window.speechSynthesis.getVoices();
        window.speechSynthesis.onvoiceschanged = () => window.speechSynthesis.getVoices();
    }
    updateSpeakerButton();
    updateLanguageButton();
    renderChat();
    setupAuthForms();
    checkBackend();
    setActiveTool("chat");
});
