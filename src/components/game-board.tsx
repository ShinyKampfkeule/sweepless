"use client";

import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
} from "react";
import {
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Copy,
  RotateCcw,
  ShieldCheck,
} from "lucide-react";
import Link from "next/link";

import { Button } from "@/components/ui/button";
import {
  countNeighborMines,
  isMine,
  parseSeed,
  positionKey,
  SECTOR_SIZE,
  type Position,
} from "@/lib/world";

const CELL_COUNT = SECTOR_SIZE * SECTOR_SIZE;
const COLUMNS = "ABCDEFGHIJ";
const MIN_ZOOM = 0.7;
const MAX_ZOOM = 1.5;
const CASCADE_BATCH_SIZE = 40;
const WORLD_STORAGE_KEY = "sweepless.world.v1";
const SECTOR_NEIGHBOR_OFFSETS = [-1, 0, 1].flatMap((yOffset) =>
  [-1, 0, 1]
    .filter((xOffset) => xOffset !== 0 || yOffset !== 0)
    .map((xOffset) => ({ x: xOffset, y: yOffset })),
);

type PointerPoint = { x: number; y: number };

function sectorOfCell(position: Position): Position {
  return {
    x: Math.floor(position.x / SECTOR_SIZE),
    y: Math.floor(position.y / SECTOR_SIZE),
  };
}

function isSectorSolved(
  sector: Position,
  seed: number,
  safeStart: Position,
  revealed: Set<string>,
): boolean {
  for (let localY = 0; localY < SECTOR_SIZE; localY += 1) {
    for (let localX = 0; localX < SECTOR_SIZE; localX += 1) {
      const position = {
        x: sector.x * SECTOR_SIZE + localX,
        y: sector.y * SECTOR_SIZE + localY,
      };
      if (!isMine(seed, position, safeStart) && !revealed.has(positionKey(position))) {
        return false;
      }
    }
  }
  return true;
}

function getSolvedSectors(
  seed: number,
  safeStart: Position | null,
  revealed: Set<string>,
): Set<string> {
  if (!safeStart) return new Set();

  const candidates = new Map<string, Position>();
  for (const key of revealed) {
    const [x, y] = key.split(",").map(Number);
    const position = sectorOfCell({ x, y });
    candidates.set(positionKey(position), position);
  }

  return new Set(
    [...candidates]
      .filter(([, position]) =>
        isSectorSolved(position, seed, safeStart, revealed),
      )
      .map(([key]) => key),
  );
}

function countSolvedNeighbors(
  sector: Position,
  solvedSectors: Set<string>,
): number {
  return SECTOR_NEIGHBOR_OFFSETS.filter((offset) =>
    solvedSectors.has(
      positionKey({
        x: sector.x + offset.x,
        y: sector.y + offset.y,
      }),
    ),
  ).length;
}

function clampZoom(value: number): number {
  return Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, value));
}

function isPosition(value: unknown): value is Position {
  if (!value || typeof value !== "object") return false;
  const position = value as Partial<Position>;
  return (
    typeof position.x === "number" &&
    Number.isInteger(position.x) &&
    typeof position.y === "number" &&
    Number.isInteger(position.y)
  );
}

function stringArray(value: unknown): string[] {
  return Array.isArray(value)
    ? value.filter((item): item is string => typeof item === "string")
    : [];
}

function pointDistance(first: PointerPoint, second: PointerPoint): number {
  return Math.hypot(first.x - second.x, first.y - second.y);
}

export function GameBoard() {
  const [worldSeed, setWorldSeed] = useState(() => {
    const seed = globalThis.crypto.getRandomValues(new Uint32Array(1))[0];
    return { seed, input: String(seed) };
  });
  const seed = worldSeed.seed;
  const seedInput = worldSeed.input;
  const [safeStart, setSafeStart] = useState<Position | null>(null);
  const [revealed, setRevealed] = useState<Set<string>>(() => new Set());
  const [flagged, setFlagged] = useState<Set<string>>(() => new Set());
  const [lockedSectors, setLockedSectors] = useState<Set<string>>(
    () => new Set(),
  );
  const [unlockedSectors, setUnlockedSectors] = useState<Set<string>>(
    () => new Set(),
  );
  const [mineHits, setMineHits] = useState(0);
  const [cascadeQueue, setCascadeQueue] = useState<Position[]>([]);
  const cascadeQueueRef = useRef<Position[]>([]);
  const cascadeSeenRef = useRef<Set<string>>(new Set());
  const [sector, setSector] = useState<Position>({ x: 0, y: 0 });
  const [zoom, setZoom] = useState(1);
  const [status, setStatus] = useState("Wähle ein Feld — dein erster Zug ist sicher.");
  const [isHydrated, setIsHydrated] = useState(false);
  const pendingFocus = useRef<Position | null>(null);
  const viewport = useRef<HTMLDivElement>(null);
  const pointerPositions = useRef(new Map<number, PointerPoint>());
  const gestureStart = useRef<{
    pointerId: number;
    point: PointerPoint;
    sector: Position;
  } | null>(null);
  const pinchStart = useRef<{ distance: number; zoom: number } | null>(null);
  const longPressStart = useRef<{
    pointerId: number;
    point: PointerPoint;
    key: string;
  } | null>(null);
  const longPressTimer = useRef<number | null>(null);
  const longPressTriggered = useRef(false);
  const recentLongPress = useRef<{ key: string; timestamp: number } | null>(null);
  const didDrag = useRef(false);
  const suppressClick = useRef(false);

  const solvedSectors = useMemo(
    () => getSolvedSectors(seed, safeStart, revealed),
    [revealed, safeStart, seed],
  );

  const lockedSectorProgress = useMemo(() => {
    const progress = new Map<string, number>();
    for (const key of lockedSectors) {
      const [x, y] = key.split(",").map(Number);
      progress.set(key, countSolvedNeighbors({ x, y }, solvedSectors));
    }
    return progress;
  }, [lockedSectors, solvedSectors]);

  function isSectorLocked(position: Position) {
    const key = positionKey(position);
    return (
      lockedSectors.has(key) && (lockedSectorProgress.get(key) ?? 0) < 6
    );
  }

  function reconcileLockedSectors(
    nextRevealed: Set<string>,
    activeSafeStart: Position,
    currentLocks: Set<string> = lockedSectors,
  ) {
    if (currentLocks.size === 0) return false;

    const nextSolvedSectors = getSolvedSectors(
      seed,
      activeSafeStart,
      nextRevealed,
    );
    const nextLocks = new Set(currentLocks);
    const unlocked: string[] = [];

    for (const key of nextLocks) {
      const [x, y] = key.split(",").map(Number);
      if (countSolvedNeighbors({ x, y }, nextSolvedSectors) >= 6) {
        nextLocks.delete(key);
        unlocked.push(key);
      }
    }

    if (currentLocks !== lockedSectors || unlocked.length > 0) {
      setLockedSectors(nextLocks);
    }
    if (unlocked.length > 0) {
      setUnlockedSectors((current) => new Set([...current, ...unlocked]));
    }
    return unlocked.length > 0;
  }

  useEffect(() => {
    const position = pendingFocus.current;
    if (!position) return;

    const frame = window.requestAnimationFrame(() => {
      document
        .querySelector<HTMLButtonElement>(
          `[data-world-x="${position.x}"][data-world-y="${position.y}"]`,
        )
        ?.focus();
      pendingFocus.current = null;
    });

    return () => window.cancelAnimationFrame(frame);
  }, [sector]);

  useEffect(() => {
    const element = viewport.current;
    if (!element) return;

    const handleWheel = (event: WheelEvent) => {
      event.preventDefault();
      setZoom((current) => clampZoom(current - event.deltaY * 0.001));
    };

    element.addEventListener("wheel", handleWheel, { passive: false });
    return () => {
      element.removeEventListener("wheel", handleWheel);
      if (longPressTimer.current) window.clearTimeout(longPressTimer.current);
    };
  }, []);

  /* eslint-disable react-hooks/set-state-in-effect */
  useEffect(() => {
    try {
      const stored = window.localStorage.getItem(WORLD_STORAGE_KEY);
      if (stored) {
        const saved = JSON.parse(stored) as {
          seed?: unknown;
          safeStart?: Position | null;
          revealed?: string[];
          flagged?: string[];
          lockedSectors?: string[];
          unlockedSectors?: string[];
          mineHits?: unknown;
          sector?: Position;
          zoom?: unknown;
          status?: unknown;
          cascadeQueue?: Position[];
        };
        if (
          typeof saved.seed === "number" &&
          Number.isInteger(saved.seed) &&
          saved.seed >= 0 &&
          saved.seed <= 0xffffffff
        ) {
          setWorldSeed({ seed: saved.seed, input: String(saved.seed) });
          setSafeStart(isPosition(saved.safeStart) ? saved.safeStart : null);
          const revealedKeys = stringArray(saved.revealed);
          setRevealed(new Set(revealedKeys));
          setFlagged(new Set(stringArray(saved.flagged)));
          setLockedSectors(new Set(stringArray(saved.lockedSectors)));
          setUnlockedSectors(new Set(stringArray(saved.unlockedSectors)));
          setMineHits(
            typeof saved.mineHits === "number" && saved.mineHits >= 0
              ? saved.mineHits
              : 0,
          );
          if (isPosition(saved.sector)) {
            setSector(saved.sector);
          }
          if (
            typeof saved.zoom === "number" &&
            saved.zoom >= MIN_ZOOM &&
            saved.zoom <= MAX_ZOOM
          ) {
            setZoom(saved.zoom);
          }
          if (typeof saved.status === "string") setStatus(saved.status);
          const queue = Array.isArray(saved.cascadeQueue)
            ? saved.cascadeQueue.filter(isPosition)
            : [];
          cascadeQueueRef.current = queue;
          cascadeSeenRef.current = new Set(revealedKeys);
          setCascadeQueue(queue);
        }
      }
    } catch {
      window.localStorage.removeItem(WORLD_STORAGE_KEY);
    } finally {
      setIsHydrated(true);
    }
  }, []);

  /* eslint-enable react-hooks/set-state-in-effect */
  useEffect(() => {
    if (!isHydrated) return;

    window.localStorage.setItem(
      WORLD_STORAGE_KEY,
      JSON.stringify({
        seed,
        safeStart,
        revealed: [...revealed],
        flagged: [...flagged],
        lockedSectors: [...lockedSectors],
        unlockedSectors: [...unlockedSectors],
        mineHits,
        sector,
        zoom,
        status,
        cascadeQueue,
      }),
    );
  }, [
    isHydrated,
    seed,
    safeStart,
    revealed,
    flagged,
    lockedSectors,
    unlockedSectors,
    mineHits,
    sector,
    zoom,
    status,
    cascadeQueue,
  ]);

  function worldHasProgress() {
    return (
      safeStart !== null ||
      revealed.size > 0 ||
      flagged.size > 0 ||
      lockedSectors.size > 0 ||
      mineHits > 0 ||
      sector.x !== 0 ||
      sector.y !== 0
    );
  }

  function confirmWorldReplacement() {
    return (
      !worldHasProgress() ||
      window.confirm(
        "Die neue Minenwelt ersetzt den aktiven lokalen Spielstand. Wirklich fortfahren?",
      )
    );
  }

  function replaceWorld(
    nextSeed: number,
    nextStatus: string,
  ) {
    setWorldSeed({ seed: nextSeed, input: String(nextSeed) });
    setSafeStart(null);
    setRevealed(new Set());
    setFlagged(new Set());
    setLockedSectors(new Set());
    setUnlockedSectors(new Set());
    setMineHits(0);
    cascadeQueueRef.current = [];
    cascadeSeenRef.current = new Set();
    setCascadeQueue([]);
    setSector({ x: 0, y: 0 });
    setZoom(1);
    setStatus(nextStatus);
  }

  function startNewWorld() {
    if (!confirmWorldReplacement()) {
      setStatus("Ersetzen der Minenwelt abgebrochen.");
      return;
    }
    const nextSeed = globalThis.crypto.getRandomValues(new Uint32Array(1))[0];
    replaceWorld(
      nextSeed,
      "Neue Minenwelt bereit. Dein erster Zug ist sicher.",
    );
  }

  function applySeed() {
    const parsed = parseSeed(seedInput);
    if (parsed === null) {
      setStatus("Ungültiger Seed. Verwende eine Zahl von 0 bis 4294967295.");
      return;
    }
    if (!confirmWorldReplacement()) {
      setWorldSeed((current) => ({ ...current, input: String(seed) }));
      setStatus("Ersetzen der Minenwelt abgebrochen.");
      return;
    }
    replaceWorld(parsed, "Minenwelt mit eingegebenem Seed bereit.");
  }

  async function copySeed() {
    await navigator.clipboard.writeText(String(seed));
    setStatus("Seed in die Zwischenablage kopiert.");
  }

  function startCascade(position: Position, activeSafeStart: Position) {
    cascadeSeenRef.current = new Set([positionKey(position)]);
    const queue = [position];
    cascadeQueueRef.current = queue;
    return processCascadeBatch(activeSafeStart);
  }

  function processCascadeBatch(activeSafeStart: Position) {
    const queue = cascadeQueueRef.current;
    const nextRevealed = new Set(revealed);
    let processed = 0;

    while (queue.length > 0 && processed < CASCADE_BATCH_SIZE) {
      const position = queue.shift()!;
      const key = positionKey(position);
      if (
        nextRevealed.has(key) ||
        flagged.has(key) ||
        isSectorLocked(sectorOfCell(position)) ||
        isMine(seed, position, activeSafeStart)
      ) {
        continue;
      }

      nextRevealed.add(key);
      processed += 1;

      if (countNeighborMines(seed, position, activeSafeStart) !== 0) continue;

      for (let yOffset = -1; yOffset <= 1; yOffset += 1) {
        for (let xOffset = -1; xOffset <= 1; xOffset += 1) {
          if (xOffset === 0 && yOffset === 0) continue;
          const neighbor = {
            x: position.x + xOffset,
            y: position.y + yOffset,
          };
          const neighborKey = positionKey(neighbor);
          if (
            cascadeSeenRef.current.has(neighborKey) ||
            flagged.has(neighborKey) ||
            isSectorLocked(sectorOfCell(neighbor)) ||
            isMine(seed, neighbor, activeSafeStart)
          ) {
            continue;
          }
          cascadeSeenRef.current.add(neighborKey);
          queue.push(neighbor);
        }
      }
    }

    cascadeQueueRef.current = queue;
    setRevealed(nextRevealed);
    setCascadeQueue(queue.length > 0 ? [...queue] : []);
    const didUnlock = reconcileLockedSectors(nextRevealed, activeSafeStart);
    setStatus(
      didUnlock
        ? "Sektor automatisch freigeschaltet: 6/6"
        : queue.length > 0
          ? `Kaskade in Batches aufgedeckt — ${queue.length} Zellen warten.`
          : "Kaskade vollständig aufgedeckt.",
    );
    return didUnlock;
  }

  function revealCell(position: Position) {
    const key = positionKey(position);
    const cellSector = sectorOfCell(position);
    if (isSectorLocked(cellSector)) return;
    if (revealed.has(key) || flagged.has(key)) return;

    const activeSafeStart = safeStart ?? position;
    if (!safeStart) setSafeStart(activeSafeStart);

    if (isMine(seed, position, activeSafeStart)) {
      const nextRevealed = new Set(revealed).add(key);
      const cellSectorKey = positionKey(cellSector);
      const nextLocks = new Set(lockedSectors).add(cellSectorKey);
      setRevealed(nextRevealed);
      setUnlockedSectors((current) => {
        const next = new Set(current);
        next.delete(cellSectorKey);
        return next;
      });
      setMineHits((current) => current + 1);
      cascadeQueueRef.current = [];
      cascadeSeenRef.current = new Set();
      setCascadeQueue([]);
      const didUnlock = reconcileLockedSectors(
        nextRevealed,
        activeSafeStart,
        nextLocks,
      );
      setStatus(
        didUnlock
          ? "Sektor automatisch freigeschaltet: 6/6"
          : `Minentreffer — Sektor ${cellSector.x}, ${cellSector.y} gesperrt.`,
      );
      return;
    }

    const neighborCount = countNeighborMines(seed, position, activeSafeStart);
    const nextRevealed = new Set(revealed).add(key);
    setRevealed(nextRevealed);

    if (neighborCount === 0) {
      if (cascadeQueueRef.current.length === 0) {
        const didUnlock = startCascade(position, activeSafeStart);
        if (!didUnlock) {
          setStatus(
            !safeStart
              ? "Erste Zelle sicher aufgedeckt."
              : "Kaskade gestartet.",
          );
        }
      } else {
        for (let yOffset = -1; yOffset <= 1; yOffset += 1) {
          for (let xOffset = -1; xOffset <= 1; xOffset += 1) {
            if (xOffset === 0 && yOffset === 0) continue;
            const neighbor = {
              x: position.x + xOffset,
              y: position.y + yOffset,
            };
            const neighborKey = positionKey(neighbor);
            if (
              cascadeSeenRef.current.has(neighborKey) ||
              flagged.has(neighborKey) ||
              isSectorLocked(sectorOfCell(neighbor)) ||
              isMine(seed, neighbor, activeSafeStart)
            ) {
              continue;
            }
            cascadeSeenRef.current.add(neighborKey);
            cascadeQueueRef.current.push(neighbor);
          }
        }
        setCascadeQueue([...cascadeQueueRef.current]);
        const didUnlock = reconcileLockedSectors(
          nextRevealed,
          activeSafeStart,
        );
        setStatus(
          didUnlock
            ? "Sektor automatisch freigeschaltet: 6/6"
            : "Zelle aufgedeckt — bestehende Kaskade wartet auf Fortsetzung.",
        );
      }
    } else {
      const didUnlock = reconcileLockedSectors(
        nextRevealed,
        activeSafeStart,
      );
      setStatus(
        didUnlock
          ? "Sektor automatisch freigeschaltet: 6/6"
          : !safeStart
            ? "Erste Zelle sicher aufgedeckt."
            : `${neighborCount} Nachbarminen aufgedeckt.`,
      );
    }
  }

  function toggleFlag(position: Position) {
    const key = positionKey(position);
    const cellSector = sectorOfCell(position);
    if (isSectorLocked(cellSector)) return;
    if (revealed.has(key)) return;

    const wasFlagged = flagged.has(key);
    setFlagged((current) => {
      const next = new Set(current);
      if (wasFlagged) {
        next.delete(key);
      } else {
        next.add(key);
      }
      return next;
    });
    setStatus(
      wasFlagged
        ? `Markierung von Zelle ${cellName(position)} entfernt.`
        : `Zelle ${cellName(position)} markiert.`,
    );
  }

  function handleCellPointerDown(
    position: Position,
    event: ReactPointerEvent<HTMLButtonElement>,
  ) {
    if (event.pointerType !== "touch" || event.button !== 0) return;

    if (longPressTimer.current) window.clearTimeout(longPressTimer.current);
    longPressStart.current = {
      pointerId: event.pointerId,
      point: { x: event.clientX, y: event.clientY },
      key: positionKey(position),
    };
    longPressTriggered.current = false;
    longPressTimer.current = window.setTimeout(() => {
      recentLongPress.current = {
        key: positionKey(position),
        timestamp: Date.now(),
      };
      toggleFlag(position);
      longPressTriggered.current = true;
      longPressTimer.current = null;
    }, 500);
  }

  function handlePointerDown(event: ReactPointerEvent<HTMLDivElement>) {
    if (event.button === 2) return;

    if (event.nativeEvent.isTrusted) {
      const target =
        event.target instanceof HTMLElement ? event.target : event.currentTarget;
      target.setPointerCapture(event.pointerId);
    }

    const point = { x: event.clientX, y: event.clientY };
    pointerPositions.current.set(event.pointerId, point);

    if (pointerPositions.current.size === 1) {
      gestureStart.current = { pointerId: event.pointerId, point, sector };
      pinchStart.current = null;
      didDrag.current = false;
    } else if (pointerPositions.current.size === 2) {
      gestureStart.current = null;
      if (longPressTimer.current) window.clearTimeout(longPressTimer.current);
      longPressTimer.current = null;
      longPressStart.current = null;
      const [first, second] = [...pointerPositions.current.values()];
      const distance = pointDistance(first, second);
      pinchStart.current = distance > 0 ? { distance, zoom } : null;
      didDrag.current = true;
    }
  }

  function handlePointerMove(event: ReactPointerEvent<HTMLDivElement>) {
    if (!pointerPositions.current.has(event.pointerId)) return;

    const point = { x: event.clientX, y: event.clientY };
    pointerPositions.current.set(event.pointerId, point);

    if (
      longPressStart.current?.pointerId === event.pointerId &&
      pointDistance(point, longPressStart.current.point) > 10
    ) {
      if (longPressTimer.current) window.clearTimeout(longPressTimer.current);
      longPressTimer.current = null;
      longPressStart.current = null;
    }

    if (pointerPositions.current.size >= 2 && pinchStart.current) {
      const [first, second] = [...pointerPositions.current.values()];
      setZoom(
        clampZoom(
          pinchStart.current.zoom *
            (pointDistance(first, second) / pinchStart.current.distance),
        ),
      );
      didDrag.current = true;
      return;
    }

    const start = gestureStart.current;
    if (
      start?.pointerId === event.pointerId &&
      pointDistance(point, start.point) > 10
    ) {
      didDrag.current = true;
    }
  }

  function finishPointer(
    event: ReactPointerEvent<HTMLDivElement>,
    allowPan: boolean,
  ) {
    const wasPinching = pinchStart.current !== null;
    const start = gestureStart.current;
    if (allowPan && !wasPinching && start?.pointerId === event.pointerId) {
      const bounds = viewport.current?.getBoundingClientRect();
      if (bounds) {
        const deltaX = event.clientX - start.point.x;
        const deltaY = event.clientY - start.point.y;
        const threshold = Math.max(40, bounds.width * 0.2);
        const xOffset =
          Math.trunc(Math.abs(deltaX) / threshold) * (deltaX < 0 ? 1 : -1);
        const yOffset =
          Math.trunc(Math.abs(deltaY) / threshold) * (deltaY < 0 ? 1 : -1);
        if (xOffset !== 0 || yOffset !== 0) {
          setSector({
            x: start.sector.x + xOffset,
            y: start.sector.y + yOffset,
          });
        }
      }
    }

    if (longPressStart.current?.pointerId === event.pointerId) {
      if (longPressTimer.current) window.clearTimeout(longPressTimer.current);
      longPressTimer.current = null;
      if (longPressTriggered.current) {
        suppressClick.current = true;
        window.setTimeout(() => {
          suppressClick.current = false;
        }, 0);
      }
      longPressStart.current = null;
      longPressTriggered.current = false;
    }

    if (didDrag.current || wasPinching) {
      suppressClick.current = true;
      window.setTimeout(() => {
        suppressClick.current = false;
      }, 0);
    }

    pointerPositions.current.delete(event.pointerId);
    if (pointerPositions.current.size < 2) pinchStart.current = null;
    if (pointerPositions.current.size === 0) {
      gestureStart.current = null;
      didDrag.current = false;
    }
  }

  function cellName(position: Position) {
    const column = ((position.x % SECTOR_SIZE) + SECTOR_SIZE) % SECTOR_SIZE;
    const row = ((position.y % SECTOR_SIZE) + SECTOR_SIZE) % SECTOR_SIZE;
    return `${COLUMNS[column]}${row + 1}`;
  }

  function moveSector(xOffset: number, yOffset: number) {
    setSector((current) => ({
      x: current.x + xOffset,
      y: current.y + yOffset,
    }));
  }

  function navigateCell(position: Position, xOffset: number, yOffset: number) {
    const nextPosition = {
      x: position.x + xOffset,
      y: position.y + yOffset,
    };
    const nextSector = {
      x: Math.floor(nextPosition.x / SECTOR_SIZE),
      y: Math.floor(nextPosition.y / SECTOR_SIZE),
    };
    const nextCell = document.querySelector<HTMLButtonElement>(
      `[data-world-x="${nextPosition.x}"][data-world-y="${nextPosition.y}"]`,
    );

    if (nextCell) {
      nextCell.focus();
      return;
    }

    pendingFocus.current = nextPosition;
    setSector(nextSector);
  }

  const currentSectorKey = positionKey(sector);
  const currentSectorLocked = isSectorLocked(sector);
  const currentSectorUnlocked = unlockedSectors.has(currentSectorKey);
  const currentSectorProgress = currentSectorUnlocked
    ? 6
    : (lockedSectorProgress.get(currentSectorKey) ?? 0);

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

        <div className="mt-8 w-full rounded-2xl border border-white/10 bg-card/90 px-4 py-3 text-left sm:px-5">
          <div className="flex items-center justify-between gap-4">
            <div>
              <p className="text-xs font-medium uppercase tracking-wider text-slate-500">
                Sektor
              </p>
              <p className="mt-1 text-sm font-semibold text-slate-200">
                <span aria-label="Sektorposition">
                  {sector.x}, {sector.y}
                </span>
                <span className="mx-2 text-slate-600">·</span>
                10 × 10 Zellen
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

          <div className="mt-3 flex items-center gap-2">
            <label className="min-w-0 flex-1" htmlFor="seed">
              <span className="sr-only">Seed</span>
              <input
                id="seed"
                className="h-9 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 font-mono text-sm text-slate-200 outline-none focus:border-emerald-300"
                inputMode="numeric"
                onChange={(event) =>
                  setWorldSeed((current) => ({
                    ...current,
                    input: event.target.value,
                  }))
                }
                value={seedInput}
              />
            </label>
            <Button
              aria-label="Seed übernehmen"
              onClick={applySeed}
              size="sm"
              variant="secondary"
            >
              Laden
            </Button>
            <Button
              aria-label="Seed kopieren"
              onClick={copySeed}
              size="icon"
              variant="secondary"
            >
              <Copy aria-hidden="true" size={16} />
            </Button>
          </div>
        </div>

        <div className="mt-3 grid grid-cols-[40px_40px_40px] grid-rows-[40px_40px_40px] gap-1" aria-label="Sektor-Navigation">
          <span />
          <Button aria-label="Sektor nach Norden" onClick={() => moveSector(0, -1)} size="icon" variant="secondary">
            <ChevronUp aria-hidden="true" size={17} />
          </Button>
          <span />
          <Button aria-label="Sektor nach Westen" onClick={() => moveSector(-1, 0)} size="icon" variant="secondary">
            <ChevronLeft aria-hidden="true" size={17} />
          </Button>
          <span className="flex items-center justify-center text-xs text-slate-500">Sektor</span>
          <Button aria-label="Sektor nach Osten" onClick={() => moveSector(1, 0)} size="icon" variant="secondary">
            <ChevronRight aria-hidden="true" size={17} />
          </Button>
          <span />
          <Button aria-label="Sektor nach Süden" onClick={() => moveSector(0, 1)} size="icon" variant="secondary">
            <ChevronDown aria-hidden="true" size={17} />
          </Button>
          <span />
        </div>

        <p className="mt-3 text-xs text-slate-500">
          Zoom: <span aria-label="Zoomstufe">{Math.round(zoom * 100)} %</span>
        </p>

        <div
          aria-label="Erkundungsstatistik"
          className="mt-3 flex flex-wrap justify-center gap-x-4 gap-y-1 text-xs text-slate-400"
        >
          <span>Gelöste Sektoren: {solvedSectors.size}</span>
          <span>Aufgedeckte Zellen: {revealed.size}</span>
          <span>Minentreffer: {mineHits}</span>
        </div>

        {(currentSectorLocked || currentSectorUnlocked) && (
          <div
            aria-label="Freischaltfortschritt"
            className="mt-3 w-full rounded-xl border border-rose-300/20 bg-rose-300/5 p-3 text-left"
          >
            <p
              className={`text-sm font-semibold ${
                currentSectorLocked ? "text-rose-200" : "text-emerald-200"
              }`}
            >
              {currentSectorLocked
                ? `Sektor gesperrt: ${currentSectorProgress}/6`
                : "Sektor automatisch freigeschaltet: 6/6"}
            </p>
            <div
              aria-label="Nachbarsektoren"
              className="mx-auto mt-2 grid w-fit grid-cols-3 gap-1 text-center text-xs"
            >
              {[-1, 0, 1].flatMap((yOffset) =>
                [-1, 0, 1].map((xOffset) => {
                  const isCenter = xOffset === 0 && yOffset === 0;
                  if (isCenter) {
                    return (
                      <span
                        aria-label={
                          currentSectorLocked
                            ? "Gesperrter Sektor"
                            : "Freigeschalteter Sektor"
                        }
                        className={`flex size-10 items-center justify-center rounded border ${
                          currentSectorLocked
                            ? "border-rose-300/30 text-rose-200"
                            : "border-emerald-300/40 text-emerald-200"
                        }`}
                        key="locked"
                      >
                        {currentSectorLocked ? "Gesperrt" : "Frei"}
                      </span>
                    );
                  }

                  const neighbor = {
                    x: sector.x + xOffset,
                    y: sector.y + yOffset,
                  };
                  const isSolved = solvedSectors.has(positionKey(neighbor));
                  return (
                    <span
                      aria-label={`Nachbarsektor ${neighbor.x}, ${neighbor.y}, ${isSolved ? "gelöst" : "ungelöst"}`}
                      className={`flex size-10 items-center justify-center rounded border ${
                        isSolved
                          ? "border-emerald-300/40 bg-emerald-300/10 text-emerald-200"
                          : "border-slate-700 text-slate-400"
                      }`}
                      key={positionKey(neighbor)}
                    >
                      {neighbor.x}, {neighbor.y}
                    </span>
                  );
                }),
              )}
            </div>
          </div>
        )}

        {cascadeQueue.length > 0 && (
          <Button
            aria-label="Kaskade fortsetzen"
            className="mt-3"
            onClick={() => {
              if (safeStart) processCascadeBatch(safeStart);
            }}
            size="sm"
            variant="secondary"
          >
            Kaskade fortsetzen
          </Button>
        )}

        <div className="mt-4 w-full overflow-hidden rounded-2xl">
          <div
            aria-label="Minenwelt"
              className="grid w-full grid-cols-10 gap-1 rounded-2xl border border-white/10 bg-slate-950/60 p-2.5 shadow-2xl shadow-black/30 touch-none select-none cursor-grab sm:gap-1.5 sm:p-4"
            onClickCapture={(event) => {
              if (!didDrag.current && !suppressClick.current) return;
              event.preventDefault();
              event.stopPropagation();
              didDrag.current = false;
              suppressClick.current = false;
            }}
            onPointerCancel={(event) => finishPointer(event, false)}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={(event) => finishPointer(event, true)}
            ref={viewport}
            role="group"
            style={{
              transform: `scale(${zoom})`,
              transformOrigin: "center center",
            }}
          >
            {Array.from({ length: CELL_COUNT }, (_, index) => {
              const localX = index % SECTOR_SIZE;
              const localY = Math.floor(index / SECTOR_SIZE);
              const position = {
                x: sector.x * SECTOR_SIZE + localX,
                y: sector.y * SECTOR_SIZE + localY,
              };
              const key = positionKey(position);
              const isRevealed = revealed.has(key);
              const isFlagged = flagged.has(key);
              const cellSector = sectorOfCell(position);
              const cellSectorLocked = isSectorLocked(cellSector);
              const mine = isRevealed && isMine(seed, position, safeStart);
              const neighborCount =
                isRevealed && !mine
                  ? countNeighborMines(seed, position, safeStart)
                  : null;

              return (
                <button
                  key={index}
                  data-world-x={position.x}
                  data-world-y={position.y}
                  aria-label={
                    isRevealed
                      ? `Zelle ${cellName(position)}, ${mine ? "Mine" : `${neighborCount} Nachbarminen`}`
                      : `Zelle ${cellName(position)}, ${isFlagged ? "markiert, " : ""}verdeckt`
                  }
                  aria-pressed={isRevealed || isFlagged}
                  aria-disabled={cellSectorLocked}
                  className={`flex aspect-square min-w-0 items-center justify-center rounded-md text-xs font-bold transition duration-150 sm:rounded-lg sm:text-sm ${
                    isRevealed
                      ? mine
                        ? "bg-rose-500/20 text-rose-300"
                        : "bg-slate-800 text-emerald-200"
                      : isFlagged
                        ? "border border-amber-300/50 bg-amber-300/10 text-amber-200"
                        : cellSectorLocked
                          ? "cursor-not-allowed border border-slate-700/80 bg-slate-800/80 text-slate-500 opacity-60"
                          : "border border-slate-700/80 bg-slate-800/80 text-slate-500 hover:border-emerald-300/50 hover:bg-slate-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-300"
                  }`}
                  onClick={() => revealCell(position)}
                  onContextMenu={(event) => {
                    event.preventDefault();
                    const touchContextMenu =
                      "pointerType" in event.nativeEvent &&
                      event.nativeEvent.pointerType === "touch";
                    const pendingTouch =
                      longPressStart.current?.key === key &&
                      longPressTimer.current !== null;
                    if (touchContextMenu || pendingTouch) {
                      if (pendingTouch) {
                        if (longPressTimer.current) {
                          window.clearTimeout(longPressTimer.current);
                        }
                        longPressTimer.current = null;
                        longPressTriggered.current = true;
                        recentLongPress.current = {
                          key,
                          timestamp: Date.now(),
                        };
                        toggleFlag(position);
                      } else if (recentLongPress.current?.key === key) {
                        recentLongPress.current = null;
                      }
                      return;
                    }

                    const recent = recentLongPress.current;
                    if (
                      recent?.key === key &&
                      Date.now() - recent.timestamp < 1000
                    ) {
                      recentLongPress.current = null;
                      return;
                    }
                    toggleFlag(position);
                  }}
                  onPointerDown={(event) => handleCellPointerDown(position, event)}
                  onKeyDown={(event) => {
                    const movement: Record<string, Position> = {
                      ArrowDown: { x: 0, y: 1 },
                      ArrowLeft: { x: -1, y: 0 },
                      ArrowRight: { x: 1, y: 0 },
                      ArrowUp: { x: 0, y: -1 },
                    };
                    const offset = movement[event.key];

                    if (offset) {
                      event.preventDefault();
                      navigateCell(position, offset.x, offset.y);
                    } else if (
                      event.key.toLowerCase() === "f" &&
                      !event.repeat
                    ) {
                      event.preventDefault();
                      toggleFlag(position);
                    }
                  }}
                  type="button"
                >
                  {isRevealed
                    ? mine
                      ? "✹"
                      : neighborCount || ""
                    : isFlagged
                      ? "⚑"
                      : ""}
                </button>
              );
            })}
          </div>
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
