import * as THREE from 'three';

/**
 * Generates a linear-space procedural brushed metal roughness map (0 external files).
 */
export function createBrushedMetalRoughnessMap(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#555555';
  ctx.fillRect(0, 0, 512, 512);

  for (let y = 0; y < 512; y++) {
    const shade = 65 + Math.floor(Math.sin(y * 0.45) * 18 + Math.random() * 28);
    ctx.fillStyle = `rgb(${shade},${shade},${shade})`;
    ctx.fillRect(0, y, 512, 1);
  }

  for (let i = 0; i < 650; i++) {
    const x = Math.random() * 512;
    const y = Math.random() * 512;
    const len = 30 + Math.random() * 140;
    const alpha = 0.04 + Math.random() * 0.08;
    ctx.strokeStyle = Math.random() > 0.5 ? `rgba(255,255,255,${alpha})` : `rgba(0,0,0,${alpha})`;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + len, y);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 2);
  tex.colorSpace = THREE.NoColorSpace;
  tex.anisotropy = maxAnisotropy;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Generates a high-precision architectural radial calibration dial texture in SRGBColorSpace.
 */
export function createCalibrationDialTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const size = 1024;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const cx = size / 2;
  const cy = size / 2;

  ctx.clearRect(0, 0, size, size);

  // Subtle concentric hairline rings
  [470, 430, 365, 290].forEach((r, idx) => {
    ctx.strokeStyle = idx === 0 ? 'rgba(148, 163, 184, 0.55)' : 'rgba(148, 163, 184, 0.25)';
    ctx.lineWidth = idx === 0 ? 3 : 1.5;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.stroke();
  });

  // 72 precision degree ticks
  for (let i = 0; i < 72; i++) {
    const angle = (i / 72) * Math.PI * 2;
    const isMajor = i % 6 === 0;
    const innerR = isMajor ? 402 : 418;
    const outerR = 456;
    ctx.strokeStyle = isMajor ? 'rgba(226, 232, 240, 0.8)' : 'rgba(148, 163, 184, 0.35)';
    ctx.lineWidth = isMajor ? 3 : 1.5;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(angle) * innerR, cy + Math.sin(angle) * innerR);
    ctx.lineTo(cx + Math.cos(angle) * outerR, cy + Math.sin(angle) * outerR);
    ctx.stroke();
  }

  // Degree numerals at cardinal & ordinal markers
  ctx.fillStyle = 'rgba(203, 213, 225, 0.72)';
  ctx.font = '600 22px "JetBrains Mono", monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (let deg = 0; deg < 360; deg += 45) {
    const rad = ((deg - 90) * Math.PI) / 180;
    const r = 382;
    ctx.save();
    ctx.translate(cx + Math.cos(rad) * r, cy + Math.sin(rad) * r);
    ctx.rotate(rad + Math.PI / 2);
    ctx.fillText(`${String(deg).padStart(3, '0')}°`, 0, 0);
    ctx.restore();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Generates a soft radial contact shadow texture for realistic floor grounding.
 */
export function createContactShadowTexture(): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const cx = size / 2;
  const cy = size / 2;

  const grad = ctx.createRadialGradient(cx, cy, 24, cx, cy, size / 2);
  grad.addColorStop(0, 'rgba(2, 6, 23, 0.85)');
  grad.addColorStop(0.45, 'rgba(2, 6, 23, 0.45)');
  grad.addColorStop(0.75, 'rgba(2, 6, 23, 0.14)');
  grad.addColorStop(1, 'rgba(2, 6, 23, 0)');

  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Generates an engraved procedural monolith faceplate for a saved prompt.
 */
export function createPromptBladeTexture(
  title: string,
  platform: string,
  accentColor: string,
  maxAnisotropy: number
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 640;
  const ctx = canvas.getContext('2d')!;

  // Dark anodized glass backing
  const bg = ctx.createLinearGradient(0, 0, 0, 640);
  bg.addColorStop(0, '#131b2e');
  bg.addColorStop(1, '#090d18');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 512, 640);

  // Subtle architectural grid lines
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.08)';
  ctx.lineWidth = 1;
  for (let x = 32; x < 512; x += 48) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, 640);
    ctx.stroke();
  }
  for (let y = 32; y < 640; y += 48) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(512, y);
    ctx.stroke();
  }

  // Top accent bar
  ctx.fillStyle = accentColor;
  ctx.fillRect(36, 40, 440, 8);

  // Platform caption
  ctx.fillStyle = accentColor;
  ctx.font = '700 24px "Plus Jakarta Sans", sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText((platform || 'PROMPT').toUpperCase().slice(0, 18), 36, 98);

  // Prompt title (wrapped cleanly into max 3 lines)
  ctx.fillStyle = '#f8fafc';
  ctx.font = '700 34px "Heebo", "Rubik", "Plus Jakarta Sans", sans-serif';
  const words = (title || 'Saved Prompt').trim().split(/\s+/);
  const lines: string[] = [];
  let current = '';
  for (const w of words) {
    const test = current ? `${current} ${w}` : w;
    if (ctx.measureText(test).width > 430 && current) {
      lines.push(current);
      current = w;
      if (lines.length === 3) break;
    } else {
      current = test;
    }
  }
  if (current && lines.length < 3) lines.push(current);

  lines.forEach((line, idx) => {
    ctx.fillText(line, 36, 175 + idx * 52);
  });

  // Procedural waveform / data motif in lower third
  ctx.strokeStyle = accentColor;
  ctx.globalAlpha = 0.55;
  ctx.lineWidth = 3;
  ctx.beginPath();
  for (let x = 36; x <= 476; x += 14) {
    const y = 470 + Math.sin(x * 0.045 + title.length) * 28 + Math.cos(x * 0.09) * 12;
    if (x === 36) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.stroke();
  ctx.globalAlpha = 1;

  // Inner chamfer border
  ctx.strokeStyle = 'rgba(226, 232, 240, 0.18)';
  ctx.lineWidth = 3;
  ctx.strokeRect(18, 18, 476, 604);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  tex.needsUpdate = true;
  return tex;
}
