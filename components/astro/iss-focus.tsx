'use client';

import {
  Component,
  Suspense,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ComponentRef,
  type RefObject,
  type ReactNode,
} from 'react';
import { createPortal } from 'react-dom';
import Image from 'next/image';
import { Canvas, useFrame, useLoader, useThree } from '@react-three/fiber';
import { OrbitControls } from '@react-three/drei';
import { Box3, Group, Mesh, Vector3 } from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';

import { inspectionTargets, type InspectionTarget } from './inspection-targets';

function DetailedSpacecraft({
  modelUrl,
  verticalOffset,
  onReady,
  interacting,
}: {
  modelUrl: string;
  verticalOffset: number;
  onReady: () => void;
  interacting: RefObject<boolean>;
}) {
  const renderer = useThree((state) => state.gl);
  const gltf = useLoader(GLTFLoader, modelUrl, (loader) =>
    loader.setMeshoptDecoder(MeshoptDecoder),
  );
  const rotation = useRef<Group>(null);
  const reduce = useRef(false);
  const { scene, center, scale } = useMemo(() => {
    const scene = gltf.scene.clone(true);
    const bounds = new Box3().setFromObject(scene);
    const size = bounds.getSize(new Vector3());
    return {
      scene,
      center: bounds.getCenter(new Vector3()).negate(),
      scale: 3.8 / Math.max(size.x, size.y, size.z),
    };
  }, [gltf]);
  useEffect(() => {
    // Preserve fine panel lines when a textured surface is viewed at an angle.
    const anisotropy = renderer.capabilities.getMaxAnisotropy();
    scene.traverse((object) => {
      if (!(object instanceof Mesh)) return;
      for (const material of Array.isArray(object.material)
        ? object.material
        : [object.material]) {
        for (const key of [
          'map',
          'normalMap',
          'roughnessMap',
          'metalnessMap',
          'aoMap',
        ] as const) {
          const texture = material[key];
          if (texture) {
            texture.anisotropy = anisotropy;
            texture.needsUpdate = true;
          }
        }
      }
    });
  }, [scene, renderer]);
  useEffect(() => {
    const media = window.matchMedia('(prefers-reduced-motion: reduce)');
    const update = () => {
      reduce.current = media.matches;
    };
    update();
    media.addEventListener('change', update);
    onReady();
    return () => media.removeEventListener('change', update);
  }, [onReady]);
  useFrame((_, dt) => {
    if (rotation.current && !reduce.current && !interacting.current)
      rotation.current.rotation.y += dt * 0.12;
  });
  return (
    <group
      ref={rotation}
      position={[0, verticalOffset, 0]}
      rotation={[0.35, -0.4, -0.2]}
    >
      <group scale={scale}>
        <group position={center}>
          <primitive object={scene} dispose={null} />
        </group>
      </group>
    </group>
  );
}

class ModelBoundary extends Component<
  { children: ReactNode; modelUrl: string; onRetry: () => void },
  { failed: boolean }
> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  render() {
    return this.state.failed ? (
      <div className="iss-focus-status" role="alert">
        <p>The detailed model could not load.</p>
        <button
          className="iss-model-retry"
          onClick={() => {
            useLoader.clear(GLTFLoader, this.props.modelUrl);
            this.props.onRetry();
            this.setState({ failed: false });
          }}
        >
          Retry model
        </button>
      </div>
    ) : (
      this.props.children
    );
  }
}

export default function ISSFocus({
  selected,
  onSelect,
  onModelRetry,
  onClose,
}: {
  selected: InspectionTarget;
  onSelect: (target: InspectionTarget) => void;
  onModelRetry: () => void;
  onClose: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const target = inspectionTargets[selected];
  const alternativeId = selected === 'iss' ? 'hubble' : 'iss';
  const alternative = inspectionTargets[alternativeId];
  const [loaded, setLoaded] = useState(false);
  const onModelReady = useCallback(() => setLoaded(true), []);
  const controls = useRef<ComponentRef<typeof OrbitControls>>(null);
  const interacting = useRef(false);
  useEffect(() => {
    const previous = document.activeElement;
    const overflow = document.body.style.overflow;
    dialog.current?.showModal();
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = overflow;
      const target =
        previous instanceof HTMLElement && previous !== document.body
          ? previous
          : document.querySelector<HTMLButtonElement>('.iss-inspect-trigger');
      target?.focus({ preventScroll: true });
    };
  }, []);
  useEffect(() => {
    const modal = dialog.current;
    if (!modal) return;
    let pressedBackdrop = false;
    const outside = (event: MouseEvent) => {
      const bounds = modal.getBoundingClientRect();
      return (
        event.target === modal &&
        (event.clientX < bounds.left ||
          event.clientX > bounds.right ||
          event.clientY < bounds.top ||
          event.clientY > bounds.bottom)
      );
    };
    const start = (event: PointerEvent) => {
      pressedBackdrop = outside(event);
    };
    const cancel = () => {
      pressedBackdrop = false;
    };
    const click = (event: MouseEvent) => {
      // A drag that starts inside the model must not dismiss the dialog.
      const startedOutside = pressedBackdrop;
      pressedBackdrop = false;
      if (startedOutside && outside(event)) modal.close();
    };
    modal.addEventListener('pointerdown', start);
    modal.addEventListener('pointercancel', cancel);
    modal.addEventListener('click', click);
    return () => {
      modal.removeEventListener('pointerdown', start);
      modal.removeEventListener('pointercancel', cancel);
      modal.removeEventListener('click', click);
    };
  }, []);
  return createPortal(
    <dialog
      ref={dialog}
      className="iss-focus"
      aria-labelledby="iss-focus-title"
      aria-describedby="iss-focus-summary"
      onClose={onClose}
      onKeyDown={(event) => {
        if (event.key !== 'Tab') return;
        const focusable = [
          ...event.currentTarget.querySelectorAll<HTMLElement>(
            'button:not([disabled]), a[href], [tabindex]:not([tabindex="-1"])',
          ),
        ].filter((element) => element.getClientRects().length > 0);
        const first = focusable[0];
        const last = focusable[focusable.length - 1];
        if (event.shiftKey && document.activeElement === first) {
          event.preventDefault();
          last?.focus();
        } else if (!event.shiftKey && document.activeElement === last) {
          event.preventDefault();
          first?.focus();
        }
      }}
    >
      <button
        className="iss-focus-close"
        aria-label="Close spacecraft focus"
        onClick={() => dialog.current?.close()}
      >
        ✕
      </button>
      <div className="iss-focus-layout">
        <div className="iss-focus-visual">
          <p className="eyebrow">01 / STRUCTURE STUDY</p>
          <figure
            className="iss-focus-canvas"
            aria-label={`Detailed 3D ${target.name}. Drag to rotate; scroll or pinch to zoom.`}
          >
            <ModelBoundary
              key={selected}
              modelUrl={target.modelUrl}
              onRetry={onModelRetry}
            >
              {!loaded && (
                <output className="iss-focus-status" aria-live="polite">
                  Loading detailed model…
                </output>
              )}
              <Canvas
                dpr={[1, 2.5]}
                camera={{ position: [0, 0, 7], fov: 40 }}
                gl={{ alpha: true, antialias: true }}
              >
                <ambientLight intensity={0.9} />
                <directionalLight position={[-3, 4, 6]} intensity={2.8} />
                <directionalLight
                  position={[4, -1, -3]}
                  intensity={1.5}
                  color="#a9dfff"
                />
                <Suspense fallback={null}>
                  <DetailedSpacecraft
                    modelUrl={target.modelUrl}
                    verticalOffset={selected === 'hubble' ? 0.35 : 0}
                    onReady={onModelReady}
                    interacting={interacting}
                  />
                </Suspense>
                <OrbitControls
                  ref={controls}
                  makeDefault
                  enablePan={false}
                  enableDamping
                  dampingFactor={0.08}
                  rotateSpeed={0.65}
                  zoomSpeed={0.7}
                  minDistance={2.5}
                  maxDistance={14}
                  onStart={() => {
                    interacting.current = true;
                  }}
                  onEnd={() => {
                    interacting.current = false;
                  }}
                />
              </Canvas>
            </ModelBoundary>
            <div
              className="iss-view-controls"
              aria-label={`${target.shortName} view controls`}
            >
              <button
                disabled={!loaded}
                aria-label="Zoom in"
                onClick={() => {
                  controls.current?.dollyIn(0.8);
                  controls.current?.update();
                }}
              >
                +
              </button>
              <button
                disabled={!loaded}
                aria-label="Zoom out"
                onClick={() => {
                  controls.current?.dollyOut(0.8);
                  controls.current?.update();
                }}
              >
                −
              </button>
              <button
                disabled={!loaded}
                onClick={() => controls.current?.reset()}
              >
                Reset view
              </button>
            </div>
          </figure>
          <p className="iss-focus-credit">
            Drag to rotate · Scroll or pinch to zoom · {target.credit}
          </p>
        </div>
        <section className="iss-focus-info">
          <p className="eyebrow">{target.eyebrow}</p>
          <h2 id="iss-focus-title" aria-live="polite">
            {target.name}
          </h2>
          <p id="iss-focus-summary">{target.summary}</p>
          <button
            className="spacecraft-switch"
            aria-label={`Switch to ${alternative.name}`}
            onClick={() => {
              setLoaded(false);
              interacting.current = false;
              onSelect(alternativeId);
            }}
          >
            <Image src={alternative.thumbnail} alt="" width={96} height={72} />
            <span>
              <strong>{alternative.name}</strong>
              <span>View 3D model →</span>
            </span>
          </button>
          <dl className="iss-focus-stats">
            <div>
              <dt>Approximate real-life velocity</dt>
              <dd>
                {target.speed} <small>km/s</small>
              </dd>
              <dd className="iss-speed-note">{target.speedNote}</dd>
            </div>
            <div>
              <dt>Typical altitude</dt>
              <dd>
                {target.altitude} <small>km</small>
              </dd>
            </div>
            <div>
              <dt>Orbital period</dt>
              <dd>
                {target.period} <small>minutes</small>
              </dd>
            </div>
            <div>
              <dt>Orbital inclination</dt>
              <dd>
                {target.inclination}
                <small>°</small>
              </dd>
            </div>
          </dl>
          <h3>A few things to know</h3>
          <ul>
            {target.facts.map((fact) => (
              <li key={fact}>{fact}</li>
            ))}
          </ul>
          <p className="iss-focus-note">{target.note}</p>
          <a href={target.source} target="_blank" rel="noreferrer">
            {target.sourceLabel} ↗
          </a>
          {selected === 'hubble' && (
            <p className="iss-model-attribution">
              Model:{' '}
              <a
                href="https://sketchfab.com/3d-models/hubble-space-telescope-e22236fab9634c959c0525c7ab9c83d7"
                target="_blank"
                rel="noreferrer"
              >
                Hubble space telescope by Cybertron B-127
              </a>
              {' · '}
              <a
                href="https://creativecommons.org/licenses/by/4.0/"
                target="_blank"
                rel="noreferrer"
              >
                CC BY 4.0
              </a>
            </p>
          )}
        </section>
      </div>
    </dialog>,
    document.body,
  );
}
