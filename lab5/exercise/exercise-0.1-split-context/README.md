# Exercise 0.1 · Pure useReducer & Split Context

## Steps completed

1. `appReducer` owns the app transitions and returns state without DOM, network, or storage effects.
2. `AppProvider` exposes state and dispatch through separate Contexts. The theme DOM attribute is synchronized in an Effect.
3. `ThemeToggle` reads only the stable dispatch context and is memoized so dashboard page changes do not render it through its parent.

## Review points

- The only DOM write is `document.documentElement.dataset.theme` in `AppProvider`'s `[state.theme]` Effect.
- JSX uses `className`.
- The Sprint 1 Profiler checkpoint is documented in the root task plan; it still needs a manual capture in React DevTools.

Ảnh (chỉ lưu trên máy): `exercise-0.1.jpg`
