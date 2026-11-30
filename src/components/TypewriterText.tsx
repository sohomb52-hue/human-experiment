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

  return (
    <span className={className}>
      {text.slice(0, visibleCount)}
      {visibleCount < text.length && (
        <span className="inline-block w-1.5 h-4 ml-0.5 align-middle bg-[#B5FF55]" aria-hidden="true" />
      )}
    </span>
  );
}
