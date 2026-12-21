// iOS Keepalive: stops iPadOS and iOS from suspending SillyTavern while a reply is on its way.
//
// iOS freezes a page about two seconds after you leave it and drops its connections soon
// after, which cancels the generation. A page that is playing audio is left alone, so this
// plays silence, only while there is something to protect.

import { createKeepalive } from "./src/keepalive.js";
import { isIOS } from "./src/platform.js";
import {
  cleanLinger,
  getSettings,
  MAX_LINGER_SECONDS,
  SETTINGS_KEY,
  updateSettings,
} from "./src/settings.js";
import { createSilentAudio } from "./src/silence.js";

const NAME = "iOS Keepalive";

const LOOKS = {
  off: { icon: "fa-shield", label: "Reply protection is off. Tap to turn it on." },
  locked: { icon: "fa-hand-pointer", label: "Tap anywhere to switch on reply protection." },
  ready: { icon: "fa-shield-halved", label: "Ready. Replies are protected. Tap to turn off." },
  active: { icon: "fa-shield-halved", label: "Protecting now. You can switch apps." },
  paused: { icon: "fa-triangle-exclamation", label: "Interrupted. Trying to restart." },
};

function addButton() {
  const button = document.createElement("div");
  button.id = "ioskeep-button";
  button.className = "interactable";
  button.tabIndex = 0;
  button.setAttribute("role", "button");
  document.getElementById("leftSendForm")?.append(button);
  return button;
}

/** @param {HTMLElement} button @param {keyof typeof LOOKS} state */
function draw(button, state) {
  const { icon, label } = LOOKS[state];
  button.className = `interactable fa-solid ${icon}`;
  button.dataset.state = state;
  button.title = label;
  button.setAttribute("aria-label", label);
}

/** @param {boolean} supported */
function addSettingsPanel(supported) {
  const panel = document.createElement("div");
  panel.id = "ioskeep-settings";
  panel.innerHTML = `
    <div class="inline-drawer">
      <div class="inline-drawer-toggle inline-drawer-header">
        <b>${NAME}</b>
        <div class="inline-drawer-icon fa-solid fa-circle-chevron-down down"></div>
      </div>
      <div class="inline-drawer-content">
        <label for="ioskeep-linger">Keep going after a reply (seconds)</label>
        <input id="ioskeep-linger" class="text_pole" type="number" min="0" max="${MAX_LINGER_SECONDS}" step="5">
        <small>Leaves time for extensions that call a model once the reply is in.</small>
        ${supported ? "" : "<small><b>Not running here: this only works on iPad and iPhone.</b></small>"}
      </div>
    </div>`;
  document.getElementById("extensions_settings2")?.append(panel);

  /** @type {HTMLInputElement} */
  const input = panel.querySelector("#ioskeep-linger");
  input.value = String(getSettings().lingerSeconds);
  input.addEventListener("change", () => {
    const lingerSeconds = cleanLinger(input.value);
    input.value = String(lingerSeconds);
    updateSettings({ lingerSeconds });
  });
}

export function onActivate() {
  if (document.getElementById("ioskeep-settings")) return;
  const supported = isIOS(navigator);
  addSettingsPanel(supported);
  if (!supported) return;

  const button = addButton();
  const keepalive = createKeepalive({
    audio: createSilentAudio(),
    isEnabled: () => getSettings().enabled,
    lingerMs: () => getSettings().lingerSeconds * 1000,
    onChange: (state) => draw(button, state),
  });
  keepalive.sync();

  // Capture, so a control that swallows its own click still unlocks the audio. SillyTavern
  // also clicks things from code while it loads, and iOS would refuse those.
  const onGesture = (event) => {
    if (event.isTrusted) keepalive.unlock();
  };
  for (const type of ["touchend", "click", "keydown"]) {
    document.addEventListener(type, onGesture, { capture: true, passive: true });
  }

  button.addEventListener("click", () => {
    // This tap is already unlocking the audio, so it must not switch it off as well.
    if (keepalive.state() === "locked") return;
    const enabled = !getSettings().enabled;
    updateSettings({ enabled });
    keepalive.unlock();
    keepalive.sync();
    toastr.info(enabled ? "Replies are protected." : "Reply protection is off.", NAME);
  });

  // SillyTavern sets this flag around every real generation: group, quiet and /genraw too.
  const readFlag = () => keepalive.setGenerating(document.body.dataset.generating === "true");
  new MutationObserver(readFlag).observe(document.body, { attributeFilter: ["data-generating"] });
  readFlag();

  // This comes before the flag, and other extensions can hold it up in between. Slash
  // commands fire it without ever generating, so it only buys one buffer.
  const { eventSource, eventTypes } = SillyTavern.getContext();
  eventSource.on(eventTypes.GENERATION_STARTED, (_type, _options, dryRun) => {
    if (!dryRun) keepalive.expect();
  });

  document.addEventListener("visibilitychange", () => keepalive.sync());
}

export function onClean() {
  const { extensionSettings, saveSettingsDebounced } = SillyTavern.getContext();
  delete extensionSettings[SETTINGS_KEY];
  saveSettingsDebounced();
}
