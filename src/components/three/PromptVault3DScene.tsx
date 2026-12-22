import React, { useEffect, useRef, useState, useCallback } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { RectAreaLightUniformsLib } from 'three/addons/lights/RectAreaLightUniformsLib.js';
import {
  ChevronDown,
  ChevronUp,
  Copy,
  Check,
  ExternalLink,
  Pause,
  Play,
  RotateCcw,
  Sun,
  Layers,
  Camera,
} from 'lucide-react';
import { Prompt } from '../../types';
import { Language } from '../../i18n';
import {
  createBrushedMetalRoughnessMap,
  createCalibrationDialTexture,
  createContactShadowTexture,
} from './proceduralTextures';
import {
  VaultFinishId,
  VAULT_FINISH_PRESETS,
  createVaultMaterials,
  applyVaultFinish,
  VaultMaterialPalette,
} from './vaultMaterials';
import { buildVaultAssembly, VaultAssembly } from './vaultGeometry';

type CameraPresetId = 'hero' | 'top' | 'core' | 'orbit';
type LightingMoodId = 'studio' | 'dramatic' | 'daylight';

interface CameraPreset {
  id: CameraPresetId;
  labelHe: string;
  labelEn: string;
  position: [number, number, number];
  target: [number, number, number];
}

const CAMERA_PRESETS: CameraPreset[] = [
  { id: 'hero', labelHe: 'מבט גיבור', labelEn: 'Hero', position: [5.4, 3.8, 6.2], target: [0, 1.85, 0] },
  { id: 'top', labelHe: 'תוכנית על', labelEn: 'Top Plan', position: [0.01, 9.2, 1.6], target: [0, 1.4, 0] },
  { id: 'core', labelHe: 'תקריב ליבה', labelEn: 'Core Macro', position: [2.4, 2.35, 2.5], target: [0, 2.05, 0] },
  { id: 'orbit', labelHe: 'מבט רחב', labelEn: 'Wide Orbit', position: [-6.8, 4.4, 6.6], target: [0, 1.8, 0] },
];

const LIGHTING_MOODS: Record<
  LightingMoodId,
  {
    labelHe: string;
    labelEn: string;
    bgHex: number;
    keyColor: number;
    keyIntensity: number;
    hemiSky: number;
    hemiGround: number;
    hemiIntensity: number;
    rimColor: number;
    rimIntensity: number;
    exposure: number;
  }
> = {
  studio: {
    labelHe: 'סטודיו',
    labelEn: 'Studio',
    bgHex: 0x0b101b,
    keyColor: 0xfff3de,
    keyIntensity: 2.3,
    hemiSky: 0xb8d4ff,
    hemiGround: 0x1b2232,
    hemiIntensity: 0.75,
    rimColor: 0x93c5fd,
    rimIntensity: 1.5,
    exposure: 1.1,
  },
  dramatic: {
    labelHe: 'דרמטי',
    labelEn: 'Dramatic',
    bgHex: 0x06080f,
    keyColor: 0xffd7a8,
    keyIntensity: 2.8,
    hemiSky: 0x64748b,
    hemiGround: 0x0f172a,
    hemiIntensity: 0.42,
    rimColor: 0x818cf8,
    rimIntensity: 2.1,
    exposure: 1.05,
  },
  daylight: {
    labelHe: 'אור יום',
    labelEn: 'Daylight',
    bgHex: 0x1a2436,
    keyColor: 0xfff9ed,
    keyIntensity: 2.4,
    hemiSky: 0xe0f2fe,
    hemiGround: 0x334155,
    hemiIntensity: 1.05,
    rimColor: 0xc7d2fe,
    rimIntensity: 1.2,
    exposure: 1.18,
  },
};

// Module-scope reusable math helpers for zero GC inside the render loop
const _desiredCamPos = new THREE.Vector3();
const _desiredTarget = new THREE.Vector3();
const _raycaster = new THREE.Raycaster();
const _pointer = new THREE.Vector2();
const _dummyObj = new THREE.Object3D();

function detectSoftwareWebGL(): boolean {
  try {
    const gl = document.createElement('canvas').getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) || '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

interface Props {
  prompts: Prompt[];
  language: Language;
  onSelectPrompt: (promptId: string) => void;
  onCopyPrompt: (content: string, id: string) => void;
  copiedPromptId?: string | null;
  powerSaveMode?: boolean;
}

export const PromptVault3DScene: React.FC<Props> = ({
  prompts,
  language,
  onSelectPrompt,
  onCopyPrompt,
  copiedPromptId,
  powerSaveMode = false,
}) => {
  const canvasMountRef = useRef<HTMLDivElement | null>(null);

  const [exploded, setExploded] = useState(0);
  const [finish, setFinish] = useState<VaultFinishId>('titanium');
  const [cameraPreset, setCameraPreset] = useState<CameraPresetId>('hero');
  const [lightingMood, setLightingMood] = useState<LightingMoodId>('studio');
  const [isPaused, setIsPaused] = useState(powerSaveMode);
  const [dockCollapsed, setDockCollapsed] = useState(false);
  const [selected3DPrompt, setSelected3DPrompt] = useState<Prompt | null>(null);
  const [webglError, setWebglError] = useState<string | null>(null);

  // Refs synced to imperative Three.js loop without recreating WebGL context
  const explodedRef = useRef(exploded);
  explodedRef.current = exploded;

  const isPausedRef = useRef(isPaused);
  isPausedRef.current = isPaused;

  const paletteRef = useRef<VaultMaterialPalette | null>(null);
  const assemblyRef = useRef<VaultAssembly | null>(null);
  const promptsRef = useRef(prompts);
  promptsRef.current = prompts;

  const transitionRef = useRef<{
    active: boolean;
    camPos: [number, number, number];
    target: [number, number, number];
  }>({
    active: false,
    camPos: CAMERA_PRESETS[0].position,
    target: CAMERA_PRESETS[0].target,
  });

  const lightingRefs = useRef<{
    scene: THREE.Scene | null;
    renderer: THREE.WebGLRenderer | null;
    keyLight: THREE.DirectionalLight | null;
    hemiLight: THREE.HemisphereLight | null;
    rimLight: THREE.DirectionalLight | null;
  }>({
    scene: null,
    renderer: null,
    keyLight: null,
    hemiLight: null,
    rimLight: null,
  });

  const handleSelectCameraPreset = useCallback((presetId: CameraPresetId) => {
    setCameraPreset(presetId);
    const preset = CAMERA_PRESETS.find((p) => p.id === presetId) || CAMERA_PRESETS[0];
    transitionRef.current = {
      active: true,
      camPos: [...preset.position] as [number, number, number],
      target: [...preset.target] as [number, number, number],
    };
  }, []);

  // Keyboard shortcut 'H' to toggle Cinema / Zen mode (collapse bottom dock)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (
        e.key.toLowerCase() === 'h' &&
        !e.metaKey &&
        !e.ctrlKey &&
        !e.altKey &&
        !(e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement)
      ) {
        setDockCollapsed((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  // Apply finish preset changes cleanly without rebuilding the scene
  useEffect(() => {
    if (paletteRef.current) {
      applyVaultFinish(paletteRef.current, finish);
    }
  }, [finish]);

  // Apply lighting mood changes cleanly without rebuilding the scene
  useEffect(() => {
    const { scene, renderer, keyLight, hemiLight, rimLight } = lightingRefs.current;
    const mood = LIGHTING_MOODS[lightingMood];
    if (!scene || !renderer || !keyLight || !hemiLight || !rimLight) return;

    scene.background = new THREE.Color(mood.bgHex);
    scene.fog = new THREE.FogExp2(mood.bgHex, 0.042);
    keyLight.color.setHex(mood.keyColor);
    keyLight.intensity = mood.keyIntensity;
    hemiLight.color.setHex(mood.hemiSky);
    hemiLight.groundColor.setHex(mood.hemiGround);
    hemiLight.intensity = mood.hemiIntensity;
    rimLight.color.setHex(mood.rimColor);
    rimLight.intensity = mood.rimIntensity;
    renderer.toneMappingExposure = mood.exposure;
  }, [lightingMood]);

  // Initialize Three.js WebGL scene ONCE inside isolated ref container
  useEffect(() => {
    const container = canvasMountRef.current;
    if (!container) return;

    const isSoftwareGl = detectSoftwareWebGL();
    let renderer: THREE.WebGLRenderer;

    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        powerPreference: 'high-performance',
      });
    } catch {
      setWebglError(
        language === 'he'
          ? 'דפדפן זה אינו תומך ב-WebGL להצגת הסצנה התלת-ממדית.'
          : 'WebGL is unavailable in this browser.'
      );
      return;
    }

    const width = Math.max(container.clientWidth, 320);
    const height = Math.max(container.clientHeight, 320);

    renderer.setSize(width, height);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = LIGHTING_MOODS.studio.exposure;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    container.innerHTML = '';
    container.appendChild(renderer.domElement);
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(LIGHTING_MOODS.studio.bgHex);
    scene.fog = new THREE.FogExp2(LIGHTING_MOODS.studio.bgHex, 0.042);

    // Mandatory Studio RoomEnvironment IBL on EVERY device
    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const envTarget = pmremGenerator.fromScene(new RoomEnvironment(), 0.04);
    scene.environment = envTarget.texture;
    pmremGenerator.dispose();

    const camera = new THREE.PerspectiveCamera(42, width / height, 0.1, 100);
    camera.position.set(...CAMERA_PRESETS[0].position);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.target.set(...CAMERA_PRESETS[0].target);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.06;
    controls.minDistance = 2.6;
    controls.maxDistance = 15;
    controls.maxPolarAngle = Math.PI * 0.49;
    controls.update();

    // Cancel any scripted camera transition the moment the user drags
    const onControlStart = () => {
      transitionRef.current.active = false;
    };
    controls.addEventListener('start', onControlStart);

    // Balanced 3-Point Studio Lighting Rig (Warm Key + Cool Hemisphere Fill + Rim Light)
    const keyLight = new THREE.DirectionalLight(
      LIGHTING_MOODS.studio.keyColor,
      LIGHTING_MOODS.studio.keyIntensity
    );
    keyLight.position.set(6.5, 9.5, 5.5);
    keyLight.castShadow = !isSoftwareGl;
    keyLight.shadow.mapSize.set(1024, 1024);
    keyLight.shadow.camera.near = 1;
    keyLight.shadow.camera.far = 26;
    const d = 7;
    keyLight.shadow.camera.left = -d;
    keyLight.shadow.camera.right = d;
    keyLight.shadow.camera.top = d;
    keyLight.shadow.camera.bottom = -d;
    keyLight.shadow.bias = -0.0005;
    keyLight.shadow.normalBias = 0.02;
    scene.add(keyLight);

    const hemiLight = new THREE.HemisphereLight(
      LIGHTING_MOODS.studio.hemiSky,
      LIGHTING_MOODS.studio.hemiGround,
      LIGHTING_MOODS.studio.hemiIntensity
    );
    scene.add(hemiLight);

    const rimLight = new THREE.DirectionalLight(
      LIGHTING_MOODS.studio.rimColor,
      LIGHTING_MOODS.studio.rimIntensity
    );
    rimLight.position.set(-6.5, 5.5, -6.5);
    scene.add(rimLight);

    // Studio Area Softboxes (skipped only on software WebGL)
    if (!isSoftwareGl) {
      RectAreaLightUniformsLib.init();
      const leftSoftbox = new THREE.RectAreaLight(0xe0e7ff, 2.4, 5, 3.2);
      leftSoftbox.position.set(-5.8, 4.2, 2.5);
      leftSoftbox.lookAt(0, 1.9, 0);
      scene.add(leftSoftbox);

      const rightSoftbox = new THREE.RectAreaLight(0xfff1d6, 2.0, 4.5, 3.0);
      rightSoftbox.position.set(5.5, 4.5, -2.2);
      rightSoftbox.lookAt(0, 1.9, 0);
      scene.add(rightSoftbox);
    }

    lightingRefs.current = { scene, renderer, keyLight, hemiLight, rimLight };

    // Studio Cyclorama Ground Floor (y = 0) + Contact Shadow Grounding (y = 0.005)
    const floorGeo = new THREE.CircleGeometry(28, 64);
    const floorMat = new THREE.MeshStandardMaterial({
      color: 0x0e1422,
      roughness: 0.85,
      metalness: 0.08,
    });
    const floorMesh = new THREE.Mesh(floorGeo, floorMat);
    floorMesh.rotation.x = -Math.PI / 2;
    floorMesh.position.y = 0;
    floorMesh.receiveShadow = true;
    scene.add(floorMesh);

    const contactShadowTex = createContactShadowTexture();
    const contactShadowGeo = new THREE.PlaneGeometry(8.8, 8.8);
    const contactShadowMat = new THREE.MeshBasicMaterial({
      map: contactShadowTex,
      transparent: true,
      opacity: 0.52,
      depthWrite: false,
    });
    const contactShadow = new THREE.Mesh(contactShadowGeo, contactShadowMat);
    contactShadow.rotation.x = -Math.PI / 2;
    contactShadow.position.y = 0.005;
    scene.add(contactShadow);

    // Procedural Textures + Materials + 12-Part Composite Vault Assembly
    const maxAnisotropy = renderer.capabilities.getMaxAnisotropy();
    const brushedRoughnessMap = createBrushedMetalRoughnessMap(maxAnisotropy);
    const dialTexture = createCalibrationDialTexture(maxAnisotropy);
    const palette = createVaultMaterials(finish, brushedRoughnessMap, isSoftwareGl);
    paletteRef.current = palette;

    const assembly = buildVaultAssembly(
      palette,
      dialTexture,
      promptsRef.current,
      maxAnisotropy,
      isSoftwareGl
    );
    assemblyRef.current = assembly;
    scene.add(assembly.root);

    // Pre-warm shaders on GPU
    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    // Dedicated Layer-1 Raycasting for interactive 3D Prompt Monoliths
    _raycaster.layers.set(1);
    let pointerDownPos = { x: 0, y: 0 };
    let lastHoverTime = 0;

    const updatePointer = (e: PointerEvent) => {
      const rect = renderer.domElement.getBoundingClientRect();
      _pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      _pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
    };

    const onPointerDown = (e: PointerEvent) => {
      pointerDownPos = { x: e.clientX, y: e.clientY };
    };

    const onPointerMove = (e: PointerEvent) => {
      const now = performance.now();
      if (now - lastHoverTime < 65) return; // Throttled hover raycast
      lastHoverTime = now;
      updatePointer(e);
      _raycaster.setFromCamera(_pointer, camera);
      const hits = _raycaster.intersectObjects(assembly.interactiveMeshes, false);
      renderer.domElement.style.cursor = hits.length > 0 ? 'pointer' : 'grab';
    };

    const onPointerUp = (e: PointerEvent) => {
      const dist = Math.hypot(e.clientX - pointerDownPos.x, e.clientY - pointerDownPos.y);
      if (dist > 6) return; // Ignore orbit drags
      updatePointer(e);
      _raycaster.setFromCamera(_pointer, camera);
      const hits = _raycaster.intersectObjects(assembly.interactiveMeshes, false);
      if (hits.length > 0) {
        const promptId = hits[0].object.userData?.promptId as string | undefined;
        if (promptId) {
          const entry = assembly.bladeGroups.get(promptId);
          if (entry) {
            setSelected3DPrompt(entry.prompt);
            // Smoothly frame the clicked 3D prompt monolith
            const worldPos = entry.group.getWorldPosition(_desiredTarget);
            const dir = worldPos.clone().normalize();
            transitionRef.current = {
              active: true,
              camPos: [worldPos.x + dir.x * 2.4, worldPos.y + 0.55, worldPos.z + dir.z * 2.4],
              target: [worldPos.x, worldPos.y, worldPos.z],
            };
          }
        }
      }
    };

    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    renderer.domElement.addEventListener('pointermove', onPointerMove);
    renderer.domElement.addEventListener('pointerup', onPointerUp);

    // WebGL Context Loss & Restore Safety
    let contextLost = false;
    const onContextLost = (e: Event) => {
      e.preventDefault();
      contextLost = true;
      setWebglError(
        language === 'he'
          ? 'הקשר הגרפי (WebGL) הופסק זמנית. משחזר...'
          : 'WebGL context was lost. Attempting recovery...'
      );
    };
    const onContextRestored = () => {
      contextLost = false;
      setWebglError(null);
    };
    renderer.domElement.addEventListener('webglcontextlost', onContextLost);
    renderer.domElement.addEventListener('webglcontextrestored', onContextRestored);

    // Responsive ResizeObserver
    const resizeObserver = new ResizeObserver(() => {
      if (!container) return;
      const w = Math.max(container.clientWidth, 200);
      const h = Math.max(container.clientHeight, 200);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    });
    resizeObserver.observe(container);

    // Animation Loop with Zero-GC & Software-WebGL afterDraw(tick) Pacing
    let frameId = 0;
    let disposed = false;
    let currentExplode = 0;
    let simTime = 0;
    let lastTimestamp = performance.now();

    const afterDraw = (cb: () => void) => {
      if (disposed) return;
      const gl = renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync ? gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0) : null;
      if (!sync) {
        frameId = window.setTimeout(cb, 80);
        return;
      }
      gl.flush();
      const poll = () => {
        if (disposed) {
          gl.deleteSync(sync);
          return;
        }
        const status = gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (status === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    };

    const tick = () => {
      if (disposed) return;
      const now = performance.now();
      const delta = Math.min((now - lastTimestamp) / 1000, 0.1);
      lastTimestamp = now;

      if (!contextLost) {
        if (!isPausedRef.current) {
          simTime += delta;
        }

        // Silky exponential damping for exploded-view layer separation
        currentExplode = THREE.MathUtils.damp(currentExplode, explodedRef.current, 6.5, delta);
        assembly.layers.chassis.position.y = currentExplode * 0.28;
        assembly.layers.gearRing.position.y = currentExplode * 0.72;
        assembly.layers.struts.position.y = currentExplode * 1.08;
        assembly.layers.crystalChamber.position.y = currentExplode * 1.48;
        assembly.layers.gimbals.position.y = 2.06 + currentExplode * 1.48;
        assembly.layers.crown.position.y = currentExplode * 2.15;
        assembly.layers.promptOrbit.position.y = currentExplode * 0.45;

        // Coordinated mechanical kinematics
        assembly.animated.gearMesh.rotation.y = simTime * 0.28;
        assembly.animated.gimbalOuter.rotation.y = simTime * 0.42;
        assembly.animated.gimbalOuter.rotation.x = Math.sin(simTime * 0.3) * 0.25;
        assembly.animated.gimbalMid.rotation.z = -simTime * 0.55;
        assembly.animated.gimbalInner.rotation.x = simTime * 0.68;
        assembly.animated.neuralCore.rotation.y = -simTime * 0.65;
        assembly.animated.neuralCore.position.y = 2.06 + Math.sin(simTime * 1.8) * 0.05;
        assembly.layers.promptOrbit.rotation.y = simTime * 0.09;

        // Subtle vertical drift on instanced data motes (zero GC)
        const baseArr = assembly.animated.moteBasePositions;
        const count = assembly.animated.dataMotes.count;
        for (let i = 0; i < count; i++) {
          const angle = baseArr[i * 4] + simTime * 0.16;
          const radius = baseArr[i * 4 + 1] + currentExplode * 0.55;
          const y = baseArr[i * 4 + 2] + Math.sin(simTime * 1.4 + i) * 0.08;
          const sc = baseArr[i * 4 + 3];
          _dummyObj.position.set(Math.cos(angle) * radius, y, Math.sin(angle) * radius);
          _dummyObj.rotation.set(simTime * 0.6 + i, simTime * 0.4, 0);
          _dummyObj.scale.setScalar(sc);
          _dummyObj.updateMatrix();
          assembly.animated.dataMotes.setMatrixAt(i, _dummyObj.matrix);
        }
        assembly.animated.dataMotes.instanceMatrix.needsUpdate = true;

        // Smooth camera preset / focus transition
        if (transitionRef.current.active) {
          _desiredCamPos.set(...transitionRef.current.camPos);
          _desiredTarget.set(...transitionRef.current.target);
          camera.position.x = THREE.MathUtils.damp(camera.position.x, _desiredCamPos.x, 5.5, delta);
          camera.position.y = THREE.MathUtils.damp(camera.position.y, _desiredCamPos.y, 5.5, delta);
          camera.position.z = THREE.MathUtils.damp(camera.position.z, _desiredCamPos.z, 5.5, delta);
          controls.target.x = THREE.MathUtils.damp(controls.target.x, _desiredTarget.x, 5.5, delta);
          controls.target.y = THREE.MathUtils.damp(controls.target.y, _desiredTarget.y, 5.5, delta);
          controls.target.z = THREE.MathUtils.damp(controls.target.z, _desiredTarget.z, 5.5, delta);

          if (
            camera.position.distanceTo(_desiredCamPos) < 0.03 &&
            controls.target.distanceTo(_desiredTarget) < 0.03
          ) {
            transitionRef.current.active = false;
          }
        }

        controls.update();
        renderer.render(scene, camera);
      }

      if (isSoftwareGl) {
        afterDraw(tick);
      } else {
        frameId = requestAnimationFrame(tick);
      }
    };

    tick();

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      window.clearTimeout(frameId);
      resizeObserver.disconnect();
      controls.removeEventListener('start', onControlStart);
      controls.dispose();
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      renderer.domElement.removeEventListener('pointermove', onPointerMove);
      renderer.domElement.removeEventListener('pointerup', onPointerUp);
      renderer.domElement.removeEventListener('webglcontextlost', onContextLost);
      renderer.domElement.removeEventListener('webglcontextrestored', onContextRestored);

      assembly.dispose();
      palette.dispose();
      brushedRoughnessMap.dispose();
      dialTexture.dispose();
      contactShadowTex.dispose();
      floorGeo.dispose();
      floorMat.dispose();
      contactShadowGeo.dispose();
      contactShadowMat.dispose();
      envTarget.dispose();
      renderer.dispose();
    };
  }, []);

  const isHe = language === 'he';

  return (
    <div className="relative w-full h-full min-h-[360px] sm:min-h-[540px] bg-[#0b101b] overflow-hidden select-none">
      {/* Isolated WebGL Mount Container — Never shares DOM subtree with React HUD */}
      <div ref={canvasMountRef} className="absolute inset-0 w-full h-full" />

      {/* Graceful Fallback Overlay if WebGL Context Fails */}
      {webglError && (
        <div className="absolute inset-0 z-20 flex flex-col items-center justify-center bg-[#0b101b] text-slate-200 p-6 text-center">
          <Layers className="w-10 h-10 text-indigo-400 mb-3" />
          <p className="text-sm font-semibold max-w-md">{webglError}</p>
        </div>
      )}

      {/* Minimal Top-Start Title Spec (Zero Occlusion, No Pulsating Dots, No Backdrop Blur) */}
      <div
        className="pointer-events-none absolute top-3.5 sm:top-5 start-3.5 sm:start-5 end-3.5 sm:end-auto z-10 sm:max-w-xs"
        dir={isHe ? 'rtl' : 'ltr'}
      >
        <h2 className="text-sm sm:text-lg font-bold text-slate-100 tracking-tight leading-snug">
          {isHe ? 'כספת הפרומפטים התלת-ממדית' : '3D Prompt Vault Studio'}
        </h2>
        <p className="text-[11px] sm:text-xs text-slate-400 mt-0.5 line-clamp-2">
          {isHe
            ? `רינדור סטודיו PBR · ${Math.min(prompts.length, 8)} מונוליתים אינטראקטיביים · גרור לסיבוב`
            : `Studio PBR · ${Math.min(prompts.length, 8)} interactive prompt monoliths · Drag to orbit`}
        </p>
      </div>

      {/* Unified Collapsible Bottom Control Dock (Clears MobileBottomNav on mobile) */}
      <div
        className="absolute bottom-[calc(4.75rem+env(safe-area-inset-bottom))] md:bottom-5 left-1/2 -translate-x-1/2 z-20 flex flex-col items-center w-[min(920px,94vw)] pointer-events-none"
        dir={isHe ? 'rtl' : 'ltr'}
      >
        {/* Cinema / Zen Mode Collapse Toggle Tab */}
        <button
          type="button"
          onClick={() => setDockCollapsed((prev) => !prev)}
          className="pointer-events-auto inline-flex items-center gap-1.5 px-3.5 min-h-[36px] sm:min-h-0 py-1.5 rounded-t-xl bg-[#111827]/95 border border-b-0 border-slate-700/80 text-[11px] font-semibold text-slate-200 hover:text-white hover:bg-slate-800 transition-colors"
          title={isHe ? 'הצג או הסתר פקדים (H)' : 'Toggle Controls (H)'}
        >
          {dockCollapsed ? (
            <>
              <ChevronUp className="w-3.5 h-3.5" />
              <span>{isHe ? 'הצג פקדים' : 'Show Controls'}</span>
            </>
          ) : (
            <>
              <ChevronDown className="w-3.5 h-3.5" />
              <span>{isHe ? 'הסתר פקדים' : 'Hide Controls'}</span>
            </>
          )}
        </button>

        {/* Collapsible Horizontal Dock Body */}
        <div
          className={`pointer-events-auto w-full rounded-2xl bg-[#0f172a]/95 border border-slate-700/80 shadow-2xl transition-all duration-300 ${
            dockCollapsed
              ? 'max-h-0 opacity-0 translate-y-6 border-transparent pointer-events-none overflow-hidden'
              : 'max-h-[42dvh] sm:max-h-[320px] opacity-100 translate-y-0 p-3 sm:p-3.5 overflow-y-auto'
          }`}
        >
          {/* Selected 3D Prompt Monolith Bar (appears inline inside dock when a 3D prompt blade is clicked) */}
          {selected3DPrompt && (
            <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 mb-2.5 border-b border-slate-800">
              <div className="min-w-0 flex-1">
                <div className="text-xs font-bold text-white truncate">{selected3DPrompt.title}</div>
                <div className="text-[11px] text-slate-400 truncate">
                  {selected3DPrompt.platform || 'General'} · {(selected3DPrompt.useCount || 0)}{' '}
                  {isHe ? 'שימושים' : 'uses'}
                </div>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => onCopyPrompt(selected3DPrompt.content, selected3DPrompt.id)}
                  className={`inline-flex items-center gap-1.5 px-3 min-h-[38px] sm:min-h-0 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                    copiedPromptId === selected3DPrompt.id
                      ? 'bg-emerald-600 text-white'
                      : 'bg-indigo-600 hover:bg-indigo-500 text-white'
                  }`}
                >
                  {copiedPromptId === selected3DPrompt.id ? (
                    <Check className="w-3.5 h-3.5" />
                  ) : (
                    <Copy className="w-3.5 h-3.5" />
                  )}
                  <span>
                    {copiedPromptId === selected3DPrompt.id
                      ? isHe
                        ? 'הועתק!'
                        : 'Copied!'
                      : isHe
                        ? 'העתק ללוח'
                        : 'Copy'}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => onSelectPrompt(selected3DPrompt.id)}
                  className="inline-flex items-center gap-1.5 px-3 min-h-[38px] sm:min-h-0 py-1.5 rounded-lg text-xs font-semibold bg-slate-800 hover:bg-slate-700 text-slate-200 transition-colors whitespace-nowrap"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  <span>{isHe ? 'פתח פרומפט' : 'Open'}</span>
                </button>
              </div>
            </div>
          )}

          {/* Main Single-Row Consolidated Studio Controls */}
          <div className="flex flex-wrap items-center justify-between gap-2.5 sm:gap-3 text-xs text-slate-200">
            {/* Exploded View Slider */}
            <div className="flex items-center gap-2 sm:gap-2.5 min-w-[155px] flex-1 sm:flex-initial">
              <Layers className="w-4 h-4 text-indigo-400 shrink-0" />
              <label htmlFor="vault-explode-slider" className="text-[11px] font-semibold text-slate-300 whitespace-nowrap">
                {isHe ? 'פירוק' : 'Explode'}
              </label>
              <input
                id="vault-explode-slider"
                type="range"
                min={0}
                max={1}
                step={0.01}
                value={exploded}
                onChange={(e) => setExploded(parseFloat(e.target.value))}
                className="flex-1 sm:flex-initial sm:w-24 accent-indigo-500 cursor-pointer"
              />
              <span className="text-[11px] font-mono tabular-nums text-slate-400 w-8 text-end shrink-0">
                {Math.round(exploded * 100)}%
              </span>
            </div>

            <div className="h-5 w-px bg-slate-800 hidden lg:block" />

            {/* Surface Finish Swatches */}
            <div className="flex items-center gap-1 sm:gap-1.5">
              {(Object.keys(VAULT_FINISH_PRESETS) as VaultFinishId[]).map((id) => {
                const preset = VAULT_FINISH_PRESETS[id];
                const active = finish === id;
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => setFinish(id)}
                    className={`inline-flex items-center justify-center gap-1.5 px-2.5 min-h-[36px] sm:min-h-0 py-1.5 rounded-lg text-[11px] font-medium transition-colors whitespace-nowrap ${
                      active
                        ? 'bg-slate-800 text-white ring-1 ring-indigo-400'
                        : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/60'
                    }`}
                    title={isHe ? preset.labelHe : preset.labelEn}
                  >
                    <span
                      className="w-3 h-3 sm:w-2.5 sm:h-2.5 rounded-full shrink-0 border border-white/25"
                      style={{ backgroundColor: preset.swatchHex }}
                    />
                    <span className="hidden sm:inline">{isHe ? preset.labelHe : preset.labelEn}</span>
                  </button>
                );
              })}
            </div>

            <div className="h-5 w-px bg-slate-800 hidden lg:block" />

            {/* Camera Angle Presets */}
            <div className="flex items-center gap-1 bg-slate-900/90 p-1 rounded-lg border border-slate-800 overflow-x-auto max-w-full scrollbar-none">
              <Camera className="w-3.5 h-3.5 text-slate-400 mx-1 shrink-0" />
              {CAMERA_PRESETS.map((preset) => (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => handleSelectCameraPreset(preset.id)}
                  className={`px-2.5 sm:px-2 min-h-[32px] sm:min-h-0 py-1 rounded-md text-[11px] font-medium transition-colors whitespace-nowrap shrink-0 ${
                    cameraPreset === preset.id
                      ? 'bg-indigo-600 text-white'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  {isHe ? preset.labelHe : preset.labelEn}
                </button>
              ))}
            </div>

            {/* Lighting Mood & Motion Controls */}
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => {
                  const order: LightingMoodId[] = ['studio', 'dramatic', 'daylight'];
                  const next = order[(order.indexOf(lightingMood) + 1) % order.length];
                  setLightingMood(next);
                }}
                className="inline-flex items-center gap-1 px-2.5 min-h-[36px] sm:min-h-0 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-[11px] font-medium transition-colors whitespace-nowrap"
                title={isHe ? 'החלף תאורת סטודיו' : 'Cycle Studio Lighting'}
              >
                <Sun className="w-3.5 h-3.5 text-amber-400" />
                <span>{isHe ? LIGHTING_MOODS[lightingMood].labelHe : LIGHTING_MOODS[lightingMood].labelEn}</span>
              </button>

              <button
                type="button"
                onClick={() => setIsPaused((p) => !p)}
                className="min-h-[36px] min-w-[36px] sm:min-h-0 sm:min-w-0 flex items-center justify-center p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 transition-colors"
                title={isPaused ? (isHe ? 'הפעל תנועה' : 'Play Motion') : isHe ? 'השהה תנועה' : 'Pause Motion'}
              >
                {isPaused ? <Play className="w-3.5 h-3.5" /> : <Pause className="w-3.5 h-3.5" />}
              </button>

              <button
                type="button"
                onClick={() => {
                  setExploded(0);
                  setSelected3DPrompt(null);
                  handleSelectCameraPreset('hero');
                }}
                className="min-h-[36px] min-w-[36px] sm:min-h-0 sm:min-w-0 flex items-center justify-center p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 transition-colors"
                title={isHe ? 'איפוס מבט' : 'Reset View'}
              >
                <RotateCcw className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
