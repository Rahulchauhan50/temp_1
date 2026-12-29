import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import type { PortalAnimState } from './CameraController';
import { heartTunnelConfig, type CameraPath } from './transitionConfig';
import { buildPortalHeartContour } from './utils/extractHeartContour';

const MAX_LAYERS = 36;

const HEART_VERT = /* glsl */ `
uniform float uTime;
uniform float uCameraZ;
uniform float uTextAspect;
uniform float uMorph;
uniform float uUniverseOpacity;
uniform float uRadialBlur;
uniform float uCurvature;
uniform float uEnableDepthOpacity;
uniform float uLayerZ[${MAX_LAYERS}];
uniform float uLayerActive[${MAX_LAYERS}];

// xy: heart contour local offset, z: subtle z jitter
attribute vec3 aContour;
// xyz: scattered offset used during Phase 4 morph from floating words into hearts
attribute vec3 aScatter;
attribute vec3 aColor;
// x: wordW, y: roll (rad), z: phase
attribute vec3 aParams;
// x: layerIndex (0..heartLayers-1)
attribute float aLayer;

varying vec2 vUv;
varying vec3 vColor;
varying float vAlpha;
varying vec2 vBlurVec;

vec2 tunnelCenter(float z) {
  if (uCurvature <= 0.0001) return vec2(0.0);
  float cx = sin(z * 0.022) * 8.5 * uCurvature + cos(z * 0.009) * 4.0 * uCurvature;
  float cy = cos(z * 0.018) * 6.0 * uCurvature - sin(z * 0.011) * 3.0 * uCurvature;
  return vec2(cx, cy);
}

void main() {
  vUv = uv;

  int li = int(aLayer + 0.5);
  float isActive = uLayerActive[li];
  float baseZ = uLayerZ[li];
  float z = baseZ + aContour.z;
  float depth = uCameraZ - z;

  if (isActive < 0.5 || depth < 0.35) {
    gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
    vAlpha = 0.0;
    vBlurVec = vec2(0.0);
    vColor = aColor;
    return;
  }

  // Stagger morph front-to-back so the first hearts condense naturally out of floating words
  float stagger = min(0.45, aLayer * 0.042);
  float lm = clamp((uMorph * 1.48) - stagger, 0.0, 1.0);
  float layerMorph = lm * lm * (3.0 - 2.0 * lm);

  vec2 spine = tunnelCenter(z);
  float pulse = 1.0 + sin(uTime * 2.0 + aParams.z) * 0.014;
  vec3 targetPos = vec3(spine.x + aContour.x * pulse, spine.y + aContour.y * pulse, z);
  vec3 scatterPos = vec3(spine.x + aScatter.x, spine.y + aScatter.y, z + aScatter.z);
  vec3 pos = mix(scatterPos, targetPos, layerMorph);

  // Perspective distance fades hide recycling completely at the far end of the wormhole
  float nearFade = smoothstep(0.65, 5.2, depth);
  float farFade = uEnableDepthOpacity > 0.5 ? (1.0 - smoothstep(92.0, 196.0, depth)) : 1.0;

  float wordW = aParams.x;
  float wordH = wordW / max(0.5, uTextAspect);

  vec4 mvCenter = modelViewMatrix * vec4(pos, 1.0);
  vec4 clipCenter = projectionMatrix * mvCenter;
  vec2 ndc = clipCenter.xy / max(0.001, clipCenter.w);
  float edge = smoothstep(0.28, 1.18, length(ndc));
  vec2 radDir = length(ndc) > 0.001 ? normalize(ndc) : vec2(0.0);
  float blurAmt = uRadialBlur * edge * clamp(1.0 - depth / 48.0, 0.1, 1.0);
  vBlurVec = radDir * blurAmt * 0.38;

  float c = cos(aParams.y);
  float s = sin(aParams.y);
  vec2 scaled = vec2(position.x * wordW * (1.0 + blurAmt * 1.55), position.y * wordH);
  mvCenter.xy += vec2(scaled.x * c - scaled.y * s, scaled.x * s + scaled.y * c);
  gl_Position = projectionMatrix * mvCenter;

  // Atmospheric depth palette: near pearl-white/pink -> mid rose -> distant soft magenta
  float distT = clamp(depth / 145.0, 0.0, 1.0);
  // Smooth intensity surge as each heart rushes past the camera lens
  float nearGlow = smoothstep(28.0, 6.0, depth) * 0.22;
  vec3 nearCol = mix(aColor, vec3(1.0, 0.96, 0.99), 0.38 + nearGlow);
  vec3 midCol = aColor;
  vec3 farCol = mix(aColor, vec3(0.64, 0.24, 0.56), 0.52);
  vColor = distT < 0.38
    ? mix(nearCol, midCol, distT / 0.38)
    : mix(midCol, farCol, (distT - 0.38) / 0.62);

  // Fade gently from soft ambient scatter into bright locked heart rings
  float morphGain = mix(0.45, 1.0, layerMorph);
  vAlpha = nearFade * farFade * morphGain * uUniverseOpacity * (1.0 + nearGlow * 0.6);
}
`;

const HEART_FRAG = /* glsl */ `
uniform sampler2D uMap;

varying vec2 vUv;
varying vec3 vColor;
varying float vAlpha;
varying vec2 vBlurVec;

void main() {
  float cov;
  if (length(vBlurVec) > 0.002) {
    cov = texture2D(uMap, vUv).a * 0.5
        + texture2D(uMap, vUv + vBlurVec).a * 0.25
        + texture2D(uMap, vUv - vBlurVec).a * 0.25;
  } else {
    cov = texture2D(uMap, vUv).a;
  }
  if (cov < 0.03 || vAlpha < 0.01) discard;
  gl_FragColor = vec4(vColor, cov * vAlpha);
}
`;

const RING_PALETTE = ['#fff5f8', '#fbcfe8', '#f472a4', '#f9a8d4'];

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function hexToSrgb(hex: string): [number, number, number] {
  const n = parseInt(hex.slice(1), 16);
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
}

interface RecursiveHeartPortalsProps {
  texture: THREE.CanvasTexture;
  textAspect: number;
  aspect: number;
  isMobile: boolean;
  path: CameraPath;
  animRef: React.RefObject<PortalAnimState>;
}

/**
 * 30-layer infinitely recycling 3D heart typography wormhole built in one InstancedMesh draw call.
 * Words are arc-length spaced along the tilted teddy heart curve and follow the shared curved spine.
 */
export default function RecursiveHeartPortals({
  texture,
  textAspect,
  aspect,
  isMobile,
  path,
  animRef,
}: RecursiveHeartPortalsProps) {
  const meshRef = useRef<THREE.InstancedMesh>(null);
  const layerCount = Math.max(8, Math.min(MAX_LAYERS, heartTunnelConfig.heartLayers));
  const wordsPerHeart = isMobile
    ? Math.max(40, Math.min(52, heartTunnelConfig.wordsPerHeart))
    : Math.max(40, Math.min(80, heartTunnelConfig.wordsPerHeart));
  const spacing = heartTunnelConfig.heartSpacing;
  const poolSpan = layerCount * spacing;

  const { geometry, instanceCount } = useMemo(() => {
    const rng = mulberry32(884213);
    const contour = buildPortalHeartContour(wordsPerHeart);
    const total = layerCount * wordsPerHeart;

    const aContour = new Float32Array(total * 3);
    const aScatter = new Float32Array(total * 3);
    const aColor = new Float32Array(total * 3);
    const aParams = new Float32Array(total * 3);
    const aLayer = new Float32Array(total);

    // Every heart shares constant physical world dimensions; perspective creates nested depth
    const heartRadius = aspect < 0.8 ? 5.9 : 9.0;
    const baseWordW = aspect < 0.8 ? 1.38 : 1.95;

    let idx = 0;
    for (let l = 0; l < layerCount; l++) {
      const hex = RING_PALETTE[l % RING_PALETTE.length];
      const [cr, cg, cb] = hexToSrgb(hex);

      for (let i = 0; i < wordsPerHeart; i++) {
        const pt = contour[i];
        const i3 = idx * 3;
        aContour[i3] = pt.x * heartRadius;
        aContour[i3 + 1] = pt.y * heartRadius;
        aContour[i3 + 2] = (rng() * 2 - 1) * 0.25;

        const sAngle = rng() * Math.PI * 2;
        const sRad = 6 + rng() * 24;
        aScatter[i3] = Math.cos(sAngle) * sRad;
        aScatter[i3 + 1] = Math.sin(sAngle) * sRad * 0.88;
        aScatter[i3 + 2] = (rng() * 2 - 1) * 8;

        const tint = i % 7 === 0 ? 0.16 : 0;
        aColor[i3] = Math.min(1, cr + tint);
        aColor[i3 + 1] = Math.min(1, cg + tint);
        aColor[i3 + 2] = Math.min(1, cb + tint);

        const wordW = baseWordW * (0.94 + rng() * 0.14);
        const roll = (rng() * 2 - 1) * THREE.MathUtils.degToRad(5.5);
        aParams[i3] = wordW;
        aParams[i3 + 1] = roll;
        aParams[i3 + 2] = l * 0.65 + i * 0.08;
        aLayer[idx] = l;
        idx++;
      }
    }

    const geo = new THREE.PlaneGeometry(1, 1);
    geo.setAttribute('aContour', new THREE.InstancedBufferAttribute(aContour, 3));
    geo.setAttribute('aScatter', new THREE.InstancedBufferAttribute(aScatter, 3));
    geo.setAttribute('aColor', new THREE.InstancedBufferAttribute(aColor, 3));
    geo.setAttribute('aParams', new THREE.InstancedBufferAttribute(aParams, 3));
    geo.setAttribute('aLayer', new THREE.InstancedBufferAttribute(aLayer, 1));
    return { geometry: geo, instanceCount: total };
  }, [layerCount, wordsPerHeart, aspect]);

  const material = useMemo(() => {
    return new THREE.ShaderMaterial({
      vertexShader: HEART_VERT,
      fragmentShader: HEART_FRAG,
      transparent: true,
      depthWrite: false,
      depthTest: true,
      uniforms: {
        uMap: { value: texture },
        uTime: { value: 0 },
        uCameraZ: { value: 0 },
        uTextAspect: { value: textAspect },
        uMorph: { value: 0 },
        uUniverseOpacity: { value: 1 },
        uRadialBlur: { value: 0 },
        uCurvature: {
          value: heartTunnelConfig.enableTunnelCurvature
            ? heartTunnelConfig.tunnelCurvatureIntensity
            : 0,
        },
        uEnableDepthOpacity: { value: heartTunnelConfig.enableDepthOpacity ? 1 : 0 },
        uLayerZ: { value: new Float32Array(MAX_LAYERS) },
        uLayerActive: { value: new Float32Array(MAX_LAYERS) },
      },
    });
  }, [texture, textAspect]);

  useEffect(() => {
    const mesh = meshRef.current;
    if (!mesh) return;
    const identity = new THREE.Matrix4();
    for (let i = 0; i < instanceCount; i++) {
      mesh.setMatrixAt(i, identity);
    }
    mesh.instanceMatrix.needsUpdate = true;
  }, [instanceCount]);

  useEffect(() => {
    return () => {
      geometry.dispose();
      material.dispose();
    };
  }, [geometry, material]);

  useFrame(({ camera }) => {
    const state = animRef.current;
    if (!state) return;

    const camZ = camera.position.z;
    const u = material.uniforms;
    u.uTime.value = state.time;
    u.uCameraZ.value = camZ;
    u.uMorph.value = state.morphProgress;
    u.uUniverseOpacity.value = state.universeOpacity;
    u.uRadialBlur.value = heartTunnelConfig.enableRadialBlur ? state.radialBlur : 0;

    // Stateless recycling keeps memory bounded, never spawns past lastHeartZ, and supports instant seek
    const layerZArr = u.uLayerZ.value as Float32Array;
    const activeArr = u.uLayerActive.value as Float32Array;
    const recycleMargin = 3.0;
    const showHearts = state.time >= path.milestones.tFlightEnd - 0.55;

    for (let i = 0; i < MAX_LAYERS; i++) {
      if (i >= layerCount || !showHearts) {
        activeArr[i] = 0;
        layerZArr[i] = 999;
        continue;
      }
      const baseZ = path.firstHeartZ - i * spacing;
      let z = baseZ;
      if (heartTunnelConfig.enableInfiniteRecycling && z > camZ + recycleMargin) {
        const wraps = Math.ceil((z - (camZ + recycleMargin)) / poolSpan);
        z -= wraps * poolSpan;
      }
      if (z < path.lastHeartZ || z > camZ + recycleMargin) {
        activeArr[i] = 0;
      } else {
        activeArr[i] = 1;
      }
      layerZArr[i] = z;
    }
  });

  return (
    <instancedMesh
      ref={meshRef}
      args={[geometry, material, instanceCount]}
      frustumCulled={false}
      renderOrder={2}
    />
  );
}
