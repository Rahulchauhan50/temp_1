import { wishContent } from '../../content';

export interface FaceRegionConfig {
  /** Normalized coordinates [0..1] in the ORIGINAL uncropped photograph */
  centerX: number;
  centerY: number;
  radiusX: number;
  radiusY: number;
}

export interface PortraitSourceConfig {
  id: string;
  src: string;
  brightness: number;
  contrast: number;
  gamma: number;
  edgeEnhancement?: number;
  faceRegion: FaceRegionConfig;
  faceBrightness: number;
  hairBrightness: number;
  neckBrightness: number;
  shoulderBrightness: number;
  clothingBrightness: number;
  bottomFadeStart?: number;
  bottomFadeEnd?: number;
  sideFeatherRatio?: number;
  topFeatherRatio?: number;
  boundaryNoise?: number;
  boundaryRatio?: number;
  auraRatio?: number;
  dispersionReach?: number;
}

/**
 * Centralized configuration for the 6s love tunnel, sphere-to-portrait morphing,
 * balanced full upper-body portrait restoration, and reveal-synced colorful fireworks.
 */
export const animationConfig = {
  loveTunnel: {
    duration: 6,
    speedMultiplier: 1.5,
    targetHeartsPerSecond: 9,
    heartSpacing: 8,
    visibleHeartLayers: 9,
    enableRadialBlur: true,
    enableCameraDrift: true,
    enableInfiniteRecycling: true,
  },

  // Calibrated separately per photo so face, hair, neck, shoulders & clothing stay unified.
  portraits: [
    {
      id: 'rakhi-1',
      src: '/rakhi-portrait-1.png',
      brightness: 1.0,
      contrast: 1.14,
      gamma: 0.96,
      faceRegion: {
        centerX: 0.53,
        centerY: 0.39,
        radiusX: 0.16,
        radiusY: 0.16,
      },
      faceBrightness: 1.06,
      hairBrightness: 1.12,
      neckBrightness: 1.04,
      shoulderBrightness: 0.94,
      clothingBrightness: 0.85,
    },
    {
      id: 'rakhi-2',
      src: '/rakhi-portrait-2.png',
      brightness: 1.0,
      contrast: 1.14,
      gamma: 0.96,
      faceRegion: {
        centerX: 0.54,
        centerY: 0.34,
        radiusX: 0.23,
        radiusY: 0.18,
      },
      faceBrightness: 0.92,
      hairBrightness: 1.04,
      neckBrightness: 0.96,
      shoulderBrightness: 1.06,
      clothingBrightness: 1.14,
      // Stronger organic edge dissolve so the full-bleed crop melts softly into the night sky
      bottomFadeStart: 0.76,
      bottomFadeEnd: 0.99,
      sideFeatherRatio: 0.16,
      topFeatherRatio: 0.11,
      boundaryNoise: 0.055,
      boundaryRatio: 0.11,
      auraRatio: 0.03,
      dispersionReach: 0.14,
    },
  ] satisfies PortraitSourceConfig[],

  particles: {
    lowEndCount: 20000,
    mobileCount: 40000,
    desktopCount: 72000,
    particleSize: 1.84,
    particleOpacity: 0.94,
    enableBloom: true,
    enableAdaptiveSampling: true,
    enableFaceEnhancement: true,
    enableEdgeDispersion: true,
    enableDepthVariation: true,
    enableShadowRecovery: true,
    enableHighlightCompression: true,
    shimmerIntensity: 0.04,
    breathingScale: 1.008,
    breathingDuration: 6.0,
    edgeEnhancement: 0.44,
    backgroundThreshold: 7,
    // Dissolve only the final ~10-12% at the bottom so neck/shoulders/clothing stay intact
    bottomFadeStart: 0.88,
    bottomFadeEnd: 1.02,
    boundaryNoise: 0.025,
    coreParticleRatio: 0.94,
    boundaryParticleRatio: 0.04,
    atmosphericParticleRatio: 0.02,
  },

  sphere: {
    rotationSpeed: 0.45,
    tiltAmplitudeDeg: 8,
    breathingDuration: 4,
    breathingScale: 1.025,
    surfaceRatio: 0.7,
    internalRatio: 0.25,
    orbitalRatio: 0.05,
    enableShimmer: true,
    enableOrbitalMovement: true,
    palette: ['#F5D9FF', '#E5C4FF', '#FFD6E8', '#D4D8FF', '#FFF5FA'],
  },

  timing: {
    initialCloudDuration: 1.5,
    initialSphereFormation: 2.0,
    sphereHoldDuration: 2.0,
    sphereToPortraitDuration: 2.5,
    // 6s completed portrait hold accommodates reveal delay + colorful fireworks + clean fade
    portraitHoldDuration: 6.0,
    portraitToSphereDuration: 2.5,
  },

  loop: {
    enabled: true,
    repeatInitialLaunch: false,
    maintainSphereRotation: true,
  },
};

export const celebrationConfig = {
  portrait: {
    image: animationConfig.portraits[0].src,
    preserveSubjectDetails: true,
    lowEndMobileParticleCount: animationConfig.particles.lowEndCount,
    mobileParticleCount: animationConfig.particles.mobileCount,
    desktopParticleCount: animationConfig.particles.desktopCount,
    brightness: animationConfig.portraits[0].brightness,
    contrast: animationConfig.portraits[0].contrast,
    gamma: animationConfig.portraits[0].gamma,
    edgeEnhancement: animationConfig.particles.edgeEnhancement,
    particleSize: animationConfig.particles.particleSize,
    particleOpacity: animationConfig.particles.particleOpacity,
    shimmerIntensity: animationConfig.particles.shimmerIntensity,
    backgroundThreshold: animationConfig.particles.backgroundThreshold,
    enableGlow: animationConfig.particles.enableBloom,
    enableEdgeDetection: true,
    enableAdaptiveSampling: animationConfig.particles.enableAdaptiveSampling,
    enableFaceEnhancement: animationConfig.particles.enableFaceEnhancement,
    enableEdgeDispersion: animationConfig.particles.enableEdgeDispersion,
    enableDepthVariation: animationConfig.particles.enableDepthVariation,
    enableAtmosphericGlow: true,
    bottomFadeStart: animationConfig.particles.bottomFadeStart,
    bottomFadeEnd: animationConfig.particles.bottomFadeEnd,
    boundaryNoise: animationConfig.particles.boundaryNoise,
    coreParticleRatio: animationConfig.particles.coreParticleRatio,
    boundaryParticleRatio: animationConfig.particles.boundaryParticleRatio,
    atmosphericParticleRatio: animationConfig.particles.atmosphericParticleRatio,
    breathingScale: animationConfig.particles.breathingScale,
    holdDuration: animationConfig.timing.portraitHoldDuration,
    primaryColor: '#FFF8EE',
    midColor: '#FFE9E4',
    highlightColor: '#F5D7E7',
    accentColor: '#EADDF7',
  },

  greeting: {
    text: wishContent.headline,
    year: wishContent.year,
    textColor: '#FFF1CE',
    yearColor: '#FFDCA8',
    mobileTextParticleCount: 4200,
    desktopTextParticleCount: 6800,
    mobileYearParticleCount: 5200,
    desktopYearParticleCount: 8400,
  },

  background: {
    enableStars: true,
    enableStardust: true,
    enableAtmosphericGlow: true,
    enableFireworkLighting: true,
    topColor: '#020410',
    midColor: '#0B1030',
    bottomColor: '#241044',
    starCountMobile: 160,
    starCountDesktop: 280,
    stardustCountMobile: 55,
    stardustCountDesktop: 95,
  },

  fireworks: {
    enabled: true,
    triggerOnlyAfterPortrait: true,
    portraitRevealDelay: 0.4,
    stopBeforeMorph: 1.5,
    enableDuringSphere: false,
    enableDuringMorph: false,
    maxMobileBursts: 5,
    maxDesktopBursts: 7,
    enableRocketTrails: true,
    enableSecondaryBursts: true,
    enableColorfulBursts: true,
    enableHeartFireworks: true,
    enableGoldenWillow: true,
    enableDoubleExplosion: true,
    enableEnvironmentalLighting: true,
    protectFaceRegion: true,
    palettes: [
      ['#22BFFF', '#00EEFF', '#FFF7E8'], // Electric blue & cyan
      ['#FF304F', '#FFD447', '#FFE9AC'], // Crimson red & gold
      ['#FF3EA5', '#C084FC', '#FF77B7'], // Hot pink & lavender
      ['#24F58B', '#FFE9AC', '#00FFD5'], // Emerald green & champagne
      ['#A855F7', '#FFF7E8', '#C084FC'], // Purple & pearl white
      ['#FF8A24', '#FFD447', '#FFF7E8'], // Orange & yellow
      ['#FF304F', '#FFD447', '#24F58B', '#22BFFF', '#A855F7', '#FF3EA5'], // Rainbow
    ],
  },

  audio: {
    enabled: true,
    src: 'Lucky1.mp3',
    volume: 1.0,
    playOnEveryPortraitCycle: true,
    playOnManualFirework: true,
  },
};
