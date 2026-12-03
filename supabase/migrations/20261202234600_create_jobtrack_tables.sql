BEGIN;

CREATE TABLE public.profiles (
  user_id uuid PRIMARY KEY REFERENCES auth.users (id) ON DELETE CASCADE,
  full_name text,
  avatar_url text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.applications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users (id) ON DELETE CASCADE,
  company text NOT NULL CHECK (char_length(btrim(company)) > 0),
  role text NOT NULL CHECK (char_length(btrim(role)) > 0),
  stage text NOT NULL DEFAULT 'Applied'
    CHECK (stage IN ('Applied', 'Assessment', 'Interview', 'Offer', 'Rejected')),
  application_date date NOT NULL DEFAULT CURRENT_DATE,
  job_url text,
  notes text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT applications_user_id_id_key UNIQUE (user_id, id)
);

CREATE TABLE public.tasks (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users (id) ON DELETE CASCADE,
  application_id uuid,
  title text NOT NULL CHECK (char_length(btrim(title)) > 0),
  due_date date NOT NULL,
  completed boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT tasks_user_id_id_key UNIQUE (user_id, id),
  CONSTRAINT tasks_user_application_id_fkey
    FOREIGN KEY (user_id, application_id)
    REFERENCES public.applications (user_id, id)
    ON DELETE SET NULL (application_id)
);

CREATE TABLE public.documents (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users (id) ON DELETE CASCADE,
  application_id uuid,
  file_name text NOT NULL CHECK (char_length(btrim(file_name)) > 0),
  storage_path text NOT NULL CHECK (char_length(btrim(storage_path)) > 0),
  content_type text,
  file_size_bytes bigint CHECK (file_size_bytes IS NULL OR file_size_bytes >= 0),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT documents_user_storage_path_key UNIQUE (user_id, storage_path),
  CONSTRAINT documents_user_application_id_fkey
    FOREIGN KEY (user_id, application_id)
    REFERENCES public.applications (user_id, id)
    ON DELETE SET NULL (application_id)
);

CREATE TABLE public.reminders (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users (id) ON DELETE CASCADE,
  application_id uuid,
  task_id uuid,
  title text NOT NULL CHECK (char_length(btrim(title)) > 0),
  message text,
  remind_at timestamptz NOT NULL,
  dismissed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT reminders_user_application_id_fkey
    FOREIGN KEY (user_id, application_id)
    REFERENCES public.applications (user_id, id)
    ON DELETE SET NULL (application_id),
  CONSTRAINT reminders_user_task_id_fkey
    FOREIGN KEY (user_id, task_id)
    REFERENCES public.tasks (user_id, id)
    ON DELETE SET NULL (task_id)
);

GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE
  public.profiles,
  public.applications,
  public.tasks,
  public.documents,
  public.reminders
TO authenticated;

CREATE INDEX applications_user_id_application_date_idx
  ON public.applications (user_id, application_date DESC);
CREATE INDEX applications_user_id_stage_idx
  ON public.applications (user_id, stage);
CREATE INDEX tasks_user_id_due_date_idx
  ON public.tasks (user_id, due_date);
CREATE INDEX tasks_application_id_user_id_idx
  ON public.tasks (application_id, user_id)
  WHERE application_id IS NOT NULL;
CREATE INDEX documents_user_id_created_at_idx
  ON public.documents (user_id, created_at DESC);
CREATE INDEX documents_application_id_user_id_idx
  ON public.documents (application_id, user_id)
  WHERE application_id IS NOT NULL;
CREATE INDEX reminders_user_id_remind_at_idx
  ON public.reminders (user_id, remind_at)
  WHERE dismissed_at IS NULL;
CREATE INDEX reminders_application_id_user_id_idx
  ON public.reminders (application_id, user_id)
  WHERE application_id IS NOT NULL;
CREATE INDEX reminders_task_id_user_id_idx
  ON public.reminders (task_id, user_id)
  WHERE task_id IS NOT NULL;

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.applications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.tasks ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.documents ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.reminders ENABLE ROW LEVEL SECURITY;

CREATE POLICY profiles_select_own ON public.profiles
  FOR SELECT TO authenticated
  USING ((SELECT auth.uid()) = user_id);
CREATE POLICY profiles_insert_own ON public.profiles
  FOR INSERT TO authenticated
  WITH CHECK ((SELECT auth.uid()) = user_id);
CREATE POLICY profiles_update_own ON public.profiles
  FOR UPDATE TO authenticated
  USING ((SELECT auth.uid()) = user_id)
  WITH CHECK ((SELECT auth.uid()) = user_id);
CREATE POLICY profiles_delete_own ON public.profiles
  FOR DELETE TO authenticated
  USING ((SELECT auth.uid()) = user_id);

CREATE POLICY applications_select_own ON public.applications
  FOR SELECT TO authenticated
  USING ((SELECT auth.uid()) = user_id);
CREATE POLICY applications_insert_own ON public.applications
  FOR INSERT TO authenticated
  WITH CHECK ((SELECT auth.uid()) = user_id);
CREATE POLICY applications_update_own ON public.applications
  FOR UPDATE TO authenticated
  USING ((SELECT auth.uid()) = user_id)
  WITH CHECK ((SELECT auth.uid()) = user_id);
CREATE POLICY applications_delete_own ON public.applications
  FOR DELETE TO authenticated
  USING ((SELECT auth.uid()) = user_id);

CREATE POLICY tasks_select_own ON public.tasks
  FOR SELECT TO authenticated
  USING ((SELECT auth.uid()) = user_id);
CREATE POLICY tasks_insert_own ON public.tasks
  FOR INSERT TO authenticated
  WITH CHECK ((SELECT auth.uid()) = user_id);
CREATE POLICY tasks_update_own ON public.tasks
  FOR UPDATE TO authenticated
  USING ((SELECT auth.uid()) = user_id)
  WITH CHECK ((SELECT auth.uid()) = user_id);
CREATE POLICY tasks_delete_own ON public.tasks
  FOR DELETE TO authenticated
  USING ((SELECT auth.uid()) = user_id);

CREATE POLICY documents_select_own ON public.documents
  FOR SELECT TO authenticated
  USING ((SELECT auth.uid()) = user_id);
CREATE POLICY documents_insert_own ON public.documents
  FOR INSERT TO authenticated
  WITH CHECK ((SELECT auth.uid()) = user_id);
CREATE POLICY documents_update_own ON public.documents
  FOR UPDATE TO authenticated
  USING ((SELECT auth.uid()) = user_id)
  WITH CHECK ((SELECT auth.uid()) = user_id);
CREATE POLICY documents_delete_own ON public.documents
  FOR DELETE TO authenticated
  USING ((SELECT auth.uid()) = user_id);

CREATE POLICY reminders_select_own ON public.reminders
  FOR SELECT TO authenticated
  USING ((SELECT auth.uid()) = user_id);
CREATE POLICY reminders_insert_own ON public.reminders
  FOR INSERT TO authenticated
  WITH CHECK ((SELECT auth.uid()) = user_id);
CREATE POLICY reminders_update_own ON public.reminders
  FOR UPDATE TO authenticated
  USING ((SELECT auth.uid()) = user_id)
  WITH CHECK ((SELECT auth.uid()) = user_id);
CREATE POLICY reminders_delete_own ON public.reminders
  FOR DELETE TO authenticated
  USING ((SELECT auth.uid()) = user_id);

CREATE FUNCTION public.set_updated_at()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  NEW.updated_at = pg_catalog.now();
  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.set_updated_at() FROM PUBLIC;

CREATE TRIGGER profiles_set_updated_at
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
CREATE TRIGGER applications_set_updated_at
  BEFORE UPDATE ON public.applications
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
CREATE TRIGGER tasks_set_updated_at
  BEFORE UPDATE ON public.tasks
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
CREATE TRIGGER documents_set_updated_at
  BEFORE UPDATE ON public.documents
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
CREATE TRIGGER reminders_set_updated_at
  BEFORE UPDATE ON public.reminders
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

COMMIT;
