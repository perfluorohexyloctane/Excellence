// Excellence Treasure Hunt - Interactive Visited Path Map (Leaflet.js + OpenStreetMap)

let leafletMap = null;
let mapLayerGroup = null;

// Default center: UCLan Cyprus campus in Pyla, Larnaca
const DEFAULT_CENTER = [35.0085, 33.6970];

function openMapModal() {
    const modal = document.getElementById("mapModal");
    const summaryEl = document.getElementById("mapPathSummary");
    if (!modal) return;
    modal.style.display = "flex";

    const sid = typeof sessionID !== "undefined" && sessionID ? sessionID : getCookie("sessionID");
    const points = typeof getPathPoints === "function" ? getPathPoints(sid) : [];

    if (typeof L === "undefined") {
        if (summaryEl) summaryEl.textContent = "Map library could not be loaded (offline mode).";
        return;
    }

    if (!leafletMap) {
        leafletMap = L.map("huntMapCanvas").setView(DEFAULT_CENTER, 16);
        L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
            maxZoom: 19,
            attribution: "&copy; OpenStreetMap contributors"
        }).addTo(leafletMap);
        mapLayerGroup = L.layerGroup().addTo(leafletMap);
    }

    mapLayerGroup.clearLayers();

    if (points.length === 0) {
        if (summaryEl) {
            summaryEl.textContent = "No GPS checkpoints recorded yet. Showing UCLan Cyprus campus area — tap Sync GPS to plot your location.";
        }
        L.marker(DEFAULT_CENTER).addTo(mapLayerGroup).bindPopup("UCLan Cyprus Starting Zone").openPopup();
        leafletMap.setView(DEFAULT_CENTER, 16);
    } else {
        const latLngs = points.map((p) => [p.lat, p.lng]);
        if (latLngs.length > 1) {
            L.polyline(latLngs, { color: "#0284c7", weight: 4, opacity: 0.85 }).addTo(mapLayerGroup);
        }

        points.forEach((p, i) => {
            const time = new Date(p.timestamp).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
            const marker = L.circleMarker([p.lat, p.lng], {
                radius: i === points.length - 1 ? 8 : 5,
                fillColor: i === points.length - 1 ? "#d97706" : "#0284c7",
                color: "#ffffff",
                weight: 2,
                fillOpacity: 0.95
            }).addTo(mapLayerGroup);
            marker.bindPopup(`<strong>#${i + 1}: ${p.label}</strong><br>${time}`);
        });

        const bounds = L.latLngBounds(latLngs);
        leafletMap.fitBounds(bounds.pad(0.25), { maxZoom: 18 });
        if (summaryEl) {
            summaryEl.textContent = `Showing ${points.length} recorded GPS checkpoint${points.length === 1 ? "" : "s"} along your hunt trail.`;
        }
    }

    setTimeout(() => {
        if (leafletMap) leafletMap.invalidateSize();
    }, 150);
}

async function manualSyncGpsForMap() {
    const sid = typeof sessionID !== "undefined" && sessionID ? sessionID : getCookie("sessionID");
    if (typeof updateServerLocation === "function" && sid) {
        await updateServerLocation(sid, "Manual Map Sync");
        openMapModal();
    }
}

function closeMapModal() {
    const modal = document.getElementById("mapModal");
    if (modal) modal.style.display = "none";
}
