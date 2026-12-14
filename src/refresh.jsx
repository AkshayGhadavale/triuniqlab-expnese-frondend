import { createContext, useContext } from 'react';

// A number that goes up every time the user pulls down to refresh.
// Pages add it to their data-loading effect: useEffect(load, [tick]).
export const RefreshContext = createContext(0);
export const useRefreshTick = () => useContext(RefreshContext);
