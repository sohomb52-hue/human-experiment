import { useMemo, useState } from "react";
import { Search, Trash2, FileText, ArrowLeft } from "lucide-react";
import { RadarChart } from "./RadarChart.jsx";
import { ComicIssueHeader, ComicPanel, ComicSpeechPlate, ComicStamp } from "./ComicChrome.jsx";

const FILTER_TABS = [
  { id: "ALL", label: "All" },
  { id: "MORALITY", label: "Morality" },
  { id: "SURVIVAL", label: "Survival" },
  { id: "TRUST", label: "Trust" },
  { id: "POWER", label: "Power" },
  { id: "IDENTITY", label: "Identity" },
  { id: "THE UNKNOWN", label: "The Unknown" },
  { id: "SECRET", label: "Secret" }
];

function ArchiveScreen({
  sessions,
  hasMore = false,
  loadingMore = false,
  onLoadMore = null,
  onUpdateNotes,
  onDeleteSession,
  onStartFirst
}) {
  const [filter, setFilter] = useState("ALL");
  const [queryText, setQueryText] = useState("");
  const [selectedId, setSelectedId] = useState(null);
  const [noteDraft, setNoteDraft] = useState("");
  const [savingNote, setSavingNote] = useState(false);
  const [noteSavedMsg, setNoteSavedMsg] = useState(false);
  const [noteError, setNoteError] = useState(null);

  const filtered = useMemo(() => {
    return sessions.filter((s) => {
      if (filter !== "ALL" && s.category !== filter) return false;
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

  const openSession = (sess) => {
    setSelectedId(sess.sessionId);
    setNoteDraft(sess.personalNotes || "");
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
      setNoteError(err instanceof Error ? err.message : "Unable to save notes.");
    } finally {
      setSavingNote(false);
    }
  };

  if (selectedSession) {
    return (
      <main className="max-w-6xl mx-auto px-3.5 sm:px-6 py-5 sm:py-8 space-y-5 sm:space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => setSelectedId(null)}
            className="comic-btn-ink min-h-[44px] inline-flex items-center gap-2 px-3.5 py-2 rounded-sm bg-[#0D1219] text-xs font-mono text-[#C6CED6] hover:text-[#B5FF55]"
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
            className="comic-btn-ink min-h-[44px] inline-flex items-center gap-1.5 px-3.5 py-2 rounded-sm bg-[#1A0D10] border-[#FF5555]/50 text-xs font-mono text-[#FF8A8A] hover:bg-[#5E1418]"
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span>Remove Entry</span>
          </button>
        </div>

        <ComicPanel
          tone="cyan"
          caption={`RECORDED DOSSIER // ${selectedSession.category} · ${selectedSession.difficulty}`}
          badge={`+${selectedSession.expEarned} EXP`}
          badgeTone="lime"
        >
          <div className="p-4 sm:p-6 space-y-1.5">
            <div className="text-xs font-mono text-[#89939D]">
              Logged: {new Date(selectedSession.createdAt).toLocaleString()}
            </div>
            <h1 className="font-display text-xl sm:text-2xl font-bold text-[#F2F4F5] uppercase">
              {selectedSession.experimentTitle}
            </h1>
          </div>
        </ComicPanel>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-7 space-y-4">
            <ComicPanel caption="01. DECISION SEQUENCE" badge={`${selectedSession.decisions.length} COMMITS`} badgeTone="cyan">
              <div className="p-5 space-y-3">
                <div className="space-y-2.5 text-sm">
                  {selectedSession.decisions.map((d) => (
                    <div
                      key={d.stage}
                      className="p-3.5 bg-[#070B10] border-2 border-[#1E2731] rounded-sm"
                    >
                      <div className="text-xs font-mono text-[#54C8FF]">
                        Stage 0{d.stage} · Confidence {d.confidence}% · {d.timeSpentSeconds}s
                      </div>
                      <div className="font-semibold text-[#F2F4F5] mt-1">{d.choiceLabel}</div>
                      {d.reasoning && (
                        <p className="text-xs text-[#C6CED6] mt-1 italic">“{d.reasoning}”</p>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            </ComicPanel>

            <ComicPanel caption="02. E.V.E. ANALYSIS SUMMARY" tone="default">
              <div className="p-5 space-y-3">
                <p className="text-sm text-[#DEE3EA] leading-relaxed">
                  {selectedSession.analysis.decisionSummary}
                </p>
                <p className="text-sm text-[#C6CED6] leading-relaxed">
                  {selectedSession.analysis.moralFramework}
                </p>
                <p className="text-sm text-[#C6CED6] leading-relaxed">
                  {selectedSession.analysis.consistencyCheck}
                </p>
                <ComicSpeechPlate speaker="E.V.E. // FINAL OBSERVATION" tone="crimson" className="mt-3">
                  {selectedSession.analysis.eveObservation}
                </ComicSpeechPlate>
              </div>
            </ComicPanel>

            {selectedSession.interrogation.length > 0 && (
              <ComicPanel caption="03. INTERROGATION TRANSCRIPT" badge="CLASSIFIED" badgeTone="crimson">
                <div className="p-5 space-y-3">
                  {selectedSession.interrogation.map((m, idx) => (
                    <div
                      key={idx}
                      className={`p-3 rounded-sm border-2 text-xs leading-relaxed ${
                        m.role === "eve"
                          ? "bg-[#120A0D] border-[#FF5555]/45 text-[#F2F4F5]"
                          : "bg-[#0B140A] border-[#B5FF55]/40 text-[#DEE3EA]"
                      }`}
                    >
                      <span
                        className={`font-mono font-bold mr-2 ${
                          m.role === "eve" ? "text-[#FF5555]" : "text-[#B5FF55]"
                        }`}
                      >
                        {m.role === "eve" ? "E.V.E.:" : "SUBJECT:"}
                      </span>
                      <span>{m.content}</span>
                    </div>
                  ))}
                </div>
              </ComicPanel>
            )}
          </div>

          <div className="lg:col-span-5 space-y-5">
            <ComicPanel caption="SESSION PROFILE RADAR" tone="lime">
              <div className="p-5">
                <RadarChart metrics={selectedSession.analysis.metrics} />
              </div>
            </ComicPanel>

            <ComicPanel caption="PERSONAL ARCHIVE NOTES">
              <div className="p-4 sm:p-5 space-y-3">
                <label htmlFor="archive-notes-edit" className="text-xs font-mono text-[#C6CED6] uppercase">
                  Subject Marginalia
                </label>
                <textarea
                  id="archive-notes-edit"
                  rows={4}
                  value={noteDraft}
                  onChange={(e) => setNoteDraft(e.target.value)}
                  maxLength={4000}
                  placeholder="Add reflection notes..."
                  className="w-full p-3 comic-textbox rounded-sm text-base sm:text-sm text-[#DEE3EA] placeholder:text-[#89939D]/80 focus:outline-none focus:border-[#B5FF55]"
                />
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className={`text-xs font-mono ${noteError ? "text-[#FF8A8A]" : "text-[#B5FF55]"}`}>
                    {noteError || (noteSavedMsg ? "Notes updated" : "")}
                  </span>
                  <button
                    type="button"
                    disabled={savingNote}
                    onClick={handleSaveNotes}
                    className="comic-btn-primary min-h-[44px] px-4 py-2 text-xs font-mono font-bold uppercase bg-[#B5FF55] text-[#081200] rounded-sm hover:bg-[#c5ff7a]"
                  >
                    {savingNote ? "Saving..." : "Save Notes"}
                  </button>
                </div>
              </div>
            </ComicPanel>
          </div>
        </div>
      </main>
    );
  }

  return (
    <main className="max-w-7xl mx-auto px-3.5 sm:px-6 py-5 sm:py-8 space-y-6 sm:space-y-8">
      <ComicIssueHeader
        issueTag="SUBJECT RECORDS // ENCRYPTED ARCHIVE"
        title="Experiment Archive"
        subtitle="Inspect your completed scenarios, decision revisions, E.V.E. transcripts, and confidence trajectory over time."
        accent="cyan"
        rightSlot={<ComicStamp tone="cyan">{sessions.length} RECORDED TRIALS</ComicStamp>}
      />

      {/* SVG Decision & Confidence Evolution Timeline */}
      {sessions.length > 0 && (
        <ComicPanel
          caption="DECISION & CONFIDENCE TIMELINE"
          badge={`${sessions.length} RECORDED`}
          badgeTone="lime"
        >
          <div className="p-5 sm:p-6 space-y-4">
            <div className="overflow-x-auto">
              <svg
                viewBox={`0 0 ${Math.max(560, sessions.length * 110)} 140`}
                className="w-full min-w-[560px] h-36"
                role="img"
                aria-label="Decision confidence timeline across completed experiments"
              >
                {[
                  { y: 25, label: "100%" },
                  { y: 65, label: "50%" },
                  { y: 105, label: "0%" }
                ].map((tick) => (
                  <g key={tick.label}>
                    <line
                      x1="36"
                      y1={tick.y}
                      x2={Math.max(536, sessions.length * 110 - 20)}
                      y2={tick.y}
                      stroke="#25313E"
                      strokeWidth="1.5"
                      strokeDasharray={tick.label === "50%" ? "3 3" : undefined}
                    />
                    <text x="4" y={tick.y + 3} className="fill-[#89939D] text-[9px] font-mono">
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
                            strokeWidth="2"
                            strokeDasharray={s.revised ? "4 3" : undefined}
                          />
                        )}
                        <circle
                          cx={x}
                          cy={y}
                          r="5.5"
                          fill={s.revised ? "#FFB547" : "#B5FF55"}
                          stroke="#05070A"
                          strokeWidth="2"
                        />
                        <text x={x} y="128" textAnchor="middle" className="fill-[#89939D] text-[9px] font-mono">
                          #{idx + 1} · {s.confidence}%
                        </text>
                      </g>
                    );
                  })}
              </svg>
            </div>
            <div className="flex flex-wrap items-center gap-6 text-xs font-mono text-[#C6CED6]">
              <span className="flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-sm bg-[#B5FF55]" /> Held decision
              </span>
              <span className="flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-sm bg-[#FFB547]" /> Revised under Stage 02 pressure
              </span>
            </div>
          </div>
        </ComicPanel>
      )}

      {/* Filter Bar */}
      <section className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-center gap-1 p-1 comic-panel rounded-sm overflow-x-auto sm:flex-wrap no-scrollbar">
          {FILTER_TABS.map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setFilter(tab.id)}
              className={`min-h-[40px] px-3 py-1.5 text-xs font-mono rounded-sm transition-colors whitespace-nowrap shrink-0 ${
                filter === tab.id
                  ? "bg-[#151B22] border border-[#B5FF55]/60 text-[#B5FF55] font-bold"
                  : "text-[#C6CED6] hover:text-[#F2F4F5]"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="relative w-full md:w-72">
          <Search className="w-4 h-4 text-[#89939D] pointer-events-none z-10 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            value={queryText}
            onChange={(e) => setQueryText(e.target.value)}
            placeholder="Search archive..."
            aria-label="Search archived experiments"
            className="w-full min-h-[44px] pl-9 pr-3 py-2 comic-textbox rounded-sm text-base sm:text-xs font-mono text-[#DEE3EA] placeholder:text-[#89939D] focus:outline-none focus:border-[#54C8FF]"
          />
        </div>
      </section>

      {/* Session List */}
      {filtered.length === 0 ? (
        <ComicPanel caption="ARCHIVE STATUS">
          <div className="p-8 sm:p-12 text-center space-y-4">
            <FileText className="w-8 h-8 text-[#89939D] mx-auto" />
            <div className="space-y-1">
              <h2 className="font-display text-lg font-bold text-[#F2F4F5] uppercase">
                {sessions.length === 0 ? "Archive Empty" : "No Matching Trials"}
              </h2>
              <p className="text-sm text-[#C6CED6]">
                {sessions.length === 0
                  ? "Complete your first experiment to record your decisions and E.V.E. analysis."
                  : "Adjust your division filter or search term."}
              </p>
            </div>
            {sessions.length === 0 && (
              <button
                type="button"
                onClick={onStartFirst}
                className="comic-btn-primary w-full sm:w-auto min-h-[48px] px-5 py-2.5 text-xs font-mono font-bold uppercase bg-[#B5FF55] text-[#081200] rounded-sm hover:bg-[#c5ff7a]"
              >
                Start First Experiment
              </button>
            )}
          </div>
        </ComicPanel>
      ) : (
        <div className="space-y-6">
          <section className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {filtered.map((sess) => (
              <button
                key={sess.sessionId}
                type="button"
                onClick={() => openSession(sess)}
                className="w-full text-left comic-panel comic-halftone rounded-md p-4 sm:p-5 space-y-3 hover:border-[#54C8FF] hover:bg-[#101822] transition-all"
              >
                <div className="flex items-center justify-between gap-2 text-xs font-mono text-[#89939D]">
                  <span>
                    {sess.category} · {new Date(sess.createdAt).toLocaleDateString()}
                  </span>
                  <ComicStamp tone="lime">+{sess.expEarned} EXP</ComicStamp>
                </div>
                <h3 className="font-display text-lg font-bold text-[#F2F4F5] uppercase">
                  {sess.experimentTitle}
                </h3>
                <p className="text-xs text-[#C6CED6] line-clamp-2 leading-relaxed">
                  {sess.analysis.decisionSummary}
                </p>
                <div className="text-xs font-mono text-[#54C8FF] pt-1 border-t border-[#1E2731]">
                  Final Choice: {sess.decisions[sess.decisions.length - 1]?.choiceLabel}
                </div>
              </button>
            ))}
          </section>

          {hasMore && onLoadMore && (
            <div className="flex justify-center">
              <button
                type="button"
                disabled={loadingMore}
                onClick={onLoadMore}
                className="comic-btn-ink w-full sm:w-auto min-h-[44px] px-5 py-2.5 text-xs font-mono uppercase bg-[#0D1219] text-[#54C8FF] border-[#54C8FF]/60 rounded-sm hover:bg-[#101C28] disabled:opacity-60"
              >
                {loadingMore ? "Decrypting Older Dossiers..." : "Load Older Trials"}
              </button>
            </div>
          )}
        </div>
      )}
    </main>
  );
}

export {
  ArchiveScreen
};
