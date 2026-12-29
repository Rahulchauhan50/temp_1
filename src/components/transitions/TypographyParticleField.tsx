import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import type { PortalAnimState } from './CameraController';
import { heartTunnelConfig } from './transitionConfig';

const FIELD_VERT = /* glsl */ `
uniform float uTime;
uniform float uCameraZ;
uniform float uTextAspect;
uniform float uWordWidth;
uniform float uOpacity;
uniform float uRadialBlur;
uniform float uCurvature;
uniform float uTunnelSpan;

// x: local offset x, y: local offset y, z: base z (wrapped continuously in front of camera)
attribute vec3 aPos;
attribute vec3 aColor;
// x: roll (rad), y: driftPhase, z: baseOpacity
attribute vec3 aParams;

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
  vColor = aColor;

  // Stateless Z-wrapping keeps the ambient field continuously populated along -Z
  float rel = mod(aPos.z - uCameraZ, uTunnelSpan);
  if (rel > 0.0) rel -= uTunnelSpan;
  float z = uCameraZ + rel;

  float depth = uCameraZ - z;
  float phase = aParams.y;
  vec2 spine = tunnelCenter(z);
  vec3 pos = vec3(
    spine.x + aPos.x + sin(uTime * 0.8 + phase) * 0.4,
    spine.y + aPos.y + cos(uTime * 0.95 + phase * 1.3) * 0.34,
    z
  );

  float nearFade = smoothstep(1.2, 7.5, depth);
  float farFade = 1.0 - smoothstep(68.0, 128.0, depth);
  float frontMask = step(0.5, depth);

  float wordW = uWordWidth;
  float wordH = wordW / max(0.5, uTextAspect);

  vec4 mvCenter = modelViewMatrix * vec4(pos, 1.0);
  vec4 clipCenter = projectionMatrix * mvCenter;
  vec2 ndc = clipCenter.xy / max(0.001, clipCenter.w);
  float edge = smoothstep(0.25, 1.15, length(ndc));
  vec2 radDir = length(ndc) > 0.001 ? normalize(ndc) : vec2(0.0);
  float blurAmt = uRadialBlur * edge * clamp(1.0 - depth / 60.0, 0.2, 1.0);
  vBlurVec = radDir * blurAmt * 0.35;

  // Subtle radial stretch along screen velocity vector near viewport edges
  float c = cos(aParams.x);
  float s = sin(aParams.x);
  vec2 scaled = vec2(position.x * wordW * (1.0 + blurAmt * 1.4), position.y * wordH);
  mvCenter.xy += vec2(scaled.x * c - scaled.y * s, scaled.x * s + scaled.y * c);
  gl_Position = projectionMatrix * mvCenter;

  // Atmospheric shift: near brighter pearl/pink, distant softer magenta
  float distMix = clamp(depth / 110.0, 0.0, 1.0);
  vColor = mix(mix(aColor, vec3(1.0, 0.96, 0.99), 0.22), aColor * vec3(0.84, 0.62, 0.88), distMix);
  vAlpha = aParams.z * nearFade * farFade * frontMask * uOpacity;
}
`;

const FIELD_FRAG = /* glsl */ `
uniform sampler2D uMap;

varying vec2 vUv;
varying vec3 vColor;
varying float vAlpha;
varying vec2 vBlurVec;

void main() {
  float cov;
  if (length(vBlurVec) > 0.002) {
    cov = texture2D(uMap, vUv).a * 0.52
        + texture2D(uMap, vUv + vBlurVec).a * 0.24
        + texture2D(uMap, vUv - vBlurVec).a * 0.24;
  } else {
    cov = texture2D(uMap, vUv).a;
  }
  if (cov < 0.03 || vAlpha < 0.01) discard;
  gl_FragColor = vec4(vColor, cov * vAlpha);
}
`;

const PALETTE = ['#fff5f8', '#fbcfe8', '#f9a8d4', '#f472a4', '#ec4899'];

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

interface TypographyParticleFieldProps {
  texture: THREE.CanvasTexture;
  textAspect: number;
  count: number;
  animRef: React.RefObject<PortalAnimState>;
}

const TUNNEL_SPAN = 132;

export default function TypographyParticleField({
  texture,
  textAspect,
  count,
  animRef,
}: TypographyParticleFieldProps) {
  const meshRef = useRef<THREE.InstancedMesh>(null);

  const { geometry, countActual } = useMemo(() => {
    const rng = mulberry32(20270517);
    const pos = new Float32Array(count * 3);
    const col = new Float32Array(count * 3);
    const params = new Float32Array(count * 3);

    for (let i = 0; i < count; i++) {
      let z: number;
      let radius: number;
      let angle: number;

      if (i < 42) {
        // Distant peephole cluster so peering straight through 'O' immediately reveals crisp 3D "Rakhi" words
        z = -18 - rng() * 34;
        radius = 0.8 + rng() * 5.2;
        angle = rng() * Math.PI * 2;
      } else {
        z = -rng() * TUNNEL_SPAN;
        const minR = i < count * 0.45 ? 4.2 : 9.2;
        const maxR = 34;
        radius = minR + (maxR - minR) * Math.sqrt(rng());
        angle = rng() * Math.PI * 2;
      }

      const i3 = i * 3;
      pos[i3] = Math.cos(angle) * radius;
      pos[i3 + 1] = Math.sin(angle) * radius * 0.86;
      pos[i3 + 2] = z;

      const [r, g, b] = hexToSrgb(PALETTE[Math.floor(rng() * PALETTE.length)]);
      col[i3] = r;
      col[i3 + 1] = g;
      col[i3 + 2] = b;

      params[i3] = (rng() * 2 - 1) * THREE.MathUtils.degToRad(11);
      params[i3 + 1] = rng() * Math.PI * 2;
      params[i3 + 2] = 0.52 + rng() * 0.46;
    }

    const geo = new THREE.PlaneGeometry(1, 1);
    geo.setAttribute('aPos', new THREE.InstancedBufferAttribute(pos, 3));
    geo.setAttribute('aColor', new THREE.InstancedBufferAttribute(col, 3));
    geo.setAttribute('aParams', new THREE.InstancedBufferAttribute(params, 3));
    return { geometry: geo, countActual: count };
  }, [count]);

  const material = useMemo(() => {
    return new THREE.ShaderMaterial({
      vertexShader: FIELD_VERT,
      fragmentShader: FIELD_FRAG,
      transparent: true,
      depthWrite: false,
      depthTest: true,
      uniforms: {
        uMap: { value: texture },
        uTime: { value: 0 },
        uCameraZ: { value: 0 },
        uTextAspect: { value: textAspect },
        uWordWidth: { value: 3.1 },
        uOpacity: { value: 1 },
        uRadialBlur: { value: 0 },
        uCurvature: {
          value: heartTunnelConfig.enableTunnelCurvature
            ? heartTunnelConfig.tunnelCurvatureIntensity
            : 0,
        },
        uTunnelSpan: { value: TUNNEL_SPAN },
      },
    });
  }, [texture, textAspect]);

  useEffect(() => {
    const mesh = meshRef.current;
    if (!mesh) return;
    const identity = new THREE.Matrix4();
    for (let i = 0; i < countActual; i++) {
      mesh.setMatrixAt(i, identity);
    }
    mesh.instanceMatrix.needsUpdate = true;
  }, [countActual]);

  useEffect(() => {
    return () => {
      geometry.dispose();
      material.dispose();
    };
  }, [geometry, material]);

  useFrame(({ camera }) => {
    const state = animRef.current;
    if (!state) return;
    const u = material.uniforms;
    u.uTime.value = state.time;
    u.uCameraZ.value = camera.position.z;
    u.uOpacity.value = state.fieldOpacity * state.universeOpacity;
    u.uRadialBlur.value = heartTunnelConfig.enableRadialBlur ? state.radialBlur : 0;
  });

  return (
    <instancedMesh
      ref={meshRef}
      args={[geometry, material, countActual]}
      frustumCulled={false}
      renderOrder={1}
    />
  );
}
