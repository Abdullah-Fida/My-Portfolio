/** Mutable state shared between the DOM and the 3D world, read every frame without re-rendering React. */
export const scene = {
  velocity: 0, // raw scroll velocity from Lenis
  smoothVelocity: 0,
  pointerX: 0, // -1 … 1
  pointerY: 0,
  hovered: null as string | null, // project card under the pointer
  caseScreen: 0, // which screen set the case-study devices show
  revealed: false, // set when the page reveals; 3D intros start from this moment
};

type Listener<T> = (value: T) => void;
function channel<T>() {
  const set = new Set<Listener<T>>();
  return {
    emit: (v: T) => set.forEach(fn => fn(v)),
    on: (fn: Listener<T>) => { set.add(fn); return () => { set.delete(fn); }; },
  };
}

/** Index into heroProjects of the project currently on the hero devices. */
const heroChannel = channel<number>();
export const setHeroIndex = heroChannel.emit;
export const onHeroIndex = heroChannel.on;
