// Cycles between Standard, Sunlight (high-contrast outdoor), and Dark themes
// Also closes open modals when the user presses Escape

const THEME_STORAGE_KEY = "excellence_theme_mode";
const THEME_MODES = ["standard", "sunlight", "dark"];

// Apply the chosen theme class to the page body and update the navbar toggle button
function applyThemeMode(mode) {
    const validMode = THEME_MODES.includes(mode) ? mode : "standard";
    document.documentElement.classList.remove("sunlight-mode", "dark-mode");
    document.body.classList.remove("sunlight-mode", "dark-mode");

    if (validMode === "sunlight") {
        document.documentElement.classList.add("sunlight-mode");
        document.body.classList.add("sunlight-mode");
    } else if (validMode === "dark") {
        document.documentElement.classList.add("dark-mode");
        document.body.classList.add("dark-mode");
    }

    const btn = document.getElementById("themeToggleBtn");
    if (btn) {
        // Show the next mode the button will switch to
        if (validMode === "standard") {
            btn.textContent = "Sunlight Mode";
            btn.title = "Current: Standard theme. Click for high-contrast Sunlight Mode.";
        } else if (validMode === "sunlight") {
            btn.textContent = "Dark Mode";
            btn.title = "Current: Sunlight Mode. Click for Dark Mode.";
        } else {
            btn.textContent = "Standard Mode";
            btn.title = "Current: Dark Mode. Click to return to Standard theme.";
        }
        btn.setAttribute("aria-label", btn.title);
    }
}

// Advance to the next theme in order: Standard -> Sunlight -> Dark -> Standard
function cycleThemeMode() {
    let current = "standard";
    if (document.body.classList.contains("sunlight-mode")) {
        current = "sunlight";
    } else if (document.body.classList.contains("dark-mode")) {
        current = "dark";
    }

    const next = THEME_MODES[(THEME_MODES.indexOf(current) + 1) % THEME_MODES.length];
    try {
        localStorage.setItem(THEME_STORAGE_KEY, next);
    } catch (_) {}
    applyThemeMode(next);
}

document.addEventListener("DOMContentLoaded", () => {
    let saved = "standard";
    try {
        saved = localStorage.getItem(THEME_STORAGE_KEY) || "standard";
    } catch (_) {}
    applyThemeMode(saved);

    // Let users close any open modal with the Escape key (desktop)
    document.addEventListener("keydown", (e) => {
        if (e.key === "Escape") {
            if (typeof closeQrModal === "function") closeQrModal();
            if (typeof closeMapModal === "function") closeMapModal();
            if (typeof closeHistoryModal === "function") closeHistoryModal();
        }
    });

    // Let mobile and desktop users close any modal by tapping the backdrop outside the card
    document.addEventListener("click", (e) => {
        if (!e.target || !e.target.classList || !e.target.classList.contains("modal-backdrop")) return;
        if (e.target.id === "qrModal" && typeof closeQrModal === "function") closeQrModal();
        if (e.target.id === "mapModal" && typeof closeMapModal === "function") closeMapModal();
        if (e.target.id === "historyModal" && typeof closeHistoryModal === "function") closeHistoryModal();
    });
});
