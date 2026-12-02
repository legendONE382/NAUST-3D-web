import { frameLoop, type Frame } from "./frame";
import { clamp01, overlap, sectionProgress } from "./scrollMath";
import { createTakeoverState, motion, type TakeoverState } from "./store";

export interface SectionSample {
  progress: number;
  rawProgress: number;
  top: number;
  height: number;
  frameHeight: number;
  visible: boolean;
}
interface Options {
  takeover?: boolean;
  continuous?: boolean;
  enter?: boolean;
}
type SectionTask = (sample: SectionSample, frame: Frame, draft: TakeoverState) => void;
interface Section {
  element: HTMLElement;
  task: SectionTask;
  options: Options;
  state: TakeoverState;
  top: number;
  height: number;
  frameHeight: number;
  visible: boolean;
  progress: number;
  dirty: boolean;
}
const sections = new Set<Section>();
const neutral = createTakeoverState();
let unsubscribeRead: (() => void) | undefined;
let unsubscribeUpdate: (() => void) | undefined;

function measure(frame: Frame) {
  for (const item of sections) {
    if (!frame.layoutChanged && !item.dirty) continue;
    const r = item.element.getBoundingClientRect();
    item.top = r.top + window.scrollY;
    item.height = r.height;
    const sticky = item.element.querySelector<HTMLElement>(":scope > .scene-frame");
    item.frameHeight = sticky?.offsetHeight ?? motion.viewportHeight;
    item.dirty = false;
  }
}

function update(frame: Frame) {
  let owner: Section | undefined;
  let best = 0;
  // Sections write isolated drafts. An outgoing section cannot reset the
  // incoming section's camera, regardless of React mount/callback order.
  for (const item of sections) {
    const visiblePixels = overlap(motion.scrollY, motion.viewportHeight, item.top, item.height);
    const visible = visiblePixels > 0;
    const y = motion.smoothY;
    const progress = item.options.enter
      ? clamp01((y + motion.viewportHeight - item.top) / (motion.viewportHeight * 0.75))
      : sectionProgress(y, item.top, item.height, item.frameHeight);
    const rawProgress = sectionProgress(motion.scrollY, item.top, item.height, item.frameHeight);
    if (visible || item.visible) {
      if (item.options.continuous || item.visible !== visible || Math.abs(item.progress - progress) > 0.00001 || frame.layoutChanged) {
        item.task({ progress, rawProgress, top: item.top, height: item.height, frameHeight: item.frameHeight, visible }, frame, item.state);
        const value = progress.toFixed(4);
        if (item.element.dataset.scrollProgress !== value) item.element.dataset.scrollProgress = value;
      }
    }
    item.visible = visible;
    item.progress = progress;
    const activity = Math.max(item.state.active, item.state.camWeight);
    if (item.options.takeover && visible && activity > 0.0001) {
      const score = visiblePixels * (0.25 + activity);
      if (score > best) { best = score; owner = item; }
    }
  }
  motion.composer = owner?.state ?? neutral;
  motion.takeoverId = owner?.element.id ?? null;
}

export function observeSection(element: HTMLElement, task: SectionTask, options: Options = {}) {
  const item: Section = {
    element, task, options, state: createTakeoverState(), top: 0, height: 0,
    frameHeight: 1, visible: false, progress: -1, dirty: true,
  };
  sections.add(item);
  if (sections.size === 1) {
    unsubscribeRead = frameLoop.subscribe(measure, 10);
    unsubscribeUpdate = frameLoop.subscribe(update, 20);
  }
  const observer = new ResizeObserver(() => { item.dirty = true; frameLoop.invalidateLayout(); });
  observer.observe(element);
  frameLoop.invalidateLayout();
  return () => {
    observer.disconnect();
    sections.delete(item);
    if (motion.takeoverId === element.id) {
      motion.composer = neutral;
      motion.takeoverId = null;
    }
    if (!sections.size) { unsubscribeRead?.(); unsubscribeUpdate?.(); }
    frameLoop.invalidateLayout();
  };
}