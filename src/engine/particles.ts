export interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  color: string;
  life: number;
  maxLife: number;
  gravity: number;
  shape?: 'circle' | 'square' | 'ring';
}

export interface FloatingText {
  x: number;
  y: number;
  vy: number;
  text: string;
  color: string;
  stroke?: string;
  scale: number;
  life: number;
  maxLife: number;
}

export class EffectsManager {
  particles: Particle[] = [];
  texts: FloatingText[] = [];
  shake = 0;

  clear() {
    this.particles = [];
    this.texts = [];
    this.shake = 0;
  }

  addShake(amount: number) {
    this.shake = Math.min(18, Math.max(this.shake, amount));
  }

  burst(
    x: number,
    y: number,
    colorOrCount: string | number,
    countOrColors: number | string[] = 12,
    speed = 180,
    radius = 4,
    gravity = 320,
    shape: 'circle' | 'square' = 'circle'
  ) {
    let count: number;
    let palette: string[];
    if (typeof colorOrCount === 'number') {
      count = colorOrCount;
      palette = Array.isArray(countOrColors) && countOrColors.length > 0 ? countOrColors : ['#FFFFFF'];
    } else {
      count = typeof countOrColors === 'number' ? countOrColors : 12;
      palette = [colorOrCount];
    }
    for (let i = 0; i < count; i++) {
      const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.5;
      const spd = speed * (0.45 + Math.random() * 0.75);
      const maxLife = 0.32 + Math.random() * 0.28;
      this.particles.push({
        x,
        y,
        vx: Math.cos(angle) * spd,
        vy: Math.sin(angle) * spd - 35,
        radius: radius * (0.7 + Math.random() * 0.6),
        color: palette[i % palette.length],
        life: maxLife,
        maxLife,
        gravity,
        shape,
      });
    }
  }

  ring(x: number, y: number, color: string, radius = 14) {
    this.particles.push({
      x,
      y,
      vx: 0,
      vy: 0,
      radius,
      color,
      life: 0.28,
      maxLife: 0.28,
      gravity: 0,
      shape: 'ring',
    });
  }

  confetti(x: number, y: number, count = 28) {
    const colors = ['#FFD93D', '#38BDF8', '#FF4D6D', '#4ADE80', '#C084FC', '#FB923C'];
    for (let i = 0; i < count; i++) {
      const angle = -Math.PI / 2 + (Math.random() - 0.5) * 1.9;
      const spd = 160 + Math.random() * 240;
      const maxLife = 0.7 + Math.random() * 0.6;
      this.particles.push({
        x,
        y,
        vx: Math.cos(angle) * spd,
        vy: Math.sin(angle) * spd,
        radius: 4 + Math.random() * 3,
        color: colors[i % colors.length],
        life: maxLife,
        maxLife,
        gravity: 340,
        shape: 'square',
      });
    }
  }

  popup(x: number, y: number, text: string, color = '#FFFFFF', scale = 1, stroke = '#0F172A') {
    this.texts.push({
      x,
      y,
      vy: -65,
      text,
      color,
      stroke,
      scale,
      life: 0.85,
      maxLife: 0.85,
    });
  }

  update(dt: number) {
    if (this.shake > 0) {
      this.shake = Math.max(0, this.shake - dt * 42);
    }

    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life -= dt;
      if (p.life <= 0) {
        this.particles.splice(i, 1);
        continue;
      }
      if (p.shape === 'ring') {
        p.radius += dt * 150;
      } else {
        p.vy += p.gravity * dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
      }
    }

    for (let i = this.texts.length - 1; i >= 0; i--) {
      const t = this.texts[i];
      t.life -= dt;
      if (t.life <= 0) {
        this.texts.splice(i, 1);
        continue;
      }
      t.y += t.vy * dt;
      t.vy *= 0.96;
    }
  }

  draw(ctx: CanvasRenderingContext2D) {
    for (const p of this.particles) {
      const alpha = Math.max(0, p.life / p.maxLife);
      ctx.save();
      ctx.globalAlpha = alpha;
      if (p.shape === 'ring') {
        ctx.strokeStyle = p.color;
        ctx.lineWidth = Math.max(1.5, 4 * alpha);
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
        ctx.stroke();
      } else if (p.shape === 'square') {
        ctx.fillStyle = p.color;
        ctx.translate(p.x, p.y);
        ctx.rotate(p.life * 8);
        ctx.fillRect(-p.radius, -p.radius * 0.6, p.radius * 2, p.radius * 1.2);
      } else {
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.radius * alpha + 1, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    for (const t of this.texts) {
      const alpha = Math.min(1, (t.life / t.maxLife) * 1.6);
      const pop = t.life > t.maxLife * 0.8 ? 1.25 : 1;
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.font = `900 ${Math.round(20 * t.scale * pop)}px "Fredoka", "Nunito", sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.lineWidth = 4;
      ctx.strokeStyle = t.stroke || '#0F172A';
      ctx.strokeText(t.text, t.x, t.y);
      ctx.fillStyle = t.color;
      ctx.fillText(t.text, t.x, t.y);
      ctx.restore();
    }
  }

  getShakeOffset(): { x: number; y: number } {
    if (this.shake > 0.2) {
      return {
        x: (Math.random() - 0.5) * this.shake,
        y: (Math.random() - 0.5) * this.shake,
      };
    }
    return { x: 0, y: 0 };
  }

  applyShake(ctx: CanvasRenderingContext2D) {
    const off = this.getShakeOffset();
    if (off.x !== 0 || off.y !== 0) {
      ctx.translate(off.x, off.y);
    }
  }
}
