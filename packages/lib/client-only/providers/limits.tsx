import { createContext, type ReactNode, useContext } from 'react';

import type { TeamLimits } from '../../limits/types';

const LimitsContext = createContext<TeamLimits | null>(null);

export const useLimits = () => {
  const limits = useContext(LimitsContext);

  if (!limits) {
    throw new Error('useLimits must be used within a LimitsProvider');
  }

  return limits;
};

type LimitsProviderProps = {
  value: TeamLimits;
  children: ReactNode;
};

export const LimitsProvider = ({ value, children }: LimitsProviderProps) => (
  <LimitsContext.Provider value={value}>{children}</LimitsContext.Provider>
);
