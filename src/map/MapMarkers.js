/**
 * MapMarkers — iconografía del mapa (Canvas 2D, vectorial, sin imágenes).
 * Estilo carta náutica: trazos finos, colores suaves de la paleta del proyecto.
 */
export const MAP_COLORS = {
  ink: '#2f5753',
  inkSoft: 'rgba(47,87,83,0.55)',
  paper: '#f4efe0',
  sand: '#efe3c3',
  turquoise: '#5fb8ac',
  coral: '#e0876d',
  visited: '#2f8f7f',
  discovered: '#8aa9a3',
  boat: '#f6f1e3',
  boatStroke: '#2f5753',
  player: '#e0876d',
};

function stateStyle(state) {
  if (state === 'visited') return { fill: MAP_COLORS.visited, stroke: '#ffffff', alpha: 1 };
  return { fill: '#ffffff', stroke: MAP_COLORS.discovered, alpha: 0.9 };
}

/** Lancha: silueta de casco orientada (angle = horario desde arriba). */
export function drawBoat(ctx, x, y, angle, size = 1) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.scale(size, size);
  ctx.beginPath();
  ctx.moveTo(0, -11);
  ctx.bezierCurveTo(5.5, -6, 6, 3, 4.5, 9);
  ctx.lineTo(-4.5, 9);
  ctx.bezierCurveTo(-6, 3, -5.5, -6, 0, -11);
  ctx.closePath();
  ctx.shadowColor = 'rgba(20,50,48,0.35)';
  ctx.shadowBlur = 4;
  ctx.fillStyle = MAP_COLORS.boat;
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.lineWidth = 1.6;
  ctx.strokeStyle = MAP_COLORS.boatStroke;
  ctx.stroke();
  ctx.fillStyle = MAP_COLORS.turquoise;
  ctx.fillRect(-2.2, 0, 4.4, 3.2);
  ctx.restore();
}

/** Personaje a pie: punto coral con cuña de dirección. */
export function drawPlayer(ctx, x, y, angle, size = 1) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.scale(size, size);
  ctx.beginPath();
  ctx.moveTo(0, -10); ctx.lineTo(4.2, -3.5); ctx.lineTo(-4.2, -3.5); ctx.closePath();
  ctx.fillStyle = 'rgba(224,135,109,0.75)';
  ctx.fill();
  ctx.beginPath();
  ctx.arc(0, 0, 4.6, 0, Math.PI * 2);
  ctx.fillStyle = MAP_COLORS.player;
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = '#fff';
  ctx.stroke();
  ctx.restore();
}

/** Icono de punto de interés según tipo y estado. */
export function drawPoi(ctx, x, y, type, state, size = 1) {
  const st = stateStyle(state);
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(size, size);
  ctx.globalAlpha = st.alpha;
  ctx.beginPath();
  ctx.arc(0, 0, 7.5, 0, Math.PI * 2);
  ctx.fillStyle = st.fill;
  ctx.fill();
  ctx.lineWidth = 1.4;
  ctx.strokeStyle = state === 'visited' ? 'rgba(255,255,255,0.9)' : MAP_COLORS.discovered;
  ctx.stroke();
  const ink = state === 'visited' ? '#ffffff' : MAP_COLORS.ink;
  ctx.strokeStyle = ink; ctx.fillStyle = ink; ctx.lineWidth = 1.3; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  ctx.beginPath();
  switch (type) {
    case 'dock':
      ctx.moveTo(-4, -3); ctx.lineTo(4, -3); ctx.moveTo(-4, 0); ctx.lineTo(4, 0); ctx.moveTo(-4, 3); ctx.lineTo(4, 3);
      ctx.moveTo(-2.5, -4.5); ctx.lineTo(-2.5, 4.5); ctx.moveTo(2.5, -4.5); ctx.lineTo(2.5, 4.5);
      ctx.stroke(); break;
    case 'hut':
      ctx.moveTo(-4.5, -0.5); ctx.lineTo(0, -4.5); ctx.lineTo(4.5, -0.5); ctx.moveTo(-3, -1.5); ctx.lineTo(-3, 4); ctx.lineTo(3, 4); ctx.lineTo(3, -1.5);
      ctx.stroke(); break;
    case 'beach':
      ctx.arc(0, 1, 3.2, Math.PI, 0); ctx.moveTo(0, -2.2); ctx.lineTo(0, 4.5); ctx.moveTo(-4.5, 4.5); ctx.lineTo(4.5, 4.5);
      ctx.stroke(); break;
    case 'lookout':
      // mirador: banderín sobre una cima
      ctx.moveTo(-5, 4.5); ctx.lineTo(0, -0.5); ctx.lineTo(5, 4.5); ctx.moveTo(0, -0.5); ctx.lineTo(0, -5); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(0, -5); ctx.lineTo(4, -3.6); ctx.lineTo(0, -2.2); ctx.closePath(); ctx.fill();
      break;
    case 'rocks':
      ctx.moveTo(-5, 3.5); ctx.lineTo(-3, -1); ctx.lineTo(-0.5, 1); ctx.lineTo(1.5, -3.5); ctx.lineTo(5, 3.5); ctx.closePath();
      ctx.stroke(); break;
    default:
      ctx.arc(0, 0, 2.5, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
}

/** Etiqueta de isla (estilo carta: versalitas, halo claro). */
export function drawLabel(ctx, x, y, text, { size = 12, state = 'discovered', italic = true } = {}) {
  ctx.save();
  ctx.font = `${italic ? 'italic ' : ''}600 ${size}px Georgia, 'Times New Roman', serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineWidth = 3.5;
  ctx.strokeStyle = 'rgba(244,239,224,0.9)';
  ctx.strokeText(text, x, y);
  ctx.fillStyle = state === 'visited' ? MAP_COLORS.ink : 'rgba(47,87,83,0.7)';
  ctx.fillText(text, x, y);
  ctx.restore();
}
