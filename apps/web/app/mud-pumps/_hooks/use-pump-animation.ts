import { useEffect, useRef, useState } from "react";
import { phase } from "../_lib/motion";

export function usePumpAnimation(enabled: boolean, stroke: number) {
  const svg = useRef<SVGSVGElement>(null);
  const angle = useRef(Math.PI / 6);
  const [playing, play] = useState(false);
  const [reduced, setReduced] = useState(false);
  const redraw = useRef<() => void>(() => {});
  const running = playing && enabled && !reduced;
  useEffect(() => {
    const media = matchMedia("(prefers-reduced-motion: reduce)");
    function sync() {
      setReduced(media.matches);
      if (media.matches) play(false);
    }
    sync();
    media.addEventListener("change", sync);
    return () => media.removeEventListener("change", sync);
  }, []);
  useEffect(() => {
    if (!enabled) play(false);
  }, [enabled]);
  useEffect(() => {
    const root = svg.current;
    if (!root) return;
    const cylinders = Array.from(
      root.querySelectorAll("[data-cylinder]"),
      (node) => ({
        piston: node.querySelector("[data-piston]"),
        fluid: node.querySelector("[data-fluid]"),
        intake: node.querySelector("[data-intake]"),
        outlet: node.querySelector("[data-outlet]"),
      }),
    );
    function draw() {
      cylinders.forEach((c, i) => {
        const state = phase(angle.current, i);
        const y = 18 + state.fraction * stroke;
        c.piston?.setAttribute("transform", `translate(0 ${y})`);
        c.fluid?.setAttribute("height", String(y));
        c.intake?.setAttribute("opacity", running && state.suction ? "1" : "0");
        c.outlet?.setAttribute(
          "opacity",
          running && !state.suction ? "1" : "0",
        );
      });
    }
    redraw.current = draw;
    draw();
    if (!running) return;
    let frame = 0,
      last = 0,
      visible = false;
    function tick(now: number) {
      if (last)
        angle.current =
          (angle.current + ((now - last) * Math.PI) / 1500) % (2 * Math.PI);
      last = now;
      draw();
      frame = requestAnimationFrame(tick);
    }
    function sync() {
      cancelAnimationFrame(frame);
      last = 0;
      if (visible && !document.hidden) frame = requestAnimationFrame(tick);
    }
    const observer = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      sync();
    });
    observer.observe(root);
    document.addEventListener("visibilitychange", sync);
    return () => {
      observer.disconnect();
      cancelAnimationFrame(frame);
      document.removeEventListener("visibilitychange", sync);
    };
  }, [running, stroke]);
  function reset() {
    play(false);
    angle.current = Math.PI / 6;
    redraw.current();
  }
  return { svg, reset, running, reduced, toggle: () => play(!running) };
}
