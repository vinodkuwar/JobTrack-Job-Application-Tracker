export function SupabaseSetupMessage() {
  return (
    <main className="flex min-h-screen items-center justify-center bg-slate-50 p-6 text-slate-900">
      <section
        aria-labelledby="supabase-setup-title"
        className="w-full max-w-xl rounded-2xl border border-slate-200 bg-white p-8 shadow-sm"
      >
        <div className="mb-5 flex h-12 w-12 items-center justify-center rounded-xl bg-indigo-600 text-xl font-bold text-white">
          J
        </div>
        <h1 id="supabase-setup-title" className="text-2xl font-bold">
          Finish Supabase setup
        </h1>
        <p className="mt-3 text-sm leading-6 text-slate-600">
          Add the project URL and publishable key to <code>.env.local</code> in
          the project root, then restart the development server.
        </p>
        <pre className="mt-5 overflow-x-auto rounded-lg bg-slate-50 p-4 text-xs leading-6 text-slate-700">
          <code>
            NEXT_PUBLIC_SUPABASE_URL=...
            {"\n"}
            NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=...
          </code>
        </pre>
        <p className="mt-4 text-sm leading-6 text-slate-600">
          Find the publishable key in Supabase Dashboard under Project Settings
          → API Keys. Do not use a secret or service-role key here.
        </p>
      </section>
    </main>
  );
}
