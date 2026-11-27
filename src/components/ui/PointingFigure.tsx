"use client";

import Image from "next/image";
import { useEffect, useRef } from "react";
import { gsap, useGSAP } from "@/lib/gsap";

const SRC = "/images/foto_Ahmad_2.png";
/** Source image is 408 × 612 with wide transparent margins: show x 20–80 %, head to hips. */
const CROP = { x0: 0.2, w: 0.6, h: 430 / 612 };
/** The pointing fingertip, as fractions of the source image. */
const TIP = { x: 0.345, y: 0.252 };

/**
 * Ahmad pointing at the visitor: a graded cut-out that rises into view with the
 * footer and turns in 3D to follow the cursor, with a target pulsing on the fingertip.
 */
export default function PointingFigure() {
  const root = useRef<HTMLElement>(null);
  const tilt = useRef<HTMLDivElement>(null);

  useGSAP(
    () => {
      gsap.fromTo(
        "[data-pf-body]",
        { yPercent: 32 },
        {
          yPercent: 0,
          ease: "none",
          scrollTrigger: { trigger: root.current, start: "top bottom", end: "bottom 90%", scrub: true },
        },
      );
      gsap.from("[data-pf-tag]", {
        scale: 0,
        opacity: 0,
        duration: 1.1,
        ease: "back.out(2.2)",
        scrollTrigger: { trigger: root.current, start: "top 60%", once: true },
      });
    },
    { scope: root },
  );

  useEffect(() => {
    const el = tilt.current;
    if (!el || !window.matchMedia("(hover: hover) and (pointer: fine)").matches) return;
    const rx = gsap.quickTo(el, "rotationX", { duration: 1.1, ease: "power3" });
    const ry = gsap.quickTo(el, "rotationY", { duration: 1.1, ease: "power3" });
    const move = (e: PointerEvent) => {
      const r = el.getBoundingClientRect();
      if (r.bottom < 0 || r.top > window.innerHeight) return;
      const x = (e.clientX - (r.left + r.width / 2)) / window.innerWidth;
      const y = (e.clientY - (r.top + r.height / 2)) / window.innerHeight;
      ry(gsap.utils.clamp(-16, 16, x * 30));
      rx(gsap.utils.clamp(-10, 10, -y * 20));
    };
    window.addEventListener("pointermove", move, { passive: true });
    return () => window.removeEventListener("pointermove", move);
  }, []);

  return (
    <figure ref={root} className="group relative mx-auto w-full max-w-[19rem] md:mr-0 lg:max-w-[22rem] [perspective:1100px]">
      <div ref={tilt} className="relative [transform-style:preserve-3d]">
        <div
          className="pf-clip relative overflow-hidden"
          style={{ aspectRatio: `${Math.round(408 * CROP.w)} / ${Math.round(612 * CROP.h)}` }}
        >
          <div
            data-pf-body
            className="absolute top-0"
            style={{ left: `${(-CROP.x0 / CROP.w) * 100}%`, width: `${100 / CROP.w}%` }}
          >
            <Image
              src={SRC}
              alt="Ahmad pointing at you"
              width={408}
              height={612}
              sizes="(min-width: 1024px) 37rem, (min-width: 768px) 32rem, 130vw"
              className="pf-photo h-auto w-full"
            />
          </div>
        </div>

        <span
          data-pf-tag
          aria-hidden
          className="absolute"
          style={{
            left: `${((TIP.x - CROP.x0) / CROP.w) * 100}%`,
            top: `${(TIP.y / CROP.h) * 100}%`,
            transform: "translateZ(48px)",
          }}
        >
          <span className="pf-target" />
          <span className="serif absolute bottom-7 right-5 whitespace-nowrap text-[clamp(1.25rem,1.8vw,1.6rem)] leading-none text-bone">
            yes, <span className="text-accent">you</span>.
          </span>
        </span>
      </div>
    </figure>
  );
}
