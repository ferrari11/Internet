import type { AnalyticsEventName } from '../types/vnpt.ts';

declare global {
  interface Window {
    dataLayer?: Array<Record<string, unknown>>;
    __vnptTrackingLog?: Array<Record<string, unknown>>;
  }
}

export function getAttributionParams(): { source: string; campaign: string } {
  if (typeof window === 'undefined') {
    return { source: 'direct', campaign: 'organic' };
  }
  const params = new URLSearchParams(window.location.search);
  const utmSource = params.get('utm_source')?.trim();
  const utmCampaign = params.get('utm_campaign')?.trim();
  const referrerHost = (() => {
    try {
      return document.referrer ? new URL(document.referrer).hostname : '';
    } catch {
      return '';
    }
  })();

  return {
    source: utmSource || referrerHost || 'landing_direct',
    campaign: utmCampaign || 'vnpt_fiber_organic',
  };
}

export function trackConversionEvent(
  event: AnalyticsEventName,
  payload: Record<string, unknown> = {},
): void {
  if (typeof window === 'undefined') return;
  const entry = {
    event,
    timestamp: new Date().toISOString(),
    ...payload,
  };
  window.dataLayer = window.dataLayer || [];
  window.dataLayer.push(entry);
  window.__vnptTrackingLog = window.__vnptTrackingLog || [];
  window.__vnptTrackingLog.push(entry);
}
