/** Mutable state shared between the DOM and the 3D world, read every frame without re-rendering React. */
export const scene = {
  velocity: 0, // raw scroll velocity from Lenis
  smoothVelocity: 0,
  pointerX: 0, // -1 … 1
  pointerY: 0,
  hovered: null as string | null, // project card or icon slot under the pointer
  caseScreen: 0, // which screen set the case-study devices show
  revealed: false, // set when the page reveals; 3D intros start from this moment
  // Hero ring
  ringRotation: 0,
  ringTarget: 0,
  dragging: false,
  dragDelta: 0,
  nudge: 0, // -1 / +1 from the prev/next buttons
  ringHover: false,
};

type Listener<T> = (value: T) => void;
function channel<T>() {
  const set = new Set<Listener<T>>();
  return {
    emit: (v: T) => set.forEach(fn => fn(v)),
    on: (fn: Listener<T>) => { set.add(fn); return () => { set.delete(fn); }; },
  };
}

/** Index into heroPanels of the screen at the front of the ring. */
const focus = channel<number>();
export const setRingFocus = focus.emit;
export const onRingFocus = focus.on;

/** Label of the ring screen under the pointer (null when none). */
const hover = channel<string | null>();
export const setRingHover = hover.emit;
export const onRingHover = hover.on;
