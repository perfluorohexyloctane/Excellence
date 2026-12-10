const TEST_API_BASE = "https://codecyprus.org/th/test-api";

const UNIT_TESTS = [
    {
        fn: "setCookie / getCookie / deleteCookie",
        input: 'name="th_test", val="ok%42"',
        expected: 'Reads back "ok%42", then "" after delete',
        run: async () => {
            setCookie("th_test", "ok%42", 1);
            const readVal = getCookie("th_test");
            deleteCookie("th_test");
            const afterDelete = getCookie("th_test");
            const ok = readVal === "ok%42" && afterDelete === "";
            return { actual: `read="${readVal}", afterDelete="${afterDelete}"`, passed: ok };
        }
    },
    {
        fn: "isValidNumberString (INTEGER)",
        input: '"42", "-7", "3.14", "1e+18"',
        expected: "Valid for 42 and -7; rejected for 3.14 and 1e+18",
        run: async () => {
            const a = isValidNumberString("42", false);
            const b = isValidNumberString("-7", false);
            const c = isValidNumberString("3.14", false);
            const d = isValidNumberString("1e+18", false);
            const ok = a && b && !c && !d;
            return { actual: `42:${a}, -7:${b}, 3.14:${c}, 1e+18:${d}`, passed: ok };
        }
    },
    {
        fn: "isValidNumberString (huge numbers)",
        input: "10^19 and 10^320, plus Infinity",
        expected: "Huge integers/decimals valid; Infinity rejected",
        run: async () => {
            const huge = "1" + "0".repeat(320);
            const a = isValidNumberString("10000000000000000000", false);
            const b = isValidNumberString(huge, false);
            const c = isValidNumberString(huge + ".5", true);
            const d = isValidNumberString("Infinity", true);
            const ok = a && b && c && !d;
            return { actual: `10^19:${a}, 10^320:${b}, 10^320.5:${c}, Infinity:${d}`, passed: ok };
        }
    },
    {
        fn: "validateAnswerByType (BOOLEAN / MCQ / TEXT)",
        input: 'True, Maybe, C, Z, ""',
        expected: '"" (no error) for True & C; error for Maybe, Z, ""',
        run: async () => {
            const t = validateAnswerByType("True", "BOOLEAN") === "";
            const badBool = validateAnswerByType("Maybe", "BOOLEAN") !== "";
            const c = validateAnswerByType("C", "MCQ") === "";
            const badMcq = validateAnswerByType("Z", "MCQ") !== "";
            const empty = validateAnswerByType("", "TEXT") !== "";
            const ok = t && badBool && c && badMcq && empty;
            return { actual: ok ? "All 5 checks matched expected error/valid states" : "One or more type checks failed", passed: ok };
        }
    },
    {
        fn: "extractUrlsFromText",
        input: '"Visit https://uclan.ac.cy/ and http://codecyprus.org/th/."',
        expected: "Extracts 2 clean URLs without trailing punctuation",
        run: async () => {
            const urls = extractUrlsFromText("Visit https://uclan.ac.cy/ and http://codecyprus.org/th/.");
            const ok = urls.length === 2 && urls[0] === "https://uclan.ac.cy/" && urls[1] === "http://codecyprus.org/th/";
            return { actual: urls.join(", "), passed: ok };
        }
    },
    {
        fn: "formatCountdown",
        input: "90000ms, 0ms, -5000ms",
        expected: '"01:30", "00:00", "00:00"',
        run: async () => {
            const a = formatCountdown(90000);
            const b = formatCountdown(0);
            const c = formatCountdown(-5000);
            const ok = a === "01:30" && b === "00:00" && c === "00:00";
            return { actual: `${a}, ${b}, ${c}`, passed: ok };
        }
    },
    {
        fn: "isValidHttpUrl (QR helper)",
        input: '"https://codecyprus.org/th/" vs "SecretAnswer123"',
        expected: "true for HTTPS URL, false for plain text",
        run: async () => {
            const a = isValidHttpUrl("https://codecyprus.org/th/");
            const b = isValidHttpUrl("SecretAnswer123");
            return { actual: `url:${a}, text:${b}`, passed: a === true && b === false };
        }
    },
    {
        fn: "sanitizePlayerName (spam cleanup)",
        input: '"a\\n\\n\\n\\n", "‰"x40 + "v", "   "',
        expected: '"a", "‰‰‰…v", "Player"',
        run: async () => {
            const a = sanitizePlayerName("a\n\n\n\n\n");
            const b = sanitizePlayerName("‰".repeat(40) + "v");
            const c = sanitizePlayerName("   ");
            const ok = a === "a" && b === "‰‰‰…v" && c === "Player";
            return { actual: `"${a}", "${b}", "${c}"`, passed: ok };
        }
    },

    {
        fn: "API /test-api/list",
        input: "number-of-ths=4",
        expected: 'status="OK" with 4 treasure hunts',
        run: async () => {
            const res = await fetch(`${TEST_API_BASE}/list?number-of-ths=4`);
            const data = await res.json();
            const count = Array.isArray(data.treasureHunts) ? data.treasureHunts.length : 0;
            return { actual: `status=${data.status}, count=${count}`, passed: data.status === "OK" && count === 4 };
        }
    },
    {
        fn: "API /test-api/start (error case)",
        input: "player=INACTIVE",
        expected: 'status="ERROR" with errorMessages array',
        run: async () => {
            const res = await fetch(`${TEST_API_BASE}/start?player=INACTIVE`);
            const data = await res.json();
            const msg = (data.errorMessages || [])[0] || "none";
            return { actual: `status=${data.status} (${msg})`, passed: data.status === "ERROR" && msg !== "none" };
        }
    },
    {
        fn: "API /test-api/question (flags)",
        input: "question-type=MCQ&can-be-skipped&requires-location",
        expected: "MCQ, canBeSkipped=true, requiresLocation=true",
        run: async () => {
            const res = await fetch(`${TEST_API_BASE}/question?question-type=MCQ&can-be-skipped&requires-location`);
            const data = await res.json();
            const ok = data.status === "OK" && data.questionType === "MCQ" && data.canBeSkipped === true && data.requiresLocation === true;
            return { actual: `type=${data.questionType}, skip=${data.canBeSkipped}, loc=${data.requiresLocation}`, passed: ok };
        }
    },
    {
        fn: "API /test-api/question (all types)",
        input: "BOOLEAN, INTEGER, NUMERIC, TEXT",
        expected: "Each type returns status=OK with matching questionType",
        run: async () => {
            const types = ["BOOLEAN", "INTEGER", "NUMERIC", "TEXT"];
            const got = [];
            for (let i = 0; i < types.length; i++) {
                const res = await fetch(`${TEST_API_BASE}/question?question-type=${types[i]}`);
                const data = await res.json();
                if (data.status === "OK") got.push(data.questionType);
            }
            const ok = got.join(",") === types.join(",");
            return { actual: got.join(", "), passed: ok };
        }
    },
    {
        fn: "API /test-api/answer (correct)",
        input: "?correct",
        expected: "status=OK, correct=true",
        run: async () => {
            const res = await fetch(`${TEST_API_BASE}/answer?correct`);
            const data = await res.json();
            return { actual: `correct=${data.correct}, adj=${data.scoreAdjustment}`, passed: data.status === "OK" && data.correct === true };
        }
    },
    {
        fn: "API /test-api/answer (wrong)",
        input: "?correct=false",
        expected: "status=OK, correct=false",
        run: async () => {
            const res = await fetch(`${TEST_API_BASE}/answer?correct=false`);
            const data = await res.json();
            return { actual: `correct=${data.correct}, adj=${data.scoreAdjustment}`, passed: data.status === "OK" && data.correct === false };
        }
    },
    {
        fn: "API /test-api/question (completed)",
        input: "?completed",
        expected: "status=OK, completed=true",
        run: async () => {
            const res = await fetch(`${TEST_API_BASE}/question?completed`);
            const data = await res.json();
            return { actual: `completed=${data.completed}`, passed: data.status === "OK" && data.completed === true };
        }
    },
    {
        fn: "API /test-api/score & /leaderboard",
        input: "score=85 and size=5&sorted",
        expected: "score=85 and 5 leaderboard rows sorted high to low",
        run: async () => {
            const sRes = await fetch(`${TEST_API_BASE}/score?score=85`);
            const sData = await sRes.json();
            const lRes = await fetch(`${TEST_API_BASE}/leaderboard?size=5&sorted`);
            const lData = await lRes.json();

            let isSorted = Array.isArray(lData.leaderboard) && lData.leaderboard.length === 5;
            if (isSorted) {
                for (let i = 1; i < lData.leaderboard.length; i++) {
                    if (lData.leaderboard[i - 1].score < lData.leaderboard[i].score) {
                        isSorted = false;
                        break;
                    }
                }
            }
            const ok = sData.status === "OK" && sData.score === 85 && lData.status === "OK" && isSorted;
            return { actual: `score=${sData.score}, rows=${(lData.leaderboard || []).length}, sorted=${isSorted}`, passed: ok };
        }
    }
];

async function runAllUnitTests() {
    const tbody = document.getElementById("UnitTestBody");
    const summaryEl = document.getElementById("unitTestSummary");
    const runBtn = document.getElementById("runTestsBtn");
    if (!tbody) return;

    if (runBtn) runBtn.disabled = true;
    tbody.innerHTML = "";

    let passedCount = 0;
    let failedCount = 0;

    for (let i = 0; i < UNIT_TESTS.length; i++) {
        const test = UNIT_TESTS[i];
        const row = document.createElement("tr");
        const start = performance.now();

        let actualText = "";
        let passed = false;

        try {
            const res = await test.run();
            actualText = res.actual;
            passed = Boolean(res.passed);
        } catch (err) {
            actualText = `Error: ${err.message}`;
            passed = false;
        }

        const ms = Math.round(performance.now() - start);
        if (passed) {
            passedCount++;
        } else {
            failedCount++;
        }

        const cols = [test.fn, test.input, test.expected, `${actualText} (${ms} ms)`];
        cols.forEach((text) => {
            const td = document.createElement("td");
            td.textContent = text;
            row.appendChild(td);
        });

        const resultCell = document.createElement("td");
        const badge = document.createElement("span");
        badge.className = passed ? "badge badge-resume" : "badge";
        if (!passed) {
            badge.style.background = "#fee2e2";
            badge.style.color = "#991b1b";
        }
        badge.textContent = passed ? "PASS" : "FAIL";
        resultCell.appendChild(badge);
        row.appendChild(resultCell);

        tbody.appendChild(row);
    }

    if (summaryEl) {
        summaryEl.className = `status-banner visible ${failedCount === 0 ? "success" : "error"}`;
        summaryEl.textContent = `Completed ${UNIT_TESTS.length} unit tests: ${passedCount} passed, ${failedCount} failed.`;
    }
    if (runBtn) runBtn.disabled = false;
}

document.addEventListener("DOMContentLoaded", () => {
    runAllUnitTests();
});