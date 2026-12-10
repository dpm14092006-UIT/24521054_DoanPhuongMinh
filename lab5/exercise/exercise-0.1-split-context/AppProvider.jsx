import { createContext, useContext, useEffect, useReducer } from "react";
import { appReducer, initialState } from "./appReducer.js";

export const AppStateContext = createContext(null);
export const AppDispatchContext = createContext(null);

export function AppProvider({ children }) {
  const [state, dispatch] = useReducer(appReducer, initialState);

  useEffect(() => {
    document.documentElement.dataset.theme = state.theme;
  }, [state.theme]);

  return (
    <AppStateContext.Provider value={state}>
      <AppDispatchContext.Provider value={dispatch}>
        {children}
      </AppDispatchContext.Provider>
    </AppStateContext.Provider>
  );
}

export function useAppState() {
  const value = useContext(AppStateContext);
  if (value === null) throw new Error("useAppState must be used inside AppProvider");
  return value;
}

export function useAppDispatch() {
  const value = useContext(AppDispatchContext);
  if (value === null) throw new Error("useAppDispatch must be used inside AppProvider");
  return value;
}
