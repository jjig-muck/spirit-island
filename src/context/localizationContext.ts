import { createContext } from 'react';

export interface LocalizationContextValue {
  koreanOverlay: boolean;
  toggleKoreanOverlay: () => void;
}

export const LocalizationContext = createContext<LocalizationContextValue>({
  koreanOverlay: true,
  toggleKoreanOverlay: () => {},
});
