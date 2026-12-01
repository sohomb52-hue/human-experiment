import gsap from 'gsap';

/**
 * Staggered cinematic reveal for the Landing intake gate using gsap.context() for clean React unmount disposal.
 */
export function animateLandingReveal(rootEl, reducedMotion = false) {
  if (!rootEl) return () => {};
  const ctx = gsap.context(() => {
    const heroTargets = rootEl.querySelectorAll('[data-gsap="hero-reveal"]');
    const cardTargets = rootEl.querySelectorAll('[data-gsap="metric-reveal"]');

    if (reducedMotion) {
      gsap.set([heroTargets, cardTargets], { clearProps: 'all', opacity: 1, y: 0 });
      return;
    }

    const tl = gsap.timeline({ defaults: { ease: 'power3.out' } });
    if (heroTargets.length > 0) {
      tl.fromTo(
        heroTargets,
        { opacity: 0, y: 18 },
        { opacity: 1, y: 0, duration: 0.55, stagger: 0.08 },
      );
    }
    if (cardTargets.length > 0) {
      tl.fromTo(
        cardTargets,
        { opacity: 0, y: 14 },
        { opacity: 1, y: 0, duration: 0.45, stagger: 0.07 },
        '-=0.25',
      );
    }
  }, rootEl);

  return () => ctx.revert();
}

/**
 * Cinematic transition timelines for ExperimentWorkspace stages 1..5.
 * Targets dedicated [data-gsap="stage-block"] containers so Framer Motion controls buttons/modals independently.
 */
export function animateStageTransition(rootEl, stage, reducedMotion = false) {
  if (!rootEl) return () => {};
  const ctx = gsap.context(() => {
    const blocks = rootEl.querySelectorAll('[data-gsap="stage-block"]');
    if (blocks.length === 0) return;

    if (reducedMotion) {
      gsap.set(blocks, { clearProps: 'all', opacity: 1, y: 0, scale: 1 });
      return;
    }

    if (stage === 2) {
      gsap.fromTo(
        blocks,
        { opacity: 0, y: 16, scale: 0.985 },
        {
          opacity: 1,
          y: 0,
          scale: 1,
          duration: 0.42,
          stagger: 0.09,
          ease: 'power2.out',
        },
      );
    } else if (stage === 5) {
      gsap.fromTo(
        blocks,
        { opacity: 0, y: 20 },
        {
          opacity: 1,
          y: 0,
          duration: 0.52,
          stagger: 0.07,
          ease: 'power3.out',
        },
      );
    } else {
      gsap.fromTo(
        blocks,
        { opacity: 0, y: 14 },
        {
          opacity: 1,
          y: 0,
          duration: 0.44,
          stagger: 0.07,
          ease: 'power2.out',
        },
      );
    }
  }, rootEl);

  return () => ctx.revert();
}

/**
 * Generic GSAP staggered section entrance for screen-level sections.
 */
export function animateSectionStagger(rootEl, selector = '[data-gsap="section-reveal"]', reducedMotion = false) {
  if (!rootEl) return () => {};
  const ctx = gsap.context(() => {
    const targets = rootEl.querySelectorAll(selector);
    if (targets.length === 0) return;

    if (reducedMotion) {
      gsap.set(targets, { clearProps: 'all', opacity: 1, y: 0 });
      return;
    }

    gsap.fromTo(
      targets,
      { opacity: 0, y: 14 },
      { opacity: 1, y: 0, duration: 0.44, stagger: 0.06, ease: 'power2.out' },
    );
  }, rootEl);

  return () => ctx.revert();
}
