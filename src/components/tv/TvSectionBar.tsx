"use client";

import type { SectionFeed } from "@/lib/types";

export default function TvSectionBar({
  sections,
  activeId,
  canMoveLeft,
  canMoveRight,
  onSelect,
  onAdd,
  onDelete,
  onMove,
  deleteArmed,
}: {
  sections: SectionFeed[];
  activeId: string | null;
  canMoveLeft: boolean;
  canMoveRight: boolean;
  onSelect: (id: string) => void;
  onAdd: () => void;
  onDelete: () => void;
  onMove: (direction: -1 | 1) => void;
  deleteArmed: boolean;
}) {
  const active = sections.some((section) => section.section.id === activeId);

  return (
    <nav
      aria-label="Sections"
      className="mb-8 flex items-center gap-2 overflow-x-auto py-1"
    >
      {sections.map((section) => {
        const current = section.section.id === activeId;
        return (
          <button
            key={section.section.id}
            data-focusable
            onClick={() => onSelect(section.section.id)}
            aria-current={current ? "true" : undefined}
            className={`shrink-0 rounded-full border px-4 py-2 text-sm transition duration-[220ms] focus:scale-[1.06] focus:outline-none focus:ring-2 focus:ring-white/80 ${
              current
                ? "border-white/20 bg-white/15 text-white"
                : "border-transparent text-white/60 hover:text-white focus:text-white"
            }`}
          >
            {section.section.name}
          </button>
        );
      })}

      <button
        data-focusable
        onClick={onAdd}
        className="shrink-0 rounded-full border border-white/15 bg-white/5 px-4 py-2 text-sm text-white/70 transition duration-[220ms] focus:scale-[1.06] focus:outline-none focus:ring-2 focus:ring-white/80 focus:text-white"
      >
        + Section
      </button>

      {active && (
        <>
          <span aria-hidden className="mx-2 h-6 w-px shrink-0 bg-white/10" />
          <button
            data-focusable
            onClick={() => onMove(-1)}
            aria-label="Move section left"
            aria-disabled={!canMoveLeft}
            className={`shrink-0 rounded-full border border-white/15 bg-white/5 px-4 py-2 text-sm transition duration-[220ms] focus:scale-[1.06] focus:outline-none focus:ring-2 focus:ring-white/80 ${
              canMoveLeft ? "text-white/70 focus:text-white" : "text-white/25"
            }`}
          >
            Move ←
          </button>
          <button
            data-focusable
            onClick={() => onMove(1)}
            aria-label="Move section right"
            aria-disabled={!canMoveRight}
            className={`shrink-0 rounded-full border border-white/15 bg-white/5 px-4 py-2 text-sm transition duration-[220ms] focus:scale-[1.06] focus:outline-none focus:ring-2 focus:ring-white/80 ${
              canMoveRight ? "text-white/70 focus:text-white" : "text-white/25"
            }`}
          >
            Move →
          </button>
          <button
            data-focusable
            onClick={onDelete}
            className={`shrink-0 rounded-full border px-4 py-2 text-sm transition duration-[220ms] focus:scale-[1.06] focus:outline-none focus:ring-2 focus:ring-white/80 ${
              deleteArmed
                ? "border-red-300/60 bg-red-500/30 text-red-50"
                : "border-red-300/20 bg-red-500/10 text-red-200"
            }`}
          >
            {deleteArmed ? "Confirm delete" : "Delete"}
          </button>
        </>
      )}
    </nav>
  );
}
