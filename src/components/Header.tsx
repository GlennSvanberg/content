import { Link, useRouterState } from '@tanstack/react-router'
import { convexQuery } from '@convex-dev/react-query'
import { useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import {
  ChevronDown,
  ChevronRight,
  Eye,
  Hammer,
  Layers,
  Menu,
  MessageSquare,
  Network,
  SquareFunction,
  StickyNote,
  X,
} from 'lucide-react'
import { api } from '../../convex/_generated/api'
import type { Id } from '../../convex/_generated/dataModel'

export default function Header() {
  const [isOpen, setIsOpen] = useState(false)
  const [groupedExpanded, setGroupedExpanded] = useState<
    Record<string, boolean>
  >({})
  const location = useRouterState({ select: (state) => state.location })
  const contextId =
    typeof location.search.contextId === 'string'
      ? (location.search.contextId as Id<'contexts'>)
      : null
  const isChatRoute = location.pathname.startsWith('/chat')
  const { data: contexts = [] } = useQuery({
    ...convexQuery(api.contexts.list, {}),
    enabled: isChatRoute && Boolean(contextId),
  })
  const contextName =
    contexts.find((context) => context._id === contextId)?.name ?? 'Context'

  return (
    <>
      <header className="flex items-center border-b border-slate-800 bg-slate-950/90 p-4 text-white shadow-lg backdrop-blur">
        <button
          onClick={() => setIsOpen(true)}
          className="rounded-lg p-2 transition-colors hover:bg-slate-800"
          aria-label="Open menu"
        >
          <Menu size={24} />
        </button>
        <h1 className="ml-4 text-xl font-semibold">
          <Link to="/">
            <img
              src="/tanstack-word-logo-white.svg"
              alt="TanStack Logo"
              className="h-10"
            />
          </Link>
        </h1>
        {isChatRoute && (
          <div className="ml-auto hidden items-center gap-3 text-xs text-slate-300 md:flex">
            <span className="rounded-full border border-slate-800 bg-slate-900/60 px-3 py-1 text-slate-100">
              {contextName}
            </span>
            <Link
              to="/"
              className="rounded-full border border-slate-700 px-3 py-1 text-xs text-slate-200 transition hover:border-slate-500"
            >
              Switch context
            </Link>
          </div>
        )}
      </header>

      <aside
        className={`fixed left-0 top-0 z-50 flex h-full w-80 transform flex-col bg-slate-950 text-white shadow-2xl transition-transform duration-300 ease-in-out ${
          isOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="flex items-center justify-between border-b border-slate-800 p-4">
          <h2 className="text-xl font-bold">Navigation</h2>
          <button
            onClick={() => setIsOpen(false)}
            className="rounded-lg p-2 transition-colors hover:bg-slate-800"
            aria-label="Close menu"
          >
            <X size={24} />
          </button>
        </div>

        <nav className="flex-1 overflow-y-auto p-4">
          <p className="mb-2 text-xs uppercase tracking-[0.2em] text-slate-500">
            Core
          </p>
          <Link
            to="/"
            onClick={() => setIsOpen(false)}
            className="mb-2 flex items-center gap-3 rounded-lg p-3 transition-colors hover:bg-slate-800"
            activeProps={{
              className:
                'mb-2 flex items-center gap-3 rounded-lg bg-cyan-600 p-3 transition-colors hover:bg-cyan-700',
            }}
          >
            <Layers size={20} />
            <span className="font-medium">Contexts</span>
          </Link>

          <Link
            to="/chat"
            onClick={() => setIsOpen(false)}
            className="mb-2 flex items-center gap-3 rounded-lg p-3 transition-colors hover:bg-slate-800"
            activeProps={{
              className:
                'mb-2 flex items-center gap-3 rounded-lg bg-cyan-600 p-3 transition-colors hover:bg-cyan-700',
            }}
          >
            <MessageSquare size={20} />
            <span className="font-medium">Chat</span>
          </Link>

          <Link
            to="/build"
            onClick={() => setIsOpen(false)}
            className="mb-6 flex items-center gap-3 rounded-lg p-3 transition-colors hover:bg-slate-800"
            activeProps={{
              className:
                'mb-6 flex items-center gap-3 rounded-lg bg-cyan-600 p-3 transition-colors hover:bg-cyan-700',
            }}
          >
            <Hammer size={20} />
            <span className="font-medium">Build Mode</span>
          </Link>

          <Link
            to="/message"
            onClick={() => setIsOpen(false)}
            className="mb-6 flex items-center gap-3 rounded-lg p-3 transition-colors hover:bg-slate-800"
            activeProps={{
              className:
                'mb-6 flex items-center gap-3 rounded-lg bg-cyan-600 p-3 transition-colors hover:bg-cyan-700',
            }}
          >
            <Eye size={20} />
            <span className="font-medium">Viewer</span>
          </Link>

          {/* Demo Links Start */}

          <p className="mb-2 text-xs uppercase tracking-[0.2em] text-slate-500">
            Demos
          </p>
          <Link
            to="/demo/start/server-funcs"
            onClick={() => setIsOpen(false)}
            className="mb-2 flex items-center gap-3 rounded-lg p-3 transition-colors hover:bg-slate-800"
            activeProps={{
              className:
                'mb-2 flex items-center gap-3 rounded-lg bg-cyan-600 p-3 transition-colors hover:bg-cyan-700',
            }}
          >
            <SquareFunction size={20} />
            <span className="font-medium">Start - Server Functions</span>
          </Link>

          <Link
            to="/demo/start/api-request"
            onClick={() => setIsOpen(false)}
            className="mb-2 flex items-center gap-3 rounded-lg p-3 transition-colors hover:bg-slate-800"
            activeProps={{
              className:
                'mb-2 flex items-center gap-3 rounded-lg bg-cyan-600 p-3 transition-colors hover:bg-cyan-700',
            }}
          >
            <Network size={20} />
            <span className="font-medium">Start - API Request</span>
          </Link>

          <div className="flex flex-row justify-between">
            <Link
              to="/demo/start/ssr"
              onClick={() => setIsOpen(false)}
              className="mb-2 flex flex-1 items-center gap-3 rounded-lg p-3 transition-colors hover:bg-slate-800"
              activeProps={{
                className:
                  'mb-2 flex flex-1 items-center gap-3 rounded-lg bg-cyan-600 p-3 transition-colors hover:bg-cyan-700',
              }}
            >
              <StickyNote size={20} />
              <span className="font-medium">Start - SSR Demos</span>
            </Link>
            <button
              className="rounded-lg p-2 transition-colors hover:bg-slate-800"
              onClick={() =>
                setGroupedExpanded((prev) => ({
                  ...prev,
                  StartSSRDemo: !prev.StartSSRDemo,
                }))
              }
            >
              {groupedExpanded.StartSSRDemo ? (
                <ChevronDown size={20} />
              ) : (
                <ChevronRight size={20} />
              )}
            </button>
          </div>
          {groupedExpanded.StartSSRDemo && (
            <div className="ml-4 flex flex-col">
              <Link
                to="/demo/start/ssr/spa-mode"
                onClick={() => setIsOpen(false)}
                className="mb-2 flex items-center gap-3 rounded-lg p-3 transition-colors hover:bg-slate-800"
                activeProps={{
                  className:
                    'mb-2 flex items-center gap-3 rounded-lg bg-cyan-600 p-3 transition-colors hover:bg-cyan-700',
                }}
              >
                <StickyNote size={20} />
                <span className="font-medium">SPA Mode</span>
              </Link>

              <Link
                to="/demo/start/ssr/full-ssr"
                onClick={() => setIsOpen(false)}
                className="mb-2 flex items-center gap-3 rounded-lg p-3 transition-colors hover:bg-slate-800"
                activeProps={{
                  className:
                    'mb-2 flex items-center gap-3 rounded-lg bg-cyan-600 p-3 transition-colors hover:bg-cyan-700',
                }}
              >
                <StickyNote size={20} />
                <span className="font-medium">Full SSR</span>
              </Link>

              <Link
                to="/demo/start/ssr/data-only"
                onClick={() => setIsOpen(false)}
                className="mb-2 flex items-center gap-3 rounded-lg p-3 transition-colors hover:bg-slate-800"
                activeProps={{
                  className:
                    'mb-2 flex items-center gap-3 rounded-lg bg-cyan-600 p-3 transition-colors hover:bg-cyan-700',
                }}
              >
                <StickyNote size={20} />
                <span className="font-medium">Data Only</span>
              </Link>
            </div>
          )}

          {/* Demo Links End */}
        </nav>
      </aside>
      {isOpen && (
        <button
          className="fixed inset-0 z-40 cursor-default bg-slate-950/60"
          onClick={() => setIsOpen(false)}
          aria-label="Close navigation overlay"
        />
      )}
    </>
  )
}
