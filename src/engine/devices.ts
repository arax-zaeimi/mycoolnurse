// What the bedside devices show: the case's own data, drawn live on the 3D screens. The
// models' screens are blank (black) on purpose; these canvases sit on top of them.
import * as THREE from 'three';

export type Flag = 'normal' | 'high' | 'low' | 'critical' | 'info';
export interface Reading { label: string; value: string; flag: Flag; kind?: string }

/** Where a model's screen is, measured on the model scaled to 1 m tall (see models.ts `fitted`). */
interface ScreenRect { x0: number; x1: number; y0: number; y1: number; z: number; yaw: number }
export const SCREENS: Record<'monitor' | 'iv-pump' | 'workstation', ScreenRect> = {
  monitor: { x0: -0.11, x1: 0.194, y0: 0.765, y1: 0.993, z: 0.068, yaw: Math.atan2(0.22, 0.98) },
  'iv-pump': { x0: -0.056, x1: 0.004, y0: 0.585, y1: 0.652, z: 0.062, yaw: Math.atan2(-0.15, 0.98) },
  workstation: { x0: -0.161, x1: 0.201, y0: 0.771, y1: 0.999, z: -0.044, yaw: 0 },
};

const FLAG_COLOR: Record<Flag, string> = { normal: '', high: '#ffd23f', low: '#ffd23f', critical: '#ff4d4d', info: '' };

abstract class Screen {
  mesh: THREE.Mesh;
  protected ctx: CanvasRenderingContext2D;
  protected tex: THREE.CanvasTexture;
  private acc = 1;

  constructor(protected w: number, protected h: number, rect: ScreenRect, height: number, protected fps = 20) {
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    this.ctx = c.getContext('2d')!;
    this.tex = new THREE.CanvasTexture(c);
    this.tex.colorSpace = THREE.SRGBColorSpace;
    this.tex.anisotropy = 4;
    const inset = 0.04;
    const sw = (rect.x1 - rect.x0) * (1 - inset) * height, sh = (rect.y1 - rect.y0) * (1 - inset) * height;
    this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(sw, sh), new THREE.MeshBasicMaterial({ map: this.tex, toneMapped: false }));
    this.mesh.position.set(((rect.x0 + rect.x1) / 2) * height, ((rect.y0 + rect.y1) / 2) * height, rect.z * height + 0.004);
    this.mesh.rotation.y = rect.yaw;
  }

  update(dt: number, t: number) {
    this.acc += dt;
    if (this.acc < 1 / this.fps) return;
    this.acc = 0;
    this.draw(t);
    this.tex.needsUpdate = true;
  }

  protected abstract draw(t: number): void;

  protected text(s: string, x: number, y: number, size: number, color: string, align: CanvasTextAlign = 'left', weight = 600) {
    const c = this.ctx;
    c.font = `${weight} ${size}px system-ui, sans-serif`;
    c.fillStyle = color;
    c.textAlign = align;
    c.textBaseline = 'alphabetic';
    c.fillText(s, x, y);
  }
}

// ── Vital signs monitor ──

const num = (s?: string) => { const m = s?.match(/-?\d+(\.\d+)?/); return m ? Number(m[0]) : undefined; };
const find = (rows: Reading[], re: RegExp) => rows.find((r) => re.test(r.label));

/** The monitor's readings, picked out of the stage's vitals by their labels. */
export function readVitals(vitals: Reading[], data: Reading[] = []) {
  const all = [...vitals, ...data];
  const hr = find(vitals, /^(hr|heart rate|pulse|p)\b/i) ?? find(vitals, /heart|pulse|\bhr\b/i);
  const spo2 = find(vitals, /spo2|sao2|o2 sat|sat/i);
  const rr = find(vitals, /^(rr|resp)/i) ?? find(vitals, /resp/i);
  const bp = find(vitals, /^(bp|nibp|abp|art)|blood pressure/i);
  const map = find(vitals, /\bmap\b|mean arterial/i);
  const temp = find(vitals, /temp|^t\b/i);
  const etco2 = find(all, /etco2|end.tidal/i);
  const rhythm = find(all, /rhythm|ecg|ekg|telemetry/i) ?? data.find((d) => d.kind === 'ecg');
  const used = new Set([hr, spo2, rr, bp, map, temp, etco2, rhythm]);
  const other = vitals.filter((v) => !used.has(v));
  return { hr, spo2, rr, bp, map, temp, etco2, rhythm, other, hrN: num(hr?.value), rrN: num(rr?.value) };
}

export class MonitorScreen extends Screen {
  vitals: Reading[] = [];
  data: Reading[] = [];
  on = false;

  constructor(height: number) { super(640, 480, SCREENS.monitor, height); }

  set(vitals: Reading[], data: Reading[]) { this.vitals = vitals; this.data = data; this.on = vitals.length > 0; }

  protected draw(t: number) {
    const c = this.ctx, W = this.w, H = this.h;
    c.fillStyle = '#05080c';
    c.fillRect(0, 0, W, H);
    if (!this.on) {
      this.text('Standby', W / 2, H / 2, 34, '#3a4a5a', 'center');
      return;
    }
    const v = readVitals(this.vitals, this.data);
    const alarm = this.vitals.some((x) => x.flag === 'critical');
    const blink = Math.floor(t * 2) % 2 === 0;
    // Header
    c.fillStyle = alarm && blink ? '#b3121b' : '#10202c';
    c.fillRect(0, 0, W, 34);
    const crit = this.vitals.find((x) => x.flag === 'critical');
    this.text(crit ? `*** ${crit.label.toUpperCase()} ${crit.value}` : 'Adult  ·  Bed', 12, 24, 20, crit ? '#fff' : '#7fa0b8');
    this.text(v.rhythm ? v.rhythm.value.slice(0, 28) : '', W - 12, 24, 18, '#9fe8a0', 'right', 500);

    const waveW = W * 0.64, rowH = (H - 34 - 70) / 3;
    const hr = v.hrN ?? 75, rr = v.rrN ?? 16;
    const rows: [string, (p: number) => number, number, Reading | undefined, string][] = [
      ['#3ee86a', ecg, hr, v.hr, 'HR'],
      ['#3cd7ff', pleth, hr, v.spo2, 'SpO₂'],
      ['#ffd23f', resp, rr, v.rr, 'RR'],
    ];
    rows.forEach(([col, wave, rate, reading, name], i) => {
      const y0 = 34 + i * rowH;
      // Wave: scrolling, at the reading's rate.
      c.strokeStyle = col;
      c.lineWidth = 2.4;
      c.beginPath();
      const period = 60 / Math.max(1, rate);
      for (let x = 0; x <= waveW - 12; x += 2) {
        const tt = t - (waveW - x) / 160;
        const p = ((tt % period) + period) % period / period;
        const y = y0 + rowH * 0.62 - wave(p) * rowH * 0.42;
        if (x) c.lineTo(10 + x, y); else c.moveTo(10, y);
      }
      c.stroke();
      // Number
      const fc = reading ? FLAG_COLOR[reading.flag] : '';
      const flash = reading?.flag === 'critical' && !blink;
      this.text(name, waveW + 16, y0 + 24, 17, col, 'left', 500);
      this.text(reading ? reading.value.replace(/\s*(bpm|\/min|breaths\/min|%)$/i, '') : '--', W - 14, y0 + rowH - 14, 54, flash ? '#05080c' : fc || col, 'right', 700);
    });
    // Bottom line: blood pressure, MAP, temperature, EtCO2, anything else.
    const by = H - 70;
    c.fillStyle = '#0b1620';
    c.fillRect(0, by, W, 70);
    const cells = [
      v.bp && ['NIBP', v.bp], v.map && ['MAP', v.map], v.temp && ['Temp', v.temp], v.etco2 && ['EtCO₂', v.etco2],
      ...v.other.slice(0, 3).map((o) => [o.label, o]),
    ].filter(Boolean).slice(0, 4) as [string, Reading][];
    cells.forEach(([label, r], i) => {
      const x = 14 + i * (W / Math.max(cells.length, 1));
      this.text(label, x, by + 22, 15, '#c9d3dc', 'left', 500);
      this.text(r.value.slice(0, 16), x, by + 56, 28, FLAG_COLOR[r.flag] || '#ffffff', 'left', 700);
    });
  }
}

/** One heartbeat, p from 0 to 1: P wave, QRS, T wave. */
function ecg(p: number) {
  const g = (c: number, w: number, a: number) => a * Math.exp(-((p - c) ** 2) / (2 * w * w));
  return g(0.18, 0.025, 0.12) + g(0.3, 0.006, -0.12) + g(0.32, 0.008, 1) + g(0.345, 0.008, -0.28) + g(0.56, 0.045, 0.25);
}
function pleth(p: number) {
  const q = (p + 0.75) % 1;
  return q < 0.18 ? Math.sin((q / 0.18) * Math.PI / 2) * 0.8 : 0.8 * Math.exp(-(q - 0.18) * 3.2) + 0.12 * Math.exp(-((q - 0.42) ** 2) / 0.002);
}
function resp(p: number) { return 0.5 - 0.5 * Math.cos(p * Math.PI * 2); }

// ── Infusion pump ──

const INFUSION = /infus|drip|pump|gtt|ml\/h|mcg\/kg|units?\/h|mg\/h|rate|titrat/i;

/** Device readings that belong on the pump: infusions, rates, drips. */
export const pumpReadings = (data: Reading[]) => data.filter((d) => d.kind !== 'lab' && d.kind !== 'abg' && INFUSION.test(`${d.label} ${d.value}`));

export class PumpScreen extends Screen {
  rows: Reading[] = [];
  constructor(height: number) { super(256, 288, SCREENS['iv-pump'], height, 4); }

  set(rows: Reading[]) { this.rows = rows; }

  protected draw(t: number) {
    const c = this.ctx, W = this.w, H = this.h;
    c.fillStyle = '#0a1a14';
    c.fillRect(0, 0, W, H);
    const running = this.rows.length > 0;
    c.fillStyle = running ? '#1d7a4a' : '#333';
    c.fillRect(0, 0, W, 40);
    this.text(running ? (Math.floor(t * 2) % 2 ? 'RUNNING ▶' : 'RUNNING') : 'STANDBY', W / 2, 28, 22, '#fff', 'center', 700);
    if (!running) return;
    const r = this.rows[0];
    wrap(r.label, 20).slice(0, 2).forEach((line, i) => this.text(line, 12, 74 + i * 26, 22, '#d6ffe8', 'left', 600));
    wrap(r.value, 14).slice(0, 2).forEach((line, i) => this.text(line, W / 2, 158 + i * 44, 38, FLAG_COLOR[r.flag] || '#7dffb6', 'center', 700));
    this.rows.slice(1, 3).forEach((o, i) => this.text(`${o.label}: ${o.value}`.slice(0, 24), 12, 250 + i * 22, 17, '#9fc9b4', 'left', 500));
  }
}

// ── Workstation (the chart) ──

export interface ChartLine { bed: string; who: string; note: string; alert: boolean }

export class ChartScreen extends Screen {
  lines: ChartLine[] = [];
  constructor(height: number) { super(640, 400, SCREENS.workstation, height, 2); }

  set(lines: ChartLine[]) { this.lines = lines; }

  protected draw() {
    const c = this.ctx, W = this.w, H = this.h;
    c.fillStyle = '#eef3f8';
    c.fillRect(0, 0, W, H);
    c.fillStyle = '#1d4f91';
    c.fillRect(0, 0, W, 44);
    this.text('Unit census  ·  eChart', 16, 30, 22, '#fff', 'left', 700);
    if (!this.lines.length) { this.text('No patients assigned', W / 2, H / 2, 24, '#7a8899', 'center', 500); return; }
    this.lines.forEach((l, i) => {
      const y = 64 + i * 96;
      c.fillStyle = l.alert ? '#ffe1e1' : '#ffffff';
      c.fillRect(12, y, W - 24, 84);
      c.fillStyle = l.alert ? '#d3263a' : '#1d4f91';
      c.fillRect(12, y, 8, 84);
      this.text(l.bed, 34, y + 30, 22, '#1d4f91', 'left', 700);
      this.text(l.who.slice(0, 34), 130, y + 30, 22, '#13202e', 'left', 600);
      this.text(l.note.slice(0, 52), 34, y + 64, 18, '#4a5a6a', 'left', 500);
    });
  }
}

function wrap(s: string, n: number) {
  const out: string[] = [];
  let line = '';
  for (const w of s.split(/\s+/)) {
    if ((line + ' ' + w).trim().length > n && line) { out.push(line); line = w; } else line = (line + ' ' + w).trim();
  }
  if (line) out.push(line);
  return out;
}
