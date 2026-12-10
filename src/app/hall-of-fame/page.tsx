import type { Metadata } from "next";
import Link from "next/link";
import {
  ArrowLeft,
  ArrowUpRight,
  Award,
  Crown,
  GitPullRequest,
  Sparkles,
} from "lucide-react";
import { Navbar } from "@/components/Navbar";
import { AuthGate } from "@/components/AuthGate";
import { getSession } from "@/lib/auth";
import {
  getHallOfFameSeats,
  HALL_OF_FAME_CAP,
  type HallOfFameFounder,
} from "@/lib/hall-of-fame";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Hall of Fame — The Founding Ten | MergeTank",
  description:
    "The first ten developers to discover a repository on MergeTank, click through, and ship a real pull request. Permanently etched in the ledger.",
};

function formatSeatNumber(n: number): string {
  return String(n).padStart(2, "0");
}

function formatClaimedDate(ms: number): string {
  return new Date(ms).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

function PrProofPlaque({ founder }: { founder: HallOfFameFounder }) {
  const isMerged = founder.prState === "MERGED";
  return (
    <a
      href={founder.prUrl}
      target="_blank"
      rel="noopener noreferrer"
      className="btn-press block p-4"
      style={{
        backgroundColor: "var(--bg-surface)",
        border: "1.5px solid var(--ink-primary)",
        borderRadius: "var(--radius-control)",
      }}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-start gap-2 min-w-0">
          <GitPullRequest
            className="mt-0.5 h-4 w-4 shrink-0"
            style={{
              color: isMerged
                ? "var(--semantic-good)"
                : "var(--accent-violet-ink)",
            }}
            strokeWidth={2}
            aria-hidden="true"
          />
          <div className="min-w-0">
            <p
              className="line-clamp-2 text-sm font-semibold leading-snug"
              style={{ color: "var(--ink-primary)" }}
            >
              {founder.prTitle}
            </p>
            <div className="mt-1.5 flex flex-wrap items-center gap-2 text-xs">
              <span
                className="font-mono-num font-medium"
                style={{ color: "var(--ink-secondary)" }}
              >
                {founder.repoFullName} #{founder.prNumber}
              </span>
              <span
                className="rounded-md px-2 py-0.5 font-medium"
                style={{
                  backgroundColor: isMerged
                    ? "var(--semantic-good-bg)"
                    : "var(--accent-violet-soft)",
                  color: isMerged
                    ? "var(--semantic-good)"
                    : "var(--accent-violet-ink)",
                }}
              >
                {isMerged ? "Merged" : "Open"}
              </span>
            </div>
          </div>
        </div>
        <ArrowUpRight
          className="h-4 w-4 shrink-0"
          style={{ color: "var(--ink-muted)" }}
          strokeWidth={1.75}
          aria-hidden="true"
        />
      </div>
    </a>
  );
}

export default async function HallOfFamePage() {
  const session = await getSession();
  if (!session) {
    return (
      <div className="min-h-screen flex flex-col">
        <Navbar />
        <main className="mobile-safe-main flex-1">
          <AuthGate
            title="Enter The Founding Ten Hall of Fame"
            description="Sign in with GitHub to view the Founding Ten pioneers and claim one of the remaining permanent plaques by shipping a PR from MergeTank."
          />
        </main>
      </div>
    );
  }

  const seats = await getHallOfFameSeats();
  const claimedCount = seats.filter((s) => s.founder !== null).length;
  const openCount = HALL_OF_FAME_CAP - claimedCount;

  const seatOne = seats[0];
  const podiumTwoThree = seats.slice(1, 3);
  const rosterFourToTen = seats.slice(3, 10);

  return (
    <div className="min-h-screen flex flex-col">
      <Navbar />

      <main className="mobile-safe-main mx-auto w-full max-w-[1320px] flex-1 px-4 py-8 sm:px-6 lg:px-8 lg:py-10">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 text-sm font-medium"
            style={{ color: "var(--ink-secondary)" }}
          >
            <ArrowLeft className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
            Back to home
          </Link>

          <div className="flex items-center gap-2">
            <span
              className="font-mono-num inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold"
              style={{
                backgroundColor: "var(--accent-sun)",
                color: "var(--ink-on-accent)",
              }}
            >
              <Crown className="h-3.5 w-3.5" strokeWidth={2} aria-hidden="true" />
              {claimedCount} / {HALL_OF_FAME_CAP} claimed
            </span>
            {openCount > 0 && (
              <span
                className="font-mono-num rounded-full px-3 py-1 text-xs font-medium"
                style={{
                  backgroundColor: "var(--accent-violet-soft)",
                  color: "var(--accent-violet-ink)",
                }}
              >
                {openCount} {openCount === 1 ? "seat" : "seats"} open
              </span>
            )}
          </div>
        </div>

        {/* Monument Hero */}
        <section className="mt-6">
          <h1
            className="font-display text-4xl font-semibold leading-[1.02] tracking-[-0.04em] sm:text-5xl lg:text-[60px]"
            style={{ color: "var(--ink-primary)" }}
          >
            <span className="inline-flex items-center gap-3 sm:gap-4">
              <span
                className="inline-block h-[4px] w-10 shrink-0 sm:w-14"
                style={{ backgroundColor: "var(--ink-primary)" }}
                aria-hidden="true"
              />
              <span>The Founding Ten</span>
            </span>
          </h1>
          <p
            className="mt-3 max-w-2xl text-base leading-relaxed sm:text-lg"
            style={{ color: "var(--ink-secondary)" }}
          >
            The first ten developers to discover an active open-source repository
            on MergeTank, click through, and ship a real pull request. Once
            claimed, each founding plaque is permanently etched in the ledger.
          </p>

          {/* Ink-black How to Claim strip */}
          <div
            className="mt-6 grid grid-cols-1 items-center gap-5 p-5 sm:p-6 lg:grid-cols-12"
            style={{
              backgroundColor: "var(--ink-primary)",
              color: "var(--bg-surface)",
              borderRadius: "var(--radius-panel)",
            }}
          >
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3 lg:col-span-9">
              <div className="flex items-start gap-3">
                <span
                  className="font-mono-num inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-semibold"
                  style={{
                    backgroundColor: "var(--accent-lime)",
                    color: "var(--ink-primary)",
                  }}
                >
                  01
                </span>
                <div>
                  <p className="text-sm font-semibold">Pick a repo here</p>
                  <p className="mt-0.5 text-xs opacity-75">
                    Sign in with GitHub and click through to any repo or good
                    first issue.
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-3">
                <span
                  className="font-mono-num inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-semibold"
                  style={{
                    backgroundColor: "var(--accent-violet)",
                    color: "var(--ink-primary)",
                  }}
                >
                  02
                </span>
                <div>
                  <p className="text-sm font-semibold">Ship a real PR</p>
                  <p className="mt-0.5 text-xs opacity-75">
                    Open or merge a public pull request on that exact GitHub
                    repository.
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-3">
                <span
                  className="font-mono-num inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-semibold"
                  style={{
                    backgroundColor: "var(--accent-lime)",
                    color: "var(--ink-primary)",
                  }}
                >
                  03
                </span>
                <div>
                  <p className="text-sm font-semibold">Lock your seat</p>
                  <p className="mt-0.5 text-xs opacity-75">
                    Hit Sync on the Activity tab to verify your PR and etch your
                    plaque.
                  </p>
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2.5 lg:col-span-3 lg:justify-end">
              <Link
                href="/#directory"
                className="btn-press inline-flex items-center gap-1.5 rounded-full px-4 py-2.5 text-xs font-semibold"
                style={{
                  backgroundColor: "var(--accent-lime)",
                  color: "var(--ink-primary)",
                }}
              >
                Find a repo
                <ArrowUpRight className="h-3.5 w-3.5" strokeWidth={2} aria-hidden="true" />
              </Link>
              <Link
                href="/activity"
                className="btn-press inline-flex items-center gap-1.5 rounded-full px-4 py-2.5 text-xs font-semibold"
                style={{
                  backgroundColor: "transparent",
                  color: "var(--bg-surface)",
                  border: "1px solid rgba(252, 252, 250, 0.35)",
                }}
              >
                Sync activity
              </Link>
            </div>
          </div>
        </section>

        {/* The Founding Podium: Seats #01, #02, #03 */}
        <section aria-label="Founding podium" className="mt-8">
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            {/* Seat #01 — Genesis Pioneer (Sunlit Gold Monument Plaque) */}
            <article
              className="flex flex-col justify-between gap-6 p-6 sm:p-7 lg:col-span-6"
              style={{
                backgroundColor: seatOne.founder
                  ? "var(--accent-sun)"
                  : "var(--bg-surface)",
                border: seatOne.founder
                  ? "2px solid var(--ink-on-accent)"
                  : "2px dashed var(--border-strong)",
                borderRadius: "var(--radius-panel)",
              }}
            >
              <div>
                <div className="flex items-start justify-between gap-4">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span
                      className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full"
                      style={{
                        backgroundColor: "var(--ink-on-accent)",
                        color: "var(--accent-sun)",
                      }}
                      aria-hidden="true"
                    >
                      <Crown className="h-4 w-4" strokeWidth={2} />
                    </span>
                    <div className="min-w-0">
                      <p
                        className="font-display text-sm font-semibold"
                        style={{
                          color: seatOne.founder
                            ? "var(--ink-on-accent)"
                            : "var(--ink-primary)",
                        }}
                      >
                        Genesis Pioneer
                      </p>
                      <p
                        className="font-mono-num text-xs opacity-80"
                        style={{
                          color: seatOne.founder
                            ? "var(--ink-on-accent)"
                            : "var(--ink-muted)",
                        }}
                      >
                        {seatOne.founder
                          ? `Inducted ${formatClaimedDate(seatOne.founder.claimedAt)}`
                          : "First seat in history"}
                      </p>
                    </div>
                  </div>

                  <span
                    className="font-display font-mono-num shrink-0 whitespace-nowrap text-5xl font-semibold leading-none tracking-tight sm:text-6xl"
                    style={{
                      color: seatOne.founder
                        ? "var(--ink-on-accent)"
                        : "var(--ink-primary)",
                    }}
                  >
                    #01
                  </span>
                </div>

                {seatOne.founder && (
                  <div className="mt-6 flex items-center gap-4">
                    {seatOne.founder.avatarUrl && (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={seatOne.founder.avatarUrl}
                        alt={`@${seatOne.founder.login}`}
                        className="h-16 w-16 shrink-0 rounded-full"
                        style={{
                          border: "2px solid var(--ink-on-accent)",
                          backgroundColor: "var(--bg-surface)",
                        }}
                      />
                    )}
                    <div className="min-w-0">
                      <a
                        href={`https://github.com/${seatOne.founder.login}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="font-display inline-flex items-center gap-1.5 text-2xl font-semibold tracking-tight hover:underline sm:text-3xl"
                        style={{ color: "var(--ink-on-accent)" }}
                      >
                        <span className="truncate">
                          @{seatOne.founder.login}
                        </span>
                        <ArrowUpRight
                          className="h-5 w-5 shrink-0"
                          strokeWidth={2}
                          aria-hidden="true"
                        />
                      </a>
                      {seatOne.founder.name &&
                        seatOne.founder.name.toLowerCase() !==
                          seatOne.founder.login.toLowerCase() && (
                          <p
                            className="text-sm font-medium opacity-80"
                            style={{ color: "var(--ink-on-accent)" }}
                          >
                            {seatOne.founder.name}
                          </p>
                        )}
                    </div>
                  </div>
                )}
              </div>

              {seatOne.founder ? (
                <div>
                  <p
                    className="mb-2 text-xs font-semibold"
                    style={{ color: "var(--ink-on-accent)" }}
                  >
                    Verified founding pull request
                  </p>
                  <PrProofPlaque founder={seatOne.founder} />
                </div>
              ) : (
                <div>
                  <p
                    className="font-display text-2xl font-semibold"
                    style={{ color: "var(--ink-primary)" }}
                  >
                    Unclaimed Genesis Seat
                  </p>
                  <p
                    className="mt-2 text-sm leading-relaxed"
                    style={{ color: "var(--ink-secondary)" }}
                  >
                    Be the very first developer to click a repository on
                    MergeTank and ship a public pull request.
                  </p>
                  <Link
                    href="/#directory"
                    className="btn-press btn-primary mt-5 inline-flex items-center gap-1.5 px-5 py-2.5 text-sm font-medium"
                  >
                    Claim Seat #01
                    <ArrowUpRight className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
                  </Link>
                </div>
              )}
            </article>

            {/* Seats #02 & #03 — Podium Pioneers (Electric Violet when claimed) */}
            <div className="grid grid-cols-1 gap-5 lg:col-span-6">
              {podiumTwoThree.map((seat) => {
                const label = formatSeatNumber(seat.seatNumber);
                if (seat.founder) {
                  return (
                    <article
                      key={seat.seatNumber}
                      className="flex flex-col justify-between p-5 sm:p-6"
                      style={{
                        backgroundColor: "var(--accent-violet)",
                        border: "2px solid var(--ink-primary)",
                        borderRadius: "var(--radius-panel)",
                        boxShadow: "5px 5px 0 var(--ink-primary)",
                      }}
                    >
                      <div className="flex items-center justify-between gap-4">
                        <div className="flex items-center gap-3 min-w-0">
                          {seat.founder.avatarUrl && (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img
                              src={seat.founder.avatarUrl}
                              alt={`@${seat.founder.login}`}
                              className="h-12 w-12 shrink-0 rounded-full"
                              style={{
                                border: "2px solid var(--ink-primary)",
                                backgroundColor: "var(--bg-surface)",
                              }}
                            />
                          )}
                          <div className="min-w-0">
                            <a
                              href={`https://github.com/${seat.founder.login}`}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="font-display inline-flex items-center gap-1 text-xl font-semibold hover:underline"
                              style={{ color: "var(--ink-primary)" }}
                            >
                              <span className="truncate">
                                @{seat.founder.login}
                              </span>
                              <ArrowUpRight
                                className="h-4 w-4 shrink-0"
                                strokeWidth={2}
                                aria-hidden="true"
                              />
                            </a>
                            <p
                              className="font-mono-num text-xs"
                              style={{ color: "var(--ink-primary)" }}
                            >
                              Inducted {formatClaimedDate(seat.founder.claimedAt)}
                            </p>
                          </div>
                        </div>

                        <span
                          className="font-display font-mono-num shrink-0 whitespace-nowrap text-4xl font-semibold leading-none"
                          style={{ color: "var(--ink-primary)" }}
                        >
                          #{label}
                        </span>
                      </div>

                      <div className="mt-4">
                        <PrProofPlaque founder={seat.founder} />
                      </div>
                    </article>
                  );
                }

                return (
                  <article
                    key={seat.seatNumber}
                    className="flex flex-col justify-between p-5 sm:p-6"
                    style={{
                      backgroundColor: "var(--bg-surface)",
                      border: "1.5px dashed var(--border-strong)",
                      borderRadius: "var(--radius-panel)",
                    }}
                  >
                    <div className="flex items-start justify-between gap-4">
                      <div>
                        <span
                          className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-medium"
                          style={{
                            backgroundColor: "var(--accent-violet-soft)",
                            color: "var(--accent-violet-ink)",
                          }}
                        >
                          <Award className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
                          Podium seat open
                        </span>
                        <h2
                          className="font-display mt-2.5 text-xl font-semibold"
                          style={{ color: "var(--ink-primary)" }}
                        >
                          Founding Seat #{label}
                        </h2>
                        <p
                          className="mt-1 text-sm"
                          style={{ color: "var(--ink-secondary)" }}
                        >
                          Click a repository on MergeTank, open a PR, and sync
                          your activity to claim this podium plaque.
                        </p>
                      </div>

                      <span
                        className="font-display font-mono-num shrink-0 whitespace-nowrap text-4xl font-semibold leading-none"
                        style={{ color: "var(--border-strong)" }}
                      >
                        #{label}
                      </span>
                    </div>

                    <div className="mt-4">
                      <Link
                        href="/#directory"
                        className="btn-press btn-secondary inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold"
                      >
                        Claim Seat #{label}
                        <ArrowUpRight className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
                      </Link>
                    </div>
                  </article>
                );
              })}
            </div>
          </div>
        </section>

        {/* Founding Roster: Seats #04 through #10 */}
        <section aria-label="Founding roster seats 4 through 10" className="mt-10">
          <div className="flex flex-wrap items-baseline justify-between gap-3">
            <h2
              className="font-display text-2xl font-semibold tracking-tight"
              style={{ color: "var(--ink-primary)" }}
            >
              Founding Roster (#04 – #10)
            </h2>
            <p className="text-xs" style={{ color: "var(--ink-muted)" }}>
              Ordered chronologically by first verified PR from MergeTank
            </p>
          </div>

          <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {rosterFourToTen.map((seat) => {
              const label = formatSeatNumber(seat.seatNumber);
              const isFinalSeat = seat.seatNumber === HALL_OF_FAME_CAP;
              if (seat.founder) {
                return (
                  <article
                    key={seat.seatNumber}
                    className={`flex flex-col justify-between p-5 ${
                      isFinalSeat ? "sm:col-span-2 lg:col-span-3" : ""
                    }`}
                    style={{
                      backgroundColor: "var(--bg-surface)",
                      border: "1.5px solid var(--ink-primary)",
                      borderRadius: "var(--radius-card)",
                      boxShadow: "3px 3px 0 var(--ink-primary)",
                    }}
                  >
                    <div>
                      <div className="flex items-center justify-between gap-3">
                        <div className="flex items-center gap-2.5 min-w-0">
                          {seat.founder.avatarUrl && (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img
                              src={seat.founder.avatarUrl}
                              alt={`@${seat.founder.login}`}
                              className="h-10 w-10 shrink-0 rounded-full"
                              style={{ border: "1.5px solid var(--ink-primary)" }}
                            />
                          )}
                          <div className="min-w-0">
                            <a
                              href={`https://github.com/${seat.founder.login}`}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="font-mono-num inline-flex items-center gap-1 text-sm font-semibold hover:underline"
                              style={{ color: "var(--ink-primary)" }}
                            >
                              <span className="truncate">
                                @{seat.founder.login}
                              </span>
                              <ArrowUpRight
                                className="h-3.5 w-3.5 shrink-0"
                                strokeWidth={1.75}
                                aria-hidden="true"
                              />
                            </a>
                            <p
                              className="font-mono-num text-xs"
                              style={{ color: "var(--ink-muted)" }}
                            >
                              {formatClaimedDate(seat.founder.claimedAt)}
                            </p>
                          </div>
                        </div>

                        <span
                          className="font-mono-num shrink-0 whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-semibold"
                          style={{
                            backgroundColor: "var(--ink-primary)",
                            color: "var(--accent-lime)",
                          }}
                        >
                          #{label}
                        </span>
                      </div>

                      <div className="mt-4">
                        <PrProofPlaque founder={seat.founder} />
                      </div>
                    </div>
                  </article>
                );
              }

              if (isFinalSeat) {
                return (
                  <article
                    key={seat.seatNumber}
                    className="flex flex-wrap items-center justify-between gap-4 p-5 sm:col-span-2 lg:col-span-3"
                    style={{
                      backgroundColor: "var(--bg-surface)",
                      border: "1.5px dashed var(--border-strong)",
                      borderRadius: "var(--radius-card)",
                    }}
                  >
                    <div className="flex items-center gap-4">
                      <span
                        className="font-display font-mono-num shrink-0 whitespace-nowrap text-3xl font-semibold leading-none"
                        style={{ color: "var(--border-strong)" }}
                      >
                        #{label}
                      </span>
                      <div>
                        <p
                          className="font-display text-lg font-semibold"
                          style={{ color: "var(--ink-primary)" }}
                        >
                          Final Founding Seat (#10)
                        </p>
                        <p
                          className="text-sm"
                          style={{ color: "var(--ink-secondary)" }}
                        >
                          The last permanent plaque in The Founding Ten ledger.
                        </p>
                      </div>
                    </div>

                    <Link
                      href="/#directory"
                      className="btn-press btn-secondary inline-flex shrink-0 items-center gap-1.5 px-4 py-2 text-xs font-semibold"
                    >
                      Claim Seat #10
                      <ArrowUpRight className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
                    </Link>
                  </article>
                );
              }

              return (
                <article
                  key={seat.seatNumber}
                  className="flex flex-col justify-between p-5"
                  style={{
                    backgroundColor: "var(--bg-canvas)",
                    border: "1.5px dashed var(--border-strong)",
                    borderRadius: "var(--radius-card)",
                  }}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <span
                        className="inline-flex items-center gap-1 text-xs font-medium"
                        style={{ color: "var(--ink-muted)" }}
                      >
                        <Sparkles className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
                        Open founding seat
                      </span>
                      <p
                        className="font-display mt-1.5 text-lg font-semibold"
                        style={{ color: "var(--ink-primary)" }}
                      >
                        Seat #{label}
                      </p>
                    </div>
                    <span
                      className="font-display font-mono-num shrink-0 whitespace-nowrap text-3xl font-semibold leading-none"
                      style={{ color: "var(--border-strong)" }}
                    >
                      #{label}
                    </span>
                  </div>

                  <div className="mt-5 flex items-center justify-between gap-2">
                    <span className="text-xs" style={{ color: "var(--ink-muted)" }}>
                      Waiting for pioneer #{seat.seatNumber}
                    </span>
                    <Link
                      href="/#directory"
                      className="text-xs font-semibold hover:underline"
                      style={{ color: "var(--accent-violet-ink)" }}
                    >
                      Claim →
                    </Link>
                  </div>
                </article>
              );
            })}
          </div>
        </section>
      </main>
    </div>
  );
}
