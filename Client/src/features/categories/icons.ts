import {
  Baby,
  BookOpen,
  Briefcase,
  Camera,
  Church,
  Clapperboard,
  Coffee,
  Gamepad2,
  GraduationCap,
  HeartHandshake,
  Laptop,
  type LucideIcon,
  Mic,
  Mountain,
  Music,
  Palette,
  Shirt,
  Tag,
  Trophy,
  Users,
} from 'lucide-react';

/** The server stores the key; an unknown one is drawn as a tag. */
export const CATEGORY_ICONS: Record<string, { label: string; icon: LucideIcon }> = {
  music: { label: 'Music', icon: Music },
  mic: { label: 'Microphone', icon: Mic },
  film: { label: 'Film', icon: Clapperboard },
  palette: { label: 'Art', icon: Palette },
  camera: { label: 'Camera', icon: Camera },
  shirt: { label: 'Fashion', icon: Shirt },
  briefcase: { label: 'Business', icon: Briefcase },
  laptop: { label: 'Laptop', icon: Laptop },
  'graduation-cap': { label: 'Learning', icon: GraduationCap },
  book: { label: 'Book', icon: BookOpen },
  coffee: { label: 'Coffee', icon: Coffee },
  trophy: { label: 'Trophy', icon: Trophy },
  mountain: { label: 'Outdoors', icon: Mountain },
  game: { label: 'Games', icon: Gamepad2 },
  users: { label: 'People', icon: Users },
  charity: { label: 'Charity', icon: HeartHandshake },
  church: { label: 'Faith', icon: Church },
  baby: { label: 'Children', icon: Baby },
};

export const categoryIcon = (name: string | null): LucideIcon =>
  (name && Object.hasOwn(CATEGORY_ICONS, name) && CATEGORY_ICONS[name].icon) || Tag;
