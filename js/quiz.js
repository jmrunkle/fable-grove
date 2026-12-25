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
 * Sample `count` unique distractor morals from `allFables` excluding `targetFable`.
 * Prefers distinct moral themes first so choices feel fair and varied.
 * Returns a shuffled array of `{ id, shortMoral, theme, isCorrect }`.
 */
export function sampleMoralDistractors(targetFable, allFables, count = 3, rng = Math.random) {
  const targetNorm = normalizeMoral(targetFable.shortMoral);
  const usedNorms = new Set([targetNorm]);
  const differentTheme = [];
  const sameTheme = [];

  for (const candidate of allFables) {
    if (!candidate || candidate.id === targetFable.id) continue;
    const norm = normalizeMoral(candidate.shortMoral);
    if (!norm || norm.length < 8 || usedNorms.has(norm)) continue;
    // Skip near-identical substring matches
    if (norm.includes(targetNorm) || targetNorm.includes(norm)) continue;
    if (candidate.theme !== targetFable.theme) {
      differentTheme.push(candidate);
    } else {
      sameTheme.push(candidate);
    }
  }

  const distractors = [];
  const poolOrder = [shuffleArray(differentTheme, rng), shuffleArray(sameTheme, rng)];
  for (const pool of poolOrder) {
    for (const item of pool) {
      if (distractors.length >= count) break;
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
    if (distractors.length >= count) break;
  }

  const targetChoice = {
    id: targetFable.id,
    shortMoral: targetFable.shortMoral,
    theme: targetFable.theme,
    isCorrect: true,
  };

  return shuffleArray([targetChoice, ...distractors], rng);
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
            <div class="quiz-card" data-q="${qIdx}">
              <div class="quiz-question-label">Question ${qIdx + 1} of ${questions.length}</div>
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

export function renderMoralMatchUp(container, allFables, { bestScore = 0, onBestScore, onNavigateFable } = {}) {
  const validFables = allFables.filter((f) => f && f.shortMoral && f.title);
  const themeCounts = new Map();
  for (const f of validFables) {
    themeCounts.set(f.theme, (themeCounts.get(f.theme) || 0) + 1);
  }
  const eligibleThemes = [...themeCounts.entries()]
    .filter(([, count]) => count >= 4)
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));

  const game = {
    phase: "setup", // setup | playing | summary
    selectedTheme: "All",
    roundCount: 5,
    deck: [],
    index: 0,
    score: 0,
    streak: 0,
    bestStreak: 0,
    currentChoices: [],
    selectedIdx: null,
    bestPct: bestScore,
  };

  function startRound() {
    const pool =
      game.selectedTheme === "All"
        ? validFables
        : validFables.filter((f) => f.theme === game.selectedTheme);
    const shuffled = shuffleArray(pool);
    const count = Math.min(game.roundCount, shuffled.length);
    game.deck = shuffled.slice(0, count);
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
    const target = game.deck[game.index];
    if (!target) return;
    game.currentChoices = sampleMoralDistractors(target, validFables, 3);
    game.selectedIdx = null;
  }

  function draw() {
    if (game.phase === "setup") {
      container.innerHTML = `
        <div class="matchup-wrap">
          <div class="matchup-panel">
            <div class="matchup-hero">
              ${oakLeafIcon(game.bestPct > 0, 38)}
              <h1>Moral Match-Up</h1>
              <p>Read a fable's title and short summary, then choose the matching moral from four classic lessons across the grove.</p>
            </div>

            <div class="matchup-setup-grid">
              <div>
                <label class="field-label" for="matchup-theme">Moral Theme</label>
                <select id="matchup-theme" class="field-select">
                  <option value="All" ${game.selectedTheme === "All" ? "selected" : ""}>All Themes (${validFables.length} fables)</option>
                  ${eligibleThemes
                    .map(
                      ([theme, count]) => `
                    <option value="${escapeHtml(theme)}" ${game.selectedTheme === theme ? "selected" : ""}>
                      ${escapeHtml(theme)} (${count} fables)
                    </option>
                  `
                    )
                    .join("")}
                </select>
              </div>
              <div>
                <label class="field-label" for="matchup-length">Round Length</label>
                <select id="matchup-length" class="field-select">
                  <option value="5" ${game.roundCount === 5 ? "selected" : ""}>5 Fables (Quick Walk)</option>
                  <option value="10" ${game.roundCount === 10 ? "selected" : ""}>10 Fables (Woodland Trail)</option>
                </select>
              </div>
            </div>

            <div style="display:flex;align-items:center;justify-content:center;gap:0.75rem;flex-wrap:wrap;">
              <button type="button" class="btn btn-amber" id="start-matchup-btn" ${validFables.length < 4 ? "disabled" : ""}>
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

      container.querySelector("#matchup-theme")?.addEventListener("change", (e) => {
        game.selectedTheme = e.target.value;
      });
      container.querySelector("#matchup-length")?.addEventListener("change", (e) => {
        game.roundCount = Number(e.target.value);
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
              <button type="button" class="btn" id="change-settings-btn">Change Theme</button>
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

    const current = game.deck[game.index];
    const isAnswered = game.selectedIdx !== null;
    const correctIdx = game.currentChoices.findIndex((c) => c.isCorrect);
    const isCorrect = isAnswered && game.selectedIdx === correctIdx;

    container.innerHTML = `
      <div class="matchup-wrap">
        <div class="matchup-panel">
          <div class="matchup-hud">
            <span class="chapter-num">Round ${game.index + 1} of ${game.deck.length}</span>
            <div class="hud-stats">
              <span class="hud-pill">Score: ${game.score}</span>
              <span class="hud-pill">Streak: ${game.streak}</span>
            </div>
          </div>

          <div class="matchup-prompt">
            <span class="theme-badge">${escapeHtml(current.theme)}</span>
            <h2>Fable ${current.number}: ${escapeHtml(current.title)}</h2>
            <p class="matchup-summary">${escapeHtml(current.summary || "Match this classic Aesop fable to the moral lesson it teaches.")}</p>
          </div>

          <div class="quiz-choices" role="group" aria-label="Moral choices">
            ${game.currentChoices
              .map((choice, cIdx) => {
                let cls = "quiz-choice";
                if (isAnswered) {
                  if (cIdx === correctIdx) cls += " is-correct";
                  else if (cIdx === game.selectedIdx) cls += " is-incorrect";
                  else cls += " is-muted";
                }
                return `
                  <button
                    type="button"
                    class="${cls}"
                    data-match-choice="${cIdx}"
                    ${isAnswered ? "disabled" : ""}
                  >
                    <span class="choice-letter">${LETTERS[cIdx] || cIdx + 1}</span>
                    <span>${escapeHtml(choice.shortMoral)}</span>
                  </button>
                `;
              })
              .join("")}
          </div>

          ${
            isAnswered
              ? `
            <div class="quiz-explanation ${isCorrect ? "" : "is-incorrect"}">
              <strong>${isCorrect ? "Spot on!" : "Good try!"}</strong>
              ${
                isCorrect
                  ? `You matched the moral of “${escapeHtml(current.title)}.”`
                  : `The matching moral is “${escapeHtml(current.shortMoral)}”`
              }
            </div>
            <div class="matchup-actions">
              <button type="button" class="btn btn-ghost btn-sm" id="read-this-fable-btn">
                Read this Fable →
              </button>
              <button type="button" class="btn btn-primary" id="next-round-btn">
                ${game.index + 1 >= game.deck.length ? "See Results" : "Next Fable →"}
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
