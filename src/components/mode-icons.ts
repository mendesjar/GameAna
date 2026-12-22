import { HeartbeatIcon, HeartIcon, TimerIcon, UsersIcon, type Icon } from '@phosphor-icons/react';

import type { ModeKey } from '../game/types';

export const MODE_ICONS: Record<ModeKey, Icon> = {
  classico: HeartIcon,
  relogio: TimerIcon,
  coracoes: HeartbeatIcon,
  duelo: UsersIcon,
};
