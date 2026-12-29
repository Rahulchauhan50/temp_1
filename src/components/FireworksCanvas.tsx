import { useEffect, useRef } from 'react';

interface FireworksCanvasProps {
  active: boolean;
  burstTrigger: number;
}

interface Sparkle {
  nx: number;
  ny: number;
  size: number;
  baseAlpha: number;
  phase: number;
  speed: number;
  color: string;
  cross: boolean;
}

interface Rocket {
  x: number;
  y: number;
  vx: number;
  vy: number;
  targetY: number;
  palette: readonly string[];
  trail: Array<{ x: number; y: number }>;
}

interface Particle {
  x: number;
  y: number;
  px: number;
  py: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  size: number;
  color: string;
  drag: number;
  gravity: number;
  twinkle: boolean;
}

interface Flash {
  x: number;
  y: number;
  radius: number;
  maxRadius: number;
  life: number;
  maxLife: number;
  color: string;
}

const PALETTES: readonly (readonly string[])[] = [
  ['#fff5f8', '#f9a8d4', '#f472a4'],
  ['#ffffff', '#fbcfe8', '#ec4899'],
  ['#ffe4ef', '#f472a4', '#db2777'],
  ['#fff7fb', '#fda4c5', '#f43f7e'],
];

const SPARKLE_COLORS = ['#ffffff', '#e0e7ff', '#ffe4f1', '#f9a8d4'];

function pick<T>(arr: readonly T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}

function createSparkles(count: number): Sparkle[] {
  return Array.from({ length: count }, () => ({
    nx: Math.random(),
    ny: Math.random() * 0.94,
    size: 1.4 + Math.random() * 2.2,
    baseAlpha: 0.25 + Math.random() * 0.45,
    phase: Math.random() * Math.PI * 2,
    speed: 0.9 + Math.random() * 1.8,
    color: pick(SPARKLE_COLORS),
    cross: Math.random() > 0.68,
  }));
}

export default function FireworksCanvas({
  active,
  burstTrigger,
}: FireworksCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const activeRef = useRef(active);
  const lastTriggerRef = useRef(0);
  const volleyRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    activeRef.current = active;
  }, [active]);

  useEffect(() => {
    if (burstTrigger > lastTriggerRef.current) {
      lastTriggerRef.current = burstTrigger;
      volleyRef.current?.();
    }
  }, [burstTrigger]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
    let reducedMotion = motionQuery.matches;

    let width = 0;
    let height = 0;
    let sparkles: Sparkle[] = [];
    const rockets: Rocket[] = [];
    const particles: Particle[] = [];
    const flashes: Flash[] = [];
    const timeouts: number[] = [];

    let rafId: number | null = null;
    let lastTime = 0;
    let nextLaunchIn = 0.65;
    let disposed = false;

    const getMaxParticles = () => (width < 480 ? 280 : 420);

    const resize = () => {
      const nextW = window.innerWidth;
      const nextH = window.innerHeight;
      if (Math.abs(nextW - width) <= 1 && Math.abs(nextH - height) <= 1) {
        return;
      }

      const prevW = width;
      width = nextW;
      height = nextH;

      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      if (sparkles.length === 0 || Math.abs(width - prevW) > 120) {
        sparkles = createSparkles(width < 480 ? 48 : 76);
      }
      if (reducedMotion && rafId === null) {
        drawFrame(performance.now() * 0.001, 0);
      }
    };

    const spawnBurst = (x: number, y: number, palette: readonly string[], scale = 1) => {
      flashes.push({
        x,
        y,
        radius: 6,
        maxRadius: (reducedMotion ? 90 : 112) * scale,
        life: 0,
        maxLife: reducedMotion ? 0.85 : 0.36,
        color: palette[2] ?? '#f9a8d4',
      });

      if (reducedMotion) {
        startLoop();
        return;
      }

      const cap = getMaxParticles();
      const remaining = cap - particles.length;
      if (remaining < 16) return;

      const outerCount = Math.min(remaining, Math.round((width < 480 ? 44 : 58) * scale));
      const baseSpeed = (width < 480 ? 135 : 165) * scale;

      for (let i = 0; i < outerCount; i++) {
        const angle = (Math.PI * 2 * i) / outerCount + (Math.random() - 0.5) * 0.14;
        const speed = baseSpeed * (0.45 + Math.random() * 0.65);
        particles.push({
          x,
          y,
          px: x,
          py: y,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed,
          life: 0,
          maxLife: 0.95 + Math.random() * 0.7,
          size: 1.8 + Math.random() * 1.5,
          color: pick(palette),
          drag: 0.968 + Math.random() * 0.016,
          gravity: 54 + Math.random() * 24,
          twinkle: Math.random() > 0.35,
        });
      }

      const innerBudget = cap - particles.length;
      if (innerBudget >= 14 && Math.random() > 0.25) {
        const innerCount = Math.min(innerBudget, 18);
        const innerColor = palette[0] ?? '#be185d';
        for (let i = 0; i < innerCount; i++) {
          const angle = (Math.PI * 2 * i) / innerCount + (Math.random() - 0.5) * 0.2;
          const speed = baseSpeed * (0.28 + Math.random() * 0.22);
          particles.push({
            x,
            y,
            px: x,
            py: y,
            vx: Math.cos(angle) * speed,
            vy: Math.sin(angle) * speed,
            life: 0,
            maxLife: 0.7 + Math.random() * 0.45,
            size: 1.3 + Math.random() * 0.9,
            color: innerColor,
            drag: 0.96,
            gravity: 38,
            twinkle: true,
          });
        }
      }
    };

    const launchRocket = (targetX?: number, targetY?: number, palette = pick(PALETTES)) => {
      if (reducedMotion) {
        spawnBurst(
          targetX ?? width * (0.22 + Math.random() * 0.56),
          targetY ?? height * (0.18 + Math.random() * 0.32),
          palette,
          0.95,
        );
        return;
      }

      const tx = targetX ?? width * (0.14 + Math.random() * 0.72);
      const ty = targetY ?? height * (0.14 + Math.random() * 0.34);
      const startX = tx + (Math.random() - 0.5) * Math.min(width * 0.24, 90);
      const startY = height + 10;
      const flightTime = 0.62 + Math.random() * 0.24;

      rockets.push({
        x: startX,
        y: startY,
        vx: (tx - startX) / flightTime,
        vy: (ty - startY) / flightTime,
        targetY: ty,
        palette,
        trail: [{ x: startX, y: startY }],
      });
    };

    const moonPath =
      typeof Path2D !== 'undefined'
        ? new Path2D('M47 14 A26 26 0 1 0 65 53 A20 20 0 1 1 47 14Z')
        : null;

    const drawBackdrop = (elapsed: number) => {
      const bg = ctx.createLinearGradient(0, 0, 0, height);
      bg.addColorStop(0, '#090c22');
      bg.addColorStop(0.55, '#15193a');
      bg.addColorStop(1, '#291c3e');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, width, height);

      const nebula = ctx.createRadialGradient(
        width * 0.5,
        height * 0.96,
        10,
        width * 0.5,
        height * 0.96,
        Math.max(width, height) * 0.72,
      );
      nebula.addColorStop(0, 'rgba(244, 114, 164, 0.2)');
      nebula.addColorStop(0.45, 'rgba(124, 58, 138, 0.14)');
      nebula.addColorStop(1, 'rgba(9, 12, 34, 0)');
      ctx.fillStyle = nebula;
      ctx.fillRect(0, 0, width, height);

      // Matching glowing crescent moon in upper-right sky
      const moonRight = width - 20;
      const moonTop = Math.max(18, height * 0.022);
      const mx = moonRight - 48;
      const my = moonTop + 48;
      const moonHalo = ctx.createRadialGradient(mx, my, 4, mx, my, 58);
      moonHalo.addColorStop(0, 'rgba(255, 248, 232, 0.36)');
      moonHalo.addColorStop(0.45, 'rgba(255, 228, 241, 0.14)');
      moonHalo.addColorStop(1, 'rgba(9, 12, 34, 0)');
      ctx.fillStyle = moonHalo;
      ctx.beginPath();
      ctx.arc(mx, my, 58, 0, Math.PI * 2);
      ctx.fill();

      if (moonPath) {
        ctx.save();
        ctx.translate(moonRight - 96, moonTop);
        ctx.scale(1.2, 1.2);
        const moonGrad = ctx.createLinearGradient(0, 0, 80, 80);
        moonGrad.addColorStop(0, '#fffdf4');
        moonGrad.addColorStop(0.65, '#fcecd2');
        moonGrad.addColorStop(1, '#f8d8e8');
        ctx.fillStyle = moonGrad;
        ctx.fill(moonPath);
        ctx.restore();
      }

      for (const s of sparkles) {
        const twinkle = reducedMotion
          ? 1
          : 0.38 + 0.62 * Math.sin(elapsed * s.speed + s.phase);
        const sx = s.nx * width;
        const sy = s.ny * height;
        ctx.globalAlpha = s.baseAlpha * twinkle;
        ctx.fillStyle = s.color;

        if (s.cross) {
          const r = s.size * 2.1;
          ctx.beginPath();
          ctx.moveTo(sx, sy - r);
          ctx.quadraticCurveTo(sx, sy, sx + r, sy);
          ctx.quadraticCurveTo(sx, sy, sx, sy + r);
          ctx.quadraticCurveTo(sx, sy, sx - r, sy);
          ctx.quadraticCurveTo(sx, sy, sx, sy - r);
          ctx.fill();
        } else {
          ctx.beginPath();
          ctx.arc(sx, sy, s.size * 0.72, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.globalAlpha = 1;
    };

    const drawFrame = (elapsed: number, dt: number) => {
      ctx.globalCompositeOperation = 'source-over';
      drawBackdrop(elapsed);

      if (activeRef.current && !reducedMotion && dt > 0) {
        nextLaunchIn -= dt;
        if (nextLaunchIn <= 0) {
          launchRocket();
          if (Math.random() > 0.68) {
            const t = window.setTimeout(() => {
              if (!disposed && activeRef.current) launchRocket();
            }, 220);
            timeouts.push(t);
          }
          nextLaunchIn = 1.25 + Math.random() * 1.35;
        }
      }

      ctx.globalCompositeOperation = 'lighter';

      for (let i = rockets.length - 1; i >= 0; i--) {
        const r = rockets[i];
        r.x += r.vx * dt;
        r.y += r.vy * dt;
        r.vy += 40 * dt;
        r.trail.push({ x: r.x, y: r.y });
        if (r.trail.length > 7) r.trail.shift();

        ctx.strokeStyle = r.palette[1] ?? '#ec4899';
        ctx.lineWidth = 2.2;
        ctx.lineCap = 'round';
        ctx.beginPath();
        r.trail.forEach((pt, idx) => {
          if (idx === 0) ctx.moveTo(pt.x, pt.y);
          else ctx.lineTo(pt.x, pt.y);
        });
        ctx.globalAlpha = 0.65;
        ctx.stroke();

        ctx.fillStyle = r.palette[0] ?? '#be185d';
        ctx.globalAlpha = 0.9;
        ctx.beginPath();
        ctx.arc(r.x, r.y, 2.5, 0, Math.PI * 2);
        ctx.fill();

        if (r.y <= r.targetY || r.vy >= -20) {
          spawnBurst(r.x, r.y, r.palette, 0.92 + Math.random() * 0.25);
          rockets.splice(i, 1);
        }
      }

      for (let i = flashes.length - 1; i >= 0; i--) {
        const f = flashes[i];
        f.life += dt;
        if (f.life >= f.maxLife) {
          flashes.splice(i, 1);
          continue;
        }
        const progress = f.life / f.maxLife;
        const radius = f.radius + (f.maxRadius - f.radius) * (1 - (1 - progress) ** 2);
        const alpha = (1 - progress) * (reducedMotion ? 0.34 : 0.32);
        const grad = ctx.createRadialGradient(f.x, f.y, 0, f.x, f.y, radius);
        grad.addColorStop(0, f.color);
        grad.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.globalAlpha = alpha;
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(f.x, f.y, radius, 0, Math.PI * 2);
        ctx.fill();
      }

      for (let i = particles.length - 1; i >= 0; i--) {
        const p = particles[i];
        p.life += dt;
        if (p.life >= p.maxLife) {
          particles.splice(i, 1);
          continue;
        }
        p.px = p.x;
        p.py = p.y;
        const dragStep = p.drag ** (dt * 60);
        p.vx *= dragStep;
        p.vy *= dragStep;
        p.vy += p.gravity * dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;

        const progress = p.life / p.maxLife;
        const flicker = p.twinkle && progress > 0.45 ? 0.55 + 0.45 * Math.sin(p.life * 38 + i) : 1;
        const alpha = Math.max(0, (1 - progress) ** 1.3 * flicker);

        ctx.globalAlpha = alpha * 0.78;
        ctx.strokeStyle = p.color;
        ctx.lineWidth = p.size;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(p.px, p.py);
        ctx.lineTo(p.x, p.y);
        ctx.stroke();

        ctx.globalAlpha = alpha * 0.92;
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size * 0.62, 0, Math.PI * 2);
        ctx.fill();

        ctx.globalAlpha = alpha * 0.7;
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size * 0.28, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.globalAlpha = 1;
      ctx.globalCompositeOperation = 'source-over';
    };

    const tick = (now: number) => {
      if (disposed || document.hidden) {
        rafId = null;
        return;
      }
      const dt = lastTime === 0 ? 0.016 : Math.min((now - lastTime) * 0.001, 0.05);
      lastTime = now;
      drawFrame(now * 0.001, dt);

      if (
        reducedMotion &&
        flashes.length === 0 &&
        particles.length === 0 &&
        rockets.length === 0
      ) {
        rafId = null;
        lastTime = 0;
        return;
      }

      rafId = window.requestAnimationFrame(tick);
    };

    const startLoop = () => {
      // The opening gate is opaque. The first volley starts this loop on Open.
      if (!activeRef.current || disposed || document.hidden || rafId !== null) return;
      lastTime = 0;
      rafId = window.requestAnimationFrame(tick);
    };

    const launchVolley = () => {
      if (disposed) return;
      if (reducedMotion) {
        spawnBurst(width * 0.5, height * 0.28, PALETTES[2], 1.15);
        return;
      }
      launchRocket(width * 0.24, height * 0.28, PALETTES[0]);
      timeouts.push(
        window.setTimeout(() => {
          if (!disposed) launchRocket(width * 0.5, height * 0.2, PALETTES[2]);
        }, 200),
      );
      timeouts.push(
        window.setTimeout(() => {
          if (!disposed) launchRocket(width * 0.76, height * 0.3, PALETTES[1]);
        }, 420),
      );
      nextLaunchIn = 1.6;
      startLoop();
    };

    volleyRef.current = launchVolley;

    let pointerDown: { id: number; x: number; y: number } | null = null;

    const handlePointerDown = (e: PointerEvent) => {
      if (!activeRef.current) return;
      const target = e.target as HTMLElement | null;
      if (target?.closest('button, a, [data-no-firework]')) return;
      pointerDown = { id: e.pointerId, x: e.clientX, y: e.clientY };
    };

    const handlePointerUp = (e: PointerEvent) => {
      if (!pointerDown || e.pointerId !== pointerDown.id) return;
      const dist = Math.hypot(e.clientX - pointerDown.x, e.clientY - pointerDown.y);
      pointerDown = null;
      if (dist >= 10) return;
      spawnBurst(e.clientX, e.clientY, pick(PALETTES), 0.95);
      startLoop();
    };

    const handlePointerCancel = () => {
      pointerDown = null;
    };

    const handleVisibility = () => {
      if (document.hidden) {
        if (rafId !== null) {
          window.cancelAnimationFrame(rafId);
          rafId = null;
        }
      } else if (!reducedMotion) {
        startLoop();
      }
    };

    const handleMotionChange = (e: MediaQueryListEvent) => {
      reducedMotion = e.matches;
      if (reducedMotion) {
        rockets.length = 0;
        particles.length = 0;
        drawFrame(performance.now() * 0.001, 0);
      } else {
        startLoop();
      }
    };

    resize();
    if (burstTrigger > lastTriggerRef.current) {
      lastTriggerRef.current = burstTrigger;
      launchVolley();
    }
    if (reducedMotion) {
      drawFrame(performance.now() * 0.001, 0);
    } else {
      startLoop();
    }

    window.addEventListener('resize', resize);
    window.addEventListener('pointerdown', handlePointerDown);
    window.addEventListener('pointerup', handlePointerUp);
    window.addEventListener('pointercancel', handlePointerCancel);
    document.addEventListener('visibilitychange', handleVisibility);
    motionQuery.addEventListener('change', handleMotionChange);

    return () => {
      disposed = true;
      volleyRef.current = null;
      if (rafId !== null) window.cancelAnimationFrame(rafId);
      timeouts.forEach((id) => window.clearTimeout(id));
      window.removeEventListener('resize', resize);
      window.removeEventListener('pointerdown', handlePointerDown);
      window.removeEventListener('pointerup', handlePointerUp);
      window.removeEventListener('pointercancel', handlePointerCancel);
      document.removeEventListener('visibilitychange', handleVisibility);
      motionQuery.removeEventListener('change', handleMotionChange);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-0 h-full w-full"
    />
  );
}
