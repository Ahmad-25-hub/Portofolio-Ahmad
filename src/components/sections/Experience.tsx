"use client";

import Image from "next/image";
import { useRef } from "react";
import SectionLabel from "@/components/ui/SectionLabel";
import Reveal from "@/components/ui/Reveal";
import { gsap, useGSAP } from "@/lib/gsap";
import { experience } from "@/lib/data";

type Item = { period: string; role: string; org: string; body?: string };

function Group({ title, items }: { title: string; items: Item[] }) {
  return (
    <div>
      <p className="mono mb-6 text-mute">{title}</p>
      <ul>
        {items.map((it) => (
          <li key={it.role + it.org} data-exp-row className="group relative">
            <div data-exp-line className="hairline" />
            <div className="grid grid-cols-12 gap-4 py-6 transition-colors duration-500">
              <span data-exp-fade className="mono col-span-12 text-mute sm:col-span-3">
                {it.period}
              </span>
              {/* GSAP animates this wrapper; the children keep their own CSS hover transitions. */}
              <div data-exp-fade className="col-span-12 sm:col-span-9">
                <p className="text-[clamp(1.25rem,2vw,1.75rem)] font-medium leading-tight tracking-[-0.03em] transition-transform duration-700 ease-[var(--ease-out)] group-hover:translate-x-2">
                  {it.role}
                </p>
                <p className="serif mt-1 text-[1.15rem] text-bone/70">{it.org}</p>
                {it.body && <p className="mt-3 max-w-xl text-[0.95rem] leading-relaxed text-bone/55">{it.body}</p>}
              </div>
            </div>
            <span
              aria-hidden
              className="absolute left-0 top-0 h-px w-full origin-left scale-x-0 bg-accent transition-transform duration-700 ease-[var(--ease-out)] group-hover:scale-x-100"
            />
          </li>
        ))}
      </ul>
    </div>
  );
}

export default function Experience() {
  const root = useRef<HTMLElement>(null);

  useGSAP(
    () => {
      // Stage photo: wipes open, then the picture drifts against the scroll.
      gsap
        .timeline({ scrollTrigger: { trigger: "[data-stage]", start: "top 85%", once: true } })
        .fromTo(
          "[data-stage-clip]",
          { clipPath: "inset(100% 0% 0% 0% round 6px)" },
          { clipPath: "inset(0% 0% 0% 0% round 6px)", duration: 1.6, ease: "expo.inOut" },
        )
        .from("[data-stage-meta]", { yPercent: 110, duration: 1, stagger: 0.08 }, 0.7);
      gsap.fromTo(
        "[data-stage-img]",
        { yPercent: -7 },
        {
          yPercent: 7,
          ease: "none",
          scrollTrigger: { trigger: "[data-stage]", start: "top bottom", end: "bottom top", scrub: true },
        },
      );

      gsap.utils.toArray<HTMLElement>("[data-exp-row]").forEach((row) => {
        gsap
          .timeline({ scrollTrigger: { trigger: row, start: "top 90%", once: true } })
          .from(row.querySelector("[data-exp-line]"), { scaleX: 0, duration: 1.4, ease: "expo.inOut" })
          .from(row.querySelectorAll("[data-exp-fade]"), { y: 24, opacity: 0, duration: 1, stagger: 0.08 }, 0.2);
      });
    },
    { scope: root },
  );

  return (
    <section id="experience" ref={root} className="px-gutter relative py-[clamp(5rem,10vw,9rem)]">
      <SectionLabel index="04" title="Experience" />
      <div className="mb-[clamp(3rem,6vw,5rem)] grid items-end gap-10 md:grid-cols-12">
        <Reveal as="h2" className="text-headline md:col-span-7">
          Experience <span className="serif">&amp; journey</span>
        </Reveal>

        <figure data-stage className="group md:col-span-5 md:col-start-8">
          <div
            data-stage-clip
            className="relative aspect-[4/3] overflow-hidden rounded-[6px] bg-ink-2"
            data-cursor="Beyond the code"
          >
            <div data-stage-img className="absolute -inset-y-[8%] inset-x-0">
              <Image
                src={experience.photo.src}
                alt={experience.photo.alt}
                fill
                sizes="(min-width: 768px) 40vw, 100vw"
                className="object-cover grayscale transition-[filter,transform] duration-1000 ease-[var(--ease-out)] group-hover:scale-[1.04] group-hover:grayscale-0"
                style={{ objectPosition: "28% 55%" }}
              />
            </div>
            <div
              aria-hidden
              className="pointer-events-none absolute inset-0 bg-[linear-gradient(180deg,transparent_55%,rgba(10,10,11,0.75))]"
            />
            <span className="mono absolute left-3 top-3 flex items-center gap-2 rounded-full bg-ink/50 px-2.5 py-1 text-bone backdrop-blur-md">
              <span className="size-1.5 animate-pulse rounded-full bg-accent" /> On stage
            </span>
          </div>
          <figcaption className="mono mt-3 flex justify-between gap-4 text-mute">
            <span className="overflow-hidden">
              <span data-stage-meta className="block">
                {experience.photo.caption}
              </span>
            </span>
            <span className="overflow-hidden">
              <span data-stage-meta className="block">
                {experience.photo.date}
              </span>
            </span>
          </figcaption>
        </figure>
      </div>
      <div className="grid gap-16 lg:grid-cols-2 lg:gap-12">
        <Group title="Work & Education" items={experience.work} />
        <Group title="Community & Organizations" items={experience.community} />
      </div>
    </section>
  );
}
