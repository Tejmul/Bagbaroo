"use client";

import { useEffect, useRef, type CSSProperties, type ReactNode } from "react";

/**
 * Lets a part of the page arrive once, the first time it is scrolled into view: it rises, or a photograph is uncovered.
 * What is already on screen when the page opens is left alone, and so is everything when motion is turned down.
 */
export function Reveal({
  as: Tag = "div",
  kind = "rise",
  delay = 0,
  className,
  children,
}: {
  as?: "div" | "li" | "section";
  kind?: "rise" | "uncover";
  delay?: number;
  className?: string;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDivElement & HTMLLIElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    if (el.getBoundingClientRect().top < innerHeight * 0.9) return;
    el.dataset.reveal = "wait";
    const seen = new IntersectionObserver(
      ([entry]) => {
        if (!entry?.isIntersecting) return;
        el.dataset.reveal = "shown";
        seen.disconnect();
      },
      { rootMargin: "0px 0px -10% 0px" },
    );
    seen.observe(el);
    return () => seen.disconnect();
  }, []);
  return (
    <Tag
      ref={ref}
      data-reveal="shown"
      data-reveal-kind={kind}
      className={className}
      style={delay ? ({ "--reveal-delay": `${delay}ms` } as CSSProperties) : undefined}
    >
      {children}
    </Tag>
  );
}
