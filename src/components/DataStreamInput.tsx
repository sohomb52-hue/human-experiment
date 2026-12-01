import { Activity, Cpu } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useMemo, useState } from 'react';

interface DataStreamInputProps {
  id?: string;
  label?: string;
  srOnlyLabel?: boolean;
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  rows?: number;
  maxLength?: number;
  processing?: boolean;
  processingText?: string;
  streamTag?: string;
  accent?: 'cyan' | 'lime';
  leadingGlyph?: string;
  reducedMotion?: boolean;
  className?: string;
}

export function DataStreamInput({
  id,
  label,
  srOnlyLabel = false,
  value,
  onChange,
  placeholder,
  rows = 3,
  maxLength = 1500,
  processing = false,
  processingText,
  streamTag = 'NEURAL DATA STREAM',
  accent = 'cyan',
  leadingGlyph,
  reducedMotion = false,
  className = '',
}: DataStreamInputProps) {
  const [focused, setFocused] = useState(false);

  const accentHex = accent === 'lime' ? '#B5FF55' : '#54C8FF';
  const streamPayload = (processingText ?? value).trim();
  const displayChars = useMemo(() => {
    const capped = streamPayload.slice(0, 260);
    return Array.from(capped);
  }, [streamPayload]);

  const byteCount = processing ? streamPayload.length : value.length;
  const activeState = processing ? 'PROCESSING' : focused ? 'UPLINK ACTIVE' : value ? 'STAGED' : 'STANDBY';

  return (
    <div className={`space-y-2 ${className}`}>
      {label && (
        <label
          htmlFor={id}
          className={
            srOnlyLabel
              ? 'sr-only'
              : 'block font-mono text-xs text-[#C6CED6]'
          }
        >
          {label}
        </label>
      )}

      <div
        className={`relative rounded-xl overflow-hidden border transition-colors bg-[#080A0D]/35 ${
          processing
            ? 'border-[#B5FF55]/65 shadow-[0_0_22px_rgba(181,255,85,0.16)]'
            : focused
            ? accent === 'lime'
              ? 'border-[#B5FF55]/70 shadow-[0_0_16px_rgba(181,255,85,0.12)]'
              : 'border-[#54C8FF]/70 shadow-[0_0_16px_rgba(84,200,255,0.12)]'
            : 'border-[#54C8FF]/22'
        }`}
      >
        {/* Top Data Stream Header Strip */}
        <div className="px-3.5 py-2 bg-[#080A0D]/55 border-b border-[#1E2731]/80 flex items-center justify-between gap-3 font-mono text-[10px]">
          <div className="flex items-center gap-2 min-w-0">
            <motion.span
              animate={
                reducedMotion
                  ? undefined
                  : processing
                  ? { scale: [1, 1.5, 1], opacity: [0.5, 1, 0.5] }
                  : focused
                  ? { opacity: [0.55, 1, 0.55] }
                  : { opacity: 0.7 }
              }
              transition={
                reducedMotion
                  ? undefined
                  : { duration: processing ? 0.75 : 1.8, repeat: Infinity, ease: 'easeInOut' }
              }
              className="w-2 h-2 rounded-full shrink-0"
              style={{ backgroundColor: processing ? '#B5FF55' : accentHex }}
            />
            <span className="text-[#F2F4F5] tracking-wider uppercase truncate">{streamTag}</span>
            <span
              className="px-1.5 py-0.2 rounded text-[9px] uppercase tracking-wider shrink-0"
              style={{
                backgroundColor: processing ? 'rgba(181,255,85,0.18)' : 'rgba(84,200,255,0.14)',
                color: processing ? '#B5FF55' : accentHex,
              }}
            >
              {activeState}
            </span>
          </div>

          <div className="flex items-center gap-2.5 text-[#89939D] shrink-0 tabular-nums">
            <span className="hidden sm:inline-flex items-center gap-1">
              <Activity className="w-3 h-3" style={{ color: accentHex }} />
              {byteCount}/{maxLength} BYTES
            </span>
          </div>
        </div>

        {/* Continuous Framer Motion Carrier Wave when focused or processing */}
        {(focused || processing) && !reducedMotion && (
          <motion.div
            aria-hidden="true"
            className="pointer-events-none h-[2px] w-full bg-gradient-to-r from-transparent via-[#B5FF55] to-transparent"
            initial={{ x: '-100%' }}
            animate={{ x: '100%' }}
            transition={{
              duration: processing ? 1.15 : 2.4,
              repeat: Infinity,
              ease: 'linear',
            }}
          />
        )}

        {/* Input / Live Character Stream Body */}
        <div className="relative">
          {leadingGlyph && (
            <div
              aria-hidden="true"
              className="absolute left-3.5 top-3.5 font-mono text-xs text-[#54C8FF] select-none z-10"
            >
              {leadingGlyph}
            </div>
          )}

          <textarea
            id={id}
            rows={rows}
            value={value}
            onChange={(e) => onChange(e.target.value)}
            onFocus={() => setFocused(true)}
            onBlur={() => setFocused(false)}
            maxLength={maxLength}
            disabled={processing}
            placeholder={placeholder}
            className={`w-full bg-transparent text-sm font-mono text-[#DEE3EA] placeholder:text-[#89939D]/75 focus:outline-none resize-none py-3 pr-3.5 transition-opacity ${
              leadingGlyph ? 'pl-9' : 'pl-3.5'
            } ${processing ? 'opacity-0' : 'opacity-100'}`}
          />

          {/* Character-by-Character Framer Motion Data Stream Overlay as E.V.E. Processes Input */}
          <AnimatePresence>
            {processing && (
              <motion.div
                initial={reducedMotion ? { opacity: 1 } : { opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={reducedMotion ? { opacity: 0 } : { opacity: 0 }}
                transition={{ duration: reducedMotion ? 0 : 0.18 }}
                aria-live="polite"
                className="absolute inset-0 z-20 bg-[#080A0D]/74 backdrop-blur-[2px] px-3.5 py-3 flex flex-col justify-between overflow-hidden"
              >
                <div className="flex items-center justify-between font-mono text-[10px] text-[#B5FF55] uppercase tracking-wider mb-1">
                  <span className="inline-flex items-center gap-1.5">
                    <Cpu className="w-3.5 h-3.5 animate-pulse" />
                    E.V.E. INGESTING DATA STREAM...
                  </span>
                  <span className="text-[#54C8FF] tabular-nums">
                    {streamPayload.length} CHARS
                  </span>
                </div>

                <div className="font-mono text-xs sm:text-sm leading-relaxed text-[#F2F4F5] overflow-hidden max-h-20">
                  {displayChars.length > 0 ? (
                    <>
                      {displayChars.map((ch, idx) => (
                        <motion.span
                          key={`${idx}-${ch}`}
                          initial={
                            reducedMotion
                              ? { opacity: 1 }
                              : { opacity: 0, color: '#B5FF55', y: 2 }
                          }
                          animate={{ opacity: 1, color: '#F2F4F5', y: 0 }}
                          transition={
                            reducedMotion
                              ? { duration: 0 }
                              : {
                                  duration: 0.12,
                                  delay: Math.min(idx * 0.014, 1.8),
                                }
                          }
                        >
                          {ch}
                        </motion.span>
                      ))}
                      {streamPayload.length > 260 && (
                        <span className="text-[#54C8FF]">...</span>
                      )}
                      {!reducedMotion && (
                        <motion.span
                          aria-hidden="true"
                          animate={{ opacity: [1, 0, 1] }}
                          transition={{ duration: 0.65, repeat: Infinity }}
                          className="inline-block w-1.5 h-3.5 ml-1 align-middle bg-[#B5FF55]"
                        />
                      )}
                    </>
                  ) : (
                    <span className="text-[#54C8FF]">
                      [STREAMING SELECTED BRANCH TELEMETRY TO E.V.E. CORE]
                    </span>
                  )}
                </div>

                {/* Live Micro-Spectrum Bar */}
                <div className="flex items-center gap-1 h-1.5 pt-1">
                  {Array.from({ length: 18 }).map((_, idx) => (
                    <motion.span
                      key={idx}
                      className="flex-1 h-full rounded-full bg-[#54C8FF]"
                      animate={
                        reducedMotion
                          ? { opacity: 0.65 }
                          : {
                              opacity: [0.25, 0.95, 0.25],
                              backgroundColor: ['#54C8FF', '#B5FF55', '#54C8FF'],
                            }
                      }
                      transition={
                        reducedMotion
                          ? undefined
                          : {
                              duration: 0.9,
                              repeat: Infinity,
                              delay: idx * 0.045,
                            }
                      }
                    />
                  ))}
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>
    </div>
  );
}
