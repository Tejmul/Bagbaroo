import Image from "next/image";
import type { ReactNode } from "react";
import { Wordmark } from "@/components/layout/shell";

/** The frame around every sign-in page: half photograph, half form on a laptop; the form alone on a phone. */
export function AuthFrame({
  title,
  note,
  children,
  top,
  home = "/",
}: {
  title: string;
  note?: ReactNode;
  children: ReactNode;
  /** Above the title: the choice between traveller and trip partner. */
  top?: ReactNode;
  home?: string;
}) {
  return (
    <div className="grid min-h-dvh lg:grid-cols-2">
      <div className="on-dark relative isolate hidden overflow-hidden bg-brand-deep text-surface lg:block">
        <Image
          src="/images/hill-railway.jpg"
          alt=""
          fill
          priority
          sizes="50vw"
          className="-z-10 animate-settle object-cover"
        />
        <div
          aria-hidden
          className="absolute inset-0 -z-10 bg-linear-to-t from-brand-deep/90 via-brand-deep/20 to-brand-deep/30"
        />
        <p
          aria-hidden
          className="display-caps absolute inset-x-12 bottom-12 max-w-[12ch] animate-rise text-hero [animation-delay:200ms]"
        >
          Tell us the trip. We plan the rest.
        </p>
      </div>
      <div className="flex flex-col bg-surface">
        <header className="mx-auto w-full max-w-md px-5 pt-5">
          <Wordmark href={home} />
        </header>
        <main
          id="main"
          className="mx-auto grid w-full max-w-md flex-1 content-start gap-6 px-5 pb-16 pt-10 lg:content-center lg:pt-0"
        >
          {top}
          <div className="grid gap-2">
            <h1 className="display text-h1">{title}</h1>
            {note && <p className="text-muted">{note}</p>}
          </div>
          {children}
        </main>
      </div>
    </div>
  );
}
