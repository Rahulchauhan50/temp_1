# TASK: Implement a Premium Cinematic Theatre Curtain
# Opening Animation on Initial Website Load

## 1. Project Context

I have an existing React application with several completed
cinematic animations, including:

- Opening Rakhi typography animation.
- Teddy bear and heart reveal.
- Animated Open button.
- Three-dimensional love tunnel.
- Particle sphere and portrait animation.
- Happy New Year 2027 celebration.

I want to introduce a new cinematic curtain-raising animation
before all existing animations.

When the website initially loads, the entire viewport should
be covered by a luxurious, closed theatre curtain.

The curtain should automatically rise upward and gradually
reveal the existing opening animation underneath.

The experience should feel like the beginning of a magical,
romantic theatre performance.

Preserve every existing animation, component, design and
functionality.

This is an additional introductory animation.

---

# 2. Creative Direction

Create a premium, realistic theatrical curtain.

The curtain should resemble luxurious velvet fabric found
in a royal theatre.

Visual characteristics:

- Rich deep burgundy velvet.
- Dark red and rose-colored highlights.
- Realistic vertical fabric folds.
- Deep shadows between folds.
- Soft directional lighting.
- Subtle fabric texture.
- Soft golden decorative embroidery.
- Elegant golden trim along the bottom edge.
- Slightly curved lower fabric edge.
- Natural fabric movement.
- Cinematic lighting and depth.

The curtain should completely cover the viewport initially.

The design should complement the existing romantic pink,
purple and midnight-blue website.

The curtain should feel elegant, sophisticated and magical.

Avoid cartoonish styling, flat gradients and cheap-looking
decorative elements.

---

# 3. Curtain Opening Style

I want a vertical rising theatre curtain.

The curtain should lift from the bottom toward the top
of the viewport.

The entire curtain should rise upward, gradually exposing
the website underneath.

Do not split the curtain into left and right panels.

Do not open it horizontally.

The curtain should resemble a real theatre stage curtain
being lifted by an overhead mechanism.

As the curtain rises:

- The lower edge should naturally deform.
- Different fabric sections should move with subtle delays.
- Vertical folds should compress near the top.
- Fabric should gradually gather upward.
- Slight horizontal movement should occur within the folds.
- The bottom golden trim should follow the fabric.
- Small waves should travel across the lower edge.
- Shadows should change dynamically.
- The curtain should eventually disappear completely
  above the viewport.

The movement must look physically believable.

---

# 4. Technology Requirements

Use the existing React architecture.

Preferred technologies:

- React
- Three.js
- React Three Fiber
- GSAP
- Custom GLSL vertex shader
- Custom GLSL fragment shader

Reuse the existing WebGL renderer where practical.

Implement the curtain using a subdivided PlaneGeometry
with procedural vertex displacement.

Suggested starting geometry:

Desktop:
160 horizontal segments.
100 vertical segments.

Mobile:
80 horizontal segments.
60 vertical segments.

Use a realistic seamless velvet fabric texture if available.

Alternatively, use procedural fabric shading and noise.

Do not implement the curtain as:

- A flat red rectangle.
- A static image moving upward without deformation.
- A simple CSS clip-path animation.
- A plain CSS linear gradient.
- A prerecorded video.
- A GIF.

Use real-time geometry deformation to simulate fabric motion.

A lightweight fallback can be provided for devices without
WebGL support.

---

# 5. Realistic Fabric Geometry

Generate vertical fabric folds using mathematical displacement.

Use multiple overlapping sine waves with different frequencies,
amplitudes and phase offsets.

Conceptual example:

float primaryFold =
  sin(uv.x * foldFrequency) * foldDepth;

float secondaryFold =
  sin(uv.x * foldFrequency * 2.1) *
  foldDepth * 0.28;

float subtleFold =
  sin(uv.x * foldFrequency * 4.3) *
  foldDepth * 0.08;

float displacement =
  primaryFold +
  secondaryFold +
  subtleFold;

Apply displacement along the Z axis.

Introduce subtle variations so every fold does not look
identical.

Add low-frequency noise for organic fabric irregularity.

The curtain should have approximately:

- 10–14 major folds on mobile.
- 16–24 major folds on desktop.

Maintain natural visual proportions across screen sizes.

Use the displaced geometry to calculate accurate normals
for realistic lighting.

---

# 6. Velvet Material and Lighting

Create a convincing velvet appearance.

Recommended color palette:

Deep shadow:
#21030D

Dark burgundy:
#470719

Base velvet:
#790D2C

Rich crimson:
#A4163F

Soft highlight:
#C52C59

Bright rose reflection:
#E85A78

Golden trim:
#D9AC5B

Golden highlight:
#FFE6A1

Use:

- Soft directional lighting.
- Ambient light.
- Subtle fabric sheen.
- Soft highlights along raised folds.
- Dark shadows inside recessed folds.
- Edge lighting.
- Fine material texture.

Avoid metallic reflections on the velvet surface.

The curtain should appear soft, heavy and luxurious.

Add a subtle darker vignette around the viewport edges.

Create a gentle warm light from above, illuminating the
center of the curtain.

---

# 7. Detailed Animation Timeline

Total target duration:
Approximately 3.5 seconds.

## Phase 1 — Closed Curtain

Duration: 0–0.5 seconds

Display the fully closed curtain immediately when the
website loads.

The curtain must cover the entire viewport.

No underlying website elements should be visible.

Do not display a white flash, loading spinner or empty
background before the curtain appears.

The curtain should already have realistic fabric folds,
lighting and shadows.

## Phase 2 — Anticipation

Duration: 0.5–1 second

Introduce extremely subtle fabric movement.

Examples:

- Gentle movement along the bottom edge.
- Slight ripple across the fabric.
- Soft lighting variation.
- A small amount of golden floating dust.
- Slight tension appearing in the fabric.

The viewer should feel that something is about to be revealed.

Keep these movements understated.

No excessive bouncing or shaking.

## Phase 3 — Curtain Begins Rising

Duration: 1–1.5 seconds

The bottom edge begins lifting slowly.

Start with a small amount of tension in the fabric.

Allow the center and neighboring fabric sections to lift
with slightly different timing.

The movement should create a natural curved lower edge.

The existing opening background should gradually become
visible underneath.

The fabric should appear to have weight and resistance.

## Phase 4 — Main Curtain Rise

Duration: 1.5–2.8 seconds

Accelerate the curtain upward.

The fabric should continuously gather toward the top.

Animate:

- Vertical position.
- Fold compression.
- Fabric displacement.
- Lower-edge curvature.
- Dynamic shadows.
- Golden trim deformation.

The curtain should reveal the existing website progressively
from bottom to top.

Maintain a smooth cinematic movement.

Introduce subtle secondary fabric movement caused by
acceleration.

Avoid perfectly rigid geometry.

## Phase 5 — Final Curtain Clearance

Duration: 2.8–3.2 seconds

Decelerate the curtain smoothly as it exits the viewport.

The gathered fabric should disappear completely above
the screen.

Allow a restrained trailing ripple along the lower curtain
edge.

Ensure no red strips, geometry or shadows remain visible
at the top.

## Phase 6 — Opening Animation Handoff

Duration: 3.2–3.5 seconds

Allow a few subtle golden dust particles to remain
temporarily visible.

Gradually fade them into the existing opening background.

Begin the existing Rakhi typography animation.

The transition must feel like a continuous cinematic
sequence.

Do not display any blank frame between the curtain and
the existing animation.

---

# 8. Realistic Curtain Deformation

The curtain must deform as it rises.

Use a normalized progress uniform:

uniform float uProgress;

Where:

0.0 = Fully closed curtain.
1.0 = Completely raised curtain.

Use additional shader uniforms:

uniform float uTime;
uniform float uFoldDepth;
uniform float uFoldFrequency;
uniform float uWaveStrength;
uniform float uLift;
uniform float uCompression;

During upward movement, calculate different displacement
values according to vertex positions.

Introduce:

- Progressive vertical compression.
- Slightly delayed movement across fabric sections.
- Increased gathering near the upper region.
- Small horizontal fabric contractions.
- Changing Z-axis displacement.
- Traveling waves along the bottom boundary.

Example conceptual deformation:

float wave =
  sin(uv.x * 8.0 + uTime * 3.0)
  * uWaveStrength
  * sin(uProgress * 3.14159265);

Ensure additional deformation gradually returns to zero
at the end of the animation.

The curtain should not stretch unnaturally or expose
holes between geometry segments.

---

# 9. Golden Trim and Magical Particles

Add a thin, elegant golden embroidered border along the
bottom edge of the curtain.

The trim must follow the exact fabric geometry.

It should deform, curve and rise together with the curtain.

Avoid unnecessarily thick golden decorations.

Add a subtle layer of golden floating dust.

Suggested particle counts:

Mobile:
30–50 particles.

Desktop:
60–100 particles.

Particles should:

- Drift slowly.
- Shimmer subtly.
- Vary in brightness.
- React gently to the rising curtain.
- Remain visible briefly after the curtain disappears.

The effect should resemble magical dust illuminated by
stage lighting.

Do not create fireworks during the curtain animation.

---

# 10. Integration With Existing Animations

This is a critical requirement.

The existing Rakhi typography animation must not start
playing behind the closed curtain.

Otherwise, part of the original animation will be missed.

Implement an application-level animation sequence controller.

Suggested states:

LOADING

CURTAIN_CLOSED

CURTAIN_RISING

CURTAIN_COMPLETE

RAKHI_INTRO

TEDDY_REVEAL

OPEN_BUTTON

LOVE_TUNNEL

CELEBRATION

The existing opening animation should remain paused
until the curtain clears the viewport.

Preload the required opening assets during the curtain
animation.

Render the first frame of the existing opening scene
underneath the curtain.

Start the original animation timeline only when the
curtain reveal is complete.

Example conceptual integration:

<CurtainIntro
  onComplete={() => {
    setIntroReady(true);
  }}
/>

<ExistingRakhiIntro
  isPlaying={introReady}
/>

Adapt this logic to the existing project structure.

Do not rely on unrelated hardcoded setTimeout calls.

Use GSAP timeline completion callbacks or an equivalent
reliable animation controller.

---

# 11. Initial Page Loading

The curtain should appear immediately on initial page load.

Prevent the existing website from flashing before React
or WebGL initializes.

Use a matching dark burgundy initial HTML/CSS background
or lightweight curtain placeholder.

Once the WebGL curtain is ready, seamlessly replace the
placeholder.

Preload:

- Curtain material.
- Required textures.
- Initial opening assets.
- Required fonts.

Begin the curtain animation once the necessary opening
assets are ready.

Do not unnecessarily delay the experience while waiting
for unrelated later-screen assets.

Provide a timeout and graceful fallback so a failed
asset cannot leave the curtain permanently closed.

---

# 12. Responsive Design

The website is primarily designed for mobile devices.

Support:

- 320px mobile.
- 360px mobile.
- 375px mobile.
- 390px mobile.
- 430px mobile.
- Tablets.
- Desktop screens.

The curtain must cover the entire viewport regardless
of aspect ratio.

Use dynamic viewport dimensions.

Ensure:

- No gaps around the corners.
- No visible horizontal overflow.
- No uncovered bottom section.
- Correct behavior with mobile browser address bars.
- Responsive fold density.
- Smooth resizing.
- Correct camera and geometry positioning.

Temporarily disable scrolling during the animation.

Restore the original scrolling behavior after completion.

---

# 13. Performance Requirements

Maintain smooth motion on mobile devices.

Use GPU-based vertex displacement.

Avoid CPU-based geometry recalculation on every frame
where possible.

Use:

- Lightweight shader calculations.
- Adaptive geometry subdivisions.
- Limited device pixel ratio.
- Efficient GSAP timelines.
- Reusable geometry and materials.

Target 60 FPS on capable devices.

Dispose of curtain-specific resources after the
animation completes.

Do not accidentally dispose of shared renderer resources
used by subsequent animations.

Handle React Strict Mode without duplicate animation
playback.

Provide reduced-motion support.

For reduced-motion users, use a brief simplified reveal
or immediately display the existing opening scene.

---

# 14. Centralized Configuration

Create a configurable animation object.

Example:

const curtainConfig = {
  enabled: true,

  duration: 3.5,

  initialHold: 0.5,
  anticipationDuration: 0.5,
  riseDuration: 2.2,
  handoffDuration: 0.3,

  mobileFoldCount: 12,
  desktopFoldCount: 20,

  foldDepth: 0.12,
  waveStrength: 0.035,

  enableVelvetTexture: true,
  enableGoldenTrim: true,
  enableGoldenDust: true,
  enableDynamicLighting: true,

  mobileDustCount: 40,
  desktopDustCount: 80,

  playOnPageLoad: true,
  playOnInternalNavigation: false,

  baseColor: "#790D2C",
  shadowColor: "#21030D",
  highlightColor: "#C52C59",
  trimColor: "#D9AC5B"
};

Allow easy adjustment of timing, colors, fold density
and movement intensity.

---

# 15. Strict Restrictions

DO NOT:

- Change the existing website design.
- Modify the original Rakhi typography animation.
- Modify the existing teddy bear illustration.
- Modify the Open button interaction.
- Modify the love tunnel.
- Modify the particle portrait animation.
- Automatically skip existing animation stages.
- Open the curtain horizontally.
- Use a flat rectangular curtain.
- Use prerecorded videos or GIFs.
- Add unnecessary buttons or loading indicators.
- Introduce background music or sound effects.
- Display a blank frame during the transition.

---

# 16. Acceptance Criteria

The implementation is complete when:

1. The website initially displays a fully closed,
   realistic velvet theatre curtain.

2. The curtain contains convincing fabric folds,
   shadows and lighting.

3. The curtain automatically rises vertically.

4. The fabric deforms and gathers naturally.

5. Golden trim follows the fabric movement.

6. The underlying website is progressively revealed.

7. The curtain completely disappears above the viewport.

8. The original Rakhi animation starts from its first frame.

9. There is no white flash or visible layout shift.

10. The complete experience works smoothly on mobile.

11. The curtain does not replay during internal navigation.

12. All existing website functionality remains unchanged.

Test the animation in a browser at normal speed and
slow playback.

Inspect the initial closed state, fabric movement,
half-open state, final clearance and handoff into the
original animation.

Implement the actual changes directly in the existing
React project.

Do not provide only a theoretical explanation or
implementation plan.