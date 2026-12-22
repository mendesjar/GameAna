import { useEffect, useState } from 'react';

import { Sound } from '../lib/sound';

export const useSoundEnabled = () => {
  const [enabled, setEnabled] = useState(Sound.isEnabled());
  useEffect(() => Sound.subscribe(setEnabled), []);
  return [enabled, () => Sound.toggle()] as const;
};
