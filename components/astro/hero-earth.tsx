'use client';
import {
  Component,
  type ReactNode,
  Suspense,
  lazy,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from 'react';
import {
  Canvas,
  useFrame,
  useLoader,
  type ThreeEvent,
} from '@react-three/fiber';
import * as THREE from 'three';
import { equatorial, starColor, type SkyFeature } from '@/lib/astro/data';
import HeroISS from './hero-iss';
import { useLandingJourney } from './landing-journey';
import { journeyDistance, EARTH_RADIUS_MKM, smooth } from '@/lib/astro/l2';
import { inspectionTargets, type InspectionTarget } from './inspection-targets';
const ISSFocus = lazy(() => import('./iss-focus'));
// An asset failure must not take down Earth or the inspection/retry controls.
class OrbitModelBoundary extends Component<
  { children: ReactNode },
  { failed: boolean }
> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  render() {
    return this.state.failed ? null : this.props.children;
  }
}
function Earth({
  selected,
  modelAttempt,
  onInspect,
}: {
  selected: InspectionTarget;
  modelAttempt: number;
  onInspect: () => void;
}) {
  const { progress } = useLandingJourney();
  const globe = useRef<THREE.Group>(null);
  // Track only user rotation and its momentum; idle spin stays independent.
  const dragRotation = useRef(new THREE.Euler());
  const drag = useRef<{
    id: number;
    x: number;
    y: number;
    time: number;
  } | null>(null);
  // Angular velocity in radians/second; damping is independent of frame rate.
  const velocity = useRef(new THREE.Vector2());
  const dragSensitivity = 0.004;
  const damping = 1.8;
  const stopDrag = (event: ThreeEvent<PointerEvent>) => {
    if (drag.current?.id !== event.pointerId) return;
    // A pause before release dissipates the last flick instead of replaying it.
    velocity.current.multiplyScalar(
      Math.exp(-Math.max(0, event.timeStamp - drag.current.time) / 80),
    );
    if (event.type === 'pointercancel' || reduce.current)
      velocity.current.set(0, 0);
    drag.current = null;
    (event.target as Element).releasePointerCapture(event.pointerId);
  };
  const sourceMap = useLoader(THREE.TextureLoader, '/assets/earth-map.jpg');
  const map = useMemo(() => {
    const texture = sourceMap.clone();
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.anisotropy = 8;
    texture.needsUpdate = true;
    return texture;
  }, [sourceMap]);
  useEffect(() => () => map.dispose(), [map]);
  const reduce = useRef(false);
  useEffect(() => {
    reduce.current = window.matchMedia(
      '(prefers-reduced-motion: reduce)',
    ).matches;
  }, []);
  useFrame((_, dt) => {
    if (!globe.current || drag.current || reduce.current) return;
    const elapsed = Math.min(dt, 0.05);
    const decay = Math.exp(-damping * elapsed);
    // Integrate exponential friction exactly, retaining the gentle idle rotation.
    const dx = (velocity.current.x * (1 - decay)) / damping;
    const dy = (velocity.current.y * (1 - decay)) / damping;
    globe.current.rotation.x += dx;
    globe.current.rotation.y += dy + elapsed * 0.021;
    dragRotation.current.x += dx;
    dragRotation.current.y += dy;
    velocity.current.multiplyScalar(decay);
  });
  return (
    <group
      position={[
        1.85 * (1 - smooth(progress / 0.18)),
        -0.18 * (1 - smooth(progress / 0.18)),
        0,
      ]}
      rotation={[0.05, 0, -0.16]}
    >
      <group ref={globe} rotation={[0, -1.9, 0]}>
        <mesh
          onPointerDown={(event) => {
            if (event.button !== 0 || drag.current) return;
            event.stopPropagation();
            velocity.current.set(0, 0);
            drag.current = {
              id: event.pointerId,
              x: event.clientX,
              y: event.clientY,
              time: event.timeStamp,
            };
            (event.target as Element).setPointerCapture(event.pointerId);
          }}
          onPointerMove={(event) => {
            const previous = drag.current;
            if (!previous || previous.id !== event.pointerId || !globe.current)
              return;
            event.stopPropagation();
            const dx = (event.clientX - previous.x) * dragSensitivity;
            const dy = (event.clientY - previous.y) * dragSensitivity;
            const elapsed = Math.max(
              1 / 240,
              (event.timeStamp - previous.time) / 1000,
            );
            globe.current.rotation.y += dx;
            globe.current.rotation.x += dy;
            dragRotation.current.y += dx;
            dragRotation.current.x += dy;
            // Smooth noisy pointer samples and cap accidental extreme flicks.
            velocity.current.lerp(
              new THREE.Vector2(dy / elapsed, dx / elapsed).clampLength(0, 4),
              1 - Math.exp(-elapsed / 0.035),
            );
            previous.x = event.clientX;
            previous.y = event.clientY;
            previous.time = event.timeStamp;
          }}
          onPointerUp={stopDrag}
          onPointerCancel={stopDrag}
          onLostPointerCapture={() => {
            if (drag.current) velocity.current.set(0, 0);
            drag.current = null;
          }}
        >
          <sphereGeometry args={[2.42, 96, 64]} />
          <meshStandardMaterial map={map} roughness={0.92} metalness={0.03} />
        </mesh>
      </group>
      <mesh>
        <sphereGeometry args={[2.465, 96, 64]} />
        <shaderMaterial
          transparent
          depthWrite={false}
          side={THREE.BackSide}
          blending={THREE.AdditiveBlending}
          vertexShader={`varying vec3 n;varying vec3 eye;void main(){n=normalize(normalMatrix*normal);vec4 mv=modelViewMatrix*vec4(position,1.);eye=normalize(-mv.xyz);gl_Position=projectionMatrix*mv;}`}
          fragmentShader={`varying vec3 n;varying vec3 eye;void main(){float f=pow(1.-abs(dot(normalize(n),normalize(eye))),3.);gl_FragColor=vec4(.14,.43,.95,f*.85);}`}
        />
      </mesh>
      <mesh>
        <sphereGeometry args={[2.52, 64, 40]} />
        <shaderMaterial
          transparent
          depthWrite={false}
          side={THREE.BackSide}
          blending={THREE.AdditiveBlending}
          vertexShader={`varying vec3 n;varying vec3 eye;void main(){n=normalize(normalMatrix*normal);vec4 mv=modelViewMatrix*vec4(position,1.);eye=normalize(-mv.xyz);gl_Position=projectionMatrix*mv;}`}
          fragmentShader={`varying vec3 n;varying vec3 eye;void main(){float f=pow(1.-abs(dot(normalize(n),normalize(eye))),5.);gl_FragColor=vec4(.1,.3,.8,f*.12);}`}
        />
      </mesh>
      <OrbitModelBoundary key={`${selected}-${modelAttempt}`}>
        <Suspense fallback={null}>
          <HeroISS
            selected={selected}
            dragRotation={dragRotation}
            onInspect={onInspect}
          />
        </Suspense>
      </OrbitModelBoundary>
    </group>
  );
}
function RealStars({ stars }: { stars: SkyFeature[] }) {
  const geometry = useMemo(() => {
    const g = new THREE.BufferGeometry(),
      positions: number[] = [],
      colors: number[] = [],
      sizes: number[] = [];
    for (const s of stars) {
      positions.push(...equatorial(...s.geometry.coordinates, 90));
      const c = new THREE.Color(starColor(Number(s.properties.bv)));
      colors.push(c.r, c.g, c.b);
      sizes.push(Math.max(0.75, 3.5 * Math.pow(10, -0.12 * s.properties.mag)));
    }
    g.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    g.setAttribute('size', new THREE.Float32BufferAttribute(sizes, 1));
    return g;
  }, [stars]);
  useEffect(() => () => geometry.dispose(), [geometry]);
  return (
    <points geometry={geometry}>
      <shaderMaterial
        transparent
        depthWrite={false}
        blending={THREE.AdditiveBlending}
        vertexShader={`attribute float size;attribute vec3 color;varying vec3 col;void main(){col=color;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);gl_PointSize=size*1.5;}`}
        fragmentShader={`varying vec3 col;void main(){float r=length(gl_PointCoord-.5)*2.;if(r>1.)discard;gl_FragColor=vec4(col,exp(-r*r*4.)*.65);}`}
      />
    </points>
  );
}
function JourneyCamera() {
  const { progress } = useLandingJourney();
  useFrame(({ camera }) => {
    camera.position.z = (journeyDistance(progress) * 2.42) / EARTH_RADIUS_MKM;
    camera.updateMatrixWorld();
  });
  return null;
}
const subscribeToHydration = () => () => {};
export default function HeroEarth() {
  const { progress } = useLandingJourney();
  const ready = useSyncExternalStore(
    subscribeToHydration,
    () => true,
    () => false,
  );
  const [stars, setStars] = useState<SkyFeature[]>([]);
  const [focusOpen, setFocusOpen] = useState(false);
  const [selected, setSelected] = useState<InspectionTarget>('iss');
  const [modelAttempt, setModelAttempt] = useState(0);
  const target = inspectionTargets[selected];
  useEffect(() => {
    fetch('/data/stars.json')
      .then((r) => r.json())
      .then((d) => setStars((d as { features: SkyFeature[] }).features))
      .catch(() => {});
  }, []);
  return (
    <div
      className="hero-earth"
      aria-label={`Slowly rotating 3D Earth using NASA Blue Marble imagery, with an enlarged ${target.name} on an illustrative 90-second orbit at a ${target.inclination}-degree inclination. Drag Earth to rotate with momentum.`}
    >
      {ready && (
        <Canvas
          frameloop={progress === 1 ? 'demand' : 'always'}
          dpr={[1, 1.75]}
          camera={{ position: [0, 0, 8.2], fov: 42, near: 0.1, far: 200 }}
          gl={{ alpha: true, antialias: true }}
        >
          <JourneyCamera />
          <ambientLight intensity={0.12} />
          <directionalLight
            position={[-4, 3, 6]}
            intensity={2.6}
            color="#e6f2ff"
          />
          <Suspense fallback={null}>
            <Earth
              selected={selected}
              modelAttempt={modelAttempt}
              onInspect={() => setFocusOpen(true)}
            />
          </Suspense>
          <RealStars stars={stars} />
        </Canvas>
      )}
      <button
        className="iss-inspect-trigger"
        aria-haspopup="dialog"
        onClick={() => setFocusOpen(true)}
      >
        Inspect {target.shortName} <span aria-hidden="true">↗</span>
      </button>
      {focusOpen && (
        <Suspense fallback={null}>
          <ISSFocus
            selected={selected}
            onSelect={setSelected}
            onModelRetry={() => setModelAttempt((attempt) => attempt + 1)}
            onClose={() => setFocusOpen(false)}
          />
        </Suspense>
      )}
    </div>
  );
}
