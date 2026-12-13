import { FONT, PALETTE } from './config.js';

export function caption(ctx, text, x, y, options = {}) {
  const { size = 16, color = PALETTE.paper, align = 'left', font = FONT.hud, weight = 600, tracking = 0, maxWidth } = options;
  ctx.font = `${weight} ${size}px ${font}`;
  ctx.fillStyle = color;
  ctx.textAlign = align;
  ctx.textBaseline = 'alphabetic';
  ctx.letterSpacing = tracking + 'px';
  if (maxWidth) ctx.fillText(text, x, y, maxWidth);
  else ctx.fillText(text, x, y);
  ctx.letterSpacing = '0px';
}

export function panel(ctx, x, y, width, height, options = {}) {
  const { fill = PALETTE.panel, stroke = PALETTE.edge, radius = 11, line = 1 } = options;
  ctx.beginPath();
  ctx.roundRect(x, y, width, height, radius);
  if (fill) {
    ctx.fillStyle = fill;
    ctx.fill();
  }
  if (stroke) {
    ctx.lineWidth = line;
    ctx.strokeStyle = stroke;
    ctx.stroke();
  }
}

export function ellipse(ctx, x, y, radiusX, radiusY, color, stroke = false, line = 1, angle = 0) {
  ctx.beginPath();
  ctx.ellipse(x, y, Math.max(.01, radiusX), Math.max(.01, radiusY), angle, 0, Math.PI * 2);
  if (stroke) {
    ctx.strokeStyle = color;
    ctx.lineWidth = line;
    ctx.stroke();
  } else {
    ctx.fillStyle = color;
    ctx.fill();
  }
}

export function segment(ctx, x1, y1, x2, y2, color, width = 1) {
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.lineWidth = width;
  ctx.strokeStyle = color;
  ctx.stroke();
}

export function polygon(ctx, points, fill, stroke, width = 1) {
  ctx.beginPath();
  points.forEach(([x, y], index) => index ? ctx.lineTo(x, y) : ctx.moveTo(x, y));
  ctx.closePath();
  if (fill) {
    ctx.fillStyle = fill;
    ctx.fill();
  }
  if (stroke) {
    ctx.lineWidth = width;
    ctx.strokeStyle = stroke;
    ctx.stroke();
  }
}

export function star(ctx, x, y, radius, color, ratio = .28) {
  polygon(ctx, [[x, y - radius], [x + radius * ratio, y - radius * ratio], [x + radius, y], [x + radius * ratio, y + radius * ratio],
    [x, y + radius], [x - radius * ratio, y + radius * ratio], [x - radius, y], [x - radius * ratio, y - radius * ratio]], color);
}

export function glow(ctx, x, y, radius, color) {
  const gradient = ctx.createRadialGradient(x, y, 0, x, y, radius);
  gradient.addColorStop(0, color);
  gradient.addColorStop(1, '#00000000');
  ellipse(ctx, x, y, radius, radius, gradient);
}

export function inside(x, y, rect) {
  return x >= rect.x && x <= rect.x + rect.w && y >= rect.y && y <= rect.y + rect.h;
}
