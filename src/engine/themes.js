/**
 * Visual themes for WaveDeck Studio (100% WaveDrom compatible).
 * - studio-light: Publication-grade AXI4 waveform aesthetic (beveled buses, hatched X, cobalt/teal/amber palette).
 * - studio-dark: High-contrast dark engineering aesthetic.
 * - classic: Traditional WaveDrom yellow/blue/green/black skin for 1:1 visual parity.
 */

export const FONT_SANS =
  'ui-sans-serif, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif';
export const FONT_MONO =
  'ui-monospace, "SF Mono", Menlo, Monaco, Consolas, "Liberation Mono", monospace';

export const THEMES = {
  'studio-light': {
    id: 'studio-light',
    name: 'Studio Light',
    bg: '#FFFFFF',
    border: '#CBD5E1',
    divider: '#E2E8F0',
    panelBg: '#F8FAFC',
    panelBorder: '#E2E8F0',
    bannerBg: '#F1F5F9',
    text: '#0F172A',
    textSec: '#475569',
    textMuted: '#64748B',
    grid: '#CBD5E1',
    clk: '#334155',
    signalStroke: '#0F172A',
    readyStroke: '#475569',
    highFill: '#F1F5F9',
    idleFill: '#F8FAFC',
    idleHatch: '#E2E8F0',
    idleStroke: '#94A3B8',
    zStroke: '#64748B',
    edgeStroke: '#1D4ED8',
    edgeLabelBg: '#FFFFFF',
    seamStroke: '#6366F1',
    seamBg: '#EEF2FF',
    seamBorder: '#A5B4FC',
    seamText: '#4338CA',
    dotHalo: '#FFFFFF',
    dirMS: { bg: '#EFF6FF', border: '#BFDBFE', text: '#1E40AF' },
    dirSM: { bg: '#F0FDF4', border: '#BBF7D0', text: '#166534' },
    // WaveDrom data color slots: '=', '2'..'9' + named palette aliases
    palette: {
      '=': { fill: '#F1F5F9', stroke: '#475569', text: '#0F172A', tint: '#F8FAFC' },
      '2': { fill: '#FEF3C7', stroke: '#D97706', text: '#92400E', tint: '#FFFBEB' }, // Amber
      '3': { fill: '#DBEAFE', stroke: '#1D4ED8', text: '#1E3A8A', tint: '#EFF6FF' }, // Cobalt Blue (Tx 1)
      '4': { fill: '#CCFBF1', stroke: '#0F766E', text: '#115E59', tint: '#F0FDFA' }, // Deep Teal (Tx 2)
      '5': { fill: '#EDE9FE', stroke: '#7C3AED', text: '#4C1D95', tint: '#F5F3FF' }, // Violet
      '6': { fill: '#FCE7F3', stroke: '#DB2777', text: '#831843', tint: '#FDF2F8' }, // Rose
      '7': { fill: '#DCFCE7', stroke: '#15803D', text: '#14532D', tint: '#F0FDF4' }, // Emerald
      '8': { fill: '#E0F2FE', stroke: '#0284C7', text: '#0C4A6E', tint: '#F0F9FF' }, // Sky
      '9': { fill: '#FEE2E2', stroke: '#DC2626', text: '#7F1D1D', tint: '#FEF2F2' }, // Red
    },
    namedColors: {
      blue: '3',
      teal: '4',
      amber: '2',
      violet: '5',
      indigo: '5',
      rose: '6',
      green: '7',
      sky: '8',
      red: '9',
      slate: '=',
    },
  },

  'studio-dark': {
    id: 'studio-dark',
    name: 'Studio Dark',
    bg: '#0B1120',
    border: '#1E293B',
    divider: '#1E293B',
    panelBg: '#111827',
    panelBorder: '#1F2937',
    bannerBg: '#172033',
    text: '#F1F5F9',
    textSec: '#94A3B8',
    textMuted: '#64748B',
    grid: '#243045',
    clk: '#94A3B8',
    signalStroke: '#E2E8F0',
    readyStroke: '#94A3B8',
    highFill: '#1E293B',
    idleFill: '#111827',
    idleHatch: '#1F2937',
    idleStroke: '#475569',
    zStroke: '#64748B',
    edgeStroke: '#60A5FA',
    edgeLabelBg: '#0F172A',
    seamStroke: '#818CF8',
    seamBg: '#1E1B4B',
    seamBorder: '#4F46E5',
    seamText: '#C7D2FE',
    dotHalo: '#0B1120',
    dirMS: { bg: '#172554', border: '#1D4ED8', text: '#93C5FD' },
    dirSM: { bg: '#052E16', border: '#15803D', text: '#86EFAC' },
    palette: {
      '=': { fill: '#1E293B', stroke: '#94A3B8', text: '#F1F5F9', tint: '#162033' },
      '2': { fill: '#451A03', stroke: '#F59E0B', text: '#FDE68A', tint: '#2B1406' },
      '3': { fill: '#172554', stroke: '#60A5FA', text: '#DBEAFE', tint: '#0F1B3D' },
      '4': { fill: '#042F2E', stroke: '#2DD4BF', text: '#CCFBF1', tint: '#072226' },
      '5': { fill: '#2E1065', stroke: '#A78BFA', text: '#EDE9FE', tint: '#1E0E42' },
      '6': { fill: '#500724', stroke: '#F472B6', text: '#FCE7F3', tint: '#330B1D' },
      '7': { fill: '#052E16', stroke: '#4ADE80', text: '#DCFCE7', tint: '#082014' },
      '8': { fill: '#082F49', stroke: '#38BDF8', text: '#E0F2FE', tint: '#0A2033' },
      '9': { fill: '#450A0A', stroke: '#F87171', text: '#FEE2E2', tint: '#2B0B0F' },
    },
    namedColors: {
      blue: '3',
      teal: '4',
      amber: '2',
      violet: '5',
      indigo: '5',
      rose: '6',
      green: '7',
      sky: '8',
      red: '9',
      slate: '=',
    },
  },

  classic: {
    id: 'classic',
    name: 'Classic WaveDrom',
    bg: '#FFFFFF',
    border: '#D4D4D8',
    divider: '#E4E4E7',
    panelBg: '#FAFAFA',
    panelBorder: '#D4D4D8',
    bannerBg: '#F4F4F5',
    text: '#000000',
    textSec: '#3F3F46',
    textMuted: '#71717A',
    grid: '#B8B8B8',
    clk: '#000000',
    signalStroke: '#000000',
    readyStroke: '#000000',
    highFill: 'transparent',
    idleFill: '#E5E5E5',
    idleHatch: '#BDBDBD',
    idleStroke: '#000000',
    zStroke: '#000000',
    edgeStroke: '#0041C4',
    edgeLabelBg: '#FFFFFF',
    seamStroke: '#0041C4',
    seamBg: '#EFF6FF',
    seamBorder: '#93C5FD',
    seamText: '#0041C4',
    dotHalo: '#FFFFFF',
    dirMS: { bg: '#F4F4F5', border: '#A1A1AA', text: '#18181B' },
    dirSM: { bg: '#F4F4F5', border: '#A1A1AA', text: '#18181B' },
    palette: {
      '=': { fill: '#FFFFFF', stroke: '#000000', text: '#000000', tint: '#FAFAFA' },
      '2': { fill: '#FFFFCC', stroke: '#000000', text: '#000000', tint: '#FEFCE8' },
      '3': { fill: '#FFE5CC', stroke: '#000000', text: '#000000', tint: '#FFF7ED' },
      '4': { fill: '#CCE5FF', stroke: '#000000', text: '#000000', tint: '#EFF6FF' },
      '5': { fill: '#CCFFCC', stroke: '#000000', text: '#000000', tint: '#F0FDF4' },
      '6': { fill: '#E5CCFF', stroke: '#000000', text: '#000000', tint: '#FAF5FF' },
      '7': { fill: '#FFCCCC', stroke: '#000000', text: '#000000', tint: '#FEF2F2' },
      '8': { fill: '#CCFFFF', stroke: '#000000', text: '#000000', tint: '#ECFEFF' },
      '9': { fill: '#FFCCEE', stroke: '#000000', text: '#000000', tint: '#FDF2F8' },
    },
    namedColors: {
      blue: '4',
      teal: '8',
      amber: '2',
      violet: '6',
      indigo: '6',
      rose: '9',
      green: '5',
      sky: '4',
      red: '7',
      slate: '=',
    },
  },
};

export function resolveColorSlot(theme, colorKey) {
  if (!colorKey) return theme.palette['='];
  const str = String(colorKey);
  if (theme.palette[str]) return theme.palette[str];
  const mapped = theme.namedColors[str.toLowerCase()];
  if (mapped && theme.palette[mapped]) return theme.palette[mapped];
  return theme.palette['3'];
}
