import Link from "next/link";
import { ErrorGlyph } from "../icons";

/**
 * What a locked study's address shows to someone without the password: a card in the sign-in dialog's shape, on the same
 * fingerprint, with none of the editor's pink. It never names the study: all it is given is the slug already in the
 * address, to send back with the form. No client code, so it works without JavaScript.
 */
export type PasswordPageProps = {
  /** The study asked for, as its address has it. Goes back with the form, so a right password lands on it. */
  slug: string;
  /** The last try was wrong. */
  wrong: boolean;
  /** The form's action: fields `slug` and `password`. It redirects, back here on a wrong try. */
  action: (form: FormData) => Promise<void>;
};

export const WRONG_PASSWORD = "That password didn't work.";

/** The fingerprint under a wash of the ground, as the sign-in page has it. */
const PRINT = {
  background:
    "linear-gradient(color-mix(in srgb, var(--ground) 55%, transparent), color-mix(in srgb, var(--ground) 55%, transparent)), url(/fingerprint.webp) center / cover no-repeat",
};

export function PasswordPage({ slug, wrong, action }: PasswordPageProps) {
  return (
    <main className="study-gate" style={PRINT}>
      <div className="editor-dialog">
        <form action={action}>
          <header>
            <h1>Private case study</h1>
          </header>
          <input type="hidden" name="slug" value={slug} />
          <input
            type="password"
            name="password"
            aria-label="Password"
            placeholder="Password"
            required
            autoFocus
            autoComplete="current-password"
            aria-invalid={wrong || undefined}
            aria-describedby={wrong ? "study-password-error" : undefined}
          />
          {wrong ? (
            <p id="study-password-error" role="alert" className="editor-error">
              <ErrorGlyph />
              {WRONG_PASSWORD}
            </p>
          ) : null}
          <button type="submit" className="editor-btn study-gate-open">
            <span className="editor-label">Open case study</span>
          </button>
          <Link href="/" className="editor-btn editor-line">
            <span className="editor-label">See other work</span>
          </Link>
        </form>
      </div>
    </main>
  );
}
