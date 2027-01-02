import { useState, useEffect, useRef, useCallback } from 'react';
import {
  getFollowUpBranchAnchor,
  getParentLabelForNode,
  getFollowUpChainLeafId,
  collectFollowUpMessages,
  normalizeFollowUpApiMessages,
  capFollowUpApiMessages,
} from '../lib/followUpGraph.js';
import { withTurnstilePayload, fetchWithTurnstile, readApiJson } from '../lib/turnstile.js';
import { apiErrorFromPayload, errorKindFromPayload } from '../lib/apiErrors.js';
import RequestNotice from './RequestNotice.jsx';

export default function FollowUpChatPanel({
  triggerNode,
  /** Graph reader drawer stays open underneath (z-order: graph → dim → reader → follow-up). */
  stackedOnNodeReader = false,
  graphData,
  rootLabel,
  sessionTopic,
  groundingContext,
  onClose,
  addFollowUpNode,
  getFollowUpThreadMessages,
  getFollowUpLeafId,
  onStartNewExploration,
  onPersist,
  initialQuestion = '',
}) {
  const { nodes, links } = graphData;
  const { branchAnchorId, anchorLabel } = getFollowUpBranchAnchor(triggerNode, nodes);
  const anchorParentContext = getParentLabelForNode(branchAnchorId, nodes, links, rootLabel);

  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState(null);
  const [errorKind, setErrorKind] = useState('error');
  const [errorTitle, setErrorTitle] = useState(null);
  const [offTopicNote, setOffTopicNote] = useState(null);
  const bottomRef = useRef(null);
  const lastQuestionRef = useRef('');
  const autoSentPrefillRef = useRef('');

  const thread = collectFollowUpMessages(nodes, links, branchAnchorId);

  useEffect(() => {
    setInput(initialQuestion || '');
  }, [triggerNode?.id, initialQuestion]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [thread.length, sending]);

  useEffect(() => {
    const onKey = (e) => {
      if (e.key !== 'Escape') return;
      e.preventDefault();
      e.stopPropagation();
      onClose();
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [onClose]);

  const handleSend = useCallback(
    async (e, questionOverride) => {
      e?.preventDefault();
      const q = (typeof questionOverride === 'string' ? questionOverride : input).trim();
      if (!q || sending) return;

      setSending(true);
      setError(null);
      setErrorKind('error');
      setErrorTitle(null);
      setOffTopicNote(null);

      const prior = getFollowUpThreadMessages
        ? getFollowUpThreadMessages(branchAnchorId)
        : collectFollowUpMessages(nodes, links, branchAnchorId);
      const apiMessages = capFollowUpApiMessages(
        normalizeFollowUpApiMessages([...prior, { role: 'user', content: q }]),
      );
      if (!apiMessages.length || apiMessages[apiMessages.length - 1].role !== 'user') {
        throw new Error('Could not build follow-up message history — try again.');
      }

      try {
        const body = await withTurnstilePayload({
          branchNodeLabel: anchorLabel,
          anchorParentContext,
          rootTopic: rootLabel || '',
          sessionTopic: sessionTopic || '',
          groundingContext: groundingContext || '',
          messages: apiMessages,
        });
        const res = await fetchWithTurnstile('/api/followup', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(body),
        });
        const data = await readApiJson(res);
        if (!res.ok || data.error) throw apiErrorFromPayload(data, 'Request failed');

        const replyText = typeof data.reply === 'string' ? data.reply.trim() : '';
        if (!replyText) {
          throw new Error('No answer returned — try again.');
        }

        const leafId = getFollowUpLeafId
          ? getFollowUpLeafId(branchAnchorId)
          : getFollowUpChainLeafId(nodes, links, branchAnchorId);
        addFollowUpNode(leafId, {
          fullQuestion: q,
          answer: replyText,
          followUpAnchorId: branchAnchorId,
          followUpAnchorLabel: anchorLabel,
        });

        lastQuestionRef.current = q;
        if (data.offTopic) {
          setOffTopicNote(data.reply || '');
        }
        setInput('');
        onPersist?.();
      } catch (err) {
        setError(err.message || 'Something went wrong.');
        setErrorKind(err.code ? errorKindFromPayload({ code: err.code }) : 'error');
        setErrorTitle(err.title || null);
      } finally {
        setSending(false);
      }
    },
    [
      input,
      sending,
      nodes,
      links,
      branchAnchorId,
      anchorLabel,
      anchorParentContext,
      rootLabel,
      sessionTopic,
      groundingContext,
      addFollowUpNode,
      getFollowUpThreadMessages,
      getFollowUpLeafId,
      onPersist,
    ],
  );

  const handleSendRef = useRef(handleSend);
  handleSendRef.current = handleSend;

  useEffect(() => {
    const q = String(initialQuestion || '').trim();
    if (!q || !triggerNode?.id) return;
    const token = `${triggerNode.id}\0${q}`;
    if (autoSentPrefillRef.current === token) return;
    autoSentPrefillRef.current = token;
    void handleSendRef.current(undefined, q);
  }, [triggerNode?.id, initialQuestion]);

  const handleStartFresh = () => {
    const q = (lastQuestionRef.current || input).trim();
    if (q) onStartNewExploration(q);
    onClose();
  };

  return (
    <>
      <div
        className={
          stackedOnNodeReader
            ? 'fixed inset-0 z-[48] bg-slate-950/25 pointer-events-auto md:bg-transparent md:pointer-events-none'
            : 'rh-overlay-backdrop fixed inset-0 z-[70]'
        }
        style={stackedOnNodeReader ? undefined : { backdropFilter: 'blur(4px)' }}
        onClick={stackedOnNodeReader ? undefined : onClose}
        aria-hidden={stackedOnNodeReader ? true : undefined}
      />
      {stackedOnNodeReader ? (
        <button
          type="button"
          className="fixed inset-0 z-[55] md:left-0 md:right-auto bg-transparent cursor-default sm:hidden"
          aria-label="Close follow-up"
          onClick={onClose}
        />
      ) : null}

      <div
        className={
          stackedOnNodeReader
            ? 'fixed inset-x-0 bottom-0 z-[60] md:inset-x-auto md:right-0 md:top-14 md:bottom-0 md:left-auto md:w-full md:max-w-md px-3 pb-safe md:pb-0 pointer-events-auto'
            : 'fixed inset-x-0 bottom-0 z-[75] sm:inset-x-auto sm:left-1/2 sm:-translate-x-1/2 sm:bottom-auto sm:top-1/2 sm:-translate-y-1/2 sm:w-full sm:max-w-lg px-3 pb-safe sm:pb-0'
        }
      >
        <div
          className="rh-overlay-panel rh-overlay-panel--accent rounded-t-2xl sm:rounded-2xl flex flex-col max-h-[88vh] sm:max-h-[85vh]"
          onClick={(e) => e.stopPropagation()}
        >
          <div
            className="flex items-start justify-between px-5 pt-4 pb-3 flex-shrink-0 border-b rh-overlay-divider"
          >
            <div className="min-w-0 pr-2">
              <h2 className="rh-text-heading font-bold text-base">Follow-up thread</h2>
              <p className="rh-text-muted text-xs mt-1 truncate" title={anchorLabel ? `Branch: ${anchorLabel}` : undefined}>
                Branch: <span className="text-purple-500 font-medium">{anchorLabel}</span>
              </p>
            </div>
            <button type="button" onClick={onClose} className="rh-ghost-btn p-1.5 rounded-lg flex-shrink-0">
              <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          </div>

          <button type="button" onClick={onClose} className="rh-followup-back flex-shrink-0">
            <svg className="w-4 h-4 flex-shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 19l-7-7m0 0l7-7m-7 7h18" />
            </svg>
            {stackedOnNodeReader ? 'Back to explanation' : 'Back to main session'}
          </button>

          <div className="flex-1 overflow-y-auto px-5 py-3 space-y-4 min-h-0">
            {thread.length === 0 && (
              <p className="rh-text-muted text-sm leading-relaxed">
                Ask a precise question about <span className="rh-text-body font-medium">{anchorLabel}</span>. You can keep
                going — each reply stays in this thread and appears on your graph.
              </p>
            )}
            {thread.map((m, i) => (
              <div
                key={`${i}-${m.role}`}
                className={
                  m.role === 'user' ? 'rh-followup-bubble rh-followup-bubble--user' : 'rh-followup-bubble rh-followup-bubble--assistant'
                }
              >
                <span className="rh-followup-bubble-label">{m.role === 'user' ? 'You' : 'Answer'}</span>
                <div
                  className={
                    m.role === 'user'
                      ? 'whitespace-pre-wrap line-clamp-6 sm:line-clamp-8'
                      : 'whitespace-pre-wrap line-clamp-8 sm:line-clamp-12'
                  }
                  title={m.content}
                >
                  {m.content}
                </div>
              </div>
            ))}
            {error && (
              <RequestNotice
                kind={errorKind}
                title={errorTitle}
                message={error}
                onRetry={() => {
                  setError(null);
                  setErrorKind('error');
                  setErrorTitle(null);
                  handleSend();
                }}
              />
            )}
            {offTopicNote && (
              <div className="rh-offtopic-banner space-y-3">
                <p>
                  This may be off-topic for this branch. You can start a fresh exploration with your question as
                  a new topic.
                </p>
                <button
                  type="button"
                  onClick={handleStartFresh}
                  className="rh-quiz-cta w-full py-2.5 rounded-xl text-sm font-medium"
                >
                  Start new session from this question
                </button>
              </div>
            )}
            <div ref={bottomRef} />
          </div>

          <form
            onSubmit={handleSend}
            className="rh-explain-footer flex-shrink-0 px-5 py-4 flex flex-col gap-2"
          >
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Ask another follow-up…"
              disabled={sending}
              className="rh-home-inline-input w-full px-4 py-3 rounded-xl text-sm outline-none"
            />
            <button
              type="submit"
              disabled={sending || !input.trim()}
              className="w-full py-3 rounded-xl text-sm font-semibold text-white transition-all disabled:opacity-35 bg-purple-600 hover:bg-purple-500 disabled:cursor-not-allowed"
            >
              {sending ? 'Thinking…' : 'Send'}
            </button>
          </form>
        </div>
      </div>
    </>
  );
}