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
  type ReactNode,
} from 'react';
import { Canvas, useFrame, useLoader, useThree } from '@react-three/fiber';
import { Html, OrbitControls, Stars } from '@react-three/drei';
import {
  Box3,
  Group,
  PerspectiveCamera,
  PMREMGenerator,
  Vector3,
  SRGBColorSpace,
  TextureLoader,
} from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  observatories,
  haloOffset,
  L2_DISTANCE_MKM,
  EARTH_SUN_MKM,
  EARTH_RADIUS_MKM,
  ANNUAL_DISPLAY_SECONDS,
  HALO_ANGULAR_SPEED,
  L2_HANDOFF_DISTANCE_MKM,
  type L2CameraHandoff,
  journeyDistance,
  smooth,
  type ObservatoryId,
} from '@/lib/astro/l2';
import type { ViewCommand } from './space-viewport';
type Props = {
  command: ViewCommand;
  selected: ObservatoryId | null;
  onSelect: (id: ObservatoryId) => void;
  journeyProgress?: number;
  locked?: boolean;
  onReady?: () => void;
  onZoomOut?: (camera: L2CameraHandoff) => void;
  labels: boolean;
  lines: boolean;
};
function EarthSurface({ onReady }: { onReady?: () => void }) {
  const source = useLoader(TextureLoader, '/assets/earth-map.jpg');
  const map = useMemo(() => {
    const t = source.clone();
    t.colorSpace = SRGBColorSpace;
    t.needsUpdate = true;
    return t;
  }, [source]);
  useEffect(() => {
    onReady?.();
    return () => map.dispose();
  }, [map, onReady]);
  return (
    <mesh rotation={[0.12, -1.9, -0.16]}>
      <sphereGeometry args={[EARTH_RADIUS_MKM, 64, 48]} />
      <meshStandardMaterial map={map} roughness={0.92} />
    </mesh>
  );
}
function Spacecraft({
  id,
  onReady,
}: {
  id: ObservatoryId;
  onReady: () => void;
}) {
  const gltf = useLoader(GLTFLoader, observatories[id].model, (loader) => {
    const draco = new DRACOLoader();
    draco.setDecoderPath('/models/draco/');
    loader.setDRACOLoader(draco);
  });
  const { scene, scale, center } = useMemo(() => {
    const scene = gltf.scene.clone(true);
    const bounds = new Box3().setFromObject(scene);
    const size = bounds.getSize(new Vector3());
    return {
      scene,
      center: bounds.getCenter(new Vector3()).negate(),
      scale: 0.16 / Math.max(size.x, size.y, size.z),
    };
  }, [gltf]);
  useEffect(onReady, [onReady]);
  return (
    <group scale={scale} rotation={[0.3, -0.5, 0.15]}>
      <group position={center}>
        <primitive object={scene} dispose={null} />
      </group>
    </group>
  );
}
class AssetBoundary extends Component<
  { children: ReactNode; onError: () => void },
  { failed: boolean }
> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  componentDidCatch() {
    this.props.onError();
  }
  render() {
    return this.state.failed ? (
      <mesh>
        <sphereGeometry args={[0.025, 12, 12]} />
        <meshBasicMaterial color="#d9d9d9" />
      </mesh>
    ) : (
      this.props.children
    );
  }
}
function Observatory({
  id,
  phase,
  labels,
  selected,
  onSelect,
  onStatus,
  attempt,
}: {
  id: ObservatoryId;
  phase: React.RefObject<number>;
  labels: boolean;
  selected: boolean;
  onSelect: Props['onSelect'];
  onStatus: (id: ObservatoryId, status: string) => void;
  attempt: number;
}) {
  const node = useRef<Group>(null);
  const mission = observatories[id];
  useFrame(() => {
    node.current?.position.set(
      L2_DISTANCE_MKM + haloOffset(id, phase.current)[0],
      haloOffset(id, phase.current)[1],
      haloOffset(id, phase.current)[2],
    );
  });
  const ready = useCallback(() => onStatus(id, 'ready'), [id, onStatus]);
  const failed = useCallback(() => onStatus(id, 'error'), [id, onStatus]);
  return (
    <group
      ref={node}
      name={`observatory-${id}`}
      onClick={(event) => {
        event.stopPropagation();
        if (event.delta <= 5) onSelect(id);
      }}
    >
      <AssetBoundary key={attempt} onError={failed}>
        <Suspense
          fallback={
            <mesh>
              <sphereGeometry args={[0.02, 12, 12]} />
              <meshBasicMaterial color={mission.color} />
            </mesh>
          }
        >
          <Spacecraft id={id} onReady={ready} />
        </Suspense>
      </AssetBoundary>
      <mesh>
        <sphereGeometry args={[0.1, 16, 12]} />
        <meshBasicMaterial
          transparent
          opacity={0}
          depthWrite={false}
          colorWrite={false}
        />
      </mesh>
      {labels && (
        <Html position={[0, 0.12, 0]} center zIndexRange={[4, 0]}>
          <button
            className={'l2-object-label ' + (selected ? 'selected' : '')}
            onClick={() => onSelect(id)}
          >
            {mission.shortName}
            {id === 'roman' && <small>Planned</small>}
          </button>
        </Html>
      )}
    </group>
  );
}
function Scene({
  command,
  selected,
  onSelect,
  journeyProgress,
  locked,
  onReady,
  labels,
  lines,
  onZoomOut,
  running,
  attempts,
  onStatus,
}: Props & {
  running: boolean;
  attempts: Record<ObservatoryId, number>;
  onStatus: (id: ObservatoryId, status: string) => void;
}) {
  const frame = useRef<Group>(null);
  const annual = useRef(0),
    phase = useRef(0);
  const controls = useRef<ComponentRef<typeof OrbitControls>>(null);
  const get = useThree((state) => state.get);
  const reduced = useRef(false);
  useEffect(() => {
    const { gl, scene } = get();
    const generator = new PMREMGenerator(gl),
      room = new RoomEnvironment();
    const environment = generator.fromScene(room, 0.04);
    scene.environment = environment.texture;
    room.dispose();
    generator.dispose();
    return () => {
      scene.environment = null;
      environment.dispose();
    };
  }, [get]);
  const wasIntro = useRef(journeyProgress !== undefined);
  const handedOff = useRef(false);
  useEffect(() => {
    const m = window.matchMedia('(prefers-reduced-motion: reduce)');
    const change = () => {
      reduced.current = m.matches;
    };
    change();
    m.addEventListener('change', change);
    return () => m.removeEventListener('change', change);
  }, []);
  useEffect(() => {
    get().gl.domElement.tabIndex = 0;
  }, [get]);
  const haloLines = useMemo(
    () =>
      (['jwst', 'roman'] as const).map((id) => {
        const points = Array.from({ length: 181 }, (_, i) => {
          const [x, y, z] = haloOffset(id, (i / 180) * Math.PI * 2);
          return new Vector3(L2_DISTANCE_MKM + x, y, z);
        });
        return { id, points };
      }),
    [],
  );
  const earthOrbit = useMemo(
    () =>
      Array.from({ length: 256 }, (_, i) => {
        // Concentrate vertices at Earth while keeping a closed solar orbit.
        const u = (i - 128) / 128;
        const t = Math.PI * u * Math.abs(u);
        return new Vector3(
          -EARTH_SUN_MKM + Math.cos(t) * EARTH_SUN_MKM,
          0,
          Math.sin(t) * EARTH_SUN_MKM,
        );
      }),
    [],
  );
  useFrame(({ camera }, dt) => {
    if (
      running &&
      !reduced.current &&
      !locked &&
      (journeyProgress === undefined || journeyProgress === 1)
    ) {
      annual.current =
        (annual.current + (dt * Math.PI * 2) / ANNUAL_DISPLAY_SECONDS) %
        (Math.PI * 2);
      phase.current = (phase.current + dt * HALO_ANGULAR_SPEED) % (Math.PI * 2);
    }
    if (frame.current) frame.current.rotation.y = -annual.current;
    if (
      journeyProgress !== undefined &&
      (journeyProgress < 1 || wasIntro.current)
    ) {
      const late = smooth((journeyProgress - 0.45) / 0.55);
      const x = 0.75 * late;
      camera.position.set(x, 0.65 * late, journeyDistance(journeyProgress));
      camera.lookAt(x, 0, 0);
      if (camera instanceof PerspectiveCamera) {
        camera.fov = 42;
        camera.updateProjectionMatrix();
      }
      controls.current?.target.set(x, 0, 0);
      controls.current?.update();
      wasIntro.current = journeyProgress < 1;
    }
    const control = controls.current;
    if (
      !handedOff.current &&
      onZoomOut &&
      control &&
      !locked &&
      (journeyProgress === undefined || journeyProgress === 1) &&
      camera.position.distanceTo(control.target) >= L2_HANDOFF_DISTANCE_MKM
    ) {
      handedOff.current = true;
      // Remove the close-up's display rotation before transferring the camera.
      const up = new Vector3(0, 1, 0);
      onZoomOut({
        target: control.target
          .clone()
          .applyAxisAngle(up, annual.current)
          .toArray(),
        offset: camera.position
          .clone()
          .sub(control.target)
          .applyAxisAngle(up, annual.current)
          .toArray(),
        phase: phase.current,
        running: running && !reduced.current,
      });
    }
  });
  useEffect(() => {
    const { camera, scene } = get();
    const control = controls.current;
    if (!control) return;
    if (command.type === 'zoom') {
      const offset = camera.position.clone().sub(control.target);
      offset.setLength(
        Math.max(0.05, Math.min(500, offset.length() * (command.factor ?? 1))),
      );
      camera.position.copy(control.target).add(offset);
      control.update();
    } else if (command.type === 'overview') {
      const sun = scene.getObjectByName('l2-sun');
      const p =
        sun?.getWorldPosition(new Vector3()) ??
        new Vector3(-EARTH_SUN_MKM, 0, 0);
      control.target.copy(p).multiplyScalar(0.5);
      camera.position.copy(control.target).add(new Vector3(0, 60, 230));
      control.update();
    } else if (command.type === 'object') {
      control.target.set(0.75, 0, 0);
      camera.position.set(0.75, 0.65, 3.8);
      control.update();
    }
  }, [command, get]);
  useEffect(() => {
    if (!selected) return;
    const { camera, scene } = get();
    const node = scene.getObjectByName(`observatory-${selected}`);
    const control = controls.current;
    if (node && control) {
      scene.updateMatrixWorld(true);
      node.getWorldPosition(control.target);
      camera.position.copy(control.target).add(new Vector3(0, 0.25, 0.9));
      control.update();
    }
  }, [selected, get]);
  return (
    <>
      <ambientLight intensity={0.85} />
      <directionalLight position={[-4, 3, 6]} intensity={2.6} />
      <directionalLight position={[3, -2, -3]} intensity={1} color="#b5dcff" />
      <Stars radius={400} depth={200} count={1800} factor={2} fade speed={0} />
      <Suspense fallback={null}>
        <EarthSurface onReady={onReady} />
      </Suspense>
      {labels && (
        <Html position={[0, 0.06, 0]} center zIndexRange={[3, 0]}>
          <span className="l2-earth-label">Earth</span>
        </Html>
      )}
      <group ref={frame} name="earth-following-l2-frame">
        <mesh name="l2-sun" position={[-EARTH_SUN_MKM, 0, 0]}>
          <sphereGeometry args={[0.6957, 32, 24]} />
          <meshBasicMaterial color="#ffe8b5" />
        </mesh>
        {lines && <LinePath points={earthOrbit} color="#416b78" />}
        {lines &&
          haloLines.map(({ id, points }) => (
            <LinePath
              key={id}
              points={points}
              color={observatories[id].color}
            />
          ))}
        {lines && (
          <LinePath
            points={[new Vector3(-1, 0, 0), new Vector3(2, 0, 0)]}
            color="#344e61"
          />
        )}
        <mesh position={[L2_DISTANCE_MKM, 0, 0]}>
          <sphereGeometry args={[0.0036, 12, 12]} />
          <meshBasicMaterial color="#aab9c7" />
        </mesh>
        {labels && (
          <Html
            position={[L2_DISTANCE_MKM, -0.18, 0]}
            center
            zIndexRange={[2, 0]}
          >
            <span className="l2-earth-label">Lagrange Point 2</span>
          </Html>
        )}
        {labels && (
          <Html position={[-0.7, 0, 0]} center zIndexRange={[2, 0]}>
            <span className="l2-earth-label">
              ← Toward Sun<small>149.6 million km from Earth</small>
            </span>
          </Html>
        )}
        {(['jwst', 'roman'] as const).map((id) => (
          <Observatory
            key={id}
            id={id}
            phase={phase}
            labels={labels}
            selected={selected === id}
            onSelect={onSelect}
            onStatus={onStatus}
            attempt={attempts[id]}
          />
        ))}
      </group>
      <OrbitControls
        ref={controls}
        makeDefault
        target={[0.75, 0, 0]}
        enabled={
          !locked && (journeyProgress === undefined || journeyProgress === 1)
        }
        enableDamping
        minDistance={0.05}
        maxDistance={500}
      />
    </>
  );
}
function LinePath({ points, color }: { points: Vector3[]; color: string }) {
  const geometry = useMemo(() => {
    const positions = new Float32Array(points.flatMap((p) => p.toArray()));
    return positions;
  }, [points]);
  return (
    <lineLoop>
      <bufferGeometry>
        <bufferAttribute attach="attributes-position" args={[geometry, 3]} />
      </bufferGeometry>
      <lineBasicMaterial color={color} transparent opacity={0.55} />
    </lineLoop>
  );
}
export default function L2Viewport(props: Props) {
  const [running, setRunning] = useState(true);
  const [attempts, setAttempts] = useState({ jwst: 0, roman: 0 });
  const [status, setStatus] = useState<Record<ObservatoryId, string>>({
    jwst: 'loading',
    roman: 'loading',
  });
  const onStatus = useCallback(
    (id: ObservatoryId, state: string) =>
      setStatus((old) => ({ ...old, [id]: state })),
    [],
  );
  return (
    <div
      className="l2-viewport"
      aria-label="Earth-relative view of illustrative JWST and planned Roman halo orbits around Sun–Earth L2"
    >
      <Canvas
        className="l2-canvas"
        camera={{
          position: [0.75, 0.65, 3.8],
          fov: 42,
          near: 0.0001,
          far: 1000,
        }}
        dpr={[1, 1.5]}
        gl={{ antialias: true }}
      >
        <Scene
          {...props}
          running={running}
          attempts={attempts}
          onStatus={onStatus}
        />
      </Canvas>
      <div className="l2-simulation-note">
        <strong>Sun–Earth L2 · 1.5 million km beyond Earth</strong>
        <span>
          Earth-following camera · Illustrative halos · Spacecraft enlarged
        </span>
        <span>
          1 year = 15 minutes · Halo cycle ≈ 7.5 minutes · Roman orbit planned
        </span>
        <button
          onClick={() => setRunning((old) => !old)}
          disabled={props.locked}
        >
          {running ? 'Pause orbital motion' : 'Resume orbital motion'}
        </button>
        {(['jwst', 'roman'] as const).map((id) =>
          status[id] === 'loading' ? (
            <output key={id}>
              Loading {observatories[id].shortName} model...
            </output>
          ) : status[id] === 'error' ? (
            <button
              key={id}
              disabled={props.locked}
              onClick={() => {
                useLoader.clear(GLTFLoader, observatories[id].model);
                onStatus(id, 'loading');
                setAttempts((old) => ({ ...old, [id]: old[id] + 1 }));
              }}
            >
              Retry {observatories[id].shortName} model
            </button>
          ) : null,
        )}
      </div>
    </div>
  );
}
export function L2Information({
  selected,
  onSelect,
}: {
  selected: ObservatoryId | null;
  onSelect: (id: ObservatoryId) => void;
}) {
  const mission = selected ? observatories[selected] : null;
  return (
    <div className="l2-information">
      <p className="eyebrow">BEYOND LOW EARTH ORBIT</p>
      <h2>{mission?.name ?? 'Observatories at L2'}</h2>
      <p>
        {mission?.description ??
          'Webb and Roman trace different three-dimensional halo paths around the Sun–Earth L2 region. This region moves around the Sun with Earth, keeping the observatories approximately in step with Earth’s year.'}
      </p>
      <div className="l2-mission-buttons">
        {(['jwst', 'roman'] as const).map((id) => (
          <button
            key={id}
            aria-pressed={selected === id}
            onClick={() => onSelect(id)}
          >
            {observatories[id].shortName}
            <small>{observatories[id].status}</small>
          </button>
        ))}
      </div>
      {mission && (
        <>
          <p className="eyebrow">{mission.status}</p>
          <dl>
            {mission.facts.map(([name, value]) => (
              <div key={name}>
                <dt>{name}</dt>
                <dd>{value}</dd>
              </div>
            ))}
          </dl>
          <a href={mission.source} target="_blank" rel="noreferrer">
            NASA · Mission information ↗
          </a>
          <p>
            {mission.credit}
            {mission.modelSource && (
              <>
                {' '}
                ·{' '}
                <a href={mission.modelSource} target="_blank" rel="noreferrer">
                  Model source
                </a>{' '}
                ·{' '}
                <a
                  href="https://creativecommons.org/licenses/by/4.0/"
                  target="_blank"
                  rel="noreferrer"
                >
                  License
                </a>
              </>
            )}
          </p>
        </>
      )}
      <h3>Reading the scene</h3>
      <p>
        Halo loops extend above and below Earth’s orbital plane. They are not
        fixed points or simple Earth orbits. Paths, phases, and animation speed
        here are illustrative—not telemetry or a flight-dynamics prediction.
      </p>
      <p>
        Earth–Sun and Earth–L2 distances share one scale. Spacecraft sizes are
        exaggerated for visibility. JWST’s distance from L2 and a spacecraft’s
        distance from Earth are different measurements.
      </p>
    </div>
  );
}
