import { wishContent } from './content';

// All durations are in seconds.
export const introConfig = {
  text: wishContent.herName,

  duration: 8.5,

  heroHoldDuration: 1.0,
  rapidPullbackDuration: 2.5,
  spaceTravelDuration: 1.0,
  heartFormationDuration: 2.0,
  teddyRevealDuration: 1.5,
  buttonRevealDuration: 0.5,

  desktopParticleCount: 1200,
  mobileParticleCount: 520,

  cameraFov: 55,
  cameraTravelDistance: 110,

  enableParallax: true,
  enableAtmosphericDepth: true,
  enableMotionBlur: false,

  maxCameraRoll: 2, // degrees
  maxParticleRotation: 10, // degrees

  particleStagger: 0.35,

  fontFamily: '"Plus Jakarta Sans", ui-sans-serif, system-ui, sans-serif',
  fontWeight: 600,

  enableIntro: true,
  playOncePerSession: false,
};
