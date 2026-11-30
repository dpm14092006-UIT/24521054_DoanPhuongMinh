import { memo } from "react";
import { Moon, Sun } from "lucide-react";
import { useAppDispatch } from "./AppProvider.jsx";

const ThemeToggle = memo(function ThemeToggle() {
  const dispatch = useAppDispatch();

  return (
    <button
      className="icon-button theme-toggle"
      type="button"
      aria-label="Toggle color theme"
      onClick={() => dispatch({ type: "TOGGLE_THEME" })}
    >
      <Sun aria-hidden="true" className="theme-toggle__light" size={18} />
      <Moon aria-hidden="true" className="theme-toggle__dark" size={18} />
      <span>Theme</span>
    </button>
  );
});

export default ThemeToggle;
