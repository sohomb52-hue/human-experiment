import { motion } from 'motion/react';
import { useEffect, useState } from 'react';

interface TypewriterTextProps {
  text: string;
  speedMs?: number;
  className?: string;
  onComplete?: () => void;
  instant?: boolean;
}

export function TypewriterText({
  text,
  speedMs = 14,
  className = '',
  onComplete,
  instant = false,
}: TypewriterTextProps) {
  const [visibleCount, setVisibleCount] = useState(instant ? text.length : 0);

  useEffect(() => {
    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    if (instant || prefersReduced) {
      setVisibleCount(text.length);
      onComplete?.();
      return;
    }

    setVisibleCount(0);
    let index = 0;
    const step = text.length > 260 ? 3 : 1;
    const timer = window.setInterval(() => {
      index += step;
      if (index >= text.length) {
        setVisibleCount(text.length);
        window.clearInterval(timer);
        onComplete?.();
      } else {
        setVisibleCount(index);
      }
    }, speedMs);

    return () => window.clearInterval(timer);
  }, [text, speedMs, instant, onComplete]);

  const chars = Array.from(text.slice(0, visibleCount));
  const isStreaming = visibleCount < text.length;

  return (
    <span className={className}>
      {chars.map((char, idx) => (
        <motion.span
          key={`${idx}-${char}`}
          initial={idx >= Math.max(0, visibleCount - 3) ? { opacity: 0.25, color: '#B5FF55' } : false}
          animate={{ opacity: 1, color: '#FFFFFF' }}
          transition={{ duration: 0.14 }}
        >
          {char}
        </motion.span>
      ))}
      {isStreaming && (
        <motion.span
          animate={{ opacity: [1, 0, 1] }}
          transition={{ duration: 0.6, repeat: Infinity }}
          className="inline-block w-1.5 h-4 ml-0.5 align-middle bg-[#B5FF55]"
          aria-hidden="true"
        />
      )}
    </span>
  );
}
