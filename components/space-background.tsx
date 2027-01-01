'use client';

import { useEffect, useRef } from 'react';

interface Star {
  x: number;
  y: number;
  r: number;
  a: number;
  tw: number;
  ph: number;
  vx: number;
  vy: number;
}

interface Meteor {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  max: number;
}

/**
 * Animated space backdrop: slow drifting stars, twinkle, occasional shooting
 * stars, and soft nebula clouds. It pauses when the tab is hidden and stays
 * still when the user prefers reduced motion.
 */
export function SpaceBackground() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const reduceQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
    let reduce = reduceQuery.matches;
    let light = document.documentElement.getAttribute('data-theme') === 'light';
    let w = 0;
    let h = 0;
    let stars: Star[] = [];
    let meteors: Meteor[] = [];
    let raf = 0;
    let last = 0;
    let nextMeteor = 1200;

    const observer = new MutationObserver(() => {
      light = document.documentElement.getAttribute('data-theme') === 'light';
      if (reduce) draw(0);
    });
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });

    function resize() {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      w = window.innerWidth;
      h = window.innerHeight;
      canvas!.width = Math.floor(w * dpr);
      canvas!.height = Math.floor(h * dpr);
      canvas!.style.width = `${w}px`;
      canvas!.style.height = `${h}px`;
      ctx!.setTransform(dpr, 0, 0, dpr, 0, 0);

      const count = Math.max(70, Math.min(240, Math.round((w * h) / 8000)));
      stars = Array.from({ length: count }, () => ({
        x: Math.random() * w,
        y: Math.random() * h,
        r: Math.random() * 1.3 + 0.3,
        a: Math.random() * 0.6 + 0.25,
        tw: Math.random() * 0.02 + 0.005,
        ph: Math.random() * Math.PI * 2,
        vx: (Math.random() - 0.5) * 0.05,
        vy: Math.random() * 0.04 + 0.01,
      }));
    }

    function draw(dt: number) {
      ctx!.clearRect(0, 0, w, h);
      const rgb = light ? '37, 99, 235' : '255, 255, 255';
      const maxA = light ? 0.4 : 1;

      for (const s of stars) {
        s.x += s.vx * dt;
        s.y += s.vy * dt;
        if (s.x < -2) s.x = w + 2;
        else if (s.x > w + 2) s.x = -2;
        if (s.y > h + 2) s.y = -2;
        s.ph += s.tw * dt;

        const alpha = s.a * (0.65 + 0.35 * Math.sin(s.ph)) * maxA;
        ctx!.beginPath();
        ctx!.arc(s.x, s.y, s.r, 0, Math.PI * 2);
        ctx!.fillStyle = `rgba(${rgb}, ${alpha.toFixed(3)})`;
        ctx!.fill();

        if (s.r > 1.15) {
          ctx!.beginPath();
          ctx!.arc(s.x, s.y, s.r * 3.2, 0, Math.PI * 2);
          const glow = light ? '125, 211, 252' : '125, 211, 252';
          ctx!.fillStyle = `rgba(${glow}, ${(alpha * 0.14).toFixed(3)})`;
          ctx!.fill();
        }
      }

      for (let i = meteors.length - 1; i >= 0; i--) {
        const m = meteors[i];
        m.x += m.vx * dt;
        m.y += m.vy * dt;
        m.life += dt * 16.67;
        const t = m.life / m.max;
        if (t >= 1) {
          meteors.splice(i, 1);
          continue;
        }
        const fade = Math.sin(t * Math.PI);
        const tx = m.x - m.vx * 14;
        const ty = m.y - m.vy * 14;
        const g = ctx!.createLinearGradient(m.x, m.y, tx, ty);
        g.addColorStop(0, `rgba(${rgb}, ${(0.85 * fade).toFixed(3)})`);
        g.addColorStop(1, `rgba(${light ? '37, 99, 235' : '186, 230, 253'}, 0)`);
        ctx!.strokeStyle = g;
        ctx!.lineWidth = 1.6;
        ctx!.lineCap = 'round';
        ctx!.beginPath();
        ctx!.moveTo(m.x, m.y);
        ctx!.lineTo(tx, ty);
        ctx!.stroke();
      }
    }

    function spawnMeteor() {
      const fromLeft = Math.random() > 0.6;
      const angle = (fromLeft ? 28 : 152) * (Math.PI / 180) + (Math.random() - 0.5) * 0.25;
      const speed = 7 + Math.random() * 5;
      meteors.push({
        x: fromLeft ? Math.random() * w * 0.4 : w * 0.6 + Math.random() * w * 0.4,
        y: Math.random() * h * 0.35,
        vx: fromLeft ? Math.cos(angle) * speed : -Math.cos(Math.PI - angle) * speed,
        vy: Math.abs(Math.sin(angle)) * speed,
        life: 0,
        max: 700 + Math.random() * 500,
      });
    }

    function frame(now: number) {
      if (!last) last = now;
      const delta = Math.min(now - last, 50);
      last = now;
      const dt = delta / 16.67;

      nextMeteor -= delta;
      if (nextMeteor <= 0) {
        if (meteors.length < 2) spawnMeteor();
        nextMeteor = 2400 + Math.random() * 3800;
      }

      draw(dt);
      raf = window.requestAnimationFrame(frame);
    }

    function start() {
      resize();
      if (reduce) draw(0);
      else {
        last = 0;
        raf = window.requestAnimationFrame(frame);
      }
    }

    const onResize = () => {
      resize();
      if (reduce) draw(0);
    };

    const onReduceChange = () => {
      reduce = reduceQuery.matches;
      window.cancelAnimationFrame(raf);
      if (reduce) draw(0);
      else {
        last = 0;
        raf = window.requestAnimationFrame(frame);
      }
    };

    start();
    window.addEventListener('resize', onResize);
    reduceQuery.addEventListener('change', onReduceChange);

    return () => {
      window.cancelAnimationFrame(raf);
      window.removeEventListener('resize', onResize);
      reduceQuery.removeEventListener('change', onReduceChange);
      observer.disconnect();
    };
  }, []);

  return (
    <div aria-hidden="true" className="space-scene pointer-events-none fixed inset-0 -z-10 overflow-hidden">
      <div className="nebula nebula-a" />
      <div className="nebula nebula-b" />
      <div className="nebula nebula-c" />
      <canvas ref={canvasRef} className="absolute inset-0 h-full w-full" />
      <div className="space-planet" />
    </div>
  );
}
