"use client";

import type Lenis from "lenis";
import { useSyncExternalStore } from "react";

/* ---------- Lenis instance ---------- */
let lenis: Lenis | null = null;
export const setLenis = (instance: Lenis | null) => {
  lenis = instance;
};
export const getLenis = () => lenis;

/* ---------- Page ready signal ----------
 * false while the preloader or a page transition covers the screen,
 * true once the page is revealed. Intro animations wait for it.
 */
let ready = false;
const subscribers = new Set<() => void>();
const subscribe = (cb: () => void) => {
  subscribers.add(cb);
  return () => {
    subscribers.delete(cb);
  };
};
export const getPageReady = () => ready;
export const setPageReady = (value: boolean) => {
  if (ready === value) return;
  ready = value;
  subscribers.forEach((cb) => cb());
};
export function usePageReady() {
  return useSyncExternalStore(subscribe, getPageReady, () => false);
}

/* ---------- Shared mutable state for WebGL (read inside useFrame) ----------
 * Hero.tsx owns the choreography (GSAP writes these), HeroCanvas only reads them.
 *   progress · scroll progress through the hero, 0 → 1
 *   reveal   · portrait "compile" intro, 0 → 1
 *   sun      · sun rise, 0 → 1
 *   rings    · orbit rings spin-in, 0 → 1
 */
export const heroState = { progress: 0, reveal: 0, sun: 0, rings: 0 };
export const resetHeroIntro = () => {
  heroState.reveal = 0;
  heroState.sun = 0;
  heroState.rings = 0;
};

/** Written by the hero scene when the pointer is over the portrait silhouette; read by the cursor. */
export const cursorBus = { lens: false };
