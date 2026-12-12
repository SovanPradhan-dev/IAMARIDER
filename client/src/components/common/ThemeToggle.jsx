import { useState } from 'react';
import { Moon, Sun } from 'lucide-react';
import { useTheme } from '../../lib/theme.jsx';

export default function ThemeToggle() {
  const { theme, toggleTheme } = useTheme();
  const [isToggling, setIsToggling] = useState(false);

  return (
    <button
      type="button"
      onClick={() => {
        setIsToggling(true);
        toggleTheme();
        setTimeout(() => setIsToggling(false), 300);
      }}
      aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
      className="rounded-lg p-2 text-slate-600 dark:text-slate-300 transition hover:bg-slate-100 dark:hover:bg-slate-800"
    >
      <span className="flex items-center gap-1">
        {theme === 'dark' ? (
          <Sun size={16} className={isToggling ? 'animate-spin' : ''} />
        ) : (
          <Moon size={16} className={isToggling ? 'animate-spin' : ''} />
        )}
      </span>
    </button>
  );
}
