import { ArrowLeft } from "lucide-react";
import Link from "next/link";

export const BackLink = ({ href, children }: { href: string; children: string }) => (
  <Link
    href={href}
    className="-ml-2 inline-flex min-h-11 items-center gap-1.5 justify-self-start rounded-control px-2 font-semibold text-brand hover:bg-brand-tint"
  >
    <ArrowLeft className="size-5" strokeWidth={1.75} aria-hidden />
    {children}
  </Link>
);
