"use client";

import { useEffect, useRef, useState } from "react";
import { Loader2, MessagesSquare, Plus, Upload } from "lucide-react";

type Note = {
  id: string;
  title: string;
  source: string;
  createdAt: number;
  preview: string;
  length: number;
};

const SOURCES = ["chat", "whatsapp", "slack", "discord", "meeting", "decision"];

/**
 * Upload team chats / discussions into Engineering Memory.
 *
 * Whatever is stored here joins the same embedding search the Memory agent runs
 * over commits, PRs, incidents and repairs — so the agent can answer from the
 * discussion behind a change, not only the diff. Paste a thread, drop a .txt /
 * .md file, or drop a WhatsApp "Export chat" .zip — Atlas pulls the transcript
 * out of the archive and skips the media. It's the workspace's own content and
 * real retrieval.
 */
export function MemoryNotes() {
  const [notes, setNotes] = useState<Note[] | null>(null);
  const [title, setTitle] = useState("");
  const [source, setSource] = useState("chat");
  const [content, setContent] = useState("");
  const [zipFile, setZipFile] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  async function load() {
    try {
      const res = await fetch("/api/memory/notes");
      const data = await res.json();
      if (data.ok) setNotes(data.notes);
      else setNotes([]);
    } catch {
      setNotes([]);
    }
  }
  useEffect(() => {
    load();
  }, []);

  async function submit() {
    if (busy || (!zipFile && !content.trim())) return;
    setBusy(true);
    setError(null);
    try {
      // A staged .zip is sent as multipart so the server can extract the
      // transcript; pasted / .txt content still goes as JSON.
      const res = zipFile
        ? await fetch("/api/memory/notes", {
            method: "POST",
            body: (() => {
              const form = new FormData();
              form.set("file", zipFile);
              form.set("title", title);
              form.set("source", source);
              return form;
            })(),
          })
        : await fetch("/api/memory/notes", {
            method: "POST",
            headers: { "content-type": "application/json" },
            body: JSON.stringify({ title, source, content }),
          });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        setError(data.error || "Could not save.");
      } else {
        setTitle("");
        setContent("");
        setZipFile(null);
        if (fileRef.current) fileRef.current.value = "";
        await load();
      }
    } catch {
      setError("Could not reach Atlas.");
    } finally {
      setBusy(false);
    }
  }

  function onFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!title) setTitle(file.name.replace(/\.[^.]+$/, ""));
    const isZip = /\.zip$/i.test(file.name) || file.type === "application/zip";
    if (isZip) {
      // Do not read a binary archive as text — hand it to the server intact.
      setZipFile(file);
      setContent("");
      setSource("whatsapp");
    } else {
      setZipFile(null);
      file.text().then((t) => setContent(t.slice(0, 200_000)));
    }
  }

  return (
    <div className="space-y-4">
      <div className="rounded-2xl border border-white/10 bg-[#101414] p-5">
        <div className="flex items-center gap-2.5">
          <span className="bg-primary/10 text-primary grid size-8 place-items-center rounded-lg">
            <MessagesSquare className="size-4" />
          </span>
          <div>
            <p className="font-mono text-[9px] tracking-wider text-white/30 uppercase">
              Add to memory
            </p>
            <h2 className="font-display text-sm font-semibold">Upload a team chat or decision</h2>
          </div>
        </div>
        <p className="mt-3 text-xs leading-relaxed text-white/40">
          Paste a Slack thread, a meeting note, or a design decision - or drop a
          WhatsApp <em>Export chat</em> .zip and Atlas pulls out the transcript.
          It joins the same search the agent runs, so it can answer <em>why</em>,
          not just what the code shows.
        </p>

        <div className="mt-4 grid gap-3 sm:grid-cols-[1fr_140px]">
          <input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Title (e.g. Cache rollout decision)"
            disabled={busy}
            className="border-border bg-background h-9 rounded-md border px-2.5 text-[13px]"
          />
          <select
            value={source}
            onChange={(e) => setSource(e.target.value)}
            disabled={busy}
            className="border-border bg-background h-9 rounded-md border px-2 text-[13px]"
          >
            {SOURCES.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
        </div>

        {zipFile ? (
          <div className="border-primary/25 bg-primary/[0.06] text-primary mt-3 flex items-center gap-2 rounded-md border px-3 py-2.5 text-xs">
            <Upload className="size-3.5 shrink-0" />
            <span className="truncate font-medium">{zipFile.name}</span>
            <span className="text-white/35">· {(zipFile.size / 1024 / 1024).toFixed(1)} MB archive</span>
            <button
              type="button"
              onClick={() => {
                setZipFile(null);
                if (fileRef.current) fileRef.current.value = "";
              }}
              disabled={busy}
              className="ml-auto text-white/40 transition-colors hover:text-white"
            >
              Remove
            </button>
          </div>
        ) : (
          <textarea
            value={content}
            onChange={(e) => setContent(e.target.value)}
            placeholder="Paste the chat / notes here…"
            disabled={busy}
            rows={6}
            className="border-border bg-background mt-3 w-full resize-y rounded-md border px-3 py-2 text-[13px] leading-relaxed outline-none focus:border-white/25"
          />
        )}

        {error && <p className="mt-2 text-xs text-fail">{error}</p>}

        <div className="mt-3 flex items-center gap-2">
          <button
            onClick={submit}
            disabled={busy || (!zipFile && !content.trim())}
            className="bg-primary text-primary-foreground inline-flex h-9 items-center gap-2 rounded-lg px-3.5 text-xs font-semibold transition-all hover:brightness-105 disabled:opacity-40"
          >
            {busy ? <Loader2 className="size-3.5 animate-spin" /> : <Plus className="size-3.5" />}
            Add to memory
          </button>
          <button
            onClick={() => fileRef.current?.click()}
            disabled={busy}
            className="inline-flex h-9 items-center gap-2 rounded-lg border border-white/10 bg-white/[0.03] px-3.5 text-xs font-medium text-white/70 transition-colors hover:bg-white/[0.07] hover:text-white"
          >
            <Upload className="size-3.5" /> Upload .txt / .md / .zip
          </button>
          <input
            ref={fileRef}
            type="file"
            accept=".txt,.md,.log,.zip,text/plain,text/markdown,application/zip"
            onChange={onFile}
            className="hidden"
          />
        </div>
      </div>

      <div className="rounded-2xl border border-white/10 bg-[#101414]">
        <div className="border-b border-white/8 px-5 py-3">
          <p className="font-mono text-[9px] tracking-wider text-white/30 uppercase">
            Uploaded notes {notes ? `· ${notes.length}` : ""}
          </p>
        </div>
        {notes === null ? (
          <p className="flex items-center justify-center gap-2 py-8 text-sm text-white/40">
            <Loader2 className="size-4 animate-spin" /> Loading…
          </p>
        ) : notes.length === 0 ? (
          <p className="px-5 py-8 text-center text-sm text-white/45">
            No notes yet. What you add becomes searchable by the agent.
          </p>
        ) : (
          notes.map((note) => (
            <div key={note.id} className="border-b border-white/7 px-5 py-3.5 last:border-0">
              <div className="flex items-center gap-2">
                <p className="text-sm font-medium text-white/80">{note.title}</p>
                <span className="border-primary/20 bg-primary/[0.07] text-primary rounded-full border px-2 py-0.5 font-mono text-[9px]">
                  {note.source}
                </span>
                <span className="ml-auto font-mono text-[9px] text-white/30">
                  {Math.round(note.length / 100) / 10}k chars
                </span>
              </div>
              <p className="mt-1.5 truncate text-xs text-white/40">{note.preview}</p>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
