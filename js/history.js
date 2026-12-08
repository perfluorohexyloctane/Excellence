// Excellence Treasure Hunt - Question History & Achievement Badges
// Stores a local audit trail of past questions/answers per session and unlocks milestone badges.

function getHistoryKey(sessionId) {
    return `excellence_history_${sessionId || getCookie("sessionID")}`;
}

function getBadgesKey(sessionId) {
    return `excellence_badges_${sessionId || getCookie("sessionID")}`;
}

function loadQuestionHistory(sessionId) {
    try {
        return JSON.parse(localStorage.getItem(getHistoryKey(sessionId)) || "[]");
    } catch (_) {
        return [];
    }
}

function loadBadges(sessionId) {
    try {
        return JSON.parse(localStorage.getItem(getBadgesKey(sessionId)) || "[]");
    } catch (_) {
        return [];
    }
}

function unlockBadge(sessionId, id, title, description) {
    const badges = loadBadges(sessionId);
    if (badges.some((b) => b.id === id)) return false;
    badges.push({ id, title, description, unlockedAt: Date.now() });
    try {
        localStorage.setItem(getBadgesKey(sessionId), JSON.stringify(badges));
    } catch (_) {}
    return true;
}

function recordQrScanBadge() {
    const sid = typeof sessionID !== "undefined" && sessionID ? sessionID : getCookie("sessionID");
    if (!sid) return;
    unlockBadge(sid, "qr_hunter", "QR Hunter", "Scanned a live QR clue with the in-app camera.");
}

function recordHistoryEntry(sessionId, entry) {
    if (!sessionId) return;
    const list = loadQuestionHistory(sessionId);
    list.push({
        questionText: (entry.questionText || "").replace(/<[^>]+>/g, " ").trim(),
        questionHtml: entry.questionText || "",
        answer: entry.answer || "(Skipped)",
        outcome: entry.outcome || "unknown", // correct | wrong | skipped
        scoreAdjustment: typeof entry.scoreAdjustment === "number" ? entry.scoreAdjustment : 0,
        requiresLocation: Boolean(entry.requiresLocation),
        timestamp: Date.now()
    });

    try {
        localStorage.setItem(getHistoryKey(sessionId), JSON.stringify(list));
    } catch (_) {}

    // Evaluate achievement badges
    const correctCount = list.filter((e) => e.outcome === "correct").length;
    if (correctCount >= 1) {
        unlockBadge(sessionId, "first_clue", "First Clue Solved", "Answered your first treasure hunt clue correctly.");
    }
    if (list.length >= 3) {
        const last3 = list.slice(-3);
        if (last3.every((e) => e.outcome === "correct")) {
            unlockBadge(sessionId, "streak_3", "Hot Streak (3x)", "Solved 3 clues in a row without a mistake.");
        }
    }
    if (entry.requiresLocation && entry.outcome === "correct") {
        unlockBadge(sessionId, "gps_explorer", "GPS Explorer", "Solved a location-verified clue on site.");
    }
}

function openHistoryModal() {
    const modal = document.getElementById("historyModal");
    const listEl = document.getElementById("historyList");
    const badgesEl = document.getElementById("badgesContainer");
    if (!modal || !listEl) return;

    const sid = typeof sessionID !== "undefined" && sessionID ? sessionID : getCookie("sessionID");
    const history = loadQuestionHistory(sid);
    const badges = loadBadges(sid);

    if (badgesEl) {
        badgesEl.innerHTML = "";
        if (badges.length === 0) {
            badgesEl.innerHTML = '<span class="badge">No badges unlocked yet — keep solving clues!</span>';
        } else {
            badges.forEach((b) => {
                const span = document.createElement("span");
                span.className = "badge badge-prize";
                span.title = b.description;
                span.textContent = `★ ${b.title}`;
                badgesEl.appendChild(span);
            });
        }
    }

    listEl.innerHTML = "";
    if (history.length === 0) {
        listEl.innerHTML = '<p class="empty-state">No answers recorded yet in this session.</p>';
    } else {
        history.slice().reverse().forEach((item, idx) => {
            const div = document.createElement("div");
            div.className = `history-item outcome-${item.outcome}`;
            const sign = item.scoreAdjustment > 0 ? `+${item.scoreAdjustment}` : `${item.scoreAdjustment}`;
            const timeStr = new Date(item.timestamp).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
            const topRow = document.createElement("div");
            topRow.className = "history-item-top";

            const heading = document.createElement("strong");
            heading.textContent = `#${history.length - idx} • ${item.outcome.toUpperCase()} (${sign} pts)`;

            const timeSpan = document.createElement("span");
            timeSpan.style.fontSize = "0.8rem";
            timeSpan.style.color = "#64748b";
            timeSpan.textContent = timeStr;

            topRow.appendChild(heading);
            topRow.appendChild(timeSpan);

            const qPara = document.createElement("p");
            qPara.style.margin = "4px 0";
            qPara.style.fontSize = "0.9rem";
            qPara.textContent = item.questionText;

            const ansPara = document.createElement("p");
            ansPara.style.margin = "0";
            ansPara.style.fontSize = "0.85rem";
            ansPara.style.color = "#475569";

            const ansLabel = document.createElement("strong");
            ansLabel.textContent = "Your Answer: ";
            ansPara.appendChild(ansLabel);
            ansPara.appendChild(document.createTextNode(item.answer));

            const reviewBtn = document.createElement("button");
            reviewBtn.type = "button";
            reviewBtn.className = "btn btn-secondary btn-sm";
            reviewBtn.style.marginTop = "8px";
            reviewBtn.textContent = "Review Clue";
            const actualIndex = history.length - 1 - idx;
            reviewBtn.addEventListener("click", () => {
                closeHistoryModal();
                if (typeof openClueReviewByIndex === "function") {
                    openClueReviewByIndex(actualIndex);
                }
            });

            div.appendChild(topRow);
            div.appendChild(qPara);
            div.appendChild(ansPara);
            div.appendChild(reviewBtn);
            listEl.appendChild(div);
        });
    }

    modal.style.display = "flex";
}

function closeHistoryModal() {
    const modal = document.getElementById("historyModal");
    if (modal) modal.style.display = "none";
}


// Updates the inline Prev / Next cached clue bar on start.html
function updateClueReviewControls() {
    const bar = document.getElementById("clueReviewBar");
    const label = document.getElementById("clueReviewLabel");
    const prevBtn = document.getElementById("prevClueBtn");
    const nextBtn = document.getElementById("nextClueBtn");
    const backBtn = document.getElementById("backToLiveBtn");
    if (!bar) return;

    const sid = typeof sessionID !== "undefined" && sessionID ? sessionID : getCookie("sessionID");
    const history = loadQuestionHistory(sid);

    if (history.length === 0) {
        bar.style.display = "none";
        return;
    }

    bar.style.display = "flex";
    const idx = typeof reviewHistoryIndex === "number" ? reviewHistoryIndex : -1;

    if (idx === -1) {
        if (label) label.textContent = `Live Clue (${history.length} past)`;
        if (prevBtn) prevBtn.disabled = false;
        if (nextBtn) nextBtn.disabled = true;
        if (backBtn) backBtn.style.display = "none";
    } else {
        if (label) label.textContent = `Reviewing Past Clue #${idx + 1} of ${history.length}`;
        if (prevBtn) prevBtn.disabled = idx <= 0;
        if (nextBtn) nextBtn.disabled = false;
        if (backBtn) backBtn.style.display = "inline-flex";
    }
}

// Displays a cached past clue in read-only mode on start.html
function openClueReviewByIndex(index) {
    const sid = typeof sessionID !== "undefined" && sessionID ? sessionID : getCookie("sessionID");
    const history = loadQuestionHistory(sid);
    if (index < 0 || index >= history.length) return;

    reviewHistoryIndex = index;
    const item = history[index];
    const qEl = document.getElementById("q");
    const formEl = document.getElementById("answerForm");
    const noteEl = document.getElementById("reviewAnswerNote");

    if (qEl) {
        if (item.questionHtml) {
            qEl.innerHTML = item.questionHtml;
        } else {
            qEl.textContent = item.questionText;
        }
    }
    if (typeof renderQuestionLinks === "function") {
        renderQuestionLinks(item.questionHtml || item.questionText);
    }
    if (formEl) formEl.style.display = "none";

    if (noteEl) {
        const sign = item.scoreAdjustment > 0 ? `+${item.scoreAdjustment}` : `${item.scoreAdjustment}`;
        noteEl.className = `status-banner visible ${item.outcome === "correct" ? "success" : item.outcome === "wrong" ? "error" : "info"}`;
        noteEl.textContent = `Past Answer (${item.outcome.toUpperCase()}, ${sign} pts): ${item.answer}`;
    }
    updateClueReviewControls();
}

// Steps backward through cached clues
function viewPreviousClue() {
    const sid = typeof sessionID !== "undefined" && sessionID ? sessionID : getCookie("sessionID");
    const history = loadQuestionHistory(sid);
    if (history.length === 0) return;

    if (reviewHistoryIndex === -1) {
        openClueReviewByIndex(history.length - 1);
    } else if (reviewHistoryIndex > 0) {
        openClueReviewByIndex(reviewHistoryIndex - 1);
    }
}

// Steps forward through cached clues, or returns to the live question after the newest entry
function viewNextClue() {
    const sid = typeof sessionID !== "undefined" && sessionID ? sessionID : getCookie("sessionID");
    const history = loadQuestionHistory(sid);
    if (reviewHistoryIndex === -1) return;

    if (reviewHistoryIndex < history.length - 1) {
        openClueReviewByIndex(reviewHistoryIndex + 1);
    } else {
        returnToLiveClue();
    }
}

// Restores the active live question and answer form
function returnToLiveClue() {
    reviewHistoryIndex = -1;
    const qEl = document.getElementById("q");
    const formEl = document.getElementById("answerForm");
    const noteEl = document.getElementById("reviewAnswerNote");

    if (qEl && typeof currentQuestion !== "undefined" && currentQuestion) {
        qEl.innerHTML = currentQuestion.questionText;
        if (typeof renderQuestionLinks === "function") {
            renderQuestionLinks(currentQuestion.questionText);
        }
    }
    if (formEl) formEl.style.display = "block";
    if (noteEl) {
        noteEl.className = "status-banner";
        noteEl.textContent = "";
    }
    updateClueReviewControls();
}
