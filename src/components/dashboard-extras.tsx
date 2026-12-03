"use client";

import { useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";
import type { Database } from "@/lib/supabase/database.types";

type ApplicationOption = {
  id: string;
  company: string;
  role: string;
};

type TaskRow = Database["public"]["Tables"]["tasks"]["Row"];
type DocumentRow = Database["public"]["Tables"]["documents"]["Row"];
type ReminderRow = Database["public"]["Tables"]["reminders"]["Row"];

type DashboardExtrasProps = {
  userId: string;
  applications: ApplicationOption[];
};

const jobKeywords = [
  "Agile",
  "AWS",
  "Angular",
  "Azure",
  "Azure DevOps",
  "C",
  "C#",
  "C++",
  "CI/CD",
  "CSS",
  "Django",
  "Docker",
  "Express",
  "FastAPI",
  "Flask",
  "Flutter",
  "GCP",
  "Git",
  "GitHub Actions",
  "Go",
  "GraphQL",
  "HTML",
  "Java",
  "JavaScript",
  "Jest",
  "Kotlin",
  "Kubernetes",
  "Linux",
  "Machine Learning",
  "Microservices",
  "MongoDB",
  "MySQL",
  "Next.js",
  "Node.js",
  "Pandas",
  "PHP",
  "Playwright",
  "PostgreSQL",
  "Python",
  "PyTorch",
  "React",
  "React Native",
  "Redis",
  "REST API",
  "Ruby",
  "Rust",
  "Salesforce",
  "Scrum",
  "Selenium",
  "Svelte",
  "Spring Boot",
  "SQL",
  "Swift",
  "Tailwind CSS",
  "TensorFlow",
  "Terraform",
  "TypeScript",
  "Vitest",
  "Vue",
  ".NET",
];

function containsKeyword(text: string, keyword: string) {
  const escapedKeyword = keyword.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const rightBoundary =
    keyword === "C" ? "(?=$|[^a-z0-9+#])" : "(?=$|[^a-z0-9])";
  return new RegExp(
    `(^|[^a-z0-9])${escapedKeyword}${rightBoundary}`,
    "i"
  ).test(text);
}

function getErrorMessage(error: unknown) {
  return error instanceof Error
    ? error.message
    : "Something went wrong. Please try again.";
}

function formatReminderDate(value: string) {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? value : date.toLocaleString();
}

export function DashboardExtras({
  userId,
  applications,
}: DashboardExtrasProps) {
  const [tasks, setTasks] = useState<TaskRow[]>([]);
  const [documents, setDocuments] = useState<DocumentRow[]>([]);
  const [reminders, setReminders] = useState<ReminderRow[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [mutating, setMutating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [documentName, setDocumentName] = useState("");
  const [documentApplicationId, setDocumentApplicationId] = useState("");
  const [reminderTitle, setReminderTitle] = useState("");
  const [reminderMessage, setReminderMessage] = useState("");
  const [reminderAt, setReminderAt] = useState("");
  const [reminderApplicationId, setReminderApplicationId] = useState("");
  const [reminderTaskId, setReminderTaskId] = useState("");
  const [jobDescription, setJobDescription] = useState("");
  const [extractedKeywords, setExtractedKeywords] = useState<string[]>([]);
  const [didExtractKeywords, setDidExtractKeywords] = useState(false);
  const [keywordError, setKeywordError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;

    async function loadDashboardData() {
      try {
        const supabase = createClient();
        const [taskResult, documentResult, reminderResult] =
          await Promise.all([
            supabase
              .from("tasks")
              .select("*")
              .eq("user_id", userId)
              .order("due_date", { ascending: true }),
            supabase
              .from("documents")
              .select("*")
              .eq("user_id", userId)
              .order("created_at", { ascending: false }),
            supabase
              .from("reminders")
              .select("*")
              .eq("user_id", userId)
              .order("remind_at", { ascending: true }),
          ]);

        if (taskResult.error) {
          throw new Error(`Tasks: ${taskResult.error.message}`);
        }
        if (documentResult.error) {
          throw new Error(`Documents: ${documentResult.error.message}`);
        }
        if (reminderResult.error) {
          throw new Error(`Reminders: ${reminderResult.error.message}`);
        }

        if (active) {
          setTasks(taskResult.data ?? []);
          setDocuments(documentResult.data ?? []);
          setReminders(reminderResult.data ?? []);
        }
      } catch (caughtError) {
        if (active) {
          setError(getErrorMessage(caughtError));
        }
      } finally {
        if (active) {
          setLoaded(true);
        }
      }
    }

    void loadDashboardData();
    return () => {
      active = false;
    };
  }, [userId]);

  async function addDocument(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!documentName.trim()) {
      setError("Enter a document name to save its metadata.");
      return;
    }

    setMutating(true);
    setError(null);
    try {
      const { data, error: insertError } = await createClient()
        .from("documents")
        .insert({
          user_id: userId,
          application_id: documentApplicationId || null,
          file_name: documentName.trim(),
          storage_path: `metadata-only/${window.crypto.randomUUID()}`,
        })
        .select("*")
        .single();

      if (insertError) {
        throw new Error(insertError.message);
      }

      setDocuments((current) => [data, ...current]);
      setDocumentName("");
      setDocumentApplicationId("");
    } catch (caughtError) {
      setError(getErrorMessage(caughtError));
    } finally {
      setMutating(false);
    }
  }

  async function deleteDocument(id: string) {
    setMutating(true);
    setError(null);
    try {
      const { data, error: deleteError } = await createClient()
        .from("documents")
        .delete()
        .eq("id", id)
        .eq("user_id", userId)
        .select("id");

      if (deleteError) {
        throw new Error(deleteError.message);
      }
      if (!data?.length) {
        throw new Error("The document record was not found or could not be deleted.");
      }

      setDocuments((current) => current.filter((document) => document.id !== id));
    } catch (caughtError) {
      setError(getErrorMessage(caughtError));
    } finally {
      setMutating(false);
    }
  }

  async function addReminder(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!reminderTitle.trim()) {
      setError("Enter a reminder title.");
      return;
    }

    const remindAtDate = new Date(reminderAt);
    if (
      !reminderAt ||
      Number.isNaN(remindAtDate.getTime()) ||
      remindAtDate.getTime() <= Date.now()
    ) {
      setError("Enter a reminder time in the future.");
      return;
    }

    setMutating(true);
    setError(null);
    try {
      const { data, error: insertError } = await createClient()
        .from("reminders")
        .insert({
          user_id: userId,
          application_id: reminderApplicationId || null,
          task_id: reminderTaskId || null,
          title: reminderTitle.trim(),
          message: reminderMessage.trim() || null,
          remind_at: remindAtDate.toISOString(),
        })
        .select("*")
        .single();

      if (insertError) {
        throw new Error(insertError.message);
      }

      setReminders((current) =>
        [...current, data].sort(
          (left, right) =>
            new Date(left.remind_at).getTime() -
            new Date(right.remind_at).getTime()
        )
      );
      setReminderTitle("");
      setReminderMessage("");
      setReminderAt("");
      setReminderApplicationId("");
      setReminderTaskId("");
    } catch (caughtError) {
      setError(getErrorMessage(caughtError));
    } finally {
      setMutating(false);
    }
  }

  async function dismissReminder(id: string) {
    setMutating(true);
    setError(null);
    try {
      const { data, error: updateError } = await createClient()
        .from("reminders")
        .update({ dismissed_at: new Date().toISOString() })
        .eq("id", id)
        .eq("user_id", userId)
        .select("*")
        .single();

      if (updateError) {
        throw new Error(updateError.message);
      }
      setReminders((current) =>
        current.map((reminder) => (reminder.id === id ? data : reminder))
      );
    } catch (caughtError) {
      setError(getErrorMessage(caughtError));
    } finally {
      setMutating(false);
    }
  }

  async function deleteReminder(id: string) {
    setMutating(true);
    setError(null);
    try {
      const { data, error: deleteError } = await createClient()
        .from("reminders")
        .delete()
        .eq("id", id)
        .eq("user_id", userId)
        .select("id");

      if (deleteError) {
        throw new Error(deleteError.message);
      }
      if (!data?.length) {
        throw new Error("The reminder was not found or could not be deleted.");
      }

      setReminders((current) =>
        current.filter((reminder) => reminder.id !== id)
      );
    } catch (caughtError) {
      setError(getErrorMessage(caughtError));
    } finally {
      setMutating(false);
    }
  }

  function extractKeywords(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const text = jobDescription.trim();
    if (!text) {
      setKeywordError("Paste a job description to find relevant keywords.");
      setDidExtractKeywords(false);
      return;
    }

    setKeywordError(null);
    setExtractedKeywords(
      jobKeywords.filter((keyword) => containsKeyword(text, keyword))
    );
    setDidExtractKeywords(true);
  }

  const openTasks = tasks.filter((task) => !task.completed).slice(0, 5);
  const pendingReminders = reminders.filter(
    (reminder) => !reminder.dismissed_at
  );
  const completedReminders = reminders.filter(
    (reminder) => Boolean(reminder.dismissed_at)
  );

  return (
    <div className="mt-8 space-y-6">
      {error && (
        <p
          role="alert"
          className="rounded-lg border border-rose-200 bg-rose-50 p-3 text-sm text-rose-700"
        >
          {error}
        </p>
      )}

      <div className="grid gap-6 xl:grid-cols-2">
        <section
          id="tasks"
          className="scroll-mt-6 rounded-xl border border-slate-200 bg-white p-5 shadow-sm"
        >
          <div className="mb-4 flex items-center justify-between gap-3">
            <div>
              <h3 className="text-lg font-bold">Upcoming tasks</h3>
              <p className="mt-1 text-sm text-slate-500">
                Open tasks ordered by due date.
              </p>
            </div>
            <Link
              href="/tasks"
              className="text-sm font-semibold text-indigo-600 hover:text-indigo-700"
            >
              Manage tasks
            </Link>
          </div>
          {!loaded ? (
            <p className="py-5 text-sm text-slate-400">Loading tasks...</p>
          ) : openTasks.length === 0 ? (
            <p className="py-5 text-sm text-slate-500">
              No open tasks. Add one from the Tasks page.
            </p>
          ) : (
            <ul className="divide-y divide-slate-100">
              {openTasks.map((task) => (
                <li
                  key={task.id}
                  className="flex items-center justify-between gap-4 py-3"
                >
                  <span className="min-w-0 truncate text-sm font-medium text-slate-700">
                    {task.title}
                  </span>
                  <time className="shrink-0 text-xs text-slate-500">
                    {task.due_date}
                  </time>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section
          id="reminders"
          className="scroll-mt-6 rounded-xl border border-slate-200 bg-white p-5 shadow-sm"
        >
          <div className="mb-4">
            <h3 className="text-lg font-bold">Pending reminders</h3>
            <p className="mt-1 text-sm text-slate-500">
              In-app reminders only; email notifications are not configured.
            </p>
          </div>

          {!loaded ? (
            <p className="py-4 text-sm text-slate-400">
              Loading reminders...
            </p>
          ) : pendingReminders.length === 0 ? (
            <p className="py-4 text-sm text-slate-500">
              No pending reminders. Add one below when you need a follow-up.
            </p>
          ) : (
            <ul className="mb-4 divide-y divide-slate-100">
              {pendingReminders.map((reminder) => (
                <li
                  key={reminder.id}
                  className="flex items-start justify-between gap-3 py-3"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-slate-800">
                      {reminder.title}
                    </p>
                    <div className="mt-1 flex flex-wrap items-center gap-2">
                      <time className="text-xs text-slate-500">
                        {formatReminderDate(reminder.remind_at)}
                      </time>
                    </div>
                    {reminder.message && (
                      <p className="mt-1 text-sm text-slate-600">
                        {reminder.message}
                      </p>
                    )}
                  </div>
                  <div className="flex shrink-0 items-center gap-2">
                    <button
                      type="button"
                      disabled={mutating}
                      onClick={() => void dismissReminder(reminder.id)}
                      className="text-xs font-medium text-indigo-600 hover:text-indigo-700 disabled:opacity-60"
                    >
                      Complete
                    </button>
                    <button
                      type="button"
                      disabled={mutating}
                      onClick={() => void deleteReminder(reminder.id)}
                      className="text-xs font-medium text-rose-600 hover:text-rose-700 disabled:opacity-60"
                    >
                      Delete
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}

          {completedReminders.length > 0 && (
            <details className="mb-4 rounded-lg border border-slate-100 px-3">
              <summary className="cursor-pointer py-3 text-sm font-medium text-slate-600">
                Completed reminders ({completedReminders.length})
              </summary>
              <ul className="divide-y divide-slate-100">
                {completedReminders.map((reminder) => (
                  <li
                    key={reminder.id}
                    className="flex items-center justify-between gap-3 py-3"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-slate-600">
                        {reminder.title}
                      </p>
                      <time className="mt-1 block text-xs text-slate-400">
                        {formatReminderDate(reminder.remind_at)}
                      </time>
                    </div>
                    <button
                      type="button"
                      disabled={mutating}
                      onClick={() => void deleteReminder(reminder.id)}
                      className="shrink-0 text-xs font-medium text-rose-600 hover:text-rose-700 disabled:opacity-60"
                    >
                      Delete
                    </button>
                  </li>
                ))}
              </ul>
            </details>
          )}

          <form onSubmit={addReminder} className="space-y-3 border-t border-slate-100 pt-4">
            <input
              value={reminderTitle}
              onChange={(event) => setReminderTitle(event.target.value)}
              placeholder="Reminder title"
              aria-label="Reminder title"
              required
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-indigo-500"
            />
            <input
              type="datetime-local"
              value={reminderAt}
              onChange={(event) => setReminderAt(event.target.value)}
              aria-label="Reminder date and time"
              required
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-indigo-500"
            />
            <input
              value={reminderMessage}
              onChange={(event) => setReminderMessage(event.target.value)}
              placeholder="Optional note"
              aria-label="Optional reminder note"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-indigo-500"
            />
            <div className="grid gap-3 sm:grid-cols-2">
              <select
                value={reminderApplicationId}
                onChange={(event) =>
                  setReminderApplicationId(event.target.value)
                }
                aria-label="Link reminder to an application"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              >
                <option value="">No application</option>
                {applications.map((application) => (
                  <option key={application.id} value={application.id}>
                    {application.company} — {application.role}
                  </option>
                ))}
              </select>
              <select
                value={reminderTaskId}
                onChange={(event) => setReminderTaskId(event.target.value)}
                aria-label="Link reminder to a task"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              >
                <option value="">No task</option>
                {tasks.map((task) => (
                  <option key={task.id} value={task.id}>
                    {task.title}
                  </option>
                ))}
              </select>
            </div>
            <button
              type="submit"
              disabled={mutating}
              className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-60"
            >
              {mutating ? "Saving..." : "Add reminder"}
            </button>
          </form>
        </section>
      </div>

      <section
        id="documents"
        className="scroll-mt-6 rounded-xl border border-slate-200 bg-white p-5 shadow-sm"
      >
        <div className="mb-4">
          <h3 className="text-lg font-bold">Documents</h3>
          <p className="mt-1 rounded-lg bg-amber-50 p-3 text-sm leading-5 text-amber-800">
            Storage upload is not configured. You can save document metadata
            only; no file is uploaded or stored by JobTrack.
          </p>
        </div>

        <form
          onSubmit={addDocument}
          className="mb-5 grid gap-3 sm:grid-cols-[1fr_1fr_auto]"
        >
          <input
            value={documentName}
            onChange={(event) => setDocumentName(event.target.value)}
            placeholder="Document name (e.g. Resume - Backend)"
            aria-label="Document name"
            required
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-indigo-500"
          />
          <select
            value={documentApplicationId}
            onChange={(event) => setDocumentApplicationId(event.target.value)}
            aria-label="Associate document with an application"
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
          >
            <option value="">No linked application</option>
            {applications.map((application) => (
              <option key={application.id} value={application.id}>
                {application.company} — {application.role}
              </option>
            ))}
          </select>
          <button
            type="submit"
            disabled={mutating}
            className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-60"
          >
            {mutating ? "Saving..." : "Save metadata"}
          </button>
        </form>

        {!loaded ? (
          <p className="py-4 text-sm text-slate-400">Loading documents...</p>
        ) : documents.length === 0 ? (
          <p className="py-4 text-sm text-slate-500">
            No document metadata yet.
          </p>
        ) : (
          <ul className="divide-y divide-slate-100">
            {documents.map((document) => {
              const application = applications.find(
                (item) => item.id === document.application_id
              );
              return (
                <li
                  key={document.id}
                  className="flex flex-wrap items-center justify-between gap-3 py-3"
                >
                  <div>
                    <p className="font-medium text-slate-800">
                      {document.file_name}
                    </p>
                    <p className="mt-1 text-xs text-slate-500">
                      Metadata only ·{" "}
                      {application
                        ? `${application.company} — ${application.role}`
                        : "No linked application"}
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={mutating}
                    onClick={() => void deleteDocument(document.id)}
                    className="rounded-md px-2 py-1 text-xs font-medium text-rose-600 hover:bg-rose-50 disabled:opacity-60"
                  >
                    Delete metadata
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <section
        id="keyword-extractor"
        className="scroll-mt-6 rounded-xl border border-slate-200 bg-white p-5 shadow-sm"
      >
        <div className="mb-4">
          <h3 className="text-lg font-bold">Job description keywords</h3>
          <p className="mt-1 text-sm text-slate-500">
            Find matching skills locally in a job description. Text is not sent
            to an external service.
          </p>
        </div>

        <form onSubmit={extractKeywords} className="space-y-3">
          <label htmlFor="job-description" className="sr-only">
            Paste job description
          </label>
          <textarea
            id="job-description"
            value={jobDescription}
            onChange={(event) => {
              setJobDescription(event.target.value);
              setDidExtractKeywords(false);
            }}
            maxLength={10000}
            rows={6}
            placeholder="Paste a job description here (up to 10,000 characters)..."
            className="w-full resize-y rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-indigo-500"
          />
          {keywordError && (
            <p role="alert" className="text-sm text-rose-700">
              {keywordError}
            </p>
          )}
          <button
            type="submit"
            className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700"
          >
            Extract keywords
          </button>
        </form>

        {didExtractKeywords && (
          <div className="mt-4" role="status" aria-live="polite">
            {extractedKeywords.length === 0 ? (
              <p className="text-sm text-slate-500">
                No matching keywords from the built-in skills list were found.
              </p>
            ) : (
              <>
                <p className="mb-2 text-sm font-medium text-slate-700">
                  Found {extractedKeywords.length} keyword
                  {extractedKeywords.length === 1 ? "" : "s"}:
                </p>
                <ul className="flex flex-wrap gap-2">
                  {extractedKeywords.map((keyword) => (
                    <li
                      key={keyword}
                      className="rounded-full bg-indigo-50 px-3 py-1 text-sm font-medium text-indigo-700"
                    >
                      {keyword}
                    </li>
                  ))}
                </ul>
              </>
            )}
          </div>
        )}
      </section>
    </div>
  );
}
