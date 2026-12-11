"use client";

import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { moveItem } from "@/lib/move-item";
import { shuffle } from "@/lib/shuffle";
import type { Channel, SectionFeed, Video } from "@/lib/types";
import { useSpatialNav } from "./useSpatialNav";
import TvGrid from "./TvGrid";
import TvSearchOverlay from "./TvSearchOverlay";
import TvKeywordDialog from "./TvKeywordDialog";
import TvSectionBar from "./TvSectionBar";
import TvSectionDialog from "./TvSectionDialog";
import TvVideoModal from "./TvVideoModal";

declare global {
  interface Window {
    __focusBack?: () => boolean;
  }
}

function shuffledVideoIds(feed: SectionFeed[]): Record<string, string[]> {
  return Object.fromEntries(
    feed.map((section) => {
      const ids = new Set<string>();
      for (const entry of section.channels) {
        for (const video of entry.videos) ids.add(video.video_id);
      }
      return [section.section.id, shuffle([...ids])];
    })
  );
}

export default function TvDashboard({
  email,
  initialFeed,
}: {
  email: string;
  initialFeed: SectionFeed[];
}) {
  const supabase = createClient();
  const router = useRouter();

  const [feed, setFeed] = useState<SectionFeed[]>(initialFeed);
  const [videoOrder, setVideoOrder] = useState<Record<string, string[]>>({});
  const [activeSectionId, setActiveSectionId] = useState<string | null>(
    initialFeed[0]?.section.id ?? null
  );
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [playing, setPlaying] = useState<Video | null>(null);
  const [searchOpen, setSearchOpen] = useState(false);
  const [keywordChannelId, setKeywordChannelId] = useState<string | null>(null);
  const [sectionDialogOpen, setSectionDialogOpen] = useState(false);
  const [editingSectionId, setEditingSectionId] = useState<string | null>(null);
  const [movingSectionId, setMovingSectionId] = useState<string | null>(null);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const returnFocusRef = useRef<HTMLElement | null>(null);
  const dialogFocusRef = useRef<HTMLElement | null>(null);
  const sidebarFocusRef = useRef<HTMLElement | null>(null);
  const sidebarRef = useRef<HTMLElement | null>(null);
  const sectionMenuBackRef = useRef<(() => boolean) | null>(null);

  function closeVideo() {
    setPlaying(null);
    requestAnimationFrame(() => returnFocusRef.current?.focus());
  }

  function closeDialogs() {
    setSearchOpen(false);
    setKeywordChannelId(null);
    setSectionDialogOpen(false);
    setEditingSectionId(null);
    requestAnimationFrame(() => dialogFocusRef.current?.focus());
  }

  function applyFeed(next: SectionFeed[]) {
    setFeed(next);
  }

  function openSidebar() {
    if (sidebarOpen || searchOpen || keywordChannelId || playing) return false;
    sidebarFocusRef.current =
      document.activeElement instanceof HTMLElement ? document.activeElement : null;
    setSidebarOpen(true);
    requestAnimationFrame(
      () => sidebarRef.current?.querySelector<HTMLElement>("[data-focusable]")?.focus()
    );
    return true;
  }

  function closeSidebar() {
    if (!sidebarOpen) return false;
    setSidebarOpen(false);
    requestAnimationFrame(() => {
      const target =
        sidebarFocusRef.current ??
        document.querySelector<HTMLElement>("[data-tv-root] [data-autofocus]");
      target?.focus();
    });
    return true;
  }

  function handleBack() {
    if (sectionMenuBackRef.current?.()) return true;
    if (movingSectionId) {
      setMovingSectionId(null);
      setNotice(null);
      return true;
    }
    if (searchOpen || keywordChannelId || sectionDialogOpen) {
      closeDialogs();
      return true;
    }
    if (sidebarOpen) {
      closeSidebar();
      return true;
    }
    if (!playing) return false;
    closeVideo();
    return true;
  }

  useSpatialNav({ onBack: handleBack, onOpenSidebar: openSidebar, onCloseSidebar: closeSidebar });

  useEffect(() => {
    window.__focusBack = handleBack;
    return () => {
      delete window.__focusBack;
    };
  }, [searchOpen, keywordChannelId, sectionDialogOpen, movingSectionId, sidebarOpen, playing]);

  async function loadFeed() {
    setRefreshing(true);
    setError(null);
    setNotice(null);
    try {
      const res = await fetch("/api/videos");
      if (!res.ok) throw new Error("feed request failed");
      const data = await res.json();
      applyFeed(data.feed);
      setActiveSectionId((current) =>
        data.feed.some((section: SectionFeed) => section.section.id === current)
          ? current
          : data.feed[0]?.section.id ?? null
      );
    } catch {
      setError("Couldn't load your feed");
    } finally {
      setRefreshing(false);
    }
  }

  async function refreshFeed() {
    if (refreshing) return;
    setVideoOrder(shuffledVideoIds(feed));
    setRefreshing(true);
    setError(null);
    setNotice(null);
    try {
      const res = await fetch("/api/videos/refresh", { method: "POST" });
      const data = await res.json().catch(() => ({}));

      if (res.status === 429) {
        const next = data.nextAllowedAt
          ? new Date(data.nextAllowedAt).toLocaleTimeString([], {
              hour: "numeric",
              minute: "2-digit",
            })
          : null;
        setNotice(next ? `Refreshed recently — next refresh at ${next}` : "Refreshed recently");
        return;
      }

      if (!res.ok || !data.feed) throw new Error(data.error ?? "Refresh failed");
      applyFeed(data.feed);
      setActiveSectionId((current) =>
        data.feed.some((section: SectionFeed) => section.section.id === current)
          ? current
          : data.feed[0]?.section.id ?? null
      );
    } catch {
      setError("Couldn't refresh your feed");
    } finally {
      setRefreshing(false);
    }
  }

  async function signOut() {
    await supabase.auth.signOut();
    router.push("/tv/login");
    router.refresh();
  }

  const active = feed.find((section) => section.section.id === activeSectionId);
  const seenVideoIds = new Set<string>();
  const activeVideos: { video: Video; channel: Channel }[] = [];
  for (const entry of active?.channels ?? []) {
    for (const video of entry.videos) {
      if (seenVideoIds.has(video.video_id)) continue;
      seenVideoIds.add(video.video_id);
      activeVideos.push({ video, channel: entry.channel });
    }
  }
  const orderIndex = new Map(
    (videoOrder[activeSectionId ?? ""] ?? []).map((id, index) => [id, index])
  );
  if (orderIndex.size > 0) {
    activeVideos.sort(
      (a, b) =>
        (orderIndex.get(a.video.video_id) ?? Number.MAX_SAFE_INTEGER) -
        (orderIndex.get(b.video.video_id) ?? Number.MAX_SAFE_INTEGER)
    );
  }

  function openVideo(video: Video) {
    returnFocusRef.current =
      document.activeElement instanceof HTMLElement ? document.activeElement : null;
    setPlaying(video);
  }

  function playNextVideo() {
    if (activeVideos.length <= 1) return;
    const pool = activeVideos.filter(
      (entry) => entry.video.video_id !== playing?.video_id
    );
    const next = pool[Math.floor(Math.random() * pool.length)];
    if (next) setPlaying(next.video);
  }

  const keywordEntry = active?.channels.find(
    (entry) => entry.channel.channel_id === keywordChannelId
  );

  function openSearch() {
    dialogFocusRef.current =
      document.activeElement instanceof HTMLElement ? document.activeElement : null;
    setSearchOpen(true);
  }

  function openKeywords(channelId: string) {
    dialogFocusRef.current =
      document.activeElement instanceof HTMLElement ? document.activeElement : null;
    setKeywordChannelId(channelId);
  }

  async function saveKeywords(keywords: string[]) {
    if (!active || !keywordChannelId) return;

    const res = await fetch("/api/subscriptions", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ sectionId: active.section.id, channelId: keywordChannelId, keywords }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error ?? "Couldn't save keywords");

    await loadFeed();
    closeDialogs();
  }

  function openSectionDialog() {
    dialogFocusRef.current =
      document.activeElement instanceof HTMLElement ? document.activeElement : null;
    setEditingSectionId(null);
    setSectionDialogOpen(true);
  }

  function openEditSection(id: string) {
    dialogFocusRef.current =
      document.activeElement instanceof HTMLElement ? document.activeElement : null;
    setEditingSectionId(id);
    setSectionDialogOpen(true);
  }

  async function saveSection(name: string) {
    if (editingSectionId) {
      const res = await fetch(`/api/sections/${editingSectionId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error ?? "Couldn't rename section");

      setFeed((current) =>
        current.map((entry) =>
          entry.section.id === editingSectionId
            ? { ...entry, section: { ...entry.section, name: data.section?.name ?? name } }
            : entry
        )
      );
    } else {
      const res = await fetch("/api/sections", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error ?? "Couldn't create section");

      setFeed((current) => [...current, { section: data.section, channels: [] }]);
      setActiveSectionId(data.section.id);
    }
    closeDialogs();
  }

  async function deleteSection(id: string) {
    const target = feed.find((entry) => entry.section.id === id);
    if (!target) return;

    if (target.channels.length > 0) {
      setError(null);
      setNotice(
        "This section cannot be deleted because it contains channels. Please move or remove its channels first."
      );
      return;
    }

    if (!window.confirm(`Delete "${target.section.name}"?`)) return;

    const res = await fetch(`/api/sections/${target.section.id}`, { method: "DELETE" });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      setError(data.error ?? "Couldn't delete section");
      return;
    }

    const remaining = feed.filter((entry) => entry.section.id !== target.section.id);
    setFeed(remaining);
    setNotice(null);
    if (activeSectionId === target.section.id) {
      setActiveSectionId(remaining[0]?.section.id ?? null);
    }
  }

  function startMove(id: string) {
    setActiveSectionId(id);
    setMovingSectionId(id);
    setError(null);
    setNotice("Use ← → to move the section. Press Back when done.");
  }

  async function moveSection(id: string, direction: -1 | 1) {
    const index = feed.findIndex((entry) => entry.section.id === id);
    const target = index + direction;
    if (index < 0 || target < 0 || target >= feed.length) return;

    const next = moveItem(feed, index, target);
    setFeed(next);
    setError(null);

    try {
      const responses = await Promise.all(
        next.map(({ section }, position) =>
          fetch(`/api/sections/${section.id}`, {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ position }),
          })
        )
      );
      if (responses.some((res) => !res.ok)) throw new Error("reorder failed");
    } catch {
      setError("Couldn't reorder sections");
      void loadFeed();
    }
  }

  useEffect(() => {
    if (!movingSectionId) return;
    const sectionId = movingSectionId;

    function handleMoveKey(event: KeyboardEvent) {
      if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
      event.preventDefault();
      event.stopPropagation();
      if (event.repeat) return;
      moveSection(sectionId, event.key === "ArrowLeft" ? -1 : 1);
    }

    window.addEventListener("keydown", handleMoveKey, true);
    return () => window.removeEventListener("keydown", handleMoveKey, true);
  }, [movingSectionId, feed]);

  return (
    <>
      <main
        data-tv-root
        className={`tv-ambient min-h-screen overflow-hidden px-10 py-8 font-sans text-white ${
          playing ? "hidden" : ""
        }`}
      >
      <header className="mb-8 flex items-center gap-6">
        <div>
          <h1 className="text-2xl font-medium tracking-tight">Focus</h1>
          <p className="text-xs text-white/40">{email}</p>
        </div>

        <button
          data-focusable
          data-autofocus={feed.length === 0 || !active ? true : undefined}
          onClick={refreshFeed}
          aria-busy={refreshing}
          className="rounded-full border border-white/10 bg-white/5 px-5 py-2 text-sm text-white/70 transition duration-[220ms] focus:scale-[1.06] focus:text-white focus:outline-none focus:ring-2 focus:ring-white/70"
        >
          {refreshing ? "Refreshing…" : "Refresh"}
        </button>
      </header>

      <TvSectionBar
        sections={feed}
        activeId={activeSectionId}
        onSelect={(id) => {
          setMovingSectionId(null);
          setNotice(null);
          setActiveSectionId(id);
        }}
        onAdd={openSectionDialog}
        onEdit={openEditSection}
        onStartMove={startMove}
        onDelete={deleteSection}
        menuBackRef={sectionMenuBackRef}
      />

      {error && (
        <div
          role="alert"
          className="mb-8 flex items-center justify-between gap-6 rounded-2xl border border-red-300/20 bg-red-500/10 px-6 py-4 text-sm text-red-100 backdrop-blur-2xl"
        >
          <span>{error}</span>
          <button
            data-focusable
            onClick={loadFeed}
            className="rounded-full border border-white/20 px-4 py-1.5 transition focus:scale-[1.06] focus:outline-none focus:ring-2 focus:ring-white/70"
          >
            Retry
          </button>
        </div>
      )}

      {notice && (
        <div className="mb-8 rounded-2xl border border-white/10 bg-white/5 px-6 py-4 text-sm text-white/70 backdrop-blur-2xl">
          {notice}
        </div>
      )}

      <section>
        {active ? (
          <TvGrid channels={active.channels} videos={activeVideos} onPlay={openVideo} />
        ) : (
          <div className="rounded-3xl border border-white/10 bg-white/5 p-8 text-white/50">
            Add a section above, then add channels from the sidebar.
          </div>
        )}
      </section>

      </main>

      {playing && (
        <TvVideoModal
          key={playing.video_id}
          video={playing}
          onEnded={playNextVideo}
        />
      )}

      {searchOpen && active && (
        <TvSearchOverlay
          sectionId={active.section.id}
          subscribedChannelIds={new Set(active.channels.map((entry) => entry.channel.channel_id))}
          onSubscribed={() => {
            void loadFeed();
          }}
          onUnsubscribed={() => {
            void loadFeed();
          }}
          onClose={closeDialogs}
        />
      )}

      {keywordEntry && (
        <TvKeywordDialog
          channelTitle={keywordEntry.channel.title}
          initialKeywords={keywordEntry.keywords}
          onSave={saveKeywords}
          onClose={closeDialogs}
        />
      )}

      {sectionDialogOpen && (
        <TvSectionDialog
          key={editingSectionId ?? "new"}
          initialName={
            editingSectionId
              ? feed.find((entry) => entry.section.id === editingSectionId)?.section.name
              : undefined
          }
          onSave={saveSection}
          onClose={closeDialogs}
        />
      )}

      <div
        aria-hidden
        onClick={closeSidebar}
        className={`fixed inset-0 z-30 bg-black/70 transition-opacity duration-200 ${
          sidebarOpen ? "opacity-100" : "pointer-events-none opacity-0"
        }`}
      />
      <aside
        ref={sidebarRef}
        data-sidebar
        data-focus-scope={sidebarOpen ? "" : undefined}
        aria-hidden={!sidebarOpen}
        className={`fixed inset-y-0 left-0 z-40 w-[360px] overflow-y-auto border-r border-white/10 bg-[#0b0a0f] p-6 transition-transform duration-200 ease-out ${
          sidebarOpen ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        <h2 className="text-xs uppercase tracking-widest text-white/40">Sections</h2>
        <nav className="mt-3 flex flex-col gap-2" aria-label="Sections">
          {feed.map((section) => {
            const current = section.section.id === activeSectionId;
            return (
              <button
                key={section.section.id}
                data-focusable
                tabIndex={sidebarOpen ? 0 : -1}
                onClick={() => setActiveSectionId(section.section.id)}
                aria-current={current ? "true" : undefined}
                className={`w-full rounded-xl px-4 py-3 text-left text-sm transition duration-[220ms] focus:outline-none focus:ring-2 focus:ring-white/80 ${
                  current ? "bg-white/15 text-white" : "text-white/60 hover:text-white focus:text-white"
                }`}
              >
                {section.section.name}
              </button>
            );
          })}
        </nav>

        {active && (
          <div className="mt-8">
            <h2 className="text-xs uppercase tracking-widest text-white/40">Channels</h2>
            <div className="mt-3 flex flex-wrap gap-3">
              {active.channels.map(({ channel, keywords }) => (
                <button
                  key={channel.channel_id}
                  data-focusable
                  tabIndex={sidebarOpen ? 0 : -1}
                  onClick={() => openKeywords(channel.channel_id)}
                  title={keywords.length ? `Filtering: ${keywords.join(", ")}` : channel.title}
                  aria-label={`${channel.title} keyword filters`}
                  className={`relative h-14 w-14 shrink-0 overflow-hidden rounded-full border-2 transition duration-[220ms] focus:outline-none focus:ring-2 focus:ring-white/80 ${
                    keywords.length ? "border-white/70" : "border-white/15"
                  }`}
                >
                  {channel.thumbnail_url ? (
                    <Image
                      src={channel.thumbnail_url}
                      alt=""
                      fill
                      sizes="56px"
                      className="object-cover"
                    />
                  ) : (
                    <span className="flex h-full w-full items-center justify-center bg-white/10 text-lg text-white/70">
                      {channel.title.charAt(0).toUpperCase()}
                    </span>
                  )}
                </button>
              ))}
            </div>
            <button
              data-focusable
              tabIndex={sidebarOpen ? 0 : -1}
              onClick={openSearch}
              className="mt-5 w-full rounded-xl border border-white/15 bg-white/5 px-4 py-3 text-left text-sm text-white/70 transition duration-[220ms] focus:outline-none focus:ring-2 focus:ring-white/80 focus:text-white"
            >
              + Channel
            </button>
          </div>
        )}

        <button
          data-focusable
          tabIndex={sidebarOpen ? 0 : -1}
          onClick={signOut}
          className="mt-8 w-full rounded-xl px-4 py-3 text-left text-sm text-white/50 transition duration-[220ms] focus:outline-none focus:ring-2 focus:ring-white/80 focus:text-white"
        >
          Sign out
        </button>
      </aside>
    </>
  );
}
