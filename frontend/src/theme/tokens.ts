export const COLORS = {
  light: {
    background: "#F5F5F1",
    surface: "#FFFFFF",
    surfaceAlt: "#ECECE6",
    textPrimary: "#0F1B13",
    textSecondary: "#52525B",
    textMuted: "#7A7A84",
    primary: "#1B4332",
    primaryHover: "#081C15",
    accent: "#9C3D22",
    border: "#D9D9D2",
    borderStrong: "#B8B8AE",
    success: "#2E7D32",
    warning: "#ED6C02",
    error: "#D32F2F",
    info: "#0288D1",
    overlay: "rgba(15,27,19,0.55)",
  },
  dark: {
    background: "#0A0E0C",
    surface: "#14181A",
    surfaceAlt: "#1D2224",
    textPrimary: "#F3F4F1",
    textSecondary: "#A1A1AA",
    textMuted: "#71717A",
    primary: "#40916C",
    primaryHover: "#52B788",
    accent: "#E25822",
    border: "#262B2D",
    borderStrong: "#3A3F42",
    success: "#4CAF50",
    warning: "#FF9800",
    error: "#F44336",
    info: "#29B6F6",
    overlay: "rgba(0,0,0,0.6)",
  },
};

export type ThemeName = "light" | "dark";
export type ThemeColors = typeof COLORS.light;

export const SPACING = { xs: 4, sm: 8, md: 16, lg: 24, xl: 32, xxl: 48 };
export const RADIUS = { sm: 4, md: 8, lg: 12, xl: 16 };
export const FONT = {
  h1: 32,
  h2: 24,
  h3: 20,
  h4: 18,
  body: 15,
  small: 13,
  tiny: 11,
};
