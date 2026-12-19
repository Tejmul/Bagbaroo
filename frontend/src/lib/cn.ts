import { clsx, type ClassValue } from "clsx";
import { extendTailwindMerge } from "tailwind-merge";

const merge = extendTailwindMerge({
  extend: {
    theme: {
      text: ["caption", "small", "body", "lead", "h3", "h2", "h1", "hero", "poster"],
      radius: ["control", "card", "pill"],
    },
  },
});

export const cn = (...classes: ClassValue[]) => merge(clsx(classes));
