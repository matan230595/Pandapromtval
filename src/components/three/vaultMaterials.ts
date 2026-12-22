import * as THREE from 'three';

export type VaultFinishId = 'titanium' | 'gold' | 'obsidian' | 'sapphire';

export interface VaultMaterialPalette {
  primaryMetal: THREE.MeshPhysicalMaterial;
  matteComposite: THREE.MeshStandardMaterial;
  accentMetal: THREE.MeshPhysicalMaterial;
  opticalGlass: THREE.MeshPhysicalMaterial;
  emissiveCore: THREE.MeshStandardMaterial;
  plinthStone: THREE.MeshStandardMaterial;
  bladeFrame: THREE.MeshPhysicalMaterial;
  dispose: () => void;
}

export interface FinishPresetConfig {
  id: VaultFinishId;
  labelHe: string;
  labelEn: string;
  swatchHex: string;
  primaryColor: number;
  primaryRoughness: number;
  primaryMetalness: number;
  matteColor: number;
  accentColor: number;
  emissiveColor: number;
  glassAttenuation: number;
}

export const VAULT_FINISH_PRESETS: Record<VaultFinishId, FinishPresetConfig> = {
  titanium: {
    id: 'titanium',
    labelHe: 'טיטניום מוברש',
    labelEn: 'Brushed Titanium',
    swatchHex: '#94a3b8',
    primaryColor: 0xb8c4d4,
    primaryRoughness: 0.2,
    primaryMetalness: 0.92,
    matteColor: 0x1e2532,
    accentColor: 0x6366f1,
    emissiveColor: 0x818cf8,
    glassAttenuation: 0xc7d2fe,
  },
  gold: {
    id: 'gold',
    labelHe: 'זהב שמפניה',
    labelEn: 'Champagne Gold',
    swatchHex: '#d4af37',
    primaryColor: 0xd9b86c,
    primaryRoughness: 0.17,
    primaryMetalness: 0.95,
    matteColor: 0x1f1d1a,
    accentColor: 0xf59e0b,
    emissiveColor: 0xfbbf24,
    glassAttenuation: 0xfef3c7,
  },
  obsidian: {
    id: 'obsidian',
    labelHe: 'אובסידיאן פחמן',
    labelEn: 'Obsidian Carbon',
    swatchHex: '#334155',
    primaryColor: 0x262e3d,
    primaryRoughness: 0.24,
    primaryMetalness: 0.88,
    matteColor: 0x0f141e,
    accentColor: 0x14b8a6,
    emissiveColor: 0x2dd4bf,
    glassAttenuation: 0x99f6e4,
  },
  sapphire: {
    id: 'sapphire',
    labelHe: 'ספיר כחול',
    labelEn: 'Anodized Sapphire',
    swatchHex: '#3b82f6',
    primaryColor: 0x3b67b5,
    primaryRoughness: 0.19,
    primaryMetalness: 0.9,
    matteColor: 0x141d30,
    accentColor: 0x38bdf8,
    emissiveColor: 0x7dd3fc,
    glassAttenuation: 0xbae6fd,
  },
};

export function createVaultMaterials(
  finish: VaultFinishId,
  brushedRoughnessMap: THREE.Texture,
  isSoftwareGl: boolean
): VaultMaterialPalette {
  const preset = VAULT_FINISH_PRESETS[finish];

  // Anisotropic brushed metal (roughness ~0.18-0.24, metalness ~0.9+)
  const primaryMetal = new THREE.MeshPhysicalMaterial({
    color: preset.primaryColor,
    metalness: preset.primaryMetalness,
    roughness: preset.primaryRoughness,
    roughnessMap: brushedRoughnessMap,
    anisotropy: 0.8,
    anisotropyRotation: Math.PI / 4,
    clearcoat: 0.25,
    clearcoatRoughness: 0.2,
    envMapIntensity: 1.25,
  });

  // High-contrast matte composite (roughness 0.72 -> >= 0.48 delta from primaryMetal!)
  const matteComposite = new THREE.MeshStandardMaterial({
    color: preset.matteColor,
    metalness: 0.12,
    roughness: 0.72,
    envMapIntensity: 0.7,
  });

  // Precision machined accent trim
  const accentMetal = new THREE.MeshPhysicalMaterial({
    color: preset.accentColor,
    metalness: 0.88,
    roughness: 0.22,
    clearcoat: 0.6,
    clearcoatRoughness: 0.12,
    envMapIntensity: 1.35,
  });

  // Optical glass crystal housing (software-WebGL-safe transmission fallback)
  const opticalGlass = new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    metalness: 0.0,
    roughness: 0.06,
    transmission: isSoftwareGl ? 0 : 0.92,
    transparent: true,
    opacity: isSoftwareGl ? 0.34 : 1.0,
    ior: 1.54,
    thickness: 1.4,
    attenuationColor: new THREE.Color(preset.glassAttenuation),
    attenuationDistance: 2.2,
    clearcoat: 1.0,
    clearcoatRoughness: 0.05,
    depthWrite: false,
    envMapIntensity: 1.4,
  });

  // Emissive neural core
  const emissiveCore = new THREE.MeshStandardMaterial({
    color: preset.emissiveColor,
    emissive: new THREE.Color(preset.emissiveColor),
    emissiveIntensity: 1.35,
    roughness: 0.25,
    metalness: 0.35,
  });

  // Studio stone plinth base (matte architectural finish)
  const plinthStone = new THREE.MeshStandardMaterial({
    color: 0x161b26,
    metalness: 0.18,
    roughness: 0.68,
    envMapIntensity: 0.65,
  });

  // Orbiting prompt monolith frame
  const bladeFrame = new THREE.MeshPhysicalMaterial({
    color: preset.primaryColor,
    metalness: 0.9,
    roughness: 0.22,
    clearcoat: 0.4,
    clearcoatRoughness: 0.18,
    envMapIntensity: 1.2,
  });

  const allMaterials = [
    primaryMetal,
    matteComposite,
    accentMetal,
    opticalGlass,
    emissiveCore,
    plinthStone,
    bladeFrame,
  ];

  return {
    primaryMetal,
    matteComposite,
    accentMetal,
    opticalGlass,
    emissiveCore,
    plinthStone,
    bladeFrame,
    dispose: () => {
      allMaterials.forEach((m) => m.dispose());
    },
  };
}

export function applyVaultFinish(palette: VaultMaterialPalette, finish: VaultFinishId): void {
  const preset = VAULT_FINISH_PRESETS[finish];
  palette.primaryMetal.color.setHex(preset.primaryColor);
  palette.primaryMetal.roughness = preset.primaryRoughness;
  palette.primaryMetal.metalness = preset.primaryMetalness;

  palette.matteComposite.color.setHex(preset.matteColor);
  palette.accentMetal.color.setHex(preset.accentColor);
  palette.emissiveCore.color.setHex(preset.emissiveColor);
  palette.emissiveCore.emissive.setHex(preset.emissiveColor);
  palette.opticalGlass.attenuationColor.setHex(preset.glassAttenuation);
  palette.bladeFrame.color.setHex(preset.primaryColor);
}
