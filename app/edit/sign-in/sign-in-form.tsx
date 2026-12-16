"use client";

import { startTransition, useActionState } from "react";
import { SignInDialog } from "@/components/editor/SignInDialog";
import { signIn } from "@/lib/auth/actions";

/** The kit's dialog on the signIn action. Esc, the backdrop and (on touch) Cancel go back to the public page, or home.
 *  `place` names what stays behind the dialog: the kit says "this case study" unless told otherwise. */
export function SignInForm({ next, back, place }: { next: string; back: string; place?: string }) {
  const [state, action, pending] = useActionState(signIn, {});
  return (
    <SignInDialog
      place={place}
      waiting={pending}
      error={pending ? undefined : state.error}
      onSubmit={(password) => {
        const form = new FormData();
        form.set("password", password);
        form.set("next", next);
        startTransition(() => action(form));
      }}
      onClose={() => {
        // Came from that page: step back to it, so history doesn't hold it twice. Otherwise replace, so Back from
        // there doesn't reopen the dialog.
        const from = document.referrer && new URL(document.referrer);
        if (from && from.origin === location.origin && from.pathname === back) history.back();
        else location.replace(back);
      }}
    />
  );
}
