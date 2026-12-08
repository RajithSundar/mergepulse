"use client";

import { ArrowUpRight } from "lucide-react";
import { trackRepoClick } from "@/lib/track-client";

interface TrackedRepoActionsProps {
  fullName: string;
  htmlUrl: string;
  goodFirstIssueCount: number;
}

export function TrackedRepoActions({
  fullName,
  htmlUrl,
  goodFirstIssueCount,
}: TrackedRepoActionsProps) {
  return (
    <div className="flex flex-wrap items-center gap-3">
      <a
        href={`${htmlUrl}/issues?q=is%3Aissue+is%3Aopen+label%3A%22good+first+issue%22`}
        target="_blank"
        rel="noopener noreferrer"
        onClick={() => trackRepoClick(fullName)}
        className="btn-press btn-primary inline-flex items-center gap-1.5 px-5 py-2.5 text-sm font-medium"
      >
        Good first issues ({goodFirstIssueCount})
        <ArrowUpRight className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
      </a>
      <a
        href={htmlUrl}
        target="_blank"
        rel="noopener noreferrer"
        onClick={() => trackRepoClick(fullName)}
        className="btn-press btn-secondary inline-flex items-center gap-1.5 px-5 py-2.5 text-sm font-medium"
      >
        GitHub
        <ArrowUpRight className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
      </a>
    </div>
  );
}
