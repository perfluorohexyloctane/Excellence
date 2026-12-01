// Registers the root service worker and handles the custom Install App button

let deferredInstallPrompt = null;

// Register serviceWorker.js once the page finishes loading
window.addEventListener("load", () => {
    const canUseSW =
        location.protocol === "https:" ||
        location.hostname === "localhost" ||
        location.hostname === "127.0.0.1";

    if ("serviceWorker" in navigator && canUseSW) {
        navigator.serviceWorker.register("./serviceWorker.js").catch(() => {});
    }
});

// Save the browser's install prompt so we can trigger it from our own button
window.addEventListener("beforeinstallprompt", (event) => {
    event.preventDefault();
    deferredInstallPrompt = event;

    const installBtn = document.getElementById("pwaInstallBtn");
    if (installBtn) {
        installBtn.style.display = "inline-flex";
    }
});

// Called when the user clicks "Install as App" or "Install App"
async function installExcellencePWA() {
    if (!deferredInstallPrompt) return;

    deferredInstallPrompt.prompt();
    try {
        await deferredInstallPrompt.userChoice;
    } catch (err) {
        // User closed the installation prompt
    }

    deferredInstallPrompt = null;
    const installBtn = document.getElementById("pwaInstallBtn");
    if (installBtn) {
        installBtn.style.display = "none";
    }
}
