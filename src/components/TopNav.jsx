import {
  Archive,
  Compass,
  LayoutGrid,
  Menu,
  Play,
  ShieldAlert,
  SlidersHorizontal,
  X
} from "lucide-react";
import { motion } from "motion/react";
import { useEffect, useState } from "react";
import { AudioController } from "./AudioController.jsx";
import { ComicStamp } from "./ComicChrome.jsx";

const EVE_STATE_TONE = {
  IDLE: { dot: "bg-[#54C8FF]", text: "text-[#54C8FF]" },
  THINKING: { dot: "bg-[#B5FF55]", text: "text-[#B5FF55]" },
  SPEAKING: { dot: "bg-[#54C8FF]", text: "text-[#54C8FF]" },
  WARNING: { dot: "bg-[#FF5555]", text: "text-[#FF5555]" },
  ANALYZING: { dot: "bg-[#B5FF55]", text: "text-[#B5FF55]" }
};

function UtcClock() {
  const [utcTime, setUtcTime] = useState(() => new Date().toISOString().slice(11, 19));
  useEffect(() => {
    const timer = window.setInterval(() => {
      setUtcTime(new Date().toISOString().slice(11, 19));
    }, 1000);
    return () => window.clearInterval(timer);
  }, []);
  return (
    <div className="font-mono text-xs text-[#89939D] hidden sm:block tabular-nums">
      <span className="text-[#F2F4F5] font-semibold">T-SYS:</span> {utcTime} UTC
    </div>
  );
}

function FacilityShell({
  activeScreen,
  activeStage,
  profile,
  aiConfigured,
  eveState,
  eveStatusLabel,
  hasActiveExperiment,
  onNavigate,
  onJumpToStage,
  onQuickStart,
  onToggleSound,
  onAbortExperiment,
  children
}) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const handleRowClick = (fn) => {
    setMobileOpen(false);
    fn();
  };

  const navRows = [
    {
      code: "01",
      label: "Boot / Intro",
      badge: "INIT",
      badgeTone: "muted",
      isActive: activeScreen === "landing",
      onClick: () => onNavigate("landing")
    },
    {
      code: "02",
      label: "Control Room",
      badge: "LIVE",
      badgeTone: "lime",
      isActive: activeScreen === "control-room",
      onClick: () => onNavigate("control-room")
    },
    {
      code: "03",
      label: "Protocols",
      badge: "DIV-6",
      badgeTone: "muted",
      isActive: activeScreen === "categories",
      onClick: () => onNavigate("categories")
    },
    {
      code: "04",
      label: "Active Sim",
      badge: hasActiveExperiment ? "RUNNING" : "READY",
      badgeTone: "cyan",
      isActive: activeScreen === "experiment" && (!activeStage || activeStage <= 2),
      onClick: () => {
        if (hasActiveExperiment) {
          onNavigate("experiment");
          if (onJumpToStage && activeStage && activeStage > 2) {
            onJumpToStage(1);
          }
        } else {
          onQuickStart();
        }
      }
    },
    {
      code: "05",
      label: "E.V.E. Interrogation",
      badge: "AI:SYNC",
      badgeTone: "lime",
      isActive: activeScreen === "experiment" && activeStage === 4,
      onClick: () => {
        if (hasActiveExperiment && onJumpToStage) {
          onNavigate("experiment");
          onJumpToStage(4);
        } else if (hasActiveExperiment) {
          onNavigate("experiment");
        } else {
          onQuickStart();
        }
      }
    },
    {
      code: "06",
      label: "Consequence Matrix",
      badge: "BRANCH",
      badgeTone: "muted",
      isActive: activeScreen === "experiment" && activeStage === 3,
      onClick: () => {
        if (hasActiveExperiment && onJumpToStage) {
          onNavigate("experiment");
          onJumpToStage(3);
        } else if (hasActiveExperiment) {
          onNavigate("experiment");
        } else {
          onNavigate("categories");
        }
      }
    },
    {
      code: "07",
      label: "Telemetry Analysis",
      badge: "BIO:OK",
      badgeTone: "cyan",
      isActive: activeScreen === "experiment" && activeStage === 5,
      onClick: () => {
        if (hasActiveExperiment && onJumpToStage) {
          onNavigate("experiment");
          onJumpToStage(5);
        } else {
          onNavigate("archive");
        }
      }
    },
    {
      code: "08",
      label: "Archive Logs",
      badge: `REC:${profile.completedCount}`,
      badgeTone: "muted",
      isActive: activeScreen === "archive",
      onClick: () => onNavigate("archive")
    },
    {
      code: "09",
      label: "Classifications",
      badge: `${profile.exp} EXP`,
      badgeTone: "amber",
      isActive: activeScreen === "classifications",
      onClick: () => onNavigate("classifications")
    },
    {
      code: "10",
      label: "Calibration",
      badge: "CONFIG",
      badgeTone: "muted",
      isActive: activeScreen === "settings",
      onClick: () => onNavigate("settings")
    }
  ];

  const badgeStyles = {
    lime: "bg-[#111D08] text-[#B5FF55] border-2 border-[#B5FF55]/45",
    cyan: "bg-[#081722] text-[#54C8FF] border-2 border-[#54C8FF]/45",
    amber: "bg-[#221707] text-[#FFB547] border-2 border-[#FFB547]/45",
    muted: "bg-[#0D1218] text-[#89939D] border-2 border-[#1E2731]"
  };

  const eveTone = EVE_STATE_TONE[eveState] || EVE_STATE_TONE.IDLE;

  const sidebarContent = (
    <div className="flex flex-col justify-between h-full comic-halftone">
      <div className="flex flex-col min-h-0 flex-1">
        {/* Graphic Novel Dossier Brand Header */}
        <button
          type="button"
          onClick={() => handleRowClick(() => onNavigate("control-room"))}
          className="min-h-[68px] lg:h-20 px-4 pr-14 lg:pr-4 flex items-center gap-3 bg-[#070A0F]/45 border-b-2 border-[#25313E]/80 text-left hover:bg-[#10161E]/65 transition-colors shrink-0"
        >
          <div className="w-10 h-10 rounded-sm overflow-hidden border-2 border-[#FF5555]/70 shrink-0 bg-[#080A0D] shadow-[2px_2px_0_rgba(0,0,0,0.9)]">
            <img
              src="/src/assets/images/eve_optical_aperture_1796060399150.jpg"
              alt="E.V.E. Optical Core"
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover"
            />
          </div>
          <div className="flex flex-col min-w-0">
            <span className="font-display text-xs font-bold tracking-wider text-[#F2F4F5] uppercase truncate">
              THE HUMAN EXPERIMENT
            </span>
            <span className="font-mono text-[9px] tracking-[0.14em] text-[#FF5555] font-semibold uppercase truncate">
              SUBJECT ZERO // DOSSIER V-9
            </span>
          </div>
        </button>

        {/* Sector Matrix Indicator */}
        <div className="px-4 py-2 bg-[#06090D]/45 border-b-2 border-[#1E2731]/80 flex items-center justify-between shrink-0">
          <span className="font-mono text-[9px] tracking-[0.14em] text-[#89939D] uppercase">
            CHAPTER FEED
          </span>
          <span className="font-mono text-[9px] tracking-[0.12em] text-[#54C8FF] font-bold flex items-center gap-1.5">
            <span className="w-1.5 h-1.5 rounded-full bg-[#54C8FF] animate-pulse" />
            SEC-04 OMEGA
          </span>
        </div>

        {/* Numbered Dossier Navigation */}
        <nav
          aria-label="Facility navigation"
          className="flex flex-col gap-1.5 px-2.5 py-3 overflow-y-auto flex-1 overscroll-contain"
        >
          {navRows.map((row) => (
            <motion.button
              key={row.code}
              type="button"
              whileHover={{ x: 2 }}
              whileTap={{ scale: 0.99 }}
              onClick={() => handleRowClick(row.onClick)}
              aria-current={row.isActive ? "page" : undefined}
              className={`w-full min-h-[44px] flex items-center justify-between px-2.5 py-2 rounded-sm transition-colors text-left ${
                row.isActive
                  ? "bg-[#111821] text-[#F2F4F5] font-semibold border-2 border-[#B5FF55] shadow-[3px_3px_0_rgba(0,0,0,0.9)]"
                  : "text-[#C6CED6] hover:bg-[#10161E]/85 hover:text-[#F2F4F5] border-2 border-transparent hover:border-[#27323F]"
              }`}
            >
              <span className="flex items-center gap-2.5 min-w-0">
                <span
                  className={`font-mono text-xs font-bold ${
                    row.isActive ? "text-[#B5FF55]" : "text-[#89939D]"
                  }`}
                >
                  {row.code}
                </span>
                <span className="font-mono text-xs uppercase tracking-wider truncate">
                  {row.label}
                </span>
              </span>
              <span
                className={`font-mono text-[9px] font-bold px-1.5 py-0.5 rounded-sm uppercase tracking-wider shrink-0 ${
                  badgeStyles[row.badgeTone || "muted"]
                }`}
              >
                {row.badge}
              </span>
            </motion.button>
          ))}
        </nav>
      </div>

      {/* E.V.E. Core System Status + Mobile Quick Controls */}
      <div className="p-3 bg-[#06090D]/55 border-t-2 border-[#25313E]/80 shrink-0 space-y-2.5 pb-[calc(0.75rem+env(safe-area-inset-bottom))] lg:pb-3">
        {hasActiveExperiment && onAbortExperiment && (
          <button
            type="button"
            onClick={() => handleRowClick(onAbortExperiment)}
            className="lg:hidden comic-btn-ink w-full min-h-[44px] px-3 py-2 rounded-sm bg-[#5E1418] hover:bg-[#7A1B20] border-[#FF5555]/70 text-[#FFDAD6] font-mono text-[11px] font-bold tracking-widest uppercase inline-flex items-center justify-center gap-1.5"
          >
            <ShieldAlert className="w-3.5 h-3.5" />
            <span>ABORT ACTIVE TRIAL</span>
          </button>
        )}

        <div className="p-3 rounded-sm bg-[#0A0F16]/65 border-2 border-[#FF5555]/45 shadow-[3px_3px_0_rgba(0,0,0,0.85)] flex flex-col gap-1.5">
          <div className="flex items-center justify-between">
            <span className="font-mono text-[9px] tracking-[0.14em] text-[#89939D] uppercase font-semibold">
              E.V.E. CORE STATE
            </span>
            <span className={`font-mono text-[9px] tracking-[0.12em] uppercase font-bold ${eveTone.text}`}>
              {eveState}
            </span>
          </div>
          <div className="flex items-center gap-2">
            <span className={`w-2 h-2 rounded-full animate-pulse shrink-0 ${eveTone.dot}`} />
            <span className="font-mono text-[11px] text-[#F2F4F5] truncate">
              {eveStatusLabel}
            </span>
          </div>
        </div>
      </div>
    </div>
  );

  const mobileTabs = [
    {
      id: "control",
      label: "Control",
      icon: LayoutGrid,
      active: activeScreen === "control-room",
      onClick: () => {
        setMobileOpen(false);
        onNavigate("control-room");
      }
    },
    {
      id: "protocols",
      label: "Protocols",
      icon: Compass,
      active: activeScreen === "categories",
      onClick: () => {
        setMobileOpen(false);
        onNavigate("categories");
      }
    },
    {
      id: "sim",
      label: hasActiveExperiment ? `Stage ${activeStage || 1}` : "Trial",
      icon: Play,
      active: activeScreen === "experiment",
      onClick: () => {
        setMobileOpen(false);
        if (hasActiveExperiment) {
          onNavigate("experiment");
        } else {
          onQuickStart();
        }
      }
    },
    {
      id: "archive",
      label: "Archive",
      icon: Archive,
      active: activeScreen === "archive",
      onClick: () => {
        setMobileOpen(false);
        onNavigate("archive");
      }
    },
    {
      id: "calibrate",
      label: "System",
      icon: SlidersHorizontal,
      active: activeScreen === "settings" || activeScreen === "classifications",
      onClick: () => setMobileOpen(true)
    }
  ];

  return (
    <div className="min-h-screen bg-transparent text-[#F2F4F5] relative">
      {/* Desktop Fixed Sidebar */}
      <aside className="hidden lg:flex fixed left-0 top-0 bottom-0 w-72 z-50 bg-[#080C12]/58 backdrop-blur-md border-r-2 border-[#25313E]/85 shadow-[4px_0_0_rgba(0,0,0,0.75)] flex-col">
        {sidebarContent}
      </aside>

      {/* Mobile & Tablet Drawer Sidebar */}
      {mobileOpen && (
        <div className="lg:hidden fixed inset-0 z-50 flex">
          <div
            className="fixed inset-0 bg-[#05070A]/85"
            onClick={() => setMobileOpen(false)}
            aria-hidden="true"
          />
          <aside
            aria-label="Mobile facility drawer"
            className="relative w-72 max-w-[86vw] h-full bg-[#090D13] border-r-2 border-[#B5FF55] shadow-[6px_0_0_rgba(0,0,0,0.95)] z-10 flex flex-col pt-[env(safe-area-inset-top)]"
          >
            <button
              type="button"
              onClick={() => setMobileOpen(false)}
              aria-label="Close navigation menu"
              className="absolute top-[calc(0.65rem+env(safe-area-inset-top))] right-2.5 min-w-[44px] min-h-[44px] flex items-center justify-center rounded-sm bg-[#151B22] border-2 border-[#27323F] text-[#C6CED6] hover:text-[#F2F4F5] z-20"
            >
              <X className="w-4 h-4" />
            </button>
            {sidebarContent}
          </aside>
        </div>
      )}

      {/* Main Content Shell */}
      <div className="relative z-10 lg:pl-72 flex flex-col min-h-screen">
        {/* Compact Top Comic Dossier Telemetry Header */}
        <header className="sticky top-0 z-40 pt-[env(safe-area-inset-top)] bg-[#080B10]/85 md:bg-[#080B10]/65 md:backdrop-blur-md border-b-2 border-[#25313E]/85 shadow-[0_4px_0_rgba(0,0,0,0.65)]">
          <div className="h-12 sm:h-14 lg:h-20 w-full px-3 sm:px-6 flex items-center justify-between gap-2 sm:gap-3">
            <div className="flex items-center gap-2 sm:gap-4 min-w-0">
              <button
                type="button"
                onClick={() => setMobileOpen(true)}
                aria-label="Open navigation menu"
                className="lg:hidden min-w-[44px] min-h-[44px] inline-flex items-center justify-center rounded-sm bg-[#10151A] border-2 border-[#27323F] text-[#F2F4F5] hover:border-[#B5FF55] shadow-[2px_2px_0_rgba(0,0,0,0.9)] shrink-0"
              >
                <Menu className="w-4 h-4" />
              </button>

              <div className="flex flex-col min-w-0">
                <span className="font-mono text-[8px] sm:text-[9px] tracking-[0.12em] text-[#89939D] uppercase whitespace-nowrap leading-none">
                  SUBJECT
                </span>
                <span className="font-mono text-[11px] sm:text-sm text-[#54C8FF] font-bold tracking-wider truncate max-w-[92px] sm:max-w-[160px] lg:max-w-none">
                  {profile.subjectId}
                </span>
              </div>

              <div className="hidden xl:flex items-center gap-2.5">
                <div className="flex items-center gap-2 px-2.5 py-1 rounded-sm bg-[#0D131B] border-2 border-[#25313E] shadow-[2px_2px_0_rgba(0,0,0,0.85)]">
                  <span className={`w-2 h-2 rounded-full animate-pulse ${eveTone.dot}`} />
                  <span className="font-mono text-xs text-[#F2F4F5]">
                    E.V.E.: <span className={`font-bold ${eveTone.text}`}>{eveState}</span>
                  </span>
                </div>
                <ComicStamp tone="cyan">
                  INTENSITY: {profile.intensity}
                </ComicStamp>
              </div>
            </div>

            <div className="flex items-center gap-2 sm:gap-3 shrink-0">
              <AudioController
                soundEnabled={profile.soundEnabled}
                onToggleSound={onToggleSound}
                variant="shell"
              />

              <motion.button
                type="button"
                whileTap={{ scale: 0.98 }}
                onClick={() => {
                  if (hasActiveExperiment) {
                    onNavigate("experiment");
                  } else {
                    onQuickStart();
                  }
                }}
                aria-label={hasActiveExperiment ? "Resume active trial" : "Begin new experiment"}
                className="comic-btn-primary min-h-[40px] sm:min-h-[44px] inline-flex items-center justify-center gap-1.5 px-2.5 sm:px-4 rounded-sm bg-[#B5FF55] text-[#081200] font-mono text-[11px] font-bold uppercase tracking-wider hover:bg-[#c8ff7c] whitespace-nowrap"
              >
                <Play className="w-3.5 h-3.5 fill-current shrink-0" />
                <span className="sm:hidden">
                  {hasActiveExperiment ? "Resume" : "Trial"}
                </span>
                <span className="hidden sm:inline">
                  {hasActiveExperiment ? "Resume Trial" : "Begin Experiment"}
                </span>
              </motion.button>

              <div className="hidden md:flex items-center gap-3 pl-3 border-l-2 border-[#1E2731]">
                <div className="flex flex-col text-right">
                  <span className="font-mono text-xs text-[#F2F4F5] font-bold">
                    {profile.classification}
                  </span>
                  <span className="font-mono text-[9px] text-[#B5FF55] uppercase tracking-wider">
                    {profile.exp} EXP · {profile.completedCount} TRIALS
                  </span>
                </div>
                <div className="w-8 h-8 rounded-sm overflow-hidden border-2 border-[#54C8FF]/65 bg-[#080A0D] shadow-[2px_2px_0_rgba(0,0,0,0.9)] shrink-0">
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
        <div className="flex-1 w-full pb-[calc(4.75rem+env(safe-area-inset-bottom))] [@media(max-height:480px)]:pb-6 lg:pb-24">
          {children}
        </div>

        {/* Mobile & Tablet Compact Bottom Thumb Navigation Bar (hidden on very short landscape screens so vertical viewport stays open) */}
        <nav
          aria-label="Mobile quick navigation"
          className="lg:hidden [@media(max-height:480px)]:hidden fixed bottom-0 left-0 right-0 z-40 bg-[#080B10]/94 border-t-2 border-[#25313E] pb-[env(safe-area-inset-bottom)] shadow-[0_-4px_18px_rgba(0,0,0,0.72)]"
        >
          <div className="grid grid-cols-5 items-stretch h-[52px] sm:h-14">
            {mobileTabs.map((tab) => {
              const Icon = tab.icon;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={tab.onClick}
                  aria-current={tab.active ? "page" : undefined}
                  className={`relative min-h-[44px] flex flex-col items-center justify-center gap-0.5 px-1 transition-colors ${
                    tab.active
                      ? "text-[#B5FF55] bg-[#111821]/75"
                      : "text-[#9BA5B0] active:bg-[#10151A]"
                  }`}
                >
                  {tab.active && (
                    <span
                      aria-hidden="true"
                      className="absolute top-0 inset-x-3 h-[2px] bg-[#B5FF55]"
                    />
                  )}
                  <Icon className="w-4 h-4 shrink-0" />
                  <span className="font-mono text-[10px] leading-none tracking-tight truncate max-w-full">
                    {tab.label}
                  </span>
                </button>
              );
            })}
          </div>
        </nav>

        {/* Bottom Live Telemetry Footer (Desktop lg+) */}
        <footer className="hidden lg:block fixed bottom-0 left-72 right-0 h-14 bg-[#070A0F]/62 backdrop-blur-md border-t-2 border-[#25313E]/85 z-40">
          <div className="h-full w-full px-4 sm:px-6 flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 overflow-hidden min-w-0">
              <ComicStamp tone="crimson">LIVE TELEMETRY</ComicStamp>
              <div className="flex items-center gap-4 font-mono text-xs text-[#C6CED6] whitespace-nowrap overflow-hidden text-ellipsis">
                <span className="flex items-center gap-1.5">
                  <span className="w-1.5 h-1.5 rounded-full bg-[#B5FF55]" />
                  SYNAPSE INTEGRITY: NOMINAL
                </span>
                <span className="hidden md:inline text-[#89939D]">|</span>
                <span className="hidden md:flex items-center gap-1.5 text-[#54C8FF]">
                  <span className="w-1.5 h-1.5 rounded-full bg-[#54C8FF] animate-pulse" />
                  ENGINE: {aiConfigured === false ? "CALIBRATION FALLBACK" : "E.V.E. SYNTHESIS LIVE"}
                </span>
                <span className="hidden xl:inline text-[#89939D]">|</span>
                <span className="hidden xl:flex items-center gap-1.5">
                  <span className="w-1.5 h-1.5 rounded-full bg-[#B5FF55]" />
                  EXPOSURE: {profile.intensity.toUpperCase()}
                </span>
              </div>
            </div>

            <div className="flex items-center gap-3 shrink-0">
              <UtcClock />
              {hasActiveExperiment && onAbortExperiment ? (
                <button
                  type="button"
                  onClick={onAbortExperiment}
                  className="comic-btn-ink px-2.5 py-1 rounded-sm bg-[#5E1418] hover:bg-[#7A1B20] border-[#FF5555]/70 text-[#FFDAD6] font-mono text-[10px] font-bold tracking-widest uppercase inline-flex items-center gap-1.5"
                >
                  <ShieldAlert className="w-3 h-3" />
                  <span>ABORT TRIAL</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => onNavigate("landing")}
                  className="comic-btn-ink px-2.5 py-1 rounded-sm bg-[#10151A] hover:bg-[#18202A] text-[#C6CED6] hover:text-[#F2F4F5] font-mono text-[10px] font-semibold tracking-widest uppercase"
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

const TopNav = FacilityShell;

export {
  FacilityShell,
  TopNav
};
