import Link from "next/link";
import { Wordmark } from "@/components/layout/shell";
import { BUSINESS } from "@/lib/config";

const LINKS: [string, [string, string][]][] = [
  [
    "Travellers",
    [
      ["/plan/1", "Plan a trip"],
      ["/sign-in", "Sign in"],
      ["/cancellation-policy", "Cancellation policy"],
    ],
  ],
  [
    "Company",
    [
      ["/partners/apply", "Become a partner"],
      ["/sign-in?as=partner", "Partner sign in"],
      ["/terms", "Terms"],
      ["/privacy", "Privacy"],
    ],
  ],
];

export function SiteFooter() {
  return (
    <footer className="on-dark bg-brand-deep text-surface">
      <div className="mx-auto grid max-w-[1320px] gap-10 px-5 py-14 md:grid-cols-[2fr_1fr_1fr] md:px-10 md:py-20">
        <div>
          <Wordmark href="/" className="text-surface" />
          <p className="mt-3 max-w-[36ch] text-surface/70">
            Holidays in India and abroad, planned for you by one person from start to finish.
          </p>
        </div>
        {LINKS.map(([title, links]) => (
          <nav key={title} aria-label={title}>
            <p className="eyebrow text-primary-action">{title}</p>
            <ul className="mt-3 grid">
              {links.map(([href, label]) => (
                <li key={href}>
                  <Link
                    href={href}
                    className="inline-flex min-h-11 items-center text-surface/85 underline-offset-4 hover:text-surface hover:underline"
                  >
                    {label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        ))}
      </div>
      <div className="border-t border-surface/15">
        <p className="mx-auto max-w-[1320px] px-5 py-5 text-small text-surface/60 md:px-10">{BUSINESS}</p>
      </div>
    </footer>
  );
}
