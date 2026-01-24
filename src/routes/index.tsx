import { convexQuery, useConvexMutation } from '@convex-dev/react-query'
import { useQuery } from '@tanstack/react-query'
import { Link, createFileRoute } from '@tanstack/react-router'
import { useMemo, useState } from 'react'
import { api } from '../../convex/_generated/api'

export const Route = createFileRoute('/')({
  component: ContextLanding,
})

function ContextLanding() {
  const navigate = Route.useNavigate()
  const { data: contexts = [], isPending } = useQuery({
    ...convexQuery(api.contexts.list, {}),
  })

  const [newContextName, setNewContextName] = useState('')
  const createContext = useConvexMutation(api.contexts.create)

  const sortedContexts = useMemo(() => {
    return [...contexts].sort((a, b) => b.createdAt - a.createdAt)
  }, [contexts])

  return (
    <main className="min-h-screen bg-slate-950 text-slate-100">
      <div className="relative min-h-screen overflow-hidden">
        <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_top,_rgba(45,212,191,0.2),transparent_55%),radial-gradient(circle_at_10%_30%,_rgba(251,191,36,0.15),transparent_45%),radial-gradient(circle_at_80%_70%,_rgba(14,116,144,0.2),transparent_55%)]" />
        <div className="relative mx-auto flex min-h-screen max-w-7xl flex-col gap-8 px-4 py-10 sm:px-6 lg:px-8">
          <header className="flex flex-col gap-4">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <p className="text-xs uppercase tracking-[0.35em] text-amber-200">
                  Context Library
                </p>
                <h1 className="mt-3 text-3xl font-semibold text-white sm:text-4xl">
                  Contexts
                </h1>
                <p className="mt-2 max-w-2xl text-sm text-slate-300">
                  Each context anchors a focused chat space. Create a new one or
                  dive into an existing project to continue the conversation.
                </p>
              </div>
              <Link
                to="/chat"
                className="rounded-full border border-slate-700 px-4 py-2 text-sm text-slate-200 transition hover:border-slate-500"
              >
                Jump to chat
              </Link>
            </div>
          </header>

          <section className="grid gap-4 lg:grid-cols-[1.1fr,1.9fr]">
            <div className="rounded-3xl border border-amber-400/30 bg-amber-400/10 p-6 shadow-xl">
              <p className="text-xs uppercase tracking-[0.3em] text-amber-200">
                New context
              </p>
              <h2 className="mt-3 text-2xl font-semibold text-white">
                Start a fresh scope
              </h2>
              <p className="mt-2 text-sm text-slate-200">
                Name the new context so it is easy to find later. Once created,
                jump straight into chat.
              </p>
              <div className="mt-6 grid gap-3">
                <input
                  className="w-full rounded-2xl border border-amber-300/40 bg-slate-950 px-4 py-3 text-sm text-slate-100 focus:border-amber-300 focus:outline-none"
                  placeholder="Context name"
                  value={newContextName}
                  onChange={(event) => setNewContextName(event.target.value)}
                />
                <button
                  className="rounded-2xl bg-amber-500 px-4 py-3 text-sm font-semibold text-slate-950 transition hover:bg-amber-400 disabled:cursor-not-allowed disabled:bg-slate-700"
                  disabled={!newContextName.trim()}
                  onClick={async () => {
                    const id = await createContext({
                      name: newContextName.trim(),
                    })
                    setNewContextName('')
                    if (id) {
                      navigate({ to: '/chat', search: { contextId: id } })
                    }
                  }}
                >
                  Create context
                </button>
              </div>
            </div>

            <div className="rounded-3xl border border-slate-800 bg-slate-900/70 p-6 shadow-xl backdrop-blur">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-xs uppercase tracking-[0.3em] text-slate-500">
                    Context cards
                  </p>
                  <h2 className="mt-2 text-xl font-semibold text-white">
                    Pick where to work
                  </h2>
                </div>
                <div className="hidden items-center gap-2 rounded-full border border-slate-800 bg-slate-950 px-4 py-2 text-xs text-slate-300 sm:flex">
                  <span>Total:</span>
                  <span className="text-slate-100">{sortedContexts.length}</span>
                </div>
              </div>

              <div className="mt-6 grid gap-4 sm:grid-cols-2">
                {sortedContexts.length ? (
                  sortedContexts.map((context) => (
                    <Link
                      key={context._id}
                      to="/chat"
                      search={{ contextId: context._id }}
                      className="group relative overflow-hidden rounded-2xl border border-slate-800 bg-slate-950 p-4 transition hover:-translate-y-1 hover:border-amber-300/60"
                    >
                      <div className="absolute inset-0 opacity-0 transition group-hover:opacity-100" />
                      <div className="relative">
                        <h3 className="text-lg font-semibold text-white">
                          {context.name}
                        </h3>
                        <p className="mt-1 text-xs text-slate-400">
                          Created {new Date(context.createdAt).toLocaleDateString()}
                        </p>
                        <div className="mt-4 inline-flex items-center gap-2 rounded-full border border-amber-300/30 px-3 py-1 text-xs text-amber-200">
                          Open chat
                        </div>
                      </div>
                    </Link>
                  ))
                ) : isPending ? (
                  <p className="text-sm text-slate-400">Loading contexts...</p>
                ) : (
                  <p className="text-sm text-slate-400">
                    No contexts yet. Create one to get started.
                  </p>
                )}
              </div>
            </div>
          </section>
        </div>
      </div>
    </main>
  )
}
