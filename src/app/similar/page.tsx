import type { Metadata } from "next";
import { Navbar } from "@/components/Navbar";
import { AuthGate } from "@/components/AuthGate";
import { SimilarReposFinder } from "@/components/SimilarReposFinder";
import { getSession } from "@/lib/auth";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Find Similar Repos — MergeTank",
  description:
    "Select one of your GitHub repositories to discover active open-source projects built by like-minded developers.",
};

export default async function SimilarPage() {
  const session = await getSession();

  return (
    <div className="min-h-screen flex flex-col">
      <Navbar />
      <main className="mobile-safe-main mx-auto w-full max-w-[1320px] flex-1 px-4 py-8 sm:px-6 lg:px-8 lg:py-10">
        {session ? (
          <SimilarReposFinder userLogin={session.login} />
        ) : (
          <AuthGate
            title="Find repos similar to yours"
            description="Sign in with GitHub so you can pick any of your public repositories and discover active, PR-merging projects built by like-minded developers."
          />
        )}
      </main>
    </div>
  );
}
