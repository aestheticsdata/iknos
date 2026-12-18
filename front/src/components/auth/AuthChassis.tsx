import { AUTH_PAGE } from "@components/auth/interfaces/authTypes";
import { ROUTES } from "@lib/routes";
import { AUTH_TEXT } from "@text/auth";
import { Check } from "lucide-react";
import Link from "next/link";

import type { AuthChassisProps, AuthPage } from "@components/auth/interfaces/authTypes";

const COPY: Record<AuthPage, { kicker: string; title: string }> = {
  [AUTH_PAGE.login]: AUTH_TEXT.login,
  [AUTH_PAGE.register]: AUTH_TEXT.register,
  [AUTH_PAGE.recover]: AUTH_TEXT.recover,
  [AUTH_PAGE.about]: AUTH_TEXT.about,
};

/**
 * The shell all four auth screens share (IKN-137, `14-login.png`): the form card on the left —
 * mark and wordmark, title, the form, the about link and the security posture — and a preview panel
 * on the right from 1024 px. The panel shows what Iknos does as feature chips only: live fleet
 * numbers to an anonymous visitor would need a public endpoint, which is a product decision not
 * taken. A server component; only the form inside is client code.
 */
export const AuthChassis = ({ page, children }: AuthChassisProps) => {
  const { title } = COPY[page];
  const onAbout = page === AUTH_PAGE.about;

  return (
    <main
      className="grid min-h-dvh bg-ink-950 lg:grid-cols-2"
      data-page={page}
      data-testid="auth-chassis"
    >
      <section className="flex flex-col justify-center px-6 py-10">
        <div className="mx-auto flex w-full max-w-sm flex-col gap-6">
          <div className="flex items-center gap-2.5">
            {/* biome-ignore lint/performance/noImgElement: a 28 px SVG mark, nothing for next/image to optimise. */}
            <img
              src="/icons/favicon-dark.svg"
              alt=""
              width={28}
              height={28}
              className="size-7"
            />
            <span className="font-display text-lg font-bold tracking-widest text-slate-200">{AUTH_TEXT.brand}</span>
          </div>

          <h1
            className="font-display text-3xl font-semibold text-slate-50 first-letter:uppercase"
            data-testid="auth-title"
          >
            {title}
          </h1>

          <div className="rounded-xl border border-ink-800 bg-ink-900 p-5 shadow-lg shadow-black/20">{children}</div>

          <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
            <Link
              className="text-xs text-cyan-400 underline-offset-2 transition-colors duration-150 ease-out hover:underline"
              data-testid="auth-about-link"
              href={onAbout ? ROUTES.login : ROUTES.about}
            >
              {onAbout ? AUTH_TEXT.aboutBack : AUTH_TEXT.aboutLink}
            </Link>
            <span className="font-mono text-micro text-slate-600">{AUTH_TEXT.posture}</span>
          </div>
        </div>
      </section>

      <aside
        aria-hidden="true"
        className="relative hidden overflow-hidden border-l border-ink-800 bg-ink-900 lg:flex lg:flex-col lg:justify-center lg:px-14"
      >
        <div className="absolute inset-0 bg-radial-[at_70%_30%] from-cyan-500/10 to-transparent to-60%" />
        <div className="relative flex max-w-md flex-col gap-5">
          <h2 className="font-display text-2xl font-semibold text-slate-50">{AUTH_TEXT.previewTitle}</h2>
          <p className="text-sm text-slate-400">{AUTH_TEXT.previewBody}</p>
          <ul className="flex flex-wrap gap-2">
            {AUTH_TEXT.features.map((feature) => (
              <li
                key={feature}
                className="flex items-center gap-1.5 rounded-full border border-ink-800 bg-ink-950 px-3 py-1 text-xs text-slate-300"
              >
                <Check
                  aria-hidden="true"
                  className="size-3 text-cyan-400"
                />
                {feature}
              </li>
            ))}
          </ul>
          <p className="text-xs text-slate-500">{AUTH_TEXT.tagline}</p>
        </div>
      </aside>
    </main>
  );
};
