import { useMemo, useState } from 'react';
import { ArrowRight, Lock, Search, ShieldAlert, X, Zap } from 'lucide-react';
import type {
  SecretExperimentDef,
  StandardCategory,
  SubjectProfile,
} from '../types/experiment';
import { SECRET_EXPERIMENTS, STANDARD_CATEGORIES } from '../utils/progression';

interface CategoriesScreenProps {
  profile: SubjectProfile;
  onStartCategory: (category: StandardCategory) => void;
  onStartSecret: (secret: SecretExperimentDef) => void;
}

const ACCENT_MAP: Record<StandardCategory, { bar: string; badge: string; severity: number }> = {
  MORALITY: { bar: 'bg-[#aef74e]', badge: 'text-[#aef74e]', severity: 7 },
  SURVIVAL: { bar: 'bg-[#ffb4ab]', badge: 'text-[#ffb4ab]', severity: 9 },
  TRUST: { bar: 'bg-[#79d1ff]', badge: 'text-[#79d1ff]', severity: 6 },
  POWER: { bar: 'bg-[#ffb547]', badge: 'text-[#ffb547]', severity: 8 },
  IDENTITY: { bar: 'bg-[#c3e8ff]', badge: 'text-[#79d1ff]', severity: 7 },
  'THE UNKNOWN': { bar: 'bg-[#93da32]', badge: 'text-[#aef74e]', severity: 10 },
};

type PendingModal =
  | { kind: 'category'; category: (typeof STANDARD_CATEGORIES)[number] }
  | { kind: 'secret'; secret: SecretExperimentDef }
  | null;

export function CategoriesScreen({
  profile,
  onStartCategory,
  onStartSecret,
}: CategoriesScreenProps) {
  const [filterTab, setFilterTab] = useState<'all' | 'preferred' | 'high'>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [pendingModal, setPendingModal] = useState<PendingModal>(null);

  const filteredCategories = useMemo(() => {
    return STANDARD_CATEGORIES.filter((cat) => {
      if (filterTab === 'preferred' && !profile.preferredCategories.includes(cat.id)) {
        return false;
      }
      if (filterTab === 'high' && ACCENT_MAP[cat.id].severity < 8) {
        return false;
      }
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        return (
          cat.name.toLowerCase().includes(q) ||
          cat.tagline.toLowerCase().includes(q) ||
          cat.exampleDilemma.toLowerCase().includes(q) ||
          cat.code.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [filterTab, searchQuery, profile.preferredCategories]);

  const handleConfirmLaunch = () => {
    if (!pendingModal) return;
    const target = pendingModal;
    setPendingModal(null);
    if (target.kind === 'category') {
      onStartCategory(target.category.id);
    } else {
      onStartSecret(target.secret);
    }
  };

  return (
    <main className="max-w-7xl mx-auto px-4 sm:px-6 py-6 sm:py-8 space-y-8">
      {/* Header & Filter Bar */}
      <section className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div className="space-y-1.5">
          <div className="font-mono text-[10px] tracking-[0.14em] uppercase text-[#79d1ff]">
            PROTOCOL SELECTION MATRIX // EXPOSURE INTENSITY: {profile.intensity.toUpperCase()}
          </div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-[#ffffff] uppercase">
            Experiment Divisions
          </h1>
          <p className="text-sm text-[#c1cab1] max-w-2xl">
            Each division isolates a distinct pressure on human judgment. Select a protocol to review its briefing and initialize neural synthesis.
          </p>
        </div>

        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
          <div className="flex items-center gap-1 p-1 rounded glass-panel">
            {[
              { id: 'all' as const, label: 'All (6)' },
              { id: 'preferred' as const, label: 'Preferred' },
              { id: 'high' as const, label: 'High Severity' },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setFilterTab(tab.id)}
                className={`px-3 py-1.5 rounded font-mono text-xs uppercase transition-colors whitespace-nowrap ${
                  filterTab === tab.id
                    ? 'bg-[#252a30] text-[#aef74e] font-semibold'
                    : 'text-[#c1cab1] hover:text-[#ffffff]'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="relative">
            <Search className="w-3.5 h-3.5 text-[#8c947d] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Filter protocols..."
              aria-label="Filter experiment protocols"
              className="w-full sm:w-52 pl-8 pr-3 py-2 rounded glass-textbox text-xs font-mono text-[#dee3ea] placeholder:text-[#8c947d] focus:outline-none focus:border-[#79d1ff]"
            />
          </div>
        </div>
      </section>

      {/* 6 Division Cards Grid */}
      <section className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
        {filteredCategories.map((cat) => {
          const isPreferred = profile.preferredCategories.includes(cat.id);
          const meta = ACCENT_MAP[cat.id];
          const activeBars =
            profile.intensity === 'extreme'
              ? Math.min(10, meta.severity + 1)
              : profile.intensity === 'elevated'
              ? meta.severity
              : Math.max(4, meta.severity - 2);

          return (
            <article
              key={cat.id}
              className="glass-panel rounded-xl overflow-hidden flex flex-col justify-between transition-all hover:border-[#aef74e]/50"
            >
              <div>
                {/* Colored top accent strip */}
                <div className={`h-1 w-full ${meta.bar}`} />

                <div className="p-5 space-y-4">
                  <div className="flex items-center justify-between gap-2 font-mono text-[10px]">
                    <span className={`font-bold uppercase tracking-wider ${meta.badge}`}>
                      {cat.code}
                    </span>
                    <span className="px-2 py-0.5 rounded bg-[#0a0f14]/35 text-[#c1cab1] uppercase">
                      {isPreferred ? 'Preferred' : 'Standard'}
                    </span>
                  </div>

                  <div className="space-y-1.5">
                    <h2 className="font-display text-xl font-bold text-[#ffffff] uppercase">
                      {cat.name}
                    </h2>
                    <p className="text-sm text-[#c1cab1] leading-relaxed">{cat.tagline}</p>
                  </div>

                  {/* Stepped 10-bar severity gauge */}
                  <div className="space-y-1.5 pt-1">
                    <div className="flex items-center justify-between font-mono text-[9px] text-[#8c947d] uppercase">
                      <span>Cognitive Load Index</span>
                      <span className="text-[#dee3ea] tabular-nums">{activeBars}/10</span>
                    </div>
                    <div className="grid grid-cols-10 gap-1">
                      {Array.from({ length: 10 }).map((_, idx) => (
                        <div
                          key={idx}
                          className={`h-1.5 rounded-sm ${
                            idx < activeBars ? meta.bar : 'bg-[#252a30]/70'
                          }`}
                        />
                      ))}
                    </div>
                  </div>

                  <div className="p-3 rounded bg-[#0a0f14]/30 border border-[#79d1ff]/20 text-xs text-[#c1cab1] leading-relaxed">
                    <span className="font-mono text-[10px] text-[#79d1ff] uppercase block mb-0.5">
                      Reference Case
                    </span>
                    {cat.exampleDilemma}
                  </div>
                </div>
              </div>

              <div className="px-5 pb-5">
                <button
                  type="button"
                  onClick={() => setPendingModal({ kind: 'category', category: cat })}
                  className="w-full py-2.5 px-4 rounded bg-[#aef74e] text-[#102000] font-mono text-xs font-bold uppercase tracking-wider hover:bg-[#c5ff7a] transition-colors inline-flex items-center justify-center gap-2"
                >
                  <span>Initiate {cat.name}</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </article>
          );
        })}
      </section>

      {/* Safety & Protocol Directives Banner */}
      <section className="glass-panel rounded-xl p-5 grid grid-cols-1 md:grid-cols-3 gap-4 border-l-2 border-l-[#79d1ff]">
        <div className="space-y-1">
          <div className="font-mono text-[10px] text-[#79d1ff] uppercase">
            DIRECTIVE 01 // NON-DIAGNOSTIC
          </div>
          <p className="text-xs text-[#c1cab1]">
            All scenarios are fictional stress-tests for reflection, never psychological or medical evaluations.
          </p>
        </div>
        <div className="space-y-1">
          <div className="font-mono text-[10px] text-[#aef74e] uppercase">
            DIRECTIVE 02 // STAGE 02 SHIFT
          </div>
          <p className="text-xs text-[#c1cab1]">
            Expect concealed variables to surface immediately after your initial commitment.
          </p>
        </div>
        <div className="space-y-1">
          <div className="font-mono text-[10px] text-[#ffb4ab] uppercase">
            DIRECTIVE 03 // UNALTERABLE LOGS
          </div>
          <p className="text-xs text-[#c1cab1]">
            Every rationale and revision is preserved in your archive for E.V.E. cross-examination.
          </p>
        </div>
      </section>

      {/* Classified Secret Experiments Vault */}
      <section className="space-y-4 pt-2">
        <div className="space-y-1">
          <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-[#ffb4ab]">
            RESTRICTED ACCESS // ANOMALY PROTOCOLS
          </p>
          <h2 className="font-display text-2xl font-bold text-[#ffffff] uppercase">
            Classified Secret Experiments
          </h2>
          <p className="text-sm text-[#c1cab1] max-w-2xl">
            Unlocked sequentially as you complete standard trials. These protocols inspect your archived history and challenge the facility itself.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {SECRET_EXPERIMENTS.map((sec) => {
            const unlocked = profile.completedCount >= sec.unlockRequirementCount;
            return (
              <div
                key={sec.secretId}
                className={`glass-panel rounded-xl p-5 flex flex-col justify-between gap-4 ${
                  unlocked ? 'border-[#79d1ff]/50' : 'opacity-80'
                }`}
              >
                <div className="space-y-2">
                  <div className="flex items-center justify-between font-mono text-[10px]">
                    <span className="text-[#8c947d]">{sec.code}</span>
                    <span className={unlocked ? 'text-[#aef74e]' : 'text-[#8c947d]'}>
                      {unlocked
                        ? 'UNLOCKED'
                        : `LOCKED (${profile.completedCount}/${sec.unlockRequirementCount})`}
                    </span>
                  </div>
                  <h3 className="font-display text-lg font-bold text-[#ffffff]">{sec.title}</h3>
                  <p className="text-xs text-[#c1cab1] leading-relaxed">{sec.description}</p>
                </div>

                {unlocked ? (
                  <button
                    type="button"
                    onClick={() => setPendingModal({ kind: 'secret', secret: sec })}
                    className="w-full py-2 px-3 rounded bg-[#0a0f14]/35 border border-[#79d1ff] text-[#79d1ff] font-mono text-xs font-bold uppercase tracking-wider hover:bg-[#79d1ff] hover:text-[#001e2c] transition-colors"
                  >
                    Launch {sec.code}
                  </button>
                ) : (
                  <div className="inline-flex items-center gap-1.5 font-mono text-xs text-[#8c947d]">
                    <Lock className="w-3.5 h-3.5" />
                    <span>Complete {sec.unlockRequirementCount} experiments to unlock</span>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {/* Protocol Launch Confirmation Modal */}
      {pendingModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="protocol-modal-title"
          className="fixed inset-0 z-50 bg-[#080a0d]/85 backdrop-blur-md flex items-center justify-center p-4"
        >
          <div className="glass-panel-elevated max-w-lg w-full rounded-xl p-6 space-y-5 border border-[#aef74e]/40 shadow-2xl">
            <div className="flex items-center justify-between border-b border-[#252a30] pb-3">
              <div className="flex items-center gap-2 font-mono text-xs text-[#aef74e] uppercase">
                <Zap className="w-4 h-4" />
                <span>SYNAPSE DEPLOYMENT CONFIRMATION</span>
              </div>
              <button
                type="button"
                onClick={() => setPendingModal(null)}
                aria-label="Close protocol confirmation"
                className="text-[#8c947d] hover:text-[#ffffff]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-2">
              <div className="font-mono text-xs text-[#79d1ff]">
                {pendingModal.kind === 'category'
                  ? `${pendingModal.category.code} // DIVISION PROTOCOL`
                  : `${pendingModal.secret.code} // CLASSIFIED ANOMALY`}
              </div>
              <h2 id="protocol-modal-title" className="font-display text-2xl font-bold text-[#ffffff]">
                {pendingModal.kind === 'category'
                  ? pendingModal.category.name
                  : pendingModal.secret.title}
              </h2>
              <p className="text-sm text-[#c1cab1] leading-relaxed">
                {pendingModal.kind === 'category'
                  ? pendingModal.category.tagline
                  : pendingModal.secret.description}
              </p>
            </div>

            <div className="p-3 rounded bg-[#0a0f14]/45 border border-[#79d1ff]/20 flex items-center justify-between font-mono text-xs">
              <span className="text-[#8c947d]">CALIBRATED EXPOSURE:</span>
              <span className="text-[#aef74e] font-semibold uppercase">
                {pendingModal.kind === 'secret' ? 'EXTREME' : profile.intensity} ·{' '}
                {profile.timedDecisions ? '60S TIMER' : 'UNTIMED'}
              </span>
            </div>

            <div className="flex items-center justify-end gap-3 pt-1">
              <button
                type="button"
                onClick={() => setPendingModal(null)}
                className="px-4 py-2 rounded bg-[#1b2025] hover:bg-[#252a30] text-[#dee3ea] font-mono text-xs uppercase tracking-wider"
              >
                Abort Selection
              </button>
              <button
                type="button"
                onClick={handleConfirmLaunch}
                className="px-5 py-2 rounded bg-[#aef74e] hover:bg-[#c5ff7a] text-[#102000] font-mono text-xs font-bold uppercase tracking-wider inline-flex items-center gap-2"
              >
                <ShieldAlert className="w-3.5 h-3.5" />
                <span>Engage Synapse</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
