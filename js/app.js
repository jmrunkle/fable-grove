import {
  AUDIO_BASE_URL,
  DATA_INDEX_URL,
  FEATURED_IDS,
  IMAGE_BASE_URL,
  IMAGE_VERSIONS,
  PAGE_SIZE,
  PLAYBACK_SPEEDS,
} from "./config.js";
import {
  PROFILE_AVATARS,
  createProfile,
  deleteProfile,
  getActiveProfile,
  getNextRecommendedFable,
  loadProfileStore,
  markProfileFableCompleted,
  resetActiveProfileProgress,
  setProfilePlaybackSpeed,
  switchProfile,
  updateProfile,
  updateProfileMatchUpBest,
} from "./profiles.js";
import { renderComprehensionCheck, renderMoralMatchUp } from "./quiz.js";

/* ==========================================================================
   Inline SVG Storybook Icons
   ========================================================================== */

export function oakLeafSvg({ complete = false, size = 20, className = "" } = {}) {
  const cls = `icon leaf-icon ${complete ? "is-complete" : ""} ${className}`.trim();
  return `
    <svg class="${cls}" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path class="leaf-fill leaf-stroke" d="M12 2.5c1.5 0 2.1 1.7 2.1 2.9 1.1-.4 2.4.2 2.6 1.5.1 1-.4 1.8-1.1 2.2 1.1.3 1.9 1.5 1.5 2.8-.4 1.1-1.4 1.6-2.4 1.5.7.6 1.1 1.6.6 2.6-.6 1-1.8 1.4-3 1.1h-.6c-1.2.3-2.4-.1-3-1.1-.5-1-.1-2 .6-2.6-1 .1-2-.4-2.4-1.5-.4-1.3.4-2.5 1.5-2.8-.7-.4-1.2-1.2-1.1-2.2.2-1.3 1.5-1.9 2.6-1.5 0-1.2.6-2.9 2.1-2.9z" stroke-width="1.65" stroke-linejoin="round"/>
      <path class="leaf-stroke" d="M12 7v14M12 11l2.2-1.7M12 13.5l-2.2-1.6" stroke-width="1.4" stroke-linecap="round"/>
    </svg>
  `;
}

const ICONS = {
  book: `<svg class="icon" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2 5.5A2.5 2.5 0 0 1 4.5 3H10a2 2 0 0 1 2 2v14a2 2 0 0 0-2-2H4.5A2.5 2.5 0 0 0 2 19.5z"/><path d="M22 5.5A2.5 2.5 0 0 0 19.5 3H14a2 2 0 0 0-2 2v14a2 2 0 0 1 2-2h5.5a2.5 2.5 0 0 1 2.5 2.5z"/></svg>`,
  quill: `<svg class="icon" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20.24 12.24a6 6 0 0 0-8.49-8.49L5 10.5V19h8.5z"/><path d="M16 8L2 22"/><path d="M17.5 15H9"/></svg>`,
  acorn: `<svg class="icon" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 2v3"/><path d="M6 9c0-2.5 2.7-4 6-4s6 1.5 6 4z" fill="currentColor" fill-opacity="0.16"/><path d="M7 9c0 6 2 10 5 12 3-2 5-6 5-12"/><path d="M12 9v12"/></svg>`,
  lantern: `<svg class="icon" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 4h6"/><path d="M10 4v2h4V4"/><path d="M7 8a2 2 0 0 1 2-2h6a2 2 0 0 1 2 2l1 9a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2z"/><path d="M12 10c1.4 1.6 1.4 3.4 0 5-1.4-1.6-1.4-3.4 0-5z" fill="#C88D32" stroke="#9E6D1E"/><path d="M8 21h8"/></svg>`,
  speaker: `<svg class="icon" width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><path d="M15.54 8.46a5 5 0 0 1 0 7.07"/><path d="M19.07 4.93a10 10 0 0 1 0 14.14"/></svg>`,
  search: `<svg class="icon search-icon" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="M21 21l-4.3-4.3"/></svg>`,
  chevron: `<svg class="icon exposition-chevron" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="6 9 12 15 18 9"/></svg>`,
  woodland: `<svg class="hero-silhouette" viewBox="0 0 260 150" fill="currentColor" aria-hidden="true"><path d="M20 150v-32l-14 0 22-30-11 0 19-28-8 0 16-24 16 24-8 0 19 28-11 0 22 30-14 0v32z"/><path d="M92 150v-20l-12 0 18-26-9 0 15-22 15 22-9 0 18 26-12 0v20z" opacity="0.72"/><path d="M155 150v-42l-18 0 26-34-12 0 22-32-10 0 19-26 19 26-10 0 22 32-12 0 26 34-18 0v42z"/><path d="M225 150v-25l-10 0 16-23-7 0 12-19 12 19-7 0 16 23-10 0v25z" opacity="0.8"/><path d="M0 142 Q65 128 130 140 T260 136 L260 150 L0 150 Z"/></svg>`,
  pine: `<svg class="icon" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 2l5 7h-3l4 6h-4l3 5H7l3-5H6l4-6H7l5-7z"/><path d="M12 20v2"/></svg>`,
  user: `<svg class="icon" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="8" r="4"/><path d="M4 20c1.5-4 5-6 8-6s6.5 2 8 6"/></svg>`,
  close: `<svg class="icon" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>`,
};

const AVATAR_LABELS = {
  oak: "Oak Leaf",
  acorn: "Acorn",
  lantern: "Lantern",
  quill: "Quill",
  book: "Storybook",
  pine: "Pine Tree",
};

function renderAvatarSvg(avatar, size = 18) {
  switch (avatar) {
    case "acorn":
      return ICONS.acorn.replaceAll('width="18" height="18"', `width="${size}" height="${size}"`);
    case "lantern":
      return ICONS.lantern.replaceAll('width="18" height="18"', `width="${size}" height="${size}"`);
    case "quill":
      return ICONS.quill.replaceAll('width="18" height="18"', `width="${size}" height="${size}"`);
    case "book":
      return ICONS.book.replaceAll('width="18" height="18"', `width="${size}" height="${size}"`);
    case "pine":
      return ICONS.pine.replaceAll('width="18" height="18"', `width="${size}" height="${size}"`);
    case "oak":
    default:
      return oakLeafSvg({ complete: true, size });
  }
}

/* ==========================================================================
   State & Profile Helpers
   ========================================================================== */

const state = {
  fables: [],
  shardCache: new Map(),
  searchQuery: "",
  selectedTheme: "All",
  selectedStatus: "all",
  page: 1,
  profileStore: loadProfileStore(),
  currentAudioEl: null,
  modalEditingId: null,
  modalNewAvatar: "acorn",
  modalEditAvatar: "oak",
  modalError: "",
};

function activeProfile() {
  return getActiveProfile(state.profileStore);
}

function getPlaybackSpeed() {
  return activeProfile().playbackSpeed;
}

export function isFableCompleted(fableId) {
  return Boolean(activeProfile().progress.completed[fableId]);
}

function markFableCompleted(fableId, score, total) {
  markProfileFableCompleted(state.profileStore, fableId, score, total);
  renderProfileSwitcher();
}

function updateMatchUpBest(score, total) {
  return updateProfileMatchUpBest(state.profileStore, score, total);
}

function getCompletedCount() {
  return Object.keys(activeProfile().progress.completed).length;
}

function setPlaybackSpeed(speed) {
  if (!setProfilePlaybackSpeed(state.profileStore, speed)) return;
  if (state.currentAudioEl) {
    state.currentAudioEl.playbackRate = speed;
  }
}

function renderProfileSwitcher() {
  const btn = document.getElementById("profile-switcher-btn");
  if (!btn) return;
  const profile = activeProfile();
  const count = Object.keys(profile.progress.completed).length;
  btn.innerHTML = `
    <span class="profile-pill-avatar">${renderAvatarSvg(profile.avatar, 16)}</span>
    <span class="profile-pill-name">${escapeHtml(profile.name)}</span>
    <span class="profile-pill-count" title="${count} golden leaves">${count}</span>
  `;
  btn.setAttribute("aria-label", `Reader profile: ${profile.name} (${count} golden leaves). Click to switch or manage.`);
}

function stopAllSpeechAndAudio() {
  if (typeof window !== "undefined" && "speechSynthesis" in window) {
    try {
      window.speechSynthesis.cancel();
    } catch {
      // Ignore
    }
  }
  if (state.currentAudioEl) {
    try {
      state.currentAudioEl.pause();
    } catch {
      // Ignore
    }
    state.currentAudioEl = null;
  }
}

/* ==========================================================================
   Safe Formatting & Escaping Helpers
   ========================================================================== */

export function escapeHtml(str) {
  return String(str ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function formatInlineMarkdown(escapedText) {
  return escapedText
    .replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>")
    .replace(/\*([^*]+)\*/g, "<em>$1</em>");
}

function renderMarkdownBlock(rawText) {
  if (!rawText) return "";
  const lines = String(rawText).replace(/\r\n/g, "\n").split("\n");
  const out = [];
  let para = [];
  let listType = null; // null | "ol" | "ul"
  let olStart = 1;
  let listItems = [];
  let sawBlankInList = false;

  const fmt = (text) => formatInlineMarkdown(escapeHtml(text));

  const flushPara = () => {
    if (para.length > 0) {
      out.push(`<p>${fmt(para.join(" "))}</p>`);
      para = [];
    }
  };

  const flushList = () => {
    if (!listType || listItems.length === 0) {
      listType = null;
      listItems = [];
      sawBlankInList = false;
      return;
    }
    const openTag = listType === "ol" && olStart !== 1 ? `<ol start="${olStart}">` : `<${listType}>`;
    const itemsHtml = listItems
      .map((item) => {
        const renderedParas = item.paras
          .map((pLines) => pLines.join(" ").trim())
          .filter(Boolean);
        let body = "";
        if (renderedParas.length === 1 && item.subItems.length === 0) {
          body = fmt(renderedParas[0]);
        } else {
          body = renderedParas.map((p) => `<p>${fmt(p)}</p>`).join("");
        }
        if (item.subItems.length > 0) {
          const subHtml = item.subItems.map((s) => `<li>${fmt(s)}</li>`).join("");
          body += `<ul>${subHtml}</ul>`;
        }
        return `<li>${body}</li>`;
      })
      .join("\n");
    out.push(`${openTag}\n${itemsHtml}\n</${listType}>`);
    listType = null;
    listItems = [];
    olStart = 1;
    sawBlankInList = false;
  };

  for (const rawLine of lines) {
    const indent = rawLine.match(/^(\s*)/)[1].length;
    const line = rawLine.trim();

    if (!line) {
      if (listType !== null) {
        sawBlankInList = true;
      } else {
        flushPara();
      }
      continue;
    }

    const headingMatch = line.match(/^###?\s+(.*)$/);
    const olMatch = line.match(/^(\d+)\.\s+(.*)$/);
    const ulMatch = line.match(/^[-*]\s+(.*)$/);

    if (headingMatch) {
      flushPara();
      flushList();
      out.push(`<h3>${fmt(headingMatch[1])}</h3>`);
    } else if (listType !== null && indent >= 2 && ulMatch) {
      const current = listItems[listItems.length - 1];
      current.subItems.push(ulMatch[1]);
      sawBlankInList = false;
    } else if (indent < 2 && olMatch) {
      flushPara();
      if (listType === "ul") flushList();
      if (listType !== "ol") {
        listType = "ol";
        olStart = Number(olMatch[1]);
      }
      listItems.push({ paras: [[olMatch[2]]], subItems: [] });
      sawBlankInList = false;
    } else if (indent < 2 && ulMatch) {
      flushPara();
      if (listType === "ol") flushList();
      if (listType !== "ul") {
        listType = "ul";
      }
      listItems.push({ paras: [[ulMatch[1]]], subItems: [] });
      sawBlankInList = false;
    } else if (listType !== null && indent >= 2) {
      const current = listItems[listItems.length - 1];
      if (current.subItems.length > 0) {
        current.subItems[current.subItems.length - 1] += ` ${line}`;
      } else if (sawBlankInList) {
        current.paras.push([line]);
      } else {
        current.paras[current.paras.length - 1].push(line);
      }
      sawBlankInList = false;
    } else if (listType !== null) {
      if (sawBlankInList) {
        flushList();
        para.push(line);
      } else {
        const current = listItems[listItems.length - 1];
        if (current.subItems.length > 0) {
          current.subItems[current.subItems.length - 1] += ` ${line}`;
        } else {
          current.paras[current.paras.length - 1].push(line);
        }
      }
    } else {
      para.push(line);
    }
  }

  flushPara();
  flushList();
  return out.join("\n");
}

function getNormalizedAudioBaseUrl() {
  const trimmed = (AUDIO_BASE_URL || "").trim();
  if (!trimmed) return "";
  return trimmed.endsWith("/") ? trimmed : `${trimmed}/`;
}

function getNormalizedImageBaseUrl() {
  const trimmed = (IMAGE_BASE_URL || "").trim();
  if (!trimmed) return "";
  return trimmed.endsWith("/") ? trimmed : `${trimmed}/`;
}

function getFableImageUrl(fable) {
  const base = getNormalizedImageBaseUrl();
  if (!base || !fable?.imageFile) return "";
  const url = `${base}${encodeURIComponent(fable.imageFile).replace(/%2F/g, "/")}`;
  const ver = IMAGE_VERSIONS?.[fable.id];
  return ver ? `${url}?v=${encodeURIComponent(ver)}` : url;
}

function getThemeBadgeClass(theme) {
  const plumThemes = new Set(["Humility", "Truth & Honesty", "Contentment", "Discretion"]);
  const amberThemes = new Set(["Perseverance", "Diligence", "Gratitude", "Wisdom"]);
  if (plumThemes.has(theme)) return "theme-badge is-plum";
  if (amberThemes.has(theme)) return "theme-badge is-amber";
  return "theme-badge";
}

/* ==========================================================================
   Data Loading
   ========================================================================== */

async function loadIndex() {
  const res = await fetch(DATA_INDEX_URL);
  if (!res.ok) {
    throw new Error(`Could not load fable library (${res.status}).`);
  }
  const data = await res.json();
  state.fables = Array.isArray(data) ? data : data.fables || [];
}

async function loadFableShard(fableId) {
  if (state.shardCache.has(fableId)) {
    return state.shardCache.get(fableId);
  }
  const entry = state.fables.find((f) => f.id === fableId);
  const path = entry?.file || `data/fables/${fableId}.json`;
  const res = await fetch(path);
  if (!res.ok) {
    throw new Error(`Could not load fable "${fableId}" (${res.status}).`);
  }
  const shard = await res.json();
  state.shardCache.set(fableId, shard);
  return shard;
}

/* ==========================================================================
   Navigation & Router
   ========================================================================== */

function updateNavActive(active) {
  document.querySelectorAll("[data-nav]").forEach((el) => {
    el.classList.toggle("is-active", el.dataset.nav === active);
  });
}

function getRoute() {
  const hash = (window.location.hash || "#library").replace(/^#/, "");
  if (!hash || hash === "library") return { name: "library" };
  if (hash === "match-up") return { name: "match-up" };
  const fableMatch = hash.match(/^fable\/([a-zA-Z0-9_-]+)$/);
  if (fableMatch) return { name: "fable", id: fableMatch[1] };
  return { name: "library" };
}

async function renderCurrentRoute() {
  stopAllSpeechAndAudio();
  const app = document.getElementById("app");
  const route = getRoute();

  if (route.name === "library") {
    updateNavActive("library");
    renderLibraryView(app);
    return;
  }

  if (route.name === "match-up") {
    updateNavActive("match-up");
    renderMatchUpView(app);
    return;
  }

  if (route.name === "fable") {
    updateNavActive("");
    await renderReaderView(app, route.id);
    window.scrollTo({ top: 0, behavior: "instant" });
  }
}

/* ==========================================================================
   Library View
   ========================================================================== */

function getFilteredFables() {
  const q = state.searchQuery.trim().toLowerCase();
  const audioConfigured = Boolean(getNormalizedAudioBaseUrl());

  return state.fables.filter((fable) => {
    if (state.selectedTheme !== "All" && fable.theme !== state.selectedTheme) {
      return false;
    }
    const done = isFableCompleted(fable.id);
    if (state.selectedStatus === "completed" && !done) return false;
    if (state.selectedStatus === "unread" && done) return false;
    if (state.selectedStatus === "audio" && !(fable.hasAudio ?? (audioConfigured && Boolean(fable.audioFile)))) {
      return false;
    }
    if (!q) return true;
    const haystack = [
      fable.title,
      String(fable.number),
      `fable ${fable.number}`,
      fable.theme,
      fable.shortMoral,
    ]
      .join(" ")
      .toLowerCase();
    return haystack.includes(q);
  });
}

function getThemeCounts() {
  const counts = new Map();
  for (const f of state.fables) {
    counts.set(f.theme, (counts.get(f.theme) || 0) + 1);
  }
  return [...counts.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
}

function renderLibraryView(container) {
  const profile = activeProfile();
  const total = state.fables.length;
  const completed = getCompletedCount();
  const pct = total > 0 ? Math.min(100, Math.round((completed / total) * 100)) : 0;
  const themeCounts = getThemeCounts();
  const nextFable = getNextRecommendedFable(state.fables, profile.progress.completed);
  const showHomeHighlights =
    !state.searchQuery.trim() &&
    state.selectedTheme === "All" &&
    state.selectedStatus === "all" &&
    state.page === 1;

  const featuredFables = FEATURED_IDS.map((id) => state.fables.find((f) => f.id === id)).filter(Boolean);
  const garlandLeaves = featuredFables.length > 0 ? featuredFables : state.fables.slice(0, 6);

  const audioBase = getNormalizedAudioBaseUrl();
  const narratedCount = state.fables.filter((f) => f.hasAudio ?? Boolean(audioBase && f.audioFile)).length;
  const treeHeading =
    state.profileStore.profiles.length > 1
      ? `${profile.name}'s Fable Tree`
      : "The Fable Tree";

  container.innerHTML = `
    <section class="hero" aria-labelledby="hero-heading">
      ${ICONS.woodland}
      <div class="hero-copy">
        <span class="hero-eyebrow">${ICONS.acorn} Classic Woodland Storybook</span>
        <h1 id="hero-heading">Walk through Aesop's Fable Grove</h1>
        <p>Read classic fables, listen along with narration or Read Aloud, uncover each hidden moral, and light up the golden leaves on the Fable Tree.</p>
        <div class="hero-actions">
          ${
            nextFable
              ? `<a href="#fable/${escapeHtml(nextFable.id)}" class="btn btn-primary">
                  ${ICONS.book} ${completed === 0 ? `Start Fable ${nextFable.number}` : `Continue: Fable ${nextFable.number}`}
                </a>`
              : `<a href="#match-up" class="btn btn-primary">
                  ${oakLeafSvg({ complete: true, size: 18 })} All ${total} Complete — Match-Up
                </a>`
          }
          <a href="#match-up" class="btn btn-amber">
            ${ICONS.lantern} Play Moral Match-Up
          </a>
        </div>
      </div>

      <aside class="tree-card" aria-label="Fable Tree Progress">
        <div class="tree-card-header">
          <h2 class="tree-card-title">${oakLeafSvg({ complete: completed > 0, size: 22 })} ${escapeHtml(treeHeading)}</h2>
          <span class="tree-count">${completed} / ${total}</span>
        </div>
        <div class="tree-progress-track" role="progressbar" aria-valuenow="${pct}" aria-valuemin="0" aria-valuemax="100">
          <div class="tree-progress-fill" style="width: ${pct}%"></div>
        </div>
        <div class="tree-garland" aria-hidden="true">
          ${garlandLeaves
            .map((f) => oakLeafSvg({ complete: isFableCompleted(f.id), size: 22 }))
            .join("")}
        </div>
        <p class="tree-caption">
          ${
            completed === 0
              ? "Complete any fable's Comprehension Check to turn its leaf glowing gold."
              : `${completed} golden ${completed === 1 ? "leaf" : "leaves"} lit · Best Match-Up: ${profile.progress.matchUpBest}%`
          }
        </p>
      </aside>
    </section>

    <div id="up-next-slot" ${showHomeHighlights ? "" : 'style="display:none"'}>
      ${
        nextFable
          ? `
        <section class="up-next-card" aria-label="Up Next recommended fable">
          ${
            getFableImageUrl(nextFable)
              ? `<div class="up-next-thumb"><img src="${escapeHtml(getFableImageUrl(nextFable))}" alt="" loading="lazy" decoding="async"></div>`
              : ""
          }
          <div class="up-next-main">
            <div class="up-next-meta">
              <span class="up-next-eyebrow">${oakLeafSvg({ complete: false, size: 16 })} Up Next on Your Trail · Fable ${nextFable.number} of ${total}</span>
              <span class="${getThemeBadgeClass(nextFable.theme)}">${escapeHtml(nextFable.theme)}</span>
            </div>
            <h2 class="up-next-title">${escapeHtml(nextFable.title)}</h2>
            <p class="up-next-summary">${escapeHtml(nextFable.summary || "Continue your journey through Aesop's Fables with the next unlit leaf in lesson order.")}</p>
          </div>
          <div class="up-next-action">
            <a href="#fable/${escapeHtml(nextFable.id)}" class="btn btn-primary">
              Read &amp; Listen →
            </a>
          </div>
        </section>
      `
          : `
        <section class="up-next-card is-all-done" aria-label="All fables completed">
          <div class="up-next-main">
            <div class="up-next-meta">
              <span class="up-next-eyebrow">${oakLeafSvg({ complete: true, size: 18 })} Journey Complete</span>
            </div>
            <h2 class="up-next-title">Every Leaf Illuminated!</h2>
            <p class="up-next-summary">${escapeHtml(profile.name)} has completed all ${total} fables in the grove. Revisit any classic or test your wisdom in Moral Match-Up.</p>
          </div>
          <div class="up-next-action">
            <a href="#match-up" class="btn btn-amber">Play Moral Match-Up →</a>
          </div>
        </section>
      `
      }
    </div>

    <div id="featured-slot">
      ${
        showHomeHighlights && featuredFables.length > 0
          ? `
        <div class="section-heading">
          <h2>${ICONS.acorn} Beloved Classics</h2>
          <span class="section-meta">Quick paths into the grove</span>
        </div>
        <section class="featured-grid" aria-label="Featured classic fables">
          ${featuredFables
            .map((f) => {
              const done = isFableCompleted(f.id);
              return `
                <a href="#fable/${escapeHtml(f.id)}" class="featured-card ${done ? "is-complete" : ""}">
                  <div class="featured-card-top">
                    <span class="chapter-num">Fable ${f.number}</span>
                    ${oakLeafSvg({ complete: done, size: 20 })}
                  </div>
                  <h3>${escapeHtml(f.title)}</h3>
                  <p>${escapeHtml(f.summary || f.shortMoral || "")}</p>
                  <div class="fable-card-footer">
                    <span class="${getThemeBadgeClass(f.theme)}">${escapeHtml(f.theme)}</span>
                    ${done ? `<span class="leaf-pill">Golden Leaf</span>` : ""}
                  </div>
                </a>
              `;
            })
            .join("")}
        </section>
      `
          : ""
      }
    </div>

    <div class="section-heading">
      <h2>${ICONS.book} Chapter Library</h2>
      <span class="section-meta" id="library-count-meta"></span>
    </div>

    <section class="filter-panel" aria-label="Search and filter fables">
      <div class="filter-row">
        <div class="search-wrap">
          ${ICONS.search}
          <input
            type="search"
            id="fable-search"
            class="search-input"
            placeholder="Search by title, number, or moral theme…"
            value="${escapeHtml(state.searchQuery)}"
            aria-label="Search fables"
          >
        </div>
        <div class="status-tabs" role="group" aria-label="Filter by status">
          ${[
            ["all", "All"],
            ["audio", `Narrated (${narratedCount})`],
            ["completed", "Golden Leaves"],
            ["unread", "Unread"],
          ]
            .map(
              ([val, label]) => `
            <button
              type="button"
              class="status-btn ${state.selectedStatus === val ? "is-active" : ""}"
              data-status="${val}"
            >${escapeHtml(label)}</button>
          `
            )
            .join("")}
        </div>
      </div>

      <div class="theme-chips" role="group" aria-label="Filter by moral theme">
        <button type="button" class="chip ${state.selectedTheme === "All" ? "is-active" : ""}" data-theme="All">
          All Themes <span class="chip-count">${total}</span>
        </button>
        ${themeCounts
          .map(
            ([theme, count]) => `
          <button type="button" class="chip ${state.selectedTheme === theme ? "is-active" : ""}" data-theme="${escapeHtml(theme)}">
            ${escapeHtml(theme)} <span class="chip-count">${count}</span>
          </button>
        `
          )
          .join("")}
      </div>
    </section>

    <div id="fable-grid-slot"></div>
  `;

  // Gracefully remove Up Next thumbnail if illustration is not uploaded yet or offline
  const upNextThumb = container.querySelector(".up-next-thumb img");
  upNextThumb?.addEventListener("error", () => upNextThumb.closest(".up-next-thumb")?.remove());

  const searchInput = container.querySelector("#fable-search");
  searchInput?.addEventListener("input", (e) => {
    state.searchQuery = e.target.value;
    state.page = 1;
    updateGridSlot(container);
  });

  container.querySelectorAll("[data-status]").forEach((btn) => {
    btn.addEventListener("click", () => {
      state.selectedStatus = btn.dataset.status;
      state.page = 1;
      container.querySelectorAll("[data-status]").forEach((b) =>
        b.classList.toggle("is-active", b.dataset.status === state.selectedStatus)
      );
      updateGridSlot(container);
    });
  });

  container.querySelectorAll("[data-theme]").forEach((btn) => {
    btn.addEventListener("click", () => {
      state.selectedTheme = btn.dataset.theme;
      state.page = 1;
      container.querySelectorAll("[data-theme]").forEach((b) =>
        b.classList.toggle("is-active", b.dataset.theme === state.selectedTheme)
      );
      updateGridSlot(container);
    });
  });

  updateGridSlot(container);
}

function updateGridSlot(container) {
  const slot = container.querySelector("#fable-grid-slot");
  const meta = container.querySelector("#library-count-meta");
  const featuredSlot = container.querySelector("#featured-slot");
  const upNextSlot = container.querySelector("#up-next-slot");
  if (!slot) return;

  const isFiltered =
    Boolean(state.searchQuery.trim()) ||
    state.selectedTheme !== "All" ||
    state.selectedStatus !== "all";

  if (featuredSlot) {
    featuredSlot.style.display = isFiltered || state.page > 1 ? "none" : "";
  }
  if (upNextSlot) {
    upNextSlot.style.display = isFiltered || state.page > 1 ? "none" : "";
  }

  const filtered = getFilteredFables();
  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  if (state.page > totalPages) state.page = totalPages;

  const start = (state.page - 1) * PAGE_SIZE;
  const pageItems = filtered.slice(start, start + PAGE_SIZE);

  if (meta) {
    meta.textContent =
      filtered.length === state.fables.length
        ? `${filtered.length} chapters`
        : `Showing ${filtered.length} of ${state.fables.length} chapters`;
  }

  if (filtered.length === 0) {
    slot.innerHTML = `
      <div class="empty-state">
        ${oakLeafSvg({ size: 32 })}
        <h2>No fables match that path</h2>
        <p>Try clearing your search or choosing another moral theme.</p>
        <button type="button" class="btn btn-primary" id="clear-filters-btn">Show All Fables</button>
      </div>
    `;
    slot.querySelector("#clear-filters-btn")?.addEventListener("click", () => {
      state.searchQuery = "";
      state.selectedTheme = "All";
      state.selectedStatus = "all";
      state.page = 1;
      renderLibraryView(container);
    });
    return;
  }

  const audioBase = getNormalizedAudioBaseUrl();
  slot.innerHTML = `
    <div class="fable-grid">
      ${pageItems
        .map((f) => {
          const done = isFableCompleted(f.id);
          const hasAudio = f.hasAudio ?? Boolean(audioBase && f.audioFile);
          return `
            <a href="#fable/${escapeHtml(f.id)}" class="fable-card ${done ? "is-complete" : ""}">
              <div class="fable-card-top">
                <span class="chapter-num">Fable ${f.number}</span>
                ${oakLeafSvg({ complete: done, size: 20 })}
              </div>
              <h3>${escapeHtml(f.title)}</h3>
              <div class="fable-card-footer">
                <span class="${getThemeBadgeClass(f.theme)}">${escapeHtml(f.theme)}</span>
                <span class="card-meta-icons">
                  ${hasAudio ? `<span title="Recording prepared">${ICONS.speaker}</span>` : ""}
                  ${done ? `<span class="leaf-pill">Done</span>` : ""}
                </span>
              </div>
            </a>
          `;
        })
        .join("")}
    </div>

    ${
      totalPages > 1
        ? `
      <nav class="pagination" aria-label="Library pages">
        <button type="button" class="btn btn-sm" id="prev-page-btn" ${state.page <= 1 ? "disabled" : ""}>← Previous</button>
        <span class="page-info">Page ${state.page} of ${totalPages}</span>
        <button type="button" class="btn btn-sm" id="next-page-btn" ${state.page >= totalPages ? "disabled" : ""}>Next →</button>
      </nav>
    `
        : ""
    }
  `;

  slot.querySelector("#prev-page-btn")?.addEventListener("click", () => {
    if (state.page > 1) {
      state.page -= 1;
      updateGridSlot(container);
      container.querySelector("#fable-grid-slot")?.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  });

  slot.querySelector("#next-page-btn")?.addEventListener("click", () => {
    if (state.page < totalPages) {
      state.page += 1;
      updateGridSlot(container);
      container.querySelector("#fable-grid-slot")?.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  });
}

/* ==========================================================================
   Reader View
   ========================================================================== */

function renderSpeedSelectorHtml() {
  return `
    <div class="speed-control" role="group" aria-label="Playback speed">
      <span class="speed-label">Speed</span>
      ${PLAYBACK_SPEEDS.map(
        (speed) => `
        <button
          type="button"
          class="speed-btn ${getPlaybackSpeed() === speed ? "is-active" : ""}"
          data-speed="${speed}"
        >${speed}x</button>
      `
      ).join("")}
    </div>
  `;
}

function bindSpeedButtons(panel, onSpeedChange) {
  panel.querySelectorAll("[data-speed]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const speed = parseFloat(btn.dataset.speed);
      setPlaybackSpeed(speed);
      panel.querySelectorAll("[data-speed]").forEach((b) =>
        b.classList.toggle("is-active", parseFloat(b.dataset.speed) === speed)
      );
      if (onSpeedChange) onSpeedChange(speed);
    });
  });
}

function mountTtsFallback(panel, fable, reasonNote = "") {
  state.currentAudioEl = null;
  const hasSpeech = typeof window !== "undefined" && "speechSynthesis" in window;
  const narrationText = `${fable.title}. ${String(fable.story || "").replace(/\s+/g, " ").trim()}`;

  panel.innerHTML = `
    <div class="audio-panel-header">
      <span class="audio-label">${ICONS.speaker} Listen to this Fable</span>
      ${renderSpeedSelectorHtml()}
    </div>
    <div class="tts-controls">
      <button type="button" class="btn btn-primary btn-sm" id="tts-play-btn" ${hasSpeech ? "" : "disabled"}>
        🔊 Read Aloud
      </button>
      <button type="button" class="btn btn-sm" id="tts-pause-btn" hidden>Pause</button>
      <button type="button" class="btn btn-sm" id="tts-stop-btn" hidden>Stop</button>
      <span class="tts-status" id="tts-status">
        ${hasSpeech ? "Browser Read Aloud ready" : "Read Aloud is not supported in this browser."}
      </span>
    </div>
    ${reasonNote ? `<p class="audio-note">${escapeHtml(reasonNote)}</p>` : ""}
  `;

  let activeUtterance = null;
  const playBtn = panel.querySelector("#tts-play-btn");
  const pauseBtn = panel.querySelector("#tts-pause-btn");
  const stopBtn = panel.querySelector("#tts-stop-btn");
  const statusEl = panel.querySelector("#tts-status");

  const resetControls = (msg = "Browser Read Aloud ready") => {
    if (playBtn) {
      playBtn.disabled = !hasSpeech;
      playBtn.textContent = "🔊 Read Aloud";
    }
    if (pauseBtn) {
      pauseBtn.hidden = true;
      pauseBtn.textContent = "Pause";
    }
    if (stopBtn) stopBtn.hidden = true;
    if (statusEl) statusEl.textContent = msg;
    activeUtterance = null;
  };

  const startSpeaking = () => {
    if (!hasSpeech) return;
    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(narrationText);
    utter.rate = getPlaybackSpeed();
    utter.lang = "en-US";
    utter.onstart = () => {
      if (playBtn) playBtn.textContent = "Restart";
      if (pauseBtn) {
        pauseBtn.hidden = false;
        pauseBtn.textContent = "Pause";
      }
      if (stopBtn) stopBtn.hidden = false;
      if (statusEl) statusEl.textContent = `Reading aloud at ${getPlaybackSpeed()}x…`;
    };
    utter.onend = () => resetControls("Finished reading aloud.");
    utter.onerror = (ev) => {
      if (ev.error === "canceled" || ev.error === "interrupted") return;
      resetControls("Could not start Read Aloud on this device.");
    };
    activeUtterance = utter;
    window.speechSynthesis.speak(utter);
  };

  bindSpeedButtons(panel, (speed) => {
    if (activeUtterance && hasSpeech && window.speechSynthesis.speaking) {
      startSpeaking();
    } else if (statusEl && hasSpeech) {
      statusEl.textContent = `Speed set to ${speed}x`;
    }
  });

  if (!hasSpeech) return;

  playBtn?.addEventListener("click", startSpeaking);
  pauseBtn?.addEventListener("click", () => {
    if (window.speechSynthesis.paused) {
      window.speechSynthesis.resume();
      pauseBtn.textContent = "Pause";
      if (statusEl) statusEl.textContent = `Reading aloud at ${getPlaybackSpeed()}x…`;
    } else if (window.speechSynthesis.speaking) {
      window.speechSynthesis.pause();
      pauseBtn.textContent = "Resume";
      if (statusEl) statusEl.textContent = "Paused";
    }
  });
  stopBtn?.addEventListener("click", () => {
    window.speechSynthesis.cancel();
    resetControls("Stopped.");
  });
}

function mountAudioPlayer(panel, fable) {
  const audioBase = getNormalizedAudioBaseUrl();
  const hasRemoteUrl = Boolean(audioBase && fable.audioFile);

  if (!hasRemoteUrl) {
    mountTtsFallback(panel, fable, "");
    return;
  }

  const streamUrl = `${audioBase}${encodeURIComponent(fable.audioFile).replace(/%2F/g, "/")}`;
  panel.innerHTML = `
    <div class="audio-panel-header">
      <span class="audio-label">${ICONS.speaker} Audio Narration</span>
      ${renderSpeedSelectorHtml()}
    </div>
    <audio class="audio-element" controls preload="none"></audio>
    <p class="audio-note">Streams on demand when you press Play.</p>
  `;

  const audioEl = panel.querySelector("audio");
  state.currentAudioEl = audioEl;

  // Attach error handler BEFORE assigning src so missing/offline files trigger graceful TTS fallback
  audioEl.addEventListener("error", () => {
    mountTtsFallback(
      panel,
      fable,
      "Audio recording unavailable offline — using Read Aloud."
    );
  });

  const applyRate = () => {
    audioEl.playbackRate = getPlaybackSpeed();
  };
  audioEl.addEventListener("loadedmetadata", applyRate);
  audioEl.addEventListener("play", applyRate);
  audioEl.src = streamUrl;
  applyRate();

  bindSpeedButtons(panel, (speed) => {
    audioEl.playbackRate = speed;
  });
}

function renderStoryParagraphs(storyText) {
  return String(storyText || "")
    .replace(/\r\n/g, "\n")
    .split(/\n{2,}/)
    .map((p) => p.trim())
    .filter(Boolean)
    .map((p) => `<p>${escapeHtml(p)}</p>`)
    .join("\n");
}

function renderExpositionHtml(fable) {
  if (fable.sections && typeof fable.sections === "object") {
    const ordered = [
      ["understanding", "Understanding this Fable"],
      ["moral", "The Moral of this Fable"],
      ["characters", "Characters and Events"],
      ["application", "Applying this Fable to Our Lives"],
    ];
    const htmlParts = [];
    for (const [key, label] of ordered) {
      if (fable.sections[key]) {
        htmlParts.push(`
          <section class="exposition-section">
            <h3>${escapeHtml(label)}</h3>
            ${renderMarkdownBlock(fable.sections[key])}
          </section>
        `);
      }
    }
    if (htmlParts.length > 0) return htmlParts.join("\n");
  }
  return renderMarkdownBlock(fable.exposition || "");
}

async function renderReaderView(container, fableId) {
  container.innerHTML = `<div class="loading-state"><p>Turning to chapter…</p></div>`;

  let fable;
  try {
    fable = await loadFableShard(fableId);
  } catch (err) {
    container.innerHTML = `
      <div class="error-state">
        <h2>Chapter not found</h2>
        <p>${escapeHtml(err.message)}</p>
        <a href="#library" class="btn btn-primary">← Back to Library</a>
      </div>
    `;
    return;
  }

  const idx = state.fables.findIndex((f) => f.id === fable.id);
  const prevFable = idx > 0 ? state.fables[idx - 1] : null;
  const nextFable = idx >= 0 && idx < state.fables.length - 1 ? state.fables[idx + 1] : null;
  const completed = isFableCompleted(fable.id);

  container.innerHTML = `
    <article class="reader-wrap">
      <div class="reader-topbar">
        <a href="#library" class="btn btn-ghost btn-sm">← Back to Library</a>
        <div class="reader-nav-pair">
          ${
            prevFable
              ? `<a href="#fable/${escapeHtml(prevFable.id)}" class="btn btn-sm" title="${escapeHtml(prevFable.title)}">← Prev</a>`
              : `<button type="button" class="btn btn-sm" disabled>← Prev</button>`
          }
          ${
            nextFable
              ? `<a href="#fable/${escapeHtml(nextFable.id)}" class="btn btn-sm" title="${escapeHtml(nextFable.title)}">Next →</a>`
              : `<button type="button" class="btn btn-sm" disabled>Next →</button>`
          }
        </div>
      </div>

      <div class="reader-paper">
        <header class="reader-header">
          <div class="reader-meta">
            <span class="chapter-num">Fable ${fable.number}</span>
            <span class="${getThemeBadgeClass(fable.theme)}">${escapeHtml(fable.theme)}</span>
          </div>
          <div class="reader-title-row">
            <h1>${escapeHtml(fable.title)}</h1>
            <span class="reader-leaf-badge ${completed ? "is-complete" : ""}" id="reader-leaf-badge">
              ${oakLeafSvg({ complete: completed, size: 18 })}
              <span>${completed ? "Golden Leaf" : "Leaf Unlit"}</span>
            </span>
          </div>
        </header>

        <section class="audio-panel" id="audio-panel" aria-label="Narration controls"></section>

        ${
          getFableImageUrl(fable)
            ? `<figure class="fable-illustration" id="fable-illustration">
                <img src="${escapeHtml(getFableImageUrl(fable))}" alt="Storybook illustration for ${escapeHtml(fable.title)}" loading="lazy" decoding="async">
              </figure>`
            : ""
        }

        <section class="fable-story" aria-label="Fable story">
          ${renderStoryParagraphs(fable.story)}
        </section>

        <section class="moral-banner is-illuminated" aria-label="The Moral">
          <div class="moral-banner-top">
            <div class="moral-heading-group">
              <h2 class="moral-title">${ICONS.lantern} The Moral to Remember</h2>
              <span class="${getThemeBadgeClass(fable.theme)}">${escapeHtml(fable.theme)}</span>
            </div>
            <button
              type="button"
              class="btn btn-ghost btn-sm moral-toggle-btn"
              id="toggle-moral-btn"
              aria-expanded="true"
              aria-controls="moral-body"
            >Hide Moral</button>
          </div>
          <div class="moral-body" id="moral-body">
            <p class="moral-quote">“${escapeHtml(fable.shortMoral)}”</p>
            <p class="moral-hint">Pause for a moment: how did the characters’ choices lead to this lesson?</p>
          </div>
        </section>

        <details class="exposition-card">
          <summary class="exposition-summary">
            <span class="exposition-summary-left">${ICONS.quill} Read the Exposition</span>
            ${ICONS.chevron}
          </summary>
          <div class="exposition-content">
            ${renderExpositionHtml(fable)}
          </div>
        </details>

        <section class="quiz-section" id="comprehension-slot" aria-label="Comprehension Check"></section>
      </div>
    </article>
  `;

  // Gracefully hide illustration frame if image isn't uploaded yet or offline
  const illuImg = container.querySelector("#fable-illustration img");
  illuImg?.addEventListener("error", () => illuImg.closest("#fable-illustration")?.remove());

  mountAudioPlayer(container.querySelector("#audio-panel"), fable);

  const toggleBtn = container.querySelector("#toggle-moral-btn");
  const moralBody = container.querySelector("#moral-body");
  toggleBtn?.addEventListener("click", () => {
    const isHidden = moralBody.hasAttribute("hidden");
    if (isHidden) {
      moralBody.removeAttribute("hidden");
      toggleBtn.setAttribute("aria-expanded", "true");
      toggleBtn.textContent = "Hide Moral";
    } else {
      moralBody.setAttribute("hidden", "");
      toggleBtn.setAttribute("aria-expanded", "false");
      toggleBtn.textContent = "Show Moral";
    }
  });

  const quizSlot = container.querySelector("#comprehension-slot");
  renderComprehensionCheck(quizSlot, fable, {
    isCompleted: completed,
    onComplete: ({ score, total }) => {
      markFableCompleted(fable.id, score, total);
      const badge = container.querySelector("#reader-leaf-badge");
      if (badge) {
        badge.classList.add("is-complete");
        badge.innerHTML = `${oakLeafSvg({ complete: true, size: 18 })}<span>Golden Leaf</span>`;
      }
    },
  });
}

/* ==========================================================================
   Moral Match-Up View
   ========================================================================== */

function renderMatchUpView(container) {
  const profile = activeProfile();
  const completedIds = new Set(Object.keys(profile.progress.completed));
  const nextFable = getNextRecommendedFable(state.fables, profile.progress.completed);
  renderMoralMatchUp(container, state.fables, {
    completedIds,
    bestScore: profile.progress.matchUpBest,
    profileName: profile.name,
    nextFable,
    imageBaseUrl: getNormalizedImageBaseUrl(),
    onBestScore: updateMatchUpBest,
    onNavigateFable: (id) => {
      window.location.hash = `#fable/${id}`;
    },
  });
}

/* ==========================================================================
   Reader Profiles Modal
   ========================================================================== */

function renderAvatarPickerHtml(selectedAvatar, groupName) {
  return `
    <div class="avatar-picker" role="radiogroup" aria-label="Choose an emblem">
      ${PROFILE_AVATARS.map(
        (av) => `
        <button
          type="button"
          class="avatar-option ${selectedAvatar === av ? "is-selected" : ""}"
          data-avatar-group="${escapeHtml(groupName)}"
          data-avatar="${escapeHtml(av)}"
          aria-checked="${selectedAvatar === av ? "true" : "false"}"
          role="radio"
          title="${escapeHtml(AVATAR_LABELS[av] || av)}"
        >
          ${renderAvatarSvg(av, 20)}
        </button>
      `
      ).join("")}
    </div>
  `;
}

function renderProfileModal() {
  const dialog = document.getElementById("profile-modal");
  if (!dialog) return;
  const active = activeProfile();
  const total = state.fables.length;
  const canDelete = state.profileStore.profiles.length > 1;

  dialog.innerHTML = `
    <div class="profile-modal-card">
      <div class="profile-modal-header">
        <div>
          <h2 id="profile-modal-title">Reader Profiles</h2>
          <p>Each reader keeps their own golden leaves, Match-Up score, and playback speed.</p>
        </div>
        <button type="button" class="btn btn-ghost btn-sm icon-close-btn" id="close-profile-modal-btn" aria-label="Close profiles dialog">
          ${ICONS.close}
        </button>
      </div>

      ${state.modalError ? `<div class="profile-error" role="alert">${escapeHtml(state.modalError)}</div>` : ""}

      <div class="profile-list" role="list">
        ${state.profileStore.profiles
          .map((p) => {
            const isActive = p.id === active.id;
            const count = Object.keys(p.progress.completed).length;
            const isEditing = state.modalEditingId === p.id;

            if (isEditing) {
              return `
                <form class="profile-row is-editing" data-edit-form="${escapeHtml(p.id)}">
                  <div class="profile-edit-fields">
                    <input
                      type="text"
                      class="profile-input"
                      id="edit-profile-name"
                      value="${escapeHtml(p.name)}"
                      maxlength="28"
                      required
                      aria-label="Edit reader name"
                    >
                    ${renderAvatarPickerHtml(state.modalEditAvatar, "edit")}
                  </div>
                  <div class="profile-edit-actions">
                    <button type="submit" class="btn btn-primary btn-sm">Save</button>
                    <button type="button" class="btn btn-ghost btn-sm" id="cancel-edit-profile-btn">Cancel</button>
                  </div>
                </form>
              `;
            }

            return `
              <div class="profile-row ${isActive ? "is-active" : ""}" role="listitem">
                <button type="button" class="profile-select-btn" data-switch-profile="${escapeHtml(p.id)}">
                  <span class="profile-row-avatar">${renderAvatarSvg(p.avatar, 22)}</span>
                  <span class="profile-row-info">
                    <span class="profile-row-name">
                      ${escapeHtml(p.name)}
                      ${isActive ? `<span class="profile-active-tag">Active</span>` : ""}
                    </span>
                    <span class="profile-row-stats">
                      ${count} / ${total} golden ${count === 1 ? "leaf" : "leaves"} · Best Match-Up: ${p.progress.matchUpBest}%
                    </span>
                  </span>
                </button>
                <div class="profile-row-actions">
                  <button type="button" class="btn btn-ghost btn-sm" data-edit-profile="${escapeHtml(p.id)}">Rename</button>
                  ${
                    canDelete
                      ? `<button type="button" class="link-btn profile-delete-btn" data-delete-profile="${escapeHtml(p.id)}">Delete</button>`
                      : ""
                  }
                </div>
              </div>
            `;
          })
          .join("")}
      </div>

      <form class="profile-add-form" id="add-profile-form">
        <h3>Add New Reader</h3>
        <div class="profile-add-row">
          <input
            type="text"
            class="profile-input"
            id="new-profile-name"
            placeholder="Reader's name (e.g., Clara)"
            maxlength="28"
            required
            aria-label="New reader name"
          >
          <button type="submit" class="btn btn-amber btn-sm">Add Reader</button>
        </div>
        ${renderAvatarPickerHtml(state.modalNewAvatar, "new")}
      </form>
    </div>
  `;

  dialog.querySelector("#close-profile-modal-btn")?.addEventListener("click", () => dialog.close());

  dialog.querySelectorAll("[data-avatar-group]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const group = btn.dataset.avatarGroup;
      const av = btn.dataset.avatar;
      if (group === "new") state.modalNewAvatar = av;
      else state.modalEditAvatar = av;
      dialog.querySelectorAll(`[data-avatar-group="${group}"]`).forEach((b) => {
        const selected = b.dataset.avatar === av;
        b.classList.toggle("is-selected", selected);
        b.setAttribute("aria-checked", selected ? "true" : "false");
      });
    });
  });

  dialog.querySelectorAll("[data-switch-profile]").forEach((btn) => {
    btn.addEventListener("click", () => {
      state.modalError = "";
      state.modalEditingId = null;
      switchProfile(state.profileStore, btn.dataset.switchProfile);
      renderProfileSwitcher();
      renderCurrentRoute();
      dialog.close();
    });
  });

  dialog.querySelectorAll("[data-edit-profile]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const target = state.profileStore.profiles.find((p) => p.id === btn.dataset.editProfile);
      if (!target) return;
      state.modalError = "";
      state.modalEditingId = target.id;
      state.modalEditAvatar = target.avatar;
      renderProfileModal();
      dialog.querySelector("#edit-profile-name")?.focus();
    });
  });

  dialog.querySelector("#cancel-edit-profile-btn")?.addEventListener("click", () => {
    state.modalError = "";
    state.modalEditingId = null;
    renderProfileModal();
  });

  dialog.querySelector("[data-edit-form]")?.addEventListener("submit", (e) => {
    e.preventDefault();
    const id = e.currentTarget.dataset.editForm;
    const name = dialog.querySelector("#edit-profile-name")?.value || "";
    try {
      updateProfile(state.profileStore, id, { name, avatar: state.modalEditAvatar });
      state.modalError = "";
      state.modalEditingId = null;
      renderProfileSwitcher();
      renderCurrentRoute();
      renderProfileModal();
    } catch (err) {
      state.modalError = err.message;
      renderProfileModal();
    }
  });

  dialog.querySelectorAll("[data-delete-profile]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const target = state.profileStore.profiles.find((p) => p.id === btn.dataset.deleteProfile);
      if (!target) return;
      if (!window.confirm(`Delete reader "${target.name}" and all their golden leaves?`)) return;
      try {
        deleteProfile(state.profileStore, target.id);
        state.modalError = "";
        state.modalEditingId = null;
        renderProfileSwitcher();
        renderCurrentRoute();
        renderProfileModal();
      } catch (err) {
        state.modalError = err.message;
        renderProfileModal();
      }
    });
  });

  dialog.querySelector("#add-profile-form")?.addEventListener("submit", (e) => {
    e.preventDefault();
    const name = dialog.querySelector("#new-profile-name")?.value || "";
    try {
      createProfile(state.profileStore, { name, avatar: state.modalNewAvatar });
      state.modalError = "";
      state.modalEditingId = null;
      const nextIdx = (PROFILE_AVATARS.indexOf(state.modalNewAvatar) + 1) % PROFILE_AVATARS.length;
      state.modalNewAvatar = PROFILE_AVATARS[nextIdx];
      renderProfileSwitcher();
      renderCurrentRoute();
      dialog.close();
    } catch (err) {
      state.modalError = err.message;
      renderProfileModal();
    }
  });
}

function openProfileModal() {
  const dialog = document.getElementById("profile-modal");
  if (!dialog) return;
  state.modalError = "";
  state.modalEditingId = null;
  renderProfileModal();
  if (typeof dialog.showModal === "function") {
    dialog.showModal();
  } else {
    dialog.setAttribute("open", "");
  }
}

/* ==========================================================================
   Bootstrapping
   ========================================================================== */

async function init() {
  const app = document.getElementById("app");
  renderProfileSwitcher();

  document.getElementById("profile-switcher-btn")?.addEventListener("click", openProfileModal);
  document.getElementById("profile-modal")?.addEventListener("click", (e) => {
    if (e.target === e.currentTarget) e.currentTarget.close();
  });

  document.getElementById("random-fable-btn")?.addEventListener("click", () => {
    if (state.fables.length === 0) return;
    const pick = state.fables[Math.floor(Math.random() * state.fables.length)];
    window.location.hash = `#fable/${pick.id}`;
  });

  document.getElementById("reset-progress-btn")?.addEventListener("click", () => {
    const name = activeProfile().name;
    if (!window.confirm(`Reset all golden leaves and Match-Up best score for "${name}"?`)) return;
    resetActiveProfileProgress(state.profileStore);
    renderProfileSwitcher();
    renderCurrentRoute();
  });

  window.addEventListener("hashchange", renderCurrentRoute);

  try {
    await loadIndex();
    await renderCurrentRoute();
  } catch (err) {
    app.innerHTML = `
      <div class="error-state">
        <h2>Could not open the Fable Grove</h2>
        <p>${escapeHtml(err.message)}</p>
        <p>If opening directly from disk, serve this folder with a local server (for example, <code>python -m http.server</code>).</p>
      </div>
    `;
  }
}

init();
