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

    const count = variant === 'dark' ? 42 : 26;
    const maxDist = variant === 'dark' ? 145 : 130;

    const orbs = Array.from({ length: count }, () => ({
      x: Math.random() * canvas.width,
      y: Math.random() * canvas.height,
      r: variant === 'dark' ? 3 + Math.random() * 4.5 : 3 + Math.random() * 4,
      vx: (Math.random() - 0.5) * 0.75,
      vy: (Math.random() - 0.5) * 0.75,
      alpha: variant === 'dark' ? 0.55 + Math.random() * 0.35 : 0.35 + Math.random() * 0.25,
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

      // Líneas doradas conectando nodos cercanos
      for (let i = 0; i < orbs.length; i += 1) {
        for (let j = i + 1; j < orbs.length; j += 1) {
          const dx = orbs[i].x - orbs[j].x;
          const dy = orbs[i].y - orbs[j].y;
          const dist = Math.hypot(dx, dy);

          if (dist < maxDist) {
            const lineAlpha = (1 - dist / maxDist) * (variant === 'dark' ? 0.42 : 0.24);
            ctx.beginPath();
            ctx.moveTo(orbs[i].x, orbs[i].y);
            ctx.lineTo(orbs[j].x, orbs[j].y);
            ctx.strokeStyle = `rgba(251, 191, 36, ${lineAlpha})`;
            ctx.lineWidth = 1;
            ctx.stroke();
          }
        }
      }

      // Bolitas doradas con brillo sutil
      for (const orb of orbs) {
        ctx.beginPath();
        ctx.arc(orb.x, orb.y, orb.r, 0, Math.PI * 2);
        ctx.fillStyle =
          variant === 'dark'
            ? `rgba(251, 191, 36, ${orb.alpha})`
            : `rgba(217, 119, 6, ${orb.alpha})`;
        ctx.shadowColor = 'rgba(245, 158, 11, 0.55)';
        ctx.shadowBlur = variant === 'dark' ? 10 : 4;
        ctx.fill();
        ctx.shadowBlur = 0;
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
