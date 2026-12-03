"use client";

import { useState } from "react";
import { RotateCcw, ShieldCheck } from "lucide-react";
import Link from "next/link";

import { Button } from "@/components/ui/button";

const GRID_SIZE = 10;
const MINE_COUNT = 15;
const CELL_COUNT = GRID_SIZE * GRID_SIZE;
const COLUMNS = "ABCDEFGHIJ";

type World = {
  mines: boolean[];
  seed: number;
};

function createWorld(seed: number, safeCell: number): World {
  let state = seed;
  const random = () => {
    state += 0x6d2b79f5;
    let value = state;
    value = Math.imul(value ^ (value >>> 15), value | 1);
    value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  };

  const candidates = Array.from({ length: CELL_COUNT }, (_, index) => index).filter(
    (index) => index !== safeCell,
  );

  for (let index = candidates.length - 1; index > 0; index -= 1) {
    const swapIndex = Math.floor(random() * (index + 1));
    [candidates[index], candidates[swapIndex]] = [
      candidates[swapIndex],
      candidates[index],
    ];
  }

  const mines = Array.from({ length: CELL_COUNT }, () => false);
  for (const index of candidates.slice(0, MINE_COUNT)) {
    mines[index] = true;
  }

  return { mines, seed };
}

function countNeighborMines(mines: boolean[], cell: number) {
  const row = Math.floor(cell / GRID_SIZE);
  const column = cell % GRID_SIZE;
  let count = 0;

  for (let rowOffset = -1; rowOffset <= 1; rowOffset += 1) {
    for (let columnOffset = -1; columnOffset <= 1; columnOffset += 1) {
      if (rowOffset === 0 && columnOffset === 0) continue;

      const neighborRow = row + rowOffset;
      const neighborColumn = column + columnOffset;
      if (
        neighborRow >= 0 &&
        neighborRow < GRID_SIZE &&
        neighborColumn >= 0 &&
        neighborColumn < GRID_SIZE &&
        mines[neighborRow * GRID_SIZE + neighborColumn]
      ) {
        count += 1;
      }
    }
  }

  return count;
}

function cellName(index: number) {
  const row = Math.floor(index / GRID_SIZE) + 1;
  const column = COLUMNS[index % GRID_SIZE];
  return `${column}${row}`;
}

export function GameBoard() {
  const [world, setWorld] = useState<World | null>(null);
  const [revealed, setRevealed] = useState<Set<number>>(() => new Set());
  const [status, setStatus] = useState("Wähle ein Feld — dein erster Zug ist sicher.");

  function startNewWorld() {
    setWorld(null);
    setRevealed(new Set());
    setStatus("Neue Minenwelt bereit. Dein erster Zug ist sicher.");
  }

  function revealCell(cell: number) {
    if (revealed.has(cell)) return;

    const activeWorld =
      world ??
      createWorld(
        globalThis.crypto.getRandomValues(new Uint32Array(1))[0],
        cell,
      );

    if (!world) setWorld(activeWorld);

    const nextRevealed = new Set(revealed).add(cell);
    setRevealed(nextRevealed);

    if (activeWorld.mines[cell]) {
      setStatus("Minentreffer — starte eine neue Minenwelt für einen neuen Versuch.");
      return;
    }

    setStatus(
      world
        ? `${countNeighborMines(activeWorld.mines, cell)} Nachbarminen aufgedeckt.`
        : "Erste Zelle sicher aufgedeckt.",
    );
  }

  return (
    <main className="mx-auto flex min-h-screen w-full max-w-5xl flex-col px-4 py-6 sm:px-8 sm:py-10">
      <header className="flex items-center justify-between border-b border-white/10 pb-5">
        <Link
          aria-label="Sweepless Startseite"
          className="flex items-center gap-3 text-white"
          href="/"
        >
          <span className="flex size-10 items-center justify-center rounded-xl bg-emerald-300 text-slate-950">
            <ShieldCheck aria-hidden="true" size={21} strokeWidth={2.5} />
          </span>
          <span className="text-xl font-bold tracking-tight">Sweepless</span>
        </Link>
        <span className="rounded-full border border-emerald-300/20 bg-emerald-300/10 px-3 py-1.5 text-xs font-semibold tracking-wide text-emerald-200">
          ENDLOSE MINENWELT
        </span>
      </header>

      <section className="mx-auto flex w-full max-w-xl flex-1 flex-col items-center pt-10 text-center sm:pt-14">
        <p className="mb-3 text-xs font-bold uppercase tracking-[0.24em] text-emerald-300">
          Dein Abenteuer beginnt hier
        </p>
        <h1 className="text-3xl font-bold tracking-tight text-white sm:text-4xl">
          Der erste Schritt ist sicher.
        </h1>
        <p className="mt-3 max-w-md text-sm leading-6 text-slate-400 sm:text-base">
          Decke ein Feld auf und erkunde eine immer weiter wachsende Minenwelt.
          Dein erster Zug kann keine Mine treffen.
        </p>

        <div className="mt-8 flex w-full items-center justify-between gap-4 rounded-2xl border border-white/10 bg-card/90 px-4 py-3 text-left sm:px-5">
          <div>
            <p className="text-xs font-medium uppercase tracking-wider text-slate-500">
              Minenwelt
            </p>
            <p className="mt-1 text-sm font-semibold text-slate-200">
              10 × 10 Zellen
              <span className="mx-2 text-slate-600">·</span>
              15 Minen
            </p>
          </div>
          <Button
            aria-label="Neue Minenwelt"
            className="shrink-0"
            onClick={startNewWorld}
            size="icon"
            variant="secondary"
          >
            <RotateCcw aria-hidden="true" size={18} />
          </Button>
        </div>

        <div
          aria-label="Minenwelt"
          className="mt-4 grid w-full grid-cols-10 gap-1 rounded-2xl border border-white/10 bg-slate-950/60 p-2.5 shadow-2xl shadow-black/30 sm:gap-1.5 sm:p-4"
          role="group"
        >
          {Array.from({ length: CELL_COUNT }, (_, index) => {
            const isRevealed = revealed.has(index);
            const isMine = isRevealed && world?.mines[index];
            const neighborCount =
              isRevealed && world && !isMine
                ? countNeighborMines(world.mines, index)
                : null;

            return (
              <button
                key={index}
                aria-label={
                  isRevealed
                    ? `Zelle ${cellName(index)}, ${isMine ? "Mine" : `${neighborCount} Nachbarminen`}`
                    : `Zelle ${cellName(index)}, verdeckt`
                }
                aria-pressed={isRevealed}
                className={`flex aspect-square min-w-0 items-center justify-center rounded-md text-xs font-bold transition duration-150 sm:rounded-lg sm:text-sm ${
                  isRevealed
                    ? isMine
                      ? "bg-rose-500/20 text-rose-300"
                      : "bg-slate-800 text-emerald-200"
                    : "border border-slate-700/80 bg-slate-800/80 text-slate-500 hover:border-emerald-300/50 hover:bg-slate-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-300"
                }`}
                disabled={isRevealed}
                onClick={() => revealCell(index)}
                type="button"
              >
                {isRevealed
                  ? isMine
                    ? "✹"
                    : neighborCount || ""
                  : ""}
              </button>
            );
          })}
        </div>

        <p
          aria-live="polite"
          className="mt-4 min-h-6 text-sm font-medium text-emerald-200"
          role="status"
        >
          {status}
        </p>

        <p className="mt-auto pt-10 text-xs text-slate-600">
          Eine Zelle, acht Nachbarn — was liegt dahinter?
        </p>
      </section>
    </main>
  );
}
