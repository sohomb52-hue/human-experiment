import { motion } from "motion/react";

const TONE_CLASSES = {
  default: "comic-panel comic-halftone",
  cyan: "comic-panel-cyan comic-halftone",
  lime: "comic-panel-lime comic-halftone",
  crimson: "comic-panel-crimson comic-halftone-crimson",
  amber: "comic-panel-amber comic-halftone"
};

const CAPTION_BAR_TONES = {
  default: "border-[#2A3644]/80 bg-[#080B10]/48 text-[#A9B4BF]",
  cyan: "border-[#54C8FF]/35 bg-[#071018]/48 text-[#54C8FF]",
  lime: "border-[#B5FF55]/35 bg-[#0B1209]/48 text-[#B5FF55]",
  crimson: "border-[#FF5555]/40 bg-[#16090D]/50 text-[#FF5555]",
  amber: "border-[#FFB547]/40 bg-[#141008]/48 text-[#FFB547]"
};

const STAMP_TONES = {
  default: "bg-[#10151A] border-[#2D3947] text-[#C6CED6]",
  cyan: "bg-[#081924] border-[#54C8FF]/65 text-[#54C8FF]",
  lime: "bg-[#111E07] border-[#B5FF55]/70 text-[#B5FF55]",
  crimson: "bg-[#380B10] border-[#FF5555]/75 text-[#FF8A8A]",
  amber: "bg-[#261A06] border-[#FFB547]/70 text-[#FFB547]"
};

export function ComicStamp({ children, tone = "default", className = "" }) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-sm border font-mono text-[10px] font-bold uppercase tracking-[0.12em] whitespace-nowrap shrink-0 shadow-[2px_2px_0_rgba(0,0,0,0.85)] ${STAMP_TONES[tone] || STAMP_TONES.default} ${className}`}
    >
      {children}
    </span>
  );
}

export function ComicPanel({
  tone = "default",
  caption,
  badge,
  badgeTone = "default",
  interactive = false,
  reducedMotion = false,
  className = "",
  children,
  ...rest
}) {
  const frameClass = TONE_CLASSES[tone] || TONE_CLASSES.default;
  const barClass = CAPTION_BAR_TONES[tone] || CAPTION_BAR_TONES.default;
  const Wrapper = interactive && !reducedMotion ? motion.div : "div";
  const motionProps =
    interactive && !reducedMotion
      ? {
          whileHover: { y: -2 },
          transition: { duration: 0.16, ease: "easeOut" }
        }
      : {};

  return (
    <Wrapper
      className={`rounded-md overflow-hidden ${frameClass} ${className}`}
      {...motionProps}
      {...rest}
    >
      {(caption || badge) && (
        <div
          className={`px-3 sm:px-4 py-2 border-b-2 flex flex-wrap items-center justify-between gap-2 font-mono text-[10px] font-bold uppercase tracking-[0.12em] ${barClass}`}
        >
          <span className="truncate min-w-0">{caption}</span>
          {badge && <ComicStamp tone={badgeTone}>{badge}</ComicStamp>}
        </div>
      )}
      {children}
    </Wrapper>
  );
}

export function ComicIssueHeader({
  issueTag,
  title,
  subtitle,
  accent = "cyan",
  rightSlot = null,
  dataGsap
}) {
  const accentText =
    accent === "lime"
      ? "text-[#B5FF55]"
      : accent === "crimson"
      ? "text-[#FF5555]"
      : accent === "amber"
      ? "text-[#FFB547]"
      : "text-[#54C8FF]";

  const accentBorder =
    accent === "lime"
      ? "border-b-[#B5FF55]/45"
      : accent === "crimson"
      ? "border-b-[#FF5555]/45"
      : accent === "amber"
      ? "border-b-[#FFB547]/45"
      : "border-b-[#54C8FF]/40";

  return (
    <section
      data-gsap={dataGsap}
      className={`flex flex-col lg:flex-row lg:items-end justify-between gap-3 sm:gap-4 pb-4 border-b-2 ${accentBorder}`}
    >
      <div className="space-y-1.5 min-w-0">
        <div className="flex items-center gap-2 min-w-0">
          <span className={`font-mono text-[10px] font-bold tracking-[0.14em] uppercase break-words ${accentText}`}>
            {issueTag}
          </span>
        </div>
        <h1
          className="font-display font-bold tracking-tight text-[#F2F4F5] uppercase drop-shadow-[2px_2px_0_rgba(0,0,0,0.9)] text-balance"
          style={{ fontSize: "clamp(1.35rem, 2.5vw, 1.95rem)" }}
        >
          {title}
        </h1>
        {subtitle && (
          <p className="text-xs sm:text-sm text-[#C6CED6] max-w-2xl leading-relaxed">{subtitle}</p>
        )}
      </div>
      {rightSlot && <div className="w-full lg:w-auto lg:shrink-0">{rightSlot}</div>}
    </section>
  );
}

export function ComicSpeechPlate({
  speaker = "E.V.E. // OBSERVER",
  tag,
  tone = "crimson",
  align = "left",
  className = "",
  children
}) {
  const borderClass =
    tone === "lime"
      ? "border-[#B5FF55]/55 bg-[#0A1109]/65 md:bg-[#0A1109]/45"
      : tone === "cyan"
      ? "border-[#54C8FF]/55 bg-[#081018]/65 md:bg-[#081018]/45"
      : "border-[#FF5555]/60 bg-[#14090C]/68 md:bg-[#14090C]/48";

  const speakerChipClass =
    tone === "lime"
      ? "bg-[#B5FF55] text-[#081200]"
      : tone === "cyan"
      ? "bg-[#54C8FF] text-[#04141D]"
      : "bg-[#FF5555] text-[#0A0507]";

  return (
    <div
      className={`relative rounded-md border-2 p-3.5 sm:p-4 shadow-[3px_3px_0_rgba(0,0,0,0.82)] sm:shadow-[4px_4px_0_rgba(0,0,0,0.82)] md:backdrop-blur-sm comic-halftone ${borderClass} ${className}`}
    >
      <div
        className={`flex flex-wrap items-center justify-between gap-1.5 sm:gap-2 mb-2.5 ${align === "right" ? "flex-row-reverse" : ""}`}
      >
        <span
          className={`inline-block px-2 py-0.5 rounded-sm font-mono text-[10px] font-bold uppercase tracking-[0.12em] shadow-[2px_2px_0_rgba(0,0,0,0.85)] ${speakerChipClass}`}
        >
          {speaker}
        </span>
        {tag && (
          <span className="font-mono text-[10px] uppercase tracking-wider text-[#89939D]">
            {tag}
          </span>
        )}
      </div>
      <div className="text-xs sm:text-sm text-[#F2F4F5] leading-relaxed break-words">{children}</div>
    </div>
  );
}
