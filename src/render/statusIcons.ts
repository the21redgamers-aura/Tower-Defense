import { ellipse, paintSprite, type Sprite } from './paint';

const TAU = Math.PI * 2;

export const STATUS_NAMES = ['poison', 'burn', 'chill', 'freeze', 'shred', 'stun', 'vuln', 'shield'] as const;

/** Small round status badges (10x10 world px). */
export function paintStatusIcon(name: string): Sprite | null {
  const colors: Record<string, string> = {
    poison: '#6ad03a', burn: '#ff7a1a', chill: '#7fd0ff', freeze: '#bff3ff', shred: '#c8b48a', stun: '#ffe36a', vuln: '#ff4a6a', shield: '#cfe8ff',
  };
  const col = colors[name];
  if (!col) return null;
  return paintSprite(10, 10, 5, 5, (ctx) => {
    ctx.translate(5, 5);
    ctx.beginPath();
    ctx.arc(0, 0, 4.6, 0, TAU);
    ctx.fillStyle = 'rgba(16,12,20,0.85)';
    ctx.fill();
    ctx.strokeStyle = col;
    ctx.lineWidth = 0.7;
    ctx.stroke();
    ctx.fillStyle = col;
    ctx.strokeStyle = col;
    ctx.lineWidth = 0.9;
    switch (name) {
      case 'poison':
        ctx.beginPath();
        ctx.moveTo(0, -3);
        ctx.quadraticCurveTo(2.6, 0.2, 0, 2.6);
        ctx.quadraticCurveTo(-2.6, 0.2, 0, -3);
        ctx.fill();
        break;
      case 'burn':
        ctx.beginPath();
        ctx.moveTo(0, -3.2);
        ctx.quadraticCurveTo(3, 0, 1.2, 2.8);
        ctx.quadraticCurveTo(0, 1, -1.2, 2.8);
        ctx.quadraticCurveTo(-3, 0, 0, -3.2);
        ctx.fill();
        ctx.fillStyle = '#ffe36a';
        ellipse(ctx, 0, 1.2, 0.8, 1.3);
        ctx.fill();
        break;
      case 'chill':
      case 'freeze':
        for (let i = 0; i < 3; i++) {
          const a = (i / 3) * Math.PI;
          ctx.beginPath();
          ctx.moveTo(Math.cos(a) * 3, Math.sin(a) * 3);
          ctx.lineTo(-Math.cos(a) * 3, -Math.sin(a) * 3);
          ctx.stroke();
        }
        if (name === 'freeze') {
          ctx.strokeRect(-1.4, -1.4, 2.8, 2.8);
        }
        break;
      case 'shred':
        ctx.beginPath();
        ctx.moveTo(-2.5, -2.5);
        ctx.lineTo(2.5, -2.5);
        ctx.lineTo(2.5, 0);
        ctx.quadraticCurveTo(2.5, 2.5, 0, 3);
        ctx.quadraticCurveTo(-2.5, 2.5, -2.5, 0);
        ctx.closePath();
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(0.6, -2.5);
        ctx.lineTo(-0.6, 0);
        ctx.lineTo(0.8, 0.8);
        ctx.lineTo(-0.2, 3);
        ctx.strokeStyle = '#ff4a4a';
        ctx.stroke();
        break;
      case 'stun':
        for (let i = 0; i < 3; i++) {
          const a = (i / 3) * TAU - 0.5;
          ctx.beginPath();
          ctx.arc(Math.cos(a) * 1.9, Math.sin(a) * 1.9, 0.9, 0, TAU);
          ctx.fill();
        }
        break;
      case 'vuln':
        ctx.beginPath();
        ctx.arc(0, 0, 2.4, 0, TAU);
        ctx.moveTo(-3.5, 0);
        ctx.lineTo(3.5, 0);
        ctx.moveTo(0, -3.5);
        ctx.lineTo(0, 3.5);
        ctx.stroke();
        break;
      case 'shield':
        ctx.beginPath();
        ctx.moveTo(-2.5, -2.6);
        ctx.lineTo(2.5, -2.6);
        ctx.lineTo(2.5, 0);
        ctx.quadraticCurveTo(2.5, 2.4, 0, 3.1);
        ctx.quadraticCurveTo(-2.5, 2.4, -2.5, 0);
        ctx.closePath();
        ctx.fill();
        break;
    }
  });
}
