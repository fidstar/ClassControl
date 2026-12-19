/**
 * 主题预设：移植自 HZAUlife 的 Theme.kt（11 套）。
 *
 * 每套只定义 10 个基础色（背景 / 卡片 / 正文 / 次要 / 描边 / 浅主色 / 主强调 /
 * 信息底 / 桃色底），其余 token 由这里按亮度与饱和度派生，保证对比度一致。
 */

export interface ThemeSpec {
  id: string;
  label: string;
  bg: string;
  surface: string;
  ink: string;
  muted: string;
  border: string;
  primary: string;
  primaryDeep: string;
  infoSoft: string;
  peachSoft: string;
}

export const THEME_SPECS: ThemeSpec[] = [
  {
    id: 'default',
    label: '砖红米色',
    bg: '#FFF5E6',
    surface: '#FFFCF6',
    ink: '#1C1917',
    muted: '#8A837B',
    border: '#F0E4D2',
    primary: '#FAD4C0',
    primaryDeep: '#B4532A',
    infoSoft: '#EAF1F7',
    peachSoft: '#FDEDE4',
  },
  {
    id: 'forest',
    label: '墨绿宣纸',
    bg: '#F2F6F0',
    surface: '#FFFFFF',
    ink: '#17211B',
    muted: '#6E7B70',
    border: '#DCE6DE',
    primary: '#B3EBC6',
    primaryDeep: '#048A40',
    infoSoft: '#E7EEF1',
    peachSoft: '#E3EDE5',
  },
  {
    id: 'ocean',
    label: '藏蓝雾白',
    bg: '#EDF1F7',
    surface: '#FFFFFF',
    ink: '#151B24',
    muted: '#6F7B8C',
    border: '#DCE3EE',
    primary: '#B0CDFA',
    primaryDeep: '#1049DA',
    infoSoft: '#E4EAF3',
    peachSoft: '#E5EAF4',
  },
  {
    id: 'wisteria',
    label: '紫藤灰粉',
    bg: '#F5EFF6',
    surface: '#FFFFFF',
    ink: '#1D1824',
    muted: '#7B7186',
    border: '#E7DDEC',
    primary: '#DDB8FB',
    primaryDeep: '#8720E8',
    infoSoft: '#EFE9F2',
    peachSoft: '#EDE4F2',
  },
  {
    id: 'sakura',
    label: '樱花粉',
    bg: '#FDF1F4',
    surface: '#FFFFFF',
    ink: '#241A1D',
    muted: '#8A7480',
    border: '#F2DEE5',
    primary: '#FBC3D5',
    primaryDeep: '#E02060',
    infoSoft: '#F6EAEE',
    peachSoft: '#FBE3EA',
  },
  {
    id: 'celadon',
    label: '青瓷',
    bg: '#F0F6F5',
    surface: '#FFFFFF',
    ink: '#15211F',
    muted: '#6C7C79',
    border: '#D9E7E4',
    primary: '#A9F1E3',
    primaryDeep: '#009C85',
    infoSoft: '#E4EFED',
    peachSoft: '#E0EEEC',
  },
  {
    id: 'amber',
    label: '琥珀',
    bg: '#FDF6E8',
    surface: '#FFFDF7',
    ink: '#211B10',
    muted: '#857659',
    border: '#EFE1C4',
    primary: '#FCDD9C',
    primaryDeep: '#E08200',
    infoSoft: '#F6EFE0',
    peachSoft: '#FAEBCF',
  },
  {
    id: 'coral',
    label: '珊瑚橙',
    bg: '#FFF3ED',
    surface: '#FFFFFF',
    ink: '#241610',
    muted: '#8B7166',
    border: '#F4DED2',
    primary: '#FCCFBA',
    primaryDeep: '#EF4D1F',
    infoSoft: '#F7ECE6',
    peachSoft: '#FBE2D6',
  },
  {
    id: 'indigo',
    label: '靛蓝',
    bg: '#EEF2FB',
    surface: '#FFFFFF',
    ink: '#151A26',
    muted: '#6D7590',
    border: '#DCE3F5',
    primary: '#BCC9FE',
    primaryDeep: '#1A33FF',
    infoSoft: '#E6EBF7',
    peachSoft: '#E1E6FA',
  },
  {
    id: 'mint',
    label: '薄荷奶绿',
    bg: '#F0F8F2',
    surface: '#FFFFFF',
    ink: '#17211A',
    muted: '#6B7E70',
    border: '#D8EADB',
    primary: '#BFF1C9',
    primaryDeep: '#22A84A',
    infoSoft: '#E6F2E9',
    peachSoft: '#E1F0E5',
  },
  {
    id: 'wine',
    label: '酒红',
    bg: '#FBF0F1',
    surface: '#FFFFFF',
    ink: '#23171A',
    muted: '#877075',
    border: '#F0DADD',
    primary: '#FBB5C1',
    primaryDeep: '#D4001C',
    infoSoft: '#F5E9EA',
    peachSoft: '#F5DDE0',
  },
];

export type ThemeMode = 'light' | 'dark';

/** 默认主题：青瓷 */
export const DEFAULT_THEME_ID = 'celadon';

/* ---------------- 颜色工具（HSV 与 Kotlin 版保持一致） ---------------- */

function hexToRgb(hex: string): [number, number, number] {
  const value = hex.replace('#', '');
  const full = value.length === 3 ? value.split('').map((c) => c + c).join('') : value;
  return [
    parseInt(full.slice(0, 2), 16),
    parseInt(full.slice(2, 4), 16),
    parseInt(full.slice(4, 6), 16),
  ];
}

function rgbToHex(r: number, g: number, b: number): string {
  const to = (n: number) => Math.round(Math.min(255, Math.max(0, n))).toString(16).padStart(2, '0');
  return `#${to(r)}${to(g)}${to(b)}`;
}

function rgbToHsv(r: number, g: number, b: number): [number, number, number] {
  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  const delta = max - min;
  let h = 0;
  if (delta !== 0) {
    if (max === rn) h = ((gn - bn) / delta) % 6;
    else if (max === gn) h = (bn - rn) / delta + 2;
    else h = (rn - gn) / delta + 4;
    h /= 6;
    if (h < 0) h += 1;
  }
  return [h, max === 0 ? 0 : delta / max, max];
}

function hsvToRgb(h: number, s: number, v: number): [number, number, number] {
  const i = Math.floor(h * 6);
  const f = h * 6 - i;
  const p = v * (1 - s);
  const q = v * (1 - f * s);
  const t = v * (1 - (1 - f) * s);
  const table: [number, number, number][] = [
    [v, t, p],
    [q, v, p],
    [p, v, t],
    [p, q, v],
    [t, p, v],
    [v, p, q],
  ];
  const [r, g, b] = table[((i % 6) + 6) % 6];
  return [r * 255, g * 255, b * 255];
}

/** 调整饱和度（乘数） */
export function withSaturation(hex: string, mult: number): string {
  const [h, s, v] = rgbToHsv(...hexToRgb(hex));
  const [r, g, b] = hsvToRgb(h, Math.min(1, Math.max(0, s * mult)), v);
  return rgbToHex(r, g, b);
}

/** 调整明度（绝对值，0-1） */
export function withLightness(hex: string, lightness: number): string {
  const [h, s] = rgbToHsv(...hexToRgb(hex));
  const [r, g, b] = hsvToRgb(h, s, Math.min(1, Math.max(0, lightness)));
  return rgbToHex(r, g, b);
}

/** 两色混合 */
export function mixColor(a: string, b: string, t: number): string {
  const [ar, ag, ab] = hexToRgb(a);
  const [br, bg, bb] = hexToRgb(b);
  return rgbToHex(ar + (br - ar) * t, ag + (bg - ag) * t, ab + (bb - ab) * t);
}

/** 带透明度的颜色 */
export function alpha(hex: string, value: number): string {
  const [r, g, b] = hexToRgb(hex);
  return `rgba(${r}, ${g}, ${b}, ${value})`;
}

/* ---------------- 派生 token ---------------- */

export interface ThemeTokens {
  bg: string;
  surface: string;
  surface2: string;
  ink: string;
  muted: string;
  faint: string;
  line: string;
  lineStrong: string;
  accent: string;
  accentHover: string;
  accentSoft: string;
  glass: string;
  glassStrong: string;
  glassLine: string;
  ok: string;
  warn: string;
  danger: string;
  chart: [string, string, string, string, string];
  shadowSm: string;
  shadowMd: string;
  shadowLg: string;
}

export function themeSpecById(id: string): ThemeSpec {
  return THEME_SPECS.find((item) => item.id === id) ?? THEME_SPECS[0];
}

/**
 * 夜间板按主题主色派生：深底带主题色相，强调色提亮降饱和。
 * 默认主题沿用原型里手调的暖夜配色。
 */
function darkTokens(spec: ThemeSpec): ThemeTokens {
  const deep = spec.primaryDeep;
  if (spec.id === 'default') {
    const bg = '#16130F';
    const surface = '#221E19';
    const border = '#322C25';
    return {
      bg,
      surface,
      surface2: '#1A1713',
      ink: '#F2EBE1',
      muted: '#9A9188',
      faint: '#7E776E',
      line: alpha('#FFFFFF', 0.1),
      lineStrong: alpha('#FFFFFF', 0.2),
      accent: '#FF6B81',
      accentHover: '#FF8496',
      accentSoft: alpha('#FF6B81', 0.14),
      glass: alpha(surface, 0.62),
      glassStrong: alpha(surface, 0.84),
      glassLine: alpha('#FFFFFF', 0.12),
      ok: '#30D158',
      warn: '#FF9F0A',
      danger: '#FF453A',
      chart: ['#FF6B81', '#30D158', '#FF9F0A', '#BF5AF2', '#40C8C1'],
      shadowSm: '0 1px 2px rgba(0,0,0,0.4)',
      shadowMd: '0 12px 40px rgba(0,0,0,0.45)',
      shadowLg: '0 40px 100px rgba(0,0,0,0.7)',
    };
  }

  const bg = withLightness(deep, 0.075);
  const surface = withSaturation(withLightness(deep, 0.115), 0.14);
  const border = withSaturation(withLightness(deep, 0.2), 0.12);
  const accent = withSaturation(withLightness(deep, 0.35), 0.55);
  const accentDeep = withSaturation(withLightness(deep, 0.68), 0.62);
  const muted = withSaturation(withLightness(deep, 0.62), 0.1);
  return {
    bg: withSaturation(bg, 0.16),
    surface,
    surface2: withSaturation(withLightness(deep, 0.095), 0.14),
    ink: '#F5F2ED',
    muted,
    faint: mixColor(muted, bg, 0.35),
    line: alpha('#FFFFFF', 0.1),
    lineStrong: alpha('#FFFFFF', 0.2),
    accent: accentDeep,
    accentHover: withLightness(accentDeep, 0.74),
    accentSoft: alpha(accentDeep, 0.16),
    glass: alpha(surface, 0.62),
    glassStrong: alpha(surface, 0.86),
    glassLine: alpha('#FFFFFF', 0.1),
    ok: '#30D158',
    warn: '#FF9F0A',
    danger: '#FF453A',
    chart: [accentDeep, '#30D158', '#FF9F0A', '#BF5AF2', '#40C8C1'],
    shadowSm: '0 1px 2px rgba(0,0,0,0.4)',
    shadowMd: '0 12px 40px rgba(0,0,0,0.45)',
    shadowLg: '0 40px 100px rgba(0,0,0,0.7)',
  };
}

export function tokensFor(spec: ThemeSpec, mode: ThemeMode): ThemeTokens {
  if (mode === 'dark') return darkTokens(spec);

  const isDefault = spec.id === 'default';
  // 卡片底色混一点背景色相，白得没那么“死”（与原型一致）
  const surface = isDefault ? spec.surface : mixColor(spec.surface, spec.bg, 0.3);
  const accent = isDefault ? spec.primaryDeep : withSaturation(spec.primaryDeep, 0.86);
  return {
    bg: spec.bg,
    surface,
    surface2: mixColor(surface, spec.bg, 0.55),
    ink: spec.ink,
    muted: spec.muted,
    faint: mixColor(spec.muted, spec.bg, 0.38),
    line: alpha(spec.ink, 0.09),
    lineStrong: alpha(spec.ink, 0.17),
    accent,
    accentHover: withLightness(accent, Math.max(0.18, rgbToHsv(...hexToRgb(accent))[2] - 0.06)),
    accentSoft: alpha(accent, 0.11),
    glass: alpha(surface, 0.66),
    glassStrong: alpha(surface, 0.86),
    glassLine: alpha('#FFFFFF', 0.6),
    ok: '#248A3D',
    warn: '#C77E1F',
    danger: '#D70015',
    chart: [accent, '#34C759', '#FF9500', '#BF5AF2', '#0EA5A0'],
    shadowSm: '0 1px 2px rgba(0,0,0,0.05)',
    shadowMd: '0 12px 40px rgba(0,0,0,0.1)',
    shadowLg: '0 40px 100px rgba(0,0,0,0.18)',
  };
}

/** token → CSS 变量 */
export function cssVariables(tokens: ThemeTokens): Record<string, string> {
  return {
    '--bg': tokens.bg,
    '--surface': tokens.surface,
    '--surface-2': tokens.surface2,
    '--text': tokens.ink,
    '--muted': tokens.muted,
    '--faint': tokens.faint,
    '--line': tokens.line,
    '--line-strong': tokens.lineStrong,
    '--accent': tokens.accent,
    '--accent-hover': tokens.accentHover,
    '--accent-soft': tokens.accentSoft,
    '--glass': tokens.glass,
    '--glass-strong': tokens.glassStrong,
    '--glass-line': tokens.glassLine,
    '--ok': tokens.ok,
    '--warn': tokens.warn,
    '--danger': tokens.danger,
    '--chart-1': tokens.chart[0],
    '--chart-2': tokens.chart[1],
    '--chart-3': tokens.chart[2],
    '--chart-4': tokens.chart[3],
    '--chart-5': tokens.chart[4],
    '--shadow-sm': tokens.shadowSm,
    '--shadow-md': tokens.shadowMd,
    '--shadow-lg': tokens.shadowLg,
  };
}
