import React, { useEffect, useRef } from 'react';
import { audio } from '../engine/audio';
import {
  clientToLogical,
  drawGlossyPill,
  drawOutlinedText,
  roundRectPath,
  setupHiDpiCanvas,
} from '../engine/draw';
import { EffectsManager } from '../engine/particles';
import {
  Difficulty,
  difficultyRewardMult,
  GAME_H,
  GAME_W,
  GameComponentProps,
  GamePhase,
} from '../engine/types';

export const MAX_LEVEL = 20;
const GRID_N = 6;
const CELL = 52;
const LOT_W = GRID_N * CELL; // 312
const LOT_H = GRID_N * CELL; // 312
const LOT_X = (GAME_W - LOT_W) / 2; // 54
const LOT_Y = 186; // Leaves generous room for top HUD strictly below y=38px + highway ring

const CRANE_BTN = { x: 12, y: 668, w: 162, h: 48 };
const UNDO_BTN = { x: 184, y: 668, w: 110, h: 48 };
const RESET_BTN = { x: 304, y: 668, w: 104, h: 48 };

export type VipKind = 'ambulance' | 'police' | 'sports';

export interface CarSpec {
  r: number;
  c: number;
  len: 2 | 3;
  orient: 'h' | 'v';
  dir: 1 | -1; // default tap direction (+1 = right/down, -1 = left/up)
  color: string;
  accent?: string;
  label?: string;
  vip?: VipKind;
  hasKey?: boolean;
}

export interface WallSpec {
  side: 'top' | 'bottom' | 'left' | 'right';
  index: number; // 0..5
}

export interface GateSpec {
  side: 'top' | 'bottom' | 'left' | 'right';
  index: number; // 0..5
}

export interface PedestrianSpec {
  side: 'top' | 'bottom' | 'left' | 'right';
  speed: number;
  phase: number;
}

export interface ParkingLevelDef {
  name: string;
  cars: CarSpec[];
  walls: WallSpec[];
  gates?: GateSpec[];
  peds: PedestrianSpec[];
}

export const PARKING_LEVELS: ParkingLevelDef[] = [
  // ===== LEVELS 1–10 (Core + VIP Priority Introductions) =====
  {
    name: 'Morning Commute',
    cars: [
      { r: 0, c: 1, len: 2, orient: 'h', dir: 1, color: '#38BDF8' },
      { r: 1, c: 0, len: 2, orient: 'v', dir: -1, color: '#FACC15', label: 'TAXI' },
      { r: 2, c: 2, len: 2, orient: 'h', dir: 1, color: '#F43F5E' },
      { r: 1, c: 4, len: 3, orient: 'v', dir: 1, color: '#4ADE80' },
      { r: 4, c: 1, len: 2, orient: 'h', dir: -1, color: '#A855F7' },
      { r: 4, c: 3, len: 2, orient: 'v', dir: 1, color: '#FB923C' },
    ],
    walls: [
      { side: 'left', index: 0 },
      { side: 'right', index: 4 },
    ],
    peds: [],
  },
  {
    name: 'Mall Crosswalk',
    cars: [
      { r: 0, c: 0, len: 2, orient: 'h', dir: -1, color: '#38BDF8' },
      { r: 0, c: 3, len: 2, orient: 'v', dir: -1, color: '#F43F5E' },
      { r: 1, c: 1, len: 2, orient: 'h', dir: -1, color: '#FACC15', label: 'TAXI' },
      { r: 2, c: 2, len: 3, orient: 'h', dir: 1, color: '#4ADE80' },
      { r: 2, c: 0, len: 3, orient: 'v', dir: 1, color: '#FB923C' },
      { r: 3, c: 3, len: 2, orient: 'v', dir: 1, color: '#A855F7' },
      { r: 5, c: 1, len: 2, orient: 'h', dir: -1, color: '#EC4899' },
    ],
    walls: [
      { side: 'top', index: 0 },
      { side: 'right', index: 0 },
      { side: 'bottom', index: 5 },
    ],
    peds: [{ side: 'right', speed: 0.42, phase: 0.2 }],
  },
  {
    name: 'Downtown Gridlock',
    cars: [
      { r: 0, c: 1, len: 3, orient: 'h', dir: 1, color: '#F97316', label: 'BUS' },
      { r: 1, c: 1, len: 2, orient: 'v', dir: -1, color: '#38BDF8' },
      { r: 1, c: 2, len: 2, orient: 'h', dir: 1, color: '#FACC15', label: 'TAXI' },
      { r: 1, c: 4, len: 3, orient: 'v', dir: 1, color: '#1E293B', vip: 'police', label: 'POL' },
      { r: 2, c: 2, len: 2, orient: 'v', dir: 1, color: '#4ADE80' },
      { r: 3, c: 0, len: 2, orient: 'h', dir: -1, color: '#A855F7' },
      { r: 4, c: 1, len: 3, orient: 'h', dir: 1, color: '#22D3EE' },
      { r: 4, c: 5, len: 2, orient: 'v', dir: 1, color: '#EC4899' },
    ],
    walls: [
      { side: 'left', index: 0 },
      { side: 'top', index: 4 },
      { side: 'bottom', index: 2 },
    ],
    peds: [{ side: 'bottom', speed: 0.48, phase: 0.5 }],
  },
  {
    name: 'Rush Hour Squeeze',
    cars: [
      { r: 0, c: 0, len: 2, orient: 'v', dir: -1, color: '#38BDF8' },
      { r: 0, c: 2, len: 2, orient: 'h', dir: 1, color: '#FACC15', label: 'TAXI' },
      { r: 0, c: 5, len: 3, orient: 'v', dir: -1, color: '#F43F5E' },
      { r: 1, c: 1, len: 3, orient: 'h', dir: 1, color: '#4ADE80', label: 'BUS' },
      { r: 2, c: 0, len: 2, orient: 'h', dir: -1, color: '#F8FAFC', vip: 'ambulance', label: 'AMB' },
      { r: 2, c: 2, len: 2, orient: 'v', dir: 1, color: '#A855F7' },
      { r: 3, c: 3, len: 3, orient: 'h', dir: 1, color: '#EC4899' },
      { r: 4, c: 0, len: 2, orient: 'v', dir: 1, color: '#22D3EE' },
      { r: 4, c: 2, len: 2, orient: 'h', dir: 1, color: '#F59E0B' },
    ],
    walls: [
      { side: 'left', index: 1 },
      { side: 'right', index: 4 },
      { side: 'top', index: 2 },
    ],
    peds: [
      { side: 'right', speed: 0.52, phase: 0.1 },
      { side: 'top', speed: 0.44, phase: 0.6 },
    ],
  },
  {
    name: 'Airport Valet',
    cars: [
      { r: 0, c: 1, len: 2, orient: 'h', dir: -1, color: '#38BDF8' },
      { r: 0, c: 3, len: 3, orient: 'h', dir: 1, color: '#F97316', label: 'BUS' },
      { r: 1, c: 0, len: 3, orient: 'v', dir: -1, color: '#F43F5E' },
      { r: 1, c: 2, len: 2, orient: 'v', dir: -1, color: '#FACC15', label: 'TAXI' },
      { r: 1, c: 4, len: 2, orient: 'v', dir: -1, color: '#4ADE80' },
      { r: 2, c: 3, len: 2, orient: 'v', dir: 1, color: '#A855F7' },
      { r: 3, c: 1, len: 2, orient: 'h', dir: -1, color: '#F59E0B', vip: 'sports', label: 'VIP' },
      { r: 3, c: 4, len: 2, orient: 'h', dir: 1, color: '#22D3EE' },
      { r: 4, c: 0, len: 3, orient: 'h', dir: -1, color: '#84CC16' },
      { r: 5, c: 3, len: 3, orient: 'h', dir: 1, color: '#FB7185' },
    ],
    walls: [
      { side: 'top', index: 0 },
      { side: 'left', index: 3 },
      { side: 'bottom', index: 1 },
      { side: 'right', index: 2 },
    ],
    peds: [
      { side: 'top', speed: 0.54, phase: 0.2 },
      { side: 'bottom', speed: 0.5, phase: 0.7 },
    ],
  },
  {
    name: 'Stadium Exit',
    cars: [
      { r: 0, c: 0, len: 3, orient: 'h', dir: -1, color: '#38BDF8', label: 'BUS' },
      { r: 0, c: 4, len: 2, orient: 'v', dir: -1, color: '#FACC15', label: 'TAXI' },
      { r: 1, c: 1, len: 2, orient: 'v', dir: -1, color: '#F43F5E' },
      { r: 1, c: 2, len: 2, orient: 'h', dir: 1, color: '#1E293B', vip: 'police', label: 'POL' },
      { r: 2, c: 2, len: 3, orient: 'h', dir: 1, color: '#FB923C' },
      { r: 2, c: 5, len: 3, orient: 'v', dir: 1, color: '#A855F7' },
      { r: 3, c: 0, len: 3, orient: 'v', dir: 1, color: '#22D3EE' },
      { r: 3, c: 1, len: 2, orient: 'h', dir: 1, color: '#EC4899' },
      { r: 4, c: 2, len: 2, orient: 'v', dir: 1, color: '#84CC16' },
      { r: 4, c: 3, len: 2, orient: 'h', dir: 1, color: '#F59E0B' },
    ],
    walls: [
      { side: 'right', index: 1 },
      { side: 'left', index: 2 },
      { side: 'top', index: 3 },
      { side: 'bottom', index: 4 },
    ],
    peds: [
      { side: 'left', speed: 0.56, phase: 0.3 },
      { side: 'right', speed: 0.56, phase: 0.8 },
    ],
  },
  {
    name: 'Metro Crossroads',
    cars: [
      { r: 0, c: 0, len: 2, orient: 'v', dir: -1, color: '#FACC15', label: 'TAXI' },
      { r: 0, c: 1, len: 2, orient: 'h', dir: 1, color: '#38BDF8' },
      { r: 0, c: 3, len: 2, orient: 'v', dir: -1, color: '#F43F5E' },
      { r: 0, c: 4, len: 2, orient: 'h', dir: 1, color: '#4ADE80' },
      { r: 1, c: 1, len: 2, orient: 'v', dir: -1, color: '#A855F7' },
      { r: 1, c: 4, len: 2, orient: 'v', dir: 1, color: '#FB923C' },
      { r: 2, c: 2, len: 2, orient: 'h', dir: 1, color: '#F8FAFC', vip: 'ambulance', label: 'AMB' },
      { r: 3, c: 0, len: 3, orient: 'h', dir: -1, color: '#22D3EE', label: 'BUS' },
      { r: 3, c: 3, len: 3, orient: 'v', dir: 1, color: '#84CC16' },
      { r: 4, c: 1, len: 2, orient: 'v', dir: 1, color: '#F59E0B' },
      { r: 4, c: 4, len: 2, orient: 'h', dir: 1, color: '#6366F1' },
    ],
    walls: [
      { side: 'top', index: 1 },
      { side: 'right', index: 2 },
      { side: 'left', index: 4 },
      { side: 'bottom', index: 0 },
    ],
    peds: [
      { side: 'top', speed: 0.58, phase: 0.1 },
      { side: 'right', speed: 0.52, phase: 0.5 },
    ],
  },
  {
    name: 'Twin Bus Pinch',
    cars: [
      { r: 0, c: 0, len: 3, orient: 'h', dir: -1, color: '#F97316', label: 'BUS' },
      { r: 0, c: 3, len: 3, orient: 'h', dir: 1, color: '#38BDF8', label: 'BUS' },
      { r: 1, c: 0, len: 2, orient: 'v', dir: -1, color: '#FACC15', label: 'TAXI' },
      { r: 1, c: 2, len: 2, orient: 'v', dir: -1, color: '#F43F5E' },
      { r: 1, c: 4, len: 2, orient: 'v', dir: -1, color: '#4ADE80' },
      { r: 2, c: 3, len: 2, orient: 'v', dir: 1, color: '#A855F7' },
      { r: 3, c: 0, len: 2, orient: 'h', dir: -1, color: '#F59E0B', vip: 'sports', label: 'VIP' },
      { r: 3, c: 4, len: 2, orient: 'h', dir: 1, color: '#22D3EE' },
      { r: 4, c: 1, len: 2, orient: 'v', dir: 1, color: '#84CC16' },
      { r: 4, c: 2, len: 3, orient: 'h', dir: 1, color: '#FB7185' },
      { r: 5, c: 3, len: 3, orient: 'h', dir: 1, color: '#F59E0B' },
    ],
    walls: [
      { side: 'left', index: 1 },
      { side: 'right', index: 1 },
      { side: 'top', index: 2 },
      { side: 'bottom', index: 4 },
      { side: 'left', index: 4 },
    ],
    peds: [
      { side: 'left', speed: 0.6, phase: 0.25 },
      { side: 'bottom', speed: 0.58, phase: 0.75 },
    ],
  },
  {
    name: 'Skyscraper Garage',
    cars: [
      { r: 0, c: 0, len: 2, orient: 'h', dir: -1, color: '#38BDF8' },
      { r: 0, c: 2, len: 2, orient: 'v', dir: -1, color: '#F43F5E' },
      { r: 0, c: 3, len: 3, orient: 'h', dir: 1, color: '#F97316', label: 'BUS' },
      { r: 1, c: 0, len: 2, orient: 'v', dir: -1, color: '#FACC15', label: 'TAXI' },
      { r: 1, c: 3, len: 2, orient: 'h', dir: 1, color: '#4ADE80' },
      { r: 1, c: 5, len: 3, orient: 'v', dir: 1, color: '#A855F7' },
      { r: 2, c: 1, len: 2, orient: 'h', dir: -1, color: '#1E293B', vip: 'police', label: 'POL' },
      { r: 2, c: 3, len: 2, orient: 'v', dir: 1, color: '#22D3EE' },
      { r: 3, c: 0, len: 2, orient: 'h', dir: -1, color: '#84CC16' },
      { r: 4, c: 0, len: 2, orient: 'v', dir: 1, color: '#FB7185' },
      { r: 4, c: 1, len: 3, orient: 'h', dir: 1, color: '#F59E0B' },
      { r: 5, c: 3, len: 3, orient: 'h', dir: 1, color: '#6366F1' },
    ],
    walls: [
      { side: 'top', index: 0 },
      { side: 'left', index: 2 },
      { side: 'right', index: 3 },
      { side: 'bottom', index: 1 },
      { side: 'top', index: 4 },
    ],
    peds: [
      { side: 'top', speed: 0.64, phase: 0.1 },
      { side: 'right', speed: 0.6, phase: 0.5 },
      { side: 'bottom', speed: 0.58, phase: 0.8 },
    ],
  },
  {
    name: 'OMEGA RUSH HOUR',
    cars: [
      { r: 0, c: 0, len: 2, orient: 'v', dir: -1, color: '#F43F5E' },
      { r: 0, c: 1, len: 2, orient: 'h', dir: 1, color: '#38BDF8' },
      { r: 0, c: 3, len: 2, orient: 'v', dir: -1, color: '#FACC15', label: 'TAXI' },
      { r: 0, c: 4, len: 2, orient: 'h', dir: 1, color: '#4ADE80' },
      { r: 1, c: 1, len: 2, orient: 'h', dir: -1, color: '#F59E0B', vip: 'sports', label: 'VIP' },
      { r: 1, c: 4, len: 2, orient: 'v', dir: 1, color: '#A855F7' },
      { r: 2, c: 0, len: 3, orient: 'h', dir: -1, color: '#EC4899', label: 'BUS' },
      { r: 2, c: 5, len: 3, orient: 'v', dir: 1, color: '#22D3EE' },
      { r: 3, c: 1, len: 2, orient: 'v', dir: 1, color: '#84CC16' },
      { r: 3, c: 2, len: 2, orient: 'h', dir: 1, color: '#F8FAFC', vip: 'ambulance', label: 'AMB' },
      { r: 4, c: 0, len: 2, orient: 'v', dir: 1, color: '#6366F1' },
      { r: 4, c: 2, len: 3, orient: 'h', dir: 1, color: '#FB7185' },
      { r: 5, c: 1, len: 3, orient: 'h', dir: -1, color: '#14B8A6' },
    ],
    walls: [
      { side: 'left', index: 1 },
      { side: 'top', index: 2 },
      { side: 'right', index: 2 },
      { side: 'bottom', index: 3 },
      { side: 'left', index: 3 },
      { side: 'right', index: 4 },
    ],
    peds: [
      { side: 'top', speed: 0.68, phase: 0.0 },
      { side: 'right', speed: 0.65, phase: 0.35 },
      { side: 'bottom', speed: 0.65, phase: 0.7 },
    ],
  },

  // ===== LEVELS 11–20 (Golden Key & Locked Bollard Gates + VIP Convoys!) =====
  {
    name: 'Keycard Courtyard',
    cars: [
      { r: 0, c: 1, len: 2, orient: 'h', dir: 1, color: '#FACC15', hasKey: true },
      { r: 0, c: 4, len: 2, orient: 'v', dir: -1, color: '#38BDF8' },
      { r: 1, c: 0, len: 2, orient: 'v', dir: -1, color: '#F8FAFC', vip: 'ambulance', label: 'AMB' },
      { r: 2, c: 1, len: 3, orient: 'h', dir: 1, color: '#F43F5E' },
      { r: 2, c: 4, len: 2, orient: 'v', dir: 1, color: '#4ADE80' },
      { r: 3, c: 0, len: 3, orient: 'v', dir: 1, color: '#A855F7' },
      { r: 4, c: 1, len: 2, orient: 'h', dir: -1, color: '#FB923C' },
      { r: 4, c: 4, len: 2, orient: 'h', dir: 1, color: '#22D3EE' },
      { r: 5, c: 2, len: 3, orient: 'h', dir: 1, color: '#EC4899', label: 'BUS' },
    ],
    walls: [
      { side: 'left', index: 0 },
      { side: 'right', index: 4 },
    ],
    gates: [{ side: 'right', index: 2 }],
    peds: [{ side: 'bottom', speed: 0.46, phase: 0.2 }],
  },
  {
    name: 'VIP Motorcade',
    cars: [
      { r: 0, c: 0, len: 2, orient: 'h', dir: 1, color: '#1E293B', vip: 'police', label: 'POL' },
      { r: 0, c: 3, len: 2, orient: 'v', dir: -1, color: '#FACC15', hasKey: true },
      { r: 0, c: 5, len: 3, orient: 'v', dir: -1, color: '#F43F5E' },
      { r: 1, c: 0, len: 2, orient: 'v', dir: -1, color: '#38BDF8' },
      { r: 2, c: 1, len: 2, orient: 'h', dir: -1, color: '#4ADE80' },
      { r: 2, c: 3, len: 2, orient: 'h', dir: 1, color: '#F59E0B', vip: 'sports', label: 'VIP' },
      { r: 3, c: 0, len: 3, orient: 'v', dir: 1, color: '#A855F7' },
      { r: 3, c: 2, len: 2, orient: 'v', dir: 1, color: '#FB923C' },
      { r: 4, c: 3, len: 3, orient: 'h', dir: 1, color: '#22D3EE', label: 'BUS' },
      { r: 5, c: 1, len: 2, orient: 'h', dir: -1, color: '#EC4899' },
    ],
    walls: [
      { side: 'top', index: 0 },
      { side: 'left', index: 2 },
      { side: 'bottom', index: 2 },
    ],
    gates: [
      { side: 'right', index: 2 },
      { side: 'right', index: 4 },
    ],
    peds: [{ side: 'right', speed: 0.48, phase: 0.3 }],
  },
  {
    name: 'Tollbooth Tango',
    cars: [
      { r: 0, c: 1, len: 3, orient: 'h', dir: 1, color: '#F97316', label: 'BUS' },
      { r: 1, c: 0, len: 2, orient: 'v', dir: -1, color: '#38BDF8' },
      { r: 1, c: 2, len: 2, orient: 'h', dir: -1, color: '#FACC15', hasKey: true },
      { r: 1, c: 4, len: 3, orient: 'v', dir: 1, color: '#F43F5E' },
      { r: 2, c: 1, len: 2, orient: 'v', dir: 1, color: '#F8FAFC', vip: 'ambulance', label: 'AMB' },
      { r: 2, c: 2, len: 2, orient: 'v', dir: 1, color: '#4ADE80' },
      { r: 3, c: 5, len: 2, orient: 'v', dir: -1, color: '#A855F7' },
      { r: 4, c: 0, len: 3, orient: 'h', dir: -1, color: '#22D3EE' },
      { r: 5, c: 0, len: 2, orient: 'h', dir: -1, color: '#FB923C' },
      { r: 5, c: 3, len: 3, orient: 'h', dir: 1, color: '#EC4899' },
    ],
    walls: [
      { side: 'left', index: 0 },
      { side: 'top', index: 4 },
    ],
    gates: [
      { side: 'bottom', index: 1 },
      { side: 'right', index: 4 },
    ],
    peds: [
      { side: 'top', speed: 0.5, phase: 0.1 },
      { side: 'bottom', speed: 0.52, phase: 0.6 },
    ],
  },
  {
    name: 'Ambulance Alley',
    cars: [
      { r: 0, c: 0, len: 2, orient: 'h', dir: -1, color: '#38BDF8' },
      { r: 0, c: 2, len: 2, orient: 'v', dir: -1, color: '#FACC15', hasKey: true },
      { r: 0, c: 3, len: 3, orient: 'h', dir: 1, color: '#F97316', label: 'BUS' },
      { r: 1, c: 0, len: 3, orient: 'v', dir: -1, color: '#F43F5E' },
      { r: 1, c: 3, len: 2, orient: 'h', dir: 1, color: '#4ADE80' },
      { r: 1, c: 5, len: 2, orient: 'v', dir: 1, color: '#A855F7' },
      { r: 2, c: 1, len: 2, orient: 'h', dir: -1, color: '#F8FAFC', vip: 'ambulance', label: 'AMB' },
      { r: 3, c: 2, len: 2, orient: 'v', dir: 1, color: '#FB923C' },
      { r: 3, c: 3, len: 3, orient: 'h', dir: 1, color: '#22D3EE' },
      { r: 4, c: 0, len: 2, orient: 'v', dir: 1, color: '#EC4899' },
      { r: 5, c: 1, len: 3, orient: 'h', dir: 1, color: '#84CC16' },
    ],
    walls: [
      { side: 'top', index: 0 },
      { side: 'right', index: 1 },
      { side: 'left', index: 3 },
    ],
    gates: [
      { side: 'right', index: 2 },
      { side: 'bottom', index: 0 },
    ],
    peds: [
      { side: 'left', speed: 0.52, phase: 0.25 },
      { side: 'right', speed: 0.54, phase: 0.7 },
    ],
  },
  {
    name: 'Midnight Valet',
    cars: [
      { r: 0, c: 0, len: 2, orient: 'v', dir: -1, color: '#38BDF8' },
      { r: 0, c: 1, len: 3, orient: 'h', dir: 1, color: '#F43F5E', label: 'BUS' },
      { r: 0, c: 4, len: 2, orient: 'v', dir: -1, color: '#FACC15', hasKey: true },
      { r: 1, c: 1, len: 2, orient: 'v', dir: -1, color: '#4ADE80' },
      { r: 1, c: 2, len: 2, orient: 'h', dir: 1, color: '#F59E0B', vip: 'sports', label: 'VIP' },
      { r: 1, c: 5, len: 3, orient: 'v', dir: 1, color: '#A855F7' },
      { r: 2, c: 2, len: 2, orient: 'v', dir: 1, color: '#FB923C' },
      { r: 3, c: 0, len: 2, orient: 'h', dir: -1, color: '#22D3EE' },
      { r: 3, c: 3, len: 2, orient: 'h', dir: 1, color: '#EC4899' },
      { r: 4, c: 1, len: 3, orient: 'h', dir: -1, color: '#84CC16' },
      { r: 5, c: 3, len: 3, orient: 'h', dir: 1, color: '#6366F1', label: 'BUS' },
    ],
    walls: [
      { side: 'left', index: 0 },
      { side: 'top', index: 2 },
      { side: 'bottom', index: 5 },
    ],
    gates: [
      { side: 'right', index: 1 },
      { side: 'left', index: 4 },
      { side: 'right', index: 3 },
    ],
    peds: [
      { side: 'top', speed: 0.56, phase: 0.15 },
      { side: 'right', speed: 0.55, phase: 0.65 },
    ],
  },
  {
    name: 'Harbor Freight',
    cars: [
      { r: 0, c: 0, len: 3, orient: 'h', dir: -1, color: '#F97316', label: 'BUS' },
      { r: 0, c: 3, len: 3, orient: 'h', dir: 1, color: '#38BDF8', label: 'BUS' },
      { r: 1, c: 0, len: 2, orient: 'v', dir: -1, color: '#1E293B', vip: 'police', label: 'POL' },
      { r: 1, c: 2, len: 2, orient: 'v', dir: -1, color: '#FACC15', hasKey: true },
      { r: 1, c: 4, len: 2, orient: 'v', dir: -1, color: '#F43F5E' },
      { r: 2, c: 1, len: 2, orient: 'v', dir: 1, color: '#4ADE80' },
      { r: 2, c: 5, len: 3, orient: 'v', dir: 1, color: '#A855F7' },
      { r: 3, c: 2, len: 2, orient: 'h', dir: 1, color: '#FB923C' },
      { r: 4, c: 0, len: 2, orient: 'h', dir: -1, color: '#22D3EE' },
      { r: 4, c: 3, len: 2, orient: 'h', dir: 1, color: '#EC4899' },
      { r: 5, c: 1, len: 2, orient: 'h', dir: -1, color: '#84CC16' },
      { r: 5, c: 3, len: 3, orient: 'h', dir: 1, color: '#6366F1' },
    ],
    walls: [
      { side: 'left', index: 1 },
      { side: 'right', index: 1 },
      { side: 'top', index: 4 },
    ],
    gates: [
      { side: 'bottom', index: 1 },
      { side: 'right', index: 3 },
    ],
    peds: [
      { side: 'left', speed: 0.58, phase: 0.2 },
      { side: 'bottom', speed: 0.56, phase: 0.75 },
    ],
  },
  {
    name: 'Grand Plaza Lock',
    cars: [
      { r: 0, c: 0, len: 2, orient: 'v', dir: -1, color: '#F43F5E' },
      { r: 0, c: 1, len: 2, orient: 'h', dir: 1, color: '#F59E0B', vip: 'sports', label: 'VIP' },
      { r: 0, c: 3, len: 2, orient: 'v', dir: -1, color: '#FACC15', hasKey: true },
      { r: 0, c: 4, len: 2, orient: 'h', dir: 1, color: '#38BDF8' },
      { r: 1, c: 1, len: 2, orient: 'v', dir: -1, color: '#4ADE80' },
      { r: 1, c: 4, len: 2, orient: 'v', dir: 1, color: '#A855F7' },
      { r: 2, c: 2, len: 2, orient: 'h', dir: 1, color: '#F8FAFC', vip: 'ambulance', label: 'AMB' },
      { r: 3, c: 0, len: 3, orient: 'h', dir: -1, color: '#22D3EE', label: 'BUS' },
      { r: 3, c: 3, len: 2, orient: 'v', dir: 1, color: '#FB923C' },
      { r: 4, c: 1, len: 2, orient: 'v', dir: 1, color: '#EC4899' },
      { r: 4, c: 4, len: 2, orient: 'h', dir: 1, color: '#84CC16' },
      { r: 5, c: 2, len: 3, orient: 'h', dir: 1, color: '#6366F1' },
    ],
    walls: [
      { side: 'top', index: 1 },
      { side: 'left', index: 4 },
      { side: 'bottom', index: 5 },
    ],
    gates: [
      { side: 'right', index: 2 },
      { side: 'bottom', index: 3 },
      { side: 'left', index: 3 },
    ],
    peds: [
      { side: 'top', speed: 0.6, phase: 0.05 },
      { side: 'right', speed: 0.58, phase: 0.45 },
    ],
  },
  {
    name: 'Penthouse Vault',
    cars: [
      { r: 0, c: 0, len: 2, orient: 'h', dir: -1, color: '#38BDF8' },
      { r: 0, c: 2, len: 2, orient: 'v', dir: -1, color: '#FACC15', hasKey: true },
      { r: 0, c: 3, len: 3, orient: 'h', dir: 1, color: '#F97316', label: 'BUS' },
      { r: 1, c: 0, len: 2, orient: 'v', dir: -1, color: '#1E293B', vip: 'police', label: 'POL' },
      { r: 1, c: 3, len: 2, orient: 'h', dir: 1, color: '#4ADE80' },
      { r: 1, c: 5, len: 3, orient: 'v', dir: 1, color: '#A855F7' },
      { r: 2, c: 1, len: 2, orient: 'h', dir: -1, color: '#F43F5E' },
      { r: 2, c: 3, len: 2, orient: 'v', dir: 1, color: '#22D3EE' },
      { r: 3, c: 0, len: 2, orient: 'h', dir: -1, color: '#FB923C' },
      { r: 4, c: 0, len: 2, orient: 'v', dir: 1, color: '#EC4899' },
      { r: 4, c: 1, len: 3, orient: 'h', dir: 1, color: '#84CC16' },
      { r: 5, c: 3, len: 3, orient: 'h', dir: 1, color: '#6366F1', label: 'BUS' },
    ],
    walls: [
      { side: 'top', index: 0 },
      { side: 'left', index: 2 },
      { side: 'bottom', index: 1 },
    ],
    gates: [
      { side: 'right', index: 1 },
      { side: 'right', index: 3 },
      { side: 'top', index: 4 },
    ],
    peds: [
      { side: 'top', speed: 0.62, phase: 0.1 },
      { side: 'right', speed: 0.6, phase: 0.5 },
      { side: 'bottom', speed: 0.56, phase: 0.85 },
    ],
  },
  {
    name: 'Chaos Terminal',
    cars: [
      { r: 0, c: 0, len: 2, orient: 'v', dir: -1, color: '#F43F5E' },
      { r: 0, c: 1, len: 2, orient: 'h', dir: 1, color: '#38BDF8' },
      { r: 0, c: 3, len: 2, orient: 'v', dir: -1, color: '#FACC15', hasKey: true },
      { r: 0, c: 4, len: 2, orient: 'h', dir: 1, color: '#F59E0B', vip: 'sports', label: 'VIP' },
      { r: 1, c: 1, len: 2, orient: 'h', dir: -1, color: '#FB923C' },
      { r: 1, c: 4, len: 2, orient: 'v', dir: 1, color: '#A855F7' },
      { r: 2, c: 0, len: 3, orient: 'h', dir: -1, color: '#EC4899', label: 'BUS' },
      { r: 2, c: 5, len: 3, orient: 'v', dir: 1, color: '#22D3EE' },
      { r: 3, c: 1, len: 2, orient: 'v', dir: 1, color: '#84CC16' },
      { r: 3, c: 2, len: 2, orient: 'h', dir: 1, color: '#F8FAFC', vip: 'ambulance', label: 'AMB' },
      { r: 4, c: 0, len: 2, orient: 'v', dir: 1, color: '#6366F1' },
      { r: 4, c: 2, len: 3, orient: 'h', dir: 1, color: '#FB7185' },
      { r: 5, c: 1, len: 3, orient: 'h', dir: -1, color: '#14B8A6' },
    ],
    walls: [
      { side: 'left', index: 1 },
      { side: 'top', index: 2 },
      { side: 'bottom', index: 3 },
    ],
    gates: [
      { side: 'right', index: 2 },
      { side: 'left', index: 3 },
      { side: 'right', index: 4 },
    ],
    peds: [
      { side: 'top', speed: 0.65, phase: 0.0 },
      { side: 'right', speed: 0.62, phase: 0.35 },
      { side: 'bottom', speed: 0.62, phase: 0.7 },
    ],
  },
  {
    name: 'APEX GRIDLOCK',
    cars: [
      { r: 0, c: 0, len: 2, orient: 'h', dir: -1, color: '#1E293B', vip: 'police', label: 'POL' },
      { r: 0, c: 2, len: 2, orient: 'v', dir: -1, color: '#FACC15', hasKey: true },
      { r: 0, c: 3, len: 3, orient: 'h', dir: 1, color: '#F97316', label: 'BUS' },
      { r: 1, c: 0, len: 3, orient: 'v', dir: -1, color: '#F43F5E' },
      { r: 1, c: 3, len: 2, orient: 'h', dir: 1, color: '#38BDF8' },
      { r: 1, c: 5, len: 2, orient: 'v', dir: 1, color: '#4ADE80' },
      { r: 2, c: 1, len: 2, orient: 'h', dir: 1, color: '#F59E0B', vip: 'sports', label: 'VIP' },
      { r: 2, c: 4, len: 2, orient: 'v', dir: 1, color: '#A855F7' },
      { r: 3, c: 1, len: 2, orient: 'v', dir: 1, color: '#F8FAFC', vip: 'ambulance', label: 'AMB' },
      { r: 3, c: 2, len: 2, orient: 'h', dir: 1, color: '#EC4899' },
      { r: 4, c: 0, len: 2, orient: 'v', dir: 1, color: '#22D3EE' },
      { r: 4, c: 2, len: 2, orient: 'h', dir: 1, color: '#84CC16' },
      { r: 5, c: 1, len: 3, orient: 'h', dir: -1, color: '#6366F1', label: 'BUS' },
    ],
    walls: [
      { side: 'top', index: 0 },
      { side: 'left', index: 2 },
      { side: 'bottom', index: 5 },
    ],
    gates: [
      { side: 'right', index: 1 },
      { side: 'right', index: 2 },
      { side: 'right', index: 3 },
      { side: 'bottom', index: 3 },
    ],
    peds: [
      { side: 'top', speed: 0.68, phase: 0.05 },
      { side: 'right', speed: 0.66, phase: 0.4 },
      { side: 'bottom', speed: 0.64, phase: 0.75 },
    ],
  },
];

interface CarEntity extends CarSpec {
  id: number;
  x: number;
  y: number;
  w: number;
  h: number;
  status: 'parked' | 'exiting' | 'bouncing' | 'crane' | 'gone';
  vx: number;
  vy: number;
  exitDir: 1 | -1;
  bounceOriginX: number;
  bounceOriginY: number;
  bounceTimer: number;
  squashT: number; // cartoon bump squash-and-stretch impulse (0..1)
  craneLift: number;
  skidAcc: number;
}

interface SkidMark {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  alpha: number;
  w: number;
}

interface SmokePuff {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  life: number;
  maxLife: number;
  color: string;
}

interface TrafficCar {
  t: number; // 0..4 around outer perimeter loop
  speed: number;
  color: string;
  len: number;
}

interface PedEntity extends PedestrianSpec {
  pos: number; // 0..1 along side
  dir: 1 | -1;
  x: number;
  y: number;
}

interface MoveSnapshot {
  carId: number;
  prevScore: number;
  prevCombo: number;
  prevComboTimer: number;
  prevMaxCombo: number;
  prevMoves: number;
  prevGatesUnlocked: boolean;
  prevVipExited: number;
}

interface ParkingState {
  phase: GamePhase;
  levelDef: ParkingLevelDef;
  cars: CarEntity[];
  peds: PedEntity[];
  traffic: TrafficCar[];
  skids: SkidMark[];
  puffs: SmokePuff[];
  elapsed: number;
  score: number;
  hearts: number;
  maxHearts: number;
  crashes: number;
  moves: number;
  parMoves: number;
  combo: number;
  comboTimer: number;
  comboMaxTime: number;
  maxCombo: number;
  vipExited: number;
  vipTotal: number;
  gatesUnlocked: boolean;
  gateUnlockFlash: number;
  craneMode: boolean;
  undoStack: MoveSnapshot[];

  dragCarId: number | null;
  dragStartX: number;
  dragStartY: number;

  effects: EffectsManager;
  hudAcc: number;
}

function getCarBounds(spec: CarSpec) {
  const pad = 4;
  const x = LOT_X + spec.c * CELL + pad;
  const y = LOT_Y + spec.r * CELL + pad;
  const w = (spec.orient === 'h' ? spec.len * CELL : CELL) - pad * 2;
  const h = (spec.orient === 'v' ? spec.len * CELL : CELL) - pad * 2;
  return { x, y, w, h };
}

function pedCoords(side: PedEntity['side'], pos: number): { x: number; y: number } {
  const margin = 17;
  if (side === 'top') return { x: LOT_X + pos * LOT_W, y: LOT_Y - margin };
  if (side === 'bottom') return { x: LOT_X + pos * LOT_W, y: LOT_Y + LOT_H + margin };
  if (side === 'left') return { x: LOT_X - margin, y: LOT_Y + pos * LOT_H };
  return { x: LOT_X + LOT_W + margin, y: LOT_Y + pos * LOT_H };
}

function trafficCoords(t: number): { x: number; y: number; angle: number } {
  const pad = 37;
  const left = LOT_X - pad;
  const right = LOT_X + LOT_W + pad;
  const top = LOT_Y - pad;
  const bottom = LOT_Y + LOT_H + pad;
  const w = right - left;
  const h = bottom - top;
  const s = ((t % 4) + 4) % 4;
  if (s < 1) return { x: left + s * w, y: top, angle: 0 };
  if (s < 2) return { x: right, y: top + (s - 1) * h, angle: Math.PI / 2 };
  if (s < 3) return { x: right - (s - 2) * w, y: bottom, angle: Math.PI };
  return { x: left, y: bottom - (s - 3) * h, angle: -Math.PI / 2 };
}

function hitRect(x: number, y: number, r: { x: number; y: number; w: number; h: number }) {
  return x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h;
}

function shadeHex(hex: string, factor: number): string {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return hex;
  const r = Math.max(0, Math.min(255, Math.round(parseInt(clean.slice(0, 2), 16) * factor)));
  const g = Math.max(0, Math.min(255, Math.round(parseInt(clean.slice(2, 4), 16) * factor)));
  const b = Math.max(0, Math.min(255, Math.round(parseInt(clean.slice(4, 6), 16) * factor)));
  return `rgb(${r},${g},${b})`;
}

export const ParkingJam: React.FC<GameComponentProps> = ({
  level,
  soundEnabled,
  difficulty = 'normal',
  loadout,
  paused = false,
  onConsumeItem,
  onHudChange,
  onWin,
  onLose,
  restartSignal,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const pausedRef = useRef(paused);
  pausedRef.current = paused;
  const loadoutRef = useRef(loadout);
  loadoutRef.current = loadout;
  const onConsumeRef = useRef(onConsumeItem);
  onConsumeRef.current = onConsumeItem;
  const onHudRef = useRef(onHudChange);
  onHudRef.current = onHudChange;
  const onWinRef = useRef(onWin);
  onWinRef.current = onWin;
  const onLoseRef = useRef(onLose);
  onLoseRef.current = onLose;

  useEffect(() => {
    audio.setEnabled(soundEnabled);
  }, [soundEnabled]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = setupHiDpiCanvas(canvas, GAME_W, GAME_H);
    if (!ctx) return;

    const clampedLevel = Math.max(1, Math.min(MAX_LEVEL, level));
    const levelDef = PARKING_LEVELS[clampedLevel - 1];
    const rewardMult = difficultyRewardMult(difficulty as Difficulty);
    const turboLv = loadoutRef.current?.upgrades['pj-turbo'] || 0;
    const valetLv = loadoutRef.current?.upgrades['pj-par-bonus'] || 0;

    const maxHearts =
      difficulty === 'nightmare' ? 2 : difficulty === 'insane' ? 3 : difficulty === 'hard' ? 4 : 5;
    const pedSpeedMult =
      difficulty === 'nightmare' ? 1.45 : difficulty === 'insane' ? 1.25 : difficulty === 'hard' ? 1.12 : 1.0;
    const comboMaxTime = 3.2 + turboLv * 1.5;
    const gatesList = levelDef.gates ?? [];

    const cars: CarEntity[] = levelDef.cars.map((spec, idx) => {
      const b = getCarBounds(spec);
      return {
        ...spec,
        id: idx + 1,
        x: b.x,
        y: b.y,
        w: b.w,
        h: b.h,
        status: 'parked',
        vx: 0,
        vy: 0,
        exitDir: spec.dir,
        bounceOriginX: b.x,
        bounceOriginY: b.y,
        bounceTimer: 0,
        squashT: 0,
        craneLift: 0,
        skidAcc: 0,
      };
    });

    const peds: PedEntity[] = levelDef.peds.map((p) => {
      const c = pedCoords(p.side, p.phase);
      return {
        ...p,
        speed: p.speed * pedSpeedMult,
        pos: p.phase,
        dir: 1,
        x: c.x,
        y: c.y,
      };
    });

    const trafficColors = ['#60A5FA', '#F87171', '#34D399', '#FBBF24', '#CBD5E1', '#C084FC'];
    const traffic: TrafficCar[] = [
      { t: 0.15, speed: 0.24, color: trafficColors[0], len: 20 },
      { t: 1.35, speed: 0.24, color: trafficColors[1], len: 22 },
      { t: 2.55, speed: 0.24, color: trafficColors[2], len: 18 },
      { t: 3.45, speed: 0.24, color: trafficColors[3], len: 21 },
    ];

    const vipTotal = cars.filter((c) => Boolean(c.vip)).length;

    const st: ParkingState = {
      phase: 'playing',
      levelDef,
      cars,
      peds,
      traffic,
      skids: [],
      puffs: [],
      elapsed: 0,
      score: 0,
      hearts: maxHearts,
      maxHearts,
      crashes: 0,
      moves: 0,
      parMoves: cars.length,
      combo: 0,
      comboTimer: 0,
      comboMaxTime,
      maxCombo: 0,
      vipExited: 0,
      vipTotal,
      gatesUnlocked: gatesList.length === 0,
      gateUnlockFlash: 0,
      craneMode: false,
      undoStack: [],
      dragCarId: null,
      dragStartX: 0,
      dragStartY: 0,
      effects: new EffectsManager(),
      hudAcc: 0,
    };

    const remainingCars = () => st.cars.filter((c) => c.status !== 'gone').length;

    const currentStars = () => {
      if (st.crashes === 0 && st.moves <= st.parMoves) return 3;
      if (st.crashes <= 1 && st.moves <= st.parMoves + 2) return 2;
      return 1;
    };

    const spawnSmokePuffs = (x: number, y: number, count: number, color: string) => {
      for (let i = 0; i < count; i++) {
        const ang = Math.random() * Math.PI * 2;
        const spd = 25 + Math.random() * 55;
        st.puffs.push({
          x: x + (Math.random() - 0.5) * 14,
          y: y + (Math.random() - 0.5) * 14,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd - 14,
          r: 5 + Math.random() * 6,
          life: 0.45 + Math.random() * 0.25,
          maxLife: 0.7,
          color,
        });
      }
    };

    const unlockAllGates = (originX: number, originY: number) => {
      if (st.gatesUnlocked || gatesList.length === 0) return;
      st.gatesUnlocked = true;
      st.gateUnlockFlash = 1.0;
      audio.playGatePositive();
      st.effects.burst(originX, originY, 22, ['#FDE047', '#4ADE80', '#FFFFFF'], 180);
      st.effects.popup(GAME_W / 2, LOT_Y + LOT_H / 2, '🔓 GATES UNLOCKED!', '#4ADE80', 1.25);
      st.effects.addShake(5);
    };

    const syncHud = () => {
      const left = remainingCars();
      const total = st.cars.length;
      const stars = currentStars();
      const starStr = '★'.repeat(stars) + '☆'.repeat(3 - stars);
      onHudRef.current({
        phase: st.phase,
        level: clampedLevel,
        maxLevel: MAX_LEVEL,
        score: Math.round(st.score),
        coinsEarned: 0,
        progress: (total - left) / total,
        headline: `🚗 ${left}/${total} • ❤️ ${st.hearts}/${st.maxHearts} • ${starStr}`,
        badge: st.craneMode
          ? '🏗️ TAP ANY CAR TO AIRLIFT!'
          : st.combo >= 2
            ? `🔥 CHAIN ×${st.combo} COMBO!`
            : !st.gatesUnlocked
              ? '🔑 EXIT KEY CAR TO UNLOCK GATES'
              : `LVL ${clampedLevel}: ${levelDef.name}`,
      });
    };

    const checkPath = (
      car: CarEntity,
      dir: 1 | -1
    ): { clear: boolean; blockedBy: 'none' | 'car' | 'wall' | 'gate'; stopDistPx: number } => {
      if (car.orient === 'h') {
        const startC = dir === 1 ? car.c + car.len : car.c - 1;
        let steps = 0;
        for (let c = startC; c >= 0 && c < GRID_N; c += dir) {
          const hit = st.cars.find(
            (o) =>
              o.id !== car.id &&
              o.status === 'parked' &&
              (o.orient === 'h'
                ? o.r === car.r && c >= o.c && c < o.c + o.len
                : o.c === c && car.r >= o.r && car.r < o.r + o.len)
          );
          if (hit) {
            return { clear: false, blockedBy: 'car', stopDistPx: steps * CELL + 12 };
          }
          steps++;
        }
        const exitSide = dir === 1 ? 'right' : 'left';
        if (levelDef.walls.some((w) => w.side === exitSide && w.index === car.r)) {
          return { clear: false, blockedBy: 'wall', stopDistPx: steps * CELL + 10 };
        }
        if (!st.gatesUnlocked && gatesList.some((g) => g.side === exitSide && g.index === car.r)) {
          return { clear: false, blockedBy: 'gate', stopDistPx: steps * CELL + 10 };
        }
        return { clear: true, blockedBy: 'none', stopDistPx: 0 };
      } else {
        const startR = dir === 1 ? car.r + car.len : car.r - 1;
        let steps = 0;
        for (let r = startR; r >= 0 && r < GRID_N; r += dir) {
          const hit = st.cars.find(
            (o) =>
              o.id !== car.id &&
              o.status === 'parked' &&
              (o.orient === 'h'
                ? o.r === r && car.c >= o.c && car.c < o.c + o.len
                : o.c === car.c && r >= o.r && r < o.r + o.len)
          );
          if (hit) {
            return { clear: false, blockedBy: 'car', stopDistPx: steps * CELL + 12 };
          }
          steps++;
        }
        const exitSide = dir === 1 ? 'bottom' : 'top';
        if (levelDef.walls.some((w) => w.side === exitSide && w.index === car.c)) {
          return { clear: false, blockedBy: 'wall', stopDistPx: steps * CELL + 10 };
        }
        if (!st.gatesUnlocked && gatesList.some((g) => g.side === exitSide && g.index === car.c)) {
          return { clear: false, blockedBy: 'gate', stopDistPx: steps * CELL + 10 };
        }
        return { clear: true, blockedBy: 'none', stopDistPx: 0 };
      }
    };

    const launchCar = (car: CarEntity, dir: 1 | -1) => {
      if (car.status !== 'parked' || st.phase !== 'playing') return;

      if (st.craneMode) {
        const count = loadoutRef.current?.consumables['pj-crane'] || 0;
        if (count > 0) {
          onConsumeRef.current?.('pj-crane');
          st.craneMode = false;
          car.status = 'crane';
          car.craneLift = 0.01;
          st.moves++;
          audio.playPinPull();
          st.effects.burst(car.x + car.w / 2, car.y + car.h / 2, 18, ['#FACC15', '#38BDF8', '#FFFFFF'], 150);
          st.effects.popup(car.x + car.w / 2, car.y, '🏗️ AIRLIFTED!', '#FACC15', 1.1);
          if (car.hasKey) {
            unlockAllGates(car.x + car.w / 2, car.y + car.h / 2);
          }
          if (car.vip) {
            st.vipExited++;
            st.score += 180;
            audio.playCoin();
          }
          syncHud();
          return;
        }
        st.craneMode = false;
      }

      const check = checkPath(car, dir);
      const speed = 540 * (1 + turboLv * 0.28);

      if (check.clear) {
        // Save undo snapshot before clean exit!
        st.undoStack.push({
          carId: car.id,
          prevScore: st.score,
          prevCombo: st.combo,
          prevComboTimer: st.comboTimer,
          prevMaxCombo: st.maxCombo,
          prevMoves: st.moves,
          prevGatesUnlocked: st.gatesUnlocked,
          prevVipExited: st.vipExited,
        });

        st.moves++;
        car.status = 'exiting';
        car.exitDir = dir;
        car.vx = car.orient === 'h' ? dir * speed : 0;
        car.vy = car.orient === 'v' ? dir * speed : 0;
        car.skidAcc = 0;

        st.combo = Math.min(8, st.combo + 1);
        st.maxCombo = Math.max(st.maxCombo, st.combo);
        st.comboTimer = st.comboMaxTime;

        let gained = 120 * st.combo;
        if (car.vip) {
          st.vipExited++;
          gained += 200;
          audio.playJackpot();
          st.effects.burst(
            car.x + car.w / 2,
            car.y + car.h / 2,
            22,
            ['#FDE047', '#38BDF8', '#FB7185', '#FFFFFF'],
            175
          );
          st.effects.popup(
            car.x + car.w / 2,
            car.y - 16,
            car.vip === 'ambulance' ? '🚑 VIP PRIORITY! +$12' : car.vip === 'police' ? '🚓 ESCORT! +$12' : '🏎️ VIP EXIT! +$12',
            '#FDE047',
            1.15
          );
        } else {
          audio.playChainCombo(st.combo);
          st.effects.burst(
            car.x + car.w / 2,
            car.y + car.h / 2,
            10,
            [car.color, '#FDE047', '#FFFFFF'],
            120
          );
        }

        st.score += gained;

        if (car.hasKey) {
          unlockAllGates(car.x + car.w / 2, car.y + car.h / 2);
        } else if (st.combo >= 2 && !car.vip) {
          st.effects.popup(car.x + car.w / 2, car.y - 8, `CHAIN ×${st.combo}!`, '#FDE047', 1.08);
        }
      } else {
        // Crash, squash-and-stretch, angry smoke puffs & horn!
        st.moves++;
        car.status = 'bouncing';
        car.exitDir = dir;
        car.bounceOriginX = car.x;
        car.bounceOriginY = car.y;
        car.bounceTimer = 0.28;
        car.squashT = 1.0;
        const nudge = Math.min(20, check.stopDistPx);
        car.x += car.orient === 'h' ? dir * nudge : 0;
        car.y += car.orient === 'v' ? dir * nudge : 0;
        st.crashes++;
        st.combo = 0;
        st.comboTimer = 0;
        st.hearts = Math.max(0, st.hearts - 1);
        audio.playHonk();
        st.effects.addShake(8);
        const cx = car.x + car.w / 2;
        const cy = car.y + car.h / 2;
        st.effects.burst(cx, cy, 12, ['#FB7185', '#FACC15', '#FFFFFF'], 130);
        spawnSmokePuffs(cx, cy, 6, '#94A3B8');
        const msg =
          check.blockedBy === 'gate'
            ? '🔒 NEED KEY!'
            : check.blockedBy === 'wall'
              ? '🚧 BOLLARD!'
              : '💥 HONK!';
        st.effects.popup(cx, car.y - 10, msg, check.blockedBy === 'gate' ? '#FBBF24' : '#FB7185', 1.08);
        if (st.hearts <= 0) {
          st.phase = 'lost';
          audio.playLose();
          onLoseRef.current(
            check.blockedBy === 'gate'
              ? 'Exit the Golden Key car first to unlock the glowing gates!'
              : 'Too many fender-benders! Clear outer vehicles first (swipe to reverse!).'
          );
        }
      }
      syncHud();
    };

    const undoLastMove = () => {
      if (st.phase !== 'playing' || st.undoStack.length === 0) return;
      const snap = st.undoStack.pop()!;
      const car = st.cars.find((c) => c.id === snap.carId);
      if (!car) return;
      const b = getCarBounds(car);
      car.x = b.x;
      car.y = b.y;
      car.vx = 0;
      car.vy = 0;
      car.status = 'parked';
      car.squashT = 0.55;
      car.craneLift = 0;
      st.score = snap.prevScore;
      st.combo = snap.prevCombo;
      st.comboTimer = snap.prevComboTimer;
      st.maxCombo = snap.prevMaxCombo;
      st.moves = snap.prevMoves;
      st.gatesUnlocked = snap.prevGatesUnlocked;
      st.vipExited = snap.prevVipExited;
      st.craneMode = false;
      audio.playPinPull();
      st.effects.burst(b.x + b.w / 2, b.y + b.h / 2, 10, ['#38BDF8', '#FFFFFF'], 90);
      st.effects.popup(b.x + b.w / 2, b.y - 6, '↩ UNDONE', '#38BDF8', 0.95);
      syncHud();
    };

    const resetBoard = () => {
      st.cars.forEach((car, idx) => {
        const spec = levelDef.cars[idx];
        const b = getCarBounds(spec);
        car.x = b.x;
        car.y = b.y;
        car.status = 'parked';
        car.vx = 0;
        car.vy = 0;
        car.craneLift = 0;
        car.squashT = 0;
      });
      st.combo = 0;
      st.comboTimer = 0;
      st.hearts = maxHearts;
      st.crashes = 0;
      st.moves = 0;
      st.vipExited = 0;
      st.gatesUnlocked = gatesList.length === 0;
      st.gateUnlockFlash = 0;
      st.craneMode = false;
      st.undoStack = [];
      st.skids = [];
      st.puffs = [];
      audio.playPinPull();
      syncHud();
    };

    syncHud();

    const onPointerDown = (e: PointerEvent) => {
      if (pausedRef.current || st.phase !== 'playing') return;
      audio.unlock();
      const pt = clientToLogical(canvas, e.clientX, e.clientY, GAME_W, GAME_H);

      if (hitRect(pt.x, pt.y, CRANE_BTN)) {
        const count = loadoutRef.current?.consumables['pj-crane'] || 0;
        if (count <= 0) {
          st.effects.popup(GAME_W / 2, 625, 'BUY SKY CRANES IN SHOP!', '#FB7185', 0.95);
          audio.playGateNegative();
          return;
        }
        st.craneMode = !st.craneMode;
        audio.playPop(true);
        syncHud();
        return;
      }

      if (hitRect(pt.x, pt.y, UNDO_BTN)) {
        undoLastMove();
        return;
      }

      if (hitRect(pt.x, pt.y, RESET_BTN)) {
        resetBoard();
        return;
      }

      const car = st.cars.find(
        (c) => c.status === 'parked' && pt.x >= c.x && pt.x <= c.x + c.w && pt.y >= c.y && pt.y <= c.y + c.h
      );
      if (car) {
        if (st.craneMode) {
          launchCar(car, car.dir);
          return;
        }
        st.dragCarId = car.id;
        st.dragStartX = pt.x;
        st.dragStartY = pt.y;
      }
    };

    const onPointerUp = (e: PointerEvent) => {
      if (pausedRef.current || st.dragCarId === null) return;
      const car = st.cars.find((c) => c.id === st.dragCarId);
      st.dragCarId = null;
      if (!car || car.status !== 'parked') return;
      const pt = clientToLogical(canvas, e.clientX, e.clientY, GAME_W, GAME_H);
      const dx = pt.x - st.dragStartX;
      const dy = pt.y - st.dragStartY;

      let chosenDir: 1 | -1 = car.dir;
      if (car.orient === 'h' && Math.abs(dx) > 14) {
        chosenDir = dx > 0 ? 1 : -1;
      } else if (car.orient === 'v' && Math.abs(dy) > 14) {
        chosenDir = dy > 0 ? 1 : -1;
      }
      launchCar(car, chosenDir);
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (pausedRef.current || st.phase !== 'playing') return;
      if (e.key === 'z' || e.key === 'Z') {
        undoLastMove();
      } else if (e.key === 'r' || e.key === 'R') {
        resetBoard();
      }
    };

    canvas.addEventListener('pointerdown', onPointerDown);
    canvas.addEventListener('pointerup', onPointerUp);
    window.addEventListener('keydown', onKeyDown);
    canvas.addEventListener('pointercancel', () => {
      st.dragCarId = null;
    });

    let rafId = 0;
    let lastTs = performance.now();

    const step = (ts: number) => {
      const dt = Math.min(0.05, Math.max(0.001, (ts - lastTs) / 1000));
      lastTs = ts;

      if (!pausedRef.current && st.phase === 'playing') {
        st.elapsed += dt;
        if (st.comboTimer > 0) {
          st.comboTimer -= dt;
          if (st.comboTimer <= 0) {
            st.combo = 0;
            st.comboTimer = 0;
          }
        }
        if (st.gateUnlockFlash > 0) {
          st.gateUnlockFlash = Math.max(0, st.gateUnlockFlash - dt * 1.4);
        }

        // Update moving perimeter avenue traffic
        for (const tr of st.traffic) {
          tr.t = (tr.t + tr.speed * dt) % 4;
        }

        // Fade tire skid marks
        for (let i = st.skids.length - 1; i >= 0; i--) {
          st.skids[i].alpha -= dt * 0.45;
          if (st.skids[i].alpha <= 0) st.skids.splice(i, 1);
        }

        // Update angry smoke puffs
        for (let i = st.puffs.length - 1; i >= 0; i--) {
          const p = st.puffs[i];
          p.x += p.vx * dt;
          p.y += p.vy * dt;
          p.r += dt * 10;
          p.life -= dt;
          if (p.life <= 0) st.puffs.splice(i, 1);
        }

        // Update pedestrians patrolling perimeter crosswalks
        for (const p of st.peds) {
          p.pos += p.dir * p.speed * dt;
          if (p.pos >= 0.94) {
            p.pos = 0.94;
            p.dir = -1;
          } else if (p.pos <= 0.06) {
            p.pos = 0.06;
            p.dir = 1;
          }
          const c = pedCoords(p.side, p.pos);
          p.x = c.x;
          p.y = c.y;
        }

        // Update cars
        for (const car of st.cars) {
          if (car.squashT > 0) {
            car.squashT = Math.max(0, car.squashT - dt * 3.6);
          }

          if (car.status === 'bouncing') {
            car.bounceTimer -= dt;
            car.x += (car.bounceOriginX - car.x) * Math.min(1, dt * 16);
            car.y += (car.bounceOriginY - car.y) * Math.min(1, dt * 16);
            if (car.bounceTimer <= 0) {
              car.x = car.bounceOriginX;
              car.y = car.bounceOriginY;
              car.status = 'parked';
            }
          } else if (car.status === 'crane') {
            car.craneLift += dt * 2.2;
            car.y -= dt * 260;
            if (car.craneLift >= 1) {
              car.status = 'gone';
              st.score += 100;
            }
          } else if (car.status === 'exiting') {
            const px = car.x;
            const py = car.y;
            car.x += car.vx * dt;
            car.y += car.vy * dt;

            // Leave dual tire skid marks on launch
            car.skidAcc += dt;
            if (car.skidAcc >= 0.018 && st.skids.length < 180) {
              car.skidAcc = 0;
              if (car.orient === 'h') {
                st.skids.push(
                  { x1: px + car.w / 2, y1: py + 8, x2: car.x + car.w / 2, y2: car.y + 8, alpha: 0.42, w: 3 },
                  { x1: px + car.w / 2, y1: py + car.h - 8, x2: car.x + car.w / 2, y2: car.y + car.h - 8, alpha: 0.42, w: 3 }
                );
              } else {
                st.skids.push(
                  { x1: px + 8, y1: py + car.h / 2, x2: car.x + 8, y2: car.y + car.h / 2, alpha: 0.42, w: 3 },
                  { x1: px + car.w - 8, y1: py + car.h / 2, x2: car.x + car.w - 8, y2: car.y + car.h / 2, alpha: 0.42, w: 3 }
                );
              }
            }

            // Pedestrian crosswalk safety check
            for (const p of st.peds) {
              const cx = car.x + car.w / 2;
              const cy = car.y + car.h / 2;
              const hitX = Math.abs(p.x - cx) < car.w / 2 + 9;
              const hitY = Math.abs(p.y - cy) < car.h / 2 + 9;
              if (hitX && hitY) {
                car.status = 'bouncing';
                car.vx = 0;
                car.vy = 0;
                const b = getCarBounds(car);
                car.bounceOriginX = b.x;
                car.bounceOriginY = b.y;
                car.bounceTimer = 0.38;
                car.squashT = 1.0;
                st.crashes++;
                st.combo = 0;
                st.comboTimer = 0;
                st.hearts = Math.max(0, st.hearts - 1);
                if (st.undoStack.length > 0 && st.undoStack[st.undoStack.length - 1].carId === car.id) {
                  st.undoStack.pop();
                }
                audio.playHonk();
                st.effects.addShake(9);
                spawnSmokePuffs(p.x, p.y, 7, '#FDE047');
                st.effects.popup(p.x, p.y - 18, '🚶 WATCH OUT! -1 ❤️', '#FB7185', 1.1);
                if (st.hearts <= 0) {
                  st.phase = 'lost';
                  audio.playLose();
                  onLoseRef.current('Time your launch around crossing pedestrians!');
                }
                break;
              }
            }

            if (
              car.status === 'exiting' &&
              (car.x < -120 || car.x > GAME_W + 120 || car.y < -120 || car.y > GAME_H + 120)
            ) {
              car.status = 'gone';
              syncHud();
            }
          }
        }

        // Check victory!
        if (st.phase === 'playing' && remainingCars() === 0) {
          st.phase = 'won';
          audio.playWin();
          const stars = currentStars();
          const starBonus = stars === 3 ? 45 : stars === 2 ? 20 : 0;
          const vipBonus = st.vipExited * 12;
          const perfectBonus = st.crashes === 0 ? Math.round(55 * (1 + valetLv * 0.35)) : 0;
          const comboBonus = st.maxCombo * 12;
          const coins = Math.round(
            (85 + clampedLevel * 22 + perfectBonus + comboBonus + vipBonus + starBonus) * rewardMult
          );
          st.score += perfectBonus * 10 + starBonus * 8;
          if (stars === 3) {
            st.effects.popup(GAME_W / 2, 152, '★★★ 3-STAR VALET MASTER!', '#FDE047', 1.2);
          } else if (st.crashes === 0) {
            st.effects.popup(GAME_W / 2, 152, '✨ ZERO-CRASH PERFECT!', '#FDE047', 1.18);
          }
          onWinRef.current(coins, Math.round(st.score));
          syncHud();
        }

        st.effects.update(dt);
        st.hudAcc += dt;
        if (st.hudAcc >= 0.16) {
          st.hudAcc = 0;
          syncHud();
        }
      }

      // ===== RENDER =====
      ctx.save();
      const sh = st.effects.getShakeOffset();
      ctx.translate(sh.x, sh.y);

      // Urban Asphalt & Night/Dusk City Gradient
      const bg = ctx.createLinearGradient(0, 0, 0, GAME_H);
      bg.addColorStop(0, '#0B1220');
      bg.addColorStop(0.5, '#131E32');
      bg.addColorStop(1, '#0F172A');
      ctx.fillStyle = bg;
      ctx.fillRect(-10, -10, GAME_W + 20, GAME_H + 20);

      // Corner City Hedges / Trees for lush top-down diorama atmosphere
      const trees = [
        [24, 152],
        [396, 152],
        [24, 536],
        [396, 536],
        [28, 608],
        [392, 608],
      ];
      for (const [tx, ty] of trees) {
        ctx.fillStyle = 'rgba(0,0,0,0.32)';
        ctx.beginPath();
        ctx.arc(tx + 2, ty + 4, 13, 0, Math.PI * 2);
        ctx.fill();
        const tg = ctx.createRadialGradient(tx - 3, ty - 3, 2, tx, ty, 13);
        tg.addColorStop(0, '#4ADE80');
        tg.addColorStop(1, '#166534');
        ctx.fillStyle = tg;
        ctx.beginPath();
        ctx.arc(tx, ty, 12, 0, Math.PI * 2);
        ctx.fill();
      }

      // Outer Perimeter Highway Ring
      ctx.fillStyle = '#293548';
      ctx.strokeStyle = '#475569';
      ctx.lineWidth = 2;
      roundRectPath(ctx, LOT_X - 46, LOT_Y - 46, LOT_W + 92, LOT_H + 92, 26);
      ctx.fill();
      ctx.stroke();

      // Dashed yellow highway divider line separating inner crosswalk from outer traffic lane
      ctx.save();
      ctx.strokeStyle = 'rgba(250, 204, 21, 0.52)';
      ctx.lineWidth = 2.2;
      ctx.setLineDash([10, 10]);
      roundRectPath(ctx, LOT_X - 27, LOT_Y - 27, LOT_W + 54, LOT_H + 54, 16);
      ctx.stroke();
      ctx.restore();

      // Moving Perimeter Avenue Traffic (purely atmospheric outer ring)
      for (const tr of st.traffic) {
        const pos = trafficCoords(tr.t);
        ctx.save();
        ctx.translate(pos.x, pos.y);
        ctx.rotate(pos.angle);
        ctx.fillStyle = 'rgba(0,0,0,0.3)';
        roundRectPath(ctx, -tr.len / 2 + 1, -5 + 2, tr.len, 10, 3);
        ctx.fill();
        ctx.fillStyle = tr.color;
        roundRectPath(ctx, -tr.len / 2, -5, tr.len, 10, 3);
        ctx.fill();
        ctx.fillStyle = 'rgba(15,23,42,0.55)';
        ctx.fillRect(-3, -3.5, 6, 7);
        // Tiny headlights + taillights
        ctx.fillStyle = '#FEF08A';
        ctx.fillRect(tr.len / 2 - 2, -4, 2, 2.5);
        ctx.fillRect(tr.len / 2 - 2, 1.5, 2, 2.5);
        ctx.fillStyle = '#F87171';
        ctx.fillRect(-tr.len / 2, -4, 2, 2.5);
        ctx.fillRect(-tr.len / 2, 1.5, 2, 2.5);
        ctx.restore();
      }

      // Parking Lot Concrete Slab
      ctx.fillStyle = '#1E293B';
      ctx.strokeStyle = '#64748B';
      ctx.lineWidth = 3;
      roundRectPath(ctx, LOT_X, LOT_Y, LOT_W, LOT_H, 10);
      ctx.fill();
      ctx.stroke();

      // Subtle checkerboard asphalt bays
      for (let r = 0; r < GRID_N; r++) {
        for (let c = 0; c < GRID_N; c++) {
          if ((r + c) % 2 === 0) {
            ctx.fillStyle = 'rgba(255,255,255,0.025)';
            ctx.fillRect(LOT_X + c * CELL, LOT_Y + r * CELL, CELL, CELL);
          }
        }
      }

      // Parking stall markings
      ctx.strokeStyle = 'rgba(226, 232, 240, 0.16)';
      ctx.lineWidth = 1.5;
      for (let i = 1; i < GRID_N; i++) {
        ctx.beginPath();
        ctx.moveTo(LOT_X + i * CELL, LOT_Y + 4);
        ctx.lineTo(LOT_X + i * CELL, LOT_Y + LOT_H - 4);
        ctx.moveTo(LOT_X + 4, LOT_Y + i * CELL);
        ctx.lineTo(LOT_X + LOT_W - 4, LOT_Y + i * CELL);
        ctx.stroke();
      }

      // Fading Tire Skid Marks
      for (const sk of st.skids) {
        ctx.save();
        ctx.strokeStyle = `rgba(15, 23, 42, ${sk.alpha})`;
        ctx.lineWidth = sk.w;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(sk.x1, sk.y1);
        ctx.lineTo(sk.x2, sk.y2);
        ctx.stroke();
        ctx.restore();
      }

      // Concrete Bollard Walls
      for (const w of levelDef.walls) {
        ctx.save();
        ctx.fillStyle = '#EF4444';
        ctx.strokeStyle = '#FEF08A';
        ctx.lineWidth = 2;
        if (w.side === 'top') {
          roundRectPath(ctx, LOT_X + w.index * CELL + 4, LOT_Y - 8, CELL - 8, 10, 4);
        } else if (w.side === 'bottom') {
          roundRectPath(ctx, LOT_X + w.index * CELL + 4, LOT_Y + LOT_H - 2, CELL - 8, 10, 4);
        } else if (w.side === 'left') {
          roundRectPath(ctx, LOT_X - 8, LOT_Y + w.index * CELL + 4, 10, CELL - 8, 4);
        } else {
          roundRectPath(ctx, LOT_X + LOT_W - 2, LOT_Y + w.index * CELL + 4, 10, CELL - 8, 4);
        }
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }

      // Key-Locked Glowing Bollard Gates
      const pulse = 0.5 + 0.5 * Math.sin(st.elapsed * 6.5);
      for (const g of gatesList) {
        ctx.save();
        const isHoriz = g.side === 'top' || g.side === 'bottom';
        const gx =
          g.side === 'left'
            ? LOT_X - 8
            : g.side === 'right'
              ? LOT_X + LOT_W - 2
              : LOT_X + g.index * CELL + 4;
        const gy =
          g.side === 'top'
            ? LOT_Y - 8
            : g.side === 'bottom'
              ? LOT_Y + LOT_H - 2
              : LOT_Y + g.index * CELL + 4;
        const gw = isHoriz ? CELL - 8 : 10;
        const gh = isHoriz ? 10 : CELL - 8;

        if (st.gatesUnlocked) {
          // Retracted emerald open gate indicator
          ctx.fillStyle = 'rgba(74, 222, 128, 0.35)';
          ctx.strokeStyle = '#4ADE80';
          ctx.lineWidth = 1.5;
          roundRectPath(ctx, gx, gy, gw, gh, 4);
          ctx.fill();
          ctx.stroke();
          drawOutlinedText(ctx, '✓', gx + gw / 2, gy + gh / 2 + 1, 10, '#4ADE80', '#052E16', 2);
        } else {
          // Glowing locked golden laser barrier
          ctx.shadowColor = '#F59E0B';
          ctx.shadowBlur = 8 + pulse * 8;
          ctx.fillStyle = pulse > 0.5 ? '#FBBF24' : '#D97706';
          ctx.strokeStyle = '#FEF9C3';
          ctx.lineWidth = 2;
          roundRectPath(ctx, gx, gy, gw, gh, 4);
          ctx.fill();
          ctx.stroke();
          ctx.shadowBlur = 0;
          drawOutlinedText(ctx, '🔒', gx + gw / 2, gy + gh / 2 + 1, 11, '#FFFFFF', '#451A03', 2);
        }
        ctx.restore();
      }

      // Flash glow ring around lot when gates unlock
      if (st.gateUnlockFlash > 0) {
        ctx.save();
        ctx.strokeStyle = `rgba(74, 222, 128, ${st.gateUnlockFlash})`;
        ctx.lineWidth = 6 * st.gateUnlockFlash;
        roundRectPath(ctx, LOT_X - 4, LOT_Y - 4, LOT_W + 8, LOT_H + 8, 12);
        ctx.stroke();
        ctx.restore();
      }

      // ===== JUICY BEVELED CARS =====
      for (const car of st.cars) {
        if (car.status === 'gone') continue;
        ctx.save();

        if (car.status === 'crane') {
          ctx.globalAlpha = Math.max(0.15, 1 - car.craneLift * 0.85);
          ctx.strokeStyle = '#FACC15';
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.moveTo(car.x + car.w / 2, 0);
          ctx.lineTo(car.x + car.w / 2, car.y + car.h / 2);
          ctx.stroke();
        }

        const cx = car.x + car.w / 2;
        const cy = car.y + car.h / 2;

        // Cartoon bump squash-and-stretch
        if (car.squashT > 0) {
          const wobble = Math.sin(car.squashT * Math.PI * 3) * 0.14 * car.squashT;
          const sx = car.orient === 'h' ? 1 - wobble : 1 + wobble;
          const sy = car.orient === 'v' ? 1 - wobble : 1 + wobble;
          ctx.translate(cx, cy);
          ctx.scale(sx, sy);
          ctx.translate(-cx, -cy);
        }

        // Drop shadow
        ctx.fillStyle = 'rgba(0,0,0,0.42)';
        roundRectPath(ctx, car.x + 2, car.y + 5, car.w, car.h, 11);
        ctx.fill();

        // Key car pulsing golden aura
        if (car.hasKey && car.status === 'parked') {
          ctx.save();
          ctx.shadowColor = '#FDE047';
          ctx.shadowBlur = 10 + pulse * 8;
          ctx.strokeStyle = '#FEF08A';
          ctx.lineWidth = 2.5;
          roundRectPath(ctx, car.x - 1, car.y - 1, car.w + 2, car.h + 2, 12);
          ctx.stroke();
          ctx.restore();
        }

        // Body metallic gradient
        const grad = ctx.createLinearGradient(car.x, car.y, car.x, car.y + car.h);
        grad.addColorStop(0, shadeHex(car.color, 1.18));
        grad.addColorStop(0.55, car.color);
        grad.addColorStop(1, shadeHex(car.color, 0.62));
        ctx.fillStyle = grad;
        ctx.strokeStyle = st.craneMode
          ? '#FDE047'
          : car.vip
            ? '#FEF08A'
            : car.hasKey
              ? '#FFFFFF'
              : 'rgba(255,255,255,0.68)';
        ctx.lineWidth = st.craneMode ? 3 : car.vip || car.hasKey ? 2.6 : 1.8;
        roundRectPath(ctx, car.x, car.y, car.w, car.h, 11);
        ctx.fill();
        ctx.stroke();

        // Top bevel specular highlight rim
        ctx.fillStyle = 'rgba(255,255,255,0.22)';
        roundRectPath(ctx, car.x + 5, car.y + 2.5, car.w - 10, 4.5, 2.5);
        ctx.fill();

        // Side mirrors
        ctx.fillStyle = shadeHex(car.color, 0.85);
        if (car.orient === 'h') {
          const mx = car.dir === 1 ? car.x + car.w - 22 : car.x + 17;
          ctx.fillRect(mx, car.y - 2, 5, 3);
          ctx.fillRect(mx, car.y + car.h - 1, 5, 3);
        } else {
          const my = car.dir === 1 ? car.y + car.h - 22 : car.y + 17;
          ctx.fillRect(car.x - 2, my, 3, 5);
          ctx.fillRect(car.x + car.w - 1, my, 3, 5);
        }

        // VIP Special Liveries
        if (car.vip === 'sports') {
          ctx.fillStyle = 'rgba(15, 23, 42, 0.65)';
          if (car.orient === 'h') {
            ctx.fillRect(car.x + 6, car.y + car.h / 2 - 4, car.w - 12, 3);
            ctx.fillRect(car.x + 6, car.y + car.h / 2 + 1, car.w - 12, 3);
          } else {
            ctx.fillRect(car.x + car.w / 2 - 4, car.y + 6, 3, car.h - 12);
            ctx.fillRect(car.x + car.w / 2 + 1, car.y + 6, 3, car.h - 12);
          }
        }

        // Tinted Windshield & Beveled Roof
        ctx.fillStyle = 'rgba(15, 23, 42, 0.58)';
        if (car.orient === 'h') {
          roundRectPath(ctx, car.x + 13, car.y + 7, car.w - 26, car.h - 14, 6);
        } else {
          roundRectPath(ctx, car.x + 7, car.y + 13, car.w - 14, car.h - 26, 6);
        }
        ctx.fill();

        // Roof gloss center panel
        ctx.fillStyle =
          car.vip === 'ambulance'
            ? '#FFFFFF'
            : car.vip === 'police'
              ? '#F8FAFC'
              : shadeHex(car.color, 1.1);
        if (car.orient === 'h') {
          roundRectPath(ctx, car.x + 20, car.y + 9, car.w - 40, car.h - 18, 4);
        } else {
          roundRectPath(ctx, car.x + 9, car.y + 20, car.w - 18, car.h - 40, 4);
        }
        ctx.fill();

        // Flashing Emergency Lightbar for Ambulance & Police VIPs
        if (car.vip === 'ambulance' || car.vip === 'police') {
          const flash = Math.floor(st.elapsed * 8) % 2 === 0;
          const c1 = flash ? '#EF4444' : '#3B82F6';
          const c2 = flash ? '#3B82F6' : '#EF4444';
          if (car.orient === 'h') {
            ctx.fillStyle = c1;
            ctx.fillRect(cx - 4, car.y + 10, 6, 10);
            ctx.fillStyle = c2;
            ctx.fillRect(cx - 4, car.y + car.h - 20, 6, 10);
          } else {
            ctx.fillStyle = c1;
            ctx.fillRect(car.x + 10, cy - 4, 10, 6);
            ctx.fillStyle = c2;
            ctx.fillRect(car.x + car.w - 20, cy - 4, 10, 6);
          }
        }

        // Headlights (facing dir) & Ruby Brake/Taillights (rear)
        if (car.orient === 'h') {
          const hx = car.dir === 1 ? car.x + car.w - 5 : car.x + 1;
          const tx = car.dir === 1 ? car.x + 1 : car.x + car.w - 5;
          ctx.fillStyle = '#FEF08A';
          ctx.fillRect(hx, car.y + 7, 4, 8);
          ctx.fillRect(hx, car.y + car.h - 15, 4, 8);
          ctx.fillStyle = '#EF4444';
          ctx.fillRect(tx, car.y + 7, 4, 8);
          ctx.fillRect(tx, car.y + car.h - 15, 4, 8);
        } else {
          const hy = car.dir === 1 ? car.y + car.h - 5 : car.y + 1;
          const ty = car.dir === 1 ? car.y + 1 : car.y + car.h - 5;
          ctx.fillStyle = '#FEF08A';
          ctx.fillRect(car.x + 7, hy, 8, 4);
          ctx.fillRect(car.x + car.w - 15, hy, 8, 4);
          ctx.fillStyle = '#EF4444';
          ctx.fillRect(car.x + 7, ty, 8, 4);
          ctx.fillRect(car.x + car.w - 15, ty, 8, 4);
        }

        // Roof Arrow / Key / VIP Badge
        const arrow =
          car.orient === 'h' ? (car.dir === 1 ? '▶' : '◀') : car.dir === 1 ? '▼' : '▲';
        const badgeText = car.hasKey
          ? `🔑 ${arrow}`
          : car.label
            ? `${car.label} ${arrow}`
            : arrow;
        drawOutlinedText(
          ctx,
          badgeText,
          cx,
          cy + 1,
          car.hasKey ? 12 : car.label ? 9.5 : 13.5,
          car.hasKey ? '#FEF08A' : '#FFFFFF',
          '#0F172A',
          2.8
        );

        ctx.restore();
      }

      // Angry Smoke Puffs
      for (const p of st.puffs) {
        const a = Math.max(0, p.life / p.maxLife);
        ctx.save();
        ctx.fillStyle = p.color;
        ctx.globalAlpha = a * 0.65;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // Crossing Pedestrians
      for (const p of st.peds) {
        ctx.save();
        ctx.fillStyle = 'rgba(250, 204, 21, 0.25)';
        ctx.beginPath();
        ctx.arc(p.x, p.y, 14, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#FDE047';
        ctx.strokeStyle = '#0F172A';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(p.x, p.y, 8.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        drawOutlinedText(ctx, '🚶', p.x, p.y + 1, 11, '#FFFFFF', '#0F172A', 2);
        ctx.restore();
      }

      // ===== TOP HUD (STRICTLY BELOW y=38px!) =====
      ctx.save();
      drawGlossyPill(ctx, 12, 44, GAME_W - 24, 42, 14, '#1E293B', '#0F172A', 'rgba(255,255,255,0.22)');
      const heartsStr = '❤️'.repeat(st.hearts) + '🖤'.repeat(Math.max(0, st.maxHearts - st.hearts));
      const stars = currentStars();
      const starStr = '★'.repeat(stars) + '☆'.repeat(3 - stars);
      drawOutlinedText(
        ctx,
        `${heartsStr}  •  🚗 ${remainingCars()}  •  M ${st.moves}/${st.parMoves}  •  ${starStr}`,
        GAME_W / 2,
        65,
        12,
        '#FFFFFF',
        '#0F172A',
        3.2
      );

      // Sub-HUD: Combo Chain Meter OR Key/Level hint
      if (st.combo >= 2) {
        const bw = 204;
        const bx = (GAME_W - bw) / 2;
        drawGlossyPill(ctx, bx, 92, bw, 28, 12, '#F59E0B', '#B45309', '#FEF08A');
        const ratio = Math.max(0, Math.min(1, st.comboTimer / st.comboMaxTime));
        ctx.fillStyle = 'rgba(255,255,255,0.3)';
        roundRectPath(ctx, bx + 10, 114, (bw - 20) * ratio, 3.5, 2);
        ctx.fill();
        drawOutlinedText(ctx, `🔥 CHAIN ×${st.combo} COMBO!`, GAME_W / 2, 104, 12.5, '#FFFFFF', '#451A03', 3);
      } else if (!st.gatesUnlocked) {
        drawGlossyPill(ctx, 84, 92, GAME_W - 168, 26, 12, '#92400E', '#451A03', '#FDE047');
        drawOutlinedText(ctx, '🔑 Exit Key Car to unlock 🔒 gates!', GAME_W / 2, 105, 11, '#FEF08A', '#451A03', 2.5);
      } else {
        drawOutlinedText(
          ctx,
          `LVL ${clampedLevel}/${MAX_LEVEL}: ${levelDef.name} • Tap to drive • Swipe to reverse`,
          GAME_W / 2,
          106,
          10.5,
          '#94A3B8',
          '#0F172A',
          2.5
        );
      }
      ctx.restore();

      // Compact City Status Legend between highway ring & bottom buttons
      const legendParts: string[] = [];
      if (gatesList.length > 0) {
        legendParts.push(st.gatesUnlocked ? '🔓 GATES OPEN' : `🔒 ${gatesList.length} LOCKED`);
      }
      if (st.vipTotal > 0) {
        legendParts.push(`🚨 VIP ${st.vipExited}/${st.vipTotal}`);
      }
      if (legendParts.length > 0) {
        drawGlossyPill(ctx, 108, 592, GAME_W - 216, 30, 12, 'rgba(30,41,59,0.9)', 'rgba(15,23,42,0.9)', 'rgba(255,255,255,0.2)');
        drawOutlinedText(ctx, legendParts.join('   •   '), GAME_W / 2, 607, 11, '#FDE047', '#0F172A', 2.6);
      }

      // ===== BOTTOM CONTROLS: CRANE / UNDO [Z] / RESET =====
      const craneCount = loadoutRef.current?.consumables['pj-crane'] || 0;
      drawGlossyPill(
        ctx,
        CRANE_BTN.x,
        CRANE_BTN.y,
        CRANE_BTN.w,
        CRANE_BTN.h,
        14,
        st.craneMode ? '#FACC15' : craneCount > 0 ? '#38BDF8' : '#334155',
        st.craneMode ? '#CA8A04' : craneCount > 0 ? '#0284C7' : '#1E293B',
        st.craneMode ? '#FFFFFF' : 'rgba(255,255,255,0.3)'
      );
      drawOutlinedText(
        ctx,
        st.craneMode ? '🏗️ TAP CAR!' : `🏗️ CRANE (${craneCount})`,
        CRANE_BTN.x + CRANE_BTN.w / 2,
        CRANE_BTN.y + CRANE_BTN.h / 2 + 1,
        12.5,
        st.craneMode ? '#1E1B4B' : '#FFFFFF',
        st.craneMode ? '#FEF08A' : '#0F172A',
        3
      );

      const canUndo = st.undoStack.length > 0;
      drawGlossyPill(
        ctx,
        UNDO_BTN.x,
        UNDO_BTN.y,
        UNDO_BTN.w,
        UNDO_BTN.h,
        14,
        canUndo ? '#A855F7' : '#334155',
        canUndo ? '#7E22CE' : '#1E293B',
        canUndo ? '#E9D5FF' : 'rgba(255,255,255,0.18)'
      );
      drawOutlinedText(
        ctx,
        '↩ UNDO [Z]',
        UNDO_BTN.x + UNDO_BTN.w / 2,
        UNDO_BTN.y + UNDO_BTN.h / 2 + 1,
        11.5,
        canUndo ? '#FFFFFF' : '#94A3B8',
        '#0F172A',
        2.8
      );

      drawGlossyPill(
        ctx,
        RESET_BTN.x,
        RESET_BTN.y,
        RESET_BTN.w,
        RESET_BTN.h,
        14,
        '#F97316',
        '#C2410C',
        '#FED7AA'
      );
      drawOutlinedText(
        ctx,
        '🔄 RESET',
        RESET_BTN.x + RESET_BTN.w / 2,
        RESET_BTN.y + RESET_BTN.h / 2 + 1,
        12.5,
        '#FFFFFF',
        '#431407',
        3
      );

      st.effects.draw(ctx);
      ctx.restore();

      rafId = requestAnimationFrame(step);
    };

    rafId = requestAnimationFrame(step);
    return () => {
      cancelAnimationFrame(rafId);
      canvas.removeEventListener('pointerdown', onPointerDown);
      canvas.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [level, difficulty, restartSignal]);

  return (
    <canvas
      ref={canvasRef}
      style={{ width: '100%', height: '100%', display: 'block', touchAction: 'none' }}
    />
  );
};

export default ParkingJam;
