import { useMemo, useState } from 'react';
import { Search, Trash2, FileText, ArrowLeft } from 'lucide-react';
import type { ExperimentCategory, ExperimentSession } from '../types/experiment';
import { RadarChart } from './RadarChart';

interface ArchiveScreenProps {
  sessions: ExperimentSession[];
  onUpdateNotes: (sessionId: string, notes: string) => Promise<void>;
  onDeleteSession: (sessionId: string) => Promise<void>;
  onStartFirst: () => void;
}

const FILTER_TABS: { id: 'ALL' | ExperimentCategory; label: string }[] = [
  { id: 'ALL', label: 'All' },
  { id: 'MORALITY', label: 'Morality' },
  { id: 'SURVIVAL', label: 'Survival' },
  { id: 'TRUST', label: 'Trust' },
  { id: 'POWER', label: 'Power' },
  { id: 'IDENTITY', label: 'Identity' },
  { id: 'THE UNKNOWN', label: 'The Unknown' },
  { id: 'SECRET', label: 'Secret' },
];

export function ArchiveScreen({
  sessions,
  onUpdateNotes,
  onDeleteSession,
  onStartFirst,
}: ArchiveScreenProps) {
  const [filter, setFilter] = useState<'ALL' | ExperimentCategory>('ALL');
  const [queryText, setQueryText] = useState('');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [noteDraft, setNoteDraft] = useState('');
  const [savingNote, setSavingNote] = useState(false);
  const [noteSavedMsg, setNoteSavedMsg] = useState(false);
  const [noteError, setNoteError] = useState<string | null>(null);

  const filtered = useMemo(() => {
    return sessions.filter((s) => {
      if (filter !== 'ALL' && s.category !== filter) return false;
      if (queryText.trim()) {
        const q = queryText.toLowerCase();
        return (
          s.experimentTitle.toLowerCase().includes(q) ||
          s.analysis.decisionSummary.toLowerCase().includes(q) ||
          s.personalNotes.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [sessions, filter, queryText]);

  const selectedSession = sessions.find((s) => s.sessionId === selectedId) ?? null;

  const openSession = (sess: ExperimentSession) => {
    setSelectedId(sess.sessionId);
    setNoteDraft(sess.personalNotes || '');
    setNoteSavedMsg(false);
    setNoteError(null);
  };

  const handleSaveNotes = async () => {
    if (!selectedSession || savingNote) return;
    setSavingNote(true);
    setNoteSavedMsg(false);
    setNoteError(null);
    try {
      await onUpdateNotes(selectedSession.sessionId, noteDraft.trim().slice(0, 4000));
      setNoteSavedMsg(true);
    } catch (err) {
      setNoteError(err instanceof Error ? err.message : 'Unable to save notes.');
    } finally {
      setSavingNote(false);
    }
  };

  if (selectedSession) {
    return (
      <main className="max-w-5xl mx-auto px-4 sm:px-6 py-8 space-y-6">
        <div className="flex items-center justify-between gap-4">
          <button
            type="button"
            onClick={() => setSelectedId(null)}
            className="inline-flex items-center gap-2 text-xs font-mono text-[#89939D] hover:text-[#F2F4F5]"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Back to Archive</span>
          </button>

          <button
            type="button"
            onClick={async () => {
              await onDeleteSession(selectedSession.sessionId);
              setSelectedId(null);
            }}
            className="inline-flex items-center gap-1.5 text-xs font-mono text-[#89939D] hover:text-[#FF5555] transition-colors"
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span>Remove Entry</span>
          </button>
        </div>

        <section className="bg-[#10151A] border border-[#1E2731] rounded-lg p-6 space-y-2">
          <div className="text-xs font-mono text-[#89939D]">
            {selectedSession.category} · {selectedSession.difficulty} ·{' '}
            {new Date(selectedSession.createdAt).toLocaleString()} ·{' '}
            <span className="text-[#B5FF55]">+{selectedSession.expEarned} EXP</span>
          </div>
          <h1 className="font-display text-2xl font-bold text-[#F2F4F5]">
            {selectedSession.experimentTitle}
          </h1>
        </section>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-7 space-y-4">
            <div className="bg-[#10151A] border border-[#1E2731] rounded-lg p-5 space-y-3">
              <h2 className="font-display text-sm font-semibold text-[#54C8FF]">
                Decision Sequence
              </h2>
              <div className="space-y-2 text-sm">
                {selectedSession.decisions.map((d) => (
                  <div key={d.stage} className="p-3 bg-[#080A0D] border border-[#1E2731] rounded-md">
                    <div className="text-xs font-mono text-[#89939D]">
                      Stage 0{d.stage} · Confidence {d.confidence}% · {d.timeSpentSeconds}s
                    </div>
                    <div className="font-medium text-[#F2F4F5] mt-1">{d.choiceLabel}</div>
                    {d.reasoning && (
                      <p className="text-xs text-[#89939D] mt-1">“{d.reasoning}”</p>
                    )}
                  </div>
                ))}
              </div>
            </div>

            <div className="bg-[#10151A] border border-[#1E2731] rounded-lg p-5 space-y-3">
              <h2 className="font-display text-sm font-semibold text-[#54C8FF]">
                Analysis Summary
              </h2>
              <p className="text-sm text-[#F2F4F5]/90 leading-relaxed">
                {selectedSession.analysis.decisionSummary}
              </p>
              <p className="text-sm text-[#89939D] leading-relaxed">
                {selectedSession.analysis.moralFramework}
              </p>
              <p className="text-sm text-[#89939D] leading-relaxed">
                {selectedSession.analysis.consistencyCheck}
              </p>
              <div className="pt-2 border-t border-[#1E2731]">
                <div className="text-xs font-mono text-[#B5FF55] mb-1">E.V.E. Observation</div>
                <p className="text-sm text-[#F2F4F5]">{selectedSession.analysis.eveObservation}</p>
              </div>
            </div>

            {selectedSession.interrogation.length > 0 && (
              <div className="bg-[#10151A] border border-[#1E2731] rounded-lg p-5 space-y-3">
                <h2 className="font-display text-sm font-semibold text-[#54C8FF]">
                  Interrogation Transcript
                </h2>
                <div className="space-y-2.5">
                  {selectedSession.interrogation.map((m, idx) => (
                    <div key={idx} className="text-xs leading-relaxed">
                      <span className="font-mono text-[#89939D]">
                        {m.role === 'eve' ? 'E.V.E.: ' : 'SUBJECT: '}
                      </span>
                      <span className="text-[#F2F4F5]">{m.content}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          <div className="lg:col-span-5 space-y-5">
            <div className="bg-[#10151A] border border-[#1E2731] rounded-lg p-5 space-y-3">
              <h2 className="font-display text-sm font-semibold text-[#F2F4F5]">
                Session Profile
              </h2>
              <RadarChart metrics={selectedSession.analysis.metrics} />
            </div>

            <div className="bg-[#10151A] border border-[#1E2731] rounded-lg p-5 space-y-3">
              <label htmlFor="archive-notes-edit" className="text-xs font-mono text-[#89939D]">
                Personal Notes
              </label>
              <textarea
                id="archive-notes-edit"
                rows={4}
                value={noteDraft}
                onChange={(e) => setNoteDraft(e.target.value)}
                maxLength={4000}
                placeholder="Add reflection notes..."
                className="w-full p-3 bg-[#080A0D] border border-[#1E2731] rounded-md text-sm text-[#F2F4F5] focus:outline-none focus:border-[#B5FF55]"
              />
              <div className="flex items-center justify-between gap-2">
                <span className={`text-xs ${noteError ? 'text-[#FF5555]' : 'text-[#B5FF55]'}`}>
                  {noteError || (noteSavedMsg ? 'Notes updated' : '')}
                </span>
                <button
                  type="button"
                  disabled={savingNote}
                  onClick={handleSaveNotes}
                  className="px-4 py-2 text-xs font-semibold bg-[#B5FF55] text-[#080A0D] rounded-md hover:bg-[#c8ff80] transition-colors"
                >
                  {savingNote ? 'Saving...' : 'Save Notes'}
                </button>
              </div>
            </div>
          </div>
        </div>
      </main>
    );
  }

  return (
    <main className="max-w-7xl mx-auto px-4 sm:px-6 py-8 space-y-8">
      <div className="space-y-2">
        <p className="font-mono text-xs text-[#54C8FF]">Subject Records</p>
        <h1 className="font-display text-3xl font-bold tracking-tight text-[#F2F4F5]">
          Experiment Archive
        </h1>
        <p className="text-sm text-[#89939D] max-w-2xl">
          Inspect your completed scenarios, decision revisions, E.V.E. transcripts, and confidence trajectory over time.
        </p>
      </div>

      {/* SVG Decision & Confidence Evolution Timeline */}
      {sessions.length > 0 && (
        <section className="bg-[#10151A] border border-[#1E2731] rounded-lg p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-display text-base font-semibold text-[#F2F4F5]">
              Decision &amp; Confidence Timeline
            </h2>
            <span className="text-xs font-mono text-[#89939D]">
              Chronological trail ({sessions.length} recorded)
            </span>
          </div>

          <div className="overflow-x-auto">
            <svg
              viewBox={`0 0 ${Math.max(560, sessions.length * 110)} 140`}
              className="w-full min-w-[560px] h-36"
              role="img"
              aria-label="Decision confidence timeline across completed experiments"
            >
              {[
                { y: 25, label: '100%' },
                { y: 65, label: '50%' },
                { y: 105, label: '0%' },
              ].map((tick) => (
                <g key={tick.label}>
                  <line
                    x1="36"
                    y1={tick.y}
                    x2={Math.max(536, sessions.length * 110 - 20)}
                    y2={tick.y}
                    stroke="#1E2731"
                    strokeWidth="1"
                    strokeDasharray={tick.label === '50%' ? '3 3' : undefined}
                  />
                  <text
                    x="4"
                    y={tick.y + 3}
                    className="fill-[#89939D] text-[9px] font-mono"
                  >
                    {tick.label}
                  </text>
                </g>
              ))}
              {[...sessions]
                .reverse()
                .slice(-10)
                .map((s, idx, arr) => {
                  const span = Math.max(460, arr.length * 90);
                  const step = arr.length <= 1 ? 0 : Math.floor(span / Math.max(1, arr.length - 1));
                  const x = arr.length === 1 ? 80 : 64 + idx * Math.min(step, 96);
                  const y = 105 - (s.confidence / 100) * 80;
                  const next = arr[idx + 1];
                  const nextX = 64 + (idx + 1) * Math.min(step, 96);
                  const nextY = next ? 105 - (next.confidence / 100) * 80 : y;
                  return (
                    <g key={s.sessionId}>
                      {next && (
                        <line
                          x1={x}
                          y1={y}
                          x2={nextX}
                          y2={nextY}
                          stroke="#54C8FF"
                          strokeWidth="1.5"
                          strokeDasharray={s.revised ? '4 3' : undefined}
                        />
                      )}
                      <circle
                        cx={x}
                        cy={y}
                        r="5"
                        fill={s.revised ? '#FFB547' : '#B5FF55'}
                        stroke="#080A0D"
                        strokeWidth="1.5"
                      />
                      <text
                        x={x}
                        y="128"
                        textAnchor="middle"
                        className="fill-[#89939D] text-[9px] font-mono"
                      >
                        #{idx + 1} · {s.confidence}%
                      </text>
                    </g>
                  );
                })}
            </svg>
          </div>
          <div className="flex flex-wrap items-center gap-6 text-xs font-mono text-[#89939D]">
            <span>Green node: Held decision</span>
            <span>Amber node: Revised under Stage 02 pressure</span>
          </div>
        </section>
      )}

      {/* Filter Bar */}
      <section className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-1 p-1 bg-[#10151A] border border-[#1E2731] rounded-lg">
          {FILTER_TABS.map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setFilter(tab.id)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                filter === tab.id
                  ? 'bg-[#151B22] text-[#B5FF55]'
                  : 'text-[#89939D] hover:text-[#F2F4F5]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="relative w-full md:w-72">
          <Search className="w-4 h-4 text-[#89939D] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            value={queryText}
            onChange={(e) => setQueryText(e.target.value)}
            placeholder="Search archive..."
            aria-label="Search archived experiments"
            className="w-full pl-9 pr-3 py-2 bg-[#10151A] border border-[#1E2731] rounded-md text-xs text-[#F2F4F5] focus:outline-none focus:border-[#54C8FF]"
          />
        </div>
      </section>

      {/* Session List */}
      {filtered.length === 0 ? (
        <section className="bg-[#10151A] border border-[#1E2731] rounded-lg p-12 text-center space-y-4">
          <FileText className="w-8 h-8 text-[#89939D] mx-auto" />
          <div className="space-y-1">
            <h2 className="font-display text-lg font-semibold text-[#F2F4F5]">
              {sessions.length === 0 ? 'Archive Empty' : 'No Matching Trials'}
            </h2>
            <p className="text-sm text-[#89939D]">
              {sessions.length === 0
                ? 'Complete your first experiment to record your decisions and E.V.E. analysis.'
                : 'Adjust your division filter or search term.'}
            </p>
          </div>
          {sessions.length === 0 && (
            <button
              type="button"
              onClick={onStartFirst}
              className="px-5 py-2.5 text-xs sm:text-sm font-semibold bg-[#B5FF55] text-[#080A0D] rounded-md hover:bg-[#c8ff80] transition-colors"
            >
              Start First Experiment
            </button>
          )}
        </section>
      ) : (
        <section className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filtered.map((sess) => (
            <button
              key={sess.sessionId}
              type="button"
              onClick={() => openSession(sess)}
              className="text-left bg-[#10151A] border border-[#1E2731] rounded-lg p-5 space-y-3 hover:border-[#54C8FF]/70 hover:bg-[#151B22] transition-colors"
            >
              <div className="flex items-center justify-between gap-2 text-xs font-mono text-[#89939D]">
                <span>
                  {sess.category} · {new Date(sess.createdAt).toLocaleDateString()}
                </span>
                <span className="tabular-nums text-[#B5FF55]">+{sess.expEarned} EXP</span>
              </div>
              <h3 className="font-display text-lg font-semibold text-[#F2F4F5]">
                {sess.experimentTitle}
              </h3>
              <p className="text-xs text-[#89939D] line-clamp-2 leading-relaxed">
                {sess.analysis.decisionSummary}
              </p>
              <div className="text-xs font-mono text-[#54C8FF] pt-1">
                Final Choice: {sess.decisions[sess.decisions.length - 1]?.choiceLabel}
              </div>
            </button>
          ))}
        </section>
      )}
    </main>
  );
}
