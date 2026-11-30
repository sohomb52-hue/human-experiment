import { ArrowRight, Lock } from 'lucide-react';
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

export function CategoriesScreen({
  profile,
  onStartCategory,
  onStartSecret,
}: CategoriesScreenProps) {
  return (
    <main className="max-w-7xl mx-auto px-4 sm:px-6 py-8 space-y-10">
      <div className="space-y-2">
        <p className="font-mono text-xs text-[#54C8FF]">Experiment Matrix</p>
        <h1 className="font-display text-3xl font-bold tracking-tight text-[#F2F4F5]">
          Experiment Divisions
        </h1>
        <p className="text-sm sm:text-base text-[#89939D] max-w-2xl">
          Each division explores a distinct pressure on human judgment. Scenarios are generated dynamically at your selected intensity ({profile.intensity}).
        </p>
      </div>

      <section className="grid grid-cols-1 md:grid-cols-2 gap-5">
        {STANDARD_CATEGORIES.map((cat) => {
          const isPreferred = profile.preferredCategories.includes(cat.id);
          return (
            <div
              key={cat.id}
              className="bg-[#10151A] border border-[#1E2731] rounded-lg p-6 flex flex-col justify-between gap-5"
            >
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-2 text-xs font-mono text-[#89939D]">
                  <span>{cat.code}</span>
                  <span>{isPreferred ? 'Preferred Division' : 'Optional Division'}</span>
                </div>
                <h2 className="font-display text-2xl font-semibold text-[#F2F4F5]">
                  {cat.name}
                </h2>
                <p className="text-sm text-[#F2F4F5]/90 leading-relaxed">{cat.tagline}</p>
                <div className="pt-2 border-t border-[#1E2731] text-xs text-[#89939D] leading-relaxed">
                  <span className="font-mono text-[#54C8FF]">Reference Case: </span>
                  {cat.exampleDilemma}
                </div>
              </div>

              <div className="flex items-center justify-end">
                <button
                  type="button"
                  onClick={() => onStartCategory(cat.id)}
                  className="inline-flex items-center gap-2 px-4 py-2 text-xs sm:text-sm font-semibold bg-[#B5FF55] text-[#080A0D] rounded-md hover:bg-[#c8ff80] transition-colors"
                >
                  <span>Initiate {cat.name} Trial</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          );
        })}
      </section>

      <section className="space-y-4 pt-4 border-t border-[#1E2731]">
        <div className="space-y-1">
          <p className="font-mono text-xs text-[#FFB547]">Restricted Access</p>
          <h2 className="font-display text-2xl font-semibold text-[#F2F4F5]">
            Classified Secret Experiments
          </h2>
          <p className="text-sm text-[#89939D] max-w-2xl">
            Unlocked sequentially as you complete experiments. These protocols inspect your archived decisions and challenge the experiment itself.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {SECRET_EXPERIMENTS.map((sec) => {
            const unlocked = profile.completedCount >= sec.unlockRequirementCount;
            return (
              <div
                key={sec.secretId}
                className={`bg-[#10151A] border rounded-lg p-5 flex flex-col justify-between gap-4 ${
                  unlocked ? 'border-[#54C8FF]/60' : 'border-[#1E2731] opacity-80'
                }`}
              >
                <div className="space-y-2">
                  <div className="flex items-center justify-between text-xs font-mono text-[#89939D]">
                    <span>{sec.code}</span>
                    <span className={unlocked ? 'text-[#B5FF55]' : 'text-[#89939D]'}>
                      {unlocked ? 'Unlocked' : `Locked (${profile.completedCount}/${sec.unlockRequirementCount})`}
                    </span>
                  </div>
                  <h3 className="font-display text-lg font-semibold text-[#F2F4F5]">
                    {sec.title}
                  </h3>
                  <p className="text-xs text-[#89939D] leading-relaxed">{sec.description}</p>
                </div>

                {unlocked ? (
                  <button
                    type="button"
                    onClick={() => onStartSecret(sec)}
                    className="w-full py-2 text-xs font-semibold bg-[#151B22] border border-[#54C8FF] text-[#54C8FF] rounded-md hover:bg-[#54C8FF] hover:text-[#080A0D] transition-colors"
                  >
                    Launch {sec.code}
                  </button>
                ) : (
                  <div className="inline-flex items-center gap-1.5 text-xs font-mono text-[#89939D]">
                    <Lock className="w-3.5 h-3.5" />
                    <span>Complete {sec.unlockRequirementCount} experiments to unlock</span>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>
    </main>
  );
}
