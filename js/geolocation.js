// Excellence Treasure Hunt - Geolocation Manager
// Periodically updates the CodeCyprus server with player coordinates and logs path points locally.

const LOCATION_UPDATE_INTERVAL_MS = 60000; // every 60 seconds
let locationTimerId = null;
let lastKnownCoords = null;

function setGpsBadge(text, stateClass) {
    const badge = document.getElementById("gpsStatusBadge");
    if (!badge) return;
    badge.textContent = text;
    badge.className = `badge ${stateClass || ""}`.trim();
}

function savePathPoint(sessionId, lat, lng, label) {
    if (!sessionId) return;
    const key = `excellence_path_${sessionId}`;
    try {
        const existing = JSON.parse(localStorage.getItem(key) || "[]");
        existing.push({
            lat: Number(lat),
            lng: Number(lng),
            label: label || "GPS Update",
            timestamp: Date.now()
        });
        localStorage.setItem(key, JSON.stringify(existing));
    } catch (_) {
        // Ignore storage quota errors
    }
}

function getPathPoints(sessionId) {
    if (!sessionId) return [];
    try {
        return JSON.parse(localStorage.getItem(`excellence_path_${sessionId}`) || "[]");
    } catch (_) {
        return [];
    }
}

/**
 * Fetches current browser geolocation and sends it to CodeCyprus /location.
 * Returns a Promise that resolves to { ok, lat, lng, message }.
 */
function updateServerLocation(sessionId, label) {
    return new Promise((resolve) => {
        if (!sessionId) {
            resolve({ ok: false, message: "No active session." });
            return;
        }
        if (!("geolocation" in navigator)) {
            setGpsBadge("GPS Unsupported", "badge-prize");
            resolve({ ok: false, message: "Geolocation is not supported by this browser." });
            return;
        }

        setGpsBadge("Updating GPS...", "badge-active");
        navigator.geolocation.getCurrentPosition(
            (position) => {
                const lat = Number(position.coords.latitude.toFixed(6));
                const lng = Number(position.coords.longitude.toFixed(6));
                lastKnownCoords = { lat, lng, accuracy: position.coords.accuracy };
                savePathPoint(sessionId, lat, lng, label || "Location Sync");

                const locURL = `https://codecyprus.org/th/api/location?session=${encodeURIComponent(sessionId)}&latitude=${encodeURIComponent(lat)}&longitude=${encodeURIComponent(lng)}`;
                fetch(locURL)
                    .then((r) => r.json())
                    .then((data) => {
                        if (data.status === "OK") {
                            // CodeCyprus ignores location updates sent within 30 seconds of the previous one
                            const wasThrottled = (data.message || "").toLowerCase().includes("ignored update");
                            setGpsBadge(wasThrottled ? "GPS Cached (<30s cooldown)" : `GPS Synced (${lat.toFixed(3)}, ${lng.toFixed(3)})`, "badge-resume");
                            resolve({ ok: true, lat, lng, message: data.message || "Location updated." });
                        } else {
                            const msg = (data.errorMessages || ["Location update rejected."]).join(" ");
                            setGpsBadge("GPS Sync Warning", "badge-prize");
                            resolve({ ok: false, lat, lng, message: msg });
                        }
                    })
                    .catch((err) => {
                        setGpsBadge("GPS Offline", "badge-prize");
                        resolve({ ok: false, lat, lng, message: err.message });
                    });
            },
            (err) => {
                let reason = "GPS permission denied.";
                if (err.code === 2) reason = "GPS signal unavailable.";
                if (err.code === 3) reason = "GPS request timed out.";
                setGpsBadge(reason, "badge-prize");
                resolve({ ok: false, message: reason });
            },
            {
                enableHighAccuracy: true,
                timeout: 10000,
                maximumAge: 15000
            }
        );
    });
}

function startPeriodicLocationUpdates(sessionId) {
    stopPeriodicLocationUpdates();
    if (!sessionId) return;
    updateServerLocation(sessionId, "Session Start");
    locationTimerId = setInterval(() => {
        updateServerLocation(sessionId, "Periodic Sync");
    }, LOCATION_UPDATE_INTERVAL_MS);
}

function stopPeriodicLocationUpdates() {
    if (locationTimerId) {
        clearInterval(locationTimerId);
        locationTimerId = null;
    }
}
