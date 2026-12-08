'use client';

import { Moon, Sun } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useKloopTheme } from '@/lib/theme';
import messages from '@/messages/pt-BR.json';

export function ThemeToggle() {
  const { dark, toggleDark } = useKloopTheme();

  return (
    <Button
      type="button"
      variant="ghost"
      size="icon"
      onClick={toggleDark}
      aria-label={messages.common.toggleTheme}
    >
      {dark ? (
        <Sun className="h-4 w-4" aria-hidden="true" />
      ) : (
        <Moon className="h-4 w-4" aria-hidden="true" />
      )}
    </Button>
  );
}

export function ThemeBootstrap() {
  useKloopTheme();
  return null;
}
