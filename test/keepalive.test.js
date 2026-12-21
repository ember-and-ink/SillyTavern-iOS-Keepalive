import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createKeepalive } from "../src/keepalive.js";

/** Refuses like iOS does until `allowed`. The real rules were measured on an iPad. */
class FakeAudio extends EventTarget {
  paused = true;
  error = null;
  allowed = true;
  load = vi.fn(() => {
    this.error = null;
  });

  async play() {
    if (!this.allowed) throw new DOMException("no tap", "NotAllowedError");
    this.paused = false;
    this.dispatchEvent(new Event("playing"));
  }

  pause() {
    if (this.paused) return;
    this.paused = true;
    this.dispatchEvent(new Event("pause"));
  }
}

const flush = () => vi.advanceTimersByTimeAsync(0);
const wait = (ms) => vi.advanceTimersByTimeAsync(ms);

let audio, enabled, states, keepalive;

beforeEach(() => {
  vi.useFakeTimers();
  audio = new FakeAudio();
  enabled = true;
  states = [];
  keepalive = createKeepalive({
    audio,
    isEnabled: () => enabled,
    lingerMs: () => 60_000,
    onChange: (state) => states.push(state),
  });
  keepalive.sync();
});

afterEach(() => vi.useRealTimers());

async function unlock() {
  keepalive.unlock();
  await flush();
}

describe("unlocking", () => {
  it("starts locked and never plays on load", async () => {
    await wait(5000);
    expect(keepalive.state()).toBe("locked");
    expect(audio.paused).toBe(true);
  });

  it("goes quiet again after the first tap when there is nothing to protect", async () => {
    await unlock();
    expect(keepalive.state()).toBe("ready");
    expect(audio.paused).toBe(true);
  });

  it("stays locked when iOS refuses, and works on the next tap", async () => {
    audio.allowed = false;
    await unlock();
    expect(keepalive.state()).toBe("locked");
    audio.allowed = true;
    await unlock();
    expect(keepalive.state()).toBe("ready");
  });

  it("keeps playing when the unlocking tap was Send", async () => {
    keepalive.unlock();
    keepalive.setGenerating(true);
    await flush();
    expect(keepalive.state()).toBe("active");
    expect(audio.paused).toBe(false);
  });
});

describe("generations", () => {
  beforeEach(unlock);

  it("plays through a reply of any length, then for one buffer", async () => {
    keepalive.setGenerating(true);
    await wait(10 * 60_000);
    expect(audio.paused).toBe(false);
    keepalive.setGenerating(false);
    await wait(59_000);
    expect(audio.paused).toBe(false);
    await wait(1_000);
    expect(audio.paused).toBe(true);
    expect(keepalive.state()).toBe("ready");
  });

  it("does not let the last reply's buffer end during a new one", async () => {
    keepalive.setGenerating(true);
    keepalive.setGenerating(false);
    await wait(50_000);
    keepalive.setGenerating(true);
    await wait(60_000);
    expect(audio.paused).toBe(false);
  });

  it("stops by itself when an expected generation never comes", async () => {
    keepalive.expect();
    await flush();
    expect(audio.paused).toBe(false);
    await wait(60_000);
    expect(audio.paused).toBe(true);
  });
});

describe("interruptions", () => {
  beforeEach(async () => {
    await unlock();
    keepalive.setGenerating(true);
    await flush();
  });

  it("restarts a second after something else pauses it", async () => {
    audio.pause();
    expect(keepalive.state()).toBe("paused");
    await wait(1_000);
    expect(keepalive.state()).toBe("active");
  });

  it("keeps trying through refusals, without needing a tap", async () => {
    audio.allowed = false;
    audio.pause();
    await wait(5_000);
    expect(audio.paused).toBe(true);
    audio.allowed = true;
    await wait(1_000);
    expect(keepalive.state()).toBe("active");
  });

  it("reloads a failed player", async () => {
    audio.paused = true;
    audio.error = { code: 3 };
    audio.dispatchEvent(new Event("error"));
    await wait(1_000);
    expect(audio.load).toHaveBeenCalledOnce();
    expect(keepalive.state()).toBe("active");
  });

  it("does not restart once switched off", async () => {
    enabled = false;
    keepalive.sync();
    await wait(5_000);
    expect(audio.paused).toBe(true);
    expect(keepalive.state()).toBe("off");
  });

  it("picks a running generation back up when switched on", async () => {
    enabled = false;
    keepalive.sync();
    enabled = true;
    keepalive.sync();
    await flush();
    expect(keepalive.state()).toBe("active");
  });
});
