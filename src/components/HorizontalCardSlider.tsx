import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
  type ReactNode,
} from 'react';
import { ChevronLeft, ChevronRight, Pause, Play } from 'lucide-react';
import {
  buildHorizontalPassStops,
  computeHorizontalSliderMetrics,
  computeNextHorizontalStop,
  computeSliderScrollTarget,
  type HorizontalSliderMetrics,
  type SliderDirection,
} from '../lib/sliderMath.ts';
import { registerHorizontalAutoSlider } from '../lib/autoScrollCoordinator.ts';

interface HorizontalCardSliderProps {
  children: ReactNode;
  itemCount: number;
  ariaLabel: string;
  sectionId?: string;
  resetKey?: string | number;
  testId?: string;
  edgeFadeBgClass?: string;
  autoSlideIntervalMs?: number;
  coordinatedStepDelayMs?: number;
}

const GAP_PX = 24; // Tailwind gap-6
const INITIAL_IN_VIEW_DELAY_MS = 1000;
const MANUAL_INTERACTION_COOLDOWN_MS = 6000;
const COORDINATED_INITIAL_HOLD_MS = 650;

function abortableSleep(ms: number, signal?: AbortSignal): Promise<void> {
  return new Promise((resolve) => {
    if (signal?.aborted) {
      resolve();
      return;
    }
    const timer = window.setTimeout(() => {
      signal?.removeEventListener('abort', onAbort);
      resolve();
    }, ms);
    const onAbort = () => {
      window.clearTimeout(timer);
      resolve();
    };
    signal?.addEventListener('abort', onAbort, { once: true });
  });
}

export function HorizontalCardSlider({
  children,
  itemCount,
  ariaLabel,
  sectionId,
  resetKey,
  testId,
  edgeFadeBgClass = 'from-[#F5F9FC]',
  autoSlideIntervalMs = 2200,
  coordinatedStepDelayMs = 1500,
}: HorizontalCardSliderProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const trackRef = useRef<HTMLDivElement | null>(null);
  const dragStateRef = useRef<{
    active: boolean;
    pointerId: number;
    startX: number;
    startScrollLeft: number;
    moved: boolean;
  }>({
    active: false,
    pointerId: -1,
    startX: 0,
    startScrollLeft: 0,
    moved: false,
  });

  const slideDirRef = useRef<SliderDirection>(1);
  const isHoveredRef = useRef(false);
  const isDraggingRef = useRef(false);
  const isUserPausedRef = useRef(false);
  const isInViewRef = useRef(false);
  const isCoordinatedPassRef = useRef(false);
  const lastCoordinatedFinishRef = useRef(0);
  const manualCooldownRef = useRef(false);
  const manualCooldownTimerRef = useRef<number | null>(null);
  const autoTimerRef = useRef<number | null>(null);

  const [isDragging, setIsDragging] = useState(false);
  const [isHovered, setIsHovered] = useState(false);
  const [isUserPaused, setIsUserPaused] = useState(false);
  const [isInView, setIsInView] = useState(false);
  const [isCoordinatedActive, setIsCoordinatedActive] = useState(false);
  const [metrics, setMetrics] = useState<HorizontalSliderMetrics>({
    hasOverflow: false,
    canScrollPrev: false,
    canScrollNext: false,
    totalStops: 1,
    activeStop: 0,
    visibleCount: itemCount,
  });

  const getCardStride = useCallback(() => {
    const track = trackRef.current;
    if (!track) return 300;
    const firstSlide = track.firstElementChild as HTMLElement | null;
    if (!firstSlide) return Math.max(260, track.clientWidth / 4);
    return firstSlide.getBoundingClientRect().width + GAP_PX;
  }, []);

  const readLiveMetrics = useCallback((): HorizontalSliderMetrics | null => {
    const track = trackRef.current;
    if (!track) return null;
    return computeHorizontalSliderMetrics({
      scrollLeft: track.scrollLeft,
      scrollWidth: track.scrollWidth,
      clientWidth: track.clientWidth,
      cardStride: getCardStride(),
      itemCount,
    });
  }, [getCardStride, itemCount]);

  const syncMetrics = useCallback(() => {
    const next = readLiveMetrics();
    if (!next) return;

    setMetrics((prev) => {
      if (
        prev.hasOverflow === next.hasOverflow &&
        prev.canScrollPrev === next.canScrollPrev &&
        prev.canScrollNext === next.canScrollNext &&
        prev.totalStops === next.totalStops &&
        prev.activeStop === next.activeStop &&
        prev.visibleCount === next.visibleCount
      ) {
        return prev;
      }
      return next;
    });
  }, [readLiveMetrics]);

  const scrollTrackToStop = useCallback(
    (stopIndex: number, liveMetrics?: HorizontalSliderMetrics | null) => {
      const track = trackRef.current;
      if (!track) return;
      const m = liveMetrics ?? readLiveMetrics();
      if (!m || !m.hasOverflow) return;
      const maxScroll = Math.max(0, track.scrollWidth - track.clientWidth);
      const target = computeSliderScrollTarget({
        stopIndex,
        totalStops: m.totalStops,
        cardStride: getCardStride(),
        maxScroll,
      });
      track.scrollTo({ left: target, behavior: 'smooth' });
    },
    [getCardStride, readLiveMetrics],
  );

  const clearAutoTimer = useCallback(() => {
    if (autoTimerRef.current !== null) {
      window.clearTimeout(autoTimerRef.current);
      autoTimerRef.current = null;
    }
  }, []);

  const triggerManualCooldown = useCallback(() => {
    if (manualCooldownTimerRef.current !== null) {
      window.clearTimeout(manualCooldownTimerRef.current);
    }
    manualCooldownRef.current = true;
    clearAutoTimer();
    manualCooldownTimerRef.current = window.setTimeout(() => {
      manualCooldownRef.current = false;
      manualCooldownTimerRef.current = null;
    }, MANUAL_INTERACTION_COOLDOWN_MS);
  }, [clearAutoTimer]);

  useEffect(() => {
    isUserPausedRef.current = isUserPaused;
  }, [isUserPaused]);

  useEffect(() => {
    isHoveredRef.current = isHovered;
  }, [isHovered]);

  useEffect(() => {
    isDraggingRef.current = isDragging;
  }, [isDragging]);

  useEffect(() => {
    isInViewRef.current = isInView;
  }, [isInView]);

  // Reset back to start when segment filter or itemCount changes
  useEffect(() => {
    const track = trackRef.current;
    if (!track) return;
    slideDirRef.current = 1;
    track.scrollTo({ left: 0, behavior: 'auto' });
    syncMetrics();
  }, [resetKey, itemCount, syncMetrics]);

  // Observe track scroll and resize
  useEffect(() => {
    const track = trackRef.current;
    if (!track) return;

    syncMetrics();

    let rafId: number | null = null;
    const handleScroll = () => {
      if (rafId !== null) return;
      rafId = window.requestAnimationFrame(() => {
        rafId = null;
        syncMetrics();
      });
    };

    track.addEventListener('scroll', handleScroll, { passive: true });

    let ro: ResizeObserver | null = null;
    if (typeof ResizeObserver !== 'undefined') {
      ro = new ResizeObserver(syncMetrics);
      ro.observe(track);
    } else {
      window.addEventListener('resize', syncMetrics, { passive: true });
    }

    const settleTimer = window.setTimeout(syncMetrics, 160);

    return () => {
      window.clearTimeout(settleTimer);
      track.removeEventListener('scroll', handleScroll);
      if (rafId !== null) window.cancelAnimationFrame(rafId);
      if (ro) {
        ro.disconnect();
      } else {
        window.removeEventListener('resize', syncMetrics);
      }
    };
  }, [syncMetrics]);

  // Detect when package card slider enters/leaves the viewport
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    if (typeof IntersectionObserver === 'undefined') {
      setIsInView(true);
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        if (!entry) return;
        setIsInView(entry.isIntersecting);
      },
      { threshold: 0.2 },
    );

    observer.observe(container);
    return () => {
      observer.disconnect();
    };
  }, []);

  // Register coordinated horizontal pass runner with vertical SectionAutoAdvance
  useEffect(() => {
    if (!sectionId) return;

    const unregister = registerHorizontalAutoSlider(sectionId, {
      hasOverflow: () => {
        const live = readLiveMetrics();
        return Boolean(live?.hasOverflow && !isUserPausedRef.current);
      },
      runPass: async (preferredDirection, signal) => {
        if (signal.aborted || isUserPausedRef.current) return;
        const initial = readLiveMetrics();
        if (!initial || !initial.hasOverflow) return;

        const stops = buildHorizontalPassStops({
          activeStop: initial.activeStop,
          totalStops: initial.totalStops,
          preferredDirection,
        });
        if (stops.length === 0) return;

        isCoordinatedPassRef.current = true;
        setIsCoordinatedActive(true);
        clearAutoTimer();

        try {
          await abortableSleep(COORDINATED_INITIAL_HOLD_MS, signal);

          for (const targetStop of stops) {
            if (signal.aborted || isUserPausedRef.current) break;

            // Respect mouse hover or active drag without aborting the pass
            while ((isHoveredRef.current || isDraggingRef.current) && !signal.aborted) {
              await abortableSleep(150, signal);
            }
            if (signal.aborted || isUserPausedRef.current) break;

            const live = readLiveMetrics();
            if (!live || !live.hasOverflow || targetStop >= live.totalStops) break;

            scrollTrackToStop(targetStop, live);
            if (targetStop >= live.totalStops - 1) {
              slideDirRef.current = -1;
            } else if (targetStop <= 0) {
              slideDirRef.current = 1;
            } else {
              slideDirRef.current = targetStop >= live.activeStop ? 1 : -1;
            }

            await abortableSleep(coordinatedStepDelayMs, signal);
          }
        } finally {
          isCoordinatedPassRef.current = false;
          lastCoordinatedFinishRef.current = Date.now();
          setIsCoordinatedActive(false);
        }
      },
    });

    return unregister;
  }, [
    sectionId,
    readLiveMetrics,
    scrollTrackToStop,
    clearAutoTimer,
    coordinatedStepDelayMs,
  ]);

  // Independent auto-slide whenever slider is scrolled into view (manual or idle vertical scroll)
  useEffect(() => {
    clearAutoTimer();
    if (!metrics.hasOverflow || !isInView || isUserPaused || isCoordinatedActive) {
      return;
    }

    let cancelled = false;

    const scheduleStep = (delayMs: number) => {
      clearAutoTimer();
      autoTimerRef.current = window.setTimeout(() => {
        autoTimerRef.current = null;
        if (cancelled) return;

        if (
          document.hidden ||
          isCoordinatedPassRef.current ||
          isUserPausedRef.current ||
          isHoveredRef.current ||
          isDraggingRef.current ||
          manualCooldownRef.current ||
          !isInViewRef.current ||
          Date.now() - lastCoordinatedFinishRef.current < 2200
        ) {
          scheduleStep(500);
          return;
        }

        const live = readLiveMetrics();
        if (!live || !live.hasOverflow) {
          return;
        }

        const { nextStop, nextDirection } = computeNextHorizontalStop({
          activeStop: live.activeStop,
          totalStops: live.totalStops,
          direction: slideDirRef.current,
        });
        slideDirRef.current = nextDirection;
        scrollTrackToStop(nextStop, live);

        scheduleStep(autoSlideIntervalMs);
      }, delayMs);
    };

    scheduleStep(INITIAL_IN_VIEW_DELAY_MS);

    return () => {
      cancelled = true;
      clearAutoTimer();
    };
  }, [
    metrics.hasOverflow,
    isInView,
    isUserPaused,
    isCoordinatedActive,
    autoSlideIntervalMs,
    clearAutoTimer,
    readLiveMetrics,
    scrollTrackToStop,
  ]);

  // Cleanup manual cooldown timer on unmount
  useEffect(() => {
    return () => {
      if (manualCooldownTimerRef.current !== null) {
        window.clearTimeout(manualCooldownTimerRef.current);
      }
    };
  }, []);

  const scrollByCards = (direction: -1 | 1) => {
    const track = trackRef.current;
    if (!track) return;
    triggerManualCooldown();
    slideDirRef.current = direction;
    const stride = getCardStride();
    const maxScroll = Math.max(0, track.scrollWidth - track.clientWidth);
    const target = Math.max(0, Math.min(maxScroll, track.scrollLeft + direction * stride));
    track.scrollTo({ left: target, behavior: 'smooth' });
  };

  const scrollToStop = (stopIndex: number) => {
    triggerManualCooldown();
    const live = readLiveMetrics();
    if (live) {
      slideDirRef.current =
        stopIndex >= live.totalStops - 1 ? -1 : stopIndex <= 0 ? 1 : slideDirRef.current;
    }
    scrollTrackToStop(stopIndex, live);
  };

  const handleToggleAutoSlide = () => {
    const nextPaused = !isUserPaused;
    isUserPausedRef.current = nextPaused;
    setIsUserPaused(nextPaused);
    if (nextPaused) {
      clearAutoTimer();
    } else if (manualCooldownTimerRef.current !== null) {
      window.clearTimeout(manualCooldownTimerRef.current);
      manualCooldownTimerRef.current = null;
      manualCooldownRef.current = false;
    }
  };

  // Mouse click-and-drag panning on desktop while preserving normal button/CTA clicks
  const handlePointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (e.pointerType !== 'mouse' || e.button !== 0 || !metrics.hasOverflow) return;
    const target = e.target as HTMLElement | null;
    if (target?.closest('button, a, input, select, textarea')) return;

    const track = trackRef.current;
    if (!track) return;

    triggerManualCooldown();
    dragStateRef.current = {
      active: true,
      pointerId: e.pointerId,
      startX: e.clientX,
      startScrollLeft: track.scrollLeft,
      moved: false,
    };
    track.setPointerCapture(e.pointerId);
    setIsDragging(true);
  };

  const handlePointerMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    const drag = dragStateRef.current;
    if (!drag.active || !trackRef.current) return;
    const deltaX = e.clientX - drag.startX;
    if (Math.abs(deltaX) > 6) {
      drag.moved = true;
    }
    trackRef.current.scrollLeft = drag.startScrollLeft - deltaX;
  };

  const handlePointerEnd = () => {
    const drag = dragStateRef.current;
    if (!drag.active) return;
    if (trackRef.current && trackRef.current.hasPointerCapture(drag.pointerId)) {
      trackRef.current.releasePointerCapture(drag.pointerId);
    }
    drag.active = false;
    setIsDragging(false);
  };

  const handleMouseEnter = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (e.pointerType === 'mouse') {
      setIsHovered(true);
    }
  };

  const handleMouseLeave = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (e.pointerType === 'mouse') {
      setIsHovered(false);
    }
  };

  const isAutoActive = metrics.hasOverflow && isInView && !isUserPaused;

  return (
    <div
      ref={containerRef}
      data-testid={testId}
      data-slider-overflow={metrics.hasOverflow ? 'true' : 'false'}
      data-in-view={isInView ? 'true' : 'false'}
      data-auto-sliding={isAutoActive ? 'true' : 'false'}
      aria-roledescription={metrics.hasOverflow ? 'carousel' : undefined}
      aria-label={ariaLabel}
      onPointerEnter={handleMouseEnter}
      onPointerLeave={handleMouseLeave}
      className="relative"
    >
      {/* Subtle left/right overflow gradient cues */}
      {metrics.hasOverflow && metrics.canScrollPrev && (
        <div
          aria-hidden="true"
          className={`hidden md:block pointer-events-none absolute inset-y-0 left-0 w-10 bg-gradient-to-r ${edgeFadeBgClass} to-transparent z-10`}
        />
      )}
      {metrics.hasOverflow && metrics.canScrollNext && (
        <div
          aria-hidden="true"
          className={`hidden md:block pointer-events-none absolute inset-y-0 right-0 w-12 bg-gradient-to-l ${edgeFadeBgClass} to-transparent z-10`}
        />
      )}

      {/* Horizontal Card Track */}
      <div
        ref={trackRef}
        data-slider-track=""
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerEnd}
        onPointerCancel={handlePointerEnd}
        className={`flex gap-6 items-stretch overflow-x-auto no-scrollbar pb-2 -mb-2 ${
          isDragging
            ? 'cursor-grabbing select-none'
            : metrics.hasOverflow
              ? 'snap-x snap-mandatory scroll-smooth cursor-grab'
              : ''
        }`}
      >
        {children}
      </div>

      {/* Horizontal Navigation Controls (visible automatically whenever cards exceed viewport width) */}
      {metrics.hasOverflow && (
        <div className="mt-3.5 flex flex-wrap items-center justify-between gap-3">
          <p className="text-xs sm:text-sm text-slate-500 tabular-nums">
            {isAutoActive ? 'Tự động trượt ngang' : 'Trượt ngang để xem thêm'} ·{' '}
            <span className="font-medium text-[#003B71]">{itemCount} gói cước</span>
          </p>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => scrollByCards(-1)}
              disabled={!metrics.canScrollPrev}
              aria-label={`Trượt sang trái trong ${ariaLabel}`}
              className="w-9 h-9 rounded-lg border border-slate-200 bg-white text-[#003B71] hover:border-[#0066B3]/50 hover:bg-[#EDF5FC] disabled:opacity-40 disabled:pointer-events-none inline-flex items-center justify-center transition-colors cursor-pointer"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>

            <div className="flex items-center gap-1.5" role="tablist" aria-label={`Vị trí trượt ${ariaLabel}`}>
              {Array.from({ length: metrics.totalStops }).map((_, stopIdx) => {
                const active = stopIdx === metrics.activeStop;
                return (
                  <button
                    key={stopIdx}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    aria-label={`Chuyển đến nhóm thẻ ${stopIdx + 1}`}
                    onClick={() => scrollToStop(stopIdx)}
                    className={`h-2 rounded-full transition-all duration-200 cursor-pointer ${
                      active ? 'w-6 bg-[#0066B3]' : 'w-2 bg-slate-300 hover:bg-slate-400'
                    }`}
                  />
                );
              })}
            </div>

            <button
              type="button"
              onClick={() => scrollByCards(1)}
              disabled={!metrics.canScrollNext}
              aria-label={`Trượt sang phải trong ${ariaLabel}`}
              className="w-9 h-9 rounded-lg border border-slate-200 bg-white text-[#003B71] hover:border-[#0066B3]/50 hover:bg-[#EDF5FC] disabled:opacity-40 disabled:pointer-events-none inline-flex items-center justify-center transition-colors cursor-pointer"
            >
              <ChevronRight className="w-4 h-4" />
            </button>

            <button
              type="button"
              data-horizontal-autoscroll-control="true"
              onClick={handleToggleAutoSlide}
              aria-label={
                isUserPaused
                  ? `Bật tự động trượt ngang ${ariaLabel}`
                  : `Tạm dừng tự động trượt ngang ${ariaLabel}`
              }
              title={isUserPaused ? 'Bật tự động trượt ngang' : 'Tạm dừng tự động trượt ngang'}
              className="w-9 h-9 rounded-lg border border-slate-200 bg-white text-slate-600 hover:text-[#0066B3] hover:border-[#0066B3]/50 hover:bg-[#EDF5FC] inline-flex items-center justify-center transition-colors cursor-pointer"
            >
              {isUserPaused ? (
                <Play className="w-3.5 h-3.5 text-[#0066B3]" />
              ) : (
                <Pause className="w-3.5 h-3.5" />
              )}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

