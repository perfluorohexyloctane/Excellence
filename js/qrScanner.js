// Excellence Treasure Hunt - QR Code Scanner (Instascan + Multi-camera Switcher)
// Implements Worksheet 7 Challenges 1 & 2: toggleable modal + camera cycling + smart URL/text handling.

let qrScannerInstance = null;
let availableCameras = [];
let activeCameraIndex = 0;
let lastScannedContent = "";

function isValidHttpUrl(str) {
    try {
        const u = new URL(str.trim());
        return u.protocol === "http:" || u.protocol === "https:";
    } catch (_) {
        return false;
    }
}

function setQrStatus(msg, isError) {
    const el = document.getElementById("qrStatusText");
    if (!el) return;
    el.textContent = msg;
    el.style.color = isError ? "#b91c1c" : "#475569";
}

function handleQrScannedContent(content) {
    lastScannedContent = (content || "").trim();
    const resultBox = document.getElementById("qrResultBox");
    const resultText = document.getElementById("qrResultText");
    const openUrlBtn = document.getElementById("qrOpenUrlBtn");

    if (resultText) resultText.textContent = lastScannedContent;
    if (resultBox) resultBox.style.display = "block";

    if (openUrlBtn) {
        if (isValidHttpUrl(lastScannedContent)) {
            openUrlBtn.style.display = "inline-flex";
            openUrlBtn.href = lastScannedContent;
        } else {
            openUrlBtn.style.display = "none";
        }
    }

    // Stop camera after successful scan (Challenge 1)
    stopQrCamera();
    setQrStatus("QR code scanned successfully!", false);

    // Track QR scan for Achievement Badges if history module is loaded
    if (typeof recordQrScanBadge === "function") {
        recordQrScanBadge();
    }
}

function insertQrResultAsAnswer() {
    if (!lastScannedContent) return;
    const input = document.getElementById("userAnswer");
    if (input && input.type !== "hidden") {
        input.value = lastScannedContent;
    } else if (typeof selectChoice === "function") {
        const upper = lastScannedContent.toUpperCase();
        const choiceButtons = Array.from(document.querySelectorAll("#dynamicAnswerInput .choice-btn"));
        const matchBtn = choiceButtons.find((btn) => {
            const val = btn.dataset.value || "";
            return val === lastScannedContent || val.toUpperCase() === upper;
        });
        if (matchBtn) {
            selectChoice(matchBtn.dataset.value, matchBtn);
        }
    }
    closeQrModal();
}

function startCameraByIndex(index) {
    if (!qrScannerInstance || availableCameras.length === 0) return;
    activeCameraIndex = index % availableCameras.length;
    const cam = availableCameras[activeCameraIndex];
    const isBackCamera = (cam.name || "").toLowerCase().includes("back") || (cam.name || "").toLowerCase().includes("rear");
    qrScannerInstance.mirror = !isBackCamera;

    qrScannerInstance.start(cam).then(() => {
        setQrStatus(`Camera active: ${cam.name || `Camera ${activeCameraIndex + 1}`}`, false);
    }).catch((err) => {
        setQrStatus(`Could not start camera: ${err.message || err}`, true);
    });
}

function switchQrCamera() {
    if (availableCameras.length < 2) {
        setQrStatus("Only one camera detected on this device.", false);
        return;
    }
    startCameraByIndex(activeCameraIndex + 1);
}

function stopQrCamera() {
    if (qrScannerInstance) {
        try {
            qrScannerInstance.stop();
        } catch (_) {
            // Ignore if already stopped
        }
    }
}

function openQrModal() {
    const modal = document.getElementById("qrModal");
    const resultBox = document.getElementById("qrResultBox");
    if (resultBox) resultBox.style.display = "none";
    if (modal) modal.style.display = "flex";

    const videoEl = document.getElementById("qrPreview");
    if (typeof Instascan === "undefined" || !videoEl) {
        setQrStatus("QR scanner library not loaded. You can still type or paste a code below.", true);
        return;
    }

    setQrStatus("Requesting camera access...", false);
    if (!qrScannerInstance) {
        qrScannerInstance = new Instascan.Scanner({
            video: videoEl,
            continuous: true,
            mirror: false,
            captureImage: false,
            backgroundScan: false,
            refractoryPeriod: 3000,
            scanPeriod: 2
        });
        qrScannerInstance.addListener("scan", handleQrScannedContent);
    }

    Instascan.Camera.getCameras()
        .then((cameras) => {
            availableCameras = cameras || [];
            const switchBtn = document.getElementById("switchCameraBtn");
            if (switchBtn) switchBtn.style.display = availableCameras.length > 1 ? "inline-flex" : "none";

            if (availableCameras.length > 0) {
                // Prefer back/environment camera on mobile devices
                const backIdx = availableCameras.findIndex((c) => /back|rear|environment/i.test(c.name || ""));
                startCameraByIndex(backIdx >= 0 ? backIdx : 0);
            } else {
                setQrStatus("No camera found on this device.", true);
            }
        })
        .catch((err) => {
            setQrStatus(`Camera permission denied or unavailable (${err.message || "check HTTPS/permissions"}).`, true);
        });
}

function closeQrModal() {
    stopQrCamera();
    const modal = document.getElementById("qrModal");
    if (modal) modal.style.display = "none";
}
