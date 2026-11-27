"use client";

import dynamic from "next/dynamic";
import Image from "next/image";
import { useRef } from "react";
import TransitionLink from "@/components/ui/TransitionLink";
import BrowserFrame from "@/components/ui/BrowserFrame";
import SectionLabel from "@/components/ui/SectionLabel";
import Reveal from "@/components/ui/Reveal";
import { gsap, useGSAP } from "@/lib/gsap";
import { projects, type Project } from "@/lib/data";

const ShaderCanvas = dynamic(() => import("@/components/three/ShaderCanvas"), { ssr: false });

const pad = (n: number) => String(n).padStart(2, "0");

function rgba(hex: string, a: number) {
  const n = parseInt(hex.replace("#", ""), 16);
  return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${a})`;
}

/** The product in a browser window. Projects without a screenshot get their generative cover. */
function ProjectFrame({ project }: { project: Project }) {
  const shot = project.image;
  return (
    <BrowserFrame
      label={shot?.label ?? `${project.title.toLowerCase()} / case-study`}
      className="transition-transform duration-700 ease-[var(--ease-out)] group-hover:-translate-y-2"
    >
      {shot ? (
        <div data-shot className="absolute inset-y-0 -left-[5%] -right-[5%]">
          <Image
            src={shot.src}
            alt={shot.alt}
            fill
            loading="eager"
            sizes="(min-width: 1024px) 46vw, 92vw"
            className="object-cover transition-transform duration-[1.4s] ease-[var(--ease-out)] group-hover:scale-[1.035]"
            style={{ objectPosition: shot.position ?? "50% 0%" }}
          />
        </div>
      ) : (
        <div className="absolute inset-0">
          <ShaderCanvas colors={project.colors} seed={2.3} className="absolute inset-0" />
          <div className="absolute inset-0 grid place-items-center">
            <span className="serif text-[clamp(3rem,7vw,7rem)] leading-none text-bone mix-blend-overlay">
              {project.title}
            </span>
          </div>
        </div>
      )}
    </BrowserFrame>
  );
}

function ProjectCard({ project, index }: { project: Project; index: number }) {
  const p = project;
  return (
    <article data-card className="relative shrink-0 lg:w-[min(80vw,74rem)]">
      <TransitionLink
        href={`/work/${p.slug}`}
        transitionLabel={p.title}
        data-cursor="View project"
        className="group relative grid overflow-hidden rounded-[10px] border border-line lg:h-[min(74svh,46rem)] lg:grid-cols-12"
        style={{
          background: `radial-gradient(110% 80% at 0% 0%, ${rgba(p.colors[0], 0.26)}, transparent 60%), radial-gradient(70% 70% at 100% 100%, ${rgba(p.colors[1], 0.08)}, transparent 70%), ${p.colors[2]}`,
        }}
      >
        {/* Media, tilted in 3D as it travels across the screen */}
        <div className="relative flex items-center p-4 sm:p-8 lg:col-span-7 lg:p-10 [perspective:1600px]">
          <div data-tilt className="w-full [transform-style:preserve-3d]">
            <ProjectFrame project={p} />
          </div>
        </div>

        {/* Info */}
        <div className="relative flex flex-col gap-8 border-t border-line p-5 sm:p-8 lg:col-span-5 lg:justify-between lg:border-l lg:border-t-0 lg:p-10">
          <div className="mono flex items-center justify-between text-mute">
            <span>
              <span style={{ color: p.colors[1] }}>{pad(index + 1)}</span> / {pad(projects.length)}
            </span>
            <span>{p.year}</span>
          </div>

          <div>
            <p className="mono mb-4 text-mute">{p.category}</p>
            <h3
              data-card-title
              className="origin-left text-[clamp(2.6rem,4.3vw,4.75rem)] font-medium leading-[0.9] tracking-[-0.055em] transition-transform duration-700 ease-[var(--ease-out)] group-hover:translate-x-2"
            >
              {p.title}
            </h3>
            <p className="serif mt-3 text-[clamp(1.2rem,1.6vw,1.55rem)] leading-tight text-bone/80">{p.tagline}</p>
            {p.award && (
              <p className="mono mt-5 inline-flex items-center gap-2 rounded-full border border-accent/40 bg-accent/10 px-3 py-1.5 text-accent">
                <span aria-hidden>✦</span> {p.award}
              </p>
            )}
          </div>

          <dl className="grid grid-cols-2 gap-4">
            {p.metrics.map((m) => (
              <div key={m.label} className="flex flex-col-reverse border-t border-line pt-3">
                <dt className="mono mt-2 text-mute">{m.label}</dt>
                <dd className="text-[clamp(2rem,3vw,3rem)] font-medium leading-none tracking-[-0.05em]">{m.value}</dd>
              </div>
            ))}
          </dl>

          <div className="flex items-end justify-between gap-4">
            <ul className="flex flex-wrap gap-1.5" aria-label="Stack">
              {p.stack.slice(0, 4).map((s) => (
                <li key={s} className="mono rounded-full border border-line px-2.5 py-1 text-bone/70">
                  {s}
                </li>
              ))}
            </ul>
            <span
              aria-hidden
              className="grid size-12 shrink-0 place-items-center rounded-full border border-line text-bone transition-colors duration-500 group-hover:border-accent group-hover:bg-accent group-hover:text-ink"
            >
              <svg viewBox="0 0 24 24" fill="none" className="size-5 -rotate-45 transition-transform duration-500 group-hover:rotate-0">
                <path d="M5 12h14M13 6l6 6-6 6" stroke="currentColor" strokeWidth="1.5" />
              </svg>
            </span>
          </div>
        </div>
      </TransitionLink>
    </article>
  );
}

/**
 * Selected work.
 * Desktop: the section pins and the cards travel sideways; each browser frame swings
 * through a coverflow arc while the screenshot inside drifts the other way.
 * Smaller screens: a plain vertical stack.
 */
export default function Work() {
  const root = useRef<HTMLElement>(null);
  const pin = useRef<HTMLDivElement>(null);
  const track = useRef<HTMLDivElement>(null);
  const bar = useRef<HTMLSpanElement>(null);
  const counter = useRef<HTMLSpanElement>(null);

  useGSAP(
    () => {
      const mm = gsap.matchMedia();

      mm.add("(min-width: 1024px)", () => {
        const trackEl = track.current!;
        const titles = trackEl.querySelectorAll("[data-card-title]");
        const skew = { v: 0 };
        const distance = () => Math.max(0, trackEl.scrollWidth - window.innerWidth);

        const travel = gsap.to(trackEl, {
          x: () => -distance(),
          ease: "none",
          scrollTrigger: {
            trigger: pin.current,
            start: "top top",
            end: () => `+=${distance()}`,
            pin: true,
            scrub: true,
            invalidateOnRefresh: true,
            onUpdate: (self) => {
              if (bar.current) bar.current.style.transform = `scaleX(${self.progress})`;
              if (counter.current) {
                const i = Math.min(projects.length, Math.floor(self.progress * projects.length) + 1);
                counter.current.textContent = `${pad(i)} / ${pad(projects.length)}`;
              }
              // Titles lean into fast scrolling, then settle back upright.
              const apply = () => gsap.set(titles, { skewX: skew.v });
              gsap.to(skew, {
                v: gsap.utils.clamp(-9, 9, self.getVelocity() / -260),
                duration: 0.35,
                ease: "power3.out",
                overwrite: true,
                onUpdate: apply,
                onComplete: () => {
                  gsap.to(skew, { v: 0, duration: 0.9, ease: "power3.out", onUpdate: apply });
                },
              });
            },
          },
        });

        gsap.utils.toArray<HTMLElement>("[data-card]").forEach((card) => {
          const tilt = card.querySelector("[data-tilt]");
          const shot = card.querySelector("[data-shot]");
          const st = { trigger: card, containerAnimation: travel, start: "left right", end: "right left", scrub: true };
          gsap.fromTo(
            tilt,
            { rotateY: -26, rotateX: 5, z: -120 },
            { rotateY: 22, rotateX: -3, z: 0, ease: "none", scrollTrigger: st },
          );
          if (shot) gsap.fromTo(shot, { xPercent: 3.5 }, { xPercent: -3.5, ease: "none", scrollTrigger: { ...st } });
        });
      });

      mm.add("(max-width: 1023px)", () => {
        gsap.utils.toArray<HTMLElement>("[data-card]").forEach((card) => {
          gsap.from(card, {
            y: 70,
            opacity: 0,
            duration: 1.3,
            ease: "expo.out",
            scrollTrigger: { trigger: card, start: "top 90%", once: true },
          });
        });
      });

      return () => mm.revert();
    },
    { scope: root },
  );

  return (
    <section id="work" ref={root} className="relative py-[clamp(5rem,10vw,9rem)] lg:pb-0">
      <div className="px-gutter">
        <SectionLabel index="02" title="Selected work" />

        <div className="mb-[clamp(3rem,6vw,5rem)] grid items-end gap-8 md:grid-cols-12">
          <Reveal as="h2" className="text-headline md:col-span-8">
            Selected <span className="serif">work</span>
          </Reveal>
          <div className="max-w-sm md:col-span-4 md:justify-self-end">
            <p className="mono mb-3 text-accent">({pad(projects.length)}) Projects</p>
            <Reveal as="p" className="text-[1rem] leading-relaxed text-bone/60">
              A few things I have designed, built and shipped — mostly AI-integrated web applications, plus real
              websites used every day.
            </Reveal>
          </div>
        </div>
      </div>

      <div ref={pin} className="relative lg:h-[100svh] lg:overflow-hidden">
        <div
          ref={track}
          className="px-gutter flex flex-col gap-6 will-change-transform lg:h-full lg:w-max lg:flex-row lg:items-center lg:gap-[3vw] lg:pr-[10vw]"
        >
          {projects.map((p, i) => (
            <ProjectCard key={p.slug} project={p} index={i} />
          ))}

          {/* End of the line */}
          <div className="hidden shrink-0 flex-col justify-center lg:flex lg:w-[min(34vw,30rem)]">
            <p className="mono mb-6 text-mute">(That&apos;s the selection)</p>
            <p className="text-[clamp(2.4rem,3.6vw,4rem)] font-medium leading-[0.95] tracking-[-0.05em]">
              Got the <span className="serif text-accent">next one</span> in mind?
            </p>
            <TransitionLink href="/#contact" data-cursor-stick className="btn-notch mt-8 self-start text-bone">
              <span>Start a conversation</span>
              <span aria-hidden>↗</span>
            </TransitionLink>
          </div>
        </div>

        {/* Progress */}
        <div className="px-gutter pointer-events-none absolute inset-x-0 bottom-[3.5svh] hidden items-center gap-5 lg:flex">
          <span ref={counter} className="mono tabular-nums text-bone">
            01 / {pad(projects.length)}
          </span>
          <span className="relative h-px flex-1 bg-line">
            <span ref={bar} className="absolute inset-0 origin-left bg-accent" style={{ transform: "scaleX(0)" }} />
          </span>
          <span className="mono text-mute">Keep scrolling →</span>
        </div>
      </div>
    </section>
  );
}
