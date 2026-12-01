import { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowRight, Lock, Search, ShieldAlert, X, Zap } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import type {
  SecretExperimentDef,
  StandardCategory,
  SubjectProfile,
} from '../types/experiment';
import { SECRET_EXPERIMENTS, STANDARD_CATEGORIES } from '../utils/progression';
import { animateSectionStagger } from '../animations/facilityTimelines.js';

interface CategoriesScreenProps {
  profile: SubjectProfile;
  reducedMotion: boolean;
  onStartCategory: (category: StandardCategory) => void;
  onStartSecret: (secret: SecretExperimentDef) => void;
}

const ACCENT_MAP: Record<StandardCategory, { bar: string; badge: string; severity: number }> = {
  MORALITY: { bar: 'bg-[#B5FF55]', badge: 'text-[#B5FF55]', severity: 7 },
  SURVIVAL: { bar: 'bg-[#FF5555]', badge: 'text-[#FF5555]', severity: 9 },
  TRUST: { bar: 'bg-[#54C8FF]', badge: 'text-[#54C8FF]', severity: 6 },
  POWER: { bar: 'bg-[#FFB547]', badge: 'text-[#FFB547]', severity: 8 },
  IDENTITY: { bar: 'bg-[#54C8FF]', badge: 'text-[#54C8FF]', severity: 7 },
  'THE UNKNOWN': { bar: 'bg-[#B5FF55]', badge: 'text-[#B5FF55]', severity: 10 },
};

type PendingModal =
  | { kind: 'category'; category: (typeof STANDARD_CATEGORIES)[number] }
  | { kind: 'secret'; secret: SecretExperimentDef }
  | null;

export function CategoriesScreen({
  profile,
  reducedMotion,
  onStartCategory,
  onStartSecret,
}: CategoriesScreenProps) {
  const rootRef = useRef<HTMLElement>(null);
  const [filterTab, setFilterTab] = useState<'all' | 'preferred' | 'high'>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [pendingModal, setPendingModal] = useState<PendingModal>(null);

  useEffect(() => {
    return animateSectionStagger(rootRef.current, '[data-gsap="section-reveal"]', reducedMotion);
  }, [reducedMotion]);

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
    <main ref={rootRef} className="max-w-7xl mx-auto px-4 sm:px-6 py-6 sm:py-8 space-y-8">
      {/* Header & Filter Bar */}
      <section data-gsap="section-reveal" className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div className="space-y-1.5">
          <div className="font-mono text-[10px] tracking-[0.14em] uppercase text-[#54C8FF]">
            PROTOCOL SELECTION MATRIX // EXPOSURE INTENSITY: {profile.intensity.toUpperCase()}
          </div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-[#F2F4F5] uppercase">
            Experiment Divisions
          </h1>
          <p className="text-sm text-[#C6CED6] max-w-2xl">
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
                    ? 'bg-[#151B22] text-[#B5FF55] font-semibold'
                    : 'text-[#C6CED6] hover:text-[#F2F4F5]'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="relative">
            <Search className="w-3.5 h-3.5 text-[#89939D] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Filter protocols..."
              aria-label="Filter experiment protocols"
              className="w-full sm:w-52 pl-8 pr-3 py-2 rounded glass-textbox text-xs font-mono text-[#F2F4F5] placeholder:text-[#89939D] focus:outline-none focus:border-[#54C8FF]"
            />
          </div>
        </div>
      </section>

      {/* 6 Division Cards Grid */}
      <section data-gsap="section-reveal" className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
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
            <motion.article
              key={cat.id}
              whileHover={reducedMotion ? undefined : { y: -3 }}
              className="glass-panel rounded-xl overflow-hidden flex flex-col justify-between transition-colors hover:border-[#B5FF55]/50"
            >
              <div>
                <div className={`h-1 w-full ${meta.bar}`} />

                <div className="p-5 space-y-4">
                  <div className="flex items-center justify-between gap-2 font-mono text-[10px]">
                    <span className={`font-bold uppercase tracking-wider ${meta.badge}`}>
                      {cat.code}
                    </span>
                    <span className="px-2 py-0.5 rounded bg-[#080A0D]/45 text-[#C6CED6] uppercase">
                      {isPreferred ? 'Preferred' : 'Standard'}
                    </span>
                  </div>

                  <div className="space-y-1.5">
                    <h2 className="font-display text-xl font-bold text-[#F2F4F5] uppercase">
                      {cat.name}
                    </h2>
                    <p className="text-sm text-[#C6CED6] leading-relaxed">{cat.tagline}</p>
                  </div>

                  <div className="space-y-1.5 pt-1">
                    <div className="flex items-center justify-between font-mono text-[9px] text-[#89939D] uppercase">
                      <span>Cognitive Load Index</span>
                      <span className="text-[#F2F4F5] tabular-nums">{activeBars}/10</span>
                    </div>
                    <div className="grid grid-cols-10 gap-1">
                      {Array.from({ length: 10 }).map((_, idx) => (
                        <div
                          key={idx}
                          className={`h-1.5 rounded-sm ${
                            idx < activeBars ? meta.bar : 'bg-[#1E2731]/80'
                          }`}
                        />
                      ))}
                    </div>
                  </div>

                  <div className="p-3 rounded bg-[#080A0D]/35 border border-[#54C8FF]/20 text-xs text-[#C6CED6] leading-relaxed">
                    <span className="font-mono text-[10px] text-[#54C8FF] uppercase block mb-0.5">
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
                  className="w-full py-2.5 px-4 rounded bg-[#B5FF55] text-[#081200] font-mono text-xs font-bold uppercase tracking-wider hover:bg-[#c8ff7c] transition-colors inline-flex items-center justify-center gap-2"
                >
                  <span>Initiate {cat.name}</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </motion.article>
          );
        })}
      </section>

      {/* Safety & Protocol Directives Banner */}
      <section
        data-gsap="section-reveal"
        className="glass-panel rounded-xl p-5 grid grid-cols-1 md:grid-cols-3 gap-4 border-l-2 border-l-[#54C8FF]"
      >
        <div className="space-y-1">
          <div className="font-mono text-[10px] text-[#54C8FF] uppercase">
            DIRECTIVE 01 // NON-DIAGNOSTIC
          </div>
          <p className="text-xs text-[#C6CED6]">
            All scenarios are fictional stress-tests for reflection, never psychological or medical evaluations.
          </p>
        </div>
        <div className="space-y-1">
          <div className="font-mono text-[10px] text-[#B5FF55] uppercase">
            DIRECTIVE 02 // STAGE 02 SHIFT
          </div>
          <p className="text-xs text-[#C6CED6]">
            Expect concealed variables to surface immediately after your initial commitment.
          </p>
        </div>
        <div className="space-y-1">
          <div className="font-mono text-[10px] text-[#FF5555] uppercase">
            DIRECTIVE 03 // UNALTERABLE LOGS
          </div>
          <p className="text-xs text-[#C6CED6]">
            Every rationale and revision is preserved in your archive for E.V.E. cross-examination.
          </p>
        </div>
      </section>

      {/* Classified Secret Experiments Vault */}
      <section data-gsap="section-reveal" className="space-y-4 pt-2">
        <div className="space-y-1">
          <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-[#FF5555]">
            RESTRICTED ACCESS // ANOMALY PROTOCOLS
          </p>
          <h2 className="font-display text-2xl font-bold text-[#F2F4F5] uppercase">
            Classified Secret Experiments
          </h2>
          <p className="text-sm text-[#C6CED6] max-w-2xl">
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
                  unlocked ? 'border-[#54C8FF]/50' : 'opacity-80'
                }`}
              >
                <div className="space-y-2">
                  <div className="flex items-center justify-between font-mono text-[10px]">
                    <span className="text-[#89939D]">{sec.code}</span>
                    <span className={unlocked ? 'text-[#B5FF55]' : 'text-[#89939D]'}>
                      {unlocked
                        ? 'UNLOCKED'
                        : `LOCKED (${profile.completedCount}/${sec.unlockRequirementCount})`}
                    </span>
                  </div>
                  <h3 className="font-display text-lg font-bold text-[#F2F4F5]">{sec.title}</h3>
                  <p className="text-xs text-[#C6CED6] leading-relaxed">{sec.description}</p>
                </div>

                {unlocked ? (
                  <button
                    type="button"
                    onClick={() => setPendingModal({ kind: 'secret', secret: sec })}
                    className="w-full py-2 px-3 rounded bg-[#080A0D]/45 border border-[#54C8FF] text-[#54C8FF] font-mono text-xs font-bold uppercase tracking-wider hover:bg-[#54C8FF] hover:text-[#04141D] transition-colors"
                  >
                    Launch {sec.code}
                  </button>
                ) : (
                  <div className="inline-flex items-center gap-1.5 font-mono text-xs text-[#89939D]">
                    <Lock className="w-3.5 h-3.5" />
                    <span>Complete {sec.unlockRequirementCount} experiments to unlock</span>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {/* Protocol Launch Confirmation Modal via Framer Motion */}
      <AnimatePresence>
        {pendingModal && (
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-labelledby="protocol-modal-title"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: reducedMotion ? 0 : 0.16 }}
            className="fixed inset-0 z-50 bg-[#080A0D]/82 flex items-center justify-center p-4"
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.96, y: 8 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: 8 }}
              transition={{ duration: reducedMotion ? 0 : 0.2 }}
              className="glass-panel-elevated max-w-lg w-full rounded-xl p-6 space-y-5 border border-[#B5FF55]/45 shadow-2xl"
            >
              <div className="flex items-center justify-between border-b border-[#1E2731] pb-3">
                <div className="flex items-center gap-2 font-mono text-xs text-[#B5FF55] uppercase">
                  <Zap className="w-4 h-4" />
                  <span>SYNAPSE DEPLOYMENT CONFIRMATION</span>
                </div>
                <button
                  type="button"
                  onClick={() => setPendingModal(null)}
                  aria-label="Close protocol confirmation"
                  className="text-[#89939D] hover:text-[#F2F4F5]"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="space-y-2">
                <div className="font-mono text-xs text-[#54C8FF]">
                  {pendingModal.kind === 'category'
                    ? `${pendingModal.category.code} // DIVISION PROTOCOL`
                    : `${pendingModal.secret.code} // CLASSIFIED ANOMALY`}
                </div>
                <h2 id="protocol-modal-title" className="font-display text-2xl font-bold text-[#F2F4F5]">
                  {pendingModal.kind === 'category'
                    ? pendingModal.category.name
                    : pendingModal.secret.title}
                </h2>
                <p className="text-sm text-[#C6CED6] leading-relaxed">
                  {pendingModal.kind === 'category'
                    ? pendingModal.category.tagline
                    : pendingModal.secret.description}
                </p>
              </div>

              <div className="p-3 rounded bg-[#080A0D]/60 border border-[#54C8FF]/20 flex items-center justify-between font-mono text-xs">
                <span className="text-[#89939D]">CALIBRATED EXPOSURE:</span>
                <span className="text-[#B5FF55] font-semibold uppercase">
                  {pendingModal.kind === 'secret' ? 'EXTREME' : profile.intensity} ·{' '}
                  {profile.timedDecisions ? '60S TIMER' : 'UNTIMED'}
                </span>
              </div>

              <div className="flex items-center justify-end gap-3 pt-1">
                <button
                  type="button"
                  onClick={() => setPendingModal(null)}
                  className="px-4 py-2 rounded bg-[#151B22] hover:bg-[#1E2731] text-[#F2F4F5] font-mono text-xs uppercase tracking-wider"
                >
                  Abort Selection
                </button>
                <button
                  type="button"
                  onClick={handleConfirmLaunch}
                  className="px-5 py-2 rounded bg-[#B5FF55] hover:bg-[#c8ff7c] text-[#081200] font-mono text-xs font-bold uppercase tracking-wider inline-flex items-center gap-2"
                >
                  <ShieldAlert className="w-3.5 h-3.5" />
                  <span>Engage Synapse</span>
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </main>
  );
}
