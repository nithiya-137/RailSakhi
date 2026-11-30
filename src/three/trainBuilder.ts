import * as THREE from 'three';
import { createSoftGlowTexture } from './materials.ts';

export interface ExpressTrainAssembly {
  group: THREE.Group;
  wheels: THREE.Mesh[];
  totalLength: number;
  dispose: () => void;
}

function createCoachHullProfile(width: number, height: number): THREE.Shape {
  const hw = width / 2;
  const shape = new THREE.Shape();
  // Aerodynamic high-speed rail cross-section with lower skirt tumblehome & arched roof crown
  shape.moveTo(-hw + 0.18, 0);
  shape.lineTo(hw - 0.18, 0);
  shape.lineTo(hw, 0.34);
  shape.lineTo(hw, height - 0.62);
  shape.quadraticCurveTo(hw - 0.06, height - 0.14, hw - 0.56, height);
  shape.quadraticCurveTo(0, height + 0.12, -hw + 0.56, height);
  shape.quadraticCurveTo(-hw + 0.06, height - 0.14, -hw, height - 0.62);
  shape.lineTo(-hw, 0.34);
  shape.closePath();
  return shape;
}

/**
 * Samples points around the coach cross-section perimeter (closed loop)
 * so we can loft a true 3D doubly-tapered aerodynamic bullet nose.
 */
function sampleCrossSectionLoop(halfW: number, height: number): [number, number][] {
  const pts: [number, number][] = [];
  // Right lower skirt -> right wall -> right roof crown -> center crown -> left crown -> left wall -> left skirt
  const steps = 6;
  pts.push([0, 0]);
  pts.push([halfW * 0.84, 0]);
  pts.push([halfW, 0.34]);
  pts.push([halfW, height * 0.48]);
  pts.push([halfW * 0.99, height - 0.62]);

  for (let i = 1; i <= steps; i++) {
    const t = i / steps;
    const x = THREE.MathUtils.lerp(halfW * 0.99, halfW * 0.54, t);
    const y = THREE.MathUtils.lerp(height - 0.62, height, Math.sin((t * Math.PI) / 2));
    pts.push([x, y]);
  }
  pts.push([0, height + 0.11]);
  for (let i = 1; i <= steps; i++) {
    const t = i / steps;
    const x = THREE.MathUtils.lerp(-halfW * 0.54, -halfW * 0.99, t);
    const y = THREE.MathUtils.lerp(height, height - 0.62, 1 - Math.cos((t * Math.PI) / 2));
    pts.push([x, y]);
  }

  pts.push([-halfW, height * 0.48]);
  pts.push([-halfW, 0.34]);
  pts.push([-halfW * 0.84, 0]);
  return pts;
}

/**
 * Generates a true 3D doubly-tapered bullet nose BufferGeometry starting at z = 0
 * (matching the coach hull cross section) and tapering cleanly to z = noseLength.
 */
function createBulletNoseGeometry(
  carWidth: number,
  carHeight: number,
  bodyBottomY: number,
  noseLength = 4.65,
): THREE.BufferGeometry {
  const hw = carWidth / 2;
  const baseRing = sampleCrossSectionLoop(hw, carHeight);
  const ringCount = baseRing.length;
  const slices = 24;

  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let s = 0; s <= slices; s++) {
    const t = s / slices;
    const z = t * noseLength;

    // Smooth aerodynamic planform taper in width + duckbill profile in height
    const wScale = Math.pow(Math.max(0.025, 1 - t * 0.94), 0.54);
    const yBottom = bodyBottomY + 0.06 * t + 0.32 * Math.pow(t, 2.8);
    const topTarget = 0.52;
    const hScale = Math.max(0.06, 1 - Math.pow(t, 1.32) * (1 - topTarget / carHeight));

    for (let r = 0; r < ringCount; r++) {
      const [bx, by] = baseRing[r];
      const normY = by / carHeight;
      const x = bx * wScale;
      const y = yBottom + normY * (carHeight * hScale);

      positions.push(x, y, z);
      uvs.push(r / ringCount, t);
    }
  }

  for (let s = 0; s < slices; s++) {
    const rowA = s * ringCount;
    const rowB = (s + 1) * ringCount;
    for (let r = 0; r < ringCount; r++) {
      const nextR = (r + 1) % ringCount;
      const a = rowA + r;
      const b = rowA + nextR;
      const c = rowB + nextR;
      const d = rowB + r;
      indices.push(a, b, c, a, c, d);
    }
  }

  // Cap front tip smoothly
  const tipCenterIdx = positions.length / 3;
  const tipZ = noseLength + 0.08;
  const tipY = bodyBottomY + 0.44;
  positions.push(0, tipY, tipZ);
  uvs.push(0.5, 1);

  const lastRow = slices * ringCount;
  for (let r = 0; r < ringCount; r++) {
    const nextR = (r + 1) % ringCount;
    indices.push(lastRow + r, lastRow + nextR, tipCenterIdx);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Generates a curved flush panoramic cockpit windshield conforming to the nose slope.
 */
function createCurvedWindshieldGeometry(
  carWidth: number,
  carHeight: number,
  bodyBottomY: number,
  noseLength = 4.65,
): THREE.BufferGeometry {
  const hw = carWidth / 2;
  const zSteps = 8;
  const xSteps = 12;
  const positions: number[] = [];
  const indices: number[] = [];

  for (let zs = 0; zs <= zSteps; zs++) {
    const t = THREE.MathUtils.lerp(0.16, 0.56, zs / zSteps);
    const z = t * noseLength;
    const wScale = Math.pow(Math.max(0.025, 1 - t * 0.94), 0.54);
    const yBottom = bodyBottomY + 0.06 * t + 0.32 * Math.pow(t, 2.8);
    const topTarget = 0.52;
    const hScale = Math.max(0.06, 1 - Math.pow(t, 1.32) * (1 - topTarget / carHeight));
    const maxSpanX = hw * wScale * 0.78;
    const crownY = yBottom + carHeight * hScale;

    for (let xs = 0; xs <= xSteps; xs++) {
      const u = (xs / xSteps) * 2 - 1; // -1..1
      const x = u * maxSpanX;
      // Follow curved windshield arch slightly proud of nose surface
      const archDrop = u * u * 0.14;
      const y = crownY - archDrop + 0.025;
      positions.push(x, y, z + 0.015);
    }
  }

  const rowStride = xSteps + 1;
  for (let zs = 0; zs < zSteps; zs++) {
    for (let xs = 0; xs < xSteps; xs++) {
      const a = zs * rowStride + xs;
      const b = a + 1;
      const c = a + rowStride + 1;
      const d = a + rowStride;
      indices.push(a, d, c, a, c, b);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Procedural metallic brushed-aluminum hull + roughness textures (zero 404 external assets).
 */
function createTrainHullTextures(maxAnisotropy: number): {
  map: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
} {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  // Pearl-silver metallic composite base
  const grad = ctx.createLinearGradient(0, 0, 0, 512);
  grad.addColorStop(0, '#f3f7fc');
  grad.addColorStop(0.45, '#e2ebf6');
  grad.addColorStop(0.85, '#cbd8ea');
  grad.addColorStop(1, '#9fb2cc');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 512);

  // Subtle horizontal brushed-aluminum micro-grain
  ctx.fillStyle = 'rgba(255,255,255,0.08)';
  for (let y = 0; y < 512; y += 3) {
    if ((y * 7) % 5 === 0) {
      ctx.fillRect(0, y, 512, 1);
    }
  }

  // Crisp vertical & horizontal fuselage panel expansion seams
  ctx.strokeStyle = 'rgba(15, 23, 42, 0.14)';
  ctx.lineWidth = 2;
  for (let x = 64; x < 512; x += 128) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, 512);
    ctx.stroke();
  }
  ctx.beginPath();
  ctx.moveTo(0, 148);
  ctx.lineTo(512, 148);
  ctx.moveTo(0, 368);
  ctx.lineTo(512, 368);
  ctx.stroke();

  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.ClampToEdgeWrapping;
  map.anisotropy = maxAnisotropy;

  // Linear roughness map for panel seams vs lacquered aluminum body
  const rCanvas = document.createElement('canvas');
  rCanvas.width = 256;
  rCanvas.height = 256;
  const rCtx = rCanvas.getContext('2d')!;
  rCtx.fillStyle = '#383838'; // ~0.22 glossy clearcoat aluminum
  rCtx.fillRect(0, 0, 256, 256);
  rCtx.strokeStyle = '#999999'; // rougher panel seams
  rCtx.lineWidth = 2;
  for (let x = 32; x < 256; x += 64) {
    rCtx.beginPath();
    rCtx.moveTo(x, 0);
    rCtx.lineTo(x, 256);
    rCtx.stroke();
  }

  const roughnessMap = new THREE.CanvasTexture(rCanvas);
  roughnessMap.wrapS = THREE.RepeatWrapping;
  roughnessMap.wrapT = THREE.ClampToEdgeWrapping;

  return { map, roughnessMap };
}

function createCoachLedTexture(code: string, routeLabel: string, maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 64;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#040812';
  ctx.fillRect(0, 0, 256, 64);
  ctx.strokeStyle = '#1e293b';
  ctx.lineWidth = 3;
  ctx.strokeRect(2, 2, 252, 60);

  ctx.fillStyle = '#38bdf8';
  ctx.font = 'bold 26px monospace';
  ctx.fillText(code, 14, 41);

  ctx.fillStyle = '#fde68a';
  ctx.font = 'bold 17px sans-serif';
  ctx.fillText(routeLabel, 74, 39);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

export function buildExpressTrain(
  isSoftwareGl: boolean,
  includeHeadlightCone = true,
  maxAnisotropy = 4,
): ExpressTrainAssembly {
  const trainGroup = new THREE.Group();
  const wheels: THREE.Mesh[] = [];
  const disposables: { dispose: () => void }[] = [];

  const hullTex = createTrainHullTextures(maxAnisotropy);
  disposables.push(hullTex.map, hullTex.roughnessMap);

  // Calibrated PBR materials with clear roughness/metalness contrast
  const hullMat = new THREE.MeshPhysicalMaterial({
    color: 0xf4f8fd,
    map: hullTex.map,
    roughnessMap: hullTex.roughnessMap,
    metalness: 0.42,
    roughness: 0.24,
    clearcoat: isSoftwareGl ? 0.25 : 0.92,
    clearcoatRoughness: 0.11,
  });

  const noseShellMat = new THREE.MeshPhysicalMaterial({
    color: 0xe6effa,
    metalness: 0.45,
    roughness: 0.16,
    clearcoat: isSoftwareGl ? 0.3 : 1.0,
    clearcoatRoughness: 0.08,
  });

  const navyTrimMat = new THREE.MeshPhysicalMaterial({
    color: 0x0a1c3f,
    metalness: 0.62,
    roughness: 0.18,
    clearcoat: isSoftwareGl ? 0.2 : 0.92,
  });

  const windowBandMat = new THREE.MeshPhysicalMaterial({
    color: 0x060c1a,
    metalness: 0.28,
    roughness: 0.05,
    clearcoat: 1.0,
    clearcoatRoughness: 0.04,
  });

  const windowFrameMat = new THREE.MeshStandardMaterial({
    color: 0x94a3b8,
    metalness: 0.88,
    roughness: 0.24,
  });

  const cyanLiveryMat = new THREE.MeshStandardMaterial({
    color: 0x0ea5e9,
    emissive: 0x0284c7,
    emissiveIntensity: 0.24,
    roughness: 0.28,
    metalness: 0.35,
  });

  const goldPinstripeMat = new THREE.MeshStandardMaterial({
    color: 0xfbbf24,
    emissive: 0xd97706,
    emissiveIntensity: 0.18,
    roughness: 0.28,
    metalness: 0.65,
  });

  const cyanDrlMat = new THREE.MeshStandardMaterial({
    color: 0x67e8f9,
    emissive: 0x22d3ee,
    emissiveIntensity: 0.88,
    roughness: 0.22,
  });

  const windowInteriorGlowMat = new THREE.MeshStandardMaterial({
    color: 0xe0f2fe,
    emissive: 0x7dd3fc,
    emissiveIntensity: 0.34,
    roughness: 0.24,
    metalness: 0.08,
  });

  const warmCabinMat = new THREE.MeshStandardMaterial({
    color: 0xfef3c7,
    emissive: 0xfcd34d,
    emissiveIntensity: 0.3,
    roughness: 0.26,
  });

  const roofMat = new THREE.MeshStandardMaterial({
    color: 0x243247,
    metalness: 0.62,
    roughness: 0.52,
  });

  const bogieMat = new THREE.MeshStandardMaterial({
    color: 0x0e1525,
    metalness: 0.72,
    roughness: 0.72,
  });

  const rubberMat = new THREE.MeshStandardMaterial({
    color: 0x111827,
    metalness: 0.06,
    roughness: 0.9,
  });

  const wheelSteelMat = new THREE.MeshStandardMaterial({
    color: 0xdbe3ee,
    metalness: 0.94,
    roughness: 0.19,
  });

  const brakeDiscMat = new THREE.MeshStandardMaterial({
    color: 0x94a3b8,
    metalness: 0.85,
    roughness: 0.36,
  });

  const caliperMat = new THREE.MeshStandardMaterial({
    color: 0xd97706,
    metalness: 0.45,
    roughness: 0.42,
  });

  const doorGlowMat = new THREE.MeshStandardMaterial({
    color: 0x34d399,
    emissive: 0x10b981,
    emissiveIntensity: 0.52,
    roughness: 0.26,
  });

  const headlightMat = new THREE.MeshStandardMaterial({
    color: 0xf8fafc,
    emissive: 0xfef9c3,
    emissiveIntensity: 1.15,
    roughness: 0.12,
  });

  const headlampHaloTex = createSoftGlowTexture();
  const headlampHaloMat = new THREE.MeshBasicMaterial({
    map: headlampHaloTex,
    color: 0xfef3c7,
    transparent: true,
    opacity: 0.38,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
  });

  const beamConeMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    uniforms: {
      uColor: { value: new THREE.Color(0xe0f2fe) },
      uOpacity: { value: 0.095 },
    },
    vertexShader: `
      varying vec2 vUv;
      varying vec3 vNormalView;
      varying vec3 vViewPos;
      void main() {
        vUv = uv;
        vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
        vViewPos = -mvPosition.xyz;
        vNormalView = normalize(normalMatrix * normal);
        gl_Position = projectionMatrix * mvPosition;
      }
    `,
    fragmentShader: `
      uniform vec3 uColor;
      uniform float uOpacity;
      varying vec2 vUv;
      varying vec3 vNormalView;
      varying vec3 vViewPos;
      void main() {
        vec3 viewDir = normalize(vViewPos);
        float edgeFade = pow(abs(dot(normalize(vNormalView), viewDir)), 1.85);
        float nearFade = smoothstep(0.0, 0.12, 1.0 - vUv.y);
        float farFade = smoothstep(0.0, 0.92, vUv.y);
        float alpha = uOpacity * edgeFade * nearFade * farFade;
        gl_FragColor = vec4(uColor, alpha);
      }
    `,
  });

  const tailLightMat = new THREE.MeshStandardMaterial({
    color: 0xef4444,
    emissive: 0xef4444,
    emissiveIntensity: 0.95,
    roughness: 0.24,
  });

  disposables.push(
    hullMat,
    noseShellMat,
    navyTrimMat,
    windowBandMat,
    windowFrameMat,
    cyanLiveryMat,
    goldPinstripeMat,
    cyanDrlMat,
    windowInteriorGlowMat,
    warmCabinMat,
    roofMat,
    bogieMat,
    rubberMat,
    wheelSteelMat,
    brakeDiscMat,
    caliperMat,
    doorGlowMat,
    headlightMat,
    headlampHaloTex,
    headlampHaloMat,
    beamConeMat,
    tailLightMat,
  );

  // Flanged LatheGeometry railway wheel profile
  const wheelProfile = [
    new THREE.Vector2(0.06, -0.06),
    new THREE.Vector2(0.365, -0.06),
    new THREE.Vector2(0.375, 0.03),
    new THREE.Vector2(0.415, 0.048), // inner flange
    new THREE.Vector2(0.415, 0.065),
    new THREE.Vector2(0.06, 0.065),
  ];
  const wheelGeo = new THREE.LatheGeometry(wheelProfile, 24);
  wheelGeo.rotateZ(Math.PI / 2);

  const brakeDiscGeo = new THREE.CylinderGeometry(0.24, 0.24, 0.03, 20);
  brakeDiscGeo.rotateZ(Math.PI / 2);
  const caliperGeo = new THREE.BoxGeometry(0.09, 0.14, 0.13);
  const wheelHubGeo = new THREE.CylinderGeometry(0.14, 0.16, 0.18, 14);
  wheelHubGeo.rotateZ(Math.PI / 2);
  const axleGeo = new THREE.CylinderGeometry(0.075, 0.075, 1.56, 12);
  axleGeo.rotateZ(Math.PI / 2);
  const bogieSideBeamGeo = new THREE.BoxGeometry(0.14, 0.24, 2.72);
  const bogieCrossBeamGeo = new THREE.BoxGeometry(1.76, 0.26, 0.56);
  const springCoilGeo = new THREE.TorusGeometry(0.085, 0.022, 8, 14);
  springCoilGeo.rotateX(Math.PI / 2);
  const airBellowGeo = new THREE.CylinderGeometry(0.22, 0.24, 0.22, 16);
  const damperGeo = new THREE.CylinderGeometry(0.032, 0.032, 0.62, 8);
  const axleBoxGeo = new THREE.BoxGeometry(0.18, 0.22, 0.26);

  const carWidth = 2.74;
  const carHeight = 3.02;
  const railTopY = 0.24;
  const bodyBottomY = railTopY + 0.68;

  const hullProfile = createCoachHullProfile(carWidth, carHeight);

  // Streamlined beveled roof HVAC shroud
  const hvacShape = new THREE.Shape();
  hvacShape.moveTo(-2.1, 0);
  hvacShape.lineTo(2.1, 0);
  hvacShape.lineTo(1.75, 0.26);
  hvacShape.lineTo(-1.75, 0.26);
  hvacShape.closePath();
  const hvacPodGeo = new THREE.ExtrudeGeometry(hvacShape, {
    depth: 1.56,
    bevelEnabled: true,
    bevelThickness: 0.04,
    bevelSize: 0.04,
    bevelSegments: 2,
  });
  hvacPodGeo.rotateY(Math.PI / 2);
  hvacPodGeo.translate(-0.78, 0, 0);

  const fanRingGeo = new THREE.CylinderGeometry(0.36, 0.36, 0.05, 18);
  const fanBladeGeo = new THREE.BoxGeometry(0.56, 0.02, 0.08);
  const windowFrameGeo = new THREE.BoxGeometry(0.055, 0.84, 1.48);
  const windowGlassGeo = new THREE.BoxGeometry(0.062, 0.72, 1.36);
  const windowMullionGeo = new THREE.BoxGeometry(0.068, 0.74, 0.05);
  const doorGeo = new THREE.BoxGeometry(0.055, 2.08, 1.02);
  const doorGasketGeo = new THREE.BoxGeometry(0.05, 2.12, 1.08);
  const doorGlassGeo = new THREE.BoxGeometry(0.065, 0.72, 0.26);
  const doorTrimGeo = new THREE.BoxGeometry(0.068, 0.055, 0.86);
  const doorStepGeo = new THREE.BoxGeometry(0.14, 0.06, 1.04);
  const gangwayBellowGeo = new THREE.BoxGeometry(1.78, 2.42, 0.11);
  const couplerShellGeo = new THREE.BoxGeometry(1.22, 2.08, 0.78);
  const ledScreenGeo = new THREE.BoxGeometry(0.04, 0.16, 0.72);
  const airTankGeo = new THREE.CylinderGeometry(0.18, 0.18, 1.35, 14);
  airTankGeo.rotateX(Math.PI / 2);
  const finGeo = new THREE.BoxGeometry(1.88, 0.32, 0.06);

  disposables.push(
    wheelGeo,
    brakeDiscGeo,
    caliperGeo,
    wheelHubGeo,
    axleGeo,
    bogieSideBeamGeo,
    bogieCrossBeamGeo,
    springCoilGeo,
    airBellowGeo,
    damperGeo,
    axleBoxGeo,
    hvacPodGeo,
    fanRingGeo,
    fanBladeGeo,
    windowFrameGeo,
    windowGlassGeo,
    windowMullionGeo,
    doorGeo,
    doorGasketGeo,
    doorGlassGeo,
    doorTrimGeo,
    doorStepGeo,
    gangwayBellowGeo,
    couplerShellGeo,
    ledScreenGeo,
    airTankGeo,
    finGeo,
  );

  function addBogie(parent: THREE.Group, zPos: number) {
    const bogie = new THREE.Group();
    bogie.position.set(0, railTopY + 0.37, zPos);

    // Dual cast-steel bogie side frames + center bolster crossbeam
    for (const bx of [-0.88, 0.88]) {
      const sideBeam = new THREE.Mesh(bogieSideBeamGeo, bogieMat);
      sideBeam.position.set(bx, 0.08, 0);
      sideBeam.castShadow = true;
      bogie.add(sideBeam);

      // Secondary pneumatic air-spring bellow
      const bellow = new THREE.Mesh(airBellowGeo, rubberMat);
      bellow.position.set(bx * 0.88, 0.28, 0);
      bogie.add(bellow);

      // Diagonal hydraulic yaw damper
      const damper = new THREE.Mesh(damperGeo, caliperMat);
      damper.position.set(bx * 1.03, 0.18, 0.32);
      damper.rotation.x = 1.18;
      bogie.add(damper);
    }

    const crossBeam = new THREE.Mesh(bogieCrossBeamGeo, bogieMat);
    crossBeam.position.set(0, 0.12, 0);
    bogie.add(crossBeam);

    for (const wz of [-0.94, 0.94]) {
      const axle = new THREE.Mesh(axleGeo, bogieMat);
      axle.position.set(0, 0, wz);
      bogie.add(axle);

      for (const side of [-0.75, 0.75]) {
        const wheel = new THREE.Mesh(wheelGeo, wheelSteelMat);
        wheel.position.set(side, 0, wz);
        wheel.castShadow = true;
        bogie.add(wheel);
        wheels.push(wheel);

        const hub = new THREE.Mesh(wheelHubGeo, navyTrimMat);
        hub.position.set(side, 0, wz);
        bogie.add(hub);

        // Axle-box bearing + stacked helical coil springs
        const axleBox = new THREE.Mesh(axleBoxGeo, bogieMat);
        axleBox.position.set(side * 1.15, 0.04, wz);
        bogie.add(axleBox);

        for (let sp = 0; sp < 3; sp++) {
          const coil = new THREE.Mesh(springCoilGeo, wheelSteelMat);
          coil.position.set(side * 1.15, 0.16 + sp * 0.055, wz);
          bogie.add(coil);
        }

        // Inboard ventilated brake disc + caliper
        const disc = new THREE.Mesh(brakeDiscGeo, brakeDiscMat);
        disc.position.set(side * 0.62, 0, wz);
        bogie.add(disc);

        const caliper = new THREE.Mesh(caliperGeo, caliperMat);
        caliper.position.set(side * 0.62, 0.19, wz);
        bogie.add(caliper);
      }
    }
    parent.add(bogie);
  }

  function addUnderbodyEquipment(parent: THREE.Group, centerZ: number) {
    const eq = new THREE.Group();
    eq.position.set(0, bodyBottomY - 0.24, centerZ);
    for (const tx of [-0.62, 0.62]) {
      const tank = new THREE.Mesh(airTankGeo, roofMat);
      tank.position.set(tx, 0, -0.8);
      eq.add(tank);
    }
    for (let f = 0; f < 6; f++) {
      const fin = new THREE.Mesh(finGeo, bogieMat);
      fin.position.set(0, 0, 0.35 + f * 0.24);
      eq.add(fin);
    }
    parent.add(eq);
  }

  // 1. Lead Sculpted Doubly-Tapered Bullet Nose Locomotive + Executive Coach
  const leadCar = new THREE.Group();
  const leadHullLen = 10.6;
  const leadHullGeo = new THREE.ExtrudeGeometry(hullProfile, {
    depth: leadHullLen,
    bevelEnabled: true,
    bevelThickness: 0.06,
    bevelSize: 0.04,
    bevelSegments: 2,
  });
  leadHullGeo.translate(0, bodyBottomY, -6.9);
  disposables.push(leadHullGeo);

  const leadHull = new THREE.Mesh(leadHullGeo, hullMat);
  leadHull.castShadow = true;
  leadHull.receiveShadow = true;
  leadCar.add(leadHull);

  // True 3D Doubly-Tapered Aerodynamic Bullet Nose starting flush at z = 3.7
  const noseLen = 4.65;
  const noseGeo = createBulletNoseGeometry(carWidth, carHeight, bodyBottomY, noseLen);
  noseGeo.translate(0, 0, 3.7);
  disposables.push(noseGeo);

  const noseMesh = new THREE.Mesh(noseGeo, noseShellMat);
  noseMesh.castShadow = true;
  noseMesh.receiveShadow = true;
  leadCar.add(noseMesh);

  // Swept Midnight-Sapphire Nose Mask + Coupler Hatch Seam
  const noseMaskGeo = createBulletNoseGeometry(carWidth * 0.92, carHeight * 0.64, bodyBottomY + 0.06, noseLen * 0.94);
  noseMaskGeo.translate(0, 0, 4.02);
  disposables.push(noseMaskGeo);
  const noseMask = new THREE.Mesh(noseMaskGeo, navyTrimMat);
  leadCar.add(noseMask);

  // Curved Panoramic Cockpit Windshield + Wiper Blades
  const windshieldGeo = createCurvedWindshieldGeometry(carWidth, carHeight, bodyBottomY, noseLen);
  windshieldGeo.translate(0, 0, 3.7);
  disposables.push(windshieldGeo);
  const windshield = new THREE.Mesh(windshieldGeo, windowBandMat);
  leadCar.add(windshield);

  // Subtle internal cockpit instrument panel glow behind windshield
  const cockpitGlowGeo = new THREE.BoxGeometry(1.15, 0.16, 0.42);
  const wiperGeo = new THREE.BoxGeometry(0.03, 0.02, 0.72);
  disposables.push(cockpitGlowGeo, wiperGeo);
  const cockpitGlow = new THREE.Mesh(cockpitGlowGeo, cyanDrlMat);
  cockpitGlow.position.set(0, bodyBottomY + 1.98, 5.28);
  leadCar.add(cockpitGlow);

  for (const wx of [-0.36, 0.36]) {
    const wiper = new THREE.Mesh(wiperGeo, bogieMat);
    wiper.position.set(wx, bodyBottomY + 1.86, 5.65);
    wiper.rotation.set(0.58, wx > 0 ? -0.18 : 0.18, 0);
    leadCar.add(wiper);
  }

  // Lower Aerodynamic Snowplow / Cowcatcher Skirt
  const plowShape = new THREE.Shape();
  plowShape.moveTo(-1.12, 0);
  plowShape.lineTo(1.12, 0);
  plowShape.lineTo(0.84, 0.44);
  plowShape.lineTo(-0.84, 0.44);
  plowShape.closePath();
  const plowGeo = new THREE.ExtrudeGeometry(plowShape, {
    depth: 2.35,
    bevelEnabled: true,
    bevelThickness: 0.08,
    bevelSize: 0.06,
    bevelSegments: 2,
  });
  disposables.push(plowGeo);
  const plow = new THREE.Mesh(plowGeo, bogieMat);
  plow.position.set(0, bodyBottomY - 0.34, 5.45);
  leadCar.add(plow);

  // Swept Electric-Cyan & Gold Nose Cheek Light Blades
  const drlCurveL = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-carWidth / 2 + 0.06, bodyBottomY + 0.92, 3.85),
    new THREE.Vector3(-carWidth / 2 + 0.24, bodyBottomY + 0.78, 5.65),
    new THREE.Vector3(-0.62, bodyBottomY + 0.62, 7.65),
  ]);
  const drlCurveR = new THREE.CatmullRomCurve3([
    new THREE.Vector3(carWidth / 2 - 0.06, bodyBottomY + 0.92, 3.85),
    new THREE.Vector3(carWidth / 2 - 0.24, bodyBottomY + 0.78, 5.65),
    new THREE.Vector3(0.62, bodyBottomY + 0.62, 7.65),
  ]);
  const drlGeoL = new THREE.TubeGeometry(drlCurveL, 32, 0.04, 12, false);
  const drlGeoR = new THREE.TubeGeometry(drlCurveR, 32, 0.04, 12, false);
  disposables.push(drlGeoL, drlGeoR);
  leadCar.add(new THREE.Mesh(drlGeoL, cyanDrlMat), new THREE.Mesh(drlGeoR, cyanDrlMat));

  // Twin Recessed Projector Headlamps + Soft Radial Halos + Smooth Volumetric Beam Cones
  const hlHousingGeo = new THREE.CylinderGeometry(0.18, 0.22, 0.22, 22);
  hlHousingGeo.rotateX(Math.PI / 2);
  const hlLensGeo = new THREE.CylinderGeometry(0.13, 0.13, 0.08, 22);
  hlLensGeo.rotateX(Math.PI / 2);
  const hlHaloGeo = new THREE.PlaneGeometry(0.95, 0.95);
  const beamConeGeo = new THREE.ConeGeometry(1.75, 13.5, 32, 1, true);
  beamConeGeo.translate(0, -6.75, 0);
  beamConeGeo.rotateX(-Math.PI / 2);
  disposables.push(hlHousingGeo, hlLensGeo, hlHaloGeo, beamConeGeo);

  for (const hx of [-0.56, 0.56]) {
    const housing = new THREE.Mesh(hlHousingGeo, bogieMat);
    housing.position.set(hx, bodyBottomY + 0.58, 7.68);
    housing.rotation.y = hx > 0 ? 0.18 : -0.18;
    leadCar.add(housing);

    const lens = new THREE.Mesh(hlLensGeo, headlightMat);
    lens.position.set(hx, bodyBottomY + 0.58, 7.77);
    lens.rotation.y = hx > 0 ? 0.18 : -0.18;
    leadCar.add(lens);

    const halo = new THREE.Mesh(hlHaloGeo, headlampHaloMat);
    halo.position.set(hx, bodyBottomY + 0.58, 7.82);
    halo.rotation.y = hx > 0 ? 0.18 : -0.18;
    leadCar.add(halo);

    if (includeHeadlightCone) {
      const cone = new THREE.Mesh(beamConeGeo, beamConeMat);
      cone.position.set(hx, bodyBottomY + 0.54, 7.82);
      leadCar.add(cone);
    }
  }

  // Continuous side livery band + gold pinstripe + glossy glass band + framed windows
  const leadStripeGeo = new THREE.BoxGeometry(0.05, 0.22, leadHullLen + 0.4);
  const leadGoldGeo = new THREE.BoxGeometry(0.056, 0.05, leadHullLen + 0.4);
  const leadBandGeo = new THREE.BoxGeometry(0.036, 1.02, leadHullLen - 0.5);
  const ledTexLead = createCoachLedTexture('E1', 'EXPRESS · PF 2', maxAnisotropy);
  const ledMatLead = new THREE.MeshStandardMaterial({
    map: ledTexLead,
    emissiveMap: ledTexLead,
    emissive: 0xffffff,
    emissiveIntensity: 0.62,
    roughness: 0.24,
  });
  disposables.push(leadStripeGeo, leadGoldGeo, leadBandGeo, ledTexLead, ledMatLead);

  for (const sx of [-carWidth / 2 - 0.015, carWidth / 2 + 0.015]) {
    const stripe = new THREE.Mesh(leadStripeGeo, cyanLiveryMat);
    stripe.position.set(sx, bodyBottomY + 0.9, -1.6);
    leadCar.add(stripe);

    const goldLine = new THREE.Mesh(leadGoldGeo, goldPinstripeMat);
    goldLine.position.set(sx * 1.002, bodyBottomY + 1.04, -1.6);
    leadCar.add(goldLine);

    const band = new THREE.Mesh(leadBandGeo, windowBandMat);
    band.position.set(sx, bodyBottomY + 1.72, -1.55);
    leadCar.add(band);

    for (let w = 0; w < 5; w++) {
      const wz = -4.9 + w * 1.85;
      const frame = new THREE.Mesh(windowFrameGeo, windowFrameMat);
      frame.position.set(sx * 1.003, bodyBottomY + 1.72, wz);
      leadCar.add(frame);

      const win = new THREE.Mesh(windowGlassGeo, w % 2 === 0 ? windowInteriorGlowMat : warmCabinMat);
      win.position.set(sx * 1.005, bodyBottomY + 1.72, wz);
      leadCar.add(win);

      const mullion = new THREE.Mesh(windowMullionGeo, bogieMat);
      mullion.position.set(sx * 1.008, bodyBottomY + 1.72, wz);
      leadCar.add(mullion);
    }

    // Flush plug door + rubber gasket + LED destination display
    const gasket = new THREE.Mesh(doorGasketGeo, rubberMat);
    gasket.position.set(sx * 1.001, bodyBottomY + 1.08, -6.12);
    leadCar.add(gasket);

    const door = new THREE.Mesh(doorGeo, navyTrimMat);
    door.position.set(sx * 1.004, bodyBottomY + 1.08, -6.12);
    leadCar.add(door);

    const doorGlass = new THREE.Mesh(doorGlassGeo, windowInteriorGlowMat);
    doorGlass.position.set(sx * 1.008, bodyBottomY + 1.46, -6.12);
    leadCar.add(doorGlass);

    const doorLight = new THREE.Mesh(doorTrimGeo, doorGlowMat);
    doorLight.position.set(sx * 1.008, bodyBottomY + 2.18, -6.12);
    leadCar.add(doorLight);

    const doorStep = new THREE.Mesh(doorStepGeo, wheelSteelMat);
    doorStep.position.set(sx * 0.99, bodyBottomY + 0.02, -6.12);
    leadCar.add(doorStep);

    const ledBoard = new THREE.Mesh(ledScreenGeo, ledMatLead);
    ledBoard.position.set(sx * 1.008, bodyBottomY + 1.98, -5.25);
    leadCar.add(ledBoard);
  }

  // Streamlined Roof HVAC Pod + Cooling Fan Blades
  const hvac1 = new THREE.Mesh(hvacPodGeo, roofMat);
  hvac1.position.set(0, bodyBottomY + carHeight + 0.04, -3.4);
  leadCar.add(hvac1);
  for (const fz of [-4.4, -2.4]) {
    const fan = new THREE.Mesh(fanRingGeo, bogieMat);
    fan.position.set(0, bodyBottomY + carHeight + 0.31, fz);
    leadCar.add(fan);
    const blade = new THREE.Mesh(fanBladeGeo, wheelSteelMat);
    blade.position.set(0, bodyBottomY + carHeight + 0.33, fz);
    blade.rotation.y = fz > -3 ? 0.6 : -0.4;
    leadCar.add(blade);
  }

  // Ribbed LatheGeometry ceramic insulators + multi-link diamond pantograph + roof busbar
  const insulatorPoints = [
    new THREE.Vector2(0, 0),
    new THREE.Vector2(0.11, 0),
    new THREE.Vector2(0.065, 0.07),
    new THREE.Vector2(0.11, 0.14),
    new THREE.Vector2(0.065, 0.21),
    new THREE.Vector2(0.11, 0.28),
    new THREE.Vector2(0.075, 0.34),
    new THREE.Vector2(0, 0.34),
  ];
  const insulatorGeo = new THREE.LatheGeometry(insulatorPoints, 14);
  disposables.push(insulatorGeo);
  for (const ix of [-0.46, 0.46]) {
    const ins = new THREE.Mesh(insulatorGeo, wheelSteelMat);
    ins.position.set(ix, bodyBottomY + carHeight + 0.06, 0.65);
    leadCar.add(ins);
  }

  const pantoCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, bodyBottomY + carHeight + 0.38, 0.65),
    new THREE.Vector3(0, bodyBottomY + carHeight + 1.18, -0.52),
    new THREE.Vector3(0, bodyBottomY + carHeight + 1.76, 0.42),
  ]);
  const pantoGeo = new THREE.TubeGeometry(pantoCurve, 18, 0.042, 8, false);
  const collectorGeo = new THREE.BoxGeometry(1.48, 0.055, 0.2);
  const busbarGeo = new THREE.CylinderGeometry(0.02, 0.02, 4.6, 8);
  busbarGeo.rotateX(Math.PI / 2);
  disposables.push(pantoGeo, collectorGeo, busbarGeo);
  leadCar.add(new THREE.Mesh(pantoGeo, wheelSteelMat));
  const collector = new THREE.Mesh(collectorGeo, goldPinstripeMat);
  collector.position.set(0, bodyBottomY + carHeight + 1.78, 0.42);
  leadCar.add(collector);
  const busbar = new THREE.Mesh(busbarGeo, caliperMat);
  busbar.position.set(0.32, bodyBottomY + carHeight + 0.28, -1.6);
  leadCar.add(busbar);

  // Underbody equipment skirt & tanks
  const skirtGeo = new THREE.BoxGeometry(carWidth - 0.32, 0.46, leadHullLen - 0.6);
  disposables.push(skirtGeo);
  const leadSkirt = new THREE.Mesh(skirtGeo, bogieMat);
  leadSkirt.position.set(0, bodyBottomY - 0.16, -1.6);
  leadCar.add(leadSkirt);
  addUnderbodyEquipment(leadCar, -1.4);

  addBogie(leadCar, 2.2);
  addBogie(leadCar, -4.9);
  trainGroup.add(leadCar);

  // 2. Trailing Sculpted Passenger Coaches (2 Cars)
  const coachLength = 13.8;
  const coachHullGeo = new THREE.ExtrudeGeometry(hullProfile, {
    depth: coachLength,
    bevelEnabled: true,
    bevelThickness: 0.06,
    bevelSize: 0.04,
    bevelSegments: 2,
  });
  coachHullGeo.translate(0, bodyBottomY, -coachLength / 2);

  const coachStripeGeo = new THREE.BoxGeometry(0.05, 0.22, coachLength);
  const coachGoldGeo = new THREE.BoxGeometry(0.056, 0.05, coachLength);
  const coachBandGeo = new THREE.BoxGeometry(0.036, 1.02, coachLength - 1.7);
  const coachSkirtGeo = new THREE.BoxGeometry(carWidth - 0.32, 0.46, coachLength - 0.5);
  disposables.push(coachHullGeo, coachStripeGeo, coachGoldGeo, coachBandGeo, coachSkirtGeo);

  for (let c = 0; c < 2; c++) {
    const coach = new THREE.Group();
    const centerZ = -7.0 - 0.78 - coachLength / 2 - c * (coachLength + 0.78);
    coach.position.set(0, 0, centerZ);

    // Ribbed Accordion Rubber Inter-Car Gangway Bellows + Coupler Housing
    const coupler = new THREE.Mesh(couplerShellGeo, bogieMat);
    coupler.position.set(0, bodyBottomY + 1.24, coachLength / 2 + 0.39);
    coach.add(coupler);

    for (let rib = 0; rib < 5; rib++) {
      const bellowRib = new THREE.Mesh(gangwayBellowGeo, rubberMat);
      bellowRib.position.set(0, bodyBottomY + 1.32, coachLength / 2 + 0.08 + rib * 0.155);
      coach.add(bellowRib);
    }

    const body = new THREE.Mesh(coachHullGeo, hullMat);
    body.castShadow = true;
    body.receiveShadow = true;
    coach.add(body);

    const skirt = new THREE.Mesh(coachSkirtGeo, bogieMat);
    skirt.position.set(0, bodyBottomY - 0.16, 0);
    coach.add(skirt);
    addUnderbodyEquipment(coach, 0);

    const hvac = new THREE.Mesh(hvacPodGeo, roofMat);
    hvac.position.set(0, bodyBottomY + carHeight + 0.04, 0);
    coach.add(hvac);

    for (const fz of [-1.1, 1.1]) {
      const fan = new THREE.Mesh(fanRingGeo, bogieMat);
      fan.position.set(0, bodyBottomY + carHeight + 0.31, fz);
      coach.add(fan);
    }

    const coachCode = c === 0 ? 'C1' : 'C2';
    const ledTex = createCoachLedTexture(coachCode, 'COACH · RAILSAKHI', maxAnisotropy);
    const ledMat = new THREE.MeshStandardMaterial({
      map: ledTex,
      emissiveMap: ledTex,
      emissive: 0xffffff,
      emissiveIntensity: 0.62,
      roughness: 0.24,
    });
    disposables.push(ledTex, ledMat);

    for (const sx of [-carWidth / 2 - 0.015, carWidth / 2 + 0.015]) {
      const stripe = new THREE.Mesh(coachStripeGeo, cyanLiveryMat);
      stripe.position.set(sx, bodyBottomY + 0.9, 0);
      coach.add(stripe);

      const goldLine = new THREE.Mesh(coachGoldGeo, goldPinstripeMat);
      goldLine.position.set(sx * 1.002, bodyBottomY + 1.04, 0);
      coach.add(goldLine);

      const band = new THREE.Mesh(coachBandGeo, windowBandMat);
      band.position.set(sx, bodyBottomY + 1.72, 0);
      coach.add(band);

      for (let w = 0; w < 5; w++) {
        const wz = -4.0 + w * 2.0;
        const frame = new THREE.Mesh(windowFrameGeo, windowFrameMat);
        frame.position.set(sx * 1.003, bodyBottomY + 1.72, wz);
        coach.add(frame);

        const win = new THREE.Mesh(
          windowGlassGeo,
          (w + c) % 2 === 0 ? windowInteriorGlowMat : warmCabinMat,
        );
        win.position.set(sx * 1.005, bodyBottomY + 1.72, wz);
        coach.add(win);

        const mullion = new THREE.Mesh(windowMullionGeo, bogieMat);
        mullion.position.set(sx * 1.008, bodyBottomY + 1.72, wz);
        coach.add(mullion);
      }

      // Plug doors at both ends of each coach
      for (const dz of [-5.82, 5.82]) {
        const gasket = new THREE.Mesh(doorGasketGeo, rubberMat);
        gasket.position.set(sx * 1.001, bodyBottomY + 1.08, dz);
        coach.add(gasket);

        const door = new THREE.Mesh(doorGeo, navyTrimMat);
        door.position.set(sx * 1.004, bodyBottomY + 1.08, dz);
        coach.add(door);

        const doorGlass = new THREE.Mesh(doorGlassGeo, windowInteriorGlowMat);
        doorGlass.position.set(sx * 1.008, bodyBottomY + 1.46, dz);
        coach.add(doorGlass);

        const doorLight = new THREE.Mesh(doorTrimGeo, doorGlowMat);
        doorLight.position.set(sx * 1.008, bodyBottomY + 2.18, dz);
        coach.add(doorLight);

        const doorStep = new THREE.Mesh(doorStepGeo, wheelSteelMat);
        doorStep.position.set(sx * 0.99, bodyBottomY + 0.02, dz);
        coach.add(doorStep);
      }

      const ledBoard = new THREE.Mesh(ledScreenGeo, ledMat);
      ledBoard.position.set(sx * 1.008, bodyBottomY + 1.98, 4.95);
      coach.add(ledBoard);
    }

    if (c === 1) {
      const tlGeo = new THREE.BoxGeometry(0.32, 0.14, 0.08);
      disposables.push(tlGeo);
      for (const tx of [-0.9, 0.9]) {
        const tl = new THREE.Mesh(tlGeo, tailLightMat);
        tl.position.set(tx, bodyBottomY + 0.88, -coachLength / 2 - 0.04);
        coach.add(tl);
      }
    }

    addBogie(coach, 4.35);
    addBogie(coach, -4.35);
    trainGroup.add(coach);
  }

  return {
    group: trainGroup,
    wheels,
    totalLength: 45,
    dispose: () => {
      for (const d of disposables) d.dispose();
    },
  };
}
