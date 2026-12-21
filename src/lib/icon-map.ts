import type { LucideIcon } from "lucide-react";
import {
  Wallet,
  Banknote,
  CreditCard,
  PiggyBank,
  Layers,
  Landmark,
  Building2,
  Smartphone,
  Coins,
  Utensils,
  Car,
  ShoppingBag,
  Clapperboard,
  GraduationCap,
  Home,
  Repeat,
  HeartPulse,
  Plug,
  Plane,
  MoreHorizontal,
  Briefcase,
  Laptop,
  TrendingUp,
  Gift,
  Target,
  Tag,
} from "lucide-react";

/**
 * Single source of truth mapping a stored icon key (kebab-case string, as
 * saved on accounts/categories/goals) to its Lucide component. Shared
 * across every feature so adding a new icon option is a one-line change
 * here rather than touching each feature's UI.
 */
export const ICON_MAP: Record<string, LucideIcon> = {
  wallet: Wallet,
  banknote: Banknote,
  "credit-card": CreditCard,
  "piggy-bank": PiggyBank,
  layers: Layers,
  landmark: Landmark,
  building: Building2,
  smartphone: Smartphone,
  coins: Coins,
  utensils: Utensils,
  car: Car,
  "shopping-bag": ShoppingBag,
  clapperboard: Clapperboard,
  "graduation-cap": GraduationCap,
  home: Home,
  repeat: Repeat,
  "heart-pulse": HeartPulse,
  plug: Plug,
  plane: Plane,
  "more-horizontal": MoreHorizontal,
  briefcase: Briefcase,
  laptop: Laptop,
  "trending-up": TrendingUp,
  gift: Gift,
  target: Target,
  tag: Tag,
};

export const DEFAULT_ICON: LucideIcon = Tag;

export function getIcon(key: string): LucideIcon {
  return ICON_MAP[key] ?? DEFAULT_ICON;
}

/** Curated icon choices offered in the account form. */
export const ACCOUNT_ICON_OPTIONS = [
  "wallet",
  "banknote",
  "credit-card",
  "piggy-bank",
  "landmark",
  "building",
  "smartphone",
  "coins",
  "layers",
] as const;

/** Curated icon choices offered in the savings goal form. */
export const GOAL_ICON_OPTIONS = [
  "piggy-bank",
  "plane",
  "home",
  "graduation-cap",
  "gift",
  "target",
  "car",
  "laptop",
  "heart-pulse",
  "briefcase",
] as const;
