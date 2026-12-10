import { Navbar } from "@/components/Navbar";
import { AuthGate } from "@/components/AuthGate";
import { SavedReposList } from "@/components/SavedReposList";
import { getSession } from "@/lib/auth";
import { listBookmarkedRepos } from "@/lib/bookmarks";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Saved Repos — MergeTank",
  description:
    "Your bookmarked open-source GitHub repositories on MergeTank.",
};

export default async function SavedPage() {
  const session = await getSession();

  return (
    <div className="min-h-screen flex flex-col">
      <Navbar />
      <main className="mobile-safe-main flex-1">
        {!session ? (
          <AuthGate
            title="Sign in to view your saved repositories"
            description="Bookmark active GitHub repos from the Tank or Directory and keep your personal contribution shortlist synced across devices."
          />
        ) : (
          <section className="mx-auto max-w-[1320px] px-4 py-10 sm:px-6 lg:px-8">
            <h1
              className="font-pixel-head text-lg sm:text-2xl"
              style={{ color: "var(--ink-primary)" }}
            >
              SAVED REPOSITORIES
            </h1>
            <p
              className="mt-2 max-w-2xl text-sm sm:text-base"
              style={{ color: "var(--ink-secondary)" }}
            >
              Your personal bookmark list of fast-merging GitHub repos. Click any
              repo to inspect its live PR velocity or jump straight to GitHub.
            </p>
            <SavedReposList
              initialItems={await listBookmarkedRepos(session.login)}
            />
          </section>
        )}
      </main>
    </div>
  );
}
