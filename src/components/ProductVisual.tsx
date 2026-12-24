import { useState } from 'react';
import {
  Baby,
  Briefcase,
  Coffee,
  Footprints,
  Headphones,
  Home,
  Laptop,
  Shirt,
  ShoppingBag,
  Smartphone,
  Sparkles,
  Watch,
  Zap,
} from 'lucide-react';

interface ProductVisualProps {
  src?: string;
  alt: string;
  categoryId: string;
  title: string;
  sku?: string;
  className?: string;
}

function getCategoryArtwork(categoryId: string) {
  switch (categoryId) {
    case 'cat-home-living':
      return { Icon: Home, tone: 'from-[#EFECE4] via-[#E5DFD2] to-[#DBD3C3]', accent: '#111113', label: 'Home & Living', light: true };
    case 'cat-kitchen-dining':
      return { Icon: Coffee, tone: 'from-[#EAE6DE] via-[#DED7CA] to-[#D4CBB9]', accent: '#111113', label: 'Kitchen & Dining', light: true };
    case 'cat-home-appliances':
      return { Icon: Zap, tone: 'from-[#171719] via-[#23211D] to-[#0D0D0E]', accent: '#F2B529', label: 'Home Appliances' };
    case 'cat-electronics':
      return { Icon: Headphones, tone: 'from-[#18181B] via-[#262420] to-[#111113]', accent: '#F2B529', label: 'Electronics' };
    case 'cat-phones-tablets':
      return { Icon: Smartphone, tone: 'from-[#1D1D21] via-[#2A261E] to-[#111113]', accent: '#DFBA6B', label: 'Phones & Tablets' };
    case 'cat-computers-accessories':
      return { Icon: Laptop, tone: 'from-[#191A1E] via-[#24252B] to-[#111114]', accent: '#F2B529', label: 'Computers' };
    case 'cat-fashion-clothing':
      return { Icon: Shirt, tone: 'from-[#EFECE4] via-[#E5DFD2] to-[#DDD5C5]', accent: '#111113', label: 'Fashion & Clothing', light: true };
    case 'cat-bags-luggage':
      return { Icon: ShoppingBag, tone: 'from-[#EFECE6] via-[#E4DEC9] to-[#D8CEB6]', accent: '#111113', label: 'Bags & Luggage', light: true };
    case 'cat-shoes-footwear':
      return { Icon: Footprints, tone: 'from-[#1B1917] via-[#2A2520] to-[#121110]', accent: '#DFBA6B', label: 'Shoes & Footwear' };
    case 'cat-beauty-personal-care':
      return { Icon: Sparkles, tone: 'from-[#F3EDE0] via-[#E9DFC9] to-[#DFD1B5]', accent: '#8A5B06', label: 'Beauty & Care', light: true };
    case 'cat-fashion-accessories':
      return { Icon: Watch, tone: 'from-[#161513] via-[#292319] to-[#0F0F10]', accent: '#F2B529', label: 'Accessories' };
    case 'cat-kids-toys-school':
      return { Icon: Baby, tone: 'from-[#F6F2EA] via-[#EDE6D8] to-[#E3D9C6]', accent: '#6B490A', label: 'Kids & School', light: true };
    default:
      return { Icon: Briefcase, tone: 'from-[#EFECE6] via-[#E5DFD2] to-[#DBD3C3]', accent: '#111113', label: 'Glittarz', light: true };
  }
}

export function ProductVisual({
  src,
  alt,
  categoryId,
  title,
  sku,
  className = 'w-full h-full',
}: ProductVisualProps) {
  const [failed, setFailed] = useState(false);

  if (src && !failed) {
    return (
      <img
        src={src}
        alt={alt}
        referrerPolicy="no-referrer"
        onError={() => setFailed(true)}
        className={`${className} object-cover`}
      />
    );
  }

  const art = getCategoryArtwork(categoryId);
  const Icon = art.Icon;

  return (
    <div
      className={`${className} bg-gradient-to-br ${art.tone} flex flex-col justify-between p-5 select-none relative overflow-hidden`}
      aria-label={alt}
    >
      <div className="flex items-center justify-between gap-2">
        <span
          className={`text-[10px] font-medium tracking-[0.14em] uppercase truncate ${
            art.light ? 'text-[#52525B]' : 'text-[#DFBA6B]'
          }`}
        >
          {art.label}
        </span>
        {sku && (
          <span
            className={`font-mono text-[10px] tabular-nums shrink-0 ${
              art.light ? 'text-[#71717A]' : 'text-white/55'
            }`}
          >
            {sku}
          </span>
        )}
      </div>

      <div className="flex items-center justify-center my-3">
        <div
          className={`w-16 h-16 rounded-full flex items-center justify-center border ${
            art.light
              ? 'border-[#111113]/12 bg-white/55'
              : 'border-[#F2B529]/30 bg-white/5'
          }`}
        >
          <Icon className="w-7 h-7" style={{ color: art.accent }} strokeWidth={1.5} />
        </div>
      </div>

      <div className="border-t pt-2.5 flex items-end justify-between gap-2 border-current/10">
        <p
          className={`font-display text-base font-semibold leading-tight line-clamp-1 ${
            art.light ? 'text-[#111113]' : 'text-white'
          }`}
        >
          {title}
        </p>
        <span
          className={`text-[10px] tracking-[0.16em] uppercase shrink-0 ${
            art.light ? 'text-[#71717A]' : 'text-[#DFBA6B]/80'
          }`}
        >
          Glittarz
        </span>
      </div>
    </div>
  );
}
