// Root service worker for Excellence Treasure Hunt
// Placed at the root so it covers every page on GitHub Pages (not just /js/)

const CACHE_NAME = "excellence-v3";

// Core files cached when the service worker installs
const STATIC_ASSETS = [
    "./",
    "./manifest.json",
    "./index.html",
    "./app.html",
    "./start.html",
    "./leaderboard.html",
    "./notes.html",
    "./css/theme.css",
    "./css/landing.css",
    "./css/leaflet.css",
    "./css/images/marker-icon.png",
    "./css/images/marker-icon-2x.png",
    "./css/images/marker-shadow.png",
    "./js/apiFetcher.js",
    "./js/cookies.js",
    "./js/geolocation.js",
    "./js/history.js",
    "./js/list.js",
    "./js/mapView.js",
    "./js/pwa.js",
    "./js/qrScanner.js",
    "./js/lib/instascan.min.js",
    "./js/lib/leaflet.js",
    "./js/lib/marked.min.js",
    "./icons/icon-192.png",
    "./icons/icon-512.png"
];

// Cache our static shell files on install
self.addEventListener("install", (event) => {
    event.waitUntil(
        caches.open(CACHE_NAME)
            .then((cache) => cache.addAll(STATIC_ASSETS))
            .catch(() => {})
    );
    self.skipWaiting();
});

// Clean up older cache versions when the cache name changes
self.addEventListener("activate", (event) => {
    event.waitUntil(
        caches.keys().then((keys) => {
            const oldKeys = keys.filter((key) => key !== CACHE_NAME);
            return Promise.all(oldKeys.map((key) => caches.delete(key)));
        })
    );
    self.clients.claim();
});

// Always fetch live CodeCyprus API calls from the network so questions and scores stay fresh
// Serve static files from cache first, falling back to network
self.addEventListener("fetch", (event) => {
    if (event.request.url.includes("codecyprus.org/th/")) {
        event.respondWith(fetch(event.request));
        return;
    }

    event.respondWith(
        caches.match(event.request).then((cached) => {
            return cached || fetch(event.request);
        })
    );
});
