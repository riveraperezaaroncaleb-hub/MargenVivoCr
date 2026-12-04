import { useEffect, useRef, useState } from 'react';

const FACES = [
  { name: 'front', transform: (half) => `translateZ(${half}px)` },
  { name: 'back', transform: (half) => `rotateY(180deg) translateZ(${half}px)` },
  { name: 'right', transform: (half) => `rotateY(90deg) translateZ(${half}px)` },
  { name: 'left', transform: (half) => `rotateY(-90deg) translateZ(${half}px)` },
  { name: 'top', transform: (half) => `rotateX(90deg) translateZ(${half}px)` },
  { name: 'bottom', transform: (half) => `rotateX(-90deg) translateZ(${half}px)` },
];

export default function InteractiveLogoCube({ size = 240 }) {
  const [rotation, setRotation] = useState({ x: -18, y: 28 });
  const [isDragging, setIsDragging] = useState(false);
  const draggingRef = useRef(false);
  const lastPosRef = useRef({ x: 0, y: 0 });
  const half = size / 2;

  useEffect(() => {
    const prefersReduced =
      window.matchMedia('(prefers-reduced-motion: reduce)').matches ||
      document.documentElement.classList.contains('a11y-reduce-motion');

    if (prefersReduced) return undefined;

    let animId = null;
    const tick = () => {
      if (!draggingRef.current) {
        setRotation((prev) => ({
          x: prev.x + 0.14,
          y: prev.y + 0.42,
        }));
      }
      animId = window.requestAnimationFrame(tick);
    };
    animId = window.requestAnimationFrame(tick);
    return () => {
      if (animId) window.cancelAnimationFrame(animId);
    };
  }, []);

  const handlePointerDown = (e) => {
    draggingRef.current = true;
    setIsDragging(true);
    lastPosRef.current = { x: e.clientX, y: e.clientY };
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const handlePointerMove = (e) => {
    if (!draggingRef.current) return;
    const dx = e.clientX - lastPosRef.current.x;
    const dy = e.clientY - lastPosRef.current.y;
    lastPosRef.current = { x: e.clientX, y: e.clientY };

    setRotation((prev) => ({
      x: prev.x - dy * 0.55,
      y: prev.y + dx * 0.55,
    }));
  };

  const handlePointerUp = (e) => {
    draggingRef.current = false;
    setIsDragging(false);
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
  };

  const faceStyle = {
    position: 'absolute',
    width: `${size}px`,
    height: `${size}px`,
    backgroundColor: '#111827',
    backgroundImage: 'url("/images/margenvivo-cube-face.jpg")',
    backgroundSize: '164%',
    backgroundPosition: 'center',
    backgroundRepeat: 'no-repeat',
    border: '1px solid rgba(16, 185, 129, 0.35)',
    boxShadow: 'inset 0 0 28px rgba(9, 14, 26, 0.72)',
    backfaceVisibility: 'visible',
  };

  return (
    <div
      role="img"
      aria-label="Cubo 3D interactivo de MargenVivo; arrastra para rotar las seis caras"
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerUp}
      className="cursor-grab active:cursor-grabbing touch-none select-none flex items-center justify-center"
      style={{
        width: `${size + 90}px`,
        height: `${size + 90}px`,
        perspective: '1100px',
      }}
    >
      <div
        style={{
          width: `${size}px`,
          height: `${size}px`,
          position: 'relative',
          transformStyle: 'preserve-3d',
          transform: `rotateX(${rotation.x}deg) rotateY(${rotation.y}deg)`,
          transition: isDragging ? 'none' : 'transform 0.04s linear',
        }}
      >
        {FACES.map((face) => (
          <div
            key={face.name}
            style={{
              ...faceStyle,
              transform: face.transform(half),
            }}
          />
        ))}
      </div>
    </div>
  );
}
