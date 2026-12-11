// What the equipment screens show. Values only ever come from the case: anything the case
// doesn't give is shown as "--", and a waveform is drawn only when its value is given.
import type { MonitorKey } from '../../game/round';

export interface MonitorState {
  bed: number;
  name: string;
  values: Partial<Record<MonitorKey, { v: string; bad: boolean }>>;
  hr: number | null;
  /** The case has an out-of-range value and nobody has silenced it. */
  alarm: boolean;
  silenced: boolean;
  /** The ordered med was given: the alarm is acknowledged, the values stay as the case gave them. */
  given: boolean;
}

/** One ECG beat as a function of phase 0..1: P, QRS, T. A drawing, not a diagnosis. */
function ecg(p: number) {
  const bump = (c: number, w: number, a: number) => a * Math.exp(-((p - c) ** 2) / (2 * w * w));
  return bump(0.16, 0.025, 0.12) - bump(0.29, 0.008, 0.12) + bump(0.31, 0.009, 1) - bump(0.335, 0.01, 0.25) + bump(0.55, 0.045, 0.25);
}
const pleth = (p: number) => Math.max(0, Math.sin(p * Math.PI * 2 - 0.6)) ** 1.5 * 0.9 + Math.max(0, Math.sin(p * Math.PI * 4 - 3.4)) * 0.12;

const GREEN = '#3cf07a', CYAN = '#3ee0ff', YELLOW = '#ffe14a', WHITE = '#e9eef5', RED = '#ff4a4a', DIM = '#55606e';

export function drawMonitor(ctx: CanvasRenderingContext2D, w: number, h: number, s: MonitorState, t: number) {
  ctx.fillStyle = '#04070a';
  ctx.fillRect(0, 0, w, h);
  const flash = s.alarm && !s.silenced && !s.given && Math.floor(t * 2) % 2 === 0;
  // header
  ctx.fillStyle = flash ? '#7d1010' : '#17202b';
  ctx.fillRect(0, 0, w, 40);
  ctx.font = '600 22px system-ui, sans-serif';
  ctx.fillStyle = WHITE;
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';
  ctx.fillText(`Bed ${s.bed + 1}  ${s.name}`, 12, 20);
  ctx.textAlign = 'right';
  const now = new Date();
  ctx.fillText(`${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`, w - 12, 20);
  if (s.alarm && !s.given) {
    ctx.textAlign = 'center';
    ctx.fillStyle = s.silenced ? YELLOW : flash ? '#ffffff' : RED;
    ctx.fillText(s.silenced ? '🔕 ALARM SILENCED' : '⚠ ALARM', w * 0.42, 20);
  } else if (s.given) {
    ctx.textAlign = 'center';
    ctx.fillStyle = GREEN;
    ctx.fillText('✓ Med given · reassess', w * 0.42, 20);
  }
  const waveW = w * 0.64;
  const lanes: { col: string; label: string; fn: ((p: number) => number) | null; rate: number }[] = [
    { col: GREEN, label: 'II', fn: s.hr ? ecg : null, rate: (s.hr ?? 60) / 60 },
    { col: CYAN, label: 'Pleth', fn: s.values['SpO₂'] ? pleth : null, rate: (s.hr ?? 60) / 60 },
    { col: YELLOW, label: 'Resp', fn: s.values.RR ? (p: number) => 0.5 + 0.45 * Math.sin(p * Math.PI * 2) : null, rate: (parseInt(s.values.RR?.v ?? '12', 10) || 12) / 60 },
  ];
  const laneH = (h - 60) / 3;
  lanes.forEach((ln, i) => {
    const y0 = 48 + i * laneH;
    ctx.fillStyle = ln.fn ? ln.col : DIM;
    ctx.font = '500 16px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(ln.label, 10, y0 + 12);
    if (!ln.fn) {
      ctx.fillText('-- not given in this case', 70, y0 + laneH / 2);
      return;
    }
    // Sweep display: the trace is redrawn left to right with a gap at the write head.
    const secs = 4;
    const head = ((t % secs) / secs) * waveW;
    ctx.strokeStyle = ln.col;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    let pen = false;
    for (let x = 0; x < waveW; x += 2) {
      if (x > head && x < head + 18) { pen = false; continue; }
      const tt = x <= head ? t - (head - x) / waveW * secs : t - (head + waveW - x) / waveW * secs;
      const v = ln.fn((tt * ln.rate) % 1);
      const y = y0 + laneH * 0.85 - v * laneH * 0.65;
      if (pen) ctx.lineTo(x + 8, y); else { ctx.moveTo(x + 8, y); pen = true; }
    }
    ctx.stroke();
  });
  // numbers column
  const nx = waveW + 16;
  const nums: [MonitorKey | 'NIBP', string, string][] = [
    ['HR', 'HR', GREEN], ['SpO₂', 'SpO₂ %', CYAN], ['NIBP', 'NIBP mmHg', WHITE], ['RR', 'RR', YELLOW], ['Temp', 'Temp', WHITE],
  ];
  const rowH = (h - 48) / nums.length;
  nums.forEach(([k, label, col], i) => {
    const y = 48 + i * rowH;
    let val = '--', bad = false;
    if (k === 'NIBP') {
      const bp = s.values.BP, map = s.values.MAP;
      val = bp ? bp.v : '--';
      bad = !!(bp?.bad || map?.bad);
      ctx.font = '500 15px system-ui, sans-serif';
      ctx.fillStyle = DIM;
      ctx.textAlign = 'left';
      if (map) { ctx.fillStyle = bad && flash ? RED : col; ctx.fillText(`MAP ${map.v}`, nx, y + rowH - 10); }
    } else {
      const x = s.values[k];
      if (x) { val = x.v.replace(/[%°C]/g, '').trim(); bad = x.bad; }
    }
    ctx.textAlign = 'left';
    ctx.font = '500 15px system-ui, sans-serif';
    ctx.fillStyle = val === '--' ? DIM : col;
    ctx.fillText(label, nx, y + 14);
    ctx.font = `700 ${k === 'NIBP' ? 34 : 44}px system-ui, sans-serif`;
    ctx.textAlign = 'right';
    ctx.fillStyle = val === '--' ? DIM : bad && !s.given ? (flash ? '#ffffff' : RED) : col;
    ctx.fillText(val, w - 12, y + rowH * 0.55);
  });
}

export interface PumpState { drug: string | null; running: boolean }

export function drawPump(ctx: CanvasRenderingContext2D, w: number, h: number, s: PumpState, t: number) {
  ctx.fillStyle = s.running ? '#0d2a17' : '#0b1622';
  ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = '#9fb4c8';
  ctx.font = '600 22px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText('Channel A', 12, 22);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffffff';
  ctx.font = '700 30px system-ui, sans-serif';
  ctx.fillText(s.drug ? s.drug.toUpperCase() : 'No infusion', w / 2, h * 0.45, w - 20);
  ctx.font = '500 20px system-ui, sans-serif';
  ctx.fillStyle = s.running ? '#59f08b' : '#ffd166';
  ctx.fillText(s.running ? `Infusing${'.'.repeat(1 + (Math.floor(t * 2) % 3))}` : s.drug ? 'Program per order' : 'Ready', w / 2, h * 0.75);
}

export function drawVent(ctx: CanvasRenderingContext2D, w: number, h: number, t: number) {
  ctx.fillStyle = '#071019';
  ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = '#9fb4c8';
  ctx.font = '600 20px system-ui, sans-serif';
  ctx.textBaseline = 'middle';
  ctx.fillText('Ventilator', 12, 20);
  ctx.fillStyle = '#55606e';
  ctx.font = '500 15px system-ui, sans-serif';
  ctx.fillText('Settings per order', 12, h - 16);
  const lanes = [['#ffe14a', 0.3], ['#3ee0ff', 0.62]] as const;
  for (const [col, yf] of lanes) {
    ctx.strokeStyle = col;
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (let x = 0; x < w - 20; x += 3) {
      const p = ((x / (w - 20)) * 2 + t * 0.25) % 1;
      const v = p < 0.35 ? Math.sin((p / 0.35) * Math.PI / 2) : Math.max(0, 1 - (p - 0.35) * 3);
      const y = h * yf + 30 - v * 50;
      if (x === 0) ctx.moveTo(10 + x, y); else ctx.lineTo(10 + x, y);
    }
    ctx.stroke();
  }
}

export function drawDialysis(ctx: CanvasRenderingContext2D, w: number, h: number, t: number) {
  ctx.fillStyle = '#0a1420';
  ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = '#9fb4c8';
  ctx.font = '600 20px system-ui, sans-serif';
  ctx.textBaseline = 'middle';
  ctx.fillText('Dialysis', 12, 20);
  ctx.fillStyle = '#59f08b';
  ctx.font = '700 26px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(`Treatment${'.'.repeat(1 + (Math.floor(t * 1.5) % 3))}`, w / 2, h * 0.45);
  ctx.fillStyle = '#55606e';
  ctx.font = '500 15px system-ui, sans-serif';
  ctx.fillText('Prescription per nephrology order', w / 2, h * 0.75);
  ctx.textAlign = 'left';
}

export function drawCabinet(ctx: CanvasRenderingContext2D, w: number, h: number, names: string[], t: number) {
  ctx.fillStyle = '#eef3f8';
  ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = '#24486e';
  ctx.fillRect(0, 0, w, 54);
  ctx.fillStyle = '#ffffff';
  ctx.font = '700 26px system-ui, sans-serif';
  ctx.textBaseline = 'middle';
  ctx.fillText('Medication cabinet', 16, 28);
  ctx.fillStyle = '#24486e';
  ctx.font = '500 20px system-ui, sans-serif';
  names.forEach((n, i) => ctx.fillText(`Bed ${i + 1} · ${n}`, 20, 84 + i * 40));
  ctx.fillStyle = Math.floor(t * 1.5) % 2 ? '#2f6fb0' : '#5a8fd0';
  ctx.fillText('Tap to select a patient', 20, h - 26);
}
