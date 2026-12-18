import { Moon, Sun } from 'lucide-react';
import { useTheme } from '../../context/useTheme';

const ThemeToggle = ({ compact = false }) => {
  const { theme, mode, toggleTheme } = useTheme();
  const nextTheme = theme === 'dark' ? 'light' : 'dark';
  const Icon = theme === 'dark' ? Sun : Moon;

  return (
    <button type="button" className={`theme-toggle ${compact ? 'theme-toggle-compact' : ''}`}
      onClick={toggleTheme} aria-label={`Switch to ${nextTheme} theme`}
      title={`Current: ${theme} (${mode}); switch to ${nextTheme}`}>
      <Icon size={15} />
      {!compact && <span>{theme === 'dark' ? 'Light' : 'Dark'} mode</span>}
    </button>
  );
};

export default ThemeToggle;
