import type { Template } from '../types';

export const templates: Record<string, Template> = {
  'l-bracket': {
    name: 'L-Bracket',
    description: 'Right-angle bracket with mounting holes',
    shapes: [
      {
        type: 'box', operation: 'add', label: 'Horizontal plate',
        params: { width: 30, height: 3, depth: 20 },
        position: [0, 1.5, 0], rotation: [0, 0, 0],
        visible: true, locked: false,
      },
      {
        type: 'box', operation: 'add', label: 'Vertical plate',
        params: { width: 3, height: 25, depth: 20 },
        position: [-13.5, 14, 0], rotation: [0, 0, 0],
        visible: true, locked: false,
      },
      {
        type: 'cylinder', operation: 'subtract', label: 'Hole 1',
        params: { radius: 2, height: 6, segments: 24 },
        position: [8, 1.5, 0], rotation: [0, 0, 0],
        visible: true, locked: false,
      },
      {
        type: 'cylinder', operation: 'subtract', label: 'Hole 2',
        params: { radius: 2, height: 6, segments: 24 },
        position: [-13.5, 18, 0], rotation: [0, 0, 90],
        visible: true, locked: false,
      },
    ],
  },

  'standoff': {
    name: 'Standoff',
    description: 'Cylindrical spacer with through-hole',
    shapes: [
      {
        type: 'cylinder', operation: 'add', label: 'Outer',
        params: { radius: 5, height: 10, segments: 32 },
        position: [0, 5, 0], rotation: [0, 0, 0],
        visible: true, locked: false,
      },
      {
        type: 'cylinder', operation: 'subtract', label: 'Through hole',
        params: { radius: 2, height: 12, segments: 24 },
        position: [0, 5, 0], rotation: [0, 0, 0],
        visible: true, locked: false,
      },
    ],
  },

  'mounting-plate': {
    name: 'Mounting Plate',
    description: 'Flat plate with 4 corner mounting holes',
    shapes: [
      {
        type: 'box', operation: 'add', label: 'Base plate',
        params: { width: 50, height: 3, depth: 30 },
        position: [0, 1.5, 0], rotation: [0, 0, 0],
        visible: true, locked: false,
      },
      {
        type: 'cylinder', operation: 'subtract', label: 'Hole TL',
        params: { radius: 2, height: 5, segments: 24 },
        position: [-20, 1.5, -10], rotation: [0, 0, 0],
        visible: true, locked: false,
      },
      {
        type: 'cylinder', operation: 'subtract', label: 'Hole TR',
        params: { radius: 2, height: 5, segments: 24 },
        position: [20, 1.5, -10], rotation: [0, 0, 0],
        visible: true, locked: false,
      },
      {
        type: 'cylinder', operation: 'subtract', label: 'Hole BL',
        params: { radius: 2, height: 5, segments: 24 },
        position: [-20, 1.5, 10], rotation: [0, 0, 0],
        visible: true, locked: false,
      },
      {
        type: 'cylinder', operation: 'subtract', label: 'Hole BR',
        params: { radius: 2, height: 5, segments: 24 },
        position: [20, 1.5, 10], rotation: [0, 0, 0],
        visible: true, locked: false,
      },
    ],
  },

  'cable-shroud': {
    name: 'Cable Shroud',
    description: 'Hollow box with cable entry holes',
    shapes: [
      {
        type: 'box', operation: 'add', label: 'Outer shell',
        params: { width: 40, height: 20, depth: 25 },
        position: [0, 10, 0], rotation: [0, 0, 0],
        visible: true, locked: false,
      },
      {
        type: 'box', operation: 'subtract', label: 'Inner cavity',
        params: { width: 36, height: 18, depth: 22 },
        position: [0, 11, 0], rotation: [0, 0, 0],
        visible: true, locked: false,
      },
      {
        type: 'cylinder', operation: 'subtract', label: 'Cable hole 1',
        params: { radius: 4, height: 6, segments: 24 },
        position: [-8, 0, 0], rotation: [0, 0, 0],
        visible: true, locked: false,
      },
      {
        type: 'cylinder', operation: 'subtract', label: 'Cable hole 2',
        params: { radius: 4, height: 6, segments: 24 },
        position: [8, 0, 0], rotation: [0, 0, 0],
        visible: true, locked: false,
      },
    ],
  },

  'u-channel': {
    name: 'U-Channel',
    description: 'Open-top channel for cable routing',
    shapes: [
      {
        type: 'box', operation: 'add', label: 'Outer block',
        params: { width: 30, height: 20, depth: 40 },
        position: [0, 10, 0], rotation: [0, 0, 0],
        visible: true, locked: false,
      },
      {
        type: 'box', operation: 'subtract', label: 'Inner channel',
        params: { width: 24, height: 22, depth: 36 },
        position: [0, 12, 0], rotation: [0, 0, 0],
        visible: true, locked: false,
      },
    ],
  },

  'fan-grille': {
    name: 'Fan Grille (120mm)',
    description: '120mm fan cover with screw holes',
    shapes: [
      {
        type: 'box', operation: 'add', label: 'Frame',
        params: { width: 120, height: 5, depth: 120 },
        position: [0, 2.5, 0], rotation: [0, 0, 0],
        visible: true, locked: false,
      },
      {
        type: 'cylinder', operation: 'subtract', label: 'Center opening',
        params: { radius: 55, height: 7, segments: 48 },
        position: [0, 2.5, 0], rotation: [0, 0, 0],
        visible: true, locked: false,
      },
      {
        type: 'cylinder', operation: 'subtract', label: 'Screw TL',
        params: { radius: 2.5, height: 7, segments: 16 },
        position: [-52.5, 2.5, -52.5], rotation: [0, 0, 0],
        visible: true, locked: false,
      },
      {
        type: 'cylinder', operation: 'subtract', label: 'Screw TR',
        params: { radius: 2.5, height: 7, segments: 16 },
        position: [52.5, 2.5, -52.5], rotation: [0, 0, 0],
        visible: true, locked: false,
      },
      {
        type: 'cylinder', operation: 'subtract', label: 'Screw BL',
        params: { radius: 2.5, height: 7, segments: 16 },
        position: [-52.5, 2.5, 52.5], rotation: [0, 0, 0],
        visible: true, locked: false,
      },
      {
        type: 'cylinder', operation: 'subtract', label: 'Screw BR',
        params: { radius: 2.5, height: 7, segments: 16 },
        position: [52.5, 2.5, 52.5], rotation: [0, 0, 0],
        visible: true, locked: false,
      },
    ],
  },
};
