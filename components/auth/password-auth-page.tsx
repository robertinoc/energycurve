import Link from "next/link"
import { ArrowRight, LockKeyhole } from "lucide-react"

import { EnergyCurveLogo } from "@/components/brand/energycurve-logo"
import { PasswordPolicyField } from "@/components/auth/password-policy-field"
import { DocumentLang } from "@/components/layout/document-lang"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Separator } from "@/components/ui/separator"
import { PASSWORD_MIN_LENGTH } from "@/lib/auth/password-policy"
import { AUTH_PAGE_COPY, getAuthAlertCopy } from "@/lib/content/auth-copy"
import type { SiteLocale } from "@/lib/content/site-copy"

interface PasswordAuthPageProps {
  mode: "login" | "signup"
  returnTo: string
  errorCode?: string
  loggedOut?: boolean
  resetSuccess?: boolean
  locale: SiteLocale
  /**
   * Minimum length to quote in the copy. Defaults to the mirrored policy
   * constant; a rejection that carried WorkOS's own number overrides it, so
   * the message stays right even if the dashboard policy moves.
   */
  passwordMinLength?: number
  action: (formData: FormData) => Promise<void>
}

export function PasswordAuthPage({
  mode,
  returnTo,
  errorCode,
  loggedOut = false,
  resetSuccess = false,
  locale,
  passwordMinLength = PASSWORD_MIN_LENGTH,
  action,
}: PasswordAuthPageProps) {
  const isSignup = mode === "signup"
  const alertCopy = getAuthAlertCopy({
    errorCode,
    locale,
    minLength: passwordMinLength,
    loggedOut,
    resetSuccess,
  })
  // One branch, taken once: every string below reads off `modeCopy`, so the
  // two modes cannot drift apart the way two parallel ternaries would.
  const copy = AUTH_PAGE_COPY
  const modeCopy = isSignup ? copy.signup : copy.login
  const googleHref = `/auth/social/google?mode=${mode}&returnTo=${encodeURIComponent(returnTo)}`
  // Google sign-in is gated behind a flag: the WorkOS Google connection must
  // be configured in the target environment first, otherwise the authorize
  // redirect 404s. Flip NEXT_PUBLIC_GOOGLE_AUTH_ENABLED to "true" once the
  // Production Google OAuth connection is set up in WorkOS.
  const googleAuthEnabled =
    process.env.NEXT_PUBLIC_GOOGLE_AUTH_ENABLED === "true"
  const crossLinkHref = isSignup
    ? `/login?returnTo=${encodeURIComponent(returnTo)}`
    : `/signup?returnTo=${encodeURIComponent(returnTo)}`

  return (
    <main className="relative min-h-screen overflow-hidden bg-[#08050F] px-6 py-10 text-white">
      {/* Login and signup take their language from the cookie (banco B0212.3). */}
      <DocumentLang locale={locale} />
      <div aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden">
        <div className="absolute left-[-6rem] top-[-4rem] h-72 w-72 rounded-full bg-[#A24DE0]/24 blur-3xl" />
        <div className="absolute right-[-4rem] top-16 h-80 w-80 rounded-full bg-[#22D3EE]/16 blur-3xl" />
        <div className="absolute inset-0 bg-[linear-gradient(rgba(255,255,255,0.03)_1px,transparent_1px),linear-gradient(90deg,rgba(255,255,255,0.03)_1px,transparent_1px)] bg-[size:68px_68px] opacity-20" />
      </div>

      <div className="relative mx-auto flex min-h-[calc(100vh-5rem)] w-full max-w-xl items-center">
        <section className="w-full space-y-6">
          <EnergyCurveLogo
            tone="light"
            size="lg"
            kind="horizontal"
            caption={copy.logoCaption[locale]}
          />

          <div className="space-y-3">
            <h1 className="max-w-2xl text-4xl font-semibold tracking-tight text-white sm:text-5xl">
              {modeCopy.title[locale]}
            </h1>
            <p className="max-w-xl text-base leading-7 text-white/68 sm:text-lg">
              {modeCopy.lead[locale]}
              <Link
                href={crossLinkHref}
                className="text-white underline decoration-white/24 underline-offset-4 transition hover:text-[#7DE6F7]"
              >
                {modeCopy.leadLink[locale]}
              </Link>
              .
            </p>
          </div>

          <form
            action={action}
            className="space-y-5 rounded-[28px] border border-white/10 bg-white/[0.05] p-6 shadow-[0_20px_60px_rgba(0,0,0,0.35)] backdrop-blur"
          >
            <input type="hidden" name="returnTo" value={returnTo} />

            {alertCopy ? (
              <Alert className="border-white/10 bg-black/25 text-white">
                <LockKeyhole className="size-4 text-white/70" />
                <AlertTitle>{alertCopy.title}</AlertTitle>
                <AlertDescription className="text-white/62">
                  {alertCopy.description}
                </AlertDescription>
              </Alert>
            ) : null}

            {googleAuthEnabled ? (
              <>
                <a
                  href={googleHref}
                  className="flex h-11 items-center justify-center gap-3 rounded-2xl border border-white/12 bg-white/[0.04] px-4 text-sm font-medium text-white transition hover:-translate-y-0.5 hover:border-white/20 hover:bg-white/[0.07] hover:shadow-[0_14px_34px_rgba(0,0,0,0.24),0_0_24px_rgba(34,211,238,0.08)]"
                >
                  <GoogleMark />
                  {copy.google[locale]}
                </a>

                <div className="flex items-center gap-3 text-xs uppercase tracking-[0.18em] text-white/32">
                  <Separator className="flex-1 bg-white/10" />
                  <span>{copy.emailPasswordDivider[locale]}</span>
                  <Separator className="flex-1 bg-white/10" />
                </div>
              </>
            ) : null}

            <div className="space-y-2">
              <Label htmlFor={`${mode}-email`} className="text-white/82">
                {copy.emailLabel[locale]}
              </Label>
              <Input
                id={`${mode}-email`}
                name="email"
                type="email"
                required
                autoComplete="email"
                className="h-11 px-3.5"
                placeholder="you@example.com"
              />
            </div>

            {isSignup ? (
              <PasswordPolicyField
                id="signup-password"
                name="password"
                label={copy.passwordLabel[locale]}
                placeholder={copy.newPasswordPlaceholder[locale]}
                locale={locale}
                minLength={passwordMinLength}
              />
            ) : (
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <Label htmlFor="login-password" className="text-white/82">
                    {copy.passwordLabel[locale]}
                  </Label>
                  <Link
                    href="/forgot-password"
                    className="text-xs text-white/48 underline-offset-4 transition hover:text-white hover:underline"
                  >
                    {copy.forgotPassword[locale]}
                  </Link>
                </div>
                <Input
                  id="login-password"
                  name="password"
                  type="password"
                  required
                  autoComplete="current-password"
                  className="h-11 px-3.5"
                  placeholder={copy.passwordPlaceholder[locale]}
                />
              </div>
            )}

            {isSignup ? (
              <div className="space-y-2">
                <Label htmlFor="signup-confirm-password" className="text-white/82">
                  {copy.confirmPasswordLabel[locale]}
                </Label>
                <Input
                  id="signup-confirm-password"
                  name="confirmPassword"
                  type="password"
                  required
                  autoComplete="new-password"
                  className="h-11 px-3.5"
                  placeholder={copy.confirmPasswordPlaceholder[locale]}
                />
              </div>
            ) : null}

            <Button
              type="submit"
              size="lg"
              className="w-full justify-between ec-gradient-bg text-white shadow-[0_8px_24px_rgba(120,60,220,0.35)]"
            >
              {modeCopy.submit[locale]}
              <ArrowRight className="size-4" />
            </Button>

            <div className="text-sm text-white/58">
              {modeCopy.footer[locale]}{" "}
              <Link
                href={
                  isSignup
                    ? `/login?returnTo=${encodeURIComponent(returnTo)}`
                    : `/signup?returnTo=${encodeURIComponent(returnTo)}`
                }
                className="text-white underline decoration-white/24 underline-offset-4 transition hover:text-[#7DE6F7]"
              >
                {modeCopy.footerLink[locale]}
              </Link>
            </div>
          </form>
        </section>
      </div>
    </main>
  )
}

function GoogleMark() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      className="size-4"
      fill="none"
    >
      <path
        d="M21.805 12.23c0-.71-.064-1.393-.182-2.05H12v3.878h5.498a4.7 4.7 0 0 1-2.036 3.083v2.558h3.296c1.93-1.777 3.047-4.396 3.047-7.469Z"
        fill="#4285F4"
      />
      <path
        d="M12 22c2.76 0 5.074-.914 6.765-2.47l-3.296-2.558c-.914.612-2.083.974-3.469.974-2.664 0-4.922-1.799-5.729-4.218H2.864v2.638A10 10 0 0 0 12 22Z"
        fill="#34A853"
      />
      <path
        d="M6.27 13.728A5.99 5.99 0 0 1 5.95 12c0-.6.108-1.18.32-1.728V7.634H2.864a10 10 0 0 0 0 8.732l3.406-2.638Z"
        fill="#FBBC05"
      />
      <path
        d="M12 6.055c1.502 0 2.85.517 3.912 1.532l2.935-2.935C17.07 2.996 14.756 2 12 2A10 10 0 0 0 2.864 7.634l3.406 2.638c.803-2.423 3.061-4.217 5.73-4.217Z"
        fill="#EA4335"
      />
    </svg>
  )
}
