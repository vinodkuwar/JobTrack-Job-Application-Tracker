export const applicationStages = [
  "Applied",
  "Assessment",
  "Interview",
  "Offer",
  "Rejected",
] as const;

export type ApplicationStage = (typeof applicationStages)[number];

export type LegacyApplication = {
  company: string;
  role: string;
  stage: ApplicationStage;
  date: string;
};

export type LegacyTask = {
  title: string;
  dueDate: string;
  completed: boolean;
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isDateOnly(value: unknown): value is string {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return false;
  }

  const parsed = new Date(`${value}T00:00:00.000Z`);
  return (
    !Number.isNaN(parsed.getTime()) &&
    parsed.toISOString().slice(0, 10) === value
  );
}

export function isApplicationStage(
  value: unknown
): value is ApplicationStage {
  return (
    typeof value === "string" &&
    applicationStages.some((stage) => stage === value)
  );
}

export function parseLegacyApplications(
  serialized: string | null
): LegacyApplication[] {
  if (!serialized) {
    return [];
  }

  const parsed: unknown = JSON.parse(serialized);
  if (!Array.isArray(parsed)) {
    throw new Error("Saved application data is not a list.");
  }

  return parsed.map((value, index) => {
    if (!isRecord(value)) {
      throw new Error(`Saved application ${index + 1} is invalid.`);
    }

    const company = value.company;
    const role = value.role;
    const stage = value.stage;
    const date = value.date;

    if (
      typeof company !== "string" ||
      !company.trim() ||
      typeof role !== "string" ||
      !role.trim() ||
      !isApplicationStage(stage) ||
      !isDateOnly(date)
    ) {
      throw new Error(`Saved application ${index + 1} is invalid.`);
    }

    return { company: company.trim(), role: role.trim(), stage, date };
  });
}

export function parseLegacyTasks(serialized: string | null): LegacyTask[] {
  if (!serialized) {
    return [];
  }

  const parsed: unknown = JSON.parse(serialized);
  if (!Array.isArray(parsed)) {
    throw new Error("Saved task data is not a list.");
  }

  return parsed.map((value, index) => {
    if (!isRecord(value)) {
      throw new Error(`Saved task ${index + 1} is invalid.`);
    }

    const title = value.title;
    const dueDate = value.dueDate;
    const completed = value.completed;

    if (
      typeof title !== "string" ||
      !title.trim() ||
      !isDateOnly(dueDate) ||
      typeof completed !== "boolean"
    ) {
      throw new Error(`Saved task ${index + 1} is invalid.`);
    }

    return { title: title.trim(), dueDate, completed };
  });
}
