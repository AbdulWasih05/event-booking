import { Drama, Music, Presentation, Trophy, type LucideIcon } from 'lucide-react';
import type { Category } from '../api/types';

/** The icon that goes with each category's name, on the tickets and on the browse chips. */
export const CATEGORY_ICONS: Record<Category, LucideIcon> = {
  concert: Music,
  conference: Presentation,
  sports: Trophy,
  theatre: Drama,
};
