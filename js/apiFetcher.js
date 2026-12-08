// Excellence Treasure Hunt - Core API Session & Question Controller
const API_BASE = "https://codecyprus.org/th/api";

// Runtime state variables for the active player and current question
let sessionID = "";
let canBeSkipped = false;
let currentQuestion = null;
let selectedChoiceAnswer = "";
let playerName = "";
let timerIntervalId = null;
let isStartingSession = false;
let isSubmittingAnswer = false;
let isSkippingQuestion = false;
let skipConfirmTimerId = null;
let skipConfirmArmed = false;
let endSessionConfirmArmed = false;
let endSessionConfirmTimerId = null;
let reviewHistoryIndex = -1; // -1 means viewing the live current question

// Parse query parameters passed in the URL (e.g. start.html?uuid=...&name=...&duration=...)
const params = new URLSearchParams(location.search);
const treasureHuntID = params.get("uuid") || "";
const appName = params.get("app") || "ExcellenceApp";
const huntNameParam = params.get("name") || "Treasure Hunt";
const huntDurationParam = Number(params.get("duration") || 0);

/*
 Displays or clears a status/error banner on the page
 @param {string} elementId - The ID of the banner element (e.g., "sessionBanner", "resultMessage")
 @param {string} message - Text to display; pass an empty string to hide the banner
 @param {string} type - Styling modifier class ("info", "success", or "error")
*/
function setBanner(elementId, message, type) {
    const el = document.getElementById(elementId);
    if (!el) return;

    // Reset and hide banner if no message is provided
    if (!message) {
        el.className = "status-banner";
        el.textContent = "";
        return;
    }
    el.className = `status-banner visible ${type || "info"}`;
    el.textContent = message;
}

//Switches the visible UI card on start.html by showing only the requested section and hiding the remaining two.
function showView(viewId) {
    ["resumeSessionCard", "playerNameEntry", "answerContainer"].forEach((id) => {
        const el = document.getElementById(id);
        if (el) el.style.display = id === viewId ? "block" : "none";
    });
}

//Removes all saved treasure hunt session cookies (uses deleteCookie from cookies.js)
function clearSessionCookies() {
    deleteCookie("playerName");
    deleteCookie("sessionID");
    deleteCookie("treasureHuntID");
    deleteCookie("sessionStartedAt");
    deleteCookie("huntMaxDuration");
    deleteCookie("sessionCompleted");
}

/**
 * Extracts http/https URLs from question text so users can open external clues in a new tab.
 */
// Finds any http:// or https:// links inside a question so we can show clickable buttons
function extractUrlsFromText(text) {
    if (!text) return [];

    // Strip any HTML tags using a temporary element so we only scan plain text
    const temp = document.createElement("div");
    temp.innerHTML = text;
    const words = (temp.textContent || "").split(/\s+/);

    const found = [];
    for (let i = 0; i < words.length; i++) {
        let word = words[i].trim();
        if (word.startsWith("http://") || word.startsWith("https://")) {
            // Trim trailing punctuation like a period or comma at the end of a sentence
            while (word.length > 0 && ".,);!?".includes(word[word.length - 1])) {
                word = word.slice(0, -1);
            }
            if (!found.includes(word)) {
                found.push(word);
            }
        }
    }
    return found;
}

function renderQuestionLinks(questionText) {
    const box = document.getElementById("questionLinks");
    if (!box) return;
    const urls = extractUrlsFromText(questionText);
    box.innerHTML = "";
    if (urls.length === 0) {
        box.style.display = "none";
        return;
    }
    box.style.display = "flex";
    urls.forEach((url, idx) => {
        const a = document.createElement("a");
        a.href = url;
        a.target = "_blank";
        a.rel = "noopener noreferrer";
        a.className = "btn btn-secondary";
        a.textContent = urls.length > 1 ? `Open Clue Link #${idx + 1}` : "Open Clue Link";
        box.appendChild(a);
    });
}

/**
 * Renders the appropriate input control for the CodeCyprus questionType:
 * BOOLEAN, MCQ, INTEGER, NUMERIC, or TEXT.
 */
function renderDynamicInput(questionType) {
    const container = document.getElementById("dynamicAnswerInput");
    if (!container) return;
    selectedChoiceAnswer = "";
    const type = (questionType || "TEXT").toUpperCase();

    const typeBadge = document.getElementById("questionTypeBadge");
    if (typeBadge) typeBadge.textContent = type;

    if (type === "MCQ") {
        container.innerHTML = `
      <div class="mcq-grid" role="group" aria-label="Multiple choice options">
        ${["A", "B", "C", "D"].map((letter) =>
            `<button type="button" class="choice-btn" data-value="${letter}" onclick="selectChoice('${letter}', this)">Option ${letter}</button>`
        ).join("")}
      </div>
      <input type="hidden" id="userAnswer" value="">
    `;
    } else if (type === "BOOLEAN") {
        container.innerHTML = `
      <div class="boolean-grid" role="group" aria-label="True or False">
        <button type="button" class="choice-btn" data-value="True" onclick="selectChoice('True', this)">True</button>
        <button type="button" class="choice-btn" data-value="False" onclick="selectChoice('False', this)">False</button>
      </div>
      <input type="hidden" id="userAnswer" value="">
    `;
    } else if (type === "INTEGER") {
        container.innerHTML = `
      <input type="text" inputmode="numeric" id="userAnswer" class="input-field" placeholder="Enter a whole number (e.g. 42)" autocomplete="off">
    `;
    } else if (type === "NUMERIC") {
        container.innerHTML = `
      <input type="text" inputmode="decimal" id="userAnswer" class="input-field" placeholder="Enter a number (e.g. 3.14)" autocomplete="off">
    `;
    } else {
        container.innerHTML = `
      <input type="text" id="userAnswer" class="input-field" placeholder="Type your answer here..." autocomplete="off">
    `;
    }
}

function selectChoice(val, btnEl) {
    selectedChoiceAnswer = val;
    const hidden = document.getElementById("userAnswer");
    if (hidden) hidden.value = val;
    document.querySelectorAll("#dynamicAnswerInput .choice-btn").forEach((b) => b.classList.remove("selected"));
    if (btnEl) btnEl.classList.add("selected");
}

// Checks if a string is a plain whole number or decimal without using Number() (avoids float overflow and "1e+18")
function isValidNumberString(str, allowDecimal) {
    if (!str) return false;
    const start = str[0] === "-" ? 1 : 0;
    if (start === str.length) return false; // just a minus sign

    let dotCount = 0;
    let digitCount = 0;
    for (let i = start; i < str.length; i++) {
        const ch = str[i];
        if (ch >= "0" && ch <= "9") {
            digitCount++;
        } else if (allowDecimal && ch === ".") {
            dotCount++;
            if (dotCount > 1) return false;
        } else {
            return false;
        }
    }
    return digitCount > 0;
}

function validateAnswerByType(answer, questionType) {
    const type = (questionType || "TEXT").toUpperCase();
    if (!answer) return "Please provide an answer before submitting.";
    if (type === "INTEGER" && !isValidNumberString(answer, false)) {
        return "This question requires a whole integer (e.g., 7 or -2).";
    }
    if (type === "NUMERIC" && !isValidNumberString(answer, true)) {
        return "This question requires a valid decimal number (e.g., 2.5).";
    }
    if (type === "BOOLEAN" && !["true", "false"].includes(answer.toLowerCase())) {
        return "Please choose True or False.";
    }
    if (type === "MCQ" && !["A", "B", "C", "D"].includes(answer.toUpperCase())) {
        return "Please select option A, B, C, or D.";
    }
    return "";
}

function formatCountdown(ms) {
    if (ms <= 0) return "00:00";
    const totalSec = Math.floor(ms / 1000);
    const mins = Math.floor(totalSec / 60);
    const secs = totalSec % 60;
    return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

function startHuntTimer() {
    if (timerIntervalId) clearInterval(timerIntervalId);
    const timerEl = document.getElementById("huntTimer");
    if (!timerEl) return;

    const startedAt = Number(getCookie("sessionStartedAt") || Date.now());
    const maxDuration = Number(getCookie("huntMaxDuration") || huntDurationParam || 0);
    if (!maxDuration || maxDuration <= 0) {
        timerEl.textContent = "Untimed";
        return;
    }

    const update = () => {
        const remaining = startedAt + maxDuration - Date.now();
        timerEl.textContent = formatCountdown(remaining);
        if (remaining <= 120000) {
            timerEl.classList.add("timer-low");
        } else {
            timerEl.classList.remove("timer-low");
        }
        if (remaining <= 0) {
            clearInterval(timerIntervalId);
            setCookie("sessionCompleted", "1", 7);
            setBanner("sessionBanner", "Time is up! Redirecting to the final leaderboard...", "error");
            location.href="leaderboard.html";
        }
    };
    update();
    timerIntervalId = setInterval(update, 1000);
}

function fetchLiveScore() {
    if (!sessionID) return;
    fetch(`${API_BASE}/score?session=${encodeURIComponent(sessionID)}`)
        .then((r) => r.json())
        .then((data) => {
            if (data.status === "OK") {
                const scoreEl = document.getElementById("liveScore");
                if (scoreEl) scoreEl.textContent = data.score;
            }
        })
        .catch(() => {});
}

// Resets the inline two-tap skip confirmation button back to its normal state
function resetSkipConfirmation() {
    skipConfirmArmed = false;
    if (skipConfirmTimerId) {
        clearTimeout(skipConfirmTimerId);
        skipConfirmTimerId = null;
    }
    const skipBtn = document.getElementById("skipBtn");
    if (skipBtn && currentQuestion) {
        const pen = typeof currentQuestion.skipScore === "number" ? currentQuestion.skipScore : -5;
        skipBtn.classList.remove("btn-danger");
        skipBtn.classList.add("btn-secondary");
        skipBtn.textContent = `Skip (${pen} pts)`;
    }
}

function skipCurrentQuestion() {
    if (isSkippingQuestion || isSubmittingAnswer) return;
    if (!canBeSkipped) {
        setBanner("resultMessage", "This question cannot be skipped.", "error");
        return;
    }
    const penalty = currentQuestion && typeof currentQuestion.skipScore === "number"
        ? currentQuestion.skipScore
        : -5;
    const skipBtn = document.getElementById("skipBtn");

    // Two-tap inline confirmation so browser popup blockers never break skipping
    if (!skipConfirmArmed) {
        skipConfirmArmed = true;
        if (skipBtn) {
            skipBtn.classList.remove("btn-secondary");
            skipBtn.classList.add("btn-danger");
            skipBtn.textContent = `Confirm Skip (${penalty} pts)?`;
        }
        setBanner("resultMessage", "Tap Skip again within 4 seconds to confirm skipping this clue.", "info");
        if (skipConfirmTimerId) clearTimeout(skipConfirmTimerId);
        skipConfirmTimerId = setTimeout(() => {
            resetSkipConfirmation();
        }, 4000);
        return;
    }
    resetSkipConfirmation();

    const submitBtn = document.getElementById("submitAnswerBtn");
    isSkippingQuestion = true;
    if (skipBtn) {
        skipBtn.disabled = true;
        skipBtn.textContent = "Skipping...";
    }
    if (submitBtn) submitBtn.disabled = true;

    const skipURL = `${API_BASE}/skip?session=${encodeURIComponent(sessionID)}`;
    fetch(skipURL)
        .then((response) => {
            if (!response.ok) throw new Error(`Skip API error (${response.status})`);
            return response.json();
        })
        .then((skipData) => {
            if (skipData.status === "OK") {
                if (typeof recordHistoryEntry === "function" && currentQuestion) {
                    recordHistoryEntry(sessionID, {
                        questionText: currentQuestion.questionText,
                        answer: "(Skipped)",
                        outcome: "skipped",
                        scoreAdjustment: skipData.scoreAdjustment || currentQuestion.skipScore || -5,
                        requiresLocation: currentQuestion.requiresLocation
                    });
                }
                setBanner("resultMessage", skipData.message || "Question skipped.", "info");
                if (skipData.completed) {
                    setCookie("sessionCompleted", "1", 7);
                    location.href = "leaderboard.html";
                    return;
                }
                fetchQuestion();
            } else {
                const errorText = (skipData.errorMessages || ["Unable to skip."]).join(", ");
                if (errorText.includes("Finished session") || errorText.includes("run out of time")) {
                    location.href = "leaderboard.html";
                    return;
                }
                setBanner("resultMessage", `Error: ${errorText}`, "error");
            }
        })
        .catch((error) => {
            setBanner("resultMessage", `Could not skip question: ${error.message}`, "error");
        })
        .finally(() => {
            isSkippingQuestion = false;
            if (skipBtn) skipBtn.disabled = false;
            if (submitBtn) submitBtn.disabled = false;
        });
}

/*
 Fetches the current question from the /question endpoint using the active sessionID.
 Redirects to leaderboard.html if the hunt is completed, or resets to name entry if expired.
*/
function fetchQuestion() {
    const questionURL = `${API_BASE}/question?session=${encodeURIComponent(sessionID)}`;
    fetch(questionURL)
        .then((response) => {
            if (!response.ok) throw new Error(`Question API error (${response.status})`);
            return response.json();
        })
        .then((questionData) => {
            if (questionData.status === "OK") {
                // If all questions have been answered/skipped, navigate to the leaderboard
                if (questionData.completed) {
                    setCookie("sessionCompleted", "1", 7);
                    location.href = "leaderboard.html";
                    return;
                }
                // Store current question details and update the Skip button visibility
                currentQuestion = questionData;
                canBeSkipped = Boolean(questionData.canBeSkipped);
                reviewHistoryIndex = -1;
                resetSkipConfirmation();

                // Render the question text (supports HTML formatting returned by the API)
                const qEl = document.getElementById("q");
                if (qEl) qEl.innerHTML = questionData.questionText;

                const ptsBadge = document.getElementById("questionPointsBadge");
                if (ptsBadge && typeof questionData.correctScore === "number") {
                    ptsBadge.textContent = `+${questionData.correctScore} / ${questionData.wrongScore} pts`;
                }

                const total = questionData.numOfQuestions || 1;
                const idx = (questionData.currentQuestionIndex || 0) + 1;
                const progEl = document.getElementById("questionProgress");
                if (progEl) progEl.textContent = `${idx} / ${total}`;
                const fillEl = document.getElementById("progressFill");
                if (fillEl) fillEl.style.width = `${Math.min(100, Math.round(((idx - 1) / total) * 100))}%`;

                const skipBtn = document.getElementById("skipBtn");
                if (skipBtn) {
                    if (canBeSkipped) {
                        skipBtn.style.display = "inline-flex";
                        const pen = typeof questionData.skipScore === "number" ? questionData.skipScore : -5;
                        skipBtn.textContent = `Skip (${pen} pts)`;
                    } else {
                        skipBtn.style.display = "none";
                    }
                }

                const locBadge = document.getElementById("locationReqBadge");
                if (locBadge) {
                    locBadge.style.display = questionData.requiresLocation ? "inline-flex" : "none";
                }

                renderQuestionLinks(questionData.questionText);
                renderDynamicInput(questionData.questionType);
                if (typeof updateClueReviewControls === "function") updateClueReviewControls();
                fetchLiveScore();
            } else {
                // Session is invalid or expired on the server: clear cookies and prompt for a new session
                const msg = (questionData.errorMessages || ["Session invalid or expired."]).join(" ");
                setBanner("sessionBanner", `${msg} Please start a new session.`, "error");
                clearSessionCookies();
                showView("playerNameEntry");
            }
        })
        .catch((error) => {
            setBanner("sessionBanner", `Network error while loading question: ${error.message}`, "error");
        });
}

//Submits the user's typed answer to the /answer endpoint and handles feedback, progression to the next question, or redirection on hunt completion/timeout
async function submitUserAnswer() {
    if (isSubmittingAnswer || isSkippingQuestion) return;

    const input = document.getElementById("userAnswer");
    const answer = (input ? input.value : selectedChoiceAnswer).trim();

    const validationError = validateAnswerByType(answer, currentQuestion ? currentQuestion.questionType : "TEXT");
    if (validationError) {
        setBanner("resultMessage", validationError, "error");
        return;
    }

    const submitBtn = document.getElementById("submitAnswerBtn");
    const skipBtn = document.getElementById("skipBtn");
    const originalBtnText = submitBtn ? submitBtn.textContent : "Submit Answer";
    isSubmittingAnswer = true;
    if (submitBtn) {
        submitBtn.disabled = true;
        submitBtn.textContent = "Submitting...";
    }
    if (skipBtn) skipBtn.disabled = true;

    try {
        // Force-update player GPS location right before answering a location-sensitive question
        if (currentQuestion && currentQuestion.requiresLocation && typeof updateServerLocation === "function") {
            setBanner("resultMessage", "Syncing your GPS location before checking answer...", "info");
            const locRes = await updateServerLocation(sessionID, `Q${(currentQuestion.currentQuestionIndex || 0) + 1} Answer`);
            if (!locRes.ok) {
                setBanner("resultMessage", `Warning: ${locRes.message} Submitting answer anyway...`, "info");
            }
        }

        const answerURL = `${API_BASE}/answer?session=${encodeURIComponent(sessionID)}&answer=${encodeURIComponent(answer)}`;
        const response = await fetch(answerURL);
        if (!response.ok) throw new Error(`Answer API error (${response.status})`);
        const answerData = await response.json();

        if (answerData.status === "OK") {
            // Show API feedback ("success" if correct, "error" if incorrect)
            if (typeof recordHistoryEntry === "function" && currentQuestion) {
                recordHistoryEntry(sessionID, {
                    questionText: currentQuestion.questionText,
                    answer: answer,
                    outcome: answerData.correct ? "correct" : "wrong",
                    scoreAdjustment: answerData.scoreAdjustment || 0,
                    requiresLocation: currentQuestion.requiresLocation
                });
            }
            setBanner("resultMessage", answerData.message, answerData.correct ? "success" : "error");

            // Redirect if this answer finished the treasure hunt
            if (answerData.completed) {
                setCookie("sessionCompleted", "1", 7);
                location.href = "leaderboard.html";
                return;
            }
            // On a correct answer, load the next question; otherwise refresh score
            if (answerData.correct) {
                fetchQuestion();
            } else {
                fetchLiveScore();
            }
        } else {
            const errorText = (answerData.errorMessages || ["Unknown error"]).join(", ");
            // Redirect to leaderboard if the session ended or timer expired mid-hunt
            if (errorText.includes("Finished session") || errorText.includes("run out of time")) {
                location.href = "leaderboard.html";
                return;
            }
            setBanner("resultMessage", `Error: ${errorText}`, "error");
        }
    } catch (error) {
        setBanner("resultMessage", `Could not submit answer: ${error.message}`, "error");
    } finally {
        isSubmittingAnswer = false;
        if (submitBtn) {
            submitBtn.disabled = false;
            submitBtn.textContent = originalBtnText;
        }
        if (skipBtn) skipBtn.disabled = false;
    }
}

function buildScoreShareText() {
    const rawName = document.getElementById("scorePlayerName")?.textContent || getCookie("playerName") || "Explorer";
    const rawHunt = document.getElementById("leaderboardHeader")?.textContent || "Treasure Hunt";
    const name = sanitizePlayerName(rawName, 24);
    const hunt = sanitizePlayerName(rawHunt, 40);
    const score = document.getElementById("playerScore")?.textContent || "0";
    return `I just scored ${score} points as "${name}" in ${hunt} using Excellence Treasure Hunt! Try it: https://perfluorohexyloctane.github.io/Excellence/index.html @ExcellenceTHunt`;
}

function shareScoreToTwitter() {
    const text = buildScoreShareText();
    const url = `https://twitter.com/intent/tweet?text=${encodeURIComponent(text)}`;
    window.open(url, "_blank", "noopener,noreferrer");
}

function copyScoreSummary() {
    const text = buildScoreShareText();
    if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(text).then(() => {
            setBanner("shareFeedback", "Score summary copied to clipboard!", "success");
        }).catch(() => {
            setBanner("shareFeedback", text, "info");
        });
    } else {
        setBanner("shareFeedback", text, "info");
    }
}

function sanitizePlayerName(rawName, maxLen = 24) {
    if (typeof rawName !== "string") return "Player";

    let cleaned = rawName
        // Remove ASCII control chars and invisible/bidi override characters
        .replace(/[\u0000-\u001F\u007F\u0085\u200B-\u200F\u2028\u2029\u202A-\u202E\u2066-\u2069]/g, " ")
        .replace(/\s+/g, " ")
        .trim();

    // Collapse stacked combining marks (Zalgo) to at most 1 per character
    cleaned = cleaned.replace(/([\u0300-\u036f\u1ab0-\u1aff\u1dc0-\u1dff\u20d0-\u20ff\ufe20-\ufe2f])\1+/g, "$1");

    // Collapse excessive repeated characters (e.g. "‰‰‰..." or "aaaa...")
    cleaned = cleaned.replace(/(.)\1{3,}/g, "$1$1$1…");

    if (!cleaned) return "Player";

    const chars = Array.from(cleaned);
    return chars.length > maxLen ? `${chars.slice(0, maxLen).join("")}…` : cleaned;
}

// Leaderboard pagination state (shows 10 players at a time)
let allLeaderboardUsers = [];
let leaderboardVisibleCount = 10;
const LEADERBOARD_PAGE_SIZE = 10;

// Renders the currently visible slice of leaderboard rows and updates the Load More button
function renderLeaderboardPage() {
    const activePlayer = getCookie("playerName");
    const cleanActivePlayer = activePlayer ? sanitizePlayerName(activePlayer) : "";
    const tableHeader = document.getElementById("usersTableHeader");
    const tableBody = document.getElementById("usersTableBody");
    const countInfo = document.getElementById("leaderboardCountInfo");
    const paginationBar = document.getElementById("leaderboardPagination");
    const loadMoreBtn = document.getElementById("loadMorePlayersBtn");
    if (!tableHeader || !tableBody) return;

    tableHeader.innerHTML = "";
    tableBody.innerHTML = "";

    const headerRow = document.createElement("tr");
    ["Rank", "Player", "Score", "Completed"].forEach((label) => {
        const th = document.createElement("th");
        th.innerText = label;
        headerRow.appendChild(th);
    });
    tableHeader.appendChild(headerRow);

    const visibleSlice = allLeaderboardUsers.slice(0, leaderboardVisibleCount);
    visibleSlice.forEach((user, idx) => {
        const cleanPlayer = sanitizePlayerName(user.player);
        const row = document.createElement("tr");
        if (cleanActivePlayer && cleanPlayer === cleanActivePlayer) {
            row.className = "current-player-row";
        }

        const rankCell = document.createElement("td");
        const rankPill = document.createElement("span");
        rankPill.className = `rank-pill ${idx < 3 ? `rank-${idx + 1}` : ""}`.trim();
        rankPill.textContent = `#${idx + 1}`;
        rankCell.appendChild(rankPill);
        row.appendChild(rankCell);

        const dateText = user.completionTime
            ? new Date(user.completionTime).toLocaleDateString()
            : "In progress";

        [cleanPlayer, user.score, dateText].forEach((val, colIdx) => {
            const td = document.createElement("td");
            if (colIdx === 0) td.className = "player-name-cell";
            td.textContent = val;
            row.appendChild(td);
        });
        tableBody.appendChild(row);
    });

    if (countInfo) {
        countInfo.textContent = `Showing ${visibleSlice.length} of ${allLeaderboardUsers.length} player${allLeaderboardUsers.length === 1 ? "" : "s"}.`;
    }

    const remaining = allLeaderboardUsers.length - visibleSlice.length;
    if (paginationBar) {
        paginationBar.style.display = remaining > 0 ? "flex" : "none";
    }
    if (loadMoreBtn && remaining > 0) {
        const nextBatch = Math.min(LEADERBOARD_PAGE_SIZE, remaining);
        loadMoreBtn.textContent = `Load More (+${nextBatch})`;
    }
}

// Show the next 10 players in the leaderboard table
function loadMoreLeaderboardRows() {
    leaderboardVisibleCount += LEADERBOARD_PAGE_SIZE;
    renderLeaderboardPage();
}

// Expand the table to show every player at once
function showAllLeaderboardRows() {
    leaderboardVisibleCount = allLeaderboardUsers.length;
    renderLeaderboardPage();
}

// Fetches the full sorted leaderboard (strictly honours ?uuid= from the hunt menu instead of forcing cookie session)
function displayLeaderboard() {
    const urlUuid = new URLSearchParams(location.search).get("uuid");
    const cookieSession = sessionID || getCookie("sessionID");
    const cookieHuntId = getCookie("treasureHuntID");

    // Only treat the saved cookie session as active for THIS leaderboard if no ?uuid= was passed,
    // or if the ?uuid= matches the hunt the player is currently playing.
    const matchesSavedHunt = cookieSession && (!urlUuid || urlUuid === cookieHuntId);
    const activeSession = matchesSavedHunt ? cookieSession : "";
    const targetHuntUuid = urlUuid || cookieHuntId;

    if (!activeSession && !targetHuntUuid) {
        setBanner("sessionBanner", "No active session or hunt selected. Pick a hunt first.", "error");
        return;
    }

    const badgesEl = document.getElementById("leaderboardBadges");
    const scoreEl = document.getElementById("playerScore");
    const playerEl = document.getElementById("scorePlayerName");
    const statusEl = document.getElementById("huntStatusVal");
    const actionsRow = document.getElementById("leaderboardActions");
    if (actionsRow) actionsRow.style.display = activeSession ? "flex" : "none";

    if (activeSession && badgesEl && typeof loadBadges === "function") {
        const badges = loadBadges(activeSession);
        badgesEl.innerHTML = "";
        badges.forEach((b) => {
            const span = document.createElement("span");
            span.className = "badge badge-prize";
            span.textContent = `★ ${b.title}`;
            badgesEl.appendChild(span);
        });
    } else {
        // Viewing a different hunt's leaderboard from the menu — don't show another hunt's score/badges
        if (badgesEl) badgesEl.innerHTML = "";
        if (playerEl) playerEl.textContent = "Spectator";
        if (scoreEl) scoreEl.textContent = "-";
        if (statusEl) statusEl.textContent = "Viewing";
    }

    // Always query by treasure-hunt-id when ?uuid= is specified so we show the exact hunt clicked
    const leaderboardURL = urlUuid
        ? `${API_BASE}/leaderboard?treasure-hunt-id=${encodeURIComponent(urlUuid)}&sorted`
        : `${API_BASE}/leaderboard?session=${encodeURIComponent(activeSession)}&sorted`;

    fetch(leaderboardURL)
        .then((res) => res.json())
        .then((data) => {
            if (data.status === "OK") {
                document.getElementById("leaderboardHeader").innerText = data.treasureHuntName || "Leaderboard";
                document.getElementById("leaderboard").style.display = "block";
                allLeaderboardUsers = data.leaderboard || [];
                leaderboardVisibleCount = LEADERBOARD_PAGE_SIZE;
                renderLeaderboardPage();
            } else {
                setBanner("sessionBanner", (data.errorMessages || ["Could not load leaderboard."]).join(" "), "error");
            }
        })
        .catch(() => {
            setBanner("sessionBanner", "Could not load leaderboard from server.", "error");
        });

    if (activeSession) {
        fetch(`${API_BASE}/score?session=${encodeURIComponent(activeSession)}`)
            .then((res) => res.json())
            .then((scoreData) => {
                if (scoreData.status === "OK") {
                    if (scoreEl) scoreEl.textContent = scoreData.score;
                    if (playerEl && scoreData.player) {
                        playerEl.textContent = sanitizePlayerName(scoreData.player);
                    }
                    if (statusEl) statusEl.textContent = (scoreData.completed || scoreData.finished) ? "Finished" : "Active";
                    if (scoreData.completed || scoreData.finished) setCookie("sessionCompleted", "1", 7);
                }
            })
            .catch(() => {});
    }
}

// Starts a brand-new session via the /start endpoint, saves session metadata to cookies for 7 days, switches to the question view, and loads the first question
function createNewSession(name) {
    if (isStartingSession) return;

    const startBtn = document.getElementById("startBtn");
    const originalBtnText = startBtn ? startBtn.textContent : "Start Treasure Hunt";
    isStartingSession = true;
    if (startBtn) {
        startBtn.disabled = true;
        startBtn.textContent = "Starting...";
    }

    setBanner("sessionBanner", "", "");
    const startingURL = `${API_BASE}/start?player=${encodeURIComponent(name)}&app=${encodeURIComponent(appName)}&treasure-hunt-id=${encodeURIComponent(treasureHuntID)}`;
    fetch(startingURL)
        .then((response) => {
            if (!response.ok) throw new Error(`Start API error (${response.status})`);
            return response.json();
        })
        .then((startData) => {
            if (startData.status === "OK") {
                sessionID = startData.session;
                playerName = name;

                // Persist session details in cookies for 7 days so progress survives reloads
                setCookie("playerName", playerName, 7);
                setCookie("sessionID", sessionID, 7);
                setCookie("treasureHuntID", treasureHuntID, 7);
                setCookie("sessionStartedAt", String(Date.now()), 7);
                setCookie("huntMaxDuration", String(huntDurationParam), 7);
                deleteCookie("sessionCompleted");
                setBanner("sessionBanner", "", "");
                showView("answerContainer");
                startHuntTimer();
                if (typeof startPeriodicLocationUpdates === "function") startPeriodicLocationUpdates(sessionID);
                fetchQuestion();
            } else {
                // e.g. Duplicate player name or hunt not currently active
                const msg = (startData.errorMessages || ["Could not start session."]).join(" ");
                setBanner("sessionBanner", msg, "error");
                showView("playerNameEntry");
            }
        })
        .catch((error) => {
            setBanner("sessionBanner", `Network error starting session: ${error.message}`, "error");
            showView("playerNameEntry");
        })
        .finally(() => {
            isStartingSession = false;
            if (startBtn) {
                startBtn.disabled = false;
                startBtn.textContent = originalBtnText;
            }
        });
}

// Restores playerName and sessionID from cookies and resumes gameplay
function resumeSavedSession() {
    playerName = getCookie("playerName");
    sessionID = getCookie("sessionID");
    setBanner("sessionBanner", `Resumed session for ${playerName}.`, "info");
    showView("answerContainer");
    startHuntTimer();
    if (typeof startPeriodicLocationUpdates === "function") startPeriodicLocationUpdates(sessionID);
    fetchQuestion();
}

// Clears existing cookies and shows the player name form to begin a fresh game
function startFreshSessionPrompt() {
    clearSessionCookies();
    setBanner("sessionBanner", "", "");
    showView("playerNameEntry");
}

// Entry point for start.html: validates that a hunt UUID is present in the URL, then decides whether to offer resuming a saved session or prompt for a player name
function startGame() {
    if (!treasureHuntID) {
        setBanner("sessionBanner", "No treasure hunt selected. Returning to hunt list...", "error");
        setTimeout(() => { location.href = "app.html"; }, 1200);
        return;
    }

    const titleEl = document.getElementById("entryHuntTitle");
    if (titleEl) titleEl.textContent = huntNameParam;

    // Check cookies for an existing session matching the selected treasure hunt
    const savedName = getCookie("playerName");
    const savedSession = getCookie("sessionID");
    const savedHuntID = getCookie("treasureHuntID");

    // Check if the saved session's timer has already expired before offering to resume it
    const savedStartedAt = Number(getCookie("sessionStartedAt") || 0);
    const savedDuration = Number(getCookie("huntMaxDuration") || 0);
    const hasExpired = savedStartedAt > 0 && savedDuration > 0 && Date.now() >= savedStartedAt + savedDuration;
    const hasCompleted = getCookie("sessionCompleted") === "1";

    if (savedName !== "" && savedSession !== "" && savedHuntID === treasureHuntID && !hasExpired && !hasCompleted) {
        const resumeNameEl = document.getElementById("resumePlayerName");
        const resumeHuntEl = document.getElementById("resumeHuntName");
        if (resumeNameEl) resumeNameEl.textContent = savedName;
        if (resumeHuntEl) resumeHuntEl.textContent = huntNameParam;
        showView("resumeSessionCard");
    } else {
        if (hasExpired && savedHuntID === treasureHuntID) {
            clearSessionCookies();
            setBanner("sessionBanner", "Your previous session for this hunt has expired. Enter a name to start a new game.", "info");
        }
        showView("playerNameEntry");
    }
}

// Form handler for #playerNameForm: validates input and triggers session creation
function getPlayerNameEntry() {
    const value = document.getElementById("playerName").value.trim();
    if (value === "") {
        setBanner("sessionBanner", "Please enter a player or team name first.", "error");
        return;
    }
    createNewSession(value);
}

// Resets session cookies only if we are on the active hunt's page, then returns to the hunt list
// Uses a 2-tap inline confirmation if an unfinished hunt is still in progress
function refreshGame() {
    const urlUuid = new URLSearchParams(location.search).get("uuid");
    const cookieHuntId = getCookie("treasureHuntID");
    const isSameHunt = !urlUuid || urlUuid === cookieHuntId;
    const isStillActive = isSameHunt && getCookie("sessionID") !== "" && getCookie("sessionCompleted") !== "1";

    if (isStillActive && !endSessionConfirmArmed) {
        endSessionConfirmArmed = true;
        const menuBtn = document.getElementById("menuButton");
        if (menuBtn) {
            menuBtn.classList.remove("btn-secondary");
            menuBtn.classList.add("btn-danger");
            menuBtn.textContent = "Confirm End Session?";
        }
        setBanner("sessionBanner", "Your hunt is still in progress. Tap again within 4 seconds to end it and return to the hunt list.", "info");
        if (endSessionConfirmTimerId) clearTimeout(endSessionConfirmTimerId);
        endSessionConfirmTimerId = setTimeout(() => {
            endSessionConfirmArmed = false;
            if (menuBtn) {
                menuBtn.classList.remove("btn-danger");
                menuBtn.classList.add("btn-secondary");
                menuBtn.textContent = "New Hunt";
            }
        }, 4000);
        return;
    }

    endSessionConfirmArmed = false;
    if (endSessionConfirmTimerId) clearTimeout(endSessionConfirmTimerId);
    if (isSameHunt) {
        clearSessionCookies();
    }
    location.href = "app.html";
}
// Automatically initialize gameplay when loaded on a page containing the play UI (start.html)
document.addEventListener("DOMContentLoaded", () => {
    if (document.getElementById("playerNameEntry") && document.getElementById("answerContainer")) {
        startGame();
    }
});
