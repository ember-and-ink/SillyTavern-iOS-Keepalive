/**
 * iPads report themselves as Macs, so SillyTavern's own isMobile() misses them. No Mac has
 * a touch screen, which is what gives an iPad away.
 *
 * @param {{platform: string, maxTouchPoints: number}} nav
 */
export function isIOS(nav) {
  return (
    /iPad|iPhone|iPod/.test(nav.platform) || (nav.platform === "MacIntel" && nav.maxTouchPoints > 1)
  );
}
