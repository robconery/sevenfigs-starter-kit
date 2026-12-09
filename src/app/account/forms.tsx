"use client";

import { useActionState } from "react";
import { authClient } from "../lib/auth-client";
import { deleteAccountAction, renameAction, type FormState } from "./actions";

function Message({ state }: { state: FormState }) {
  if (!state) return null;
  return (
    <p role={state.ok ? "status" : "alert"} className={`text-sm ${state.ok ? "text-good" : "text-bad"}`}>
      {state.message}
    </p>
  );
}

export function NameForm({ name }: { name: string }) {
  const [state, action, pending] = useActionState(renameAction, null);
  return (
    <form action={action} className="space-y-2">
      <label htmlFor="name" className="block text-sm font-medium">
        Name
      </label>
      <div className="flex gap-2">
        <input id="name" name="name" defaultValue={name} maxLength={80} placeholder="Your name" className="field" />
        <button type="submit" disabled={pending} className="btn-secondary shrink-0">
          {pending ? "Saving…" : "Save"}
        </button>
      </div>
      <Message state={state} />
    </form>
  );
}

export function SignOutButton() {
  return (
    <button
      type="button"
      className="btn-secondary"
      onClick={async () => {
        await authClient.signOut();
        window.location.assign("/");
      }}
    >
      Sign out
    </button>
  );
}

export function DeleteAccountForm({ paying }: { paying: boolean }) {
  const [state, action, pending] = useActionState(deleteAccountAction, null);
  return (
    <form action={action} className="space-y-3">
      <p className="text-sm text-ink-2">
        This removes your account and everything in it. {paying ? "Your subscription is cancelled at once. " : ""}It can&apos;t be undone.
      </p>
      <label htmlFor="confirm" className="block text-sm font-medium">
        Type <span className="font-mono">delete</span> to confirm
      </label>
      <div className="flex gap-2">
        <input id="confirm" name="confirm" autoComplete="off" className="field max-w-48" />
        <button type="submit" disabled={pending} className="btn-danger shrink-0">
          {pending ? "Deleting…" : "Delete account"}
        </button>
      </div>
      <Message state={state} />
    </form>
  );
}
