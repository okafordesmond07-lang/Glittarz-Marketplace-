import { useState } from 'react';
import {
  Baby,
  Briefcase,
  Coffee,
  Headphones,
  HeartPulse,
  Laptop,
  Package,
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
    case 'cat-electronics':
      return { Icon: Headphones, tone: 'from-[#18181B] via-[#262420] to-[#111113]', accent: '#F2B529', label: 'Audio Studio' };
    case 'cat-phones':
      return { Icon: Smartphone, tone: 'from-[#1D1D21] via-[#2A261E] to-[#111113]', accent: '#DFBA6B', label: 'Mobile Gear' };
    case 'cat-fashion':
      return { Icon: Shirt, tone: 'from-[#EFECE4] via-[#E5DFD2] to-[#DDD5C5]', accent: '#111113', label: 'Tailored Apparel', light: true };
    case 'cat-beauty':
      return { Icon: Sparkles, tone: 'from-[#F3EDE0] via-[#E9DFC9] to-[#DFD1B5]', accent: '#8A5B06', label: 'Botanical Care', light: true };
    case 'cat-home':
      return { Icon: Coffee, tone: 'from-[#EAE6DE] via-[#DED7CA] to-[#D4CBB9]', accent: '#111113', label: 'Home & Kitchen', light: true };
    case 'cat-appliances':
      return { Icon: Zap, tone: 'from-[#171719] via-[#23211D] to-[#0D0D0E]', accent: '#F2B529', label: 'Power & Appliances' };
    case 'cat-watches':
      return { Icon: Watch, tone: 'from-[#161513] via-[#292319] to-[#0F0F10]', accent: '#F2B529', label: 'Horology' };
    case 'cat-bags':
      return { Icon: ShoppingBag, tone: 'from-[#EFECE6] via-[#E4DEC9] to-[#D8CEB6]', accent: '#111113', label: 'Leather Goods', light: true };
    case 'cat-wellness':
      return { Icon: HeartPulse, tone: 'from-[#1C1E1B] via-[#262922] to-[#121311]', accent: '#DFBA6B', label: 'Wellness' };
    case 'cat-groceries':
      return { Icon: Package, tone: 'from-[#F4EFE4] via-[#EAE0CB] to-[#DFD0B1]', accent: '#7A5106', label: 'Artisanal Pantry', light: true };
    case 'cat-baby':
      return { Icon: Baby, tone: 'from-[#F6F2EA] via-[#EDE6D8] to-[#E3D9C6]', accent: '#6B490A', label: 'Baby & Kids', light: true };
    case 'cat-office':
      return { Icon: Laptop, tone: 'from-[#191A1E] via-[#24252B] to-[#111114]', accent: '#F2B529', label: 'Workspace' };
    default:
      return { Icon: Briefcase, tone: 'from-[#EFECE6] via-[#E5DFD2] to-[#DBD3C3]', accent: '#111113', label: 'Curated Goods', light: true };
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
      className={`${className} bg-gradient-to-br ${art.tone} flex flex-col justify-between p-6 select-none relative overflow-hidden`}
      aria-label={alt}
    >
      <div className="flex items-center justify-between">
        <span
          className={`text-[11px] font-medium tracking-[0.14em] uppercase ${
            art.light ? 'text-[#52525B]' : 'text-[#DFBA6B]'
          }`}
        >
          {art.label}
        </span>
        {sku && (
          <span
            className={`font-mono text-[11px] tabular-nums ${
              art.light ? 'text-[#71717A]' : 'text-white/55'
            }`}
          >
            {sku}
          </span>
        )}
      </div>

      <div className="flex items-center justify-center my-4">
        <div
          className={`w-20 h-20 rounded-full flex items-center justify-center border ${
            art.light
              ? 'border-[#111113]/12 bg-white/55'
              : 'border-[#F2B529]/30 bg-white/5'
          }`}
        >
          <Icon className="w-9 h-9" style={{ color: art.accent }} strokeWidth={1.5} />
        </div>
      </div>

      <div className="border-t pt-3 flex items-end justify-between gap-2 border-current/10">
        <p
          className={`font-display text-lg font-semibold leading-tight line-clamp-1 ${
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
