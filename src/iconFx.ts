import type React from 'react';

/** Live interaction state for each 3D icon, read every frame by the 3D layer. */
export type IconFx = {
  over: boolean;     // pointer is over the icon's slot
  px: number;        // pointer position within the slot, -1 … 1
  py: number;
  kick: number;      // bumped on every click; the 3D layer plays a spin + hop for each new value
  dragging: boolean;
  dragX: number;     // accumulated drag, in pixels
  dragY: number;
};

export const iconFx: Record<string, IconFx> = {};
export const fxFor = (id: string) => (iconFx[id] ??= { over: false, px: 0, py: 0, kick: 0, dragging: false, dragX: 0, dragY: 0 });

/** Pointer handlers for an icon's DOM slot: hover to lift and look at the cursor, click to spin, drag to turn it. */
export function iconHandlers(id: string) {
  const fx = fxFor(id);
  const locate = (e: React.PointerEvent<HTMLElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    fx.px = ((e.clientX - r.left) / r.width) * 2 - 1;
    fx.py = ((e.clientY - r.top) / r.height) * 2 - 1;
  };
  return {
    onPointerEnter: (e: React.PointerEvent<HTMLElement>) => { fx.over = true; locate(e); },
    onPointerMove: locate,
    onPointerLeave: () => { if (!fx.dragging) { fx.over = false; fx.px = fx.py = 0; } },
    onPointerDown: (e: React.PointerEvent<HTMLElement>) => {
      const el = e.currentTarget;
      const startX = e.clientX, startY = e.clientY;
      let lastX = startX, lastY = startY, moved = false;
      fx.dragging = true;
      el.setPointerCapture?.(e.pointerId);
      el.classList.add('is-grabbing');
      const move = (ev: PointerEvent) => {
        fx.dragX += ev.clientX - lastX; fx.dragY += ev.clientY - lastY;
        lastX = ev.clientX; lastY = ev.clientY;
        if (Math.hypot(ev.clientX - startX, ev.clientY - startY) > 5) moved = true;
      };
      const up = () => {
        fx.dragging = false;
        el.classList.remove('is-grabbing');
        if (!moved) fx.kick++; // a click, not a drag
        el.removeEventListener('pointermove', move);
        el.removeEventListener('pointerup', up);
        el.removeEventListener('pointercancel', up);
      };
      el.addEventListener('pointermove', move);
      el.addEventListener('pointerup', up);
      el.addEventListener('pointercancel', up);
    },
  };
}
