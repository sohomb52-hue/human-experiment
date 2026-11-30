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
      <main className="max-w-6xl mx-auto px-4 sm:px-6 py-6 sm:py-8 space-y-6">
        <div className="flex items-center justify-between gap-4">
          <button
            type="button"
            onClick={() => setSelectedId(null)}
            className="inline-flex items-center gap-2 text-xs font-mono text-[#c1cab1] hover:text-[#aef74e]"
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
            className="inline-flex items-center gap-1.5 text-xs font-mono text-[#8c947d] hover:text-[#ffb4ab] transition-colors"
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span>Remove Entry</span>
          </button>
        </div>

        <section className="glass-panel rounded-xl p-6 space-y-2">
          <div className="text-xs font-mono text-[#8c947d]">
            {selectedSession.category} · {selectedSession.difficulty} ·{' '}
            {new Date(selectedSession.createdAt).toLocaleString()} ·{' '}
            <span className="text-[#aef74e]">+{selectedSession.expEarned} EXP</span>
          </div>
          <h1 className="font-display text-2xl font-bold text-[#ffffff]">
            {selectedSession.experimentTitle}
          </h1>
        </section>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-7 space-y-4">
            <div className="glass-panel rounded-xl p-5 space-y-3">
              <h2 className="font-mono text-xs font-bold uppercase tracking-wider text-[#79d1ff]">
                Decision Sequence
              </h2>
              <div className="space-y-2 text-sm">
                {selectedSession.decisions.map((d) => (
                  <div key={d.stage} className="p-3 bg-[#0a0f14]/30 border border-[#79d1ff]/20 rounded-lg">
                    <div className="text-xs font-mono text-[#8c947d]">
                      Stage 0{d.stage} · Confidence {d.confidence}% · {d.timeSpentSeconds}s
                    </div>
                    <div className="font-medium text-[#ffffff] mt-1">{d.choiceLabel}</div>
                    {d.reasoning && (
                      <p className="text-xs text-[#c1cab1] mt-1">“{d.reasoning}”</p>
                    )}
                  </div>
                ))}
              </div>
            </div>

            <div className="glass-panel rounded-xl p-5 space-y-3">
              <h2 className="font-mono text-xs font-bold uppercase tracking-wider text-[#79d1ff]">
                Analysis Summary
              </h2>
              <p className="text-sm text-[#dee3ea] leading-relaxed">
                {selectedSession.analysis.decisionSummary}
              </p>
              <p className="text-sm text-[#c1cab1] leading-relaxed">
                {selectedSession.analysis.moralFramework}
              </p>
              <p className="text-sm text-[#c1cab1] leading-relaxed">
                {selectedSession.analysis.consistencyCheck}
              </p>
              <div className="pt-2 border-t border-[#252a30]">
                <div className="text-xs font-mono text-[#aef74e] mb-1">E.V.E. Observation</div>
                <p className="text-sm text-[#ffffff]">{selectedSession.analysis.eveObservation}</p>
              </div>
            </div>

            {selectedSession.interrogation.length > 0 && (
              <div className="glass-panel rounded-xl p-5 space-y-3">
                <h2 className="font-mono text-xs font-bold uppercase tracking-wider text-[#79d1ff]">
                  Interrogation Transcript
                </h2>
                <div className="space-y-2.5">
                  {selectedSession.interrogation.map((m, idx) => (
                    <div key={idx} className="text-xs leading-relaxed">
                      <span className="font-mono text-[#8c947d]">
                        {m.role === 'eve' ? 'E.V.E.: ' : 'SUBJECT: '}
                      </span>
                      <span className="text-[#dee3ea]">{m.content}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          <div className="lg:col-span-5 space-y-5">
            <div className="glass-panel rounded-xl p-5 space-y-3">
              <h2 className="font-mono text-xs uppercase tracking-wider text-[#ffffff]">
                Session Profile
              </h2>
              <RadarChart metrics={selectedSession.analysis.metrics} />
            </div>

            <div className="glass-panel rounded-xl p-5 space-y-3">
              <label htmlFor="archive-notes-edit" className="text-xs font-mono text-[#c1cab1]">
                Personal Notes
              </label>
              <textarea
                id="archive-notes-edit"
                rows={4}
                value={noteDraft}
                onChange={(e) => setNoteDraft(e.target.value)}
                maxLength={4000}
                placeholder="Add reflection notes..."
                className="w-full p-3 glass-textbox rounded-lg text-sm text-[#dee3ea] placeholder:text-[#8c947d]/80 focus:outline-none focus:border-[#aef74e]"
              />
              <div className="flex items-center justify-between gap-2">
                <span className={`text-xs ${noteError ? 'text-[#ffb4ab]' : 'text-[#aef74e]'}`}>
                  {noteError || (noteSavedMsg ? 'Notes updated' : '')}
                </span>
                <button
                  type="button"
                  disabled={savingNote}
                  onClick={handleSaveNotes}
                  className="px-4 py-2 text-xs font-mono font-bold uppercase bg-[#aef74e] text-[#102000] rounded hover:bg-[#c5ff7a] transition-colors"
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
    <main className="max-w-7xl mx-auto px-4 sm:px-6 py-6 sm:py-8 space-y-8">
      <div className="space-y-1.5">
        <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-[#79d1ff]">
          SUBJECT RECORDS // ENCRYPTED ARCHIVE
        </p>
        <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-[#ffffff] uppercase">
          Experiment Archive
        </h1>
        <p className="text-sm text-[#c1cab1] max-w-2xl">
          Inspect your completed scenarios, decision revisions, E.V.E. transcripts, and confidence trajectory over time.
        </p>
      </div>

      {/* SVG Decision & Confidence Evolution Timeline */}
      {sessions.length > 0 && (
        <section className="glass-panel rounded-xl p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-display text-base font-bold text-[#ffffff] uppercase">
              Decision &amp; Confidence Timeline
            </h2>
            <span className="text-xs font-mono text-[#8c947d]">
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
                    stroke="#252a30"
                    strokeWidth="1"
                    strokeDasharray={tick.label === '50%' ? '3 3' : undefined}
                  />
                  <text
                    x="4"
                    y={tick.y + 3}
                    className="fill-[#8c947d] text-[9px] font-mono"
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
                          stroke="#79d1ff"
                          strokeWidth="1.5"
                          strokeDasharray={s.revised ? '4 3' : undefined}
                        />
                      )}
                      <circle
                        cx={x}
                        cy={y}
                        r="5"
                        fill={s.revised ? '#ffb547' : '#aef74e'}
                        stroke="#0a0f14"
                        strokeWidth="1.5"
                      />
                      <text
                        x={x}
                        y="128"
                        textAnchor="middle"
                        className="fill-[#8c947d] text-[9px] font-mono"
                      >
                        #{idx + 1} · {s.confidence}%
                      </text>
                    </g>
                  );
                })}
            </svg>
          </div>
          <div className="flex flex-wrap items-center gap-6 text-xs font-mono text-[#c1cab1]">
            <span className="flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-[#aef74e]" /> Held decision
            </span>
            <span className="flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-[#ffb547]" /> Revised under Stage 02 pressure
            </span>
          </div>
        </section>
      )}

      {/* Filter Bar */}
      <section className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-1 p-1 glass-panel rounded-xl">
          {FILTER_TABS.map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setFilter(tab.id)}
              className={`px-3 py-1.5 text-xs font-mono rounded-lg transition-colors whitespace-nowrap ${
                filter === tab.id
                  ? 'bg-[#252a30] text-[#aef74e] font-bold'
                  : 'text-[#c1cab1] hover:text-[#ffffff]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="relative w-full md:w-72">
          <Search className="w-4 h-4 text-[#8c947d] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            value={queryText}
            onChange={(e) => setQueryText(e.target.value)}
            placeholder="Search archive..."
            aria-label="Search archived experiments"
            className="w-full pl-9 pr-3 py-2 glass-textbox rounded-lg text-xs font-mono text-[#dee3ea] placeholder:text-[#8c947d] focus:outline-none focus:border-[#79d1ff]"
          />
        </div>
      </section>

      {/* Session List */}
      {filtered.length === 0 ? (
        <section className="glass-panel rounded-xl p-12 text-center space-y-4">
          <FileText className="w-8 h-8 text-[#8c947d] mx-auto" />
          <div className="space-y-1">
            <h2 className="font-display text-lg font-bold text-[#ffffff]">
              {sessions.length === 0 ? 'Archive Empty' : 'No Matching Trials'}
            </h2>
            <p className="text-sm text-[#c1cab1]">
              {sessions.length === 0
                ? 'Complete your first experiment to record your decisions and E.V.E. analysis.'
                : 'Adjust your division filter or search term.'}
            </p>
          </div>
          {sessions.length === 0 && (
            <button
              type="button"
              onClick={onStartFirst}
              className="px-5 py-2.5 text-xs font-mono font-bold uppercase bg-[#aef74e] text-[#102000] rounded hover:bg-[#c5ff7a] transition-colors"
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
              className="text-left glass-panel rounded-xl p-5 space-y-3 hover:border-[#79d1ff]/70 hover:bg-[#1b2025]/40 transition-all"
            >
              <div className="flex items-center justify-between gap-2 text-xs font-mono text-[#8c947d]">
                <span>
                  {sess.category} · {new Date(sess.createdAt).toLocaleDateString()}
                </span>
                <span className="tabular-nums text-[#aef74e]">+{sess.expEarned} EXP</span>
              </div>
              <h3 className="font-display text-lg font-bold text-[#ffffff]">
                {sess.experimentTitle}
              </h3>
              <p className="text-xs text-[#c1cab1] line-clamp-2 leading-relaxed">
                {sess.analysis.decisionSummary}
              </p>
              <div className="text-xs font-mono text-[#79d1ff] pt-1">
                Final Choice: {sess.decisions[sess.decisions.length - 1]?.choiceLabel}
              </div>
            </button>
          ))}
        </section>
      )}
    </main>
  );
}
