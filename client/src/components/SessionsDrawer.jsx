import { useMemo } from 'react';

function timeAgo(ts) {
  const diff = Math.floor((Date.now() - ts) / 1000);
  if (diff < 60) return `${diff}s ago`;
  if (diff < 3600) return `${Math.floor(diff / 60)}m ago`;
  return `${Math.floor(diff / 3600)}h ago`;
}

function sessionPrimaryLabel(s) {
  return (s.displayName && String(s.displayName).trim()) || s.topic;
}

export default function SessionsDrawer({
  sessions,
  activeSessionId,
  isOpen,
  onClose,
  onSwitch,
  onDelete,
  onRenameSession,
  onClearAll,
  onExportHtml,
  onCopyShareLink,
}) {
  const sortedSessions = useMemo(
    () => [...sessions].sort((a, b) => (b.lastUsedAt ?? b.createdAt ?? 0) - (a.lastUsedAt ?? a.createdAt ?? 0)),
    [sessions],
  );

  if (!isOpen) return null;

  return (
    <>
      {/* Backdrop */}
      <div
        className="fixed inset-0 z-[70]"
        style={{ background: 'rgba(0,0,0,0.55)' }}
        onClick={onClose}
      />

      {/* Drawer — slides in from the right */}
      <div
        className="rh-drawer-panel fixed right-0 top-0 bottom-0 z-[80] flex flex-col"
        style={{ width: 'min(360px, 100vw)' }}
      >
        {/* Header */}
        <div
          className="flex items-center justify-between px-5 py-4 flex-shrink-0 border-b"
          style={{ borderColor: 'var(--rh-border-faint)' }}
        >
          <div className="min-w-0 flex-1">
            <h2 className="rh-text-heading font-bold text-base">Your Explorations</h2>
            <p className="rh-text-muted text-xs mt-0.5">
              {sessions.length} saved — rename or delete to organize
            </p>
            {sessions.length > 0 && onClearAll && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  if (window.confirm('Remove all saved explorations and go to the home screen? This cannot be undone.')) {
                    onClearAll();
                  }
                }}
                className="mt-2 text-xs font-medium text-red-400/80 hover:text-red-300 transition-colors"
              >
                Clear all
              </button>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rh-ghost-btn p-1.5 rounded-lg"
          >
            <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        {/* Session cards */}
        <div className="flex-1 overflow-y-auto px-4 py-4 space-y-3">
          {sessions.length === 0 ? (
            <div className="flex flex-col items-center justify-center h-full text-center gap-3 py-16">
              <span className="text-4xl opacity-30">🕳️</span>
              <p className="rh-text-muted text-sm">No saved explorations yet.</p>
              <p className="rh-text-muted text-xs opacity-80">
                Use "Open in new exploration" on any node, or click "New Search", to save your current hole.
              </p>
            </div>
          ) : (
            sortedSessions.map((s) => {
              const isActive = s.id === activeSessionId;
              const primary = sessionPrimaryLabel(s);
              const renamed = Boolean(s.displayName && String(s.displayName).trim());
              return (
                <div
                  key={s.id}
                  className={`rounded-2xl p-4 cursor-pointer transition-all group ${
                    isActive ? 'rh-home-panel rh-home-panel-active' : 'rh-home-panel'
                  }`}
                  onClick={() => onSwitch(s.id)}
                >
                  {/* Top row: topic + actions */}
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 mb-1">
                        {isActive && (
                          <span
                            className="text-xs font-semibold px-2 py-0.5 rounded-full flex-shrink-0"
                            style={{
                              background: 'rgba(168,85,247,0.25)',
                              color: 'rgba(216,180,254,1)',
                            }}
                          >
                            Active
                          </span>
                        )}
                        <span
                          className={`text-xs flex-shrink-0 ${
                            s.mode === 'slow' ? 'text-purple-400/70' : 'text-cyan-400/70'
                          }`}
                        >
                          {s.mode === 'slow' ? 'Slow Burn' : 'Graph'}
                        </span>
                      </div>
                      <p className="rh-text-heading font-semibold text-sm leading-tight truncate">
                        {primary}
                      </p>
                      {renamed && (
                        <p className="rh-text-muted text-xs mt-0.5 truncate">Topic: {s.topic}</p>
                      )}
                      {!renamed && s.rootLabel && s.rootLabel !== s.topic && (
                        <p className="rh-text-muted text-xs mt-0.5 truncate opacity-90">{s.rootLabel}</p>
                      )}
                    </div>
                    <div className="flex flex-shrink-0 items-center gap-0.5">
                      {onCopyShareLink && (
                        <button
                          type="button"
                          title="Copy share link"
                          onClick={(e) => {
                            e.stopPropagation();
                            onCopyShareLink(s);
                          }}
                          className="rh-ghost-btn p-1 rounded-lg hover:!text-purple-300"
                        >
                          <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
                              d="M13.828 10.172a4 4 0 00-5.656 0l-4 4a4 4 0 105.656 5.656l1.102-1.101m-.758-4.899a4 4 0 005.656 0l4-4a4 4 0 00-5.656-5.656l-1.1 1.1" />
                          </svg>
                        </button>
                      )}
                      {onExportHtml && (
                        <button
                          type="button"
                          title="Export as HTML"
                          onClick={(e) => {
                            e.stopPropagation();
                            onExportHtml(s);
                          }}
                          className="rh-ghost-btn p-1 rounded-lg hover:!text-amber-600"
                        >
                          <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
                              d="M12 10v6m0 0l-3-3m3 3l3-3m2 8H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                          </svg>
                        </button>
                      )}
                      {onRenameSession && (
                        <button
                          type="button"
                          title="Rename"
                          onClick={(e) => {
                            e.stopPropagation();
                            const next = window.prompt('Name this exploration', primary);
                            if (next === null) return;
                            onRenameSession(s.id, next);
                          }}
                          className="rh-ghost-btn p-1 rounded-lg"
                        >
                          <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
                              d="M15.232 5.232l3.536 3.536m-2.036-5.036a2.5 2.5 0 113.536 3.536L6.5 21.036H3v-3.572L16.732 3.732z" />
                          </svg>
                        </button>
                      )}
                      <button
                        type="button"
                        title="Remove"
                        onClick={(e) => { e.stopPropagation(); onDelete(s.id); }}
                        className="rh-ghost-btn p-1 rounded-lg hover:!text-red-600"
                      >
                        <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                        </svg>
                      </button>
                    </div>
                  </div>

                  {/* Preview node chips */}
                  {(s.previewNodes?.length ?? 0) > 0 && (
                    <div className="flex flex-wrap gap-1.5 mt-3">
                      {s.previewNodes.map((label) => (
                        <span
                          key={label}
                          className="rh-home-chip text-xs px-2 py-0.5"
                        >
                          {label}
                        </span>
                      ))}
                    </div>
                  )}

                  {/* Footer: node count + time */}
                  <div className="flex items-center justify-between mt-3">
                    <span className="rh-text-muted text-xs">
                      {s.nodeCount} node{s.nodeCount !== 1 ? 's' : ''}
                    </span>
                    <span className="rh-text-muted text-xs opacity-80">{timeAgo(s.createdAt)}</span>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>
    </>
  );
}
