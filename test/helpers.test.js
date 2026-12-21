import { describe, expect, it } from "vitest";
import { isIOS } from "../src/platform.js";
import { cleanLinger } from "../src/settings.js";
import { silentWav } from "../src/silence.js";

describe("isIOS", () => {
  it.each([
    ["iPad in Safari (measured on iPadOS 27.2)", "MacIntel", 5, true],
    ["iPhone", "iPhone", 5, true],
    ["Mac", "MacIntel", 0, false],
    ["Windows with a touch screen", "Win32", 10, false],
  ])("%s", (_name, platform, maxTouchPoints, expected) => {
    expect(isIOS({ platform, maxTouchPoints })).toBe(expected);
  });
});

describe("cleanLinger", () => {
  it.each([
    ["45", 45],
    ["0", 0],
    ["", 60],
    ["abc", 60],
    [-5, 0],
    [99999, 600],
  ])("%s becomes %s", (input, expected) => expect(cleanLinger(input)).toBe(expected));
});

describe("silentWav", () => {
  it("has a header that matches its length, and only silence after it", () => {
    const wav = silentWav(2);
    const view = new DataView(wav.buffer);
    expect(wav.length).toBe(44 + 16000);
    expect(view.getUint32(4, true)).toBe(wav.length - 8);
    expect(view.getUint32(40, true)).toBe(16000);
    expect(wav.subarray(44).every((sample) => sample === 128)).toBe(true);
  });
});
