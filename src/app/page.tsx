
"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { DashboardExtras } from "@/components/dashboard-extras";
import { SignOutButton } from "@/components/sign-out-button";
import { SupabaseSetupMessage } from "@/components/supabase-setup-message";
import { createClient } from "@/lib/supabase/client";
import type { Database } from "@/lib/supabase/database.types";
import {
  applicationStages,
  isApplicationStage,
  parseLegacyApplications,
  type ApplicationStage,
  type LegacyApplication,
} from "@/lib/supabase/legacy-data";
import { useCurrentUser } from "@/lib/supabase/use-current-user";

type Stage = ApplicationStage;
type ApplicationRow = Database["public"]["Tables"]["applications"]["Row"];

type Application = {
  id: string;
  company: string;
  role: string;
  stage: Stage;
  date: string;
  jobUrl: string | null;
  notes: string | null;
};

const sampleApplications: LegacyApplication[] = [
  {
    company: "Google",
    role: "Software Engineer",
    stage: "Interview",
    date: "2026-11-28",
  },
  {
    company: "Microsoft",
    role: "Frontend Developer",
    stage: "Applied",
    date: "2026-11-27",
  },
  {
    company: "Amazon",
    role: "Full Stack Developer",
    stage: "Assessment",
    date: "2026-11-25",
  },
  {
    company: "Infosys",
    role: "Systems Engineer",
    stage: "Rejected",
    date: "2026-11-20",
  },
  {
    company: "TCS",
    role: "React Developer",
    stage: "Offer",
    date: "2026-11-18",
  },
];

const stageColors: Record<Stage, string> = {
  Applied: "bg-blue-100 text-blue-700",
  Assessment: "bg-amber-100 text-amber-700",
  Interview: "bg-violet-100 text-violet-700",
  Offer: "bg-emerald-100 text-emerald-700",
  Rejected: "bg-rose-100 text-rose-700",
};

function toApplication(row: ApplicationRow): Application {
  if (!isApplicationStage(row.stage)) {
    throw new Error(`Unknown application stage "${row.stage}".`);
  }

  return {
    id: row.id,
    company: row.company,
    role: row.role,
    stage: row.stage,
    date: row.application_date,
    jobUrl: row.job_url,
    notes: row.notes,
  };
}

function getSafeJobUrl(value: string | null) {
  if (!value) {
    return null;
  }

  try {
    const url = new URL(value);
    return url.protocol === "http:" || url.protocol === "https:"
      ? url.toString()
      : null;
  } catch {
    return null;
  }
}

function getErrorMessage(error: unknown) {
  return error instanceof Error
    ? error.message
    : "Something went wrong. Please try again.";
}

export default function Home() {
  const auth = useCurrentUser();
  const userId = auth.status === "ready" ? auth.user.id : null;
  const [applications, setApplications] = useState<Application[]>([]);
  const [legacyApplications, setLegacyApplications] = useState<
    LegacyApplication[]
  >([]);
  const [isLoaded, setIsLoaded] = useState(false);
  const [isMutating, setIsMutating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [legacyError, setLegacyError] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<Stage | "All">("All");
  const [showForm, setShowForm] = useState(false);
  const [editingApplicationId, setEditingApplicationId] = useState<
    string | null
  >(null);
  const [company, setCompany] = useState("");
  const [role, setRole] = useState("");
  const [jobUrl, setJobUrl] = useState("");
  const [notes, setNotes] = useState("");
  const [stage, setStage] = useState<Stage>("Applied");
  const [applicationDate, setApplicationDate] = useState("");

  useEffect(() => {
    if (!userId) {
      return;
    }

    const ownerId = userId;
    let active = true;

    async function loadApplications() {
      try {
        const { data, error: loadError } = await createClient()
          .from("applications")
          .select("*")
          .eq("user_id", ownerId)
          .order("application_date", { ascending: false });

        if (loadError) {
          throw new Error(loadError.message);
        }

        const loadedApplications = (data ?? []).map(toApplication);
        if (!active) {
          return;
        }

        setApplications(loadedApplications);
        try {
          const importMarker = `jobtrack:applications-imported:${ownerId}`;
          if (window.localStorage.getItem(importMarker) !== "done") {
            setLegacyApplications(
              parseLegacyApplications(
                window.localStorage.getItem("jobtrack-applications")
              )
            );
          }
        } catch (caughtError) {
          setLegacyError(getErrorMessage(caughtError));
        }
      } catch (caughtError) {
        if (active) {
          setError(getErrorMessage(caughtError));
        }
      } finally {
        if (active) {
          setIsLoaded(true);
        }
      }
    }

    void loadApplications();
    return () => {
      active = false;
    };
  }, [userId]);

  const filteredApplications = useMemo(() => {
    return applications.filter((app) => {
      const matchesSearch =
        app.company.toLowerCase().includes(search.toLowerCase()) ||
        app.role.toLowerCase().includes(search.toLowerCase()) ||
        (app.notes ?? "").toLowerCase().includes(search.toLowerCase());

      const matchesFilter =
        filter === "All" || app.stage === filter;

      return matchesSearch && matchesFilter;
    });
  }, [applications, search, filter]);

  function resetApplicationForm() {
    setEditingApplicationId(null);
    setCompany("");
    setRole("");
    setJobUrl("");
    setNotes("");
    setStage("Applied");
    setApplicationDate(new Date().toISOString().slice(0, 10));
  }

  function editApplication(application: Application) {
    setEditingApplicationId(application.id);
    setCompany(application.company);
    setRole(application.role);
    setJobUrl(application.jobUrl ?? "");
    setNotes(application.notes ?? "");
    setStage(application.stage);
    setApplicationDate(application.date);
    setShowForm(true);
  }

  async function saveApplication(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();

    const trimmedCompany = company.trim();
    const trimmedRole = role.trim();
    const trimmedUrl = jobUrl.trim();
    if (!userId) {
      return;
    }
    if (!trimmedCompany || !trimmedRole || !applicationDate) {
      setError("Enter a company, job title, and application date.");
      return;
    }

    let normalizedJobUrl: string | null = null;
    if (trimmedUrl) {
      try {
        const parsedUrl = new URL(trimmedUrl);
        if (parsedUrl.protocol !== "http:" && parsedUrl.protocol !== "https:") {
          throw new Error();
        }
        normalizedJobUrl = parsedUrl.toString();
      } catch {
        setError("Enter a valid job URL starting with http:// or https://.");
        return;
      }
    }

    setIsMutating(true);
    setError(null);
    try {
      if (editingApplicationId) {
        const { data, error: updateError } = await createClient()
          .from("applications")
          .update({
            company: trimmedCompany,
            role: trimmedRole,
            stage,
            application_date: applicationDate,
            job_url: normalizedJobUrl,
            notes: notes.trim() || null,
          })
          .eq("id", editingApplicationId)
          .eq("user_id", userId)
          .select("*")
          .single();

        if (updateError) {
          throw new Error(updateError.message);
        }

        const updatedApplication = toApplication(data);
        setApplications((current) =>
          current.map((application) =>
            application.id === editingApplicationId
              ? updatedApplication
              : application
          )
        );
      } else {
        const { data, error: insertError } = await createClient()
          .from("applications")
          .insert({
            user_id: userId,
            company: trimmedCompany,
            role: trimmedRole,
            stage,
            application_date: applicationDate,
            job_url: normalizedJobUrl,
            notes: notes.trim() || null,
          })
          .select("*")
          .single();

        if (insertError) {
          throw new Error(insertError.message);
        }

        setApplications((current) => [toApplication(data), ...current]);
      }

      resetApplicationForm();
      setShowForm(false);
    } catch (caughtError) {
      setError(getErrorMessage(caughtError));
    } finally {
      setIsMutating(false);
    }
  }

  async function updateStage(id: string, newStage: Stage) {
    if (!userId) {
      return;
    }

    setIsMutating(true);
    setError(null);
    try {
      const { data, error: updateError } = await createClient()
        .from("applications")
        .update({ stage: newStage })
        .eq("id", id)
        .eq("user_id", userId)
        .select("*")
        .single();

      if (updateError) {
        throw new Error(updateError.message);
      }

      const updatedApplication = toApplication(data);
      setApplications((current) =>
        current.map((app) => (app.id === id ? updatedApplication : app))
      );
    } catch (caughtError) {
      setError(getErrorMessage(caughtError));
    } finally {
      setIsMutating(false);
    }
  }

  async function deleteApplication(id: string) {
    if (!userId) {
      return;
    }

    setIsMutating(true);
    setError(null);
    try {
      const { data, error: deleteError } = await createClient()
        .from("applications")
        .delete()
        .eq("id", id)
        .eq("user_id", userId)
        .select("id");

      if (deleteError) {
        throw new Error(deleteError.message);
      }
      if (!data?.length) {
        throw new Error("The application was not found or could not be deleted.");
      }

      setApplications((current) => current.filter((app) => app.id !== id));
    } catch (caughtError) {
      setError(getErrorMessage(caughtError));
    } finally {
      setIsMutating(false);
    }
  }

  async function importLegacyApplications(
    applicationsToImport: LegacyApplication[],
    markBrowserDataAsImported = false
  ) {
    if (!userId || !applicationsToImport.length) {
      return;
    }

    setIsMutating(true);
    setError(null);
    try {
      const { data, error: insertError } = await createClient()
        .from("applications")
        .insert(
          applicationsToImport.map((application) => ({
            user_id: userId,
            company: application.company,
            role: application.role,
            stage: application.stage,
            application_date: application.date,
          }))
        )
        .select("*");

      if (insertError) {
        throw new Error(insertError.message);
      }

      setApplications((current) => [
        ...(data ?? []).map(toApplication),
        ...current,
      ]);
      if (markBrowserDataAsImported) {
        setLegacyApplications([]);
        try {
          window.localStorage.setItem(
            `jobtrack:applications-imported:${userId}`,
            "done"
          );
        } catch (caughtError) {
          setLegacyError(
            `Import succeeded, but this browser could not save the import marker: ${getErrorMessage(caughtError)}`
          );
        }
      }
    } catch (caughtError) {
      setError(getErrorMessage(caughtError));
    } finally {
      setIsMutating(false);
    }
  }

  async function addSampleApplications() {
    await importLegacyApplications(sampleApplications);
  }

  const total = applications.length;

  const interviews = applications.filter(
    (app) => app.stage === "Interview"
  ).length;

  const offers = applications.filter(
    (app) => app.stage === "Offer"
  ).length;
  const rejected = applications.filter(
    (app) => app.stage === "Rejected"
  ).length;

  const responseRate = total
    ? Math.round(
        (applications.filter((app) =>
          ["Assessment", "Interview", "Offer", "Rejected"].includes(
            app.stage
          )
        ).length /
          total) *
          100
      )
    : 0;

  if (auth.status === "missing-config") {
    return <SupabaseSetupMessage />;
  }

  if (auth.status === "loading" || !isLoaded) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-slate-50">
        <p className="text-slate-500">Loading your applications...</p>
      </main>
    );
  }

  if (auth.status === "error") {
    return (
      <main className="flex min-h-screen items-center justify-center bg-slate-50 p-6">
        <p role="alert" className="max-w-xl text-center text-rose-700">
          Could not verify your sign-in: {auth.message}
        </p>
      </main>
    );
  }

  if (auth.status !== "ready") {
    return null;
  }

  return (
    <main className="min-h-screen bg-slate-50 text-slate-900">
      <div className="flex min-h-screen">
        {/* Sidebar */}
        <aside className="hidden w-64 shrink-0 border-r border-slate-200 bg-white p-6 md:block">
          <div className="mb-10 flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-600 text-xl text-white">
              J
            </div>

            <div>
              <h1 className="text-lg font-bold">JobTrack</h1>
              <p className="text-xs text-slate-500">
                Career workspace
              </p>
            </div>
          </div>

          <p className="mb-3 text-xs font-semibold uppercase tracking-wider text-slate-400">
            Workspace
          </p>

          <div className="rounded-lg bg-indigo-50 px-4 py-3 font-semibold text-indigo-700">
            ▦ &nbsp; Dashboard
          </div>

          <Link
            href="#applications"
            className="mt-2 block rounded-lg px-4 py-3 text-slate-500 hover:bg-slate-100"
          >
            ▤ &nbsp; Applications
          </Link>

          <Link
            href="/tasks"
            className="mt-2 block rounded-lg px-4 py-3 text-slate-500 hover:bg-slate-100 hover:text-blue-600"
          >
            ✓ &nbsp; Tasks
          </Link>


          <Link
            href="#documents"
            className="mt-2 block rounded-lg px-4 py-3 text-slate-500 hover:bg-slate-100"
          >
            ▧ &nbsp; Documents
          </Link>

          <Link
            href="#reminders"
            className="mt-2 block rounded-lg px-4 py-3 text-slate-500 hover:bg-slate-100"
          >
            ◷ &nbsp; Reminders
          </Link>
          <Link
            href="#keyword-extractor"
            className="mt-2 block rounded-lg px-4 py-3 text-slate-500 hover:bg-slate-100"
          >
            ✦ &nbsp; Keyword finder
          </Link>

          <div className="mt-10 rounded-xl bg-slate-50 p-4">
            <p className="text-sm font-semibold">Keep going!</p>
            <p className="mt-1 text-xs leading-5 text-slate-500">
              Every application is a step toward your next opportunity.
            </p>
          </div>
        </aside>

        {/* Main Dashboard */}
        <section className="min-w-0 flex-1 p-5 sm:p-8 lg:p-10">
          <header className="mb-8 flex flex-wrap items-center justify-between gap-4">
            <div>
              <p className="text-sm text-slate-500">
                Your career overview
              </p>

              <h2 className="mt-1 text-2xl font-bold tracking-tight sm:text-3xl">
                Dashboard
              </h2>

              <p className="mt-2 text-sm text-slate-500">
                Track your job search progress in one place.
              </p>
            </div>

            <div className="flex items-center gap-3">
              <button
                onClick={() => {
                  if (showForm) {
                    setShowForm(false);
                    resetApplicationForm();
                  } else {
                    resetApplicationForm();
                    setShowForm(true);
                  }
                }}
                className="rounded-lg bg-indigo-600 px-5 py-3 text-sm font-semibold text-white shadow-sm hover:bg-indigo-700"
              >
                + Add application
              </button>
              <SignOutButton />
            </div>
          </header>

          <nav
            aria-label="Dashboard sections"
            className="mb-6 flex gap-2 overflow-x-auto md:hidden"
          >
            {[
              ["Applications", "#applications"],
              ["Tasks", "/tasks"],
              ["Documents", "#documents"],
              ["Reminders", "#reminders"],
              ["Keywords", "#keyword-extractor"],
            ].map(([label, href]) => (
              <Link
                key={label}
                href={href}
                className="shrink-0 rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-slate-600"
              >
                {label}
              </Link>
            ))}
          </nav>

          {error && (
            <p
              role="alert"
              className="mb-5 rounded-lg border border-rose-200 bg-rose-50 p-3 text-sm text-rose-700"
            >
              {error}
            </p>
          )}

          {legacyError && (
            <p
              role="alert"
              className="mb-5 rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800"
            >
              Browser-saved applications could not be imported: {legacyError}.
              Your local data has not been changed.
            </p>
          )}

          {legacyApplications.length > 0 && (
            <div className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-indigo-100 bg-indigo-50 p-4">
              <p className="text-sm leading-6 text-indigo-900">
                {legacyApplications.length} application
                {legacyApplications.length === 1 ? "" : "s"} remain in this
                browser. They will stay untouched unless you import them.
              </p>
              <button
                type="button"
                disabled={isMutating}
                onClick={() =>
                  void importLegacyApplications(legacyApplications, true)
                }
                className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-60"
              >
                {isMutating ? "Importing..." : "Import browser applications"}
              </button>
            </div>
          )}

          {/* Add Application Form */}
          {showForm && (
            <form
              onSubmit={saveApplication}
              className="mb-8 grid gap-4 rounded-xl border border-slate-200 bg-white p-5 shadow-sm sm:grid-cols-2"
            >
              <div>
                <label className="mb-1 block text-sm font-medium">
                  Company
                </label>

                <input
                  value={company}
                  onChange={(e) => setCompany(e.target.value)}
                  placeholder="e.g. Google"
                  required
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 outline-none focus:border-indigo-500"
                />
              </div>

              <div>
                <label className="mb-1 block text-sm font-medium">
                  Job role
                </label>

                <input
                  value={role}
                  onChange={(e) => setRole(e.target.value)}
                  placeholder="e.g. Software Engineer"
                  required
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 outline-none focus:border-indigo-500"
                />
              </div>

              <div>
                <label
                  htmlFor="application-job-url"
                  className="mb-1 block text-sm font-medium"
                >
                  Job URL (optional)
                </label>
                <input
                  id="application-job-url"
                  type="url"
                  value={jobUrl}
                  onChange={(event) => setJobUrl(event.target.value)}
                  placeholder="https://company.example/jobs/123"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 outline-none focus:border-indigo-500"
                />
              </div>

              <div>
                <label className="mb-1 block text-sm font-medium">
                  Application stage
                </label>

                <select
                  value={stage}
                  onChange={(e) => {
                    if (isApplicationStage(e.target.value)) {
                      setStage(e.target.value);
                    }
                  }}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2"
                >
                  {applicationStages.map((item) => (
                    <option key={item}>{item}</option>
                  ))}
                </select>
              </div>

              <div>
                <label
                  htmlFor="application-date"
                  className="mb-1 block text-sm font-medium"
                >
                  Application date
                </label>
                <input
                  id="application-date"
                  type="date"
                  value={applicationDate}
                  onChange={(event) => setApplicationDate(event.target.value)}
                  required
                  className="w-full rounded-lg border border-slate-300 px-3 py-2"
                />
              </div>

              <div className="sm:col-span-2">
                <label
                  htmlFor="application-notes"
                  className="mb-1 block text-sm font-medium"
                >
                  Notes (optional)
                </label>
                <textarea
                  id="application-notes"
                  value={notes}
                  onChange={(event) => setNotes(event.target.value)}
                  rows={3}
                  maxLength={2000}
                  placeholder="Interview details, contacts, or follow-up notes"
                  className="w-full resize-y rounded-lg border border-slate-300 px-3 py-2 outline-none focus:border-indigo-500"
                />
              </div>

              <div className="flex items-end gap-2">
                <button
                  type="submit"
                  disabled={isMutating}
                  className="rounded-lg bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white disabled:opacity-60"
                >
                  {isMutating
                    ? "Saving..."
                    : editingApplicationId
                      ? "Save changes"
                      : "Save application"}
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setShowForm(false);
                    resetApplicationForm();
                  }}
                  className="rounded-lg border border-slate-300 px-5 py-2.5 text-sm"
                >
                  Cancel
                </button>
              </div>
            </form>
          )}

          {/* Statistics */}
          <div className="mb-8 grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
            {[
              {
                label: "Total applications",
                value: total,
                note: "All tracked applications",
                icon: "▤",
              },
              {
                label: "Interviews",
                value: interviews,
                note: "Interview stage",
                icon: "◉",
              },
              {
                label: "Offers received",
                value: offers,
                note: "Successful outcomes",
                icon: "✦",
              },
              {
                label: "Rejected",
                value: rejected,
                note: "Applications closed",
                icon: "↘",
              },
              {
                label: "Response rate",
                value: `${responseRate}%`,
                note: "Applications with an update",
                icon: "↗",
              },
            ].map((stat) => (
              <div
                key={stat.label}
                className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm"
              >
                <div className="flex items-center justify-between">
                  <p className="text-sm font-medium text-slate-500">
                    {stat.label}
                  </p>

                  <span className="text-xl text-indigo-600">
                    {stat.icon}
                  </span>
                </div>

                <p className="mt-3 text-3xl font-bold">
                  {stat.value}
                </p>

                <p className="mt-1 text-xs text-slate-400">
                  {stat.note}
                </p>
              </div>
            ))}
          </div>

          {/* Applications and Pipeline */}
          <div className="grid gap-6 xl:grid-cols-3">
            <div
              id="applications"
              className="scroll-mt-6 rounded-xl border border-slate-200 bg-white p-5 shadow-sm xl:col-span-2"
            >
              <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h3 className="text-lg font-bold">
                    Recent applications
                  </h3>

                  <p className="mt-1 text-sm text-slate-500">
                    Manage and update your applications.
                  </p>
                </div>

                <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-medium text-slate-600">
                  {filteredApplications.length} records
                </span>
              </div>

              <div className="mb-4 flex flex-col gap-3 sm:flex-row">
                <input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search company or role..."
                  className="min-w-0 flex-1 rounded-lg border border-slate-200 px-3 py-2 text-sm outline-none focus:border-indigo-500"
                />

                <select
                  value={filter}
                  onChange={(e) => {
                    const value = e.target.value;
                    setFilter(
                      value === "All" || isApplicationStage(value)
                        ? value
                        : "All"
                    );
                  }}
                  className="rounded-lg border border-slate-200 px-3 py-2 text-sm"
                >
                  <option>All</option>

                  {applicationStages.map((item) => (
                    <option key={item}>{item}</option>
                  ))}
                </select>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="border-b border-slate-100 text-xs uppercase text-slate-400">
                    <tr>
                      <th className="pb-3 pr-4 font-medium">
                        Company / Role
                      </th>

                      <th className="pb-3 pr-4 font-medium">
                        Date
                      </th>

                      <th className="pb-3 font-medium">
                        Stage
                      </th>
                      <th className="pb-3 pl-3 font-medium">
                        Action
                      </th>
                    </tr>
                  </thead>

                  <tbody className="divide-y divide-slate-100">
                    {filteredApplications.map((app) => (
                      <tr key={app.id}>
                        <td className="py-4 pr-4">
                          <p className="font-semibold">
                            {app.company}
                          </p>

                          <p className="mt-1 text-xs text-slate-500">
                            {app.role}
                          </p>
                          {app.notes && (
                            <p
                              className="mt-1 max-w-xs truncate text-xs text-slate-500"
                              title={app.notes}
                            >
                              {app.notes}
                            </p>
                          )}
                          {getSafeJobUrl(app.jobUrl) && (
                            <a
                              href={getSafeJobUrl(app.jobUrl) ?? undefined}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="mt-1 inline-block text-xs font-medium text-indigo-600 hover:text-indigo-700"
                            >
                              View job posting
                            </a>
                          )}
                        </td>

                        <td className="whitespace-nowrap py-4 pr-4 text-xs text-slate-500">
                          {app.date}
                        </td>

                        <td className="py-4">
                          <select
                            value={app.stage}
                            disabled={isMutating}
                            onChange={(e) => {
                              if (isApplicationStage(e.target.value)) {
                                void updateStage(app.id, e.target.value);
                              }
                            }}
                            className={`max-w-32 rounded-full border-0 px-2.5 py-1.5 text-xs font-semibold ${stageColors[app.stage]}`}
                          >
                            {applicationStages.map((item) => (
                              <option key={item}>{item}</option>
                            ))}
                          </select>
                        </td>
                        <td className="py-4 pl-3">
                          <button
                            type="button"
                            disabled={isMutating}
                            onClick={() => editApplication(app)}
                            className="rounded-md px-2 py-1 text-xs font-medium text-indigo-600 hover:bg-indigo-50 disabled:opacity-60"
                          >
                            Edit
                          </button>
                          <button
                            type="button"
                            disabled={isMutating}
                            onClick={() => void deleteApplication(app.id)}
                            aria-label={`Delete ${app.company} application`}
                            className="rounded-md px-2 py-1 text-xs font-medium text-rose-600 hover:bg-rose-50 disabled:opacity-60"
                          >
                            Delete
                          </button>
                        </td>
                      </tr>
                    ))}

                    {filteredApplications.length === 0 && (
                      <tr>
                        <td
                          colSpan={4}
                          className="py-8 text-center text-slate-400"
                        >
                          {applications.length === 0 ? (
                            <span className="inline-flex flex-col items-center gap-3">
                              <span>No applications yet.</span>
                              {!legacyApplications.length && (
                                <button
                                  type="button"
                                  disabled={isMutating}
                                  onClick={() =>
                                    void addSampleApplications()
                                  }
                                  className="rounded-lg border border-indigo-200 px-3 py-2 text-xs font-semibold text-indigo-700 hover:bg-indigo-50 disabled:opacity-60"
                                >
                                  {isMutating
                                    ? "Loading samples..."
                                    : "Add sample applications"}
                                </button>
                              )}
                            </span>
                          ) : (
                            "No applications found."
                          )}
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Application Pipeline */}
            <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
              <h3 className="text-lg font-bold">
                Application pipeline
              </h3>

              <p className="mt-1 text-sm text-slate-500">
                Your current progress by stage.
              </p>

              <div className="mt-6 space-y-5">
                {applicationStages.map((item) => {
                  const count = applications.filter(
                    (app) => app.stage === item
                  ).length;

                  const percent = total
                    ? (count / total) * 100
                    : 0;

                  return (
                    <div key={item}>
                      <div className="mb-2 flex justify-between text-sm">
                        <span className="font-medium">{item}</span>
                        <span className="text-slate-500">
                          {count}
                        </span>
                      </div>

                      <div className="h-2 overflow-hidden rounded-full bg-slate-100">
                        <div
                          className="h-full rounded-full bg-indigo-500 transition-all"
                          style={{ width: `${percent}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="mt-8 rounded-lg bg-indigo-50 p-4">
                <p className="text-sm font-semibold text-indigo-900">
                  Small steps add up.
                </p>

                <p className="mt-1 text-xs leading-5 text-indigo-700">
                  Keep your application stages updated to understand your job search progress.
                </p>
              </div>
            </div>
          </div>

          <DashboardExtras
            userId={auth.user.id}
            applications={applications}
          />

          <p className="mt-8 text-center text-xs text-slate-400">
            JobTrack MVP · Your job search, organized.
          </p>
        </section>
      </div>
    </main>
  );
}
