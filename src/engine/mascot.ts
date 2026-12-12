import * as THREE from 'three';
import { mesh, toon } from './gfx';

export type Mood = 'idle' | 'wave' | 'walk' | 'run' | 'cheer' | 'oops' | 'think';

const INK = 0x1b1446;

/**
 * Nova: the MyCoolNurse mascot. Chunky, big-headed, outlined, cel-shaded:
 * built from primitives and animated procedurally.
 */
export class Nurse {
  root = new THREE.Group();
  private body = new THREE.Group();
  private head = new THREE.Group();
  private arms: THREE.Group[] = [];
  private legs: THREE.Group[] = [];
  private eyes: THREE.Mesh[] = [];
  private smile: THREE.Mesh;
  private open: THREE.Mesh;
  mood: Mood = 'idle';
  private moodT = 0;
  private moodDur = 0;
  private blink = 2.5;
  private blinkHold = 0;

  constructor(o: { scrub?: number; hair?: number; skin?: number } = {}) {
    const scrub = o.scrub ?? 0x2ec4b6;
    const scrubD = new THREE.Color(scrub).multiplyScalar(0.72).getHex();
    const skin = o.skin ?? 0xffcda8;
    const hair = o.hair ?? 0x4a2c6d;
    const L = 0.028;

    this.root.add(this.body);

    // Legs + shoes
    for (const side of [-1, 1]) {
      const leg = new THREE.Group();
      leg.position.set(side * 0.22, 0.62, 0);
      const thigh = mesh(new THREE.CapsuleGeometry(0.17, 0.28, 6, 14), scrubD, L);
      thigh.position.y = -0.24;
      const shoe = mesh(new THREE.SphereGeometry(0.19, 18, 12), 0xffffff, L);
      shoe.scale.set(1, 0.62, 1.35);
      shoe.position.set(0, -0.52, 0.06);
      leg.add(thigh, shoe);
      this.legs.push(leg);
      this.body.add(leg);
    }

    // Torso (scrub top)
    const torso = mesh(new THREE.CapsuleGeometry(0.5, 0.34, 10, 22), scrub, L);
    torso.position.y = 1.0;
    torso.scale.set(1, 1, 0.86);
    this.body.add(torso);
    // V-neck
    const vneck = mesh(new THREE.ConeGeometry(0.16, 0.24, 3), scrubD, 0, false);
    vneck.rotation.set(Math.PI, 0, 0);
    vneck.position.set(0, 1.42, 0.37);
    vneck.scale.z = 0.25;
    this.body.add(vneck);
    // Pocket, pen & ID badge
    const pocket = mesh(new THREE.BoxGeometry(0.22, 0.17, 0.04), scrubD, 0, false);
    pocket.position.set(-0.22, 1.02, 0.42);
    pocket.rotation.y = -0.25;
    const pen = mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.16, 8), 0xff5d8f, 0, false);
    pen.position.set(-0.18, 1.12, 0.43);
    const badge = mesh(new THREE.BoxGeometry(0.17, 0.22, 0.03), 0xffffff, 0.015, false);
    badge.position.set(0.24, 1.05, 0.42);
    badge.rotation.y = 0.25;
    const badgeStripe = mesh(new THREE.BoxGeometry(0.17, 0.06, 0.035), 0xff5d8f, 0, false);
    badgeStripe.position.set(0.24, 1.13, 0.425);
    badgeStripe.rotation.y = 0.25;
    this.body.add(pocket, pen, badge, badgeStripe);

    // Stethoscope
    const steth = mesh(new THREE.TorusGeometry(0.43, 0.035, 8, 28, Math.PI), 0x8f98c8, 0, false);
    steth.rotation.x = Math.PI / 2;
    steth.position.y = 1.47;
    const tube = mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.3, 6), 0x8f98c8, 0, false);
    tube.position.set(0.08, 1.3, 0.44);
    const chest = mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.05, 16), 0xdfe4ff, 0.015, false);
    chest.rotation.x = Math.PI / 2;
    chest.position.set(0.08, 1.14, 0.46);
    this.body.add(steth, tube, chest);

    // Arms
    for (const side of [-1, 1]) {
      const arm = new THREE.Group();
      arm.position.set(side * 0.5, 1.3, 0);
      const sleeve = mesh(new THREE.SphereGeometry(0.2, 16, 12), scrub, L);
      const fore = mesh(new THREE.CapsuleGeometry(0.115, 0.3, 6, 12), skin, L);
      fore.position.y = -0.3;
      const hand = mesh(new THREE.SphereGeometry(0.14, 14, 10), skin, L);
      hand.position.y = -0.55;
      arm.add(sleeve, fore, hand);
      arm.rotation.z = side * 0.2;
      this.arms.push(arm);
      this.body.add(arm);
    }

    // Head
    this.head.position.y = 1.98;
    this.body.add(this.head);
    const R = 0.62;
    const skull = mesh(new THREE.SphereGeometry(R, 36, 26), skin, L);
    this.head.add(skull);
    for (const side of [-1, 1]) {
      const ear = mesh(new THREE.SphereGeometry(0.12, 12, 10), skin, L);
      ear.position.set(side * 0.6, -0.02, 0);
      this.head.add(ear);
    }
    const hairCap = mesh(new THREE.SphereGeometry(R + 0.04, 36, 20, 0, Math.PI * 2, 0, Math.PI * 0.56), hair, L);
    hairCap.rotation.x = -0.5;
    hairCap.position.set(0, 0.02, -0.02);
    this.head.add(hairCap);
    // Bangs swoop
    const bang = mesh(new THREE.SphereGeometry(0.28, 16, 12), hair, L);
    bang.scale.set(1.35, 0.55, 0.7);
    bang.position.set(-0.2, 0.42, 0.34);
    bang.rotation.z = 0.35;
    this.head.add(bang);
    const bun = mesh(new THREE.SphereGeometry(0.25, 16, 12), hair, L);
    bun.position.set(0, 0.42, -0.5);
    this.head.add(bun);

    // Nurse cap with cross
    const cap = new THREE.Group();
    cap.position.set(0.05, 0.6, 0.05);
    cap.rotation.set(-0.3, 0, -0.08);
    const capBase = mesh(new THREE.BoxGeometry(0.66, 0.24, 0.32), 0xffffff, 0.02);
    const cross1 = mesh(new THREE.BoxGeometry(0.17, 0.055, 0.02), 0xff5d8f, 0, false);
    const cross2 = mesh(new THREE.BoxGeometry(0.055, 0.17, 0.02), 0xff5d8f, 0, false);
    cross1.position.z = cross2.position.z = 0.17;
    cap.add(capBase, cross1, cross2);
    this.head.add(cap);

    // Face
    for (const side of [-1, 1]) {
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.105, 16, 12), toon(INK));
      eye.scale.set(0.88, 1.25, 0.5);
      eye.position.set(side * 0.22, 0.02, 0.555);
      const shine = new THREE.Mesh(new THREE.SphereGeometry(0.032, 8, 6), new THREE.MeshBasicMaterial({ color: 0xffffff }));
      shine.position.set(0.035, 0.045, 0.09);
      eye.add(shine);
      this.eyes.push(eye);
      const cheek = new THREE.Mesh(new THREE.SphereGeometry(0.085, 12, 8), new THREE.MeshBasicMaterial({ color: 0xff8fab }));
      cheek.scale.set(1.35, 0.8, 0.3);
      cheek.position.set(side * 0.36, -0.14, 0.48);
      this.head.add(eye, cheek);
    }
    this.smile = new THREE.Mesh(new THREE.TorusGeometry(0.1, 0.026, 8, 20, Math.PI), toon(INK));
    this.smile.rotation.z = Math.PI;
    this.smile.position.set(0, -0.15, 0.585);
    this.open = new THREE.Mesh(new THREE.SphereGeometry(0.11, 16, 12, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), toon(0x8a1a3c));
    this.open.scale.set(1, 1.1, 0.4);
    this.open.position.set(0, -0.13, 0.58);
    this.open.visible = false;
    this.head.add(this.smile, this.open);
  }

  setMood(m: Mood, dur = 0) {
    this.mood = m;
    this.moodT = 0;
    this.moodDur = dur;
  }

  update(dt: number, t: number) {
    this.moodT += dt;
    if (this.moodDur > 0 && this.moodT > this.moodDur) this.setMood('idle');
    const k = 1 - Math.exp(-dt * 14);
    const [armL, armR] = this.arms;
    const [legL, legR] = this.legs;
    let aL = -0.2, aR = 0.2, axL = 0, axR = 0, lL = 0, lR = 0, bob = 0, jump = 0, hx = 0, hz = Math.sin(t * 1.2) * 0.05;
    let openMouth = false;

    switch (this.mood) {
      case 'idle':
        bob = Math.sin(t * 2.4) * 0.025;
        aL = -0.2 - Math.sin(t * 2.4) * 0.04;
        aR = 0.2 + Math.sin(t * 2.4) * 0.04;
        break;
      case 'wave':
        aR = 2.65 + Math.sin(t * 13) * 0.35;
        hz = -0.12;
        openMouth = true;
        break;
      case 'walk':
      case 'run': {
        const s = Math.sin(t * 13);
        lL = s * 0.65; lR = -s * 0.65;
        axL = -s * 0.55; axR = s * 0.55;
        bob = Math.abs(Math.cos(t * 13)) * 0.07;
        break;
      }
      case 'cheer':
        aL = -2.7 - Math.sin(t * 15) * 0.2;
        aR = 2.7 + Math.sin(t * 15) * 0.2;
        jump = Math.abs(Math.sin(t * 8)) * 0.32;
        openMouth = true;
        break;
      case 'oops':
        aR = 2.3 + Math.sin(t * 18) * 0.1;
        axR = -0.4;
        hx = 0.22;
        hz = 0.18;
        openMouth = true;
        break;
      case 'think':
        aR = 1.4;
        axR = -1.2;
        hz = 0.15;
        break;
    }

    armL.rotation.z += (aL - armL.rotation.z) * k;
    armR.rotation.z += (aR - armR.rotation.z) * k;
    armL.rotation.x += (axL - armL.rotation.x) * k;
    armR.rotation.x += (axR - armR.rotation.x) * k;
    legL.rotation.x += (lL - legL.rotation.x) * k;
    legR.rotation.x += (lR - legR.rotation.x) * k;
    this.head.rotation.x += (hx - this.head.rotation.x) * k;
    this.head.rotation.z += (hz - this.head.rotation.z) * k;
    this.body.position.y = bob + jump;
    this.smile.visible = !openMouth;
    this.open.visible = openMouth;

    // Blink
    this.blink -= dt;
    if (this.blink < 0) {
      this.blinkHold = 0.12;
      this.blink = 2.2 + Math.random() * 3;
    }
    if (this.blinkHold > 0) this.blinkHold -= dt;
    const ey = this.blinkHold > 0 ? 0.12 : 1.25;
    for (const e of this.eyes) e.scale.y = ey;
  }
}

/** Two-tone floating pill for decoration. */
export function makePill(c1: number, c2: number, r = 0.16, len = 0.34) {
  const g = new THREE.Group();
  const topCap = mesh(new THREE.SphereGeometry(r, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2), c1, 0.02, false);
  topCap.position.y = len / 2;
  const top = mesh(new THREE.CylinderGeometry(r, r, len / 2, 16, 1, true), c1, 0, false);
  top.position.y = len / 4;
  const bot = mesh(new THREE.CylinderGeometry(r, r, len / 2, 16, 1, true), c2, 0, false);
  bot.position.y = -len / 4;
  const botCap = mesh(new THREE.SphereGeometry(r, 16, 10, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), c2, 0.02, false);
  botCap.position.y = -len / 2;
  g.add(topCap, top, bot, botCap);
  return g;
}
