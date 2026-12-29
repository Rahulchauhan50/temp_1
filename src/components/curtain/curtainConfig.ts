/**
 * Centralized configuration for the center-parting royal velvet theatre curtain
 * (with top pleated valance, layered scalloped swags, and side cascading jabots).
 */
export const curtainConfig = {
  enabled: true,

  /** Total target sequence duration in seconds (0.5 + 0.5 + 2.2 + 0.3 = 3.5s) */
  duration: 3.5,

  initialHold: 0.5,
  anticipationDuration: 0.5,
  riseDuration: 2.2,
  handoffDuration: 0.3,

  openingStyle: 'split-center' as 'split-center' | 'vertical-rise',

  /** Pleats per side panel (7x2 = 14 mobile, 11x2 = 22 desktop) */
  mobileFoldCount: 7,
  desktopFoldCount: 11,

  /** Scalloped festoon swags draped across the upper edge */
  mobileSwagCount: 3,
  desktopSwagCount: 5,
  valanceHeightRatio: 0.11,
  swagDropRatio: 0.19,
  sideJabotDropRatio: 0.28,
  liftValanceOnExit: true,

  foldDepth: 0.048,
  waveStrength: 0.028,

  enableVelvetTexture: true,
  enableGoldenTrim: true,
  enableInnerSeamTrim: true,
  enableSwagTrim: true,
  enableGoldenDust: true,
  enableDynamicLighting: true,

  mobileDustCount: 40,
  desktopDustCount: 80,

  /** Safety timeout (s) so a failed/slow opening asset can never trap the curtain closed */
  assetWaitTimeout: 1.2,

  playOnPageLoad: true,
  playOnInternalNavigation: false,

  shadowColor: '#21030D',
  darkBurgundy: '#470719',
  baseColor: '#790D2C',
  richCrimson: '#A4163F',
  highlightColor: '#C52C59',
  roseHighlight: '#E85A78',
  trimColor: '#D9AC5B',
  trimHighlight: '#FFE6A1',
} as const;
