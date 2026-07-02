import React, { createContext, useContext, useState, useMemo } from "react";

const THEME_STORAGE_KEY = "themeMode";

const ThemeContext = createContext(null);

export const ThemeModeProvider = ({ children }) => {
  const [mode, setModeState] = useState(() => {
    return localStorage.getItem(THEME_STORAGE_KEY) || "light";
  });

  const setMode = (nextMode) => {
    setModeState(nextMode);
    localStorage.setItem(THEME_STORAGE_KEY, nextMode);
  };

  const toggleMode = () => {
    setMode(mode === "light" ? "dark" : "light");
  };

  const value = useMemo(() => ({ mode, setMode, toggleMode }), [mode]);

  return (
    <ThemeContext.Provider value={value}>
      {children}
    </ThemeContext.Provider>
  );
};

export const useThemeMode = () => {
  const context = useContext(ThemeContext);
  if (!context) {
    throw new Error("useThemeMode must be used within ThemeModeProvider");
  }
  return context;
};

export default ThemeContext;
