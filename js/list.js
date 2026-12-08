// Handles fetching and displaying available treasure hunts on app.html

const API_LIST_URL = "https://codecyprus.org/th/api/list";

// Store hunts locally so the search bar can filter without calling the API again
let cachedHunts = [];

// Turn milliseconds into a readable duration like "30 min" or "1h 15m"
function formatDuration(ms) {
    if (!ms || ms <= 0) return "Untimed";
    const mins = Math.round(ms / 60000);
    if (mins < 60) return `${mins} min`;
    const hrs = Math.floor(mins / 60);
    const rem = mins % 60;
    return rem ? `${hrs}h ${rem}m` : `${hrs}h`;
}

// Check if the saved cookie session has already run out of time
function isSavedSessionExpired() {
    const startedAt = Number(typeof getCookie === "function" ? getCookie("sessionStartedAt") : 0);
    const maxDuration = Number(typeof getCookie === "function" ? getCookie("huntMaxDuration") : 0);
    if (!startedAt || !maxDuration) return false;
    return Date.now() >= startedAt + maxDuration;
}

// Show or hide the status banner above the hunt list
function showListStatus(message, type) {
    const banner = document.getElementById("statusBanner");
    if (!banner) return;
    if (!message) {
        banner.className = "status-banner";
        banner.textContent = "";
        return;
    }
    banner.className = `status-banner visible ${type || "info"}`;
    banner.textContent = message;
}

// Show placeholder cards while waiting for the API response
function showSkeletons() {
    const list = document.getElementById("challenges");
    if (!list) return;
    list.innerHTML = `
        <li class="skeleton-card" aria-hidden="true"></li>
        <li class="skeleton-card" aria-hidden="true"></li>
        <li class="skeleton-card" aria-hidden="true"></li>
    `;
}

// Build and display the hunt cards inside #challenges
function renderHunts(hunts) {
    const list = document.getElementById("challenges");
    if (!list) return;
    list.innerHTML = "";

    if (!hunts || hunts.length === 0) {
        const empty = document.createElement("li");
        empty.className = "card empty-state";
        empty.textContent = "No matching treasure hunts found right now.";
        list.appendChild(empty);
        return;
    }

    const savedHuntId = typeof getCookie === "function" ? getCookie("treasureHuntID") : "";
    const savedSession = typeof getCookie === "function" ? getCookie("sessionID") : "";
    const savedCompleted = typeof getCookie === "function" && getCookie("sessionCompleted") === "1";
    const sessionStillActive = savedSession !== "" && !isSavedSessionExpired() && !savedCompleted;
    const now = Date.now();

    hunts.forEach((hunt) => {
        const item = document.createElement("li");
        item.className = "hunt-card-link";

        const isFinished = hunt.endsOn && now > hunt.endsOn;

        const header = document.createElement("div");
        header.className = "hunt-card-header";
        const title = document.createElement("h2");
        title.className = "hunt-card-title";
        title.textContent = hunt.name || "Untitled Treasure Hunt";
        header.appendChild(title);

        const desc = document.createElement("p");
        desc.className = "hunt-card-desc";
        desc.textContent = hunt.description || "Join this live CodeCyprus Treasure Hunt challenge.";

        const badges = document.createElement("div");
        badges.className = "badge-row";
        badges.style.marginBottom = "12px";

        const durationBadge = document.createElement("span");
        durationBadge.className = "badge badge-active";
        durationBadge.textContent = `Duration: ${formatDuration(hunt.maxDuration)}`;
        badges.appendChild(durationBadge);

        if (hunt.hasPrize) {
            const prizeBadge = document.createElement("span");
            prizeBadge.className = "badge badge-prize";
            prizeBadge.textContent = "Prize Available";
            badges.appendChild(prizeBadge);
        }

        if (isFinished) {
            const doneBadge = document.createElement("span");
            doneBadge.className = "badge";
            doneBadge.textContent = "Finished";
            badges.appendChild(doneBadge);
        } else if (sessionStillActive && savedHuntId === hunt.uuid) {
            const resumeBadge = document.createElement("span");
            resumeBadge.className = "badge badge-resume";
            resumeBadge.textContent = "Session In Progress";
            badges.appendChild(resumeBadge);
        } else if (savedCompleted && savedSession !== "" && savedHuntId === hunt.uuid) {
            const completedBadge = document.createElement("span");
            completedBadge.className = "badge badge-prize";
            completedBadge.textContent = "Session Complete";
            badges.appendChild(completedBadge);
        }

        // Action buttons: Play/Resume and direct Leaderboard link (works even without an active session)
        const actions = document.createElement("div");
        actions.className = "action-row";
        actions.style.marginTop = "4px";

        if (!isFinished) {
            const playLink = document.createElement("a");
            playLink.className = "btn btn-primary";
            playLink.href = `start.html?uuid=${encodeURIComponent(hunt.uuid)}&app=ExcellenceApp&name=${encodeURIComponent(hunt.name)}&duration=${encodeURIComponent(hunt.maxDuration || 0)}`;
            playLink.textContent = (sessionStillActive && savedHuntId === hunt.uuid)
                ? "Resume Hunt"
                : (savedCompleted && savedSession !== "" && savedHuntId === hunt.uuid)
                    ? "Play Again"
                    : "Play Hunt";
            actions.appendChild(playLink);
        }

        const lbLink = document.createElement("a");
        lbLink.className = "btn btn-secondary";
        lbLink.href = `leaderboard.html?uuid=${encodeURIComponent(hunt.uuid)}`;
        lbLink.textContent = "Leaderboard";
        actions.appendChild(lbLink);

        item.appendChild(header);
        item.appendChild(desc);
        item.appendChild(badges);
        item.appendChild(actions);
        list.appendChild(item);
    });
}

// Fetch hunts from CodeCyprus /api/list (optionally including finished hunts)
function getChallenges() {
    showListStatus("", "");
    showSkeletons();

    const includeFinished = document.getElementById("includeFinishedToggle")?.checked;
    const url = includeFinished ? `${API_LIST_URL}?include-finished` : API_LIST_URL;

    fetch(url)
        .then((res) => {
            if (!res.ok) throw new Error(`Server returned HTTP ${res.status}`);
            return res.json();
        })
        .then((thcResponse) => {
            if (thcResponse.status !== "OK") {
                const msg = (thcResponse.errorMessages || ["Unknown API error"]).join(" ");
                showListStatus(`Unable to load treasure hunts: ${msg}`, "error");
                renderHunts([]);
                return;
            }
            cachedHunts = thcResponse.treasureHunts || [];
            renderHunts(cachedHunts);
        })
        .catch((err) => {
            showListStatus(`Could not reach CodeCyprus server (${err.message}). Please check your connection and try again.`, "error");
            renderHunts([]);
        });
}

document.addEventListener("DOMContentLoaded", () => {
    const searchInput = document.getElementById("huntSearch");
    const refreshBtn = document.getElementById("refreshHuntsBtn");
    const finishedToggle = document.getElementById("includeFinishedToggle");

    if (searchInput) {
        searchInput.addEventListener("input", () => {
            const query = searchInput.value.trim().toLowerCase();
            if (!query) {
                renderHunts(cachedHunts);
                return;
            }
            const filtered = cachedHunts.filter((h) =>
                (h.name || "").toLowerCase().includes(query) ||
                (h.description || "").toLowerCase().includes(query)
            );
            renderHunts(filtered);
        });
    }

    if (refreshBtn) refreshBtn.addEventListener("click", getChallenges);
    if (finishedToggle) finishedToggle.addEventListener("change", getChallenges);

    getChallenges();
});
