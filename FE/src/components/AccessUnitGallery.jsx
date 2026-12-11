export default function AccessUnitGallery({ slides, selectedIndex, onSelect }) {
  const slide = slides[selectedIndex] || slides[0];
  if (!slide) return null;

  return (
    <section className="relative bg-[#18181B] text-white" aria-label="Storage units">
      <div className="relative h-64 sm:h-80 overflow-hidden">
        <img
          key={slide.media}
          src={slide.media}
          alt={slide.title}
          decoding="async"
          referrerPolicy="no-referrer"
          className="h-full w-full object-cover"
          onError={(event) => { event.currentTarget.style.visibility = "hidden"; }}
        />
        <div className="absolute inset-0 bg-gradient-to-t from-[#09090B]/90 via-[#09090B]/30 to-transparent" />
        <div className="absolute bottom-5 left-5 right-5 flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 className="font-display text-2xl sm:text-3xl font-black tracking-tight text-white tabular-nums">{slide.title}</h2>
            <p className="mt-1 text-xs sm:text-sm text-zinc-300">{slide.description}</p>
          </div>
          <span className="rounded-sm border border-zinc-700 bg-[#09090B]/90 px-2.5 py-1 font-mono text-xs font-bold text-zinc-200 tabular-nums">
            {selectedIndex + 1} / {slides.length}
          </span>
        </div>
      </div>
      <div className="flex gap-2 overflow-x-auto border-t border-zinc-800 bg-[#09090B] p-3">
        {slides.map((item, index) => (
          <button
            key={item.id}
            type="button"
            aria-pressed={index === selectedIndex}
            onClick={() => onSelect(item.id)}
            className={`min-h-[40px] shrink-0 rounded-md border px-4 py-2 font-mono text-xs font-bold tabular-nums transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3B82F6] cursor-pointer ${
              index === selectedIndex
                ? "border-[#3B82F6] bg-[#2563EB] text-white"
                : "border-zinc-800 bg-[#18181B] text-zinc-300 hover:border-zinc-600 hover:text-white"
            }`}
          >
            {item.title}
          </button>
        ))}
      </div>
    </section>
  );
}
