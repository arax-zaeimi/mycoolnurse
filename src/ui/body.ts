// The body figure of a disease page: a number on every place where a sign shows.
import type { Spot } from '../data/handbook/types';

const AT: Record<Exclude<Spot, 'whole'>, [x: number, y: number]> = {
  head: [100, 9], face: [100, 43], neck: [100, 77], lungs: [79, 122], heart: [110, 128], belly: [100, 176], flank: [131, 184],
  bladder: [100, 218], arm: [47, 150], hand: [26, 240], hip: [130, 226], leg: [120, 306], foot: [126, 405],
};

export const SPOT_NAME: Record<Spot, string> = {
  head: 'Head', face: 'Face', neck: 'Neck', lungs: 'Chest and breathing', heart: 'Heart', belly: 'Belly', flank: 'Side and lower back',
  bladder: 'Bladder and urine', arm: 'Arms', hand: 'Hands', hip: 'Hips', leg: 'Legs', foot: 'Feet', whole: 'Whole body',
};

/** `spots` in the order they are numbered. "whole" lights the whole figure instead of getting a marker. */
export function bodyHTML(spots: Spot[]) {
  const on = (s: Spot) => (spots.includes(s) ? ' on' : '');
  return `<svg class="body-fig${on('whole')}" viewBox="0 -10 200 434" role="img" aria-label="Where the signs show: ${spots.map((s) => SPOT_NAME[s]).join(', ')}">
    <g class="bf-skin">
      <path class="bf-limb" d="M57 104 45 168 29 232M143 104 155 168 171 232"/>
      <path class="bf-leg" d="M83 232 81 316 77 388M117 232 119 316 123 388"/>
      <ellipse cx="26" cy="242" rx="10" ry="13"/><ellipse cx="174" cy="242" rx="10" ry="13"/>
      <ellipse cx="73" cy="406" rx="14" ry="9"/><ellipse cx="127" cy="406" rx="14" ry="9"/>
      <path d="M88 62h24v22c0 6 28 5 38 13 5 5 3 12-1 20l-9 30c-3 12-3 22 0 34l5 34c2 18-6 27-22 27H77c-16 0-24-9-22-27l5-34c3-12 3-22 0-34l-9-30c-4-8-6-15-1-20 10-8 38-7 38-13Z"/>
      <ellipse cx="100" cy="37" rx="23" ry="29"/>
    </g>
    <g class="bf-organs">
      <path class="${on('lungs')}" d="M94 102c-14 1-25 21-25 40 0 7 4 10 11 8 9-2 14-4 14-12ZM106 102c14 1 25 21 25 40 0 7-4 10-11 8-9-2-14-4-14-12Z"/>
      <path class="${on('heart')}" d="M103 121c4-5 17-3 16 7-1 8-9 12-13 16-5-4-11-9-10-16 1-6 5-8 7-7Z"/>
      <path class="${on('belly')}" d="M78 162c10-7 34-7 44 0 6 5 5 28-2 34-9 6-31 6-40 0-7-6-8-29-2-34Z"/>
      <path class="${on('flank')}" d="M73 170c-6 1-8 8-7 14s5 10 9 8c3-2 1-6 1-10s3-12-3-12ZM127 170c6 1 8 8 7 14s-5 10-9 8c-3-2-1-6-1-10s-3-12 3-12Z"/>
      <path class="${on('bladder')}" d="M91 212c0-6 18-6 18 0 1 8-3 15-9 15s-10-7-9-15Z"/>
    </g>
    ${spots.map((s, i) => (s === 'whole' ? '' : `<g class="bf-pin" data-pin="${i}" transform="translate(${AT[s].join(' ')})"><circle class="hit" r="30"/><circle class="halo" r="24"/><circle class="dot" r="16"/><text y="6.6">${i + 1}</text></g>`)).join('')}
  </svg>`;
}
