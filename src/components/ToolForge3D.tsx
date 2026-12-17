"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import { Layers, RotateCcw, Sparkles } from "lucide-react";
import type { ToolCategory } from "@/lib/types";

export type ForgePreset = "power_tools" | "garden" | "electronics";

interface Props {
  activeCategory?: ToolCategory | null;
  onSelectPreset?: (preset: ForgePreset) => void;
}

const PRESET_META: Record<
  ForgePreset,
  { label: string; spec: string; short: string; accent: string }
> = {
  power_tools: {
    label: "Torque Driver Assembly",
    spec: "18V Brushless · Planetary Chuck",
    short: "Power",
    accent: "#b45309",
  },
  garden: {
    label: "Bypass Shear Caliper",
    spec: "High-Carbon Steel · Dual Pivot",
    short: "Garden",
    accent: "#047857",
  },
  electronics: {
    label: "Bench Multimeter Rig",
    spec: "True-RMS Dial · Brass Probes",
    short: "Electronics",
    accent: "#1d4ed8",
  },
};

export function mapCategoryToPreset(category?: ToolCategory | null): ForgePreset {
  if (category === "garden" || category === "camping") return "garden";
  if (category === "electronics") return "electronics";
  return "power_tools";
}

interface ExplodablePart {
  mesh: THREE.Object3D;
  rest: THREE.Vector3;
  explode: THREE.Vector3;
}

function createMaterials(accentHex: string) {
  const aluminum = new THREE.MeshStandardMaterial({
    color: 0xd6d1c7,
    metalness: 0.72,
    roughness: 0.28,
  });
  const darkSteel = new THREE.MeshStandardMaterial({
    color: 0x292524,
    metalness: 0.65,
    roughness: 0.36,
  });
  const carbon = new THREE.MeshStandardMaterial({
    color: 0x161412,
    metalness: 0.28,
    roughness: 0.58,
  });
  const brass = new THREE.MeshStandardMaterial({
    color: 0xd97706,
    metalness: 0.85,
    roughness: 0.22,
  });
  const accent = new THREE.MeshStandardMaterial({
    color: new THREE.Color(accentHex),
    metalness: 0.52,
    roughness: 0.32,
  });
  const timber = new THREE.MeshStandardMaterial({
    color: 0x92400e,
    metalness: 0.08,
    roughness: 0.68,
  });
  const blueprintWire = new THREE.MeshBasicMaterial({
    color: 0xb45309,
    wireframe: true,
    transparent: true,
    opacity: 0.16,
  });

  return {
    materials: [aluminum, darkSteel, carbon, brass, accent, timber, blueprintWire],
    aluminum,
    darkSteel,
    carbon,
    brass,
    accent,
    timber,
    blueprintWire,
  };
}

function buildPresetAssembly(preset: ForgePreset) {
  const group = new THREE.Group();
  const parts: ExplodablePart[] = [];
  const geometries: THREE.BufferGeometry[] = [];

  const registerGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    geometries.push(g);
    return g;
  };
  const registerPart = (
    mesh: THREE.Object3D,
    rest: [number, number, number],
    explode: [number, number, number]
  ) => {
    mesh.position.set(...rest);
    group.add(mesh);
    parts.push({
      mesh,
      rest: new THREE.Vector3(...rest),
      explode: new THREE.Vector3(...explode),
    });
  };

  const {
    materials,
    aluminum,
    darkSteel,
    carbon,
    brass,
    accent,
    timber,
    blueprintWire,
  } = createMaterials(PRESET_META[preset].accent);

  if (preset === "power_tools") {
    // 1. Main sculpted housing body
    const body = new THREE.Mesh(
      registerGeo(new THREE.CylinderGeometry(0.42, 0.44, 1.55, 32)),
      carbon
    );
    body.rotation.z = Math.PI / 2;
    registerPart(body, [-0.12, 0.18, 0], [-0.42, 0.25, 0]);

    // 2. Anodized copper torque collar
    const collar = new THREE.Mesh(
      registerGeo(new THREE.CylinderGeometry(0.46, 0.46, 0.36, 32)),
      accent
    );
    collar.rotation.z = Math.PI / 2;
    registerPart(collar, [0.76, 0.18, 0], [0.85, 0.24, 0]);

    // 3. Machined steel chuck barrel
    const chuck = new THREE.Mesh(
      registerGeo(new THREE.CylinderGeometry(0.28, 0.38, 0.56, 24)),
      darkSteel
    );
    chuck.rotation.z = Math.PI / 2;
    registerPart(chuck, [1.22, 0.18, 0], [1.55, 0.18, 0]);

    // 4. Precision hex driver bit
    const bit = new THREE.Mesh(
      registerGeo(new THREE.CylinderGeometry(0.08, 0.1, 0.72, 6)),
      brass
    );
    bit.rotation.z = Math.PI / 2;
    registerPart(bit, [1.74, 0.18, 0], [2.35, 0.18, 0]);

    // 5. Ergonomic vertical grip + battery base
    const grip = new THREE.Mesh(
      registerGeo(new THREE.BoxGeometry(0.42, 1.12, 0.36)),
      darkSteel
    );
    grip.rotation.z = -0.18;
    registerPart(grip, [-0.36, -0.52, 0], [-0.52, -0.92, 0]);

    const battery = new THREE.Mesh(
      registerGeo(new THREE.BoxGeometry(0.92, 0.34, 0.62)),
      aluminum
    );
    registerPart(battery, [-0.46, -1.14, 0], [-0.56, -1.68, 0]);

    // 6. Floating orbital blueprint gauge ring
    const gauge = new THREE.Mesh(
      registerGeo(new THREE.TorusGeometry(1.45, 0.018, 12, 64)),
      accent
    );
    gauge.rotation.x = Math.PI / 2.25;
    registerPart(gauge, [0.22, -0.05, 0], [0.22, -0.05, 0.52]);

    const cage = new THREE.Mesh(
      registerGeo(new THREE.IcosahedronGeometry(1.72, 1)),
      blueprintWire
    );
    registerPart(cage, [0.15, 0, 0], [0.15, 0, -0.4]);
  } else if (preset === "garden") {
    // 1. Center forged pivot housing
    const pivot = new THREE.Mesh(
      registerGeo(new THREE.CylinderGeometry(0.28, 0.28, 0.26, 28)),
      brass
    );
    pivot.rotation.x = Math.PI / 2;
    registerPart(pivot, [0, 0.1, 0], [0, 0.1, 0.58]);

    // 2. Upper bypass blade
    const upperBlade = new THREE.Mesh(
      registerGeo(new THREE.BoxGeometry(1.45, 0.3, 0.1)),
      aluminum
    );
    upperBlade.rotation.z = 0.28;
    registerPart(upperBlade, [0.56, 0.36, 0.06], [0.85, 0.68, 0.18]);

    // 3. Lower anvil blade
    const lowerBlade = new THREE.Mesh(
      registerGeo(new THREE.BoxGeometry(1.38, 0.26, 0.1)),
      darkSteel
    );
    lowerBlade.rotation.z = -0.24;
    registerPart(lowerBlade, [0.52, -0.16, -0.06], [0.82, -0.5, -0.18]);

    // 4. Turned hardwood handles (2)
    const handleTop = new THREE.Mesh(
      registerGeo(new THREE.CylinderGeometry(0.14, 0.17, 1.35, 20)),
      timber
    );
    handleTop.rotation.z = Math.PI / 2 - 0.24;
    registerPart(handleTop, [-0.72, 0.34, 0.04], [-1.05, 0.62, 0.1]);

    const handleBottom = new THREE.Mesh(
      registerGeo(new THREE.CylinderGeometry(0.14, 0.17, 1.35, 20)),
      timber
    );
    handleBottom.rotation.z = Math.PI / 2 + 0.26;
    registerPart(handleBottom, [-0.72, -0.16, -0.04], [-1.05, -0.46, -0.1]);

    // 5. Return tension spring coil
    const coil = new THREE.Mesh(
      registerGeo(new THREE.TorusGeometry(0.24, 0.04, 14, 36)),
      accent
    );
    registerPart(coil, [-0.52, 0.09, 0], [-0.52, 0.09, -0.48]);
  } else {
    // electronics: Calibrated Bench Meter & Dual Brass Probes
    const chassis = new THREE.Mesh(
      registerGeo(new THREE.BoxGeometry(1.42, 2.02, 0.44)),
      carbon
    );
    registerPart(chassis, [0, 0, 0], [0, 0, -0.35]);

    const bezel = new THREE.Mesh(
      registerGeo(new THREE.BoxGeometry(1.08, 0.64, 0.08)),
      aluminum
    );
    registerPart(bezel, [0, 0.52, 0.24], [0, 0.68, 0.56]);

    const rotaryDial = new THREE.Mesh(
      registerGeo(new THREE.CylinderGeometry(0.42, 0.44, 0.18, 32)),
      accent
    );
    rotaryDial.rotation.x = Math.PI / 2;
    registerPart(rotaryDial, [0, -0.28, 0.28], [0, -0.28, 0.72]);

    const dialPointer = new THREE.Mesh(
      registerGeo(new THREE.BoxGeometry(0.1, 0.68, 0.12)),
      brass
    );
    dialPointer.rotation.z = -0.42;
    registerPart(dialPointer, [0, -0.28, 0.38], [0, -0.28, 0.96]);

    const probeRed = new THREE.Mesh(
      registerGeo(new THREE.CylinderGeometry(0.06, 0.09, 1.55, 16)),
      accent
    );
    probeRed.rotation.z = -0.18;
    registerPart(probeRed, [1.02, 0.06, 0.18], [1.46, 0.24, 0.36]);

    const probeTip = new THREE.Mesh(
      registerGeo(new THREE.ConeGeometry(0.055, 0.36, 16)),
      brass
    );
    probeTip.rotation.z = -0.18;
    registerPart(probeTip, [1.18, 0.95, 0.18], [1.66, 1.24, 0.36]);

    const probeNeg = new THREE.Mesh(
      registerGeo(new THREE.CylinderGeometry(0.06, 0.09, 1.48, 16)),
      darkSteel
    );
    probeNeg.rotation.z = 0.16;
    registerPart(probeNeg, [-1.02, -0.02, 0.18], [-1.46, -0.18, 0.36]);
  }

  return { group, parts, geometries, materials };
}

export default function ToolForge3D({ activeCategory, onSelectPreset }: Props) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [manualPreset, setManualPreset] = useState<ForgePreset | null>(null);
  const [exploded, setExploded] = useState(false);
  const [glReady, setGlReady] = useState(false);
  const [hudAngles, setHudAngles] = useState({ pitch: 12, yaw: -24 });
  const resetTriggerRef = useRef(0);

  const effectivePreset = useMemo<ForgePreset>(() => {
    if (activeCategory) return mapCategoryToPreset(activeCategory);
    if (manualPreset) return manualPreset;
    return "power_tools";
  }, [activeCategory, manualPreset]);

  const explodedRef = useRef(exploded);
  explodedRef.current = exploded;

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const prefersReducedMotion =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    let renderer: THREE.WebGLRenderer | null = null;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: true,
        alpha: true,
        powerPreference: "high-performance",
      });
    } catch {
      return;
    }

    const activeRenderer = renderer;
    activeRenderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    activeRenderer.outputColorSpace = THREE.SRGBColorSpace;
    activeRenderer.toneMapping = THREE.ACESFilmicToneMapping;
    activeRenderer.toneMappingExposure = 1.06;

    const canvas = activeRenderer.domElement;
    canvas.style.width = "100%";
    canvas.style.height = "100%";
    canvas.style.display = "block";
    canvas.setAttribute("aria-hidden", "true");
    container.appendChild(canvas);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(
      36,
      Math.max(container.clientWidth, 1) / Math.max(container.clientHeight, 1),
      0.1,
      50
    );
    camera.position.set(0.15, 0.35, 6.2);

    // Three-point warm workshop lighting
    const hemi = new THREE.HemisphereLight(0xfffbeb, 0xd6d1c7, 1.35);
    scene.add(hemi);

    const keyLight = new THREE.DirectionalLight(0xfff7ed, 2.2);
    keyLight.position.set(4.5, 6.0, 5.0);
    scene.add(keyLight);

    const copperRim = new THREE.DirectionalLight(0xf59e0b, 1.15);
    copperRim.position.set(-4.2, 1.4, -3.5);
    scene.add(copperRim);

    // Custom GLSL Mineral Topographic Shader Plane (warm backdrop harmonizing with #F7F4EE)
    const shaderUniforms = {
      uTime: { value: 0 },
      uPointer: { value: new THREE.Vector2(0, 0) },
      uAccent: { value: new THREE.Color(PRESET_META[effectivePreset].accent) },
    };

    const backdropGeo = new THREE.PlaneGeometry(11, 7, 32, 24);
    const backdropMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: shaderUniforms,
      vertexShader: `
        varying vec2 vUv;
        uniform float uTime;
        uniform vec2 uPointer;
        void main() {
          vUv = uv;
          vec3 pos = position;
          float dist = distance(uv * 2.0 - 1.0, uPointer);
          float ripple = sin(pos.x * 1.4 + uTime * 0.7) * cos(pos.y * 1.4 - uTime * 0.5) * 0.14;
          pos.z += ripple + exp(-dist * 2.4) * 0.22;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);
        }
      `,
      fragmentShader: `
        varying vec2 vUv;
        uniform float uTime;
        uniform vec2 uPointer;
        uniform vec3 uAccent;
        void main() {
          vec2 grid = abs(fract(vUv * 18.0 - 0.5) - 0.5) / fwidth(vUv * 18.0);
          float line = 1.0 - min(min(grid.x, grid.y), 1.0);
          float dist = distance(vUv * 2.0 - 1.0, uPointer);
          float focusGlow = exp(-dist * 2.1) * 0.35;
          vec3 gridCol = mix(vec3(0.78, 0.74, 0.67), uAccent, clamp(focusGlow * 2.2, 0.0, 0.75));
          float edgeFade = smoothstep(0.0, 0.25, vUv.x) * smoothstep(1.0, 0.75, vUv.x)
                         * smoothstep(0.0, 0.25, vUv.y) * smoothstep(1.0, 0.75, vUv.y);
          float alpha = (line * 0.22 + focusGlow * 0.16) * edgeFade;
          gl_FragColor = vec4(gridCol, alpha);
        }
      `,
    });
    const backdropMesh = new THREE.Mesh(backdropGeo, backdropMat);
    backdropMesh.position.set(0, 0, -2.1);
    scene.add(backdropMesh);

    const { group, parts, geometries, materials } = buildPresetAssembly(effectivePreset);
    scene.add(group);

    // Interactive Raycast & Spring State
    const pointer = new THREE.Vector2(0, 0);
    const targetRot = { x: 0.2, y: -0.42 };
    const currentRot = { x: 0.2, y: -0.42 };
    let explodeFactor = explodedRef.current ? 1 : 0;
    let isDragging = false;
    let dragStart = { x: 0, y: 0 };
    let isVisible = true;
    let animFrame = 0;
    let lastHudSync = 0;
    let lastTime = performance.now();

    const resize = () => {
      if (!container) return;
      const w = Math.max(container.clientWidth, 1);
      const h = Math.max(container.clientHeight, 1);
      activeRenderer.setSize(w, h, false);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
    };
    resize();

    const ro = new ResizeObserver(resize);
    ro.observe(container);

    const io = new IntersectionObserver(
      (entries) => {
        isVisible = entries.some((entry) => entry.isIntersecting);
      },
      { threshold: 0.05 }
    );
    io.observe(container);

    const handlePointerMove = (ev: PointerEvent) => {
      const rect = canvas.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;
      const nx = ((ev.clientX - rect.left) / rect.width) * 2 - 1;
      const ny = -((ev.clientY - rect.top) / rect.height) * 2 + 1;
      pointer.set(THREE.MathUtils.clamp(nx, -1, 1), THREE.MathUtils.clamp(ny, -1, 1));
      shaderUniforms.uPointer.value.copy(pointer);

      if (isDragging) {
        const dx = (ev.clientX - dragStart.x) * 0.011;
        const dy = (ev.clientY - dragStart.y) * 0.011;
        dragStart = { x: ev.clientX, y: ev.clientY };
        targetRot.y += dx;
        targetRot.x = THREE.MathUtils.clamp(targetRot.x + dy, -0.85, 0.85);
      } else {
        targetRot.y = -0.38 + pointer.x * 0.36;
        targetRot.x = 0.18 - pointer.y * 0.24;
      }
    };

    const handlePointerDown = (ev: PointerEvent) => {
      isDragging = true;
      dragStart = { x: ev.clientX, y: ev.clientY };
      canvas.setPointerCapture?.(ev.pointerId);
    };

    const handlePointerUp = (ev: PointerEvent) => {
      isDragging = false;
      canvas.releasePointerCapture?.(ev.pointerId);
    };

    const handlePointerLeave = () => {
      if (!isDragging) {
        targetRot.x = 0.2;
        targetRot.y = -0.42;
      }
    };

    canvas.addEventListener("pointermove", handlePointerMove);
    canvas.addEventListener("pointerdown", handlePointerDown);
    canvas.addEventListener("pointerup", handlePointerUp);
    canvas.addEventListener("pointerleave", handlePointerLeave);

    let localResetSeen = resetTriggerRef.current;

    const renderLoop = (now: number) => {
      animFrame = requestAnimationFrame(renderLoop);
      if (!isVisible) return;

      const dt = Math.min((now - lastTime) / 1000, 0.05);
      lastTime = now;

      if (resetTriggerRef.current !== localResetSeen) {
        localResetSeen = resetTriggerRef.current;
        targetRot.x = 0.2;
        targetRot.y = -0.42;
      }

      if (!prefersReducedMotion) {
        shaderUniforms.uTime.value += dt;
        const idleSpin = isDragging ? 0 : Math.sin(shaderUniforms.uTime.value * 0.75) * 0.08;
        currentRot.x += (targetRot.x - currentRot.x) * 0.09;
        currentRot.y += (targetRot.y + idleSpin - currentRot.y) * 0.09;
        group.position.y = Math.sin(shaderUniforms.uTime.value * 1.3) * 0.05;
      } else {
        currentRot.x = targetRot.x;
        currentRot.y = targetRot.y;
        group.position.y = 0;
      }

      group.rotation.x = currentRot.x;
      group.rotation.y = currentRot.y;

      const targetExplode = explodedRef.current ? 1 : 0;
      explodeFactor += (targetExplode - explodeFactor) * (prefersReducedMotion ? 1 : 0.14);

      for (const part of parts) {
        part.mesh.position.lerpVectors(part.rest, part.explode, explodeFactor);
      }

      activeRenderer.render(scene, camera);

      if (now - lastHudSync > 140) {
        lastHudSync = now;
        const pitchDeg = Math.round(THREE.MathUtils.radToDeg(currentRot.x));
        const yawDeg = Math.round(THREE.MathUtils.radToDeg(currentRot.y));
        setHudAngles((prev) =>
          prev.pitch === pitchDeg && prev.yaw === yawDeg
            ? prev
            : { pitch: pitchDeg, yaw: yawDeg }
        );
      }
    };

    // Paint initial frame synchronously before flagging glReady
    group.rotation.set(currentRot.x, currentRot.y, 0);
    activeRenderer.render(scene, camera);
    setGlReady(true);

    animFrame = requestAnimationFrame(renderLoop);

    return () => {
      cancelAnimationFrame(animFrame);
      ro.disconnect();
      io.disconnect();
      canvas.removeEventListener("pointermove", handlePointerMove);
      canvas.removeEventListener("pointerdown", handlePointerDown);
      canvas.removeEventListener("pointerup", handlePointerUp);
      canvas.removeEventListener("pointerleave", handlePointerLeave);

      backdropGeo.dispose();
      backdropMat.dispose();
      geometries.forEach((g) => g.dispose());
      materials.forEach((m) => m.dispose());
      activeRenderer.dispose();
      if (canvas.parentElement === container) {
        container.removeChild(canvas);
      }
    };
  }, [effectivePreset]);

  const meta = PRESET_META[effectivePreset];

  return (
    <div
      data-testid="tool-forge-3d"
      className="relative flex flex-col justify-between overflow-hidden rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-recessed)]/75 workshop-grid-bg shadow-[var(--shadow-workshop)]"
    >
      {/* Top Bezel Header */}
      <div className="relative z-10 flex items-center justify-between border-b border-[var(--border-subtle)] bg-[var(--bg-surface)]/80 px-4 py-2.5 backdrop-blur-xs">
        <div className="flex items-center gap-2">
          <span
            className="h-2 w-2 rounded-full"
            style={{ backgroundColor: meta.accent }}
          />
          <span className="text-xs font-semibold tracking-tight text-[var(--fg-primary)]">
            {meta.label}
          </span>
        </div>
        <span className="font-tabular text-[11px] font-medium text-[var(--fg-muted)]">
          PITCH {hudAngles.pitch}° · YAW {hudAngles.yaw}°
        </span>
      </div>

      {/* Interactive 3D Viewport */}
      <div className="relative h-[280px] w-full sm:h-[320px]">
        {/* Architectural SVG Blueprint Fallback while WebGL mounts */}
        <div
          aria-hidden="true"
          className={`pointer-events-none absolute inset-0 flex items-center justify-center transition-opacity duration-300 ${
            glReady ? "opacity-0" : "opacity-100"
          }`}
        >
          <svg
            viewBox="0 0 240 160"
            className="h-44 w-64 text-[var(--border-strong)]"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.25"
          >
            <circle cx="120" cy="80" r="56" strokeDasharray="4 4" />
            <rect x="64" y="56" width="112" height="48" rx="10" />
            <path d="M176 72h32v16h-32" />
          </svg>
        </div>

        {/* WebGL Mount Node */}
        <div
          ref={containerRef}
          role="img"
          aria-label={`Interactive 3D workshop model: ${meta.label} (${meta.spec}). Drag to inspect or toggle exploded assembly.`}
          className={`h-full w-full cursor-grab active:cursor-grabbing transition-opacity duration-300 ${
            glReady ? "opacity-100" : "opacity-0"
          }`}
        />

        {/* Floating Spec Tag (Bottom Left of Canvas) */}
        <div className="pointer-events-none absolute bottom-3 left-3 z-10 inline-flex items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)]/90 px-2.5 py-1 text-[11px] font-medium text-[var(--fg-secondary)] backdrop-blur-xs">
          <Sparkles className="h-3 w-3 text-[var(--accent)]" />
          <span>{meta.spec}</span>
        </div>
      </div>

      {/* Bottom Interactive Controls Strip */}
      <div className="relative z-10 flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border-subtle)] bg-[var(--bg-surface)]/90 px-3 py-2.5 backdrop-blur-xs">
        <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="3D Tool Presets">
          {(["power_tools", "garden", "electronics"] as ForgePreset[]).map((key) => {
            const active = effectivePreset === key;
            return (
              <button
                key={key}
                type="button"
                onClick={() => {
                  setManualPreset(key);
                  onSelectPreset?.(key);
                }}
                aria-pressed={active}
                className={`btn-tactile rounded-lg px-2.5 py-1.5 text-xs font-semibold ${
                  active
                    ? "bg-[var(--bg-ink)] text-white"
                    : "bg-[var(--bg-canvas)] text-[var(--fg-secondary)] border border-[var(--border-subtle)] hover:border-[var(--border-strong)]"
                }`}
              >
                {PRESET_META[key].short}
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setExploded((prev) => !prev)}
            aria-pressed={exploded}
            className={`btn-tactile inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-semibold ${
              exploded
                ? "bg-[var(--accent)] text-white"
                : "border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--fg-secondary)] hover:bg-[var(--bg-recessed)]"
            }`}
          >
            <Layers className="h-3.5 w-3.5" />
            {exploded ? "Assemble" : "Explode"}
          </button>
          <button
            type="button"
            onClick={() => {
              resetTriggerRef.current += 1;
              setExploded(false);
            }}
            title="Reset 3D orientation"
            aria-label="Reset 3D orientation"
            className="btn-tactile inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--fg-secondary)] hover:bg-[var(--bg-recessed)]"
          >
            <RotateCcw className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>
    </div>
  );
}
