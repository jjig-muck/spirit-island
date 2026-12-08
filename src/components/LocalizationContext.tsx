import React from 'react';
import { LocalizationContext } from '../context/localizationContext';

export const LocalizationProvider: React.FC<{
  koreanOverlay: boolean;
  onToggle: () => void;
  children: React.ReactNode;
}> = ({ koreanOverlay, onToggle, children }) => (
  <LocalizationContext.Provider
    value={{ koreanOverlay, toggleKoreanOverlay: onToggle }}
  >
    {children}
  </LocalizationContext.Provider>
);
