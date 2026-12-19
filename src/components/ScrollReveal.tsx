import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';

interface ScrollRevealProps {
  children: ReactNode;
  className?: string;
  delayMs?: number;
  distancePx?: number;
}

type RevealEntry = {
  setVisible: (visible: boolean) => void;
  visible: boolean;
};

const trackedElements = new Map<Element, RevealEntry>();
let rafId: number | null = null;
let listenersAttached = false;

function evaluateAllElements() {
  rafId = null;
  if (typeof window === 'undefined' || trackedElements.size === 0) return;

  const vh = window.innerHeight || document.documentElement.clientHeight;
  const revealThreshold = vh * 0.88;
  const resetThreshold = vh * 0.94;

  for (const [el, entry] of trackedElements.entries()) {
    const rect = el.getBoundingClientRect();

    // Reveal from bottom up when scrolling down into view
    if (!entry.visible && rect.top <= revealThreshold) {
      entry.visible = true;
      entry.setVisible(true);
    } else if (entry.visible && rect.top > resetThreshold) {
      // Smoothly reverse back down when scrolling upward past the element
      entry.visible = false;
      entry.setVisible(false);
    }
  }
}

function scheduleEvaluation() {
  if (rafId !== null) return;
  rafId = window.requestAnimationFrame(evaluateAllElements);
}

function attachGlobalListeners() {
  if (listenersAttached || typeof window === 'undefined') return;
  listenersAttached = true;
  window.addEventListener('scroll', scheduleEvaluation, { passive: true, capture: true });
  window.addEventListener('resize', scheduleEvaluation, { passive: true });
}

export function ScrollReveal({
  children,
  className = '',
  delayMs = 0,
  distancePx = 56,
}: ScrollRevealProps) {
  const ref = useRef<HTMLDivElement | null>(null);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;

    if (
      typeof window === 'undefined' ||
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    ) {
      setVisible(true);
      return;
    }

    const vh = window.innerHeight || document.documentElement.clientHeight;
    const initiallyVisible = el.getBoundingClientRect().top <= vh * 0.88;
    if (initiallyVisible) {
      setVisible(true);
    }

    attachGlobalListeners();
    trackedElements.set(el, {
      setVisible,
      visible: initiallyVisible,
    });

    // Re-evaluate once after layout/images settle
    const settleTimer = window.setTimeout(scheduleEvaluation, 150);

    return () => {
      window.clearTimeout(settleTimer);
      trackedElements.delete(el);
    };
  }, []);

  const revealStyle = {
    '--reveal-delay': `${delayMs}ms`,
    '--reveal-distance': `${distancePx}px`,
  } as CSSProperties;

  return (
    <div
      ref={ref}
      data-reveal=""
      data-revealed={visible ? 'true' : 'false'}
      style={revealStyle}
      className={`scroll-reveal ${visible ? 'is-visible' : ''} ${className}`}
    >
      {children}
    </div>
  );
}
