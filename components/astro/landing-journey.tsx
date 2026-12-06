'use client';
import {
  createContext,
  lazy,
  Suspense,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { smooth } from '@/lib/astro/l2';
const Explorer = lazy(() => import('./explorer'));
const JourneyContext = createContext({ progress: 0, locked: false });
export const useLandingJourney = () => useContext(JourneyContext);
export default function LandingJourney({ children }: { children: ReactNode }) {
  const [progress, setProgress] = useState(0);
  const [engaged, setEngaged] = useState(false);
  const current = useRef(0),
    destination = useRef(0),
    ready = useRef(false);
  const root = useRef<HTMLDivElement>(null);
  const locked = progress > 0 && progress < 1;
  const zoomTo = useCallback((value: number) => {
    destination.current = Math.max(0, Math.min(1, value));
    if (destination.current > 0) {
      setEngaged(true);
      window.scrollTo({ top: 0 });
    }
  }, []);
  const onReady = useCallback(() => {
    ready.current = true;
  }, []);
  useEffect(() => {
    let raf = 0,
      last = performance.now();
    const tick = (now: number) => {
      const dt = Math.min((now - last) / 1000, 0.05);
      last = now;
      const goal = !ready.current
        ? Math.min(destination.current, 0.16)
        : destination.current;
      const step =
        dt /
        (window.matchMedia('(prefers-reduced-motion: reduce)').matches
          ? 0.12
          : 1.8);
      const next =
        current.current +
        Math.sign(goal - current.current) *
          Math.min(step, Math.abs(goal - current.current));
      if (next !== current.current) {
        current.current = next;
        setProgress(next);
        if (next === 0) {
          setEngaged(false);
          ready.current = false;
        }
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    const editable = (target: EventTarget | null) =>
      target instanceof HTMLElement &&
      !!target.closest(
        'input,textarea,select,[contenteditable="true"],[role="dialog"],dialog',
      );
    const wheel = (event: WheelEvent) => {
      if (
        !event.ctrlKey ||
        editable(event.target) ||
        document.querySelector('dialog[open]')
      )
        return;
      if (
        current.current === 0 &&
        !(event.target instanceof Element && event.target.closest('.hero'))
      )
        return;
      event.preventDefault();
      event.stopImmediatePropagation();
      const delta =
        event.deltaY *
        (event.deltaMode === 1
          ? 16
          : event.deltaMode === 2
            ? window.innerHeight
            : 1);
      zoomTo(
        destination.current + Math.max(-0.25, Math.min(0.25, delta * 0.0025)),
      );
    };
    const key = (event: KeyboardEvent) => {
      if (editable(event.target) || document.querySelector('dialog[open]'))
        return;
      if (current.current === 0 && window.scrollY > window.innerHeight * 0.7)
        return;
      if (!['-', '+', '=', 'Escape'].includes(event.key)) return;
      if (event.key === 'Escape' && current.current === 0) return;
      // In settled Explorer, +/- on its focused canvas retain normal camera zoom.
      if (
        current.current === 1 &&
        event.target instanceof HTMLCanvasElement &&
        event.key !== 'Escape'
      )
        return;
      event.preventDefault();
      event.stopImmediatePropagation();
      zoomTo(event.key === '-' ? 1 : 0);
    };
    const click = (event: MouseEvent) => {
      const el =
        event.target instanceof Element ? event.target.closest('a') : null;
      if (
        !el ||
        !root.current?.contains(el) ||
        event.ctrlKey ||
        event.metaKey ||
        event.shiftKey ||
        event.altKey ||
        event.button !== 0
      )
        return;
      const href = el.getAttribute('href');
      if (
        (href === '/explore' && current.current === 0) ||
        (href === '/' && current.current === 1)
      ) {
        event.preventDefault();
        zoomTo(href === '/' ? 0 : 1);
      }
    };
    window.addEventListener('wheel', wheel, { passive: false, capture: true });
    window.addEventListener('keydown', key, true);
    window.addEventListener('click', click, true);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('wheel', wheel, true);
      window.removeEventListener('keydown', key, true);
      window.removeEventListener('click', click, true);
    };
  }, [zoomTo]);
  const awayFromLanding = progress > 0;
  useEffect(() => {
    if (!awayFromLanding) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = previous;
    };
  }, [awayFromLanding]);
  const fade = smooth((progress - 0.18) / 0.3);
  return (
    <JourneyContext.Provider value={{ progress, locked }}>
      <div ref={root} className="landing-journey-root" data-zooming={locked}>
        <div
          className="journey-landing"
          inert={progress > 0}
          aria-hidden={progress === 1}
          style={{
            opacity: 1 - fade,
            visibility: progress === 1 ? 'hidden' : 'visible',
          }}
        >
          {children}
        </div>
        {engaged && (
          <div
            className="journey-explorer"
            inert={progress !== 1}
            aria-hidden={progress === 0}
            style={{
              opacity: fade,
              visibility: progress === 0 ? 'hidden' : 'visible',
            }}
          >
            <Suspense
              fallback={
                <output className="journey-loading">Preparing Explorer…</output>
              }
            >
              <Explorer journey={{ progress, locked, onReady }} />
            </Suspense>
          </div>
        )}
        <div
          className="journey-zoom"
          aria-label="Landing and Explorer zoom controls"
        >
          <button
            disabled={locked || progress === 0}
            aria-label="Zoom to landing page"
            onClick={() => zoomTo(0)}
          >
            +
          </button>
          <button
            disabled={locked || progress === 1}
            aria-label="Zoom out to Explorer"
            onClick={() => zoomTo(1)}
          >
            −
          </button>
          <span>
            {locked
              ? 'Zooming · Ctrl + scroll to adjust · Esc to return'
              : progress === 1
                ? 'Ctrl + scroll in to return to Earth'
                : 'Ctrl + scroll or − to explore L2'}
          </span>
        </div>
        <output className="journey-announcement" aria-live="polite">
          {progress === 1
            ? 'Explorer ready. L2 observatories view.'
            : progress === 0
              ? 'Landing page.'
              : 'Zoom transition. Other controls are disabled.'}
        </output>
      </div>
    </JourneyContext.Provider>
  );
}
