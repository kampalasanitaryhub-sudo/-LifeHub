import {
  heroStudioPrism,
  wallpaperAlpineDawn,
  wallpaperBotanicalShadow,
  wallpaperCoastalHorizon,
  wallpaperFloralBloom,
  wallpaperIslamicArch,
  wallpaperLuxuryGold,
  wallpaperSpaceNebula,
  wallpaperSupercarNight,
} from '../assets/images';

export const DESIGN_BACKDROPS = [
  { id: 'none', label: 'None (Solid / Gradient)', src: '' },
  { id: 'coastal', label: 'Coastal Horizon', src: wallpaperCoastalHorizon },
  { id: 'alpine', label: 'Alpine Dawn', src: wallpaperAlpineDawn },
  { id: 'prism', label: 'Studio Prism', src: heroStudioPrism },
  { id: 'botanical', label: 'Botanical Shadow', src: wallpaperBotanicalShadow },
  { id: 'floral', label: 'Floral Bloom', src: wallpaperFloralBloom },
  { id: 'luxury', label: 'Luxury Gold', src: wallpaperLuxuryGold },
  { id: 'arch', label: 'Architectural Arch', src: wallpaperIslamicArch },
  { id: 'nebula', label: 'Space Nebula', src: wallpaperSpaceNebula },
  { id: 'night', label: 'Night Horizon', src: wallpaperSupercarNight },
] as const;
