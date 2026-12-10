"use client";

import { Github } from "lucide-react";

export function SignInTriggerButton({
  label = "Sign in with GitHub",
}: {
  label?: string;
}) {
  return (
    <button
      type="button"
      onClick={() =>
        window.dispatchEvent(new CustomEvent("mergetank:open-auth"))
      }
      className="btn-press btn-primary inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold cursor-pointer"
    >
      <Github className="h-4 w-4" strokeWidth={2} aria-hidden="true" />
      {label}
    </button>
  );
}
