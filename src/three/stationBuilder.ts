import * as THREE from 'three';
import {
  createBallastTexture,
  createCoachBadgeTexture,
  createContactShadowTexture,
  createLedBoardTexture,
  createPlatformDeckTexture,
  createPlatformRoughnessTexture,
  createSoftGlowTexture,
  drawLedBoardCanvas,
} from './materials.ts';
import { buildExpressTrain } from './trainBuilder.ts';

export interface StationAssembly {
  group: THREE.Group;
  updatePlatformBoard: (platformNumber: string, trainNumber: string, isAlert: boolean) => void;
  updateAnimation: (
    dt: number,
    elapsed: number,
    trainMoving: boolean,
    isVoiceActive: boolean,
  ) => void;
  dispose: () => void;
}

export function buildRailwayStation(
  maxAnisotropy: number,
  isSoftwareGl: boolean,
): StationAssembly {
  const stationGroup = new THREE.Group();
  const disposables: { dispose: () => void }[] = [];

  // 1. Procedural Twilight Sky Dome (midnight sapphire zenith -> electric indigo-cyan horizon)
  const skyGeo = new THREE.SphereGeometry(160, 28, 18);
  const skyMat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: {
      uTime: { value: 0 },
      topColor: { value: new THREE.Color(0x020612) },
      midColor: { value: new THREE.Color(0x0b1a3f) },
      horizonColor: { value: new THREE.Color(0x11325c) },
      auroraColor: { value: new THREE.Color(0x1e3a8a) },
    },
    vertexShader: `
      varying vec3 vWorldPos;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform vec3 topColor;
      uniform vec3 midColor;
      uniform vec3 horizonColor;
      uniform vec3 auroraColor;
      varying vec3 vWorldPos;
      void main() {
        vec3 dir = normalize(vWorldPos);
        float h = dir.y;
        vec3 col = mix(horizonColor, midColor, smoothstep(-0.04, 0.24, h));
        col = mix(col, topColor, smoothstep(0.24, 0.78, h));
        float wave = 0.5 + 0.5 * sin(dir.x * 4.5 + dir.z * 2.5 + uTime * 0.35);
        float band = smoothstep(0.02, 0.22, h) * (1.0 - smoothstep(0.22, 0.55, h));
        col += auroraColor * wave * band * 0.28;
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
  const skyDome = new THREE.Mesh(skyGeo, skyMat);
  stationGroup.add(skyDome);
  disposables.push(skyGeo, skyMat);

  // 2. Ground terrain extending smoothly into horizon fog
  const terrainGeo = new THREE.PlaneGeometry(290, 310);
  terrainGeo.rotateX(-Math.PI / 2);
  const terrainMat = new THREE.MeshStandardMaterial({
    color: 0x050b18,
    roughness: 0.9,
    metalness: 0.08,
  });
  const terrain = new THREE.Mesh(terrainGeo, terrainMat);
  terrain.position.y = -0.02;
  terrain.receiveShadow = true;
  stationGroup.add(terrain);
  disposables.push(terrainGeo, terrainMat);

  // 3. Twin Ballast Beds + Gleaming Steel Rails + Instanced Sleepers
  const ballastTex = createBallastTexture(maxAnisotropy);
  const ballastMat = new THREE.MeshStandardMaterial({
    map: ballastTex,
    roughness: 0.9,
    metalness: 0.05,
  });
  const ballastGeo = new THREE.BoxGeometry(3.9, 0.14, 190);
  const railMat = new THREE.MeshStandardMaterial({
    color: 0xe0f2fe,
    metalness: 0.96,
    roughness: 0.16,
  });
  const railGeo = new THREE.BoxGeometry(0.1, 0.16, 190);
  const sleeperGeo = new THREE.BoxGeometry(2.42, 0.1, 0.28);
  const sleeperMat = new THREE.MeshStandardMaterial({
    color: 0x334155,
    roughness: 0.84,
    metalness: 0.14,
  });

  const trackXs = [0, -5.8];
  const sleepersPerTrack = 160;
  const sleeperInstanced = new THREE.InstancedMesh(
    sleeperGeo,
    sleeperMat,
    trackXs.length * sleepersPerTrack,
  );
  sleeperInstanced.receiveShadow = true;
  const dummy = new THREE.Object3D();
  let sIdx = 0;

  for (const tx of trackXs) {
    const ballast = new THREE.Mesh(ballastGeo, ballastMat);
    ballast.position.set(tx, 0.05, 0);
    ballast.receiveShadow = true;
    stationGroup.add(ballast);

    for (const rx of [-0.75, 0.75]) {
      const rail = new THREE.Mesh(railGeo, railMat);
      rail.position.set(tx + rx, 0.18, 0);
      rail.receiveShadow = true;
      stationGroup.add(rail);
    }

    for (let i = 0; i < sleepersPerTrack; i++) {
      const z = -92 + i * 1.15;
      dummy.position.set(tx, 0.1, z);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      sleeperInstanced.setMatrixAt(sIdx++, dummy.matrix);
    }
  }
  sleeperInstanced.instanceMatrix.needsUpdate = true;
  sleeperInstanced.computeBoundingSphere();
  stationGroup.add(sleeperInstanced);
  disposables.push(ballastTex, ballastMat, ballastGeo, railMat, railGeo, sleeperGeo, sleeperMat);

  // 4. Polished Granite Station Platform Deck + Animated Flowing Cyan-Indigo Guide Strip
  const platformDeckTex = createPlatformDeckTexture(maxAnisotropy);
  const platformRoughTex = createPlatformRoughnessTexture(maxAnisotropy);
  const platformMat = new THREE.MeshStandardMaterial({
    map: platformDeckTex,
    roughnessMap: platformRoughTex,
    roughness: 0.5,
    metalness: 0.16,
  });
  const platformSideMat = new THREE.MeshStandardMaterial({
    color: 0x0f172a,
    roughness: 0.76,
    metalness: 0.28,
  });

  const platformLen = 84;
  const platformWidth = 9.2;
  const platformCenterX = 6.6;
  const platformHeight = 0.92;

  const platformGeo = new THREE.BoxGeometry(platformWidth, platformHeight, platformLen);
  const platformMesh = new THREE.Mesh(platformGeo, [
    platformSideMat,
    platformSideMat,
    platformMat,
    platformSideMat,
    platformSideMat,
    platformSideMat,
  ]);
  platformMesh.position.set(platformCenterX, platformHeight / 2, 0);
  platformMesh.receiveShadow = true;
  platformMesh.castShadow = true;
  stationGroup.add(platformMesh);

  // Animated Flowing Energy Wayfinding Strip along platform edge
  const edgeFlowGeo = new THREE.BoxGeometry(0.1, 0.08, platformLen - 0.6);
  const edgeFlowMat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uCyan: { value: new THREE.Color(0x22d3ee) },
      uIndigo: { value: new THREE.Color(0x6366f1) },
      uBoost: { value: 1.0 },
    },
    vertexShader: `
      varying vec2 vUv;
      varying vec3 vPos;
      void main() {
        vUv = uv;
        vPos = position;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform vec3 uCyan;
      uniform vec3 uIndigo;
      uniform float uBoost;
      varying vec3 vPos;
      void main() {
        float pulse = 0.5 + 0.5 * sin(vPos.z * 0.48 - uTime * 3.2);
        vec3 col = mix(uIndigo, uCyan, pulse) * (0.95 + 0.65 * pulse) * uBoost;
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
  const edgeFlow = new THREE.Mesh(edgeFlowGeo, edgeFlowMat);
  edgeFlow.position.set(platformCenterX - platformWidth / 2 - 0.01, platformHeight - 0.14, 0);
  stationGroup.add(edgeFlow);

  // Top-deck animated floor guide strip inset
  const deckStripGeo = new THREE.PlaneGeometry(0.16, platformLen - 2);
  deckStripGeo.rotateX(-Math.PI / 2);
  const deckStrip = new THREE.Mesh(deckStripGeo, edgeFlowMat);
  deckStrip.position.set(platformCenterX - platformWidth / 2 + 1.38, platformHeight + 0.015, 0);
  stationGroup.add(deckStrip);

  disposables.push(
    platformDeckTex,
    platformRoughTex,
    platformMat,
    platformSideMat,
    platformGeo,
    edgeFlowGeo,
    edgeFlowMat,
    deckStripGeo,
  );

  // 5. Y-Branching Architectural Steel Columns & Grand Sweeping Canopy Vault
  const steelMat = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    metalness: 0.86,
    roughness: 0.24,
  });
  const accentSteelMat = new THREE.MeshStandardMaterial({
    color: 0x334155,
    metalness: 0.88,
    roughness: 0.22,
  });
  const trimCyanMat = new THREE.MeshStandardMaterial({
    color: 0x38bdf8,
    emissive: 0x0ea5e9,
    emissiveIntensity: 1.4,
    roughness: 0.2,
  });
  const trimIndigoMat = new THREE.MeshStandardMaterial({
    color: 0x818cf8,
    emissive: 0x6366f1,
    emissiveIntensity: 1.1,
    roughness: 0.25,
  });
  const canopyGlassMat = new THREE.MeshPhysicalMaterial({
    color: 0x0e3a5f,
    metalness: 0.12,
    roughness: 0.12,
    transparent: true,
    opacity: isSoftwareGl ? 0.34 : 0.42,
    side: THREE.DoubleSide,
  });
  const lampMat = new THREE.MeshStandardMaterial({
    color: 0xf0f9ff,
    emissive: 0xbae6fd,
    emissiveIntensity: 2.1,
    roughness: 0.1,
  });

  const shadowTex = createContactShadowTexture();
  const shadowMat = new THREE.MeshBasicMaterial({
    map: shadowTex,
    transparent: true,
    depthWrite: false,
    opacity: 0.62,
  });
  const shadowPlaneGeo = new THREE.PlaneGeometry(1.7, 1.7);
  shadowPlaneGeo.rotateX(-Math.PI / 2);

  const plinthGeo = new THREE.CylinderGeometry(0.34, 0.42, 0.55, 16);
  const trunkGeo = new THREE.CylinderGeometry(0.19, 0.26, 3.6, 14);
  const strutGeo = new THREE.CylinderGeometry(0.11, 0.14, 2.55, 10);

  const archCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(platformCenterX + 3.8, platformHeight + 5.2, 0),
    new THREE.Vector3(platformCenterX + 1.2, platformHeight + 7.1, 0),
    new THREE.Vector3(platformCenterX - 3.8, platformHeight + 6.75, 0),
    new THREE.Vector3(platformCenterX - 6.8, platformHeight + 5.6, 0),
  ]);
  const archGeo = new THREE.TubeGeometry(archCurve, 24, 0.15, 10, false);
  const coveLightGeo = new THREE.BoxGeometry(0.22, 0.08, 8.6);
  const purlinGeo = new THREE.BoxGeometry(0.14, 0.14, 68);

  const bayZs = [-30, -20, -10, 0, 10, 20, 30];
  for (const bz of bayZs) {
    const colX = platformCenterX + 2.5;
    const plinth = new THREE.Mesh(plinthGeo, accentSteelMat);
    plinth.position.set(colX, platformHeight + 0.275, bz);
    plinth.castShadow = true;
    stationGroup.add(plinth);

    const cShadow = new THREE.Mesh(shadowPlaneGeo, shadowMat);
    cShadow.position.set(colX, platformHeight + 0.02, bz);
    stationGroup.add(cShadow);

    const trunk = new THREE.Mesh(trunkGeo, steelMat);
    trunk.position.set(colX, platformHeight + 2.3, bz);
    trunk.castShadow = true;
    stationGroup.add(trunk);

    const strutL = new THREE.Mesh(strutGeo, accentSteelMat);
    strutL.position.set(colX - 0.85, platformHeight + 4.95, bz);
    strutL.rotation.z = 0.62;
    stationGroup.add(strutL);

    const strutR = new THREE.Mesh(strutGeo, accentSteelMat);
    strutR.position.set(colX + 0.85, platformHeight + 4.95, bz);
    strutR.rotation.z = -0.58;
    stationGroup.add(strutR);

    const arch = new THREE.Mesh(archGeo, steelMat);
    arch.position.z = bz;
    arch.castShadow = true;
    stationGroup.add(arch);

    if (bz < 30) {
      const lamp = new THREE.Mesh(coveLightGeo, lampMat);
      lamp.position.set(platformCenterX - 1.4, platformHeight + 6.45, bz + 5);
      stationGroup.add(lamp);
    }
  }

  const canopyRoofGeo = new THREE.CylinderGeometry(
    7.8,
    7.8,
    66,
    22,
    1,
    true,
    Math.PI * 0.08,
    Math.PI * 0.44,
  );
  canopyRoofGeo.rotateX(Math.PI / 2);
  canopyRoofGeo.rotateZ(Math.PI * 0.64);
  const canopyRoof = new THREE.Mesh(canopyRoofGeo, canopyGlassMat);
  canopyRoof.position.set(platformCenterX - 0.6, platformHeight + 0.6, 0);
  stationGroup.add(canopyRoof);

  const spineGeo = new THREE.BoxGeometry(0.28, 0.22, 66);
  const spine = new THREE.Mesh(spineGeo, trimCyanMat);
  spine.position.set(platformCenterX - 1.4, platformHeight + 6.62, 0);
  stationGroup.add(spine);

  for (const px of [platformCenterX - 4.5, platformCenterX + 1.5]) {
    const purlin = new THREE.Mesh(purlinGeo, accentSteelMat);
    purlin.position.set(px, platformHeight + 6.1, 0);
    stationGroup.add(purlin);
  }

  // 6. Elevated Glass Skybridge & Lift Tower (indigo + cyan architectural glow rails)
  const bridgeGroup = new THREE.Group();
  bridgeGroup.position.set(-1.0, platformHeight + 5.8, -19);

  const bridgeDeckGeo = new THREE.BoxGeometry(20, 0.36, 3.2);
  const bridgeDeck = new THREE.Mesh(bridgeDeckGeo, steelMat);
  bridgeGroup.add(bridgeDeck);

  const bridgeGlassGeo = new THREE.BoxGeometry(20, 1.35, 0.08);
  for (const gz of [-1.55, 1.55]) {
    const bGlass = new THREE.Mesh(bridgeGlassGeo, canopyGlassMat);
    bGlass.position.set(0, 0.85, gz);
    bridgeGroup.add(bGlass);

    const bRail = new THREE.Mesh(new THREE.BoxGeometry(20, 0.09, 0.12), trimIndigoMat);
    bRail.position.set(0, 1.56, gz);
    bridgeGroup.add(bRail);
  }

  const liftTowerGeo = new THREE.BoxGeometry(2.6, 6.8, 2.6);
  const liftTower = new THREE.Mesh(liftTowerGeo, canopyGlassMat);
  liftTower.position.set(platformCenterX + 2.8, platformHeight + 3.4, -19);
  stationGroup.add(liftTower);

  const liftFrameGeo = new THREE.BoxGeometry(2.75, 0.18, 2.75);
  for (const ly of [platformHeight + 0.1, platformHeight + 3.4, platformHeight + 6.8]) {
    const lFrame = new THREE.Mesh(liftFrameGeo, steelMat);
    lFrame.position.set(platformCenterX + 2.8, ly, -19);
    stationGroup.add(lFrame);
  }
  stationGroup.add(bridgeGroup);

  // 7. Suspended LED Platform Board
  const { canvas: ledCanvas, texture: ledTexture } = createLedBoardTexture(
    '2',
    'DEMO-12607',
    false,
    maxAnisotropy,
  );
  const boardGroup = new THREE.Group();
  boardGroup.position.set(platformCenterX - 2.1, platformHeight + 4.3, 6.2);

  const housingGeo = new THREE.BoxGeometry(3.8, 1.18, 0.24);
  const housing = new THREE.Mesh(housingGeo, steelMat);
  boardGroup.add(housing);

  const screenGeo = new THREE.PlaneGeometry(3.6, 1.04);
  const screenMat = new THREE.MeshStandardMaterial({
    map: ledTexture,
    emissiveMap: ledTexture,
    emissive: 0xffffff,
    emissiveIntensity: 1.08,
    roughness: 0.2,
  });
  const screenFront = new THREE.Mesh(screenGeo, screenMat);
  screenFront.position.z = 0.13;
  boardGroup.add(screenFront);

  const screenBack = new THREE.Mesh(screenGeo, screenMat);
  screenBack.position.z = -0.13;
  screenBack.rotation.y = Math.PI;
  boardGroup.add(screenBack);

  const hangerGeo = new THREE.CylinderGeometry(0.045, 0.045, 1.9, 8);
  for (const hx of [-1.4, 1.4]) {
    const hanger = new THREE.Mesh(hangerGeo, accentSteelMat);
    hanger.position.set(hx, 1.45, 0);
    boardGroup.add(hanger);
  }
  stationGroup.add(boardGroup);

  // 8. Illuminated Coach Position Indicator Pillars & Voice-Reactive RailSakhi Kiosk Totem
  const coachPostGeo = new THREE.CylinderGeometry(0.06, 0.08, 2.75, 10);
  const coachBoxGeo = new THREE.BoxGeometry(0.74, 0.74, 0.14);
  const coachSpecs = [
    { label: 'C1', z: 12 },
    { label: 'C2', z: -2 },
    { label: 'C3', z: -15 },
  ];
  for (const spec of coachSpecs) {
    const post = new THREE.Mesh(coachPostGeo, accentSteelMat);
    post.position.set(platformCenterX - 3.6, platformHeight + 1.375, spec.z);
    stationGroup.add(post);

    const badgeTex = createCoachBadgeTexture(spec.label, maxAnisotropy);
    const badgeMat = new THREE.MeshStandardMaterial({
      map: badgeTex,
      emissiveMap: badgeTex,
      emissive: 0xffffff,
      emissiveIntensity: 0.9,
      roughness: 0.25,
    });
    const badgeMesh = new THREE.Mesh(coachBoxGeo, [
      steelMat,
      steelMat,
      steelMat,
      steelMat,
      badgeMat,
      badgeMat,
    ]);
    badgeMesh.position.set(platformCenterX - 3.6, platformHeight + 2.85, spec.z);
    stationGroup.add(badgeMesh);
    disposables.push(badgeTex, badgeMat);
  }

  const kioskGroup = new THREE.Group();
  kioskGroup.position.set(platformCenterX + 0.5, platformHeight, 8.8);
  const kioskBase = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.52, 0.16, 18), accentSteelMat);
  kioskBase.position.y = 0.08;
  const kioskBody = new THREE.Mesh(new THREE.BoxGeometry(0.54, 1.9, 0.26), steelMat);
  kioskBody.position.y = 1.05;
  kioskBody.castShadow = true;
  const kioskScreen = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.72, 0.04), trimCyanMat);
  kioskScreen.position.set(0, 1.35, 0.14);
  const kioskRingMat = new THREE.MeshStandardMaterial({
    color: 0xe0f2fe,
    emissive: 0x22d3ee,
    emissiveIntensity: 1.8,
  });
  const kioskRing = new THREE.Mesh(new THREE.TorusGeometry(0.14, 0.025, 10, 24), kioskRingMat);
  kioskRing.position.set(0, 1.4, 0.18);
  kioskGroup.add(kioskBase, kioskBody, kioskScreen, kioskRing);
  stationGroup.add(kioskGroup);

  // 9. Slatted Architectural Benches & Warm Marigold Bollard Lights
  const benchSeatMat = new THREE.MeshStandardMaterial({
    color: 0xa16e44,
    roughness: 0.55,
    metalness: 0.08,
  });
  const benchLegGeo = new THREE.BoxGeometry(0.68, 0.38, 0.12);
  const benchSlatsGeo = new THREE.BoxGeometry(0.74, 0.09, 2.5);
  const bollardGeo = new THREE.CylinderGeometry(0.08, 0.1, 0.95, 12);
  const bollardGlowMat = new THREE.MeshStandardMaterial({
    color: 0xfef3c7,
    emissive: 0xf59e0b,
    emissiveIntensity: 1.75,
  });

  for (const bz of [-12, -3, 14, 24]) {
    const bench = new THREE.Group();
    bench.position.set(platformCenterX + 0.85, platformHeight, bz);
    const slats = new THREE.Mesh(benchSlatsGeo, benchSeatMat);
    slats.position.y = 0.44;
    slats.castShadow = true;
    const legA = new THREE.Mesh(benchLegGeo, steelMat);
    legA.position.set(0, 0.19, -0.95);
    const legB = new THREE.Mesh(benchLegGeo, steelMat);
    legB.position.set(0, 0.19, 0.95);
    bench.add(slats, legA, legB);
    stationGroup.add(bench);

    const bollard = new THREE.Mesh(bollardGeo, steelMat);
    bollard.position.set(platformCenterX - 3.9, platformHeight + 0.475, bz + 2.2);
    stationGroup.add(bollard);
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.085, 0.14, 12), bollardGlowMat);
    cap.position.set(platformCenterX - 3.9, platformHeight + 0.96, bz + 2.2);
    stationGroup.add(cap);
  }

  // 10. Overhead Catenary Gantries & Contact Wires + Trackside Signal
  const mastGeo = new THREE.BoxGeometry(0.24, 7.2, 0.24);
  const crossBeamGeo = new THREE.BoxGeometry(11.4, 0.2, 0.2);
  for (const gz of [-36, -18, 0, 18, 36]) {
    const mastL = new THREE.Mesh(mastGeo, steelMat);
    mastL.position.set(-9.2, 3.6, gz);
    stationGroup.add(mastL);

    const beam = new THREE.Mesh(crossBeamGeo, steelMat);
    beam.position.set(-3.6, 7.05, gz);
    stationGroup.add(beam);
  }

  const wireGeo = new THREE.CylinderGeometry(0.025, 0.025, 170, 6);
  wireGeo.rotateX(Math.PI / 2);
  for (const wx of [0, -5.8]) {
    const wire = new THREE.Mesh(wireGeo, accentSteelMat);
    wire.position.set(wx, 5.9, 0);
    stationGroup.add(wire);
  }

  const signalPost = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.13, 5.4, 10), steelMat);
  signalPost.position.set(-2.35, 2.7, 38);
  const signalBox = new THREE.Mesh(new THREE.BoxGeometry(0.45, 1.1, 0.35), steelMat);
  signalBox.position.set(-2.35, 5.1, 38);
  const greenAspect = new THREE.Mesh(
    new THREE.SphereGeometry(0.11, 12, 12),
    new THREE.MeshStandardMaterial({
      color: 0x34d399,
      emissive: 0x10b981,
      emissiveIntensity: 2.6,
    }),
  );
  greenAspect.position.set(-2.35, 5.35, 38.18);
  stationGroup.add(signalPost, signalBox, greenAspect);

  // 11. Animated Passing Express Train on Adjacent Track 2 (moving opposite -Z)
  const track2Train = buildExpressTrain(isSoftwareGl, false, maxAnisotropy);
  let track2Z = -18;
  track2Train.group.position.set(-5.8, 0, track2Z);
  track2Train.group.rotation.y = Math.PI;
  stationGroup.add(track2Train.group);

  // 12. Distant City Skyline Silhouettes with Illuminated Crown Accents
  const towerGeo = new THREE.BoxGeometry(1, 1, 1);
  const towerMat = new THREE.MeshStandardMaterial({
    color: 0x0b1530,
    roughness: 0.82,
    metalness: 0.28,
  });
  const towerCount = 36;
  const towers = new THREE.InstancedMesh(towerGeo, towerMat, towerCount);
  for (let i = 0; i < towerCount; i++) {
    const side = i % 2 === 0 ? -24 - (i % 6) * 7 : 26 + (i % 6) * 7;
    const tz = -110 + i * 6.5;
    const h = 11 + (i % 5) * 6.5;
    dummy.position.set(side, h / 2 - 0.1, tz);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.set(3.2 + (i % 3) * 1.4, h, 3.2 + (i % 2) * 1.6);
    dummy.updateMatrix();
    towers.setMatrixAt(i, dummy.matrix);
  }
  towers.instanceMatrix.needsUpdate = true;
  towers.computeBoundingSphere();
  stationGroup.add(towers);

  // 13. Ambient Floating Light Motes
  const glowTex = createSoftGlowTexture();
  const moteCount = 110;
  const motePos = new Float32Array(moteCount * 3);
  for (let i = 0; i < moteCount; i++) {
    motePos[i * 3] = -12 + ((i * 37) % 32);
    motePos[i * 3 + 1] = 1.1 + ((i * 19) % 7.5);
    motePos[i * 3 + 2] = -40 + ((i * 53) % 80);
  }
  const moteGeo = new THREE.BufferGeometry();
  moteGeo.setAttribute('position', new THREE.BufferAttribute(motePos, 3));
  const moteMat = new THREE.PointsMaterial({
    map: glowTex,
    color: 0x7dd3fc,
    size: 0.3,
    transparent: true,
    opacity: 0.52,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const motes = new THREE.Points(moteGeo, moteMat);
  stationGroup.add(motes);

  disposables.push(
    steelMat,
    accentSteelMat,
    trimCyanMat,
    trimIndigoMat,
    canopyGlassMat,
    lampMat,
    kioskRingMat,
    shadowTex,
    shadowMat,
    shadowPlaneGeo,
    plinthGeo,
    trunkGeo,
    strutGeo,
    archGeo,
    coveLightGeo,
    purlinGeo,
    canopyRoofGeo,
    spineGeo,
    bridgeDeckGeo,
    bridgeGlassGeo,
    liftTowerGeo,
    liftFrameGeo,
    ledTexture,
    housingGeo,
    screenGeo,
    screenMat,
    hangerGeo,
    coachPostGeo,
    coachBoxGeo,
    benchSeatMat,
    benchLegGeo,
    benchSlatsGeo,
    bollardGeo,
    bollardGlowMat,
    mastGeo,
    crossBeamGeo,
    wireGeo,
    towerGeo,
    towerMat,
    glowTex,
    moteGeo,
    moteMat,
    track2Train,
  );

  return {
    group: stationGroup,
    updatePlatformBoard: (platformNumber, trainNumber, isAlert) => {
      drawLedBoardCanvas(ledCanvas, platformNumber, trainNumber, isAlert);
      ledTexture.needsUpdate = true;
    },
    updateAnimation: (dt, elapsed, trainMoving, isVoiceActive) => {
      skyMat.uniforms.uTime.value = elapsed;
      edgeFlowMat.uniforms.uTime.value = elapsed;
      edgeFlowMat.uniforms.uBoost.value = isVoiceActive ? 1.55 : 1.0;
      kioskRingMat.emissiveIntensity = isVoiceActive
        ? 2.8 + Math.sin(elapsed * 8.0) * 0.8
        : 1.7 + Math.sin(elapsed * 2.0) * 0.25;
      kioskRing.scale.setScalar(isVoiceActive ? 1.12 + Math.sin(elapsed * 6.0) * 0.08 : 1.0);
      motes.position.y = Math.sin(elapsed * 0.45) * 0.22;

      if (trainMoving) {
        const speed2 = 5.2;
        track2Z -= speed2 * dt;
        if (track2Z < -72) {
          track2Z = 68;
        }
        track2Train.group.position.z = track2Z;
        const wheelSpin = (speed2 * dt) / 0.37;
        for (let i = 0; i < track2Train.wheels.length; i++) {
          track2Train.wheels[i].rotation.x += wheelSpin;
        }
      }
    },
    dispose: () => {
      for (const d of disposables) d.dispose();
    },
  };
}
