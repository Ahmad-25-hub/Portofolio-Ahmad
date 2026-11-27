"use client";

import dynamic from "next/dynamic";
import { useEffect, useRef } from "react";
import TransitionLink from "@/components/ui/TransitionLink";
import { gsap, ScrollTrigger, prefersReducedMotion, useGSAP } from "@/lib/gsap";
import { heroState, resetHeroIntro, usePageReady } from "@/lib/store";

const HeroCanvas = dynamic(() => import("@/components/three/HeroCanvas"), { ssr: false });

const NAME = "AHMAD";
/** Width-driven, but capped by height so wide, short screens keep room for everything above it. */
const NAME_SIZE = "max(5.5rem, min(29.4vw, 34rem, 47svh))";
const SEAL_TEXT = "3RD PLACE • EXASTI 2.0 • WEB APP COMPETITION • ";

/** Spinning award seal; hovering spins it up, clicking opens the winning project. */
function AwardSeal() {
  const spin = useRef<SVGSVGElement>(null);

  useGSAP(() => {
    if (!spin.current || prefersReducedMotion()) return;
    const tween = gsap.to(spin.current, { rotation: 360, duration: 16, ease: "none", repeat: -1 });
    const el = spin.current.closest("a");
    const fast = () => gsap.to(tween, { timeScale: 5, duration: 0.6, ease: "power2.out" });
    const slow = () => gsap.to(tween, { timeScale: 1, duration: 1.2, ease: "power2.out" });
    el?.addEventListener("pointerenter", fast);
    el?.addEventListener("pointerleave", slow);
    return () => {
      el?.removeEventListener("pointerenter", fast);
      el?.removeEventListener("pointerleave", slow);
    };
  });

  return (
    <TransitionLink
      href="/work/nadi"
      transitionLabel="Nadi"
      data-cursor="See the winner"
      aria-label="3rd Place at EXASTI 2.0 Web App Competition — view the Nadi project"
      className="pointer-events-auto relative grid size-[clamp(5.25rem,12.5svh,7.5rem)] shrink-0 place-items-center"
    >
      <span data-hero-seal className="absolute inset-0 grid place-items-center">
        <svg ref={spin} viewBox="0 0 120 120" className="absolute inset-0 size-full" aria-hidden>
          <defs>
            <path id="hero-seal-path" d="M60,60 m-47,0 a47,47 0 1,1 94,0 a47,47 0 1,1 -94,0" />
          </defs>
          <circle cx="60" cy="60" r="58" fill="none" stroke="rgba(236,232,225,0.14)" />
          <text className="fill-bone font-mono text-[8.6px] tracking-[0.18em]">
            <textPath href="#hero-seal-path" textLength={2 * Math.PI * 47} lengthAdjust="spacing">
              {SEAL_TEXT}
            </textPath>
          </text>
        </svg>
        <span className="relative grid size-[48%] place-items-center rounded-full bg-accent text-ink shadow-[0_0_44px_-6px_rgba(255,90,31,0.85)]">
          <span className="serif text-[clamp(1.2rem,2.6svh,1.55rem)] leading-none">
            3<sup className="text-[0.55em]">rd</sup>
          </span>
        </span>
      </span>
    </TransitionLink>
  );
}

/**
 * Three depth layers:
 *   0 · role line + giant name   (behind)
 *   1 · WebGL: planet, orbit rings, portrait   (middle)
 *   2 · editorial UI             (front)
 * The rings pass in front of and behind the portrait; the portrait stands in front of the name.
 */
export default function Hero() {
  const root = useRef<HTMLElement>(null);
  const log = useRef<HTMLSpanElement>(null);
  const bar = useRef<HTMLSpanElement>(null);
  const hint = useRef<HTMLParagraphElement>(null);
  const ready = usePageReady();

  // Scroll-linked state for the WebGL scene + parallax.
  useGSAP(
    () => {
      const st = ScrollTrigger.create({
        trigger: root.current,
        start: "top top",
        end: "bottom top",
        scrub: true,
        onUpdate: (self) => {
          heroState.progress = self.progress;
        },
      });
      gsap.to("[data-hero-back]", {
        yPercent: 22,
        ease: "none",
        scrollTrigger: { trigger: root.current, start: "top top", end: "bottom top", scrub: true },
      });
      gsap.to("[data-hero-fade-out]", {
        opacity: 0,
        y: -40,
        ease: "none",
        scrollTrigger: { trigger: root.current, start: "top top", end: "40% top", scrub: true },
      });
      return () => {
        st.kill();
        heroState.progress = 0;
      };
    },
    { scope: root },
  );

  // Leaving the page: the next visit starts from a dark, empty stage.
  useEffect(() => () => resetHeroIntro(), []);

  // Intro choreography. GSAP drives heroState; the WebGL scene reads it every frame.
  useGSAP(
    () => {
      if (!ready) return;
      const setLog = (v: number) => {
        if (bar.current) bar.current.style.transform = `scaleX(${v})`;
        if (!log.current) return;
        log.current.textContent =
          v < 1 ? `compiling ahmad.tsx — ${String(Math.round(v * 100)).padStart(3, "0")}%` : "ahmad.tsx — compiled · 0 errors";
        log.current.dataset.done = v < 1 ? "false" : "true";
        if (hint.current) hint.current.dataset.on = v < 1 ? "false" : "true";
      };

      if (prefersReducedMotion()) {
        heroState.reveal = heroState.sun = heroState.rings = 1;
        setLog(1);
        return;
      }

      const tl = gsap.timeline({ delay: 0.05 });
      tl.fromTo(heroState, { sun: 0 }, { sun: 1, duration: 2.8, ease: "none" }, 0)
        .fromTo(
          heroState,
          { reveal: 0 },
          {
            reveal: 1,
            duration: 2.5,
            ease: "power1.inOut",
            onUpdate: () => setLog(heroState.reveal),
            onComplete: () => setLog(1),
          },
          0.15,
        )
        .fromTo(heroState, { rings: 0 }, { rings: 1, duration: 2.6, ease: "none" }, 0.95)
        .from("[data-hero-char]", { yPercent: 105, duration: 1.7, stagger: 0.07, ease: "expo.out" }, 0.1)
        .from("[data-hero-in]", { yPercent: 110, duration: 1.2, stagger: 0.06 }, 0.5)
        .from("[data-hero-rule]", { scaleX: 0, duration: 1.8, ease: "expo.inOut" }, 0.3)
        .from("[data-hero-scroll-line]", { scaleY: 0, duration: 1.4, ease: "expo.inOut" }, 1)
        .from("[data-hero-seal]", { scale: 0, rotation: -140, duration: 1.8, ease: "expo.out" }, 1.3);
    },
    { dependencies: [ready], scope: root },
  );

  return (
    <section ref={root} className="relative h-[100svh] min-h-[640px] overflow-hidden">
      {/* Ambient glow */}
      <div
        aria-hidden
        className="pointer-events-none absolute left-1/2 top-[36%] size-[110vmin] -translate-x-1/2 -translate-y-1/2 rounded-full opacity-60 blur-3xl"
        style={{ background: "radial-gradient(circle, rgba(255,90,31,0.16), rgba(90,70,255,0.06) 45%, transparent 70%)" }}
      />

      {/* Layer 0 — behind the portrait. Bottom-anchored flow: scroll cue + seal, role line, rule, name.
          Stacking them (instead of pinning the middle row at a fixed height) keeps them apart on any screen shape. */}
      <div data-hero-back className="px-gutter absolute inset-x-0 bottom-0 pb-[clamp(0.5rem,1.5vw,1.25rem)]">
        <div
          data-hero-fade-out
          className="mb-[clamp(0.75rem,2.6svh,2rem)] hidden items-end justify-between gap-6 md:flex tall:hidden!"
        >
          <div className="flex items-center gap-4 pb-1">
            <span className="relative block h-16 w-px overflow-hidden bg-line">
              <span data-hero-scroll-line className="absolute inset-0 origin-top">
                <span className="absolute inset-x-0 top-0 h-1/2 animate-[scroll-cue_2.2s_var(--ease-in-out)_infinite] bg-accent" />
              </span>
            </span>
            <span className="overflow-hidden">
              <span data-hero-in className="mono block text-mute">
                Scroll
                <br />
                to explore
              </span>
            </span>
          </div>
          <AwardSeal />
        </div>

        {/* On phones the portrait covers this line, so it moves to the top layer instead. */}
        <div className="mb-3 hidden items-end justify-between gap-6 md:mb-1 md:flex tall:hidden!">
          <div className="overflow-hidden">
            <p data-hero-in className="text-[clamp(1.05rem,2.6vw,2.6rem)] font-medium leading-none tracking-[-0.04em]">
              Software Engineer
            </p>
          </div>
          <div className="overflow-hidden">
            <p data-hero-in className="text-right text-[clamp(1.05rem,2.6vw,2.6rem)] font-medium leading-none tracking-[-0.04em]">
              <span className="serif text-accent">&amp;</span> Web Developer
            </p>
          </div>
        </div>
        <div data-hero-rule className="hairline mb-2 origin-left" />
        <h1>
          <span className="sr-only">Ahmad — Software Engineer and Web Developer</span>
          <span
            aria-hidden
            className="hero-name block whitespace-nowrap text-center font-medium leading-[0.8] tracking-[-0.075em]"
            style={{ fontSize: NAME_SIZE, marginLeft: "-0.03em" }}
          >
            {NAME.split("").map((ch, i) => (
              <span key={i} className="hero-char">
                <span data-hero-char className="block">
                  <span className="hero-char-a">{ch}</span>
                  <span className="hero-char-b serif">{ch}</span>
                </span>
              </span>
            ))}
          </span>
        </h1>
      </div>

      {/* Layer 1 — WebGL */}
      <HeroCanvas />

      {/* Layer 2 — editorial UI */}
      <div data-hero-fade-out className="px-gutter pointer-events-none absolute inset-x-0 top-0 pt-24 md:pt-28">
        <div className="grid grid-cols-12 gap-4">
          <div className="col-span-12 md:col-span-4">
            <div className="overflow-hidden">
              <p data-hero-in className="mono hidden text-mute md:block tall:hidden!">
                (Portfolio)
                <br />
                Selected work 2024—26
              </p>
              <p data-hero-in className="text-[1.6rem] font-medium leading-[1.05] tracking-[-0.04em] md:hidden tall:block!">
                Software Engineer
                <br />
                <span className="serif text-accent">&amp;</span> Web Developer
              </p>
            </div>
            {/* Build log, synced to the pixel "compile" of the portrait */}
            <div className="mt-5 hidden max-w-[17rem] overflow-hidden md:block">
              <div data-hero-in>
                <p className="mono flex items-center gap-2 text-bone/70">
                  <span className="hero-log-dot size-1.5 shrink-0 rounded-full bg-accent" />
                  <span ref={log} className="hero-log tabular-nums" data-done="false">
                    compiling ahmad.tsx — 000%
                  </span>
                </p>
                <span className="mt-2 block h-px w-full bg-line">
                  <span ref={bar} className="block h-full origin-left bg-accent" style={{ transform: "scaleX(0)" }} />
                </span>
                <p ref={hint} className="hero-hint mono mt-3 text-mute" data-on="false">
                  › Click anywhere — <span className="text-bone">send a shockwave</span>
                </p>
              </div>
            </div>
          </div>

          <div className="col-span-12 md:col-span-4 md:col-start-9">
            <div className="overflow-hidden">
              <p data-hero-in className="max-w-[22rem] text-[clamp(0.95rem,1.2vw,1.12rem)] leading-snug text-bone/80">
                Computer Science student building <span className="serif text-bone">AI-integrated</span> web
                applications and production websites — from Jakarta.
              </p>
            </div>
            <div className="mt-6 hidden overflow-hidden md:block">
              <div data-hero-in className="flex flex-wrap gap-2.5">
                <TransitionLink href="/#work" data-cursor-stick className="btn-notch pointer-events-auto text-bone">
                  <span>Selected work</span>
                  <span aria-hidden>↓</span>
                </TransitionLink>
                <TransitionLink href="/#contact" data-cursor-stick className="btn-notch pointer-events-auto text-accent">
                  <span>Let&apos;s talk</span>
                  <span aria-hidden>↗</span>
                </TransitionLink>
              </div>
            </div>
          </div>
        </div>
      </div>

    </section>
  );
}
