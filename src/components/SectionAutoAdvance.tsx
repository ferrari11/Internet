import { useEffect, useRef, useState } from 'react';
import { ArrowDown, ArrowUp, Pause, Play } from 'lucide-react';
import {
  AUTO_ADVANCE_SECTION_IDS,
  buildAutoScrollStopEntries,
  computeNextAutoScrollStep,
  easeInOutCubic,
  findClosestStopIndex,
  type AutoScrollStepState,
  type AutoScrollStopEntry,
  type ScrollDirection,
} from '../lib/sectionAutoAdvance.ts';
import { getHorizontalAutoSlider } from '../lib/autoScrollCoordinator.ts';

interface SectionAutoAdvanceProps {
  disabled?: boolean;
}

const INITIAL_DELAY_MS = 1800;
const SECTION_HOLD_MS = 2000;
const AFTER_SLIDER_HOLD_MS = 500;
const GLIDE_DURATION_MS = 1000;
const IDLE_RESUME_MS = 20000;

function isFormControlFocused(): boolean {
  const active = document.activeElement;
  if (!active) return false;
  const tag = active.tagName;
  return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT';
}

function getHeaderOffset(): number {
  const header = document.querySelector('header');
  return header ? Math.round(header.getBoundingClientRect().height) : 72;
}

function collectAutoScrollStopEntries(headerOffset: number): AutoScrollStopEntry[] {
  const maxScrollY = Math.max(
    0,
    document.documentElement.scrollHeight - window.innerHeight,
  );
  const targetEntries: Array<{ sectionId: string | null; y: number }> = [];

  for (const id of AUTO_ADVANCE_SECTION_IDS) {
    const el = document.getElementById(id);
    if (!el) continue;
    const rect = el.getBoundingClientRect();
    if (rect.height <= 0) continue;
    const y = id === 'trang-chu' ? 0 : window.scrollY + (rect.top - headerOffset);
    targetEntries.push({ sectionId: id, y });
  }

  return buildAutoScrollStopEntries(targetEntries, maxScrollY);
}

/**
 * Hands-free autonomous page auto-scroller:
 * Automatically slides smoothly from top section to bottom (bringing lower sections up),
 * pausing at package card sections while their cards automatically slide horizontally,
 * then reverses direction back to the top in a continuous loop—without requiring mouse wheel input.
 * Immediately pauses on any user wheel, touch, keyboard, button/link click, or form focus,
 * and resumes automatically after inactivity or on clicking the play button.
 */
export function SectionAutoAdvance({ disabled = false }: SectionAutoAdvanceProps) {
  const [isPlaying, setIsPlaying] = useState(true);
  const [direction, setDirection] = useState<ScrollDirection>('down');

  const isPlayingRef = useRef(true);
  const stepStateRef = useRef<AutoScrollStepState>({ currentIndex: 0, direction: 'down' });
  const glideRafRef = useRef<number | null>(null);
  const holdTimerRef = useRef<number | null>(null);
  const idleResumeTimerRef = useRef<number | null>(null);
  const sliderAbortRef = useRef<AbortController | null>(null);
  const isGlidingRef = useRef(false);
  const hasStartedOnceRef = useRef(false);

  const cancelAllTimers = () => {
    if (glideRafRef.current !== null) {
      window.cancelAnimationFrame(glideRafRef.current);
      glideRafRef.current = null;
    }
    if (holdTimerRef.current !== null) {
      window.clearTimeout(holdTimerRef.current);
      holdTimerRef.current = null;
    }
    if (sliderAbortRef.current) {
      sliderAbortRef.current.abort();
      sliderAbortRef.current = null;
    }
    isGlidingRef.current = false;
  };

  const clearIdleResume = () => {
    if (idleResumeTimerRef.current !== null) {
      window.clearTimeout(idleResumeTimerRef.current);
      idleResumeTimerRef.current = null;
    }
  };

  useEffect(() => {
    isPlayingRef.current = isPlaying;
  }, [isPlaying]);

  useEffect(() => {
    if (typeof window === 'undefined') return;

    if (disabled || !isPlaying) {
      cancelAllTimers();
      return;
    }

    const scheduleNextGlide = (delayMs: number) => {
      if (holdTimerRef.current !== null) {
        window.clearTimeout(holdTimerRef.current);
      }
      holdTimerRef.current = window.setTimeout(() => {
        holdTimerRef.current = null;
        runNextStep();
      }, delayMs);
    };

    const smoothGlideTo = (targetY: number, onComplete: () => void) => {
      if (glideRafRef.current !== null) {
        window.cancelAnimationFrame(glideRafRef.current);
      }
      const maxScrollY = Math.max(
        0,
        document.documentElement.scrollHeight - window.innerHeight,
      );
      const clampedTarget = Math.max(0, Math.min(maxScrollY, targetY));
      const startY = window.scrollY;
      const distance = clampedTarget - startY;

      if (Math.abs(distance) < 8) {
        onComplete();
        return;
      }

      isGlidingRef.current = true;
      const startTime = performance.now();

      const frame = (now: number) => {
        if (!isGlidingRef.current || !isPlayingRef.current) {
          glideRafRef.current = null;
          return;
        }

        const progress = Math.min(1, (now - startTime) / GLIDE_DURATION_MS);
        const eased = easeInOutCubic(progress);
        window.scrollTo({
          top: startY + distance * eased,
          left: 0,
          behavior: 'instant',
        });

        if (progress < 1) {
          glideRafRef.current = window.requestAnimationFrame(frame);
        } else {
          isGlidingRef.current = false;
          glideRafRef.current = null;
          onComplete();
        }
      };

      glideRafRef.current = window.requestAnimationFrame(frame);
    };

    const handleStopArrived = (entry: AutoScrollStopEntry, arrivedDirection: ScrollDirection) => {
      if (!isPlayingRef.current) return;

      const slider = entry.sectionId ? getHorizontalAutoSlider(entry.sectionId) : null;
      if (slider && slider.hasOverflow()) {
        if (sliderAbortRef.current) {
          sliderAbortRef.current.abort();
        }
        const controller = new AbortController();
        sliderAbortRef.current = controller;

        void slider
          .runPass(arrivedDirection, controller.signal)
          .catch(() => undefined)
          .finally(() => {
            if (sliderAbortRef.current === controller) {
              sliderAbortRef.current = null;
            }
            if (!controller.signal.aborted && isPlayingRef.current) {
              scheduleNextGlide(AFTER_SLIDER_HOLD_MS);
            }
          });
        return;
      }

      scheduleNextGlide(SECTION_HOLD_MS);
    };

    const runNextStep = () => {
      if (!isPlayingRef.current) return;
      if (isFormControlFocused()) {
        scheduleNextGlide(SECTION_HOLD_MS);
        return;
      }

      const headerOffset = getHeaderOffset();
      const stopEntries = collectAutoScrollStopEntries(headerOffset);
      if (stopEntries.length < 2) return;

      const alignedIndex = findClosestStopIndex(
        stopEntries.map((entry) => entry.y),
        window.scrollY,
      );

      const nextState = computeNextAutoScrollStep(
        {
          currentIndex: alignedIndex,
          direction: stepStateRef.current.direction,
        },
        stopEntries.length,
      );

      stepStateRef.current = nextState;
      setDirection(nextState.direction);

      const targetEntry = stopEntries[nextState.currentIndex];

      smoothGlideTo(targetEntry.y, () => {
        handleStopArrived(targetEntry, nextState.direction);
      });
    };

    const delay = hasStartedOnceRef.current ? 450 : INITIAL_DELAY_MS;
    hasStartedOnceRef.current = true;
    scheduleNextGlide(delay);

    return () => {
      cancelAllTimers();
    };
  }, [disabled, isPlaying]);

  // Pause automatically on real user scroll/input and auto-resume after idle period
  useEffect(() => {
    if (typeof window === 'undefined' || disabled) return;

    const pauseForUserInteraction = () => {
      cancelAllTimers();
      if (isPlayingRef.current) {
        isPlayingRef.current = false;
        setIsPlaying(false);
      }
      clearIdleResume();
      idleResumeTimerRef.current = window.setTimeout(() => {
        if (!isFormControlFocused()) {
          isPlayingRef.current = true;
          setIsPlaying(true);
        }
      }, IDLE_RESUME_MS);
    };

    const handleWheel = () => pauseForUserInteraction();
    const handleTouchStart = (e: TouchEvent) => {
      const target = e.target as HTMLElement | null;
      if (target?.closest('[data-autoscroll-control="true"]')) return;
      pauseForUserInteraction();
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (
        e.key === 'ArrowDown' ||
        e.key === 'ArrowUp' ||
        e.key === 'PageDown' ||
        e.key === 'PageUp' ||
        e.key === 'Home' ||
        e.key === 'End' ||
        e.key === ' '
      ) {
        pauseForUserInteraction();
      }
    };
    const handleFocusIn = (e: FocusEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT')
      ) {
        pauseForUserInteraction();
      }
    };
    const handleClick = (e: MouseEvent) => {
      const target = e.target as HTMLElement | null;
      if (target?.closest('[data-autoscroll-control="true"]')) return;
      if (target?.closest('a[href^="#"], button')) {
        pauseForUserInteraction();
      }
    };

    window.addEventListener('wheel', handleWheel, { passive: true });
    window.addEventListener('touchstart', handleTouchStart, { passive: true });
    window.addEventListener('keydown', handleKeyDown, { passive: true });
    window.addEventListener('focusin', handleFocusIn, { passive: true });
    window.addEventListener('click', handleClick, { passive: true });

    return () => {
      clearIdleResume();
      window.removeEventListener('wheel', handleWheel);
      window.removeEventListener('touchstart', handleTouchStart);
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('focusin', handleFocusIn);
      window.removeEventListener('click', handleClick);
    };
  }, [disabled]);

  const handleTogglePlay = () => {
    clearIdleResume();
    if (isPlaying) {
      cancelAllTimers();
      isPlayingRef.current = false;
      setIsPlaying(false);
    } else {
      isPlayingRef.current = true;
      setIsPlaying(true);
    }
  };

  if (disabled) return null;

  return (
    <div
      data-autoscroll-control="true"
      className="fixed right-3 bottom-[68px] md:right-4 md:bottom-5 z-40"
    >
      <button
        type="button"
        onClick={handleTogglePlay}
        aria-label={isPlaying ? 'Tạm dừng tự động trượt trang' : 'Tiếp tục tự động trượt trang'}
        className="hover-btn inline-flex items-center justify-center gap-2 w-10 h-10 sm:w-auto sm:h-auto sm:min-h-[38px] sm:px-3.5 sm:py-2 rounded-full sm:rounded-lg bg-[#003B71]/92 hover:bg-[#003B71] text-white text-xs font-medium shadow-md border border-white/15 backdrop-blur-xs cursor-pointer"
      >
        {isPlaying ? (
          <>
            <Pause className="w-4 h-4 sm:w-3.5 sm:h-3.5 text-[#7DD3FC]" aria-hidden="true" />
            <span className="hidden sm:inline">Tạm dừng trượt</span>
            {direction === 'down' ? (
              <ArrowDown className="hidden sm:block w-3.5 h-3.5 text-[#7DD3FC]" aria-hidden="true" />
            ) : (
              <ArrowUp className="hidden sm:block w-3.5 h-3.5 text-[#7DD3FC]" aria-hidden="true" />
            )}
          </>
        ) : (
          <>
            <Play className="w-4 h-4 sm:w-3.5 sm:h-3.5 text-[#7DD3FC] translate-x-0.5 sm:translate-x-0" aria-hidden="true" />
            <span className="hidden sm:inline">Tự động trượt</span>
          </>
        )}
      </button>
    </div>
  );
}
