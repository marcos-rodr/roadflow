import type { ThemeId } from '../types/state';

export interface ThemeScale {
  50: string;
  100: string;
  200: string;
  300: string;
  400: string;
  500: string;
  600: string;
  700: string;
  800: string;
  900: string;
  950: string;
}

export interface AppTheme {
  id: ThemeId;
  name: string;
  category: 'light' | 'dark';
  description: string;
  /** Preview swatches: [canvas, surface, accent, secondaryAccent] */
  swatches: [string, string, string, string];
  vars: {
    bgCanvas: string;
    bgSurface: string;
    bgSurfaceAlt: string;
    borderSubtle: string;
    textPrimary: string;
    textSecondary: string;
    textMuted: string;
    calloutBg: string;
    calloutBorder: string;
    calloutText: string;
    calloutIcon: string;
    heroFrom: string;
    heroTo: string;
    brand: ThemeScale;
  };
}

const PURPLE_BRAND: ThemeScale = {
  50: '250 245 255',
  100: '243 232 255',
  200: '237 233 254',
  300: '216 180 254',
  400: '192 132 252',
  500: '147 51 234',
  600: '124 42 232',
  700: '109 40 217',
  800: '91 33 182',
  900: '76 29 149',
  950: '46 16 101',
};

const VSCODE_BLUE_BRAND: ThemeScale = {
  50: '239 246 255',
  100: '219 234 254',
  200: '191 219 254',
  300: '147 197 253',
  400: '96 165 250',
  500: '55 148 255',
  600: '0 122 204',
  700: '0 98 163',
  800: '30 64 175',
  900: '30 58 138',
  950: '23 37 84',
};

const DRACULA_BRAND: ThemeScale = {
  50: '245 243 255',
  100: '237 233 254',
  200: '221 214 254',
  300: '196 181 253',
  400: '189 147 249',
  500: '168 122 243',
  600: '139 92 246',
  700: '109 40 217',
  800: '91 33 182',
  900: '76 29 149',
  950: '46 16 101',
};

const TOKYO_BRAND: ThemeScale = {
  50: '238 242 255',
  100: '224 231 255',
  200: '199 210 254',
  300: '165 180 252',
  400: '122 162 247',
  500: '99 132 241',
  600: '61 89 161',
  700: '55 78 143',
  800: '45 63 118',
  900: '36 48 92',
  950: '22 28 56',
};

const ONE_DARK_BRAND: ThemeScale = {
  50: '240 247 255',
  100: '224 239 254',
  200: '186 221 253',
  300: '125 196 250',
  400: '97 175 239',
  500: '66 153 225',
  600: '43 127 207',
  700: '29 102 178',
  800: '30 80 138',
  900: '25 63 108',
  950: '17 42 74',
};

const NORD_BRAND: ThemeScale = {
  50: '236 246 249',
  100: '214 236 242',
  200: '181 219 229',
  300: '143 188 187',
  400: '136 192 208',
  500: '129 161 193',
  600: '94 129 172',
  700: '76 106 144',
  800: '61 86 118',
  900: '49 69 96',
  950: '33 47 66',
};

const CATPPUCCIN_BRAND: ThemeScale = {
  50: '248 242 255',
  100: '239 226 255',
  200: '224 198 255',
  300: '202 158 249',
  400: '174 118 245',
  500: '150 78 242',
  600: '136 57 239',
  700: '114 42 211',
  800: '94 34 176',
  900: '77 29 143',
  950: '49 18 92',
};

export const APP_THEMES: AppTheme[] = [
  {
    id: 'roadflow-light',
    name: 'RoadFlow Light',
    category: 'light',
    description: 'Visual padrão claro com roxo vibrante',
    swatches: ['#F5F6FA', '#FFFFFF', '#7C2AE8', '#9333EA'],
    vars: {
      bgCanvas: '245 246 250',
      bgSurface: '255 255 255',
      bgSurfaceAlt: '245 246 250',
      borderSubtle: '238 240 246',
      textPrimary: '17 24 39',
      textSecondary: '75 85 99',
      textMuted: '107 114 128',
      calloutBg: '#F5F0FF',
      calloutBorder: '#DDD6FE',
      calloutText: '#3B2D5E',
      calloutIcon: '#7C2AE8',
      heroFrom: '#7C2AE8',
      heroTo: '#9333EA',
      brand: PURPLE_BRAND,
    },
  },
  {
    id: 'vscode-light',
    name: 'VS Code Light+',
    category: 'light',
    description: 'Branco limpo com azul moderno estilo VS Code',
    swatches: ['#F3F5F9', '#FFFFFF', '#007ACC', '#3794FF'],
    vars: {
      bgCanvas: '243 245 249',
      bgSurface: '255 255 255',
      bgSurfaceAlt: '241 245 249',
      borderSubtle: '226 232 240',
      textPrimary: '15 23 42',
      textSecondary: '51 65 85',
      textMuted: '100 116 139',
      calloutBg: '#EFF6FF',
      calloutBorder: '#BFDBFE',
      calloutText: '#1E3A5F',
      calloutIcon: '#007ACC',
      heroFrom: '#0066B8',
      heroTo: '#007ACC',
      brand: VSCODE_BLUE_BRAND,
    },
  },
  {
    id: 'catppuccin-latte',
    name: 'Catppuccin Latte',
    category: 'light',
    description: 'Tons pastéis suaves e confortáveis para leitura',
    swatches: ['#EFF1F5', '#FFFFFF', '#8839EF', '#7287FD'],
    vars: {
      bgCanvas: '239 241 245',
      bgSurface: '255 255 255',
      bgSurfaceAlt: '230 233 239',
      borderSubtle: '220 224 232',
      textPrimary: '76 79 105',
      textSecondary: '92 95 119',
      textMuted: '108 111 133',
      calloutBg: '#F4EEFF',
      calloutBorder: '#D7C4FA',
      calloutText: '#4C4F69',
      calloutIcon: '#8839EF',
      heroFrom: '#7287FD',
      heroTo: '#8839EF',
      brand: CATPPUCCIN_BRAND,
    },
  },
  {
    id: 'roadflow-dark',
    name: 'RoadFlow Dark',
    category: 'dark',
    description: 'Escuro profundo com identidade roxa',
    swatches: ['#0F0D15', '#171422', '#7C2AE8', '#C084FC'],
    vars: {
      bgCanvas: '15 13 21',
      bgSurface: '23 20 34',
      bgSurfaceAlt: '32 28 48',
      borderSubtle: '46 40 68',
      textPrimary: '243 244 246',
      textSecondary: '203 213 225',
      textMuted: '148 163 184',
      calloutBg: '#1E1930',
      calloutBorder: '#4C2D82',
      calloutText: '#E2DCF5',
      calloutIcon: '#C084FC',
      heroFrom: '#6D28D9',
      heroTo: '#9333EA',
      brand: PURPLE_BRAND,
    },
  },
  {
    id: 'vscode-dark',
    name: 'VS Code Dark+',
    category: 'dark',
    description: 'O clássico tema escuro do Visual Studio Code',
    swatches: ['#181818', '#222224', '#007ACC', '#3794FF'],
    vars: {
      bgCanvas: '24 24 24',
      bgSurface: '34 34 36',
      bgSurfaceAlt: '45 45 48',
      borderSubtle: '60 60 64',
      textPrimary: '243 244 246',
      textSecondary: '204 204 204',
      textMuted: '156 163 175',
      calloutBg: '#1D2935',
      calloutBorder: '#2B4C6F',
      calloutText: '#D7E6F5',
      calloutIcon: '#3794FF',
      heroFrom: '#005FA3',
      heroTo: '#007ACC',
      brand: VSCODE_BLUE_BRAND,
    },
  },
  {
    id: 'dracula',
    name: 'Dracula',
    category: 'dark',
    description: 'Contraste vibrante com roxo e cinza-azulado',
    swatches: ['#1E1F29', '#282A36', '#8B5CF6', '#BD93F9'],
    vars: {
      bgCanvas: '30 31 41',
      bgSurface: '40 42 54',
      bgSurfaceAlt: '52 55 70',
      borderSubtle: '68 71 90',
      textPrimary: '248 248 242',
      textSecondary: '216 218 233',
      textMuted: '158 164 196',
      calloutBg: '#2E2B42',
      calloutBorder: '#574C82',
      calloutText: '#F0EEFA',
      calloutIcon: '#BD93F9',
      heroFrom: '#6D28D9',
      heroTo: '#8B5CF6',
      brand: DRACULA_BRAND,
    },
  },
  {
    id: 'tokyo-night',
    name: 'Tokyo Night',
    category: 'dark',
    description: 'Azul noturno elegante inspirado em Tóquio',
    swatches: ['#16161E', '#1F2335', '#3D59A1', '#7AA2F7'],
    vars: {
      bgCanvas: '22 22 30',
      bgSurface: '31 35 53',
      bgSurfaceAlt: '41 46 66',
      borderSubtle: '59 66 97',
      textPrimary: '213 220 245',
      textSecondary: '192 202 245',
      textMuted: '134 147 189',
      calloutBg: '#222942',
      calloutBorder: '#3B4D7A',
      calloutText: '#DCE4FF',
      calloutIcon: '#7AA2F7',
      heroFrom: '#334887',
      heroTo: '#4C6BC0',
      brand: TOKYO_BRAND,
    },
  },
  {
    id: 'one-dark',
    name: 'One Dark Pro',
    category: 'dark',
    description: 'Equilíbrio suave e legibilidade do Atom/VS Code',
    swatches: ['#21252B', '#282C34', '#2B7FCF', '#61AFEF'],
    vars: {
      bgCanvas: '33 37 43',
      bgSurface: '40 44 52',
      bgSurfaceAlt: '50 56 66',
      borderSubtle: '62 68 81',
      textPrimary: '235 239 245',
      textSecondary: '195 202 214',
      textMuted: '148 156 171',
      calloutBg: '#232D3B',
      calloutBorder: '#36506E',
      calloutText: '#DCE8F5',
      calloutIcon: '#61AFEF',
      heroFrom: '#2468AB',
      heroTo: '#3685D6',
      brand: ONE_DARK_BRAND,
    },
  },
  {
    id: 'nord',
    name: 'Nord',
    category: 'dark',
    description: 'Paleta ártica minimalista com azul glacial',
    swatches: ['#242933', '#2E3440', '#5E81AC', '#88C0D0'],
    vars: {
      bgCanvas: '36 41 51',
      bgSurface: '46 52 64',
      bgSurfaceAlt: '59 66 82',
      borderSubtle: '76 86 106',
      textPrimary: '236 239 244',
      textSecondary: '216 222 233',
      textMuted: '165 177 197',
      calloutBg: '#2B3646',
      calloutBorder: '#435875',
      calloutText: '#E5E9F0',
      calloutIcon: '#88C0D0',
      heroFrom: '#4A6991',
      heroTo: '#5E81AC',
      brand: NORD_BRAND,
    },
  },
];

export const DEFAULT_LIGHT_THEME: ThemeId = 'roadflow-light';
export const DEFAULT_DARK_THEME: ThemeId = 'roadflow-dark';

export function getThemeById(id?: ThemeId | string, darkModeFallback = false): AppTheme {
  const found = APP_THEMES.find((t) => t.id === id);
  if (found) return found;
  const fallbackId = darkModeFallback ? DEFAULT_DARK_THEME : DEFAULT_LIGHT_THEME;
  return APP_THEMES.find((t) => t.id === fallbackId) || APP_THEMES[0];
}

export function applyThemeToDocument(theme: AppTheme): void {
  const root = document.documentElement;
  if (theme.category === 'dark') {
    root.classList.add('dark');
  } else {
    root.classList.remove('dark');
  }
  root.setAttribute('data-theme', theme.id);

  const s = root.style;
  s.setProperty('--bg-canvas', theme.vars.bgCanvas);
  s.setProperty('--bg-surface', theme.vars.bgSurface);
  s.setProperty('--bg-surface-alt', theme.vars.bgSurfaceAlt);
  s.setProperty('--border-subtle', theme.vars.borderSubtle);
  s.setProperty('--text-primary', theme.vars.textPrimary);
  s.setProperty('--text-secondary', theme.vars.textSecondary);
  s.setProperty('--text-muted', theme.vars.textMuted);
  s.setProperty('--callout-bg', theme.vars.calloutBg);
  s.setProperty('--callout-border', theme.vars.calloutBorder);
  s.setProperty('--callout-text', theme.vars.calloutText);
  s.setProperty('--callout-icon', theme.vars.calloutIcon);
  s.setProperty('--hero-from', theme.vars.heroFrom);
  s.setProperty('--hero-to', theme.vars.heroTo);

  const b = theme.vars.brand;
  s.setProperty('--brand-50', b[50]);
  s.setProperty('--brand-100', b[100]);
  s.setProperty('--brand-200', b[200]);
  s.setProperty('--brand-300', b[300]);
  s.setProperty('--brand-400', b[400]);
  s.setProperty('--brand-500', b[500]);
  s.setProperty('--brand-600', b[600]);
  s.setProperty('--brand-700', b[700]);
  s.setProperty('--brand-800', b[800]);
  s.setProperty('--brand-900', b[900]);
  s.setProperty('--brand-950', b[950]);
}
