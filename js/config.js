/**
 * Fable Grove configuration.
 *
 * To stream MP3 narrations from Cloudflare R2, set AUDIO_BASE_URL to your
 * public bucket or custom domain URL with a trailing slash, for example:
 *   export const AUDIO_BASE_URL = "https://audio.yourdomain.com/fables/";
 *
 * While empty (""), the reader gracefully uses built-in browser Read Aloud
 * (window.speechSynthesis) with no failed network requests.
 */
export const AUDIO_BASE_URL = "https://pub-2647d98ba3c04f4ca0e9f0cbf772352c.r2.dev/fables/";

/**
 * Public Cloudflare R2 base URL for optional storybook illustrations
 * (`images/fable_001.webp` ... `images/fable_399.webp`).
 * Missing or offline images hide gracefully with no broken icons.
 */
export const IMAGE_BASE_URL = "https://pub-2647d98ba3c04f4ca0e9f0cbf772352c.r2.dev/images/";

/**
 * Per-fable cache-busting query versions for regenerated illustrations so
 * browsers pick up updated assets immediately despite immutable R2 caching.
 */
export const IMAGE_VERSIONS = {
  fable_014: "2",
};

export const STORAGE_KEYS = {
  progress: "fable_grove_progress_v1",
  speed: "fable_grove_speed_v1",
  profiles: "fable_grove_profiles_v1",
};

export const PLAYBACK_SPEEDS = [0.85, 1, 1.25];
export const DEFAULT_PLAYBACK_SPEED = 1;

export const DATA_INDEX_URL = "data/fables/index.json";
export const PAGE_SIZE = 36;

export const FEATURED_IDS = [
  "fable_001",
  "fable_136",
  "fable_120",
  "fable_006",
  "fable_009",
  "fable_012",
];

export const HUB_URL = "https://jmrunkle.github.io/";
