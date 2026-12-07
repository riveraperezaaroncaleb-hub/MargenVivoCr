import { useEffect, useRef } from 'react';

export default function AnimatedOrbsBackground({ variant = 'dark' }) {
  const canvasRef = useRef(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return undefined;

    const prefersReduced =
      window.matchMedia('(prefers-reduced-motion: reduce)').matches ||
      document.documentElement.classList.contains('a11y-reduce-motion');
    const ctx = canvas.getContext('2d');
    let animId = null;

    const resize = () => {
      canvas.width = canvas.offsetWidth;
      canvas.height = canvas.offsetHeight;
    };
    resize();
    window.addEventListener('resize', resize);

    const count = variant === 'dark' ? 18 : 12;
    const maxDist = variant === 'dark' ? 125 : 110;

    const orbs = Array.from({ length: count }, (_, idx) => ({
      x: Math.random() * canvas.width,
      y: Math.random() * canvas.height,
      r: 1.5 + Math.random() * 2,
      vx: (Math.random() - 0.5) * 0.4,
      vy: (Math.random() - 0.5) * 0.4,
      alpha: variant === 'dark' ? 0.14 + Math.random() * 0.14 : 0.1 + Math.random() * 0.1,
      esEsmeralda: idx % 3 === 0,
    }));

    const draw = () => {
      ctx.clearRect(0, 0, canvas.width, canvas.height);

      for (const orb of orbs) {
        if (!prefersReduced) {
          orb.x += orb.vx;
          orb.y += orb.vy;

          if (orb.x - orb.r < 0 || orb.x + orb.r > canvas.width) orb.vx *= -1;
          if (orb.y - orb.r < 0 || orb.y + orb.r > canvas.height) orb.vy *= -1;
        }
      }

      // Líneas analíticas sutiles (#38BDF8) con bajo ruido visual
      for (let i = 0; i < orbs.length; i += 1) {
        for (let j = i + 1; j < orbs.length; j += 1) {
          const dx = orbs[i].x - orbs[j].x;
          const dy = orbs[i].y - orbs[j].y;
          const dist = Math.hypot(dx, dy);

          if (dist < maxDist) {
            const lineAlpha = (1 - dist / maxDist) * (variant === 'dark' ? 0.14 : 0.08);
            ctx.beginPath();
            ctx.moveTo(orbs[i].x, orbs[i].y);
            ctx.lineTo(orbs[j].x, orbs[j].y);
            ctx.strokeStyle = `rgba(56, 189, 248, ${lineAlpha})`;
            ctx.lineWidth = 0.8;
            ctx.stroke();
          }
        }
      }

      // Nodos discretos en cian (#38BDF8) y esmeralda (#10B981)
      for (const orb of orbs) {
        ctx.beginPath();
        ctx.arc(orb.x, orb.y, orb.r, 0, Math.PI * 2);
        ctx.fillStyle = orb.esEsmeralda
          ? `rgba(16, 185, 129, ${orb.alpha})`
          : `rgba(56, 189, 248, ${orb.alpha})`;
        ctx.fill();
      }

      if (!prefersReduced) {
        animId = window.requestAnimationFrame(draw);
      }
    };

    draw();

    return () => {
      window.removeEventListener('resize', resize);
      if (animId) window.cancelAnimationFrame(animId);
    };
  }, [variant]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 w-full h-full z-0"
    />
  );
}
