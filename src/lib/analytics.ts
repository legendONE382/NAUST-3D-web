/**
 * Core Web Vitals & Performance Monitoring
 * Lightweight, no dependencies, respects user privacy
 */

interface VitalMetric {
  name: "CLS" | "FID" | "LCP" | "FCP" | "TTFB" | "INP";
  value: number;
  rating: "good" | "needs-improvement" | "poor";
  delta: number;
  entries: PerformanceEntry[];
}

type VitalCallback = (metric: VitalMetric) => void;

const thresholds: Record<VitalMetric["name"], [number, number]> = {
  CLS: [0.1, 0.25],
  FID: [100, 300],
  LCP: [2500, 4000],
  FCP: [1800, 3000],
  TTFB: [800, 1800],
  INP: [200, 500],
};

function rateMetric(name: VitalMetric["name"], value: number): VitalMetric["rating"] {
  const [good, poor] = thresholds[name];
  if (value <= good) return "good";
  if (value >= poor) return "poor";
  return "needs-improvement";
}

function sendToDataLayer(metric: VitalMetric) {
  if (typeof window !== "undefined" && window.dataLayer) {
    window.dataLayer.push({
      event: "web_vital",
      metric_name: metric.name,
      metric_value: metric.value,
      metric_rating: metric.rating,
      metric_delta: metric.delta,
    });
  }
  // Also log to console in development
  if (location.hostname === "localhost" || location.hostname === "127.0.0.1") {
    console.log("[web-vital]", metric.name, metric.value.toFixed(2), metric.rating);
  }
}

/** Observe Cumulative Layout Shift */
function observeCLS(callback: VitalCallback) {
  if (!("PerformanceObserver" in window)) return;
  let clsValue = 0;
  let clsEntries: PerformanceEntry[] = [];
  const observer = new PerformanceObserver((list) => {
    for (const entry of list.getEntries()) {
      if (!entry.hadRecentInput) {
        const layoutShift = entry as PerformanceEntry & { value: number };
        clsValue += layoutShift.value;
        clsEntries.push(entry);
        callback({
          name: "CLS",
          value: clsValue,
          rating: rateMetric("CLS", clsValue),
          delta: layoutShift.value,
          entries: [...clsEntries],
        });
      }
    }
  });
  observer.observe({ type: "layout-shift", buffered: true });
  return observer;
}

/** Observe First Input Delay (FID) */
function observeFID(callback: VitalCallback) {
  if (!("PerformanceObserver" in window)) return;
  const observer = new PerformanceObserver((list) => {
    for (const entry of list.getEntries()) {
      const fidEntry = entry as PerformanceEventTiming;
      const fid = fidEntry.processingStart - fidEntry.startTime;
      callback({
        name: "FID",
        value: fid,
        rating: rateMetric("FID", fid),
        delta: fid,
        entries: [entry],
      });
      observer.disconnect(); // FID only reports once
    }
  });
  observer.observe({ type: "first-input", buffered: true });
  return observer;
}

/** Observe Largest Contentful Paint (LCP) */
function observeLCP(callback: VitalCallback) {
  if (!("PerformanceObserver" in window)) return;
  const observer = new PerformanceObserver((list) => {
    const entries = list.getEntries();
    const lastEntry = entries[entries.length - 1] as PerformanceEntry & { renderTime?: number; loadTime?: number };
    const lcp = lastEntry.renderTime || lastEntry.loadTime || lastEntry.startTime;
    callback({
      name: "LCP",
      value: lcp,
      rating: rateMetric("LCP", lcp),
      delta: lcp,
      entries: [lastEntry],
    });
  });
  observer.observe({ type: "largest-contentful-paint", buffered: true });
  return observer;
}

/** Observe First Contentful Paint (FCP) */
function observeFCP(callback: VitalCallback) {
  if (!("PerformanceObserver" in window)) return;
  const observer = new PerformanceObserver((list) => {
    for (const entry of list.getEntries()) {
      if (entry.name === "first-contentful-paint") {
        callback({
          name: "FCP",
          value: entry.startTime,
          rating: rateMetric("FCP", entry.startTime),
          delta: entry.startTime,
          entries: [entry],
        });
        observer.disconnect();
      }
    }
  });
  observer.observe({ type: "paint", buffered: true });
  return observer;
}

/** Observe Time to First Byte (TTFB) */
function observeTTFB(callback: VitalCallback) {
  if (!("PerformanceObserver" in window)) return;
  const observer = new PerformanceObserver((list) => {
    for (const entry of list.getEntries()) {
      const navEntry = entry as PerformanceNavigationTiming;
      const ttfb = navEntry.responseStart - navEntry.requestStart;
      callback({
        name: "TTFB",
        value: ttfb,
        rating: rateMetric("TTFB", ttfb),
        delta: ttfb,
        entries: [entry],
      });
      observer.disconnect();
    }
  });
  observer.observe({ type: "navigation", buffered: true });
  return observer;
}

/** Observe Interaction to Next Paint (INP) */
function observeINP(callback: VitalCallback) {
  if (!("PerformanceObserver" in window)) return;
  let inpValue = 0;
  let inpEntries: PerformanceEntry[] = [];
  const observer = new PerformanceObserver((list) => {
    for (const entry of list.getEntries()) {
      const eventEntry = entry as PerformanceEventTiming;
      const inp = eventEntry.duration;
      if (inp > inpValue) {
        inpValue = inp;
        inpEntries.push(entry);
        callback({
          name: "INP",
          value: inpValue,
          rating: rateMetric("INP", inpValue),
          delta: inp,
          entries: [...inpEntries],
        });
      }
    }
  });
  observer.observe({ type: "event", buffered: true, durationThreshold: 16 });
  return observer;
}

/** Start all Core Web Vitals observers */
export function initWebVitals(onMetric?: VitalCallback) {
  const defaultCallback: VitalCallback = (metric) => {
    sendToDataLayer(metric);
    onMetric?.(metric);
  };

  const observers = [
    observeCLS(defaultCallback),
    observeFID(defaultCallback),
    observeLCP(defaultCallback),
    observeFCP(defaultCallback),
    observeTTFB(defaultCallback),
    observeINP(defaultCallback),
  ].filter(Boolean) as PerformanceObserver[];

  return () => {
    observers.forEach((o) => o.disconnect());
  };
}

/** Get current page load metrics (non-observer, one-time) */
export function getPageLoadMetrics() {
  if (typeof window === "undefined" || !window.performance) return null;
  const nav = performance.getEntriesByType("navigation")[0] as PerformanceNavigationTiming;
  if (!nav) return null;
  return {
    dns: nav.domainLookupEnd - nav.domainLookupStart,
    tcp: nav.connectEnd - nav.connectStart,
    ttfb: nav.responseStart - nav.requestStart,
    download: nav.responseEnd - nav.responseStart,
    domInteractive: nav.domInteractive - nav.startTime,
    domComplete: nav.domComplete - nav.startTime,
    loadEvent: nav.loadEventEnd - nav.startTime,
  };
}

/** Measure custom timing marks */
export function measureTiming(name: string, startMark: string, endMark?: string) {
  if (typeof window === "undefined" || !window.performance) return;
  try {
    if (endMark) {
      performance.measure(name, startMark, endMark);
    } else {
      performance.measure(name, startMark);
    }
    const measures = performance.getEntriesByName(name, "measure");
    if (measures.length > 0) {
      return measures[measures.length - 1].duration;
    }
  } catch {
    // Marks may not exist
  }
  return null;
}

/** Mark a timing point */
export function markTiming(name: string) {
  if (typeof window !== "undefined" && window.performance) {
    performance.mark(name);
  }
}

/** Resource timing summary */
export function getResourceTimingSummary() {
  if (typeof window === "undefined" || !window.performance) return null;
  const resources = performance.getEntriesByType("resource") as PerformanceResourceTiming[];
  const summary = {
    total: resources.length,
    totalSize: 0,
    totalDuration: 0,
    byType: {} as Record<string, { count: number; size: number; duration: number }>,
    slowest: null as { name: string; duration: number; size: number } | null,
  };
  for (const r of resources) {
    summary.totalSize += r.transferSize || 0;
    summary.totalDuration += r.duration;
    const type = r.initiatorType || "other";
    if (!summary.byType[type]) summary.byType[type] = { count: 0, size: 0, duration: 0 };
    summary.byType[type].count++;
    summary.byType[type].size += r.transferSize || 0;
    summary.byType[type].duration += r.duration;
    if (!summary.slowest || r.duration > summary.slowest.duration) {
      summary.slowest = { name: r.name, duration: r.duration, size: r.transferSize || 0 };
    }
  }
  return summary;
}