"use client";

import { useEffect, useRef, useState, type MutableRefObject } from "react";
import type { SectionFeed } from "@/lib/types";

type SectionMenu = {
  sectionId: string;
  top: number;
  left: number;
};

const MENU_WIDTH = 176;
const LONG_PRESS_MS = 500;

export default function TvSectionBar({
  sections,
  activeId,
  onSelect,
  onAdd,
  onEdit,
  onStartMove,
  onDelete,
  menuBackRef,
}: {
  sections: SectionFeed[];
  activeId: string | null;
  onSelect: (id: string) => void;
  onAdd: () => void;
  onEdit: (id: string) => void;
  onStartMove: (id: string) => void;
  onDelete: (id: string) => void;
  menuBackRef: MutableRefObject<(() => boolean) | null>;
}) {
  const [menu, setMenu] = useState<SectionMenu | null>(null);
  const tabRefs = useRef(new Map<string, HTMLButtonElement>());
  const menuRef = useRef<HTMLDivElement | null>(null);
  const holdTimer = useRef<number | null>(null);

  function cancelHold() {
    if (holdTimer.current === null) return;
    window.clearTimeout(holdTimer.current);
    holdTimer.current = null;
  }

  function startHold(sectionId: string, element: HTMLElement) {
    cancelHold();
    holdTimer.current = window.setTimeout(() => {
      holdTimer.current = null;
      const rect = element.getBoundingClientRect();
      setMenu({
        sectionId,
        top: Math.round(rect.bottom + 8),
        left: Math.round(
          Math.min(Math.max(rect.left, 16), window.innerWidth - MENU_WIDTH - 16)
        ),
      });
    }, LONG_PRESS_MS);
  }

  useEffect(() => {
    return () => {
      if (holdTimer.current !== null) window.clearTimeout(holdTimer.current);
    };
  }, []);

  useEffect(() => {
    if (!menu) return;
    menuRef.current?.querySelector<HTMLElement>("[data-focusable]")?.focus();

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key !== "Escape" && event.key !== "GoBack") return;
      event.preventDefault();
      event.stopPropagation();
      setMenu(null);
      tabRefs.current.get(menu!.sectionId)?.focus();
    }

    window.addEventListener("keydown", handleKeyDown, true);
    return () => window.removeEventListener("keydown", handleKeyDown, true);
  }, [menu]);

  function closeMenu() {
    if (!menu) return;
    setMenu(null);
    tabRefs.current.get(menu.sectionId)?.focus();
  }

  useEffect(() => {
    menuBackRef.current = () => {
      if (!menu) return false;
      closeMenu();
      return true;
    };
    return () => {
      menuBackRef.current = null;
    };
  }, [menu, menuBackRef]);

  function choose(action: "edit" | "move" | "delete") {
    if (!menu) return;
    const sectionId = menu.sectionId;
    setMenu(null);
    tabRefs.current.get(sectionId)?.focus();
    if (action === "edit") onEdit(sectionId);
    else if (action === "move") onStartMove(sectionId);
    else onDelete(sectionId);
  }

  return (
    <>
      <nav
        aria-label="Sections"
        className="mb-8 flex items-center gap-2 overflow-x-auto py-1"
      >
        {sections.map((section) => {
          const current = section.section.id === activeId;
          return (
            <button
              key={section.section.id}
              ref={(element) => {
                if (element) tabRefs.current.set(section.section.id, element);
                else tabRefs.current.delete(section.section.id);
              }}
              data-focusable
              onClick={() => onSelect(section.section.id)}
              onKeyDown={(event) => {
                if (event.key !== "Enter" && event.key !== " ") return;
                if (event.repeat) return;
                startHold(section.section.id, event.currentTarget);
              }}
              onKeyUp={cancelHold}
              onBlur={cancelHold}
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
      </nav>

      {menu && (
        <>
          <div className="fixed inset-0 z-40" onClick={closeMenu} />
          <div
            ref={menuRef}
            data-focus-scope
            role="menu"
            aria-label="Section options"
            style={{ top: menu.top, left: menu.left, width: MENU_WIDTH }}
            className="fixed z-50 overflow-hidden rounded-2xl border border-white/15 bg-[#15131a] py-1 shadow-2xl"
          >
            <button
              data-focusable
              role="menuitem"
              onClick={() => choose("edit")}
              className="block w-full px-4 py-2 text-left text-sm text-white/80 transition focus:bg-white/15 focus:text-white focus:outline-none"
            >
              Edit
            </button>
            <button
              data-focusable
              role="menuitem"
              onClick={() => choose("move")}
              className="block w-full px-4 py-2 text-left text-sm text-white/80 transition focus:bg-white/15 focus:text-white focus:outline-none"
            >
              Move
            </button>
            <button
              data-focusable
              role="menuitem"
              onClick={() => choose("delete")}
              className="block w-full px-4 py-2 text-left text-sm text-red-200 transition focus:bg-red-500/30 focus:text-red-50 focus:outline-none"
            >
              Delete
            </button>
          </div>
        </>
      )}
    </>
  );
}
