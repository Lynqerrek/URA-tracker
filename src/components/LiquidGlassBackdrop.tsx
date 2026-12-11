import { useEffect, useRef } from 'react';
import { initLiquidGlassCanvas } from '../lib/liquidGlass';

export function LiquidGlassBackdrop() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    return initLiquidGlassCanvas(canvas);
  }, []);

  return (
    <>
      <div className="city-bg" aria-hidden="true" />
      <div className="city-scrim" aria-hidden="true" />
      <div className="orbs" aria-hidden="true">
        <div className="orb orb1" />
        <div className="orb orb2" />
        <div className="orb orb3" />
      </div>
      <canvas ref={canvasRef} className="lg-webgl-canvas" aria-hidden="true" />
    </>
  );
}
