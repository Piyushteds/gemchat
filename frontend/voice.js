const voiceBtn = document.getElementById("voiceBtn");
const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;

if (voiceBtn && SpeechRecognition) {
    const recognition = new SpeechRecognition();
    recognition.lang = "en-US";
    recognition.continuous = false;
    recognition.interimResults = false;

    voiceBtn.addEventListener("click", () => {
        voiceBtn.innerHTML = '<i class="fa-solid fa-stop"></i>';
        voiceBtn.style.background = "#ef4444";
        voiceBtn.style.color = "#fff";
        recognition.start();
    });

    recognition.onresult = (event) => {
        const transcript = event.results[0][0].transcript;
        const input = document.getElementById("message");
        if (input) {
            input.value = transcript;
            sendMessage();
        }
    };

    recognition.onend = () => {
        voiceBtn.innerHTML = '<i class="fa-solid fa-microphone"></i>';
        voiceBtn.style.background = "";
        voiceBtn.style.color = "";
    };

    recognition.onerror = () => {
        recognition.onend();
    };
} else if (voiceBtn) {
    voiceBtn.disabled = true;
    voiceBtn.title = "Voice input is not supported in this browser";
}
