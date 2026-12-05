import { useEffect, useRef } from "react";
import Lenis from "lenis";
function useLenisScroll(enabled, resetKey) {
  const lenisRef = useRef(null);
  useEffect(() => {
    if (!enabled || typeof window === "undefined") {
      lenisRef.current?.destroy();
      lenisRef.current = null;
      return;
    }

    const isCoarseOrNarrow =
      window.matchMedia?.("(pointer: coarse)").matches || window.innerWidth < 1024;
    if (isCoarseOrNarrow) {
      lenisRef.current?.destroy();
      lenisRef.current = null;
      return;
    }

    const lenis = new Lenis({
      duration: 1.05,
      smoothWheel: true,
      wheelMultiplier: 0.9
    });
    lenisRef.current = lenis;
    let rafId = 0;
    const raf = (time) => {
      lenis.raf(time);
      rafId = window.requestAnimationFrame(raf);
    };
    rafId = window.requestAnimationFrame(raf);
    return () => {
      window.cancelAnimationFrame(rafId);
      lenis.destroy();
      lenisRef.current = null;
    };
  }, [enabled]);
  useEffect(() => {
    if (typeof window === "undefined") return;
    const reset = () => {
      if (lenisRef.current) {
        lenisRef.current.scrollTo(0, { immediate: true, force: true });
      }
      window.scrollTo({ top: 0, left: 0, behavior: "auto" });
    };
    reset();
    const id = window.requestAnimationFrame(reset);
    return () => window.cancelAnimationFrame(id);
  }, [resetKey]);
}
export {
  useLenisScroll
};
