import { createContext, useContext } from 'react';
import type { Connection } from '../lib/connection';

export interface ConnApi {
  conn: Connection;
  setConn: (c: Connection | null) => Promise<void>;
}

export const ConnCtx = createContext<ConnApi | null>(null);

export const useConnection = (): ConnApi => {
  const v = useContext(ConnCtx);
  if (!v) throw new Error('useConnection outside App');
  return v;
};
