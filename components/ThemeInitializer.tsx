'use client';

import { useEffect } from 'react';

export default function ThemeInitializer({ theme }: { theme: string }) {
  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
  }, [theme]);

  return null;
}
