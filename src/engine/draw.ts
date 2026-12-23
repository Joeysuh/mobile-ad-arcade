// Shared glossy hyper-casual canvas drawing helpers

export function roundRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const rad = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.lineTo(x + w - rad, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + rad);
  ctx.lineTo(x + w, y + h - rad);
  ctx.quadraticCurveTo(x + w, y + h, x + w - rad, y + h);
  ctx.lineTo(x + rad, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - rad);
  ctx.lineTo(x, y + rad);
  ctx.quadraticCurveTo(x, y, x + rad, y);
  ctx.closePath();
}

export function drawGlossyPill(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
  topColor: string,
  bottomColor: string,
  strokeColor = 'rgba(255,255,255,0.45)'
) {
  ctx.save();
  // Drop shadow
  ctx.fillStyle = 'rgba(0,0,0,0.28)';
  roundRectPath(ctx, x, y + 4, w, h, r);
  ctx.fill();

  const grad = ctx.createLinearGradient(x, y, x, y + h);
  grad.addColorStop(0, topColor);
  grad.addColorStop(1, bottomColor);
  ctx.fillStyle = grad;
  roundRectPath(ctx, x, y, w, h, r);
  ctx.fill();

  // Top gloss sheen
  ctx.fillStyle = 'rgba(255,255,255,0.26)';
  roundRectPath(ctx, x + 3, y + 2, w - 6, Math.max(4, h * 0.36), Math.max(2, r - 2));
  ctx.fill();

  if (strokeColor) {
    ctx.strokeStyle = strokeColor;
    ctx.lineWidth = 2;
    roundRectPath(ctx, x, y, w, h, r);
    ctx.stroke();
  }
  ctx.restore();
}

export function drawOutlinedText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  size: number,
  fill = '#FFFFFF',
  stroke = '#0F172A',
  lineWidth = 4
) {
  ctx.save();
  ctx.font = `900 ${size}px "Fredoka", "Nunito", sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineJoin = 'round';
  ctx.lineWidth = lineWidth;
  ctx.strokeStyle = stroke;
  ctx.strokeText(text, x, y);
  ctx.fillStyle = fill;
  ctx.fillText(text, x, y);
  ctx.restore();
}

/** Cute glossy 3D-feel hyper-casual stickman/capsule soldier */
export function drawCapsuleUnit(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  radius: number,
  bodyColor: string,
  darkColor: string,
  bobPhase = 0,
  isGiant = false
) {
  const bob = Math.sin(bobPhase) * (radius * 0.14);
  ctx.save();
  // Ground shadow
  ctx.fillStyle = 'rgba(0,0,0,0.28)';
  ctx.beginPath();
  ctx.ellipse(x, y + radius * 0.9, radius * 0.88, radius * 0.42, 0, 0, Math.PI * 2);
  ctx.fill();

  // Body capsule
  const grad = ctx.createRadialGradient(
    x - radius * 0.25,
    y - radius * 0.3 + bob,
    radius * 0.1,
    x,
    y + bob,
    radius * 1.1
  );
  grad.addColorStop(0, bodyColor);
  grad.addColorStop(1, darkColor);

  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.roundRect(x - radius * 0.65, y - radius * 0.45 + bob, radius * 1.3, radius * 1.25, radius * 0.55);
  ctx.fill();

  // Head
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(x, y - radius * 0.72 + bob, radius * 0.56, 0, Math.PI * 2);
  ctx.fill();

  // Specular highlight
  ctx.fillStyle = 'rgba(255,255,255,0.45)';
  ctx.beginPath();
  ctx.arc(x - radius * 0.18, y - radius * 0.88 + bob, radius * 0.18, 0, Math.PI * 2);
  ctx.fill();

  if (isGiant) {
    // Golden crown / helmet trim for giant champions
    ctx.strokeStyle = '#FACC15';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(x, y - radius * 0.72 + bob, radius * 0.6, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();
}

/** Converts client pointer coordinates to logical GAME_W x GAME_H coordinates */
export function clientToLogical(
  canvas: HTMLCanvasElement,
  clientX: number,
  clientY: number,
  logicalW: number,
  logicalH: number
): { x: number; y: number } {
  const rect = canvas.getBoundingClientRect();
  return {
    x: ((clientX - rect.left) / rect.width) * logicalW,
    y: ((clientY - rect.top) / rect.height) * logicalH,
  };
}

/** Configures crisp DPR-scaled logical canvas */
export function setupHiDpiCanvas(canvas: HTMLCanvasElement, logicalW: number, logicalH: number) {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const targetW = Math.round(logicalW * dpr);
  const targetH = Math.round(logicalH * dpr);
  if (canvas.width !== targetW || canvas.height !== targetH) {
    canvas.width = targetW;
    canvas.height = targetH;
  }
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  return ctx;
}
