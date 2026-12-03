# JobTrack — Job Application Tracker Portal

JobTrack is a full-stack job search workspace built for tracking job applications, follow-up tasks, reminders, and document metadata. It is a college Full Stack Development project using Next.js and Supabase.

## Problem statement

Job seekers often track applications, interview dates, follow-ups, and documents in separate spreadsheets, notes, or browser storage. This makes it difficult to see the status of a search, remember next steps, and keep related information together.

JobTrack provides one authenticated workspace for recording applications and their stages, managing related tasks, and reviewing progress from a dashboard.

## Project objectives

- Keep application details and stages organized.
- Track due dates and connect tasks to applications.
- Summarize application progress with dashboard statistics and a stage pipeline.
- Store each account's records in Supabase with Row Level Security (RLS).
- Provide in-app reminders and a local job-description keyword helper.
- Make the current limitations visible rather than implying unavailable services are active.

## Implemented features

### Authentication

- Email and password sign-up, sign-in, and sign-out with Supabase Auth.
- Protected dashboard and Tasks page.
- Forgot-password and reset-password pages using Supabase Auth.
- Authentication sessions use the Next.js App Router integration from `@supabase/ssr`.

### Dashboard and applications

- Create, view, edit, and delete application records.
- Track company, job title, application date, optional job URL, notes, and stage.
- Supported stages: Applied, Assessment, Interview, Offer, and Rejected.
- Search applications and filter by stage.
- Dashboard totals for applications, interviews, offers, rejections, and response rate.
- Visual application-stage distribution and recent applications.
- Optional, explicit import of older application data from this browser. Existing browser data is not silently migrated or deleted.

### Tasks

- Create, edit, complete, and delete tasks.
- Set a due date and optionally link a task to one of the user's applications.
- Tasks are stored in Supabase and ordered by due date.
- Optional, explicit import of older browser-stored tasks.

### Reminders

- Create reminders with a date and time, optional note, and optional application/task links.
- Review pending and completed reminders; complete or delete them.
- Reminders are in-app records only. Scheduled email, push, and background notifications are not implemented.

### Documents

- Save and delete document metadata and optionally associate it with an application.
- **File uploads are not implemented.** The current interface clearly identifies these entries as metadata only; no document file is uploaded or stored.

### Job-description keyword finder

- Paste a job description and extract matches from a built-in list of common technical skills.
- Processing runs locally in the browser. The description is not sent to an AI service or external API.
- This is dictionary matching, not a complete language-processing or résumé-matching system.

## Technologies

- Next.js 16 App Router
- React 19
- TypeScript
- Tailwind CSS 4
- Supabase Auth and PostgreSQL
- `@supabase/supabase-js` and `@supabase/ssr`

## Architecture

- `src/app/` contains the dashboard, login, password recovery, and Tasks routes.
- Client-side features use a shared Supabase browser client from `src/lib/supabase/client.ts`.
- The server-side Supabase client in `src/lib/supabase/server.ts` handles cookie-backed Auth flows.
- `src/proxy.ts` refreshes Auth sessions and protects the dashboard and Tasks route.
- Application, task, reminder, and document metadata queries include the authenticated `user_id`; database RLS policies provide the ownership boundary.
- Supabase is the persistence layer. The browser's previous application/task data is only imported after the user explicitly chooses to do so.

## Database overview

The existing migration is [`supabase/migrations/20261202234600_create_jobtrack_tables.sql`](supabase/migrations/20261202234600_create_jobtrack_tables.sql). It defines these UUID-based tables:

| Table | Purpose |
| --- | --- |
| `profiles` | User-owned profile information, keyed to `auth.users`. |
| `applications` | Company, role, stage, date, optional job URL, and notes. |
| `tasks` | User-owned tasks with due dates, completion status, and an optional application link. |
| `documents` | User-owned document metadata with an optional application link; it does not store uploaded files. |
| `reminders` | User-owned reminder time, message, completion/dismissal timestamp, and optional application/task links. |

RLS is enabled on all five tables. Owner policies restrict authenticated users to their own records. The migration has already been applied to the project's Supabase database; **do not apply it a second time to that database**. No service-role key is needed by the frontend.

## Installation and configuration

### Requirements

- Node.js compatible with the installed Next.js version.
- npm.
- A Supabase project with the JobTrack migration applied.

### Install dependencies

From the project directory:

```powershell
cd C:\JobTracker
npm.cmd install
```

### Environment variables

The application expects these public Supabase settings:

```dotenv
NEXT_PUBLIC_SUPABASE_URL=https://your-project-ref.supabase.co
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=your-supabase-publishable-key
```

Copy `.env.local.example` to `.env.local` **only if `.env.local` does not already exist**, then enter the values from the Supabase project dashboard. Restart the development server after changing environment settings. `.env.local` is excluded by `.gitignore` and must not be committed. Do not put a Supabase secret/service-role key in browser code or in this file.

For password recovery, configure the local origin in Supabase **Authentication → URL Configuration**:

- Site URL: `http://localhost:3000` for local development.
- Redirect URL allow-list: `http://localhost:3000/**`.

If using the SSR recovery flow across browsers, configure the Supabase **Password Recovery** email template to send the token hash to the application's `/auth/confirm` handler. Email delivery depends on the Supabase email provider/SMTP settings and has not been verified as part of this repository setup.

The recovery template link can use:

```html
<a href="{{ .RedirectTo }}&amp;token_hash={{ .TokenHash }}&amp;type=recovery">Reset password</a>
```

## Run locally

```powershell
npm.cmd run dev
```

Open [http://localhost:3000](http://localhost:3000).

## Quality checks

```powershell
npm.cmd run lint
npm.cmd run build
```

## Screenshots

These are the screenshots supplied for the project:

### Dashboard

![JobTrack dashboard](screenshots/01-dashboard.png)

### Applications

![Application list](screenshots/02-applications.png)

![Add application form](screenshots/02-application-form.png)

### Tasks

No Tasks-page screenshot was attached. Add `screenshots/03-tasks.png` when one is available; no placeholder image is included.

### Reminders

![Reminders interface](screenshots/04-reminders.png)

### Keyword finder

![Local keyword finder](screenshots/05-keyword-finder.png)

### Documents

![Document metadata interface](screenshots/06-documents.png)

## Current limitations

- Document metadata can be managed, but file upload/download requires a configured private Supabase Storage bucket and owner-scoped Storage policies; neither is included here.
- Reminders appear in the application, but there is no scheduler or automated email/push delivery.
- Password recovery requires the Supabase redirect allow-list and a functioning email provider; SMTP delivery should be configured and tested for production use.
- Keyword extraction matches a curated list of skills and may miss synonyms or context-dependent terms.
- No automated end-to-end test suite is configured. The project is checked with ESLint and a production build; interactive database workflows should be tested in the intended Supabase project before a demonstration.

## Future enhancements

- Add private résumé and cover-letter uploads with per-user Storage policies and expiring download links.
- Add scheduled reminder delivery through a secured background job or Supabase Edge Function.
- Expand keyword extraction and allow users to save keywords to application notes.
- Add automated tests for Auth redirects, validation, RLS behavior, and CRUD flows.
- Add export/reporting features for application history.

## Conclusion

JobTrack provides a user-scoped job-search workspace with persistent application and task management, dashboard analytics, in-app reminders, metadata-only document records, and local keyword extraction. Its security relies on Supabase Auth and RLS; optional Storage uploads and automated notifications remain clearly identified as future work.
