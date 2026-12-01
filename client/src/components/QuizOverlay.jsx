import { useState, useEffect, useCallback } from 'react';
import { withTurnstilePayload, fetchWithTurnstile } from '../lib/turnstile.js';
import { apiErrorFromPayload, errorKindFromError } from '../lib/apiErrors.js';
import RequestNotice from './RequestNotice.jsx';

const OPTION_LABELS = ['A', 'B', 'C', 'D'];

function quizKey(rootTopic, nodeId) {
  return `rabbit-hole-quiz-${rootTopic || 'default'}::${nodeId}`;
}

function loadQuizState(rootTopic, nodeId) {
  try {
    return JSON.parse(localStorage.getItem(quizKey(rootTopic, nodeId)) || 'null');
  } catch {
    return null;
  }
}

function saveQuizState(rootTopic, nodeId, state) {
  try {
    localStorage.setItem(quizKey(rootTopic, nodeId), JSON.stringify(state));
  } catch {}
}

function clearQuizState(rootTopic, nodeId) {
  localStorage.removeItem(quizKey(rootTopic, nodeId));
}

function scoreLabel(score, total) {
  const pct = score / total;
  if (pct === 1) return { text: 'Perfect score! Outstanding! 🏆', color: 'text-yellow-300' };
  if (pct >= 0.8) return { text: 'Excellent work! 🎉', color: 'text-green-300' };
  if (pct >= 0.6) return { text: 'Good effort! Keep going 👍', color: 'text-blue-300' };
  if (pct >= 0.4) return { text: 'Not bad — revisit the topic and try again', color: 'text-orange-300' };
  return { text: "Keep studying — you'll get there!", color: 'text-red-300' };
}

// ─── Single Question Screen ───────────────────────────────────────────────────

function QuestionScreen({ question, index, total, onAnswer }) {
  const [selected, setSelected] = useState(null);
  const revealed = selected !== null;

  const optionClass = (i) => {
    if (!revealed) {
      return `rh-quiz-option${selected === i ? ' is-selected' : ''}`;
    }
    if (i === question.correct) return 'rh-quiz-option is-correct';
    if (i === selected) return 'rh-quiz-option is-wrong';
    return 'rh-quiz-option is-dim';
  };

  return (
    <div className="px-6 pt-4 pb-6">
      {/* Progress bar */}
      <div className="flex items-center gap-3 mb-5">
        <div className="rh-quiz-progress-track flex-1 h-1.5 rounded-full overflow-hidden">
          <div
            className="h-full rounded-full bg-purple-500 transition-all"
            style={{ width: `${(index / total) * 100}%` }}
          />
        </div>
        <span className="rh-text-muted text-xs flex-shrink-0">{index + 1} / {total}</span>
      </div>

      {/* Question */}
      <p className="rh-text-heading font-semibold text-base leading-snug mb-5">
        {question.question}
      </p>

      {/* Options */}
      <div className="space-y-2.5">
        {question.options.map((opt, i) => (
          <button
            key={i}
            onClick={() => { if (!revealed) setSelected(i); }}
            disabled={revealed}
            className={`${optionClass(i)} transition-all`}
          >
            <span className="flex-shrink-0 w-6 h-6 rounded-full border border-current flex items-center justify-center text-xs font-bold mt-0.5">
              {OPTION_LABELS[i]}
            </span>
            <span className="leading-snug flex-1">{opt}</span>
            {revealed && i === question.correct && (
              <span className="ml-auto text-green-400 flex-shrink-0">✓</span>
            )}
            {revealed && i === selected && i !== question.correct && (
              <span className="ml-auto text-red-400 flex-shrink-0">✗</span>
            )}
          </button>
        ))}
      </div>

      {/* Explanation + Next — revealed after selecting */}
      {revealed && (
        <div className="mt-5 space-y-3">
          <div className="rh-quiz-explainer text-sm leading-relaxed">
            <span className="rh-text-muted text-xs font-semibold uppercase tracking-widest block mb-1">
              Explanation
            </span>
            <p className="rh-text-body">{question.explanation}</p>
          </div>
          <button
            onClick={() => onAnswer(selected)}
            className="w-full py-3 rounded-xl font-semibold text-sm text-white transition-all active:scale-95 bg-purple-600 hover:bg-purple-500"
          >
            {index + 1 === total ? 'See Results' : 'Next Question →'}
          </button>
        </div>
      )}
    </div>
  );
}

// ─── Results Screen ───────────────────────────────────────────────────────────

function ResultsScreen({ score, total, onRecap, onRetake, onClose }) {
  const { text, color } = scoreLabel(score, total);
  const pct = Math.round((score / total) * 100);

  return (
    <div className="px-6 py-8 flex flex-col items-center gap-6 text-center">
      {/* Conic score ring */}
      <div
        className="w-24 h-24 rounded-full flex items-center justify-center flex-shrink-0"
        style={{
          background: `conic-gradient(#a855f7 0%, #a855f7 ${pct}%, rgba(255,255,255,0.08) ${pct}%)`,
        }}
      >
        <div className="rh-quiz-score-inner w-20 h-20 rounded-full flex flex-col items-center justify-center">
          <span className="rh-text-heading font-black text-xl leading-none">{score}</span>
          <span className="rh-text-muted text-xs">/{total}</span>
        </div>
      </div>

      <div className="space-y-1">
        <p className={`font-bold text-lg ${color}`}>{text}</p>
        <p className="rh-text-muted text-sm">{pct}% correct</p>
      </div>

      <div className="flex flex-col gap-3 w-full">
        <button
          onClick={onRecap}
          className="rh-toolbar-purple w-full py-3 rounded-xl font-semibold text-sm border transition-all active:scale-95 rh-explain-outline-btn"
        >
          Review Answers
        </button>
        <button
          onClick={onRetake}
          className="rh-quiz-cta w-full py-3 rounded-xl font-semibold text-sm border transition-all active:scale-95"
        >
          Retake Quiz
        </button>
        <button
          onClick={onClose}
          className="rh-ghost-btn w-full py-3 rounded-xl font-semibold text-sm"
        >
          Close
        </button>
      </div>
    </div>
  );
}

// ─── Recap Screen ─────────────────────────────────────────────────────────────

function RecapScreen({ questions, userAnswers, onClose }) {
  return (
    <div className="px-6 pb-6 pt-2">
      <p className="rh-home-label mb-4">Review</p>

      <div className="space-y-5">
        {questions.map((q, qi) => {
          const userAns = userAnswers[qi];
          const correct = q.correct;
          const isRight = userAns === correct;
          return (
            <div
              key={qi}
              className="rh-quiz-recap-card space-y-3"
              style={{
                background: isRight ? 'rgba(34,197,94,0.08)' : 'rgba(239,68,68,0.08)',
                border: `1px solid ${isRight ? 'rgba(34,197,94,0.22)' : 'rgba(239,68,68,0.22)'}`,
              }}
            >
              <div className="flex items-start gap-2">
                <span className={`flex-shrink-0 mt-0.5 text-sm ${isRight ? 'text-green-400' : 'text-red-400'}`}>
                  {isRight ? '✓' : '✗'}
                </span>
                <p className="rh-text-heading text-sm font-medium leading-snug">{q.question}</p>
              </div>
              <div className="space-y-1.5 pl-5">
                {q.options.map((opt, oi) => {
                  const isCorrect = oi === correct;
                  const isUser = oi === userAns;
                  let style = 'rh-text-muted';
                  if (isCorrect) style = 'text-green-500 font-medium';
                  else if (isUser && !isCorrect) style = 'text-red-500 line-through';
                  return (
                    <p key={oi} className={`text-xs ${style}`}>
                      {OPTION_LABELS[oi]}. {opt}{isCorrect && ' ✓'}
                    </p>
                  );
                })}
              </div>
              <p className="pl-5 rh-text-muted text-xs italic leading-relaxed">{q.explanation}</p>
            </div>
          );
        })}
      </div>

      <button
        onClick={onClose}
        className="rh-ghost-btn mt-6 w-full py-3 rounded-xl font-semibold text-sm"
      >
        Close
      </button>
    </div>
  );
}

// ─── Main QuizOverlay ─────────────────────────────────────────────────────────

export default function QuizOverlay({ node, explanation, rootTopic, onClose }) {
  const [phase, setPhase] = useState('loading');
  const [questions, setQuestions] = useState([]);
  const [userAnswers, setUserAnswers] = useState([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [error, setError] = useState(null);
  const [errorKind, setErrorKind] = useState('error');

  // Load or fetch quiz on mount
  useEffect(() => {
    const saved = loadQuizState(rootTopic, node.id);

    if (saved?.questions?.length) {
      setQuestions(saved.questions);
      setUserAnswers(saved.userAnswers || []);
      setCurrentIndex(saved.currentIndex ?? 0);
      setPhase(saved.completed ? 'results' : 'question');
      return;
    }

    (async () => {
      try {
        const body = await withTurnstilePayload({ nodeLabel: node.label, explanation });
        const r = await fetchWithTurnstile('/api/quiz', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(body),
        });
        const data = await r.json();
        if (!r.ok || data.error) throw apiErrorFromPayload(data, 'Failed to generate quiz');
        const qs = data.questions;
        setQuestions(qs);
        setUserAnswers([]);
        setCurrentIndex(0);
        saveQuizState(rootTopic, node.id, { questions: qs, userAnswers: [], currentIndex: 0, completed: false });
        setPhase('question');
      } catch (err) {
        setError(err.message || 'Failed to generate quiz');
        setErrorKind(errorKindFromError(err));
        setPhase('error');
      }
    })();
  }, [node.id, node.label, rootTopic, explanation]);

  const handleAnswer = useCallback((answerIndex) => {
    const newAnswers = [...userAnswers, answerIndex];
    const nextIndex = currentIndex + 1;
    const completed = nextIndex >= questions.length;

    setUserAnswers(newAnswers);
    saveQuizState(rootTopic, node.id, {
      questions,
      userAnswers: newAnswers,
      currentIndex: nextIndex,
      completed,
    });

    if (completed) {
      setPhase('results');
    } else {
      setCurrentIndex(nextIndex);
    }
  }, [userAnswers, currentIndex, questions, node.id, rootTopic]);

  const score = userAnswers.filter((a, i) => a === questions[i]?.correct).length;

  const handleRecap = () => setPhase('recap');

  const handleRetake = useCallback(() => {
    clearQuizState(rootTopic, node.id);
    setQuestions([]);
    setUserAnswers([]);
    setCurrentIndex(0);
    setPhase('loading');

    (async () => {
      try {
        const body = await withTurnstilePayload({ nodeLabel: node.label, explanation });
        const r = await fetchWithTurnstile('/api/quiz', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(body),
        });
        const data = await r.json();
        if (!r.ok || data.error) throw apiErrorFromPayload(data, 'Failed to generate quiz');
        const qs = data.questions;
        setQuestions(qs);
        setUserAnswers([]);
        setCurrentIndex(0);
        saveQuizState(rootTopic, node.id, { questions: qs, userAnswers: [], currentIndex: 0, completed: false });
        setPhase('question');
      } catch (err) {
        setError(err.message || 'Failed to generate quiz');
        setErrorKind(errorKindFromError(err));
        setPhase('error');
      }
    })();
  }, [node.id, node.label, rootTopic, explanation]);

  return (
    <>
      {/* Backdrop */}
      <div className="rh-overlay-backdrop fixed inset-0 z-50" onClick={onClose} />

      {/* Panel — slides up from bottom */}
      <div className="fixed bottom-0 left-0 right-0 z-50 animate-slide-up">
        <div className="mx-auto max-w-2xl">
          <div
            className="rh-overlay-panel rounded-t-2xl shadow-2xl flex flex-col"
            style={{ maxHeight: '88vh' }}
          >
            {/* Drag handle */}
            <div className="flex justify-center pt-3 pb-1 flex-shrink-0">
              <div className="rh-overlay-handle" />
            </div>

            {/* Header */}
            <div className="flex items-center justify-between px-6 pt-3 pb-3 border-b rh-overlay-divider flex-shrink-0">
              <div>
                <span className="text-xs font-semibold uppercase tracking-widest text-amber-500 mb-0.5 block">
                  Quiz
                </span>
                <h2 className="rh-text-heading font-bold text-base leading-tight">{node.label}</h2>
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

            {/* Single scrollable content area — no nested scrolls */}
            <div className="flex-1 min-h-0 overflow-y-auto">
              {phase === 'loading' && (
                <div className="flex flex-col items-center justify-center py-16 gap-4">
                  <div className="w-8 h-8 rounded-full border-2 border-amber-500/30 border-t-amber-400 animate-spin" />
                  <p className="rh-text-muted text-sm">Generating quiz questions…</p>
                </div>
              )}

              {phase === 'error' && (
                <div className="px-6 py-10 space-y-4">
                  <RequestNotice kind={errorKind} message={error} onRetry={handleRetake} />
                  <button
                    type="button"
                    onClick={onClose}
                    className="rh-text-muted hover:text-[var(--rh-heading)] block mx-auto text-sm underline"
                  >
                    Close
                  </button>
                </div>
              )}

              {phase === 'question' && questions[currentIndex] && (
                <QuestionScreen
                  key={currentIndex}
                  question={questions[currentIndex]}
                  index={currentIndex}
                  total={questions.length}
                  onAnswer={handleAnswer}
                />
              )}

              {phase === 'results' && (
                <ResultsScreen
                  score={score}
                  total={questions.length}
                  onRecap={handleRecap}
                  onRetake={handleRetake}
                  onClose={onClose}
                />
              )}

              {phase === 'recap' && (
                <RecapScreen
                  questions={questions}
                  userAnswers={userAnswers}
                  onClose={onClose}
                />
              )}
            </div>
          </div>
        </div>
      </div>
    </>
  );
}
