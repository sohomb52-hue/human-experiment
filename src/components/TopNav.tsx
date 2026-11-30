import { Menu, X, Volume2, VolumeX, Play, ShieldAlert } from 'lucide-react';
import { useEffect, useState, type ReactNode } from 'react';
import type { AppScreen, SubjectProfile } from '../types/experiment';

export type ExperimentStage = 1 | 2 | 3 | 4 | 5;

interface FacilityShellProps {
  activeScreen: AppScreen;
  activeStage?: ExperimentStage;
  profile: SubjectProfile;
  aiConfigured: boolean | null;
  hasActiveExperiment: boolean;
  onNavigate: (screen: AppScreen) => void;
  onJumpToStage?: (stage: ExperimentStage) => void;
  onQuickStart: () => void;
  onToggleSound: () => void;
  onAbortExperiment?: () => void;
  children: ReactNode;
}

interface NavRow {
  code: string;
  label: string;
  badge: string;
  badgeTone?: 'lime' | 'cyan' | 'muted' | 'amber';
  isActive: boolean;
  onClick: () => void;
}

export function FacilityShell({
  activeScreen,
  activeStage,
  profile,
  aiConfigured,
  hasActiveExperiment,
  onNavigate,
  onJumpToStage,
  onQuickStart,
  onToggleSound,
  onAbortExperiment,
  children,
}: FacilityShellProps) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [utcTime, setUtcTime] = useState(() => new Date().toISOString().slice(11, 19));

  useEffect(() => {
    const timer = window.setInterval(() => {
      setUtcTime(new Date().toISOString().slice(11, 19));
    }, 1000);
    return () => window.clearInterval(timer);
  }, []);

  const handleRowClick = (fn: () => void) => {
    setMobileOpen(false);
    fn();
  };

  const navRows: NavRow[] = [
    {
      code: '01',
      label: 'Boot / Intro',
      badge: 'INIT',
      badgeTone: 'muted',
      isActive: activeScreen === 'landing',
      onClick: () => onNavigate('landing'),
    },
    {
      code: '02',
      label: 'Control Room',
      badge: 'LIVE',
      badgeTone: 'lime',
      isActive: activeScreen === 'control-room',
      onClick: () => onNavigate('control-room'),
    },
    {
      code: '03',
      label: 'Protocols',
      badge: 'DIV-6',
      badgeTone: 'muted',
      isActive: activeScreen === 'categories',
      onClick: () => onNavigate('categories'),
    },
    {
      code: '04',
      label: 'Active Sim',
      badge: hasActiveExperiment ? 'RUNNING' : 'READY',
      badgeTone: 'cyan',
      isActive: activeScreen === 'experiment' && (!activeStage || activeStage <= 2),
      onClick: () => {
        if (hasActiveExperiment) {
          onNavigate('experiment');
          if (onJumpToStage && activeStage && activeStage > 2) {
            onJumpToStage(1);
          }
        } else {
          onQuickStart();
        }
      },
    },
    {
      code: '05',
      label: 'E.V.E. Interrogation',
      badge: 'AI:SYNC',
      badgeTone: 'lime',
      isActive: activeScreen === 'experiment' && activeStage === 4,
      onClick: () => {
        if (hasActiveExperiment && onJumpToStage) {
          onNavigate('experiment');
          onJumpToStage(4);
        } else if (hasActiveExperiment) {
          onNavigate('experiment');
        } else {
          onQuickStart();
        }
      },
    },
    {
      code: '06',
      label: 'Consequence Matrix',
      badge: 'BRANCH',
      badgeTone: 'muted',
      isActive: activeScreen === 'experiment' && activeStage === 3,
      onClick: () => {
        if (hasActiveExperiment && onJumpToStage) {
          onNavigate('experiment');
          onJumpToStage(3);
        } else if (hasActiveExperiment) {
          onNavigate('experiment');
        } else {
          onNavigate('categories');
        }
      },
    },
    {
      code: '07',
      label: 'Telemetry Analysis',
      badge: 'BIO:OK',
      badgeTone: 'cyan',
      isActive: activeScreen === 'experiment' && activeStage === 5,
      onClick: () => {
        if (hasActiveExperiment && onJumpToStage) {
          onNavigate('experiment');
          onJumpToStage(5);
        } else {
          onNavigate('archive');
        }
      },
    },
    {
      code: '08',
      label: 'Archive Logs',
      badge: `REC:${profile.completedCount}`,
      badgeTone: 'muted',
      isActive: activeScreen === 'archive',
      onClick: () => onNavigate('archive'),
    },
    {
      code: '09',
      label: 'Classifications',
      badge: `${profile.exp} EXP`,
      badgeTone: 'amber',
      isActive: activeScreen === 'classifications',
      onClick: () => onNavigate('classifications'),
    },
    {
      code: '10',
      label: 'Calibration',
      badge: 'CONFIG',
      badgeTone: 'muted',
      isActive: activeScreen === 'settings',
      onClick: () => onNavigate('settings'),
    },
  ];

  const badgeStyles: Record<NonNullable<NavRow['badgeTone']>, string> = {
    lime: 'bg-[#1b2025] text-[#aef74e] border border-[#aef74e]/25',
    cyan: 'bg-[#1b2025] text-[#79d1ff] border border-[#79d1ff]/25',
    amber: 'bg-[#1b2025] text-[#ffb547] border border-[#ffb547]/25',
    muted: 'bg-[#1b2025] text-[#8c947d] border border-[#252a30]',
  };

  const sidebarContent = (
    <div className="flex flex-col justify-between h-full">
      <div className="flex flex-col min-h-0">
        {/* Brand Logo Header */}
        <button
          type="button"
          onClick={() => handleRowClick(() => onNavigate('control-room'))}
          className="h-20 px-4 flex items-center gap-3 bg-[#0a0f14]/25 border-b border-[#252a30]/70 text-left hover:bg-[#1b2025]/40 transition-colors shrink-0"
        >
          <div className="w-9 h-9 rounded-md overflow-hidden border border-[#79d1ff]/40 shrink-0 bg-[#0a0f14]/40">
            <img
              src="/src/assets/images/eve_optical_aperture_1796060399150.jpg"
              alt="E.V.E. Optical Core"
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover"
            />
          </div>
          <div className="flex flex-col min-w-0">
            <span className="font-mono text-[11px] font-semibold tracking-widest text-[#ffffff] uppercase truncate">
              THE HUMAN EXPERIMENT
            </span>
            <span className="font-mono text-[9px] tracking-[0.12em] text-[#8c947d] uppercase truncate">
              FACILITY V-9 // PROTOCOL
            </span>
          </div>
        </button>

        {/* Sector Matrix Indicator */}
        <div className="px-4 py-2 bg-[#0a0f14]/20 border-b border-[#252a30]/70 flex items-center justify-between shrink-0">
          <span className="font-mono text-[9px] tracking-[0.12em] text-[#8c947d] uppercase">
            SECTOR MATRIX
          </span>
          <span className="font-mono text-[9px] tracking-[0.12em] text-[#79d1ff] flex items-center gap-1.5">
            <span className="w-1.5 h-1.5 rounded-full bg-[#79d1ff] animate-pulse" />
            SEC-04 OMEGA
          </span>
        </div>

        {/* Numbered Navigation */}
        <nav
          aria-label="Facility navigation"
          className="flex flex-col gap-1 px-2 py-3 overflow-y-auto"
        >
          {navRows.map((row) => (
            <button
              key={row.code}
              type="button"
              onClick={() => handleRowClick(row.onClick)}
              aria-current={row.isActive ? 'page' : undefined}
              className={`w-full flex items-center justify-between px-2.5 py-2 rounded transition-colors text-left ${
                row.isActive
                  ? 'bg-[#252a30] text-[#ffffff] font-semibold border border-[#aef74e]/35'
                  : 'text-[#c1cab1] hover:bg-[#252a30]/70 hover:text-[#dee3ea] border border-transparent'
              }`}
            >
              <span className="flex items-center gap-2.5 min-w-0">
                <span
                  className={`font-mono text-xs ${
                    row.isActive ? 'text-[#aef74e]' : 'text-[#8c947d]'
                  }`}
                >
                  {row.code}
                </span>
                <span className="font-mono text-xs uppercase tracking-wider truncate">
                  {row.label}
                </span>
              </span>
              <span
                className={`font-mono text-[9px] px-1.5 py-0.5 rounded uppercase tracking-wider shrink-0 ${
                  badgeStyles[row.badgeTone || 'muted']
                }`}
              >
                {row.badge}
              </span>
            </button>
          ))}
        </nav>
      </div>

      {/* E.V.E. Core System Status Footer Widget */}
      <div className="p-3 bg-[#0a0f14]/25 border-t border-[#252a30]/70 shrink-0">
        <div className="p-2.5 rounded bg-[#0a0f14]/30 border border-[#79d1ff]/20 flex flex-col gap-1">
          <div className="flex items-center justify-between">
            <span className="font-mono text-[9px] tracking-[0.12em] text-[#8c947d] uppercase">
              E.V.E. CORE SYSTEM
            </span>
            <span className="font-mono text-[9px] tracking-[0.12em] text-[#aef74e] uppercase">
              {aiConfigured === false ? 'CALIBRATION' : 'PULSE ACTIVE'}
            </span>
          </div>
          <div className="flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-[#aef74e] animate-pulse shrink-0" />
            <span className="font-mono text-xs text-[#79d1ff] truncate">
              QUANTUM NEURAL SYNC
            </span>
          </div>
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#0f1419] text-[#dee3ea] chamber-backdrop relative">
      {/* Desktop Fixed Sidebar */}
      <aside className="hidden lg:flex fixed left-0 top-0 bottom-0 w-72 z-50 glass-panel border-r border-[#252a30] flex-col">
        {sidebarContent}
      </aside>

      {/* Mobile Drawer Sidebar */}
      {mobileOpen && (
        <div className="lg:hidden fixed inset-0 z-50 flex">
          <div
            className="fixed inset-0 bg-[#080a0d]/80 backdrop-blur-sm"
            onClick={() => setMobileOpen(false)}
            aria-hidden="true"
          />
          <aside className="relative w-72 max-w-[85vw] h-full glass-panel border-r border-[#252a30] z-10 flex flex-col">
            <button
              type="button"
              onClick={() => setMobileOpen(false)}
              aria-label="Close navigation menu"
              className="absolute top-3 right-3 p-1.5 rounded bg-[#1b2025] text-[#c1cab1] hover:text-[#ffffff]"
            >
              <X className="w-4 h-4" />
            </button>
            {sidebarContent}
          </aside>
        </div>
      )}

      {/* Main Content Shell */}
      <div className="relative z-10 lg:pl-72 flex flex-col min-h-screen">
        {/* Top Telemetry Header */}
        <header className="sticky top-0 z-40 h-16 sm:h-20 bg-[#0a0f14]/60 backdrop-blur-md border-b border-[#79d1ff]/20">
          <div className="h-full w-full px-4 sm:px-6 flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 sm:gap-5 min-w-0">
              <button
                type="button"
                onClick={() => setMobileOpen(true)}
                aria-label="Open navigation menu"
                className="lg:hidden p-2 rounded bg-[#0a0f14]/35 border border-[#252a30] text-[#dee3ea] hover:border-[#aef74e]"
              >
                <Menu className="w-4 h-4" />
              </button>

              <div className="flex flex-col min-w-0">
                <span className="font-mono text-[9px] tracking-[0.12em] text-[#8c947d] uppercase">
                  SUBJECT IDENTIFIER
                </span>
                <span className="font-mono text-xs sm:text-sm text-[#79d1ff] font-bold tracking-wider truncate">
                  {profile.subjectId}
                </span>
              </div>

              <div className="hidden xl:flex items-center gap-3">
                <div className="flex items-center gap-2 px-2.5 py-1 rounded bg-[#0a0f14]/30 border border-[#79d1ff]/20">
                  <span className="w-2 h-2 rounded-full bg-[#aef74e] animate-pulse" />
                  <span className="font-mono text-xs text-[#dee3ea]">
                    CONTAINMENT STABLE [99.8%]
                  </span>
                </div>
                <div className="flex items-center gap-1.5 px-2.5 py-1 rounded bg-[#0a0f14]/30 border border-[#79d1ff]/20">
                  <span className="font-mono text-[9px] text-[#8c947d]">INTENSITY</span>
                  <span className="font-mono text-xs text-[#79d1ff] uppercase">
                    {profile.intensity}
                  </span>
                </div>
              </div>
            </div>

            <div className="flex items-center gap-2.5 sm:gap-4 shrink-0">
              <button
                type="button"
                onClick={onToggleSound}
                aria-label={profile.soundEnabled ? 'Mute laboratory audio' : 'Enable laboratory audio'}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded bg-[#0a0f14]/30 border border-[#79d1ff]/20 text-xs font-mono text-[#c1cab1] hover:text-[#ffffff] hover:border-[#79d1ff]/50 transition-colors"
              >
                {profile.soundEnabled ? (
                  <>
                    <Volume2 className="w-3.5 h-3.5 text-[#aef74e]" />
                    <span className="hidden sm:inline">AUDIO ON</span>
                  </>
                ) : (
                  <>
                    <VolumeX className="w-3.5 h-3.5" />
                    <span className="hidden sm:inline">AUDIO OFF</span>
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={() => {
                  if (hasActiveExperiment) {
                    onNavigate('experiment');
                  } else {
                    onQuickStart();
                  }
                }}
                className="inline-flex items-center gap-1.5 px-3 sm:px-4 py-1.5 sm:py-2 rounded bg-[#aef74e] text-[#102000] font-mono text-[11px] font-bold uppercase tracking-wider hover:bg-[#c5ff7a] transition-colors whitespace-nowrap"
              >
                <Play className="w-3.5 h-3.5 fill-current" />
                <span>{hasActiveExperiment ? 'Resume Trial' : 'Begin Experiment'}</span>
              </button>

              <div className="hidden md:flex items-center gap-3 pl-2 border-l border-[#252a30]">
                <div className="flex flex-col text-right">
                  <span className="font-mono text-xs text-[#ffffff] font-semibold">
                    {profile.classification}
                  </span>
                  <span className="font-mono text-[9px] text-[#aef74e] uppercase tracking-wider">
                    {profile.exp} EXP · {profile.completedCount} TRIALS
                  </span>
                </div>
                <div className="w-8 h-8 rounded-full overflow-hidden border border-[#79d1ff]/50 bg-[#0a0f14] shrink-0">
                  <img
                    src="/src/assets/images/eve_optical_aperture_1796060399150.jpg"
                    alt="Subject telemetry emblem"
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                </div>
              </div>
            </div>
          </div>
        </header>

        {/* Main Viewport */}
        <div className="flex-1 w-full pb-8 lg:pb-24">{children}</div>

        {/* Bottom Live Telemetry Footer (Desktop lg+) */}
        <footer className="hidden lg:block fixed bottom-0 left-72 right-0 h-14 bg-[#0a0f14]/65 backdrop-blur-md border-t border-[#79d1ff]/20 z-40">
          <div className="h-full w-full px-4 sm:px-6 flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 overflow-hidden min-w-0">
              <span className="font-mono text-[9px] px-1.5 py-0.5 rounded bg-[#93000a] text-[#ffb4ab] tracking-widest shrink-0 uppercase font-semibold">
                LIVE TELEMETRY
              </span>
              <div className="flex items-center gap-4 font-mono text-xs text-[#c1cab1] whitespace-nowrap overflow-hidden text-ellipsis">
                <span className="flex items-center gap-1.5">
                  <span className="w-1.5 h-1.5 rounded-full bg-[#aef74e]" />
                  SYNAPSE INTEGRITY: NOMINAL
                </span>
                <span className="hidden md:inline text-[#8c947d]">|</span>
                <span className="hidden md:flex items-center gap-1.5 text-[#79d1ff]">
                  <span className="w-1.5 h-1.5 rounded-full bg-[#79d1ff] animate-pulse" />
                  ENGINE: {aiConfigured === false ? 'CALIBRATION FALLBACK' : 'E.V.E. SYNTHESIS LIVE'}
                </span>
                <span className="hidden xl:inline text-[#8c947d]">|</span>
                <span className="hidden xl:flex items-center gap-1.5">
                  <span className="w-1.5 h-1.5 rounded-full bg-[#aef74e]" />
                  EXPOSURE: {profile.intensity.toUpperCase()}
                </span>
              </div>
            </div>

            <div className="flex items-center gap-3 shrink-0">
              <div className="font-mono text-xs text-[#8c947d] hidden sm:block tabular-nums">
                <span className="text-[#dee3ea] font-semibold">T-SYS:</span> {utcTime} UTC
              </div>
              {hasActiveExperiment && onAbortExperiment ? (
                <button
                  type="button"
                  onClick={onAbortExperiment}
                  className="px-2.5 py-1 rounded bg-[#93000a] hover:bg-[#b20d17] text-[#ffdad6] font-mono text-[10px] font-semibold tracking-widest uppercase transition-colors inline-flex items-center gap-1.5"
                >
                  <ShieldAlert className="w-3 h-3" />
                  <span>ABORT TRIAL</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => onNavigate('landing')}
                  className="px-2.5 py-1 rounded bg-[#0a0f14]/35 hover:bg-[#1b2025]/50 border border-[#79d1ff]/20 text-[#c1cab1] hover:text-[#ffffff] font-mono text-[10px] tracking-widest uppercase transition-colors"
                >
                  INTAKE GATE
                </button>
              )}
            </div>
          </div>
        </footer>
      </div>
    </div>
  );
}

export const TopNav = FacilityShell;
