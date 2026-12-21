// When to play the silence. No SillyTavern and no DOM here: index.js passes both in.

const RETRY_MS = 1000;

/**
 * off     switched off by the user
 * locked  iOS will not play until the user taps something
 * ready   unlocked, nothing to protect
 * active  playing
 * paused  should be playing and is not; retrying
 *
 * @typedef {"off"|"locked"|"ready"|"active"|"paused"} State
 */

/**
 * One audio element for the life of the page: iOS grants permission per element, so a
 * replacement would need a new tap.
 *
 * @param {{
 *   audio: HTMLAudioElement,
 *   isEnabled: () => boolean,
 *   lingerMs: () => number,
 *   onChange?: (state: State) => void,
 * }} options
 */
export function createKeepalive({ audio, isEnabled, lingerMs, onChange }) {
  let unlocked = false;
  let starting = false;
  let generating = false;
  /** Playing on after a reply, for whatever runs next. */
  let lingering = false;
  let lingerTimer;
  let retryTimer;
  /** @type {State|undefined} */
  let reported;

  const wanted = () => isEnabled() && (generating || lingering);

  /** @returns {State} */
  function state() {
    if (!isEnabled()) return "off";
    if (!unlocked) return "locked";
    if (!wanted()) return "ready";
    return audio.paused ? "paused" : "active";
  }

  function report() {
    const now = state();
    if (now === reported) return;
    reported = now;
    onChange?.(now);
  }

  function retrySoon() {
    clearTimeout(retryTimer);
    retryTimer = setTimeout(sync, RETRY_MS);
  }

  async function play() {
    if (starting) return;
    starting = true;
    try {
      if (audio.error) audio.load();
      await audio.play();
      unlocked = true;
    } catch (error) {
      // Keep trying even after a refusal: the user may be in another app, unable to tap.
      if (error?.name === "NotAllowedError") unlocked = false;
      if (wanted()) retrySoon();
    } finally {
      starting = false;
    }
    // What was wanted may have changed while iOS was deciding.
    if (!wanted()) audio.pause();
    report();
  }

  /** Make the audio match what is wanted. */
  function sync() {
    clearTimeout(retryTimer);
    if (!wanted()) audio.pause();
    else if (audio.paused) play();
    report();
  }

  function linger() {
    clearTimeout(lingerTimer);
    lingering = true;
    lingerTimer = setTimeout(() => {
      lingering = false;
      sync();
    }, lingerMs());
    sync();
  }

  // Another app's sound, a call or unplugged headphones pause the element, and iOS does
  // not reliably start it again.
  audio.addEventListener("pause", () => {
    if (wanted()) retrySoon();
    report();
  });
  audio.addEventListener("playing", report);
  audio.addEventListener("error", () => {
    if (wanted()) retrySoon();
  });

  return {
    state,
    sync,

    /** Call from inside a tap or key press; the only moment iOS allows a first play. */
    unlock() {
      if (isEnabled() && !unlocked) play();
    },

    /** A generation may be on its way: hold for one buffer, in case nothing follows. */
    expect() {
      if (!generating) linger();
    },

    /** @param {boolean} value */
    setGenerating(value) {
      if (value === generating) return;
      generating = value;
      if (generating) {
        clearTimeout(lingerTimer);
        lingering = false;
        sync();
      } else {
        linger();
      }
    },
  };
}
