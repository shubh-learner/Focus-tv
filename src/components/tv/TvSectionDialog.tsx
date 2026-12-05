"use client";

import { useRef, useState } from "react";

export default function TvSectionDialog({
  initialName,
  onSave,
  onClose,
}: {
  initialName?: string;
  onSave: (name: string) => Promise<void>;
  onClose: () => void;
}) {
  const scopeRef = useRef<HTMLDivElement | null>(null);
  const editing = initialName !== undefined;
  const [name, setName] = useState(initialName ?? "");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    if (saving) return;

    const trimmed = name.trim();
    if (!trimmed) {
      setError("Section name is required");
      return;
    }

    setSaving(true);
    setError(null);
    try {
      await onSave(trimmed);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Couldn't save section");
      setSaving(false);
    }
  }

  function handleInputKeyDown(event: React.KeyboardEvent<HTMLInputElement>) {
    if (event.key !== "ArrowDown") return;
    event.preventDefault();
    scopeRef.current?.querySelector<HTMLElement>('button[type="submit"]')?.focus();
  }

  return (
    <div
      ref={scopeRef}
      data-focus-scope
      role="dialog"
      aria-modal="true"
      aria-label={editing ? "Edit section" : "Add section"}
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-8 backdrop-blur-md"
    >
      <form
        onSubmit={handleSubmit}
        onClick={(event) => event.stopPropagation()}
        className="w-full max-w-xl rounded-3xl border border-white/15 bg-white/10 p-7 shadow-2xl backdrop-blur-2xl"
      >
        <h2 className="mb-1 text-2xl font-medium tracking-tight">
          {editing ? "Edit section" : "Add a section"}
        </h2>
        <p className="mb-5 text-sm leading-relaxed text-white/50">
          {editing
            ? "Change the section name."
            : "Give the section a name. You can add channels to it from the sidebar afterwards."}
        </p>

        {error && <p className="mb-4 text-sm text-red-300">{error}</p>}

        <input
          autoFocus
          id="tv-section-name"
          name="sectionName"
          autoComplete="off"
          data-focusable
          data-autofocus
          value={name}
          onChange={(event) => setName(event.target.value)}
          onKeyDown={handleInputKeyDown}
          placeholder="e.g. News, Spirituality, Technical"
          readOnly={saving}
          className="mb-6 w-full rounded-2xl border border-white/15 bg-black/30 px-5 py-3 text-lg text-white outline-none placeholder:text-white/30 focus:border-white/40 focus:ring-2 focus:ring-white/30 read-only:opacity-60"
        />

        <div className="flex justify-end gap-3">
          <button
            type="button"
            data-focusable
            onClick={onClose}
            className="rounded-full border border-white/15 bg-white/5 px-6 py-3 text-sm text-white/70 transition duration-[220ms] focus:scale-[1.06] focus:outline-none focus:ring-2 focus:ring-white/80"
          >
            Cancel
          </button>
          <button
            type="submit"
            data-focusable
            aria-busy={saving}
            className="rounded-full bg-white/90 px-6 py-3 text-sm font-medium text-black transition duration-[220ms] focus:scale-[1.06] focus:outline-none focus:ring-2 focus:ring-white/70"
          >
            {saving ? (editing ? "Saving…" : "Creating…") : editing ? "Save" : "Create"}
          </button>
        </div>
      </form>
    </div>
  );
}
