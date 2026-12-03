"use client";

import { useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { SignOutButton } from "@/components/sign-out-button";
import { SupabaseSetupMessage } from "@/components/supabase-setup-message";
import { createClient } from "@/lib/supabase/client";
import type { Database } from "@/lib/supabase/database.types";
import {
  parseLegacyTasks,
  type LegacyTask,
} from "@/lib/supabase/legacy-data";
import { useCurrentUser } from "@/lib/supabase/use-current-user";

type TaskRow = Database["public"]["Tables"]["tasks"]["Row"];

type Task = {
  id: string;
  title: string;
  dueDate: string;
  completed: boolean;
  applicationId: string | null;
};

type ApplicationOption = {
  id: string;
  company: string;
  role: string;
};

function toTask(row: TaskRow): Task {
  return {
    id: row.id,
    title: row.title,
    dueDate: row.due_date,
    completed: row.completed,
    applicationId: row.application_id,
  };
}

function sortTasksByDueDate(tasks: Task[]) {
  return [...tasks].sort((left, right) =>
    left.dueDate.localeCompare(right.dueDate)
  );
}

function getErrorMessage(error: unknown) {
  return error instanceof Error
    ? error.message
    : "Something went wrong. Please try again.";
}

export default function TasksPage() {
  const auth = useCurrentUser();
  const userId = auth.status === "ready" ? auth.user.id : null;
  const [tasks, setTasks] = useState<Task[]>([]);
  const [applications, setApplications] = useState<ApplicationOption[]>([]);
  const [legacyTasks, setLegacyTasks] = useState<LegacyTask[]>([]);
  const [title, setTitle] = useState("");
  const [dueDate, setDueDate] = useState("");
  const [applicationId, setApplicationId] = useState("");
  const [editingTaskId, setEditingTaskId] = useState<string | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [isMutating, setIsMutating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [legacyError, setLegacyError] = useState<string | null>(null);

  useEffect(() => {
    if (!userId) {
      return;
    }

    const ownerId = userId;
    let active = true;

    async function loadTasks() {
      try {
        const supabase = createClient();
        const [taskResult, applicationResult] = await Promise.all([
          supabase
            .from("tasks")
            .select("*")
            .eq("user_id", ownerId)
            .order("due_date", { ascending: true }),
          supabase
            .from("applications")
            .select("id, company, role")
            .eq("user_id", ownerId)
            .order("company", { ascending: true }),
        ]);

        if (taskResult.error) {
          throw new Error(taskResult.error.message);
        }
        if (applicationResult.error) {
          throw new Error(applicationResult.error.message);
        }

        if (!active) {
          return;
        }
        setTasks((taskResult.data ?? []).map(toTask));
        setApplications(applicationResult.data ?? []);

        try {
          const importMarker = `jobtrack:tasks-imported:${ownerId}`;
          if (window.localStorage.getItem(importMarker) !== "done") {
            setLegacyTasks(
              parseLegacyTasks(window.localStorage.getItem("jobtrack-tasks"))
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
          setLoaded(true);
        }
      }
    }

    void loadTasks();
    return () => {
      active = false;
    };
  }, [userId]);

  function resetTaskForm() {
    setTitle("");
    setDueDate("");
    setApplicationId("");
    setEditingTaskId(null);
  }

  function editTask(task: Task) {
    setTitle(task.title);
    setDueDate(task.dueDate);
    setApplicationId(task.applicationId ?? "");
    setEditingTaskId(task.id);
  }

  async function saveTask(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!userId) {
      return;
    }
    if (!title.trim() || !dueDate) {
      setError("Enter a task name and due date.");
      return;
    }

    setIsMutating(true);
    setError(null);
    try {
      if (editingTaskId) {
        const { data, error: updateError } = await createClient()
          .from("tasks")
          .update({
            title: title.trim(),
            due_date: dueDate,
            application_id: applicationId || null,
          })
          .eq("id", editingTaskId)
          .eq("user_id", userId)
          .select("*")
          .single();

        if (updateError) {
          throw new Error(updateError.message);
        }

        const updatedTask = toTask(data);
        setTasks((previous) =>
          sortTasksByDueDate(
            previous.map((task) =>
              task.id === updatedTask.id ? updatedTask : task
            )
          )
        );
      } else {
        const { data, error: insertError } = await createClient()
          .from("tasks")
          .insert({
            user_id: userId,
            title: title.trim(),
            due_date: dueDate,
            application_id: applicationId || null,
            completed: false,
          })
          .select("*")
          .single();

        if (insertError) {
          throw new Error(insertError.message);
        }

        setTasks((previous) =>
          sortTasksByDueDate([...previous, toTask(data)])
        );
      }
      resetTaskForm();
    } catch (caughtError) {
      setError(getErrorMessage(caughtError));
    } finally {
      setIsMutating(false);
    }
  }

  async function toggleTask(task: Task) {
    if (!userId) {
      return;
    }

    setIsMutating(true);
    setError(null);
    try {
      const { data, error: updateError } = await createClient()
        .from("tasks")
        .update({ completed: !task.completed })
        .eq("id", task.id)
        .eq("user_id", userId)
        .select("*")
        .single();

      if (updateError) {
        throw new Error(updateError.message);
      }

      const updatedTask = toTask(data);
      setTasks((previous) =>
        previous.map((item) => (item.id === task.id ? updatedTask : item))
      );
    } catch (caughtError) {
      setError(getErrorMessage(caughtError));
    } finally {
      setIsMutating(false);
    }
  }

  async function deleteTask(id: string) {
    if (!userId) {
      return;
    }

    setIsMutating(true);
    setError(null);
    try {
      const { data, error: deleteError } = await createClient()
        .from("tasks")
        .delete()
        .eq("id", id)
        .eq("user_id", userId)
        .select("id");

      if (deleteError) {
        throw new Error(deleteError.message);
      }
      if (!data?.length) {
        throw new Error("The task was not found or could not be deleted.");
      }

      setTasks((previous) => previous.filter((task) => task.id !== id));
    } catch (caughtError) {
      setError(getErrorMessage(caughtError));
    } finally {
      setIsMutating(false);
    }
  }

  async function importLegacyTasks() {
    if (!userId || !legacyTasks.length) {
      return;
    }

    setIsMutating(true);
    setError(null);
    try {
      const { data, error: insertError } = await createClient()
        .from("tasks")
        .insert(
          legacyTasks.map((task) => ({
            user_id: userId,
            title: task.title,
            due_date: task.dueDate,
            completed: task.completed,
          }))
        )
        .select("*");

      if (insertError) {
        throw new Error(insertError.message);
      }

      setTasks((previous) =>
        sortTasksByDueDate([...previous, ...(data ?? []).map(toTask)])
      );
      setLegacyTasks([]);
      try {
        window.localStorage.setItem(
          `jobtrack:tasks-imported:${userId}`,
          "done"
        );
      } catch (caughtError) {
        setLegacyError(
          `Import succeeded, but this browser could not save the import marker: ${getErrorMessage(caughtError)}`
        );
      }
    } catch (caughtError) {
      setError(getErrorMessage(caughtError));
    } finally {
      setIsMutating(false);
    }
  }

  const completedCount = tasks.filter((task) => task.completed).length;

  if (auth.status === "missing-config") {
    return <SupabaseSetupMessage />;
  }

  if (auth.status === "loading" || !loaded) {
    return (
      <main className="p-8 text-slate-500">Loading your tasks...</main>
    );
  }

  if (auth.status === "error") {
    return (
      <main className="flex min-h-screen items-center justify-center bg-gray-100 p-6">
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
    <main className="min-h-screen bg-gray-100 p-6 md:p-10">
      <div className="mx-auto max-w-4xl">
        <header className="flex flex-wrap items-center justify-between gap-4">
          <Link href="/" className="text-blue-600 hover:underline">
            ← Back to Dashboard
          </Link>
          <SignOutButton />
        </header>

        <h1 className="mt-5 text-3xl font-bold text-gray-800">My Tasks</h1>

        <p className="mt-2 text-gray-600">
          Organize and track your job search activities.
        </p>

        {error && (
          <p
            role="alert"
            className="mt-5 rounded-lg border border-rose-200 bg-rose-50 p-3 text-sm text-rose-700"
          >
            {error}
          </p>
        )}

        {legacyError && (
          <p
            role="alert"
            className="mt-5 rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800"
          >
            {legacyError}. Browser-saved tasks have not been changed.
          </p>
        )}

        {legacyTasks.length > 0 && (
          <div className="mt-5 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-blue-100 bg-blue-50 p-4">
            <p className="text-sm leading-6 text-blue-900">
              {legacyTasks.length} task{legacyTasks.length === 1 ? "" : "s"}{" "}
              remain in this browser. They will stay untouched unless you
              import them.
            </p>
            <button
              type="button"
              onClick={() => void importLegacyTasks()}
              disabled={isMutating}
              className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-60"
            >
              {isMutating ? "Importing..." : "Import browser tasks"}
            </button>
          </div>
        )}

        <div className="mt-6 grid grid-cols-2 gap-4">
          <div className="rounded-xl bg-white p-5 shadow-sm">
            <p className="text-sm text-gray-500">Total Tasks</p>
            <p className="mt-2 text-3xl font-bold text-gray-800">
              {tasks.length}
            </p>
          </div>

          <div className="rounded-xl bg-white p-5 shadow-sm">
            <p className="text-sm text-gray-500">Completed Tasks</p>
            <p className="mt-2 text-3xl font-bold text-green-600">
              {completedCount}
            </p>
          </div>
        </div>

        <form
          onSubmit={saveTask}
          className="mt-8 rounded-xl bg-white p-6 shadow-sm"
        >
          <h2 className="mb-4 text-xl font-semibold text-gray-800">
            {editingTaskId ? "Edit Task" : "Add a New Task"}
          </h2>

          <label
            htmlFor="task-title"
            className="mb-2 block text-sm font-medium text-gray-700"
          >
            Task Name
          </label>

          <input
            id="task-title"
            type="text"
            value={title}
            onChange={(event) => setTitle(event.target.value)}
            placeholder="Example: Prepare for Java interview"
            className="mb-4 w-full rounded-lg border border-gray-300 p-3 text-gray-800 outline-none focus:border-blue-500"
            required
          />

          <label
            htmlFor="task-application"
            className="mb-2 block text-sm font-medium text-gray-700"
          >
            Link to application (optional)
          </label>

          <select
            id="task-application"
            value={applicationId}
            onChange={(event) => setApplicationId(event.target.value)}
            className="mb-4 w-full rounded-lg border border-gray-300 p-3 text-gray-800 outline-none focus:border-blue-500"
          >
            <option value="">No linked application</option>
            {applications.map((application) => (
              <option key={application.id} value={application.id}>
                {application.company} — {application.role}
              </option>
            ))}
          </select>

          <label
            htmlFor="task-due-date"
            className="mb-2 block text-sm font-medium text-gray-700"
          >
            Due Date
          </label>

          <input
            id="task-due-date"
            type="date"
            value={dueDate}
            onChange={(event) => setDueDate(event.target.value)}
            className="mb-5 w-full rounded-lg border border-gray-300 p-3 text-gray-800 outline-none focus:border-blue-500"
            required
          />

          <button
            type="submit"
            disabled={isMutating}
            className="rounded-lg bg-blue-600 px-6 py-3 font-medium text-white hover:bg-blue-700 disabled:opacity-60"
          >
            {isMutating
              ? "Saving..."
              : editingTaskId
                ? "Save Changes"
                : "+ Add Task"}
          </button>
          {editingTaskId && (
            <button
              type="button"
              onClick={resetTaskForm}
              disabled={isMutating}
              className="ml-3 rounded-lg border border-gray-300 px-6 py-3 font-medium text-gray-700 hover:bg-gray-50 disabled:opacity-60"
            >
              Cancel
            </button>
          )}
        </form>

        <section className="mt-8 rounded-xl bg-white p-6 shadow-sm">
          <h2 className="mb-5 text-xl font-semibold text-gray-800">
            Your Tasks
          </h2>

          {tasks.length === 0 ? (
            <p className="py-8 text-center text-gray-500">
              No tasks yet. Add your first task above!
            </p>
          ) : (
            <div className="space-y-3">
              {tasks.map((task) => (
                <div
                  key={task.id}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-gray-200 p-4"
                >
                  <div className="flex items-center gap-3">
                    <input
                      type="checkbox"
                      checked={task.completed}
                      disabled={isMutating}
                      onChange={() => void toggleTask(task)}
                      aria-label={`Mark ${task.title} as ${
                        task.completed ? "incomplete" : "complete"
                      }`}
                      className="h-5 w-5"
                    />

                    <div>
                      <p
                        className={`font-medium ${
                          task.completed
                            ? "text-gray-400 line-through"
                            : "text-gray-800"
                        }`}
                      >
                        {task.title}
                      </p>

                      <p className="mt-1 text-sm text-gray-500">
                        Due: {task.dueDate}
                      </p>
                      {task.applicationId && (
                        <p className="mt-1 text-xs text-indigo-600">
                          {applications.find(
                            (application) =>
                              application.id === task.applicationId
                          )?.company ?? "Linked application"}
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => editTask(task)}
                      disabled={isMutating}
                      className="rounded-lg bg-blue-50 px-4 py-2 text-sm font-medium text-blue-700 hover:bg-blue-100 disabled:opacity-60"
                    >
                      Edit
                    </button>
                    <button
                      type="button"
                      onClick={() => void deleteTask(task.id)}
                      disabled={isMutating}
                      className="rounded-lg bg-red-50 px-4 py-2 text-sm font-medium text-red-600 hover:bg-red-100 disabled:opacity-60"
                    >
                      Delete
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </main>
  );
}
