import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { ChevronLeft, ChevronRight, Pause, Play } from 'lucide-react';
import {
  computeOrbitCardPose,
  computeRemainingResumeSeconds,
  DEFAULT_AUTO_SLIDE_INTERVAL_MS,
  DEFAULT_PAUSE_RESUME_SECONDS,
  DEFAULT_SLIDE_DURATION_MS,
  easeInOutCubic,
  shortestAngularDelta,
} from '../lib/orbitCarousel.ts';

export interface OrbitDeviceItem {
  id: string;
  name: string;
  caption: string;
  renderIllustration: () => ReactNode;
}

interface DeviceOrbitCarouselProps {
  items: OrbitDeviceItem[];
  onSelect: (item: OrbitDeviceItem) => void;
  variant?: 'default' | 'hero';
  autoSlideIntervalMs?: number;
  slideDurationMs?: number;
  pauseResumeSeconds?: number;
}

interface OrbitTween {
  startAngle: number;
  targetAngle: number;
  startTime: number;
  durationMs: number;
}

export function DeviceOrbitCarousel({
  items,
  onSelect,
  variant = 'default',
  autoSlideIntervalMs = DEFAULT_AUTO_SLIDE_INTERVAL_MS,
  slideDurationMs = DEFAULT_SLIDE_DURATION_MS,
  pauseResumeSeconds = DEFAULT_PAUSE_RESUME_SECONDS,
}: DeviceOrbitCarouselProps) {
  const stageRef = useRef<HTMLDivElement | null>(null);
  const cardRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const captionRefs = useRef<Array<HTMLParagraphElement | null>>([]);

  const angleRef = useRef<number>(0);
  const tweenRef = useRef<OrbitTween | null>(null);
  const rafIdRef = useRef<number | null>(null);
  const autoTimerRef = useRef<number | null>(null);
  const resumeTimerRef = useRef<number | null>(null);
  const countdownIntervalRef = useRef<number | null>(null);
  const isPausedRef = useRef<boolean>(false);
  const stageWidthRef = useRef<number>(1120);

  const [isPaused, setIsPaused] = useState(false);
  const [resumeCountdownSec, setResumeCountdownSec] = useState<number>(0);
  const [activeIndex, setActiveIndex] = useState(0);
  const activeIndexRef = useRef<number>(0);

  const count = Math.max(1, items.length);
  const stepAngle = (Math.PI * 2) / count;

  const clearResumeTimers = useCallback(() => {
    if (resumeTimerRef.current !== null) {
      window.clearTimeout(resumeTimerRef.current);
      resumeTimerRef.current = null;
    }
    if (countdownIntervalRef.current !== null) {
      window.clearInterval(countdownIntervalRef.current);
      countdownIntervalRef.current = null;
    }
  }, []);

  const applyPoses = useCallback(() => {
    const width = stageWidthRef.current;
    const isCompact = width < 640;
    const isMedium = width >= 640 && width < 1024;
    const isHero = variant === 'hero';
    const cardWidth = isHero
      ? isCompact
        ? 156
        : isMedium
          ? 184
          : 210
      : isCompact
        ? 166
        : isMedium
          ? 196
          : 222;
    const maxRadiusX = Math.max(82, (width - cardWidth) / 2 - (isCompact ? 8 : 20));
    const radiusX = Math.min(isCompact ? 130 : isMedium ? 300 : 445, maxRadiusX);
    const radiusY = isHero
      ? isCompact
        ? 40
        : isMedium
          ? 48
          : 54
      : isCompact
        ? 50
        : isMedium
          ? 60
          : 72;

    let bestIdx = 0;
    let bestDepth = -1;

    for (let i = 0; i < items.length; i++) {
      const el = cardRefs.current[i];
      if (!el) continue;

      const pose = computeOrbitCardPose(i, items.length, angleRef.current, radiusX, radiusY);

      if (pose.depth > bestDepth) {
        bestDepth = pose.depth;
        bestIdx = i;
      }

      el.style.transform = `translate3d(calc(-50% + ${pose.x.toFixed(2)}px), ${pose.y.toFixed(2)}px, 0) perspective(1100px) rotateY(${pose.rotateYDeg.toFixed(2)}deg) scale(${pose.scale.toFixed(4)})`;
      el.style.opacity = '1';
      el.style.zIndex = String(pose.zIndex);
      el.dataset.orbitFront = pose.isFront ? 'true' : 'false';

      if (pose.isFront) {
        el.style.borderColor = 'rgba(0, 102, 179, 0.58)';
        el.style.backgroundColor = '#EDF5FC';
        el.style.boxShadow = '0 18px 36px -14px rgba(0, 59, 113, 0.24)';
        el.style.filter = 'none';
      } else if (pose.depth >= 0.45) {
        el.style.borderColor = 'rgba(203, 213, 225, 0.9)';
        el.style.backgroundColor = '#F5F9FC';
        el.style.boxShadow = '0 10px 22px -12px rgba(15, 23, 42, 0.16)';
        el.style.filter = 'brightness(0.99)';
      } else {
        el.style.borderColor = 'rgba(226, 232, 240, 0.95)';
        el.style.backgroundColor = '#F8FAFC';
        el.style.boxShadow = '0 6px 16px -10px rgba(15, 23, 42, 0.12)';
        el.style.filter = 'brightness(0.97) saturate(0.88)';
      }

      const captionEl = captionRefs.current[i];
      if (captionEl) {
        captionEl.style.color = pose.isFront ? '#0066B3' : '#64748B';
      }
    }

    if (bestIdx !== activeIndexRef.current) {
      activeIndexRef.current = bestIdx;
      setActiveIndex(bestIdx);
    }
  }, [items.length, variant]);

  const animateTween = useCallback(
    (now: number) => {
      const tween = tweenRef.current;
      if (!tween) {
        rafIdRef.current = null;
        return;
      }

      const elapsed = now - tween.startTime;
      const progress = Math.min(1, elapsed / tween.durationMs);
      const eased = easeInOutCubic(progress);

      angleRef.current = tween.startAngle + (tween.targetAngle - tween.startAngle) * eased;
      applyPoses();

      if (progress < 1) {
        rafIdRef.current = window.requestAnimationFrame(animateTween);
      } else {
        angleRef.current = tween.targetAngle;
        tweenRef.current = null;
        rafIdRef.current = null;
        applyPoses();
      }
    },
    [applyPoses],
  );

  const startSlideTo = useCallback(
    (targetAngle: number, durationMs = slideDurationMs) => {
      if (durationMs <= 0) {
        tweenRef.current = null;
        angleRef.current = targetAngle;
        applyPoses();
        return;
      }

      tweenRef.current = {
        startAngle: angleRef.current,
        targetAngle,
        startTime: performance.now(),
        durationMs,
      };

      if (rafIdRef.current === null) {
        rafIdRef.current = window.requestAnimationFrame(animateTween);
      }
    },
    [animateTween, applyPoses, slideDurationMs],
  );

  const slideByStep = useCallback(
    (direction: -1 | 1) => {
      const baseAngle = tweenRef.current ? tweenRef.current.targetAngle : angleRef.current;
      const currentSlot = Math.round(baseAngle / stepAngle);
      const nextAngle = (currentSlot + direction) * stepAngle;
      startSlideTo(nextAngle);
    },
    [startSlideTo, stepAngle],
  );

  const restartAutoTimer = useCallback(() => {
    if (typeof window === 'undefined') return;
    if (autoTimerRef.current !== null) {
      window.clearInterval(autoTimerRef.current);
      autoTimerRef.current = null;
    }

    autoTimerRef.current = window.setInterval(() => {
      if (isPausedRef.current || document.hidden) {
        return;
      }
      // Advance 1 slot forward around the 360-degree ring infinitely
      slideByStep(-1);
    }, autoSlideIntervalMs);
  }, [autoSlideIntervalMs, slideByStep]);

  const resumeNow = useCallback(
    (triggerImmediateSlide = true) => {
      clearResumeTimers();
      isPausedRef.current = false;
      setIsPaused(false);
      setResumeCountdownSec(0);
      if (triggerImmediateSlide) {
        slideByStep(-1);
      }
      restartAutoTimer();
    },
    [clearResumeTimers, restartAutoTimer, slideByStep],
  );

  const pauseWithAutoResume = useCallback(() => {
    if (typeof window === 'undefined') return;
    clearResumeTimers();

    isPausedRef.current = true;
    setIsPaused(true);

    const resumeDelayMs = pauseResumeSeconds * 1000;
    const resumeAtMs = Date.now() + resumeDelayMs;
    setResumeCountdownSec(pauseResumeSeconds);

    countdownIntervalRef.current = window.setInterval(() => {
      const remaining = computeRemainingResumeSeconds(resumeAtMs, Date.now());
      setResumeCountdownSec(remaining);
    }, 1000);

    resumeTimerRef.current = window.setTimeout(() => {
      resumeNow(true);
    }, resumeDelayMs);
  }, [clearResumeTimers, pauseResumeSeconds, resumeNow]);

  useEffect(() => {
    if (typeof window === 'undefined') return;

    const stage = stageRef.current;
    if (!stage) return;

    const updateStageWidth = () => {
      stageWidthRef.current = stage.clientWidth || 1120;
      applyPoses();
    };
    updateStageWidth();

    let ro: ResizeObserver | null = null;
    if (typeof ResizeObserver !== 'undefined') {
      ro = new ResizeObserver(updateStageWidth);
      ro.observe(stage);
    } else {
      window.addEventListener('resize', updateStageWidth, { passive: true });
    }

    restartAutoTimer();

    return () => {
      if (autoTimerRef.current !== null) {
        window.clearInterval(autoTimerRef.current);
        autoTimerRef.current = null;
      }
      clearResumeTimers();
      if (rafIdRef.current !== null) {
        window.cancelAnimationFrame(rafIdRef.current);
        rafIdRef.current = null;
      }
      if (ro) {
        ro.disconnect();
      } else {
        window.removeEventListener('resize', updateStageWidth);
      }
    };
  }, [applyPoses, clearResumeTimers, restartAutoTimer]);

  const handleManualStep = (direction: -1 | 1) => {
    slideByStep(direction);
    if (isPausedRef.current) {
      // Refresh the 45s auto-resume window if user manually steps while paused
      pauseWithAutoResume();
    } else {
      restartAutoTimer();
    }
  };

  const handleSelectIndex = (targetIdx: number) => {
    const desiredAngle = -targetIdx * stepAngle;
    const baseAngle = tweenRef.current ? tweenRef.current.targetAngle : angleRef.current;
    const delta = shortestAngularDelta(baseAngle, desiredAngle);
    startSlideTo(baseAngle + delta);
    if (isPausedRef.current) {
      pauseWithAutoResume();
    } else {
      restartAutoTimer();
    }
  };

  const handleTogglePause = () => {
    if (isPausedRef.current) {
      resumeNow(true);
    } else {
      pauseWithAutoResume();
    }
  };

  const isHero = variant === 'hero';

  return (
    <div className={`${isHero ? 'mt-3 sm:mt-4' : 'mt-8 sm:mt-10'} select-none`}>
      {/* 3D Elliptical Orbital Stage */}
      <div
        ref={stageRef}
        data-orbit-stage=""
        data-orbit-paused={isPaused ? 'true' : 'false'}
        aria-roledescription="carousel"
        aria-label="Vòng xoay thiết bị Wi-Fi và cáp quang VNPT"
        className={`relative w-full overflow-hidden ${
          isHero
            ? 'h-[272px] sm:h-[292px] lg:h-[304px]'
            : 'h-[328px] sm:h-[360px] lg:h-[384px]'
        }`}
      >
        {/* Subtle elliptical orbital path guide */}
        <div
          aria-hidden="true"
          className={`pointer-events-none absolute left-1/2 top-[52%] -translate-x-1/2 -translate-y-1/2 w-[82%] max-w-[900px] rounded-[50%] border border-dashed border-[#0066B3]/20 ${
            isHero ? 'h-[132px] sm:h-[148px]' : 'h-[168px] sm:h-[192px]'
          }`}
        />

        {/* 5 Orbiting Device Cards */}
        {items.map((device, idx) => (
          <button
            key={device.id}
            ref={(node) => {
              cardRefs.current[idx] = node;
            }}
            type="button"
            data-orbit-card={device.id}
            onClick={() => onSelect(device)}
            aria-label={`Nhận tư vấn về ${device.name}`}
            className={`absolute left-1/2 group rounded-xl bg-[#F4F8FC] border border-slate-200/90 flex flex-col items-center justify-center text-center cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0066B3] will-change-transform ${
              isHero
                ? 'top-[54px] sm:top-[60px] lg:top-[64px] w-[156px] sm:w-[184px] lg:w-[210px] h-[184px] sm:h-[198px] lg:h-[206px] px-3.5 py-4 sm:px-4 sm:py-5'
                : 'top-[84px] sm:top-[96px] lg:top-[106px] w-[166px] sm:w-[196px] lg:w-[222px] h-[214px] sm:h-[232px] lg:h-[242px] px-4 py-5 sm:px-5 sm:py-6'
            }`}
          >
            <div className="w-full flex items-center justify-center py-1 transition-transform duration-200 group-hover:-translate-y-0.5">
              {device.renderIllustration()}
            </div>
            <h3 className="mt-2.5 text-sm sm:text-[15px] font-semibold text-[#003B71] leading-snug">
              {device.name}
            </h3>
            <p
              ref={(node) => {
                captionRefs.current[idx] = node;
              }}
              className="mt-0.5 text-xs font-medium text-slate-500 transition-colors"
            >
              {device.caption}
            </p>
          </button>
        ))}
      </div>

      {/* Minimal Orbit Controls */}
      <div className="mt-2 flex flex-wrap items-center justify-center gap-2.5 sm:gap-3">
        <button
          type="button"
          onClick={() => handleManualStep(1)}
          aria-label="Xoay sang thiết bị trước"
          className="hover-btn w-10 h-10 sm:w-9 sm:h-9 rounded-lg border border-slate-200 bg-white text-[#003B71] hover:border-[#0066B3]/50 hover:bg-[#F4F8FC] inline-flex items-center justify-center cursor-pointer"
        >
          <ChevronLeft className="w-4 h-4" />
        </button>

        <div className="flex items-center gap-2" role="tablist" aria-label="Chọn thiết bị nổi bật">
          {items.map((device, idx) => {
            const active = idx === activeIndex;
            return (
              <button
                key={device.id}
                type="button"
                role="tab"
                aria-selected={active}
                aria-label={`Xem ${device.name}`}
                onClick={() => handleSelectIndex(idx)}
                className={`h-2.5 sm:h-2 rounded-full transition-all duration-300 cursor-pointer ${
                  active ? 'w-7 sm:w-6 bg-[#0066B3]' : 'w-2.5 sm:w-2 bg-slate-300 hover:bg-slate-400'
                }`}
              />
            );
          })}
        </div>

        <button
          type="button"
          onClick={() => handleManualStep(-1)}
          aria-label="Xoay sang thiết bị tiếp theo"
          className="hover-btn w-10 h-10 sm:w-9 sm:h-9 rounded-lg border border-slate-200 bg-white text-[#003B71] hover:border-[#0066B3]/50 hover:bg-[#F4F8FC] inline-flex items-center justify-center cursor-pointer"
        >
          <ChevronRight className="w-4 h-4" />
        </button>

        <button
          type="button"
          onClick={handleTogglePause}
          aria-label={isPaused ? 'Tiếp tục xoay vòng tròn ngay' : 'Tạm dừng xoay vòng tròn 45 giây'}
          className="hover-btn h-10 sm:h-9 px-3 rounded-lg border border-slate-200 bg-white text-slate-600 hover:text-[#0066B3] hover:border-[#0066B3]/50 hover:bg-[#F4F8FC] inline-flex items-center justify-center gap-1.5 text-xs font-medium cursor-pointer tabular-nums"
        >
          {isPaused ? (
            <>
              <Play className="w-3.5 h-3.5 text-[#0066B3]" />
              <span>Tự trượt sau {resumeCountdownSec}s</span>
            </>
          ) : (
            <Pause className="w-3.5 h-3.5" />
          )}
        </button>
      </div>
    </div>
  );
}
