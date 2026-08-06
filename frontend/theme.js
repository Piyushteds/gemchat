const themeBtn = document.getElementById("themeBtn");

function applyTheme(theme) {
    document.body.classList.toggle("dark", theme === "dark");
    if (themeBtn) {
        themeBtn.innerHTML = theme === "dark"
            ? '<i class="fa-solid fa-sun"></i>'
            : '<i class="fa-solid fa-moon"></i>';
    }
}

const savedTheme = localStorage.getItem("theme") || "light";
applyTheme(savedTheme);

themeBtn?.addEventListener("click", () => {
    const nextTheme = document.body.classList.contains("dark") ? "light" : "dark";
    localStorage.setItem("theme", nextTheme);
    applyTheme(nextTheme);
});
