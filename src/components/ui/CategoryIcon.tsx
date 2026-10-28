import React from 'react';
import {
  Utensils,
  Fuel,
  Home,
  Building2,
  ShoppingBasket,
  ShoppingBag,
  Zap,
  HeartPulse,
  Tv,
  GraduationCap,
  Film,
  Layers,
  Coffee,
  Car,
  Plane,
  Smartphone,
  Wifi,
  Gift,
  Dumbbell,
  Briefcase,
  Wrench,
  BookOpen,
  Music,
  ShieldCheck,
  TrendingUp,
  Wallet,
  type LucideIcon,
} from 'lucide-react';

const ICON_MAP: Record<string, LucideIcon> = {
  Utensils,
  Fuel,
  Home,
  Building2,
  ShoppingBasket,
  ShoppingBag,
  Zap,
  HeartPulse,
  Tv,
  GraduationCap,
  Film,
  Layers,
  Coffee,
  Car,
  Plane,
  Smartphone,
  Wifi,
  Gift,
  Dumbbell,
  Briefcase,
  Wrench,
  BookOpen,
  Music,
  ShieldCheck,
  TrendingUp,
  Wallet,
};

interface CategoryIconProps {
  name?: string;
  color?: string;
  size?: number;
  className?: string;
  withBadge?: boolean;
  badgeSize?: 'sm' | 'md' | 'lg';
}

export const CategoryIcon: React.FC<CategoryIconProps> = ({
  name = 'Layers',
  color = '#059669',
  size = 16,
  className = '',
  withBadge = false,
  badgeSize = 'md',
}) => {
  const IconComponent = ICON_MAP[name] || Layers;

  if (!withBadge) {
    return <IconComponent size={size} className={className} style={{ color }} />;
  }

  const dimensions =
    badgeSize === 'sm'
      ? 'w-7 h-7 rounded-lg'
      : badgeSize === 'lg'
        ? 'w-11 h-11 rounded-xl'
        : 'w-9 h-9 rounded-xl';

  const iconPx = badgeSize === 'sm' ? 14 : badgeSize === 'lg' ? 20 : 17;

  return (
    <span
      className={`inline-flex items-center justify-center shrink-0 transition-transform ${dimensions} ${className}`}
      style={{
        backgroundColor: `${color}16`,
        color: color,
        border: `1px solid ${color}28`,
      }}
      aria-hidden="true"
    >
      <IconComponent size={iconPx} strokeWidth={2} />
    </span>
  );
};

