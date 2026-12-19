import Image from "next/image";
import { cn } from "@/lib/cn";

/**
 * Catalogue photos arrive as compressed WebP from the file host, so they are not processed again here.
 * The space is kept and tinted while a picture loads, and pictures further down the page load when they come near.
 */
export function Photo({
  src,
  alt,
  className,
  priority = false,
  width = 1200,
  height = 800,
}: {
  src: string | null;
  alt: string;
  className?: string;
  priority?: boolean;
  width?: number;
  height?: number;
}) {
  if (!src) return <div aria-hidden className={cn("bg-brand-tint", className)} />;
  return (
    <Image
      src={src}
      alt={alt}
      width={width}
      height={height}
      unoptimized
      preload={priority}
      decoding="async"
      className={cn("bg-brand-tint object-cover", className)}
    />
  );
}
