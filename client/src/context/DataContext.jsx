import { createContext, useCallback, useContext, useState } from 'react';

const DataContext = createContext(null);

export const DataProvider = ({ children }) => {
  const [revision, setRevision] = useState(0);
  const bumpRevision = useCallback(() => setRevision(r => r + 1), []);
  return (
    <DataContext.Provider value={{ revision, bumpRevision }}>
      {children}
    </DataContext.Provider>
  );
};

export const useDataRevision = () => {
  const ctx = useContext(DataContext);
  if (!ctx) throw new Error('useDataRevision must be used within DataProvider');
  return ctx;
};
