"use client";

import { AuthBanner } from "@components/auth/AuthBanner";
import { AuthField, AuthInput } from "@components/auth/AuthField";
import { loginSchema } from "@components/auth/schemas";
import { useAuthForm } from "@components/auth/useAuthForm";
import { Button } from "@components/legacyUi/Button";
import { Pending } from "@components/legacyUi/Pending";
import { postJson, readApiError, statusOf } from "@lib/api";
import { ROUTES } from "@lib/routes";
import { AUTH_TEXT } from "@text/auth";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";

import type { LoginValues } from "@components/auth/schemas";

const t = AUTH_TEXT.login;

/**
 * Why this screen is being shown, when it is not simply because someone asked for it.
 *
 * Tone is part of the notice rather than of the banner call: the first two are the tail end of
 * something that went right, and `expired` is a state — the same distinction `AuthBanner`'s own
 * `ok` / `warn` already draws. Painting a session that ran out in the accent colour would file it
 * under good news.
 */
const NOTICE = {
  registered: { tone: "ok", title: t.registered },
  reset: { tone: "ok", title: t.reset },
  expired: { tone: "warn", title: t.expired },
} as const;

export type LoginNotice = keyof typeof NOTICE;

/**
 * `/login` — three outcomes, all of them explicit (§5.7).
 *
 * @param notice why you are here: a registration, a password reset, or a session that ended while
 *   you were away (IKN-44).
 * @param canRegister false once the instance is sealed, which greys the REGISTER link rather than
 *   hiding it. A missing link reads as a broken page; a dim one reads as a door that is shut.
 */
export const LoginForm = ({ notice, canRegister }: { notice?: LoginNotice; canRegister: boolean }) => {
  const router = useRouter();
  const [failure, setFailure] = useState<string | null>(null);

  const { register, handleSubmit, formState, clearOnEmpty } = useAuthForm<LoginValues>(loginSchema, {
    defaultValues: { email: "", password: "" },
  });

  const onSubmit = handleSubmit(async (values) => {
    setFailure(null);
    try {
      await postJson("/auth/login", values);
      /*
       * Straight to the logs view, the same shape as Zeus's sign-in. Not `/`: that costs an extra
       * server redirect for nothing — and it is how sign-in silently looped back to this screen in
       * production, when a mock-era `redirects()` in next.config.js still sent `/` to `/login/`.
       * No `router.refresh()` either: it refetches the *current* route, so called here it races
       * the navigation it sits next to, and nothing on `/login` needs refetching mid-departure.
       */
      router.replace(ROUTES.logs);
    } catch (error) {
      // 429 is worth its own message. "invalid credentials" on a correct password, because the
      // sixth attempt in a minute was refused, sends someone to reset a password that works.
      setFailure(statusOf(error) === 429 ? t.rateLimited : readApiError(error, t.failed));
    }
  });

  const busy = formState.isSubmitting;

  return (
    <form
      data-testid="login-form"
      noValidate
      onSubmit={onSubmit}
    >
      {notice ? (
        <AuthBanner
          data-notice={notice}
          tone={NOTICE[notice].tone}
          title={NOTICE[notice].title}
        />
      ) : null}
      {failure ? (
        <AuthBanner
          tone="error"
          title={failure}
        />
      ) : null}

      <AuthField
        data-field="email"
        data-testid="login-field"
        error={formState.errors.email?.message}
        label={AUTH_TEXT.fields.email}
      >
        <AuthInput
          aria-invalid={Boolean(formState.errors.email)}
          autoComplete="username"
          autoFocus
          data-testid="login-email"
          placeholder={AUTH_TEXT.fields.emailPlaceholder}
          type="email"
          {...register("email", { onBlur: () => clearOnEmpty("email") })}
        />
      </AuthField>

      <AuthField
        data-field="password"
        data-testid="login-field"
        error={formState.errors.password?.message}
        label={AUTH_TEXT.fields.password}
      >
        <AuthInput
          aria-invalid={Boolean(formState.errors.password)}
          autoComplete="current-password"
          data-testid="login-password"
          type="password"
          {...register("password", { onBlur: () => clearOnEmpty("password") })}
        />
      </AuthField>

      <div className="mt-1 mb-4 flex items-center gap-3.5">
        {/* Named because the label is the state: `Sign in` becomes `verifying` for the length of
            the request, so a text locator loses the button at exactly the moment a take waits on it. */}
        <Button
          data-testid="login-submit"
          disabled={busy}
          type="submit"
        >
          {busy ? <Pending>{t.submitting}</Pending> : t.submit}
        </Button>
        <span className="text-row text-chassis-text-dim">{t.or}</span>
        {/* Two names, not one with a flag. The `<a>` is the door to `/register`, which creates the
            instance's one account — so it gets a name no fuzzy match can reach — and the greyed
            `<span>` is not a control at all. A sealed instance has only `login-register-sealed`. */}
        {canRegister ? (
          <Link
            className="text-label tracking-control text-chassis-accent transition-[filter] duration-150 ease-out hover:brightness-125"
            data-testid="login-register-link"
            href={ROUTES.register}
          >
            {t.register}
          </Link>
        ) : (
          <span
            className="text-label tracking-control text-chassis-border-focus"
            data-testid="login-register-sealed"
          >
            {t.register}
          </span>
        )}
      </div>

      <div className="border-t border-chassis-border pt-3.5">
        <Link
          className="text-label tracking-control text-chassis-accent transition-colors duration-150 ease-out hover:text-chassis-text"
          data-testid="login-recover-link"
          href={ROUTES.recover}
        >
          {t.recover}
        </Link>
      </div>
    </form>
  );
};
