import { useEffect, useState } from 'react';

const preferenceKey = 'eleva_climate_animations';
const reducedMotionQuery = '(prefers-reduced-motion: reduce)';

export function useClimateAnimations() {
  const [override, setOverride] = useState<boolean | null>(() => {
    try {
      const saved = window.localStorage.getItem(preferenceKey);
      if (saved === 'on') return true;
      if (saved === 'off') return false;
    } catch {
      // The control still works for the current session.
    }
    return null;
  });
  const [reducedMotion, setReducedMotion] = useState(() => window.matchMedia(reducedMotionQuery).matches);

  useEffect(() => {
    const preference = window.matchMedia(reducedMotionQuery);
    const update = () => setReducedMotion(preference.matches);
    preference.addEventListener('change', update);
    return () => preference.removeEventListener('change', update);
  }, []);

  const animationsEnabled = override ?? !reducedMotion;

  function toggleAnimations() {
    const next = !animationsEnabled;
    setOverride(next);
    try {
      window.localStorage.setItem(preferenceKey, next ? 'on' : 'off');
    } catch {
      // Keep the in-memory preference when storage is unavailable.
    }
  }

  return { animationsEnabled, toggleAnimations };
}
