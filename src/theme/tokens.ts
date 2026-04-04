export const colors = {
  bg: '#08080c',
  bgLight: '#0c0c12',
  bgPanel: '#111118',
  bgInput: '#181820',
  border: '#2a2a35',
  borderLight: '#3a3a48',

  text: '#e0e0e8',
  textDim: '#888898',
  textMuted: '#555568',

  amber: '#d4a017',
  amberDim: '#554400',
  red: '#e74c3c',
  blue: '#3498db',
  green: '#27ae60',
  white: '#ffffff',

  scene: '#0a0a0f',

  // Assembly mode
  joinCyan: '#00e5ff',
  bedGhost: '#334455',
  bedWarn: '#ff4444',
  partInactive: '#555568',
} as const;

export const operationColors: Record<string, string> = {
  add: colors.amber,
  subtract: colors.red,
  intersect: colors.blue,
};
