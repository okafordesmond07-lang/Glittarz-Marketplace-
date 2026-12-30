import { ChevronLeft, ChevronRight } from 'lucide-react';
import { TouchEvent, useEffect, useMemo, useRef, useState } from 'react';
import { CATEGORY_REAL_SLIDES, CategoryRealSlide } from '../data/launchCatalog';
import { Category } from '../types';
import { ProductVisual } from './ProductVisual';

interface CategorySlideCardProps {
  category: Category;
  itemCount: number;
  onSelectCategory: (categoryId: string, subcategory?: string) => void;
}

export function CategorySlideCard({
  category,
  itemCount,
  onSelectCategory,
}: CategorySlideCardProps) {
  const slides: CategoryRealSlide[] = useMemo(() => {
    const preset = CATEGORY_REAL_SLIDES[category.id] || [];
    // If Admin uploaded a custom category image that differs from preset[0], show it first
    if (
      category.image &&
      !category.image.startsWith('/src/assets/images/') &&
      !preset.some((s) => s.imageUrl === category.image)
    ) {
      return [
        {
          imageUrl: category.image,
          label: category.name,
          subcategory: category.subcategories[0] || '',
          fit: 'cover',
        },
        ...preset,
      ];
    }
    if (preset.length > 0) return preset;
    return [
      {
        imageUrl: category.image || '',
        label: category.name,
        subcategory: category.subcategories[0] || '',
        fit: 'cover',
      },
    ];
  }, [category]);

  const [index, setIndex] = useState(0);
  const [hovered, setHovered] = useState(false);
  const touchStartX = useRef<number | null>(null);

  const safeIndex = index % Math.max(slides.length, 1);
  const currentSlide = slides[safeIndex];

  // Gentle Temu-style auto-slide when user hovers over the category card
  useEffect(() => {
    if (!hovered || slides.length <= 1) return;
    const timer = window.setInterval(() => {
      setIndex((prev) => (prev + 1) % slides.length);
    }, 2400);
    return () => window.clearInterval(timer);
  }, [hovered, slides.length]);

  const goPrev = () => setIndex((prev) => (prev - 1 + slides.length) % slides.length);
  const goNext = () => setIndex((prev) => (prev + 1) % slides.length);

  const handleTouchStart = (e: TouchEvent<HTMLDivElement>) => {
    touchStartX.current = e.touches[0]?.clientX ?? null;
  };

  const handleTouchEnd = (e: TouchEvent<HTMLDivElement>) => {
    if (touchStartX.current === null || slides.length <= 1) return;
    const delta = (e.changedTouches[0]?.clientX ?? touchStartX.current) - touchStartX.current;
    if (Math.abs(delta) > 32) {
      if (delta < 0) goNext();
      else goPrev();
    }
    touchStartX.current = null;
  };

  return (
    <div
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      className="group text-left bg-white border border-[#E5E3DD] hover:border-[#111113] transition-colors overflow-hidden flex flex-col"
    >
      {/* Real-Photo Sliding Carousel Viewport */}
      <div
        onTouchStart={handleTouchStart}
        onTouchEnd={handleTouchEnd}
        className="relative aspect-[4/3] w-full bg-white overflow-hidden border-b border-[#F0EFEA]"
      >
        <div
          className="flex h-full w-full transition-transform duration-300 ease-out"
          style={{ transform: `translateX(-${safeIndex * 100}%)` }}
        >
          {slides.map((slide, sIdx) => (
            <button
              key={`${slide.imageUrl}-${sIdx}`}
              type="button"
              onClick={() => onSelectCategory(category.id, slide.subcategory || undefined)}
              className="w-full h-full shrink-0 bg-white flex items-center justify-center overflow-hidden cursor-pointer relative"
              aria-label={`Browse ${category.name} — ${slide.label}`}
            >
              {slide.imageUrl ? (
                <img
                  src={slide.imageUrl}
                  alt={`${category.name} — ${slide.label}`}
                  referrerPolicy="no-referrer"
                  loading="lazy"
                  className={`w-full h-full transition-transform duration-300 group-hover:scale-[1.03] ${
                    slide.fit === 'contain' ? 'object-contain p-3 bg-white' : 'object-cover'
                  }`}
                />
              ) : (
                <ProductVisual
                  src=""
                  alt={category.name}
                  categoryId={category.id}
                  title={category.name}
                  className="w-full h-full"
                />
              )}
            </button>
          ))}
        </div>

        {/* Subtle Left / Right Slide Arrows */}
        {slides.length > 1 && (
          <>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                goPrev();
              }}
              aria-label={`Previous ${category.name} photo`}
              className="absolute left-2 top-1/2 -translate-y-1/2 w-8 h-8 rounded-full bg-white/90 hover:bg-[#111113] text-[#111113] hover:text-white border border-black/10 shadow-sm flex items-center justify-center opacity-85 sm:opacity-0 sm:group-hover:opacity-100 focus-visible:opacity-100 transition-opacity cursor-pointer"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                goNext();
              }}
              aria-label={`Next ${category.name} photo`}
              className="absolute right-2 top-1/2 -translate-y-1/2 w-8 h-8 rounded-full bg-white/90 hover:bg-[#111113] text-[#111113] hover:text-white border border-black/10 shadow-sm flex items-center justify-center opacity-85 sm:opacity-0 sm:group-hover:opacity-100 focus-visible:opacity-100 transition-opacity cursor-pointer"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </>
        )}

        {/* Bottom Caption Scrim & Slide Progress Bars */}
        <div className="pointer-events-none absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/70 via-black/30 to-transparent px-3 pt-6 pb-2 flex items-end justify-between gap-2">
          <span className="text-[11px] font-medium text-white truncate">
            {currentSlide?.label || category.name}
          </span>
          {slides.length > 1 && (
            <div className="pointer-events-auto flex items-center gap-1 shrink-0">
              {slides.map((s, sIdx) => (
                <button
                  key={`${s.label}-${sIdx}`}
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setIndex(sIdx);
                  }}
                  aria-label={`Show photo ${sIdx + 1} for ${category.name}`}
                  className={`h-1.5 rounded-full transition-all cursor-pointer ${
                    sIdx === safeIndex ? 'w-4 bg-[#F2B529]' : 'w-1.5 bg-white/60 hover:bg-white'
                  }`}
                />
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Category Details & Direct Subcategory Links */}
      <div className="p-4 flex-1 flex flex-col justify-between gap-2.5">
        <div>
          <button
            type="button"
            onClick={() => onSelectCategory(category.id)}
            className="w-full flex items-center justify-between gap-2 text-left cursor-pointer"
          >
            <h3 className="font-semibold text-sm text-[#111113] group-hover:text-[#8A5B06] transition-colors">
              {category.name}
            </h3>
            <span className="font-mono text-xs text-[#71717A] tabular-nums shrink-0">
              {itemCount} {itemCount === 1 ? 'item' : 'items'}
            </span>
          </button>
          <p className="text-xs text-[#52525B] mt-1 line-clamp-2">{category.description}</p>
        </div>

        <div className="flex flex-wrap items-center gap-x-2 gap-y-1 pt-2 border-t border-[#F0EFEA] text-[11px] text-[#71717A]">
          {category.subcategories.slice(0, 3).map((sub, idx) => (
            <span key={sub} className="inline-flex items-center gap-2">
              {idx > 0 && <span aria-hidden="true">·</span>}
              <button
                type="button"
                onClick={() => onSelectCategory(category.id, sub)}
                className="hover:text-[#111113] hover:underline cursor-pointer text-left"
              >
                {sub}
              </button>
            </span>
          ))}
        </div>
      </div>
    </div>
  );
}
