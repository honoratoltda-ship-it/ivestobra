import React, { createContext, useContext, useEffect, useState, ReactNode } from "react";
import { useColorScheme } from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { COLORS, ThemeName, ThemeColors } from "./tokens";

type Ctx = {
  theme: ThemeName;
  colors: ThemeColors;
  toggle: () => void;
  setTheme: (t: ThemeName) => void;
};
const ThemeCtx = createContext<Ctx>({
  theme: "light",
  colors: COLORS.light,
  toggle: () => {},
  setTheme: () => {},
});

export const ThemeProvider = ({ children }: { children: ReactNode }) => {
  const sys = useColorScheme();
  const [theme, setThemeState] = useState<ThemeName>((sys as ThemeName) || "light");

  useEffect(() => {
    AsyncStorage.getItem("theme").then((v) => {
      if (v === "light" || v === "dark") setThemeState(v);
    });
  }, []);

  const setTheme = (t: ThemeName) => {
    setThemeState(t);
    AsyncStorage.setItem("theme", t);
  };
  const toggle = () => setTheme(theme === "light" ? "dark" : "light");

  return (
    <ThemeCtx.Provider value={{ theme, colors: COLORS[theme], toggle, setTheme }}>
      {children}
    </ThemeCtx.Provider>
  );
};

export const useTheme = () => useContext(ThemeCtx);
