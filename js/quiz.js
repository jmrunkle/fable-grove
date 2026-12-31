/* ==========================================================================
   Fable Grove — Quiz Engine (Comprehension Check & Moral Match-Up)
   Pure distractor sampling exported for standalone verification.
   ========================================================================== */

const LETTERS = ["A", "B", "C", "D", "E"];

function escapeHtml(str) {
  return String(str ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function normalizeMoral(text) {
  return String(text || "")
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

function shuffleArray(items, rng = Math.random) {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

function oakLeafIcon(complete = false, size = 22) {
  const cls = `icon leaf-icon ${complete ? "is-complete" : ""}`.trim();
  return `
    <svg class="${cls}" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path class="leaf-fill leaf-stroke" d="M12 2.5c1.5 0 2.1 1.7 2.1 2.9 1.1-.4 2.4.2 2.6 1.5.1 1-.4 1.8-1.1 2.2 1.1.3 1.9 1.5 1.5 2.8-.4 1.1-1.4 1.6-2.4 1.5.7.6 1.1 1.6.6 2.6-.6 1-1.8 1.4-3 1.1h-.6c-1.2.3-2.4-.1-3-1.1-.5-1-.1-2 .6-2.6-1 .1-2-.4-2.4-1.5-.4-1.3.4-2.5 1.5-2.8-.7-.4-1.2-1.2-1.1-2.2.2-1.3 1.5-1.9 2.6-1.5 0-1.2.6-2.9 2.1-2.9z" stroke-width="1.65" stroke-linejoin="round"/>
      <path class="leaf-stroke" d="M12 7v14M12 11l2.2-1.7M12 13.5l-2.2-1.6" stroke-width="1.4" stroke-linecap="round"/>
    </svg>
  `;
}

/**
 * Sample `count` unique distractor morals for `targetFable` using `primaryPool`
 * first (preferring distinct themes), and topping up any remaining slots from
 * `fallbackPool` if `primaryPool` does not contain enough unique distractors.
 * Returns a shuffled array of `{ id, shortMoral, theme, isCorrect }`.
 */
export function sampleMoralChoices(
  targetFable,
  primaryPool,
  fallbackPool = [],
  count = 3,
  rng = Math.random
) {
  const targetNorm = normalizeMoral(targetFable.shortMoral);
  const usedNorms = new Set([targetNorm]);
  const distractors = [];

  const pullFromPool = (pool) => {
    const differentTheme = [];
    const sameTheme = [];
    for (const candidate of pool || []) {
      if (!candidate || candidate.id === targetFable.id) continue;
      const norm = normalizeMoral(candidate.shortMoral);
      if (!norm || norm.length < 8 || usedNorms.has(norm)) continue;
      if (norm.includes(targetNorm) || targetNorm.includes(norm)) continue;
      if (candidate.theme !== targetFable.theme) {
        differentTheme.push(candidate);
      } else {
        sameTheme.push(candidate);
      }
    }

    for (const bucket of [shuffleArray(differentTheme, rng), shuffleArray(sameTheme, rng)]) {
      for (const item of bucket) {
        if (distractors.length >= count) return;
        const norm = normalizeMoral(item.shortMoral);
        if (usedNorms.has(norm)) continue;
        usedNorms.add(norm);
        distractors.push({
          id: item.id,
          shortMoral: item.shortMoral,
          theme: item.theme,
          isCorrect: false,
        });
      }
    }
  };

  pullFromPool(primaryPool);
  if (distractors.length < count && fallbackPool.length > 0) {
    pullFromPool(fallbackPool);
  }

  const targetChoice = {
    id: targetFable.id,
    shortMoral: targetFable.shortMoral,
    theme: targetFable.theme,
    isCorrect: true,
  };

  return shuffleArray([targetChoice, ...distractors], rng);
}

/**
 * Sample `count` unique distractor morals from `allFables` excluding `targetFable`.
 * Prefers distinct moral themes first so choices feel fair and varied.
 * Returns a shuffled array of `{ id, shortMoral, theme, isCorrect }`.
 */
export function sampleMoralDistractors(targetFable, allFables, count = 3, rng = Math.random) {
  return sampleMoralChoices(targetFable, allFables, [], count, rng);
}

/**
 * Sample `count` unique distractor fables (by title) for `targetFable` using
 * `primaryPool` first (preferring distinct themes), topping up from
 * `fallbackPool` if needed. Returns shuffled `{ id, number, title, theme, isCorrect }`.
 */
export function sampleFableTitleChoices(
  targetFable,
  primaryPool,
  fallbackPool = [],
  count = 3,
  rng = Math.random
) {
  const targetTitleNorm = normalizeMoral(targetFable.title);
  const targetMoralNorm = normalizeMoral(targetFable.shortMoral);
  const usedIds = new Set([targetFable.id]);
  const usedTitles = new Set([targetTitleNorm]);
  const distractors = [];

  const pullFromPool = (pool) => {
    const differentTheme = [];
    const sameTheme = [];
    for (const candidate of pool || []) {
      if (!candidate || usedIds.has(candidate.id)) continue;
      const tNorm = normalizeMoral(candidate.title);
      if (!tNorm || usedTitles.has(tNorm)) continue;
      const mNorm = normalizeMoral(candidate.shortMoral);
      if (mNorm && targetMoralNorm && mNorm === targetMoralNorm) continue;
      if (candidate.theme !== targetFable.theme) {
        differentTheme.push(candidate);
      } else {
        sameTheme.push(candidate);
      }
    }

    for (const bucket of [shuffleArray(differentTheme, rng), shuffleArray(sameTheme, rng)]) {
      for (const item of bucket) {
        if (distractors.length >= count) return;
        const tNorm = normalizeMoral(item.title);
        if (usedIds.has(item.id) || usedTitles.has(tNorm)) continue;
        usedIds.add(item.id);
        usedTitles.add(tNorm);
        distractors.push({
          id: item.id,
          number: item.number,
          title: item.title,
          theme: item.theme,
          isCorrect: false,
        });
      }
    }
  };

  pullFromPool(primaryPool);
  if (distractors.length < count && fallbackPool.length > 0) {
    pullFromPool(fallbackPool);
  }

  const targetChoice = {
    id: targetFable.id,
    number: targetFable.number,
    title: targetFable.title,
    theme: targetFable.theme,
    isCorrect: true,
  };

  return shuffleArray([targetChoice, ...distractors], rng);
}

/**
 * Build a Moral Match-Up deck from `pool`:
 * - `"fable-to-moral"` or `"moral-to-fable"`: N single-direction cards.
 * - `"mixed"`: ALL 2*N paired combinations (1 fable->moral AND 1 moral->fable
 *   for every selected fable), split into two balanced halves so no fable
 *   appears back-to-back when N >= 2.
 */
export function buildMatchUpDeck(pool, roundCount = "5", direction = "mixed", rng = Math.random) {
  if (!Array.isArray(pool) || pool.length === 0) return [];
  const shuffled = shuffleArray(pool, rng);
  const maxLen =
    roundCount === "all"
      ? shuffled.length
      : Math.min(Math.max(1, Number(roundCount) || 5), shuffled.length);
  const selected = shuffled.slice(0, maxLen);

  if (direction === "fable-to-moral" || direction === "moral-to-fable") {
    return selected.map((fable) => ({ fable, direction }));
  }

  // Paired "mixed" mode: every selected fable appears once in each direction
  const halfOneFables = shuffleArray(selected, rng);
  const startDirs = halfOneFables.map((_, i) =>
    i % 2 === 0 ? "fable-to-moral" : "moral-to-fable"
  );
  const shuffledDirs = shuffleArray(startDirs, rng);
  const dirById = new Map();
  const halfOne = halfOneFables.map((fable, i) => {
    const dir = shuffledDirs[i];
    dirById.set(fable.id, dir);
    return { fable, direction: dir };
  });

  const halfTwoFables = shuffleArray(selected, rng);
  // Avoid back-to-back repeat between end of half 1 and start of half 2
  if (halfTwoFables.length >= 2 && halfTwoFables[0].id === halfOne[halfOne.length - 1].fable.id) {
    [halfTwoFables[0], halfTwoFables[1]] = [halfTwoFables[1], halfTwoFables[0]];
  }
  const halfTwo = halfTwoFables.map((fable) => ({
    fable,
    direction: dirById.get(fable.id) === "fable-to-moral" ? "moral-to-fable" : "fable-to-moral",
  }));

  return [...halfOne, ...halfTwo];
}

/* ==========================================================================
   Comprehension Check (Per-Fable Quiz)
   ========================================================================== */

/**
 * Return cloned questions with each question's choices shuffled and
 * `answerIndex` updated to match the moved correct choice.
 */
export function shuffleQuizQuestions(rawQuestions, rng = Math.random) {
  if (!Array.isArray(rawQuestions)) return [];
  return rawQuestions.map((q) => {
    const tagged = (q.choices || []).map((text, idx) => ({
      text,
      isCorrect: idx === q.answerIndex,
    }));
    const shuffled = shuffleArray(tagged, rng);
    return {
      ...q,
      choices: shuffled.map((item) => item.text),
      answerIndex: shuffled.findIndex((item) => item.isCorrect),
    };
  });
}

export function renderComprehensionCheck(container, fable, { isCompleted = false, onComplete } = {}) {
  const rawQuestions = Array.isArray(fable?.quiz) ? fable.quiz : [];
  if (rawQuestions.length === 0) {
    container.innerHTML = "";
    return;
  }

  let questions = shuffleQuizQuestions(rawQuestions);
  const answers = new Array(questions.length).fill(null);

  function draw() {
    const answeredCount = answers.filter((a) => a !== null).length;
    const correctCount = answers.reduce(
      (sum, choiceIdx, qIdx) => sum + (choiceIdx === questions[qIdx].answerIndex ? 1 : 0),
      0
    );
    const allDone = answeredCount === questions.length;

    container.innerHTML = `
      <div class="quiz-header">
        <h2>${oakLeafIcon(isCompleted || allDone, 22)} Comprehension Check</h2>
        <span class="section-meta">${answeredCount} / ${questions.length} answered</span>
      </div>
      <p class="quiz-subtitle">
        Answer all ${questions.length} questions from the fable and its exposition to turn this chapter's leaf glowing gold.
      </p>

      ${questions
        .map((q, qIdx) => {
          const picked = answers[qIdx];
          const isAnswered = picked !== null;
          const isCorrect = picked === q.answerIndex;

          return `
            <div class="quiz-card ${q.isMoralQuestion ? "is-moral-question" : ""}" data-q="${qIdx}">
              <div class="quiz-question-meta">
                <span class="quiz-question-label">Question ${qIdx + 1} of ${questions.length}</span>
                ${q.isMoralQuestion ? `<span class="moral-q-badge">★ Key Moral</span>` : ""}
              </div>
              <h3 class="quiz-question-text">${escapeHtml(q.question)}</h3>
              <div class="quiz-choices">
                ${(q.choices || [])
                  .map((choice, cIdx) => {
                    let cls = "quiz-choice";
                    if (isAnswered) {
                      if (cIdx === q.answerIndex) cls += " is-correct";
                      else if (cIdx === picked) cls += " is-incorrect";
                      else cls += " is-muted";
                    }
                    return `
                      <button
                        type="button"
                        class="${cls}"
                        data-q="${qIdx}"
                        data-choice="${cIdx}"
                        ${isAnswered ? "disabled" : ""}
                      >
                        <span class="choice-letter">${LETTERS[cIdx] || cIdx + 1}</span>
                        <span>${escapeHtml(choice)}</span>
                      </button>
                    `;
                  })
                  .join("")}
              </div>
              ${
                isAnswered
                  ? `
                <div class="quiz-explanation ${isCorrect ? "" : "is-incorrect"}">
                  <strong>${isCorrect ? "Well discerned!" : "Not quite."}</strong>
                  ${escapeHtml(q.explanation || "")}
                </div>
              `
                  : ""
              }
            </div>
          `;
        })
        .join("")}

      ${
        allDone
          ? `
        <div class="quiz-summary" role="status">
          <div class="quiz-summary-copy">
            ${oakLeafIcon(true, 34)}
            <div>
              <h3>Golden Leaf Earned! (${correctCount} of ${questions.length} correct)</h3>
              <p>This chapter's oak leaf now glows on your Fable Tree.</p>
              ${
                fable?.shortMoral
                  ? `<p class="quiz-summary-moral">Takeaway to remember: “${escapeHtml(fable.shortMoral)}”</p>`
                  : ""
              }
            </div>
          </div>
          <button type="button" class="btn btn-sm" id="retake-quiz-btn">Retake Quiz</button>
        </div>
      `
          : ""
      }
    `;

    container.querySelectorAll(".quiz-choice:not(:disabled)").forEach((btn) => {
      btn.addEventListener("click", () => {
        const qIdx = Number(btn.dataset.q);
        const cIdx = Number(btn.dataset.choice);
        if (answers[qIdx] !== null) return;
        answers[qIdx] = cIdx;

        const nowAllDone = answers.every((a) => a !== null);
        if (nowAllDone) {
          const finalScore = answers.reduce(
            (sum, pickedIdx, idx) => sum + (pickedIdx === questions[idx].answerIndex ? 1 : 0),
            0
          );
          isCompleted = true;
          if (typeof onComplete === "function") {
            onComplete({ score: finalScore, total: questions.length });
          }
        }
        draw();
      });
    });

    container.querySelector("#retake-quiz-btn")?.addEventListener("click", () => {
      questions = shuffleQuizQuestions(rawQuestions);
      answers.fill(null);
      draw();
      container.scrollIntoView({ behavior: "smooth", block: "nearest" });
    });
  }

  draw();
}

/* ==========================================================================
   Moral Match-Up Mode (Cross-Fable Quiz)
   ========================================================================== */

export function renderMoralMatchUp(
  container,
  allFables,
  {
    completedIds = new Set(),
    bestScore = 0,
    profileName = "",
    nextFable = null,
    imageBaseUrl = "",
    onBestScore,
    onNavigateFable,
  } = {}
) {
  const validFables = allFables.filter((f) => f && f.shortMoral && f.title);
  const completedSet = completedIds instanceof Set ? completedIds : new Set(completedIds || []);
  const goldenFables = validFables.filter((f) => completedSet.has(f.id));
  const normalizedImgBase = imageBaseUrl
    ? imageBaseUrl.endsWith("/")
      ? imageBaseUrl
      : `${imageBaseUrl}/`
    : "";

  const game = {
    phase: "setup", // setup | playing | summary
    includeAll: false, // Default: pull strictly from completed golden leaves
    direction: "mixed", // "mixed" | "fable-to-moral" | "moral-to-fable"
    selectedTheme: "All",
    roundCount: "5", // "5" | "10" | "all"
    deck: [], // [{ fable, direction }]
    index: 0,
    score: 0,
    streak: 0,
    bestStreak: 0,
    currentChoices: [],
    selectedIdx: null,
    bestPct: bestScore,
  };

  function getActivePool() {
    return game.includeAll ? validFables : goldenFables;
  }

  function getEligibleThemes(pool) {
    const themeCounts = new Map();
    for (const f of pool) {
      themeCounts.set(f.theme, (themeCounts.get(f.theme) || 0) + 1);
    }
    const minCount = game.includeAll ? 4 : 1;
    return [...themeCounts.entries()]
      .filter(([, count]) => count >= minCount)
      .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
  }

  function startRound() {
    const activePool = getActivePool();
    if (activePool.length === 0) return;
    const pool =
      game.selectedTheme === "All"
        ? activePool
        : activePool.filter((f) => f.theme === game.selectedTheme);
    const usablePool = pool.length > 0 ? pool : activePool;
    game.deck = buildMatchUpDeck(usablePool, game.roundCount, game.direction);
    game.index = 0;
    game.score = 0;
    game.streak = 0;
    game.bestStreak = 0;
    game.selectedIdx = null;
    game.phase = "playing";
    prepareQuestion();
    draw();
  }

  function prepareQuestion() {
    const card = game.deck[game.index];
    if (!card) return;
    const primaryPool = game.includeAll ? validFables : goldenFables;
    if (card.direction === "moral-to-fable") {
      game.currentChoices = sampleFableTitleChoices(card.fable, primaryPool, validFables, 3);
    } else {
      game.currentChoices = sampleMoralChoices(card.fable, primaryPool, validFables, 3);
    }
    game.selectedIdx = null;
  }

  function formatRoundOptionLabel(value, activePoolCount) {
    const isMixed = game.direction === "mixed";
    if (value === "all") {
      const noun = game.includeAll
        ? `All ${activePoolCount} Fables`
        : `All ${activePoolCount} Golden ${activePoolCount === 1 ? "Leaf" : "Leaves"}`;
      return isMixed ? `${noun} (${activePoolCount * 2} questions)` : noun;
    }
    const n = Number(value);
    const actualN = Math.min(n, activePoolCount);
    const qCount = isMixed ? actualN * 2 : actualN;
    if (isMixed) {
      return `${n} Fables (${qCount} questions — both ways)`;
    }
    return n === 5 ? `Up to 5 Fables (Quick Walk)` : `Up to 10 Fables (Woodland Trail)`;
  }

  function draw() {
    if (game.phase === "setup") {
      const activePool = getActivePool();
      const eligibleThemes = getEligibleThemes(activePool);
      if (
        game.selectedTheme !== "All" &&
        !eligibleThemes.some(([theme]) => theme === game.selectedTheme)
      ) {
        game.selectedTheme = "All";
      }
      const noGoldenYet = !game.includeAll && goldenFables.length === 0;
      const fewGolden = !game.includeAll && goldenFables.length > 0 && goldenFables.length < 4;
      const deckSummary = game.includeAll
        ? `Full Grove Override: all ${validFables.length} fables`
        : `Golden Leaves Deck: ${goldenFables.length} of ${validFables.length} fables`;

      container.innerHTML = `
        <div class="matchup-wrap">
          <div class="matchup-panel">
            <div class="matchup-hero">
              ${oakLeafIcon(goldenFables.length > 0 || game.bestPct > 0, 38)}
              <h1>Moral Match-Up</h1>
              <p>
                Practice two-way recall between fables and their morals${
                  profileName ? ` — drawn from <strong>${escapeHtml(profileName)}</strong>'s` : " — drawn from your"
                } completed golden leaves by default.
              </p>
            </div>

            <div class="matchup-deck-bar">
              <span class="matchup-deck-pill ${game.includeAll ? "is-override" : "is-golden"}">
                ${oakLeafIcon(!game.includeAll && goldenFables.length > 0, 16)}
                <span>${escapeHtml(deckSummary)}</span>
              </span>
              <label class="matchup-toggle" for="matchup-include-all">
                <input
                  type="checkbox"
                  id="matchup-include-all"
                  ${game.includeAll ? "checked" : ""}
                >
                <span>Include all ${validFables.length} fables (beyond my golden leaves)</span>
              </label>
            </div>

            ${
              noGoldenYet
                ? `
              <div class="matchup-empty-callout" role="status">
                <h2>Earn your first Golden Leaf to start reviewing</h2>
                <p>Moral Match-Up quizzes you on fables you have already completed so nothing gets spoiled. Complete a fable's Comprehension Check first—or turn on the override toggle above to practice all ${validFables.length} fables right away.</p>
                ${
                  nextFable
                    ? `<button type="button" class="btn btn-primary btn-sm" id="matchup-next-fable-btn">Read Fable ${nextFable.number}: ${escapeHtml(nextFable.title)} →</button>`
                    : ""
                }
              </div>
            `
                : `
              ${
                fewGolden
                  ? `<p class="matchup-note">Distractor choices will include a few other fables until you earn 4 golden leaves.</p>`
                  : ""
              }
              <div class="matchup-setup-grid matchup-setup-grid-3">
                <div>
                  <label class="field-label" for="matchup-direction">Practice Direction</label>
                  <select id="matchup-direction" class="field-select">
                    <option value="mixed" ${game.direction === "mixed" ? "selected" : ""}>Mixed — Both Ways (Recommended)</option>
                    <option value="fable-to-moral" ${game.direction === "fable-to-moral" ? "selected" : ""}>Fable → Moral</option>
                    <option value="moral-to-fable" ${game.direction === "moral-to-fable" ? "selected" : ""}>Moral → Fable</option>
                  </select>
                </div>
                <div>
                  <label class="field-label" for="matchup-theme">Moral Theme</label>
                  <select id="matchup-theme" class="field-select">
                    <option value="All" ${game.selectedTheme === "All" ? "selected" : ""}>All Themes (${activePool.length} ${activePool.length === 1 ? "fable" : "fables"})</option>
                    ${eligibleThemes
                      .map(
                        ([theme, count]) => `
                      <option value="${escapeHtml(theme)}" ${game.selectedTheme === theme ? "selected" : ""}>
                        ${escapeHtml(theme)} (${count} ${count === 1 ? "fable" : "fables"})
                      </option>
                    `
                      )
                      .join("")}
                  </select>
                </div>
                <div>
                  <label class="field-label" for="matchup-length">Round Length</label>
                  <select id="matchup-length" class="field-select">
                    <option value="5" ${game.roundCount === "5" ? "selected" : ""}>${escapeHtml(formatRoundOptionLabel("5", activePool.length))}</option>
                    <option value="10" ${game.roundCount === "10" ? "selected" : ""}>${escapeHtml(formatRoundOptionLabel("10", activePool.length))}</option>
                    <option value="all" ${game.roundCount === "all" ? "selected" : ""}>${escapeHtml(formatRoundOptionLabel("all", activePool.length))}</option>
                  </select>
                </div>
              </div>
            `
            }

            <div style="display:flex;align-items:center;justify-content:center;gap:0.75rem;flex-wrap:wrap;">
              <button type="button" class="btn btn-amber" id="start-matchup-btn" ${activePool.length === 0 ? "disabled" : ""}>
                Start Match-Up
              </button>
              <a href="#library" class="btn btn-ghost">Back to Library</a>
            </div>

            ${
              game.bestPct > 0
                ? `<p style="text-align:center;margin:1rem 0 0;font-size:0.86rem;color:var(--ink-muted);">Your best score: <strong>${game.bestPct}%</strong></p>`
                : ""
            }
          </div>
        </div>
      `;

      container.querySelector("#matchup-include-all")?.addEventListener("change", (e) => {
        game.includeAll = Boolean(e.target.checked);
        draw();
      });
      container.querySelector("#matchup-direction")?.addEventListener("change", (e) => {
        game.direction = e.target.value;
        draw();
      });
      container.querySelector("#matchup-next-fable-btn")?.addEventListener("click", () => {
        if (nextFable && typeof onNavigateFable === "function") onNavigateFable(nextFable.id);
      });
      container.querySelector("#matchup-theme")?.addEventListener("change", (e) => {
        game.selectedTheme = e.target.value;
      });
      container.querySelector("#matchup-length")?.addEventListener("change", (e) => {
        game.roundCount = e.target.value;
      });
      container.querySelector("#start-matchup-btn")?.addEventListener("click", startRound);
      return;
    }

    if (game.phase === "summary") {
      const total = game.deck.length;
      const pct = total > 0 ? Math.round((game.score / total) * 100) : 0;
      const leavesEarned = pct >= 80 ? 3 : pct >= 50 ? 2 : 1;

      container.innerHTML = `
        <div class="matchup-wrap">
          <div class="matchup-panel matchup-result">
            <div style="display:flex;justify-content:center;gap:0.35rem;margin-bottom:0.4rem;">
              ${[0, 1, 2].map((i) => oakLeafIcon(i < leavesEarned, 34)).join("")}
            </div>
            <h1 style="font-family:var(--font-serif);margin:0;">Trail Complete!</h1>
            <div class="matchup-result-score">${game.score} / ${total} (${pct}%)</div>
            <p style="margin:0;color:var(--ink-muted);">
              Longest streak: <strong>${game.bestStreak}</strong> · Personal best: <strong>${game.bestPct}%</strong>
            </p>
            <div class="matchup-result-actions">
              <button type="button" class="btn btn-amber" id="play-again-btn">Play Again</button>
              <button type="button" class="btn" id="change-settings-btn">Change Settings</button>
              <a href="#library" class="btn btn-ghost">Back to Library</a>
            </div>
          </div>
        </div>
      `;

      container.querySelector("#play-again-btn")?.addEventListener("click", startRound);
      container.querySelector("#change-settings-btn")?.addEventListener("click", () => {
        game.phase = "setup";
        draw();
      });
      return;
    }

    const card = game.deck[game.index];
    const current = card.fable;
    const isMoralToFable = card.direction === "moral-to-fable";
    const isAnswered = game.selectedIdx !== null;
    const correctIdx = game.currentChoices.findIndex((c) => c.isCorrect);
    const isCorrect = isAnswered && game.selectedIdx === correctIdx;
    const imgUrl =
      normalizedImgBase && current.imageFile
        ? `${normalizedImgBase}${encodeURIComponent(current.imageFile)}`
        : "";

    container.innerHTML = `
      <div class="matchup-wrap">
        <div class="matchup-panel">
          <div class="matchup-hud">
            <div style="display:flex;align-items:center;gap:0.5rem;flex-wrap:wrap;">
              <span class="chapter-num">Question ${game.index + 1} of ${game.deck.length}</span>
              <span class="hud-dir-badge ${isMoralToFable ? "is-reverse" : ""}">
                ${isMoralToFable ? "Name the Fable" : "Match the Moral"}
              </span>
              <span class="hud-deck-badge ${game.includeAll ? "is-override" : "is-golden"}">
                ${game.includeAll ? "All Fables" : "Golden Leaves"}
              </span>
            </div>
            <div class="hud-stats">
              <span class="hud-pill">Score: ${game.score}</span>
              <span class="hud-pill">Streak: ${game.streak}</span>
            </div>
          </div>

          ${
            isMoralToFable
              ? `
            <div class="matchup-prompt">
              <div class="matchup-moral-prompt">
                <span class="matchup-moral-eyebrow">Which fable teaches this moral?</span>
                <p class="matchup-moral-quote">“${escapeHtml(current.shortMoral)}”</p>
              </div>
            </div>
          `
              : `
            <div class="matchup-prompt">
              <span class="theme-badge">${escapeHtml(current.theme)}</span>
              <h2>Fable ${current.number}: ${escapeHtml(current.title)}</h2>
              <p class="matchup-summary">${escapeHtml(current.summary || "Match this classic Aesop fable to the moral lesson it teaches.")}</p>
            </div>
          `
          }

          <div class="quiz-choices" role="group" aria-label="${isMoralToFable ? "Fable title choices" : "Moral choices"}">
            ${game.currentChoices
              .map((choice, cIdx) => {
                let cls = "quiz-choice";
                if (isAnswered) {
                  if (cIdx === correctIdx) cls += " is-correct";
                  else if (cIdx === game.selectedIdx) cls += " is-incorrect";
                  else cls += " is-muted";
                }
                const label = isMoralToFable
                  ? `Fable ${choice.number}: ${choice.title}`
                  : choice.shortMoral;
                return `
                  <button
                    type="button"
                    class="${cls}"
                    data-match-choice="${cIdx}"
                    ${isAnswered ? "disabled" : ""}
                  >
                    <span class="choice-letter">${LETTERS[cIdx] || cIdx + 1}</span>
                    <span>${escapeHtml(label)}</span>
                  </button>
                `;
              })
              .join("")}
          </div>

          ${
            isAnswered
              ? `
            <div class="quiz-explanation matchup-feedback ${isCorrect ? "" : "is-incorrect"}">
              ${
                imgUrl
                  ? `<img class="matchup-feedback-thumb" src="${escapeHtml(imgUrl)}" alt="" loading="lazy" decoding="async">`
                  : ""
              }
              <div class="matchup-feedback-body">
                <strong>${isCorrect ? "Spot on!" : "Good try!"}</strong>
                ${
                  isMoralToFable
                    ? ` This moral belongs to <em>Fable ${current.number}: ${escapeHtml(current.title)}</em>. ${escapeHtml(current.summary || "")}`
                    : isCorrect
                      ? ` You matched the moral of “${escapeHtml(current.title)}.”`
                      : ` The matching moral is “${escapeHtml(current.shortMoral)}”`
                }
              </div>
            </div>
            <div class="matchup-actions">
              <button type="button" class="btn btn-ghost btn-sm" id="read-this-fable-btn">
                Read this Fable →
              </button>
              <button type="button" class="btn btn-primary" id="next-round-btn">
                ${game.index + 1 >= game.deck.length ? "See Results" : "Next Question →"}
              </button>
            </div>
          `
              : `
            <div class="matchup-actions">
              <button type="button" class="btn btn-ghost btn-sm" id="quit-matchup-btn">← Change Setup</button>
            </div>
          `
          }
        </div>
      </div>
    `;

    // Hide optional thumbnail cleanly if image isn't uploaded yet or offline
    const feedbackThumb = container.querySelector(".matchup-feedback-thumb");
    feedbackThumb?.addEventListener("error", () => feedbackThumb.remove());

    container.querySelectorAll("[data-match-choice]:not(:disabled)").forEach((btn) => {
      btn.addEventListener("click", () => {
        if (game.selectedIdx !== null) return;
        const cIdx = Number(btn.dataset.matchChoice);
        game.selectedIdx = cIdx;
        if (cIdx === correctIdx) {
          game.score += 1;
          game.streak += 1;
          game.bestStreak = Math.max(game.bestStreak, game.streak);
        } else {
          game.streak = 0;
        }
        draw();
      });
    });

    container.querySelector("#read-this-fable-btn")?.addEventListener("click", () => {
      if (typeof onNavigateFable === "function") onNavigateFable(current.id);
    });

    container.querySelector("#quit-matchup-btn")?.addEventListener("click", () => {
      game.phase = "setup";
      draw();
    });

    container.querySelector("#next-round-btn")?.addEventListener("click", () => {
      if (game.index + 1 >= game.deck.length) {
        if (typeof onBestScore === "function") {
          game.bestPct = onBestScore(game.score, game.deck.length);
        } else {
          const pct = Math.round((game.score / game.deck.length) * 100);
          game.bestPct = Math.max(game.bestPct, pct);
        }
        game.phase = "summary";
      } else {
        game.index += 1;
        prepareQuestion();
      }
      draw();
    });
  }

  draw();
}
