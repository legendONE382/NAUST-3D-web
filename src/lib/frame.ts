export interface Frame {
  now: number;
  time: number;
  dt: number;
  layoutChanged: boolean;
}

type FrameTask = (frame: Frame) => void;

/** Read layout, update state, present UI, then draw WebGL. One clock for the page. */
class FrameLoop {
  private tasks = new Map<FrameTask, number>();
  private ordered: FrameTask[] = [];
  private raf = 0;
  private last = 0;
  private dirty = true;
  private observer: ResizeObserver | null = null;

  subscribe(task: FrameTask, priority = 30) {
    this.tasks.set(task, priority);
    this.ordered = [...this.tasks].sort((a, b) => a[1] - b[1]).map(([fn]) => fn);
    if (this.tasks.size === 1) this.start();
    return () => {
      this.tasks.delete(task);
      this.ordered = [...this.tasks].sort((a, b) => a[1] - b[1]).map(([fn]) => fn);
      if (this.tasks.size === 0) this.stop();
    };
  }

  invalidateLayout = () => { this.dirty = true; };

  private visibility = () => {
    cancelAnimationFrame(this.raf);
    this.raf = 0;
    this.last = 0;
    if (!document.hidden && this.tasks.size) {
      this.dirty = true;
      this.raf = requestAnimationFrame(this.tick);
    }
  };

  private start() {
    this.last = 0;
    this.dirty = true;
    document.addEventListener("visibilitychange", this.visibility);
    window.addEventListener("resize", this.invalidateLayout, { passive: true });
    document.fonts?.addEventListener("loadingdone", this.invalidateLayout);
    this.observer = new ResizeObserver(this.invalidateLayout);
    this.observer.observe(document.body);
    if (!document.hidden) this.raf = requestAnimationFrame(this.tick);
  }

  private tick = (now: number) => {
    this.raf = 0;
    if (document.hidden || !this.tasks.size) return;
    // A 50ms dt clamp created seconds of camera lag on slower GPUs.
    const dt = this.last ? Math.max(0, (now - this.last) / 1000) : 1 / 60;
    this.last = now;
    const frame = { now, time: now / 1000, dt, layoutChanged: this.dirty };
    this.dirty = false;
    for (const task of this.ordered) task(frame);
    this.raf = requestAnimationFrame(this.tick);
  };

  private stop() {
    cancelAnimationFrame(this.raf);
    this.raf = 0;
    this.last = 0;
    document.removeEventListener("visibilitychange", this.visibility);
    window.removeEventListener("resize", this.invalidateLayout);
    document.fonts?.removeEventListener("loadingdone", this.invalidateLayout);
    this.observer?.disconnect();
    this.observer = null;
  }
}

export const frameLoop = new FrameLoop();