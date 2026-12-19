export interface HorizontalAutoSlideRunner {
  hasOverflow: () => boolean;
  runPass: (preferredDirection: 'down' | 'up', signal: AbortSignal) => Promise<void>;
}

const registeredSliders = new Map<string, HorizontalAutoSlideRunner>();

/**
 * Lightweight in-memory registry enabling the page's vertical auto-scroller
 * to wait while a section's horizontal card slider completes a full pass.
 */
export function registerHorizontalAutoSlider(
  sectionId: string,
  runner: HorizontalAutoSlideRunner,
): () => void {
  registeredSliders.set(sectionId, runner);
  return () => {
    if (registeredSliders.get(sectionId) === runner) {
      registeredSliders.delete(sectionId);
    }
  };
}

export function getHorizontalAutoSlider(sectionId: string): HorizontalAutoSlideRunner | null {
  return registeredSliders.get(sectionId) ?? null;
}
