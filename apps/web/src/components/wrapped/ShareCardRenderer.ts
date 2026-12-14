export type ShareFormat = '9:16' | '1:1' | '4:5' | '16:9';

export const SHARE_FORMAT_DIMENSIONS: Record<
  ShareFormat,
  { width: number; height: number; label: string }
> = {
  '9:16': { width: 1080, height: 1920, label: 'Instagram Story (9:16)' },
  '1:1': { width: 1080, height: 1080, label: 'Instagram Post (1:1)' },
  '4:5': { width: 1080, height: 1350, label: 'Portrait Social (4:5)' },
  '16:9': { width: 1920, height: 1080, label: 'Landscape Card (16:9)' },
};

export interface WrappedCardPayload {
  scopeTitle: string;
  explorerName: string;
  personalityTitle: string;
  personalityTagline: string;
  citiesVisited: number;
  countriesVisited: number;
  totalDistanceKm: number;
  flightHours: number;
  topDestination: string;
  favouriteMonth: string;
  topAchievement: string;
  isDemo: boolean;
}

export function renderWrappedCardToDataUrl(
  format: ShareFormat,
  payload: WrappedCardPayload
): string {
  const { width, height } = SHARE_FORMAT_DIMENSIONS[format];
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;

  // Cosmic midnight background
  const bg = ctx.createLinearGradient(0, 0, width, height);
  bg.addColorStop(0, '#030712');
  bg.addColorStop(0.55, '#071029');
  bg.addColorStop(1, '#0b132b');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, width, height);

  // Fresh orbital aurora glow orbs
  const orb1 = ctx.createRadialGradient(
    width * 0.8,
    height * 0.18,
    20,
    width * 0.8,
    height * 0.18,
    width * 0.55
  );
  orb1.addColorStop(0, 'rgba(45, 212, 191, 0.28)');
  orb1.addColorStop(1, 'rgba(45, 212, 191, 0)');
  ctx.fillStyle = orb1;
  ctx.fillRect(0, 0, width, height);

  const orb2 = ctx.createRadialGradient(
    width * 0.18,
    height * 0.82,
    20,
    width * 0.18,
    height * 0.82,
    width * 0.5
  );
  orb2.addColorStop(0, 'rgba(251, 113, 133, 0.24)');
  orb2.addColorStop(1, 'rgba(251, 113, 133, 0)');
  ctx.fillStyle = orb2;
  ctx.fillRect(0, 0, width, height);

  // Decorative wireframe globe rings
  ctx.save();
  ctx.strokeStyle = 'rgba(0, 240, 255, 0.14)';
  ctx.lineWidth = 2;
  const globeCx = format === '16:9' ? width * 0.78 : width * 0.5;
  const globeCy = format === '16:9' ? height * 0.5 : height * 0.25;
  const globeR = format === '16:9' ? height * 0.34 : width * 0.24;
  ctx.beginPath();
  ctx.arc(globeCx, globeCy, globeR, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.ellipse(globeCx, globeCy, globeR, globeR * 0.42, -0.35, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();

  const pad = Math.round(width * 0.075);

  // Brand header
  ctx.fillStyle = '#00F0FF';
  ctx.font = 'bold 28px system-ui, -apple-system, sans-serif';
  ctx.fillText('NOMAD  ·  TRAVEL WRAPPED', pad, pad + 18);

  ctx.fillStyle = '#94a3b8';
  ctx.font = '600 24px system-ui, -apple-system, sans-serif';
  ctx.fillText(`${payload.scopeTitle.toUpperCase()}  ·  ${payload.explorerName}`, pad, pad + 62);

  // Headline
  const titleY = format === '16:9' ? pad + 160 : format === '9:16' ? height * 0.44 : height * 0.43;
  ctx.fillStyle = '#ffffff';
  ctx.font = `bold ${format === '16:9' ? 68 : 62}px system-ui, -apple-system, sans-serif`;
  ctx.fillText(payload.personalityTitle.toUpperCase(), pad, titleY);

  ctx.fillStyle = '#38bdf8';
  ctx.font = '500 28px system-ui, -apple-system, sans-serif';
  ctx.fillText(payload.personalityTagline, pad, titleY + 48);

  // 4 Hero Metrics Grid
  const stats = [
    { label: 'TOTAL DISTANCE', value: `${Math.round(payload.totalDistanceKm).toLocaleString()} km` },
    { label: 'COUNTRIES / CITIES', value: `${payload.countriesVisited} / ${payload.citiesVisited}` },
    { label: 'FLIGHT HOURS', value: `${payload.flightHours.toFixed(1)} hrs` },
    { label: 'TOP DESTINATION', value: payload.topDestination },
  ];

  const gridTop = titleY + 110;
  const colW = format === '16:9' ? (width * 0.56 - pad) / 2 : (width - pad * 2 - 28) / 2;
  const cardH = format === '1:1' ? 140 : 165;

  stats.forEach((st, idx) => {
    const col = idx % 2;
    const row = Math.floor(idx / 2);
    const x = pad + col * (colW + 28);
    const y = gridTop + row * (cardH + 24);

    ctx.fillStyle = 'rgba(11, 19, 43, 0.78)';
    ctx.strokeStyle = 'rgba(0, 240, 255, 0.28)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(x, y, colW, cardH, 24);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#94a3b8';
    ctx.font = '600 20px system-ui, -apple-system, sans-serif';
    ctx.fillText(st.label, x + 26, y + 48);

    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 42px system-ui, -apple-system, sans-serif';
    ctx.fillText(st.value, x + 26, y + 108);
  });

  // Footer Highlights
  const footerY = height - pad - 20;
  ctx.fillStyle = '#cbd5e1';
  ctx.font = '500 24px system-ui, -apple-system, sans-serif';
  ctx.fillText(
    `Peak Month: ${payload.favouriteMonth}   ·   Milestone: ${payload.topAchievement}`,
    pad,
    footerY - 40
  );

  ctx.fillStyle = '#64748b';
  ctx.font = '500 20px system-ui, -apple-system, sans-serif';
  ctx.fillText(
    payload.isDemo
      ? 'Your world. Your journeys. Your story.  ·  Illustrative Demo Data'
      : 'Your world. Your journeys. Your story.  ·  Generated by NOMAD',
    pad,
    footerY
  );

  return canvas.toDataURL('image/png');
}
