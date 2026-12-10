// Root service worker for Excellence Treasure Hunt
// Placed at the root so it covers every page on GitHub Pages (not just /js/)

const CACHE_NAME = "excellence-v4";

// Core files cached when the service worker installs
const STATIC_ASSETS = [
    "./",
    "./manifest.json",
    "./index.html",
    "./app.html",
    "./start.html",
    "./leaderboard.html",
    "./notes.html",
    "./test.html",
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
    "./js/themeToggle.js",
    "./js/unitTests.js",
    "./js/lib/instascan.min.js",
    "./js/lib/leaflet.js",
    "./js/lib/marked.min.js",
    "./icons/icon-192.png",
    "./icons/icon-512.png",
    "./icons/social/youtube.svg",
    "./icons/social/instagram.svg",
    "./icons/social/tiktok.svg",
    "./icons/social/reddit.svg",
    "./icons/social/x.svg"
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

// Clean up older cache versions when the cache name changes, then take control of open tabs
self.addEventListener("activate", (event) => {
    event.waitUntil(
        caches.keys()
            .then((keys) => {
                const oldKeys = keys.filter((key) => key !== CACHE_NAME);
                return Promise.all(oldKeys.map((key) => caches.delete(key)));
            })
            .then(() => self.clients.claim())
    );
});

// Let live API and third-party requests go straight to the network.
// For same-origin app files, use network-first with cache fallback so updates show up immediately
// when online, while still working offline from the cached copy.
self.addEventListener("fetch", (event) => {
    if (event.request.method !== "GET") {
        return;
    }

    const requestUrl = new URL(event.request.url);
    if (requestUrl.origin !== self.location.origin || requestUrl.href.includes("codecyprus.org/th/")) {
        return;
    }

    event.respondWith(
        fetch(event.request)
            .then((networkResponse) => {
                if (networkResponse && networkResponse.ok && networkResponse.type === "basic") {
                    const copy = networkResponse.clone();
                    caches.open(CACHE_NAME)
                        .then((cache) => cache.put(event.request, copy))
                        .catch(() => {});
                }
                return networkResponse;
            })
            .catch(async () => {
                const cached =
                    (await caches.match(event.request)) ||
                    (await caches.match(event.request, { ignoreSearch: true }));
                if (cached) {
                    return cached;
                }
                if (event.request.mode === "navigate") {
                    const fallbackPage = await caches.match("./index.html");
                    if (fallbackPage) {
                        return fallbackPage;
                    }
                }
                return new Response("Offline", {
                    status: 503,
                    statusText: "Offline",
                    headers: { "Content-Type": "text/plain" }
                });
            })
    );
});
