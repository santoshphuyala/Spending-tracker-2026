import {
  Baby,
  Book,
  Briefcase,
  Car,
  CircleDollarSign,
  Coffee,
  Dumbbell,
  Film,
  Gamepad2,
  Gift,
  GraduationCap,
  HeartPulse,
  Home,
  Laptop,
  Music,
  PawPrint,
  Phone,
  PiggyBank,
  Pill,
  Plane,
  Shirt,
  ShoppingBag,
  Store,
  Tag,
  TrendingUp,
  UtensilsCrossed,
  Wallet,
  Zap,
  type LucideIcon,
} from "lucide-react";

/** Category icon key -> Lucide component. Keys are persisted in
 *  Category.icon; unknown keys fall back to Tag. */
export const CATEGORY_ICONS: Record<string, LucideIcon> = {
  utensils: UtensilsCrossed,
  car: Car,
  "shopping-bag": ShoppingBag,
  home: Home,
  "heart-pulse": HeartPulse,
  "graduation-cap": GraduationCap,
  gamepad: Gamepad2,
  gift: Gift,
  briefcase: Briefcase,
  "trending-up": TrendingUp,
  "piggy-bank": PiggyBank,
  "circle-dollar": CircleDollarSign,
  wallet: Wallet,
  tag: Tag,
  coffee: Coffee,
  plane: Plane,
  shirt: Shirt,
  phone: Phone,
  zap: Zap,
  dumbbell: Dumbbell,
  baby: Baby,
  "paw-print": PawPrint,
  store: Store,
  laptop: Laptop,
  music: Music,
  film: Film,
  book: Book,
  pill: Pill,
};

export function CategoryIcon({
  icon,
  color,
  size = 18,
  className,
}: {
  icon: string;
  color: string;
  size?: number;
  className?: string;
}) {
  const Icon = CATEGORY_ICONS[icon] ?? Tag;
  return (
    <span
      className={`inline-flex shrink-0 items-center justify-center rounded-full p-1.5 ${className ?? ""}`}
      style={{ backgroundColor: `${color}22`, color }}
      aria-hidden
    >
      <Icon size={size} />
    </span>
  );
}
