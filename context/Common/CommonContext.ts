import { createContext, useContext } from 'react';

export interface AppDataContextType {
  profileDetails?: any;
  isProfileLoading?: boolean;
  randomKey?: string;
  setRandomKey?: (key: string) => void;
}

export const AppDataContext = createContext<AppDataContextType>({});

export function useAppData() {
  return useContext(AppDataContext);
}
