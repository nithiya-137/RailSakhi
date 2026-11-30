import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { RectAreaLightUniformsLib } from 'three/addons/lights/RectAreaLightUniformsLib.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import {
  Compass,
  Eye,
  EyeOff,
  Monitor,
  Orbit,
  Pause,
  Play,
  TrainFront,
  Waypoints,
} from 'lucide-react';
import { buildExpressTrain } from '../three/trainBuilder.ts';
import { buildRailwayStation, type StationAssembly } from '../three/stationBuilder.ts';

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = THREE.MathUtils.clamp((x - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

export type CameraPresetKey = 'overview' | 'train' | 'platform' | 'skybridge' | 'aerial';

interface RailwayViewport3DProps {
  platformNumber: string;
  trainNumber: string;
  isAlertActive: boolean;
  isVoiceActive?: boolean;
  showDock?: boolean;
}

const CAMERA_PRESETS: Record<
  CameraPresetKey,
  {
    pos: [number, number, number];
    target: [number, number, number];
    label: string;
    shortLabel: string;
    Icon: typeof Compass;
  }
> = {
  overview: {
    pos: [15.4, 4.9, 23.8],
    target: [0.8, 2.0, 0.5],
    label: 'Station Overview',
    shortLabel: 'Overview',
    Icon: Compass,
  },
  train: {
    pos: [4.6, 2.25, 16.2],
    target: [0.0, 1.7, 3.0],
    label: 'Bullet Nose',
    shortLabel: 'Train Nose',
    Icon: TrainFront,
  },
  platform: {
    pos: [9.8, 3.1, 13.8],
    target: [4.2, 4.0, 6.0],
    label: 'Platform Board',
    shortLabel: 'Platform',
    Icon: Monitor,
  },
  skybridge: {
    pos: [-9.5, 8.8, 12.0],
    target: [2.0, 2.5, -6.0],
    label: 'Skybridge View',
    shortLabel: 'Skybridge',
    Icon: Waypoints,
  },
  aerial: {
    pos: [19.5, 16.5, 25.0],
    target: [0.0, 1.2, -2.0],
    label: 'Aerial Terminal',
    shortLabel: 'Aerial',
    Icon: Orbit,
  },
};

const _targetCamPos = new THREE.Vector3();
const _targetLookAt = new THREE.Vector3();

function detectSoftwareGl(): boolean {
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2') || canvas.getContext('webgl');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

export function RailwayViewport3D({
  platformNumber,
  trainNumber,
  isAlertActive,
  isVoiceActive = false,
  showDock = true,
}: RailwayViewport3DProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const stationRef = useRef<StationAssembly | null>(null);

  const [webglFailed, setWebglFailed] = useState(false);
  const [preset, setPreset] = useState<CameraPresetKey>('overview');
  const [trainMoving, setTrainMoving] = useState(true);
  const [dockCollapsed, setDockCollapsed] = useState(false);

  const presetRef = useRef<CameraPresetKey>('overview');
  const presetTransitionRef = useRef<boolean>(false);
  const trainMovingRef = useRef<boolean>(true);
  const voiceActiveRef = useRef<boolean>(isVoiceActive);
  const alertActiveRef = useRef<boolean>(isAlertActive);

  useEffect(() => {
    presetRef.current = preset;
    presetTransitionRef.current = true;
  }, [preset]);

  useEffect(() => {
    trainMovingRef.current = trainMoving;
  }, [trainMoving]);

  useEffect(() => {
    voiceActiveRef.current = isVoiceActive;
  }, [isVoiceActive]);

  useEffect(() => {
    alertActiveRef.current = isAlertActive;
    if (stationRef.current) {
      stationRef.current.updatePlatformBoard(platformNumber, trainNumber, isAlertActive);
    }
  }, [platformNumber, trainNumber, isAlertActive]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (
        e.key.toLowerCase() === 'h' &&
        !(e.target instanceof HTMLInputElement) &&
        !(e.target instanceof HTMLTextAreaElement)
      ) {
        setDockCollapsed((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const isSoftwareGl = detectSoftwareGl();

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        powerPreference: 'high-performance',
      });
    } catch {
      setWebglFailed(true);
      return;
    }

    const canvas = renderer.domElement;
    const onContextLost = (e: Event) => {
      e.preventDefault();
      setWebglFailed(true);
    };
    const onContextRestored = () => setWebglFailed(false);
    canvas.addEventListener('webglcontextlost', onContextLost);
    canvas.addEventListener('webglcontextrestored', onContextRestored);

    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.18;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.setSize(
      container.clientWidth || window.innerWidth,
      container.clientHeight || window.innerHeight,
    );
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    container.appendChild(canvas);

    const scene = new THREE.Scene();
    const horizonHex = 0x091630;
    scene.background = new THREE.Color(horizonHex);
    scene.fog = new THREE.FogExp2(horizonHex, 0.0115);

    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const envTarget = pmremGenerator.fromScene(new RoomEnvironment(), 0.04);
    scene.environment = envTarget.texture;
    pmremGenerator.dispose();

    const width = container.clientWidth || window.innerWidth;
    const height = container.clientHeight || window.innerHeight;
    const camera = new THREE.PerspectiveCamera(44, width / height, 0.2, 240);
    camera.position.set(...CAMERA_PRESETS.overview.pos);

    const controls = new OrbitControls(camera, canvas);
    controls.target.set(...CAMERA_PRESETS.overview.target);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.06;
    controls.maxPolarAngle = Math.PI * 0.485;
    controls.minDistance = 6;
    controls.maxDistance = 52;
    controls.enablePan = false;
    controls.enableZoom = false;
    canvas.style.touchAction = 'pan-y';
    controls.addEventListener('start', () => {
      presetTransitionRef.current = false;
    });

    // Studio warm/cool + electric-indigo multi-tone rig + RectAreaLight softboxes on GPU
    const hemi = new THREE.HemisphereLight(0x7dd3fc, 0x091122, 0.94);
    scene.add(hemi);

    const keyLight = new THREE.DirectionalLight(0xffe9c2, 2.25);
    keyLight.position.set(16, 25, 19);
    keyLight.castShadow = !isSoftwareGl;
    keyLight.shadow.mapSize.set(1024, 1024);
    keyLight.shadow.camera.left = -28;
    keyLight.shadow.camera.right = 28;
    keyLight.shadow.camera.top = 28;
    keyLight.shadow.camera.bottom = -28;
    keyLight.shadow.camera.near = 2;
    keyLight.shadow.camera.far = 75;
    keyLight.shadow.bias = -0.0005;
    keyLight.shadow.normalBias = 0.02;
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0x22d3ee, 1.45);
    rimLight.position.set(-18, 10, -24);
    scene.add(rimLight);

    const indigoAccentLight = new THREE.DirectionalLight(0x6366f1, 1.0);
    indigoAccentLight.position.set(-12, 16, 18);
    scene.add(indigoAccentLight);

    // Soft cinematic grazing key/spot highlight for the express train nose and coaches
    const trainHeroSpot = new THREE.SpotLight(0xa5f3fc, 10, 56, Math.PI / 4.2, 0.95, 1.25);
    trainHeroSpot.position.set(7.5, 8.5, 18);
    trainHeroSpot.target.position.set(0, 1.6, 1.5);
    scene.add(trainHeroSpot);
    scene.add(trainHeroSpot.target);

    if (!isSoftwareGl) {
      RectAreaLightUniformsLib.init();
      const canopySoftbox1 = new THREE.RectAreaLight(0xbae6fd, 4.5, 5.5, 22);
      canopySoftbox1.position.set(4.5, 7.1, 6);
      canopySoftbox1.lookAt(2.0, 0.9, 6);
      scene.add(canopySoftbox1);

      const canopySoftbox2 = new THREE.RectAreaLight(0x818cf8, 3.4, 5.5, 22);
      canopySoftbox2.position.set(4.5, 7.1, -18);
      canopySoftbox2.lookAt(2.0, 0.9, -18);
      scene.add(canopySoftbox2);
    }

    const maxAniso = renderer.capabilities.getMaxAnisotropy();
    const station = buildRailwayStation(maxAniso, isSoftwareGl);
    stationRef.current = station;
    scene.add(station.group);
    station.updatePlatformBoard(platformNumber, trainNumber, isAlertActive);

    const train = buildExpressTrain(isSoftwareGl, true, maxAniso);
    train.group.position.set(0, 0, -2);
    scene.add(train.group);

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    // Dynamic Light-Bloom Post-Processing at half-resolution on GPU (skipped cleanly on Software WebGL)
    let composer: EffectComposer | null = null;
    let bloomPass: UnrealBloomPass | null = null;
    if (!isSoftwareGl && !prefersReducedMotion) {
      composer = new EffectComposer(renderer);
      composer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
      composer.setSize(width, height);
      composer.addPass(new RenderPass(scene, camera));
      bloomPass = new UnrealBloomPass(
        new THREE.Vector2(Math.max(1, Math.floor(width * 0.5)), Math.max(1, Math.floor(height * 0.5))),
        0.16, // smooth, restrained cinematic bloom strength
        0.82, // wide soft bloom radius
        0.93, // high threshold so only bright focal points gently bloom
      );
      composer.addPass(bloomPass);
      composer.addPass(new OutputPass());
    }

    const clock = new THREE.Clock();
    let frameId = 0;
    let scrollSettleTimer = 0;
    let resizeRafId = 0;
    let disposed = false;
    let isHeroVisible = true;
    let isScrolling = false;
    let trainZ = -2;
    let currentSpeed = 5.4;

    const afterDraw = (cb: () => void) => {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync ? gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0) : null;
      if (sync) {
        gl.flush();
        const poll = () => {
          if (disposed) {
            gl.deleteSync(sync);
            return;
          }
          const state = gl.getSyncParameter(sync, gl.SYNC_STATUS);
          if (state === gl.UNSIGNALED) {
            frameId = window.setTimeout(poll, 5);
          } else {
            gl.deleteSync(sync);
            frameId = window.setTimeout(cb, 80);
          }
        };
        frameId = window.setTimeout(poll, 5);
      } else {
        frameId = window.setTimeout(cb, 80);
      }
    };

    const tick = () => {
      if (disposed) return;
      const dt = Math.min(clock.getDelta(), 0.1);
      const elapsed = clock.elapsedTime;

      if (!prefersReducedMotion) {
        // Non-linear approach -> station glide -> departure surge velocity curve
        let targetSpeed = 0;
        if (trainMovingRef.current) {
          const approachBrake = 1.0 - 0.42 * smoothstep(-58, -14, trainZ);
          const departureSurge = Math.pow(smoothstep(8, 54, trainZ), 1.65);
          targetSpeed = 4.6 + 3.2 * (1 - approachBrake) + 9.2 * departureSurge;
        }
        currentSpeed = THREE.MathUtils.damp(currentSpeed, targetSpeed, 2.6, dt);

        if (currentSpeed > 0.01) {
          trainZ += currentSpeed * dt;
          if (trainZ > 76) {
            trainZ = -62;
            currentSpeed = 10.2;
          }
          train.group.position.z = trainZ;
          // Subtle speed-damped suspension micro-roll for mechanical realism
          train.group.rotation.z = Math.sin(elapsed * 2.8) * 0.002 * Math.min(currentSpeed / 12, 1);

          const wheelSpin = (currentSpeed * dt) / 0.37;
          for (let i = 0; i < train.wheels.length; i++) {
            train.wheels[i].rotation.x += wheelSpin;
          }
        } else {
          train.group.rotation.z = THREE.MathUtils.damp(train.group.rotation.z, 0, 6.0, dt);
        }

        station.updateAnimation(
          dt,
          elapsed,
          trainMovingRef.current,
          voiceActiveRef.current,
        );

        // Gentle dynamic light-bloom modulation based on train speed, voice state, and platform alert
        if (bloomPass) {
          const speedRatio = THREE.MathUtils.clamp(currentSpeed / 13.8, 0, 1);
          const voiceBoost = voiceActiveRef.current ? 0.05 : 0;
          const alertPulse = alertActiveRef.current ? 0.04 * (0.5 + 0.5 * Math.sin(elapsed * 4.0)) : 0;
          bloomPass.strength = 0.14 + speedRatio * 0.06 + voiceBoost + alertPulse;
        }
      }

      if (presetTransitionRef.current) {
        const cfg = CAMERA_PRESETS[presetRef.current];
        _targetCamPos.set(...cfg.pos);
        _targetLookAt.set(...cfg.target);
        const alpha = 1 - Math.exp(-5.0 * dt);
        camera.position.lerp(_targetCamPos, alpha);
        controls.target.lerp(_targetLookAt, alpha);
        if (
          camera.position.distanceToSquared(_targetCamPos) < 0.002 &&
          controls.target.distanceToSquared(_targetLookAt) < 0.002
        ) {
          presetTransitionRef.current = false;
        }
      }

      controls.update();
      // Skip expensive multi-pass bloom during active scroll to prevent GPU queue stutter
      if (composer && !isScrolling) {
        composer.render();
      } else {
        renderer.render(scene, camera);
      }

      if (!isHeroVisible) return;
      if (isSoftwareGl) {
        afterDraw(tick);
      } else {
        frameId = requestAnimationFrame(tick);
      }
    };

    tick();

    const onPassiveScroll = () => {
      if (disposed) return;
      isScrolling = true;
      window.clearTimeout(scrollSettleTimer);
      scrollSettleTimer = window.setTimeout(() => {
        isScrolling = false;
      }, 120);
    };
    window.addEventListener('scroll', onPassiveScroll, { passive: true });

    const visibilityObserver =
      typeof IntersectionObserver !== 'undefined'
        ? new IntersectionObserver(
            (entries) => {
              const entry = entries[0];
              if (!entry || disposed) return;
              const nextVisible = entry.isIntersecting;
              if (nextVisible && !isHeroVisible) {
                isHeroVisible = true;
                clock.getDelta();
                tick();
              } else if (!nextVisible && isHeroVisible) {
                isHeroVisible = false;
                cancelAnimationFrame(frameId);
                clearTimeout(frameId);
              }
            },
            { threshold: 0.02 },
          )
        : null;
    visibilityObserver?.observe(container);

    // ResizeObserver avoids forced synchronous layout reads (clientWidth/clientHeight) during scroll
    let pendingWidth = width;
    let pendingHeight = height;
    const applyResize = () => {
      resizeRafId = 0;
      if (disposed || pendingWidth <= 0 || pendingHeight <= 0) return;
      camera.aspect = pendingWidth / pendingHeight;
      camera.updateProjectionMatrix();
      renderer.setSize(pendingWidth, pendingHeight, false);
      if (composer) {
        composer.setSize(pendingWidth, pendingHeight);
      }
      if (bloomPass) {
        bloomPass.resolution.set(
          Math.max(1, Math.floor(pendingWidth * 0.5)),
          Math.max(1, Math.floor(pendingHeight * 0.5)),
        );
      }
    };

    const resizeObserver =
      typeof ResizeObserver !== 'undefined'
        ? new ResizeObserver((entries) => {
            const rect = entries[0]?.contentRect;
            if (!rect || disposed) return;
            const nextW = Math.round(rect.width);
            const nextH = Math.round(rect.height);
            if (nextW === pendingWidth && nextH === pendingHeight) return;
            pendingWidth = nextW;
            pendingHeight = nextH;
            if (!resizeRafId) {
              resizeRafId = requestAnimationFrame(applyResize);
            }
          })
        : null;
    resizeObserver?.observe(container);

    return () => {
      disposed = true;
      visibilityObserver?.disconnect();
      resizeObserver?.disconnect();
      cancelAnimationFrame(frameId);
      cancelAnimationFrame(resizeRafId);
      clearTimeout(frameId);
      clearTimeout(scrollSettleTimer);
      window.removeEventListener('scroll', onPassiveScroll);
      canvas.removeEventListener('webglcontextlost', onContextLost);
      canvas.removeEventListener('webglcontextrestored', onContextRestored);
      composer?.dispose();
      controls.dispose();
      train.dispose();
      station.dispose();
      envTarget.dispose();
      renderer.dispose();
      if (canvas.parentNode === container) {
        container.removeChild(canvas);
      }
    };
  }, []);

  return (
    <div className="scroll-container-gpu relative h-full w-full overflow-hidden bg-[#040814] [contain:layout_paint_style]">
      <div
        ref={mountRef}
        className="scroll-container-gpu absolute inset-0 h-full w-full"
        aria-label="Interactive 3D railway station and express train scene"
      />

      {webglFailed && (
        <div className="absolute inset-0 flex flex-col items-center justify-center bg-gradient-to-b from-[#071128] via-[#050a18] to-[#02050d] p-8 text-center">
          <div className="max-w-lg rounded-2xl border border-cyan-500/30 bg-[#0b152b]/95 p-8">
            <TrainFront className="mx-auto mb-4 h-12 w-12 text-cyan-400" />
            <p className="text-lg font-semibold text-white">RailSakhi 3D Station Preview</p>
            <p className="mt-2 text-sm text-slate-200">
              Hardware 3D acceleration is unavailable in this browser. All voice, journey planning,
              and alert features remain fully active.
            </p>
          </div>
        </div>
      )}

      {/* Measured dark backdrop scrims keeping the right/center 3D express train crisp and clearly visible */}
      <div className="pointer-events-none absolute inset-x-0 top-0 h-28 bg-gradient-to-b from-[#020614]/85 via-[#020614]/42 to-transparent" />
      <div className="pointer-events-none absolute inset-y-0 left-0 w-full md:w-[52%] bg-gradient-to-r from-[#020614]/86 via-[#030816]/46 to-transparent" />
      <div className="pointer-events-none absolute inset-x-0 bottom-0 h-40 bg-gradient-to-t from-[#030816] via-[#030816]/65 to-transparent" />
      {/* Subtle cinematic ambient vignette on upper-right sky */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute right-0 top-0 h-72 w-96 bg-[radial-gradient(circle_at_75%_25%,rgba(34,211,238,0.12),transparent_70%)]"
      />

      {/* Compact Floating Glassmorphism 3D Camera & Train Controls Toolbar */}
      {showDock && !webglFailed && (
        <div className="pointer-events-auto absolute bottom-5 left-1/2 z-20 -translate-x-1/2 max-w-[94vw] will-change-transform">
          <div className="flex flex-col items-center gap-1.5">
            {!dockCollapsed && (
              <div
                role="toolbar"
                aria-label="3D camera views and train motion controls"
                className="dock-glass-surface flex flex-wrap items-center justify-center gap-1.5 rounded-2xl px-2.5 py-2"
              >
                {(Object.keys(CAMERA_PRESETS) as CameraPresetKey[]).map((key) => {
                  const cfg = CAMERA_PRESETS[key];
                  const Icon = cfg.Icon;
                  const isActive = preset === key;
                  return (
                    <button
                      key={key}
                      type="button"
                      aria-pressed={isActive}
                      title={cfg.label}
                      onClick={() => setPreset(key)}
                      className={`inline-flex min-h-[36px] items-center gap-1.5 rounded-xl px-2.5 sm:px-3 py-1.5 text-xs font-medium transition-all duration-200 whitespace-nowrap shrink-0 ${
                        isActive
                          ? 'bg-gradient-to-r from-cyan-300 to-sky-300 text-slate-950 font-semibold shadow-[0_0_16px_rgba(34,211,238,0.32)]'
                          : 'text-slate-200 hover:bg-white/10 hover:text-white'
                      }`}
                    >
                      <Icon className="h-3.5 w-3.5 shrink-0" />
                      <span className="hidden sm:inline">{cfg.label}</span>
                      <span className="sm:hidden">{cfg.shortLabel}</span>
                    </button>
                  );
                })}

                <span className="mx-0.5 hidden sm:inline h-5 w-px bg-cyan-300/20" aria-hidden="true" />

                <button
                  type="button"
                  aria-pressed={!trainMoving}
                  onClick={() => setTrainMoving((m) => !m)}
                  className={`inline-flex min-h-[36px] items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-medium transition-all duration-200 whitespace-nowrap shrink-0 ${
                    trainMoving
                      ? 'border-cyan-400/30 bg-slate-900/80 text-slate-100 hover:border-cyan-300/60 hover:bg-slate-800/90'
                      : 'border-amber-400/50 bg-amber-500/15 text-amber-200 hover:bg-amber-500/25'
                  }`}
                >
                  {trainMoving ? (
                    <Pause className="h-3.5 w-3.5 shrink-0 text-amber-300" />
                  ) : (
                    <Play className="h-3.5 w-3.5 shrink-0 text-cyan-300" />
                  )}
                  <span>{trainMoving ? 'Pause Train' : 'Move Train'}</span>
                </button>
              </div>
            )}

            <button
              type="button"
              onClick={() => setDockCollapsed((v) => !v)}
              className="dock-glass-surface inline-flex items-center gap-1.5 rounded-full px-3.5 py-1 text-[11px] font-medium text-cyan-100 hover:border-cyan-300/50 hover:text-white transition-colors whitespace-nowrap shrink-0"
              aria-expanded={!dockCollapsed}
            >
              {dockCollapsed ? <Eye className="h-3.5 w-3.5" /> : <EyeOff className="h-3.5 w-3.5" />}
              <span>{dockCollapsed ? 'Show 3D Controls' : 'Hide 3D Controls'}</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
