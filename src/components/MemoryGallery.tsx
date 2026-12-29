import { useEffect, useRef, useState } from 'react';
import type { MemoryItem } from '../content';

interface MemoryGalleryProps {
  heading: string;
  hint: string;
  memories: MemoryItem[];
}

function photoUrl(image: string): string {
  return `${import.meta.env.BASE_URL}photos/${image.replace(/^\/+/, '')}`;
}

export default function MemoryGallery({
  heading,
  hint,
  memories,
}: MemoryGalleryProps) {
  const sectionRef = useRef<HTMLElement | null>(null);
  const scrollerRef = useRef<HTMLDivElement | null>(null);
  const cardRefs = useRef<(HTMLElement | null)[]>([]);
  const [activeIndex, setActiveIndex] = useState(0);
  const [failedImages, setFailedImages] = useState<Record<string, true>>({});
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const node = sectionRef.current;
    if (!node || typeof IntersectionObserver === 'undefined') {
      setVisible(true);
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setVisible(true);
          observer.disconnect();
        }
      },
      { threshold: 0.16 },
    );

    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  const handleScroll = () => {
    const scroller = scrollerRef.current;
    if (!scroller) return;
    const scrollerRect = scroller.getBoundingClientRect();
    const center = scrollerRect.left + scrollerRect.width / 2;
    let closest = 0;
    let minDistance = Number.POSITIVE_INFINITY;

    cardRefs.current.forEach((card, index) => {
      if (!card) return;
      const rect = card.getBoundingClientRect();
      const cardCenter = rect.left + rect.width / 2;
      const distance = Math.abs(center - cardCenter);
      if (distance < minDistance) {
        minDistance = distance;
        closest = index;
      }
    });

    setActiveIndex(closest);
  };

  const scrollToCard = (index: number) => {
    const card = cardRefs.current[index];
    if (!card) return;
    card.scrollIntoView({
      behavior: 'smooth',
      inline: 'center',
      block: 'nearest',
    });
  };

  return (
    <section
      id="memories"
      ref={sectionRef}
      aria-label={heading}
      className={`mx-auto w-full max-w-md py-16 transition-all duration-700 ease-out ${
        visible ? 'translate-y-0 opacity-100' : 'translate-y-6 opacity-0'
      }`}
    >
      <div className="px-6 text-center">
        <p className="text-[0.68rem] font-semibold uppercase tracking-[0.26em] text-pink-soft">
          {hint}
        </p>
        <h2 className="font-display text-pink-gradient mt-2 pr-1 text-[clamp(2rem,9vw,2.6rem)] leading-tight font-medium italic">
          {heading}
        </h2>
      </div>

      <div
        ref={scrollerRef}
        data-no-firework
        onScroll={handleScroll}
        className="no-scrollbar mt-7 flex snap-x snap-mandatory gap-4 overflow-x-auto px-[calc(50%-min(39vw,150px))] pb-3 pt-1"
      >
        {memories.map((item, index) => {
          const showPhoto = Boolean(item.image) && !failedImages[item.id];
          return (
            <article
              key={item.id}
              ref={(el) => {
                cardRefs.current[index] = el;
              }}
              className="w-[78vw] max-w-[300px] shrink-0 snap-center rounded-[1.5rem] border border-pink/25 bg-white/[0.06] p-3 pb-4 shadow-[0_18px_45px_rgba(0,0,0,0.42)] backdrop-blur-sm"
            >
              <div className="relative aspect-[4/5] w-full overflow-hidden rounded-[1rem] border border-pink/20 bg-[linear-gradient(155deg,rgba(45,28,70,0.92)_0%,rgba(21,25,58,0.96)_55%,rgba(131,24,67,0.52)_100%)]">
                {showPhoto && item.image ? (
                  <img
                    src={photoUrl(item.image)}
                    alt={item.caption}
                    loading="lazy"
                    onError={() =>
                      setFailedImages((prev) => ({ ...prev, [item.id]: true }))
                    }
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <div className="flex h-full w-full flex-col items-center justify-center p-6 text-center">
                    <div className="flex h-full w-full flex-col items-center justify-center rounded-[0.8rem] border border-dashed border-pink/55 px-4">
                      <svg
                        width="32"
                        height="32"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="1.5"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        aria-hidden="true"
                        className="text-pink-soft/85"
                      >
                        <rect x="3" y="5" width="18" height="14" rx="2.5" />
                        <circle cx="8.5" cy="10" r="1.5" />
                        <path d="m21 15-4.5-4.5a1.5 1.5 0 0 0-2.1 0L7 18" />
                      </svg>
                      <span className="mt-3 text-[0.68rem] font-semibold uppercase tracking-[0.22em] text-pink-soft">
                        Photo slot
                      </span>
                      <span className="mt-1.5 text-xs text-ink/65">
                        {item.date}
                      </span>
                    </div>
                  </div>
                )}
              </div>

              <div className="mt-3.5 px-1 text-center">
                <p className="text-[0.68rem] font-semibold uppercase tracking-[0.2em] text-pink-soft">
                  {item.date}
                </p>
                <p className="mt-1 text-sm leading-relaxed text-ink/85">
                  {item.caption}
                </p>
              </div>
            </article>
          );
        })}
      </div>

      <div
        data-no-firework
        role="tablist"
        aria-label="Memory cards"
        className="mt-3 flex items-center justify-center gap-1"
      >
        {memories.map((item, index) => {
          const isActive = index === activeIndex;
          return (
            <button
              key={item.id}
              type="button"
              role="tab"
              aria-selected={isActive}
              aria-label={`Show ${item.date}`}
              onClick={() => scrollToCard(index)}
              className="flex h-8 w-8 cursor-pointer touch-manipulation items-center justify-center rounded-full"
            >
              <span
                className={`block h-1.5 rounded-full transition-all duration-300 ${
                  isActive ? 'w-5 bg-pink' : 'w-1.5 bg-ink/30'
                }`}
              />
            </button>
          );
        })}
      </div>
    </section>
  );
}
