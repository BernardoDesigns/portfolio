# C4: password gate for /edit

cms lane. Light ceremony: unit tests and one e2e as proof, a code-only Critic, no screenshots (the sign-in form is bare HTML, site styles it later).

Overrides the build plan's Auth.js section (see `docs/cms/README.md`): no OAuth, one password.

## Scope

1. **One password, stored only as a hash.** `EDIT_PASSWORD_HASH` holds `scrypt:N:r:p:salt:hash` (Node `crypto.scrypt`, 16-byte random salt, base64url, no `$` so dotenv expansion can't mangle it). `npm run hash-password` prompts twice with hidden input and prints the env line. The password is never logged, stored or committed.
2. **Sign-in at `/edit/sign-in`.** A bare form. A right password sets `edit_session`: HMAC-SHA256 with `EDIT_SESSION_SECRET`, httpOnly, Secure, SameSite=Strict, path `/`, 12h expiry carried both in the cookie and in the signed value, so a replayed cookie dies at 12h too. Then it goes to `/edit`. Sign-out (a form on `/edit`) deletes the cookie.
3. **`proxy.ts`.** `/edit` and everything under it (except `/edit/sign-in`) redirects to `/edit/sign-in` without a valid session. `/api/edit*` answers 401 instead of a redirect, since a fetch from the editor can't use an HTML sign-in page. The `/work/:slug` 404 logic is unchanged.
4. **Re-check everywhere.** Every Server Action and every `/api/edit*` route calls `requireEditor()` (or `editorResponse()`) itself. A test reads every `"use server"` file and every edit route and fails if an exported function skips the check. Only `signIn` and `signOut` are exempt.
5. **Slow-down.** Each attempt waits a fixed 500ms, plus 1s, 2s, 4s… (max 30s) for each wrong try before it. The count of wrong tries lives in `edit_throttle`, an HMAC-signed cookie, so it works on serverless with no store. A right password clears it. Every wrong attempt, including an empty one or a broken config, gets the same text: "That password didn't work."
   - Known limit: a client that drops the cookie, or sends many tries at once with the same cookie, only pays the fixed 500ms per try. Accepted for one owner with a long password; a store-backed limit (or Vercel Firewall rate limiting on `/edit/sign-in`) can come later.
6. **Test password.** `EDIT_TEST_PASSWORD` is accepted alongside the hash only off Vercel (no `VERCEL`, no `VERCEL_ENV`) or when `VERCEL_ENV` is `development`. Previews and production never accept it, even if it's set there by mistake, and a Vercel runtime that's missing `VERCEL_ENV` refuses it too. The e2e config sets it, with a throwaway session secret; `.env.local` can set it for walks.
7. **Fail closed.** A missing or short (< 32 chars) `EDIT_SESSION_SECRET` means no session verifies and no sign-in succeeds. The server logs which variable is missing, never a value.

Known limits, accepted for one owner:

- Sessions can't be revoked one by one. Sign-out deletes the browser's cookie, but a copied cookie lives out its 12h, and a new password doesn't end old sessions. Rotating `EDIT_SESSION_SECRET` signs everyone out.
- The cookie is always Secure. That's fine on https and on `localhost`, but over plain http on a LAN IP (a phone against `next dev`) the browser drops it and sign-in loops back. Test from a phone through the tunnel instead.

Also: `GET /api/edit/session` returns the session's expiry (for the editor to warn before 12h), and `/edit` pages are `noindex`.

## Tests

- `lib/auth/__tests__/`: hashing and verify, the test password per `VERCEL_ENV`, session and throttle tokens (tamper, expiry, wrong secret, purpose mix-up), the delay ladder, the sign-in and sign-out actions (cookie flags, same error text, throttle count), and the re-check rule.
- `lib/__tests__/proxy.test.ts`: matcher and behaviour for `/edit`, `/edit/sign-in`, `/api/edit*`, plus the existing `/work` cases.
- `e2e/gate/`: signed out is redirected, a wrong password is slowed, the right one gets in, sign-out gets out. Run with `npm run e2e:gate` (builds and starts on port 3200).

## Out of scope

The editor itself, Draft Mode, uploads. Styling the sign-in form (site).

## Size

Estimate about 260 counted lines × 1.0. Tests, the spec and e2e don't count. Hard stop 320. Actual: 354, over the stop. The estimate left out the hash script (48 lines, most of it the raw-mode hidden input) and the bare `/edit` landing page with sign-out (25). The Critic's hardening (test password refused on a Vercel runtime missing `VERCEL_ENV`, NFC) added about 10. `.env.example` (+10, all comments) counts as docs.

CI: `e2e:gate` runs in its own workflow, `.github/workflows/gate-e2e.yml`, so the installer-owned `checks.yml` stays untouched. It reads `EDIT_TEST_PASSWORD` from the repo secret of that name and falls back to the config's throwaway when the secret is unset.
