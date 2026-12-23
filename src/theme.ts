export const colors = {
  background: '#EFE7DD',
  surface: '#F8F2EA',
  ink: '#16233B',
  muted: '#6F7480',
  border: '#DCD1C3',
  primary: '#4777B0',
  primaryDark: '#2F5A8E',
  accent: '#1E3A64',
  accentSoft: '#DFE5EC',
  onPrimary: '#F8F2EA',
  ember: '#B65A28',
  success: '#B65A28',
  successSoft: '#F3E1D2',
  warning: '#8A6A2F',
  warningSoft: '#EFE5D2',
  danger: '#A6402F',
};

export const radius = { sm: 2, md: 3, lg: 4, pill: 999 };
export const space = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32 };

export const displayFont = 'Anton_400Regular';

export const fonts = {
  display: { fontFamily: displayFont, fontSize: 64, lineHeight: 70, color: colors.primary },
  title: { fontFamily: displayFont, fontSize: 34, lineHeight: 40 },
  h2: { fontSize: 17, fontWeight: '700' as const, letterSpacing: -0.2 },
  body: { fontSize: 15, lineHeight: 21 },
  small: { fontSize: 13 },
  label: { fontSize: 12, fontWeight: '700' as const, color: colors.ink },
  meta: { fontSize: 12, color: colors.muted },
};
