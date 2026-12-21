// A silent WAV built in memory: nothing to download, so nothing to stall or fail.

const SAMPLE_RATE = 8000;
const HEADER_BYTES = 44;

/**
 * 8-bit mono PCM. 128 is the midpoint of unsigned 8-bit audio, so it is true silence.
 *
 * @param {number} seconds
 * @returns {Uint8Array<ArrayBuffer>}
 */
export function silentWav(seconds) {
  const samples = Math.round(seconds * SAMPLE_RATE);
  const bytes = new Uint8Array(HEADER_BYTES + samples).fill(128);
  const view = new DataView(bytes.buffer);
  const text = (offset, value) => {
    for (let i = 0; i < value.length; i++) bytes[offset + i] = value.charCodeAt(i);
  };
  text(0, "RIFF");
  view.setUint32(4, bytes.length - 8, true);
  text(8, "WAVEfmt ");
  view.setUint32(16, 16, true); // fmt chunk size
  view.setUint16(20, 1, true); // PCM
  view.setUint16(22, 1, true); // mono
  view.setUint32(24, SAMPLE_RATE, true);
  view.setUint32(28, SAMPLE_RATE, true); // bytes per second
  view.setUint16(32, 1, true); // bytes per sample
  view.setUint16(34, 8, true); // bits per sample
  text(36, "data");
  view.setUint32(40, samples, true);
  return bytes;
}

/** Never mute it or turn it down: iOS only protects a page whose audio could be heard. */
export function createSilentAudio() {
  const audio = document.createElement("audio");
  audio.loop = true;
  audio.preload = "auto";
  audio.src = URL.createObjectURL(new Blob([silentWav(30)], { type: "audio/wav" }));
  return audio;
}
