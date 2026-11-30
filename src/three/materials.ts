import * as THREE from 'three';

export function createPlatformDeckTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  // Deep architectural granite slate base
  ctx.fillStyle = '#141e33';
  ctx.fillRect(0, 0, 512, 512);

  // Fine mineral terrazzo grain
  let seed = 1337;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) % 4294967296;
    return seed / 4294967296;
  };
  for (let i = 0; i < 2200; i++) {
    const x = rand() * 512;
    const y = rand() * 512;
    const v = Math.floor(26 + rand() * 32);
    ctx.fillStyle = `rgba(${v}, ${v + 12}, ${v + 28}, 0.42)`;
    ctx.fillRect(x, y, 2, 2);
  }

  // Polished stone tile joints
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.16)';
  ctx.lineWidth = 2;
  for (let i = 0; i <= 512; i += 64) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i, 512);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, i);
    ctx.lineTo(512, i);
    ctx.stroke();
  }

  // Subtle brighter central concourse walkway band
  ctx.fillStyle = 'rgba(56, 189, 248, 0.045)';
  ctx.fillRect(140, 0, 160, 512);

  // Tactile yellow/amber safety edge near track side
  ctx.fillStyle = '#f59e0b';
  ctx.fillRect(456, 0, 28, 512);
  ctx.fillStyle = 'rgba(15, 23, 42, 0.34)';
  for (let y = 0; y < 512; y += 16) {
    ctx.fillRect(460, y + 2, 7, 7);
    ctx.fillRect(472, y + 9, 7, 7);
  }

  // Glowing cyan floor wayfinding line
  ctx.fillStyle = '#22d3ee';
  ctx.fillRect(434, 0, 7, 512);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(1, 18);
  tex.anisotropy = maxAnisotropy;
  return tex;
}

export function createPlatformRoughnessTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  // Low roughness (glossy polished stone = darker values)
  ctx.fillStyle = '#555555';
  ctx.fillRect(0, 0, 512, 512);

  // Matte seams & tactile strip (brighter = rougher)
  ctx.strokeStyle = '#d0d0d0';
  ctx.lineWidth = 3;
  for (let i = 0; i <= 512; i += 64) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i, 512);
    ctx.stroke();
  }
  ctx.fillStyle = '#ebebeb';
  ctx.fillRect(454, 0, 34, 512);

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(1, 18);
  tex.anisotropy = maxAnisotropy;
  return tex;
}

export function createBallastTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#0b1120';
  ctx.fillRect(0, 0, 256, 256);

  let seed = 42;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) % 4294967296;
    return seed / 4294967296;
  };

  for (let i = 0; i < 2400; i++) {
    const x = rand() * 256;
    const y = rand() * 256;
    const r = 1 + rand() * 2.4;
    const shade = Math.floor(18 + rand() * 34);
    ctx.fillStyle = `rgb(${shade}, ${shade + 7}, ${shade + 18})`;
    ctx.fillRect(x, y, r, r);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(4, 38);
  tex.anisotropy = maxAnisotropy;
  return tex;
}

export function createContactShadowTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(64, 64, 6, 64, 64, 62);
  grad.addColorStop(0, 'rgba(0, 0, 0, 0.78)');
  grad.addColorStop(0.55, 'rgba(0, 0, 0, 0.32)');
  grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createSoftGlowTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(64, 64, 2, 64, 64, 60);
  grad.addColorStop(0, 'rgba(186, 230, 253, 0.95)');
  grad.addColorStop(0.35, 'rgba(56, 189, 248, 0.35)');
  grad.addColorStop(1, 'rgba(56, 189, 248, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function drawLedBoardCanvas(
  canvas: HTMLCanvasElement,
  platformNumber: string,
  trainNumber: string,
  isAlert: boolean,
): void {
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#030813';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  // Architectural inner frame
  ctx.strokeStyle = isAlert ? '#f59e0b' : '#22d3ee';
  ctx.lineWidth = 6;
  ctx.strokeRect(8, 8, canvas.width - 16, canvas.height - 16);

  // Subtle scanline accent
  ctx.fillStyle = isAlert ? 'rgba(245, 158, 11, 0.12)' : 'rgba(34, 211, 238, 0.08)';
  ctx.fillRect(14, 14, 326, 42);

  ctx.fillStyle = isAlert ? '#fbbf24' : '#67e8f9';
  ctx.font = 'bold 26px monospace';
  ctx.textAlign = 'left';
  ctx.fillText(isAlert ? 'PLATFORM UPDATED (DEMO)' : 'NEXT DEPARTURE (DEMO)', 26, 44);

  ctx.fillStyle = '#f8fafc';
  ctx.font = 'bold 46px monospace';
  ctx.fillText(trainNumber, 26, 108);

  ctx.fillStyle = isAlert ? '#f59e0b' : '#0ea5e9';
  ctx.fillRect(352, 22, 138, 108);

  ctx.fillStyle = '#020617';
  ctx.font = 'bold 20px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('PLATFORM', 421, 52);
  ctx.font = 'bold 58px monospace';
  ctx.fillText(platformNumber, 421, 110);
}

export function createLedBoardTexture(
  platformNumber: string,
  trainNumber: string,
  isAlert: boolean,
  maxAnisotropy: number,
): { canvas: HTMLCanvasElement; texture: THREE.CanvasTexture } {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 152;
  drawLedBoardCanvas(canvas, platformNumber, trainNumber, isAlert);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = maxAnisotropy;
  return { canvas, texture };
}

export function createCoachBadgeTexture(
  coachCode: string,
  maxAnisotropy: number,
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#040a17';
  ctx.fillRect(0, 0, 128, 128);
  ctx.strokeStyle = '#22d3ee';
  ctx.lineWidth = 6;
  ctx.strokeRect(8, 8, 112, 112);
  ctx.fillStyle = '#67e8f9';
  ctx.font = 'bold 20px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('COACH', 64, 42);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 46px monospace';
  ctx.fillText(coachCode, 64, 96);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}
