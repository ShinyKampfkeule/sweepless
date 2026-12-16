"use client";

import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
} from "react";
import {
  BarChart3,
  BookOpen,
  Copy,
  Languages,
  RotateCcw,
  Settings,
  ShieldCheck,
  X,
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

const COLUMNS = "ABCDEFGHIJ";
const GRID_CELL_SIZE = 36;
const MIN_ZOOM = 12 / GRID_CELL_SIZE;
const MAX_ZOOM = 64 / GRID_CELL_SIZE;
const VIEWPORT_BUFFER = 2;
const CASCADE_ZERO_LIMIT = 100;
const START_CAMERA: Position = {
  x: (SECTOR_SIZE - 1) / 2,
  y: (SECTOR_SIZE - 1) / 2,
};
const WORLD_STORAGE_KEY = "sweepless.world.v1";
const LANGUAGE_STORAGE_KEY = "sweepless-language";
const THEME_STORAGE_KEY = "sweepless-theme";
const TUTORIAL_STORAGE_KEY = "sweepless-tutorial-completed";
type Language = "de" | "en";
type Theme = "dark" | "light";

const translations = {
  de: {
    adventure: "Dein Abenteuer beginnt hier",
    heading: "Der erste Schritt ist sicher.",
    intro: "Decke ein Feld auf und erkunde eine immer weiter wachsende Minenwelt. Dein erster Zug kann keine Mine treffen.",
    endlessWorld: "ENDLOSE MINENWELT",
    sector: "Sektor",
    sectorCells: "10 × 10 Zellen",
    zoom: "Zoom",
    solved: "Gelöste Sektoren",
    revealed: "Aufgedeckte Zellen",
    hits: "Minentreffer",
    locked: "Gesperrt",
    free: "Frei",
    lockedSector: "Gesperrter Sektor",
    freeSector: "Freigeschalteter Sektor",
    neighborSector: "Nachbarsektor",
    solvedState: "gelöst",
    unsolvedState: "ungelöst",
    mineWorld: "Minenwelt",
    mine: "Mine",
    neighborMines: "Nachbarminen",
    covered: "verdeckt",
    marked: "markiert",
    cell: "Zelle",
    statusReady: "Wähle ein Feld — dein erster Zug ist sicher.",
    statusFirst: "Erste Zelle sicher aufgedeckt.",
    statusCascade: "Kaskade gestartet.",
    statusLocked: (x: number, y: number) => `Minentreffer — Sektor ${x}, ${y} gesperrt.`,
    statusUnlocked: "Sektor automatisch freigeschaltet: 6/6",
    controlHint: "Linksklick deckt auf · Lang-Linksklick oder Touch markiert · Rechtsklick markiert",
    sectorHint: "Ein gesperrter Sektor bleibt gesperrt. Löse sechs seiner acht Nachbarsektoren (6/6), um ihn wieder freizuschalten.",
    unlockProgress: "Freischaltfortschritt",
    neighborSectors: "Nachbarsektoren",
    replaceConfirm: "Die neue Minenwelt ersetzt den aktiven lokalen Spielstand. Wirklich fortfahren?",
    footerTagline: "Eine Zelle, acht Nachbarn — was liegt dahinter?",
    replaceCancelled: "Ersetzen der Minenwelt abgebrochen.",
    invalidSeed: "Ungültiger Seed. Verwende eine Zahl von 0 bis 4294967295.",
    seedCopied: "Seed in die Zwischenablage kopiert.",
    newWorldReady: "Neue Minenwelt bereit. Dein erster Zug ist sicher.",
    seedWorldReady: "Minenwelt mit eingegebenem Seed bereit.",
    cascadeComplete: "Kaskade vollständig aufgedeckt.",
    neighborsOpened: (count: number) => `${count} Nachbarminen aufgedeckt.`,
    flagMarked: (name: string) => `Zelle ${name} markiert.`,
    flagRemoved: (name: string) => `Markierung von Zelle ${name} entfernt.`,
    newWorld: "Neue Minenwelt",
    applySeed: "Seed übernehmen",
    copySeed: "Seed kopieren",
    language: "Sprache",
    german: "Deutsch",
    english: "English",
    theme: "Theme",
    dark: "Dunkel",
    light: "Hell",
    statistics: "Statistik",
    settings: "Einstellungen",
    flags: "Markierungen",
    reopenTutorial: "Tutorial erneut öffnen",
    close: "Schließen",
    tutorialTitle: "Sweepless-Tutorial",
    tutorialBack: "Zurück",
    tutorialNext: "Weiter",
    tutorialDone: "Fertig",
    tutorialSteps: [
      {
        title: "Panning & Zoom",
        desktop: "Ziehe mit gedrückter linker Maustaste oder verwende Pfeiltasten. Zoomen gelingt mit Mausrad oder +/-.",
        touch: "Ziehe mit einem Finger, um die Welt zu verschieben. Zwei-Finger-Pinch zoomt.",
      },
      {
        title: "Felder aufdecken",
        desktop: "Linksklick oder Enter deckt ein verdecktes Feld auf.",
        touch: "Tippe kurz auf ein Feld, um es aufzudecken.",
      },
      {
        title: "Zellen markieren",
        desktop: "Rechtsklick oder Lang-Linksklick markiert eine Zelle.",
        touch: "Langer Druck markiert eine Zelle.",
      },
      {
        title: "6/6-Freischaltung",
        desktop: "Nach einem Minentreffer bleibt der Sektor gesperrt, bis sechs der acht Nachbarsektoren gelöst sind.",
        touch: "Löse sechs Nachbarsektoren, um einen gesperrten Sektor wieder freizuschalten.",
      },
    ],
    sectorPosition: "Sektorposition",
    zoomLevel: "Zoomstufe",
  },
  en: {
    adventure: "Your adventure starts here",
    heading: "The first step is safe.",
    intro: "Reveal a cell and explore an ever-growing Minesweeper world. Your first move cannot hit a mine.",
    endlessWorld: "ENDLESS MINESWEEPER WORLD",
    sector: "Sector",
    sectorCells: "10 × 10 cells",
    zoom: "Zoom",
    solved: "Solved sectors",
    revealed: "Revealed cells",
    hits: "Mine hits",
    locked: "Locked",
    free: "Free",
    lockedSector: "Locked sector",
    freeSector: "Unlocked sector",
    neighborSector: "Neighbor sector",
    solvedState: "solved",
    unsolvedState: "unsolved",
    mineWorld: "Minesweeper world",
    mine: "Mine",
    neighborMines: "neighbor mines",
    covered: "covered",
    marked: "marked",
    cell: "Cell",
    statusReady: "Choose a cell — your first move is safe.",
    statusFirst: "First cell revealed safely.",
    statusCascade: "Reveal cascade started.",
    statusLocked: (x: number, y: number) => `Mine hit — sector ${x}, ${y} is locked.`,
    statusUnlocked: "Sector automatically unlocked: 6/6",
    controlHint: "Left click reveals · long left press or touch marks · right click marks",
    sectorHint: "A locked sector stays locked. Solve six of its eight neighboring sectors (6/6) to unlock it again.",
    unlockProgress: "Unlock progress",
    neighborSectors: "Neighbor sectors",
    replaceConfirm: "The new Minesweeper world replaces the active local progress. Continue?",
    footerTagline: "One cell, eight neighbors — what lies beneath?",
    replaceCancelled: "Replacing the Minesweeper world was cancelled.",
    invalidSeed: "Invalid seed. Use a number from 0 to 4294967295.",
    seedCopied: "Seed copied to the clipboard.",
    newWorldReady: "New Minesweeper world ready. Your first move is safe.",
    seedWorldReady: "Minesweeper world with the entered seed is ready.",
    cascadeComplete: "Reveal cascade completed.",
    neighborsOpened: (count: number) => `${count} neighboring mines revealed.`,
    flagMarked: (name: string) => `Cell ${name} marked.`,
    flagRemoved: (name: string) => `Mark from cell ${name} removed.`,
    newWorld: "New Minesweeper world",
    applySeed: "Apply seed",
    copySeed: "Copy seed",
    language: "Language",
    german: "Deutsch",
    english: "English",
    theme: "Theme",
    dark: "Dark",
    light: "Light",
    statistics: "Statistics",
    settings: "Settings",
    flags: "Flags",
    reopenTutorial: "Reopen tutorial",
    close: "Close",
    tutorialTitle: "Sweepless tutorial",
    tutorialBack: "Back",
    tutorialNext: "Next",
    tutorialDone: "Done",
    tutorialSteps: [
      {
        title: "Panning & Zoom",
        desktop: "Drag with the left mouse button held or use arrow keys. Zoom with the mouse wheel or +/-.",
        touch: "Drag with one finger to move around. Pinch with two fingers to zoom.",
      },
      {
        title: "Reveal cells",
        desktop: "Left-click or press Enter to reveal a covered cell.",
        touch: "Tap a cell briefly to reveal it.",
      },
      {
        title: "Mark cells",
        desktop: "Right-click or long left press to mark a cell.",
        touch: "Long press to mark a cell.",
      },
      {
        title: "6/6 unlocking",
        desktop: "After a mine hit, the sector stays locked until six of its eight neighboring sectors are solved.",
        touch: "Solve six neighboring sectors to unlock a locked sector again.",
      },
    ],
    sectorPosition: "Sector position",
    zoomLevel: "Zoom level",
  },
} as const;

function translateStatus(status: string, language: Language): string {
  const text = translations[language];
  if (status.includes("Wähle ein Feld") || status.includes("Choose a cell")) return text.statusReady;
  if (status.includes("6/6")) return text.statusUnlocked;
  if (status.includes("Erste Zelle") || status.includes("First cell")) return text.statusFirst;
  if (status.includes("Kaskade gestartet") || status.includes("cascade started")) return text.statusCascade;
  if (status.includes("Kaskade vollständig") || status.includes("cascade completed")) return text.cascadeComplete;
  if (status.includes("Ungültiger Seed") || status.includes("Invalid seed")) return text.invalidSeed;
  if (status.includes("Seed in die Zwischenablage") || status.includes("Seed copied")) return text.seedCopied;
  if (status.includes("abgebrochen") || status.includes("cancelled")) return text.replaceCancelled;
  if (status.includes("Neue Minenwelt bereit") || status.includes("New Minesweeper world ready")) return text.newWorldReady;
  if (status.includes("Minenwelt mit eingegebenem Seed") || status.includes("Minesweeper world with the entered seed")) return text.seedWorldReady;

  const lockedMatch = status.match(/(?:Sektor|sector) (-?\d+), (-?\d+)/);
  if (
    status.includes("Minentreffer") ||
    status.includes("Mine hit")
  ) {
    if (lockedMatch) return text.statusLocked(Number(lockedMatch[1]), Number(lockedMatch[2]));
  }
  const neighborMatch = status.match(/(\d+) Nachbarminen|(\d+) neighboring mines/);
  if (neighborMatch) return text.neighborsOpened(Number(neighborMatch[1] ?? neighborMatch[2]));
  const markedMatch = status.match(/Zelle (.+) markiert|Cell (.+) marked/);
  if (markedMatch) return text.flagMarked(markedMatch[1] ?? markedMatch[2]);
  const removedMatch = status.match(/Markierung von Zelle (.+) entfernt|Mark from cell (.+) removed/);
  if (removedMatch) return text.flagRemoved(removedMatch[1] ?? removedMatch[2]);
  return status;
}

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

function sectorAtCamera(camera: Position): Position {
  return sectorOfCell({
    x: Math.floor(camera.x + 0.5),
    y: Math.floor(camera.y + 0.5),
  });
}

function cameraForSector(sector: Position): Position {
  return {
    x: sector.x * SECTOR_SIZE + START_CAMERA.x,
    y: sector.y * SECTOR_SIZE + START_CAMERA.y,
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

function isCameraPosition(value: unknown): value is Position {
  if (!value || typeof value !== "object") return false;
  const position = value as Partial<Position>;
  return (
    typeof position.x === "number" &&
    Number.isFinite(position.x) &&
    typeof position.y === "number" &&
    Number.isFinite(position.y)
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
  const [mineHitKey, setMineHitKey] = useState<string | null>(null);
  const [lockFeedback, setLockFeedback] = useState<Set<string>>(
    () => new Set(),
  );
  const [unlockFeedback, setUnlockFeedback] = useState<Set<string>>(
    () => new Set(),
  );
  const [revealDelays, setRevealDelays] = useState<Map<string, number>>(
    () => new Map(),
  );
  const [mineHits, setMineHits] = useState(0);
  const [camera, setCamera] = useState<Position>(START_CAMERA);
  const [viewportSize, setViewportSize] = useState({ width: 0, height: 0 });
  const [zoom, setZoom] = useState(1);
  const [status, setStatus] = useState("Wähle ein Feld — dein erster Zug ist sicher.");
  const [isHydrated, setIsHydrated] = useState(false);
  const [language, setLanguage] = useState<Language>("de");
  const [theme, setTheme] = useState<Theme>("dark");
  const [statisticsOpen, setStatisticsOpen] = useState(true);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [tutorialOpen, setTutorialOpen] = useState(false);
  const [tutorialStep, setTutorialStep] = useState(0);
  const [preferencesHydrated, setPreferencesHydrated] = useState(false);
  const text = translations[language];
  const sector = useMemo(() => sectorAtCamera(camera), [camera]);
  const cellSize = GRID_CELL_SIZE * zoom;
  const cellPitch = cellSize + 1;
  const grid = useMemo(() => {
    if (viewportSize.width === 0 || viewportSize.height === 0) return null;

    const columnCount = Math.ceil(viewportSize.width / cellSize) + VIEWPORT_BUFFER * 2;
    const rowCount = Math.ceil(viewportSize.height / cellSize) + VIEWPORT_BUFFER * 2;
    const columns = columnCount + (columnCount % 2);
    const rows = rowCount + (rowCount % 2);
    return {
      columns,
      rows,
      startX: Math.floor(camera.x - (columns - 1) / 2),
      startY: Math.floor(camera.y - (rows - 1) / 2),
    };
  }, [camera, cellSize, viewportSize]);

  useEffect(() => {
    const frame = window.requestAnimationFrame(() => {
      const storedLanguage = window.localStorage.getItem(LANGUAGE_STORAGE_KEY);
      const nextLanguage: Language =
        storedLanguage === "de" || storedLanguage === "en"
          ? storedLanguage
          : navigator.language.toLowerCase().startsWith("de")
            ? "de"
            : "en";
      const storedTheme = window.localStorage.getItem(THEME_STORAGE_KEY);
      setLanguage(nextLanguage);
      setTheme(storedTheme === "light" ? "light" : "dark");
      setTutorialStep(0);
      setTutorialOpen(
        window.localStorage.getItem(TUTORIAL_STORAGE_KEY) !== "completed",
      );
      setPreferencesHydrated(true);
    });
    return () => window.cancelAnimationFrame(frame);
  }, []);

  useEffect(() => {
    if (!preferencesHydrated) return;
    document.documentElement.lang = language;
    document.documentElement.dataset.theme = theme;
    window.localStorage.setItem(LANGUAGE_STORAGE_KEY, language);
    window.localStorage.setItem(THEME_STORAGE_KEY, theme);
  }, [language, preferencesHydrated, theme]);

  useEffect(() => {
    if (!preferencesHydrated) return;
    const frame = window.requestAnimationFrame(() => {
      setStatus((current) => translateStatus(current, language));
    });
    return () => window.cancelAnimationFrame(frame);
  }, [language, preferencesHydrated]);

  useEffect(() => {
    if (!settingsOpen && !statisticsOpen && !tutorialOpen) return;
    function closeOnEscape(event: KeyboardEvent) {
      if (event.key !== "Escape") return;
      event.preventDefault();
      if (tutorialOpen) {
        closeTutorial();
      } else if (settingsOpen) {
        setSettingsOpen(false);
        window.requestAnimationFrame(() => settingsToggleRef.current?.focus());
      } else if (statisticsOpen) {
        setStatisticsOpen(false);
        window.requestAnimationFrame(() => statisticsToggleRef.current?.focus());
      }
    }
    window.addEventListener("keydown", closeOnEscape);
    return () => window.removeEventListener("keydown", closeOnEscape);
  }, [settingsOpen, statisticsOpen, tutorialOpen]);

  useEffect(() => {
    if (!tutorialOpen) return;
    window.requestAnimationFrame(() => tutorialCloseRef.current?.focus());
  }, [tutorialOpen]);

  const pendingFocus = useRef<Position | null>(null);
  const statisticsToggleRef = useRef<HTMLButtonElement>(null);
  const settingsToggleRef = useRef<HTMLButtonElement>(null);
  const tutorialCloseRef = useRef<HTMLButtonElement>(null);
  const viewport = useRef<HTMLDivElement>(null);
  const pointerPositions = useRef(new Map<number, PointerPoint>());
  const gestureStart = useRef<{
    pointerId: number;
    point: PointerPoint;
    camera: Position;
  } | null>(null);
  const pinchStart = useRef<{
    distance: number;
    zoom: number;
    anchor: Position;
  } | null>(null);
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
      setUnlockFeedback((current) => {
        const next = new Set(current);
        for (const key of unlocked) next.add(key);
        return next;
      });
      window.setTimeout(() => {
        setUnlockFeedback((current) => {
          const next = new Set(current);
          for (const key of unlocked) next.delete(key);
          return next;
        });
      }, 500);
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
  }, [camera]);

  useEffect(() => {
    const element = viewport.current;
    if (!element) return;

    const resizeObserver = new ResizeObserver(([entry]) => {
      if (!entry) return;
      setViewportSize({
        width: entry.contentRect.width,
        height: entry.contentRect.height,
      });
    });
    resizeObserver.observe(element);

    const handleWheel = (event: WheelEvent) => {
      event.preventDefault();
      const nextZoom = clampZoom(zoom - event.deltaY * 0.001);
      if (nextZoom === zoom) return;

      const bounds = element.getBoundingClientRect();
      const offsetX = event.clientX - (bounds.left + bounds.width / 2);
      const offsetY = event.clientY - (bounds.top + bounds.height / 2);
      const currentCellPitch = GRID_CELL_SIZE * zoom + 1;
      const nextCellPitch = GRID_CELL_SIZE * nextZoom + 1;
      const anchor = {
        x: camera.x + offsetX / currentCellPitch,
        y: camera.y + offsetY / currentCellPitch,
      };

      setCamera({
        x: anchor.x - offsetX / nextCellPitch,
        y: anchor.y - offsetY / nextCellPitch,
      });
      setZoom(nextZoom);
    };

    element.addEventListener("wheel", handleWheel, { passive: false });
    return () => {
      resizeObserver.disconnect();
      element.removeEventListener("wheel", handleWheel);
      if (longPressTimer.current) window.clearTimeout(longPressTimer.current);
    };
  }, [camera, zoom]);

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
          camera?: unknown;
          sector?: Position;
          zoom?: unknown;
          status?: unknown;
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
          if (isCameraPosition(saved.camera)) {
            setCamera(saved.camera);
          } else if (isPosition(saved.sector)) {
            setCamera(cameraForSector(saved.sector));
          }
          if (
            typeof saved.zoom === "number" &&
            saved.zoom >= MIN_ZOOM &&
            saved.zoom <= MAX_ZOOM
          ) {
            setZoom(saved.zoom);
          }
          if (typeof saved.status === "string") setStatus(saved.status);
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
        camera,
        sector,
        zoom,
        status,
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
    camera,
    sector,
    zoom,
    status,
  ]);

  function worldHasProgress() {
    return (
      safeStart !== null ||
      revealed.size > 0 ||
      flagged.size > 0 ||
      lockedSectors.size > 0 ||
      mineHits > 0 ||
      camera.x !== START_CAMERA.x ||
      camera.y !== START_CAMERA.y
    );
  }

  function confirmWorldReplacement() {
    return (
      !worldHasProgress() ||
      window.confirm(text.replaceConfirm)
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
    setMineHitKey(null);
    setLockFeedback(new Set());
    setUnlockFeedback(new Set());
    setRevealDelays(new Map());
    setMineHits(0);
    setCamera(START_CAMERA);
    setZoom(1);
    setStatus(nextStatus);
  }

  function startNewWorld() {
    if (!confirmWorldReplacement()) {
      setStatus(text.replaceCancelled);
      return;
    }
    const nextSeed = globalThis.crypto.getRandomValues(new Uint32Array(1))[0];
    replaceWorld(
      nextSeed,
      text.newWorldReady,
    );
    setSettingsOpen(false);
    window.requestAnimationFrame(() => settingsToggleRef.current?.focus());
  }

  function closeTutorial() {
    window.localStorage.setItem(TUTORIAL_STORAGE_KEY, "completed");
    setTutorialOpen(false);
    setTutorialStep(0);
    window.requestAnimationFrame(() => settingsToggleRef.current?.focus());
  }

  function applySeed() {
    const parsed = parseSeed(seedInput);
    if (parsed === null) {
      setStatus(text.invalidSeed);
      return;
    }
    if (!confirmWorldReplacement()) {
      setWorldSeed((current) => ({ ...current, input: String(seed) }));
      setStatus(text.replaceCancelled);
      return;
    }
    replaceWorld(parsed, text.seedWorldReady);
    setSettingsOpen(false);
    window.requestAnimationFrame(() => settingsToggleRef.current?.focus());
  }

  async function copySeed() {
    await navigator.clipboard.writeText(String(seed));
    setStatus(text.seedCopied);
  }

  function startCascade(position: Position, activeSafeStart: Position) {
    const nextRevealed = new Set(revealed);
    const seen = new Set([positionKey(position)]);
    const queue = [position];
    let revealedZeros = 0;

    while (queue.length > 0 && revealedZeros < CASCADE_ZERO_LIMIT) {
      const current = queue.shift()!;
      const key = positionKey(current);
      if (
        nextRevealed.has(key) ||
        flagged.has(key) ||
        isSectorLocked(sectorOfCell(current)) ||
        isMine(seed, current, activeSafeStart)
      ) {
        continue;
      }

      nextRevealed.add(key);
      const neighborCount = countNeighborMines(
        seed,
        current,
        activeSafeStart,
      );
      if (neighborCount !== 0) continue;

      revealedZeros += 1;
      for (let yOffset = -1; yOffset <= 1; yOffset += 1) {
        for (let xOffset = -1; xOffset <= 1; xOffset += 1) {
          if (xOffset === 0 && yOffset === 0) continue;
          const neighbor = {
            x: current.x + xOffset,
            y: current.y + yOffset,
          };
          const neighborKey = positionKey(neighbor);
          if (
            seen.has(neighborKey) ||
            nextRevealed.has(neighborKey) ||
            flagged.has(neighborKey) ||
            isSectorLocked(sectorOfCell(neighbor)) ||
            isMine(seed, neighbor, activeSafeStart)
          ) {
            continue;
          }
          seen.add(neighborKey);
          if (countNeighborMines(seed, neighbor, activeSafeStart) === 0) {
            queue.push(neighbor);
          } else {
            nextRevealed.add(neighborKey);
          }
        }
      }
    }

    setRevealed(nextRevealed);
    setRevealDelays((current) => {
      const next = new Map(current);
      let index = 0;
      for (const key of nextRevealed) {
        if (!current.has(key)) {
          next.set(key, index);
          index += 1;
        }
      }
      return next;
    });
    return reconcileLockedSectors(nextRevealed, activeSafeStart);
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
      setMineHitKey(key);
      window.setTimeout(() => setMineHitKey((current) => current === key ? null : current), 300);
      setLockFeedback((current) => new Set([...current, cellSectorKey]));
      window.setTimeout(() => {
        setLockFeedback((current) => {
          const next = new Set(current);
          next.delete(cellSectorKey);
          return next;
        });
      }, 500);
      setUnlockedSectors((current) => {
        const next = new Set(current);
        next.delete(cellSectorKey);
        return next;
      });
      setMineHits((current) => current + 1);
      const didUnlock = reconcileLockedSectors(
        nextRevealed,
        activeSafeStart,
        nextLocks,
      );
      setStatus(
        didUnlock
          ? text.statusUnlocked
          : text.statusLocked(cellSector.x, cellSector.y),
      );
      return;
    }

    const neighborCount = countNeighborMines(seed, position, activeSafeStart);
    const nextRevealed = new Set(revealed).add(key);
    setRevealed(nextRevealed);
    setRevealDelays((current) => {
      if (current.has(key)) return current;
      const next = new Map(current);
      next.set(key, 0);
      return next;
    });

    if (neighborCount === 0) {
      const didUnlock = startCascade(position, activeSafeStart);
      if (!didUnlock) {
        setStatus(
          !safeStart
            ? text.statusFirst
            : text.statusCascade,
        );
      }
    } else {
      const didUnlock = reconcileLockedSectors(
        nextRevealed,
        activeSafeStart,
      );
      setStatus(
        didUnlock
          ? text.statusUnlocked
          : !safeStart
            ? text.statusFirst
            : text.neighborsOpened(neighborCount),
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
        ? text.flagRemoved(cellName(position))
        : text.flagMarked(cellName(position)),
    );
  }

  function handleCellPointerDown(
    position: Position,
    event: ReactPointerEvent<HTMLButtonElement>,
  ) {
    if (event.button !== 0) return;
    if (revealed.has(positionKey(position))) return;
    if (isSectorLocked(sectorOfCell(position))) return;

    if (longPressTimer.current) window.clearTimeout(longPressTimer.current);
    longPressStart.current = {
      pointerId: event.pointerId,
      point: { x: event.clientX, y: event.clientY },
      key: positionKey(position),
    };
    longPressTriggered.current = false;
    longPressTimer.current = window.setTimeout(() => {
      if (event.pointerType === "touch") {
        recentLongPress.current = {
          key: positionKey(position),
          timestamp: Date.now(),
        };
      } else {
        recentLongPress.current = null;
      }
      toggleFlag(position);
      longPressTriggered.current = true;
      longPressTimer.current = null;
    }, 550);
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
      gestureStart.current = { pointerId: event.pointerId, point, camera };
      pinchStart.current = null;
      didDrag.current = false;
    } else if (pointerPositions.current.size === 2) {
      gestureStart.current = null;
      if (longPressTimer.current) window.clearTimeout(longPressTimer.current);
      longPressTimer.current = null;
      longPressStart.current = null;
      const [first, second] = [...pointerPositions.current.values()];
      const distance = pointDistance(first, second);
      if (distance > 0) {
        const bounds = event.currentTarget.getBoundingClientRect();
        const center = {
          x: (first.x + second.x) / 2,
          y: (first.y + second.y) / 2,
        };
        pinchStart.current = {
          distance,
          zoom,
          anchor: {
            x: camera.x + (center.x - (bounds.left + bounds.width / 2)) / cellPitch,
            y: camera.y + (center.y - (bounds.top + bounds.height / 2)) / cellPitch,
          },
        };
      } else {
        pinchStart.current = null;
      }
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
      const center = {
        x: (first.x + second.x) / 2,
        y: (first.y + second.y) / 2,
      };
      const nextZoom = clampZoom(
        pinchStart.current.zoom *
          (pointDistance(first, second) / pinchStart.current.distance),
      );
      const bounds = event.currentTarget.getBoundingClientRect();
      const nextCellPitch = GRID_CELL_SIZE * nextZoom + 1;
      setCamera({
        x:
          pinchStart.current.anchor.x -
          (center.x - (bounds.left + bounds.width / 2)) / nextCellPitch,
        y:
          pinchStart.current.anchor.y -
          (center.y - (bounds.top + bounds.height / 2)) / nextCellPitch,
      });
      setZoom(nextZoom);
      didDrag.current = true;
      return;
    }

    const start = gestureStart.current;
    if (
      start?.pointerId === event.pointerId &&
      pointDistance(point, start.point) > 10
    ) {
      didDrag.current = true;
      setCamera({
        x: start.camera.x - (point.x - start.point.x) / cellPitch,
        y: start.camera.y - (point.y - start.point.y) / cellPitch,
      });
    }
  }

  function finishPointer(
    event: ReactPointerEvent<HTMLDivElement>,
    allowPan: boolean,
  ) {
    const wasPinching = pinchStart.current !== null;
    const start = gestureStart.current;
    if (
      allowPan &&
      !wasPinching &&
      didDrag.current &&
      start?.pointerId === event.pointerId
    ) {
      const deltaX = event.clientX - start.point.x;
      const deltaY = event.clientY - start.point.y;
      setCamera({
        x: start.camera.x - deltaX / cellPitch,
        y: start.camera.y - deltaY / cellPitch,
      });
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

  function navigateCell(position: Position, xOffset: number, yOffset: number) {
    const nextPosition = {
      x: position.x + xOffset,
      y: position.y + yOffset,
    };
    const nextSector = {
      x: Math.floor(nextPosition.x / SECTOR_SIZE),
      y: Math.floor(nextPosition.y / SECTOR_SIZE),
    };

    if (
      nextSector.x !== sector.x ||
      nextSector.y !== sector.y
    ) {
      pendingFocus.current = nextPosition;
      setCamera(cameraForSector(nextSector));
      return;
    }

    pendingFocus.current = nextPosition;

    const nextCell = document.querySelector<HTMLButtonElement>(
      `[data-world-x="${nextPosition.x}"][data-world-y="${nextPosition.y}"]`,
    );
    const viewportBounds = viewport.current?.getBoundingClientRect();
    const nextCellBounds = nextCell?.getBoundingClientRect();
    const needsHorizontalFollow =
      xOffset !== 0 &&
      viewportBounds &&
      nextCellBounds &&
      (nextCellBounds.left < viewportBounds.left ||
        nextCellBounds.right > viewportBounds.right);
    const needsVerticalFollow =
      yOffset !== 0 &&
      viewportBounds &&
      nextCellBounds &&
      (nextCellBounds.top < viewportBounds.top ||
        nextCellBounds.bottom > viewportBounds.bottom);

    if (!nextCell || needsHorizontalFollow || needsVerticalFollow) {
      setCamera({
        x: camera.x + xOffset,
        y: camera.y + yOffset,
      });
      return;
    }

    nextCell.focus();
    pendingFocus.current = null;
  }

  const currentSectorKey = positionKey(sector);
  const currentSectorLocked = isSectorLocked(sector);
  const currentSectorUnlocked = unlockedSectors.has(currentSectorKey);
  const currentSectorProgress = currentSectorUnlocked
    ? 6
    : (lockedSectorProgress.get(currentSectorKey) ?? 0);

  return (
    <main
      data-hydrated={isHydrated ? "true" : "false"}
      className="relative h-dvh w-full overflow-hidden"
    >
      <div
        aria-label={text.mineWorld}
        className="absolute inset-0 z-0 overflow-hidden bg-slate-950/60 touch-none select-none"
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
      >
        {grid && (
          <div
            className="absolute left-1/2 top-1/2 grid gap-px"
            style={{
              gridTemplateColumns: `repeat(${grid.columns}, ${cellSize}px)`,
              gridTemplateRows: `repeat(${grid.rows}, ${cellSize}px)`,
              transform: `translate(calc(-50% + ${(grid.startX + (grid.columns - 1) / 2 - camera.x) * cellPitch}px), calc(-50% + ${(grid.startY + (grid.rows - 1) / 2 - camera.y) * cellPitch}px))`,
            }}
          >
            {Array.from(
              { length: grid.columns * grid.rows },
              (_, index) => {
                const position = {
                  x: grid.startX + (index % grid.columns),
                  y: grid.startY + Math.floor(index / grid.columns),
                };
                const key = positionKey(position);
                const isRevealed = revealed.has(key);
                const isFlagged = flagged.has(key);
                const cellSector = sectorOfCell(position);
                const cellSectorLocked = isSectorLocked(cellSector);
                const mine =
                  isRevealed && isMine(seed, position, safeStart);
                const neighborCount =
                  isRevealed && !mine
                    ? countNeighborMines(seed, position, safeStart)
                    : null;
                const cellSectorKey = positionKey(cellSector);
                const revealDelay = revealDelays.get(key) ?? 0;
                const sectorLabel =
                  cellSector.x === 0 && cellSector.y === 0
                    ? ""
                    : `${text.sector} ${cellSector.x}, ${cellSector.y}: `;
                const sectorLines = [
                  position.x % SECTOR_SIZE === 0
                    ? "border-l-2 border-l-slate-400/25"
                    : "",
                  position.y % SECTOR_SIZE === 0
                    ? "border-t-2 border-t-slate-400/25"
                    : "",
                ].join(" ");

                return (
                  <button
                    key={key}
                    data-world-x={position.x}
                    data-world-y={position.y}
                    data-revealed={isRevealed ? "true" : undefined}
                    data-mine-hit={mineHitKey === key ? "true" : undefined}
                    data-sector-lock={lockFeedback.has(cellSectorKey) ? "true" : undefined}
                    data-sector-unlock={unlockFeedback.has(cellSectorKey) ? "true" : undefined}
                    style={{
                      animationDelay: isRevealed ? `${revealDelay * 25}ms` : undefined,
                    }}
                    aria-label={
                      isRevealed
                        ? `${sectorLabel}${text.cell} ${cellName(position)}, ${mine ? text.mine : `${neighborCount} ${text.neighborMines}`}`
                        : `${sectorLabel}${text.cell} ${cellName(position)}, ${isFlagged ? `${text.marked}, ` : ""}${text.covered}`
                    }
                    aria-pressed={isRevealed || isFlagged}
                    aria-disabled={cellSectorLocked}
                    className={`flex size-full min-w-0 items-center justify-center rounded-[2px] text-[10px] font-bold transition duration-150 ${
                      isRevealed
                        ? mine
                          ? "mine-hit-cell bg-rose-500/20 text-rose-300"
                          : "cell-reveal bg-slate-800 text-emerald-200"
                        : isFlagged
                          ? "border border-amber-300/50 bg-amber-300/10 text-amber-200"
                          : cellSectorLocked
                            ? "cursor-not-allowed border border-slate-700/80 bg-slate-800/80 text-slate-500 opacity-60"
                            : "border border-slate-700/80 bg-slate-800/80 text-slate-500 hover:border-emerald-300/50 hover:bg-slate-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-300"
                    } ${lockFeedback.has(cellSectorKey) ? "sector-lock-feedback" : ""} ${unlockFeedback.has(cellSectorKey) ? "sector-unlock-feedback" : ""} ${sectorLines}`}
                    onClick={() => {
                      if (suppressClick.current) return;
                      revealCell(position);
                    }}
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
                    onPointerDown={(event) =>
                      handleCellPointerDown(position, event)
                    }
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
                        event.key === "Enter" ||
                        event.key === " "
                      ) {
                        event.preventDefault();
                        revealCell(position);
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
              },
            )}
          </div>
        )}
      </div>

      <header
        role="banner"
        className="pointer-events-none fixed inset-x-0 top-0 z-30 flex items-center justify-between border-b border-white/10 bg-background/70 px-3 py-2 backdrop-blur-md sm:px-4 sm:py-3"
      >
        <Link
          aria-label={language === "de" ? "Sweepless Startseite" : "Sweepless home"}
          className="pointer-events-auto flex items-center gap-2 sm:gap-3"
          href="/"
        >
          <span className="flex size-10 items-center justify-center rounded-xl bg-emerald-300 text-slate-950">
            <ShieldCheck aria-hidden="true" size={21} strokeWidth={2.5} />
          </span>
          <span className="hidden text-xl font-bold tracking-tight text-foreground sm:inline">
            Sweepless
          </span>
        </Link>
        <div className="flex items-center gap-2">
          <Button
            ref={statisticsToggleRef}
            aria-expanded={statisticsOpen}
            aria-label={text.statistics}
            onClick={() => setStatisticsOpen((open) => !open)}
            size="icon"
            variant="secondary"
            className="pointer-events-auto"
          >
            <BarChart3 aria-hidden="true" size={18} />
          </Button>
          <Button
            ref={settingsToggleRef}
            aria-expanded={settingsOpen}
            aria-label={text.settings}
            onClick={() => setSettingsOpen((open) => !open)}
            size="icon"
            variant="secondary"
            className="pointer-events-auto"
          >
            <Settings aria-hidden="true" size={18} />
          </Button>
        </div>
      </header>

      {statisticsOpen && (
        <aside
          aria-label={language === "de" ? "Erkundungsstatistik" : "Exploration statistics"}
          className="pointer-events-none fixed left-3 right-3 top-16 z-25 mx-auto flex max-w-xl flex-wrap items-center justify-center gap-x-4 gap-y-1 rounded-xl border border-white/10 bg-card/80 px-3 py-2 text-xs text-slate-300 shadow-lg backdrop-blur-md sm:left-4 sm:right-auto sm:mx-0 sm:justify-start sm:px-4"
        >
          <span>{text.solved}: {solvedSectors.size}</span>
          <span>{text.revealed}: {revealed.size}</span>
          <span>{text.hits}: {mineHits}</span>
          <span>{text.flags}: {flagged.size}</span>
          <span>
            {text.sector}: <span aria-label={text.sectorPosition}>{sector.x}, {sector.y}</span>
          </span>
          <span>
            {text.zoom}: <span aria-label={text.zoomLevel}>{Math.round(zoom * 100)} %</span>
          </span>
        </aside>
      )}

      {settingsOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={text.settings}
          className="fixed right-3 top-16 z-40 w-[calc(100%-1.5rem)] max-w-sm rounded-2xl border border-white/10 bg-card/95 p-4 shadow-2xl backdrop-blur-xl sm:right-4"
        >
          <div className="mb-3 flex items-center justify-between">
            <h2 className="font-bold text-foreground">{text.settings}</h2>
            <Button
              aria-label={text.close}
              onClick={() => {
                setSettingsOpen(false);
                window.requestAnimationFrame(() => settingsToggleRef.current?.focus());
              }}
              size="icon"
              variant="secondary"
            >
              <X aria-hidden="true" size={18} />
            </Button>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <Button
              aria-label={`${text.language}: ${language === "de" ? text.german : text.english}`}
              onClick={() => {
                const nextLanguage = language === "de" ? "en" : "de";
                setLanguage(nextLanguage);
                document.documentElement.lang = nextLanguage;
                window.localStorage.setItem(LANGUAGE_STORAGE_KEY, nextLanguage);
              }}
              variant="secondary"
            >
              <Languages aria-hidden="true" size={16} />
              {language === "de" ? "DE" : "EN"}
            </Button>
            <Button
              aria-label={`${text.theme}: ${theme === "dark" ? text.dark : text.light}`}
              onClick={() => {
                const nextTheme = theme === "dark" ? "light" : "dark";
                setTheme(nextTheme);
                document.documentElement.dataset.theme = nextTheme;
                window.localStorage.setItem(THEME_STORAGE_KEY, nextTheme);
              }}
              variant="secondary"
            >
              {theme === "dark" ? text.dark : text.light}
            </Button>
          </div>

          <div className="mt-3 flex items-center gap-2">
            <label className="min-w-0 flex-1" htmlFor="seed">
              <span className="sr-only">Seed</span>
              <input
                id="seed"
                className="h-9 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 font-mono text-sm text-slate-200 outline-none focus:border-emerald-300 focus:ring-2 focus:ring-emerald-300"
                disabled={!isHydrated}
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
              aria-label={text.applySeed}
              disabled={!isHydrated}
              onClick={applySeed}
              size="sm"
              variant="secondary"
            >
              {text.applySeed}
            </Button>
            <Button
              aria-label={text.copySeed}
              disabled={!isHydrated}
              onClick={copySeed}
              size="icon"
              variant="secondary"
            >
              <Copy aria-hidden="true" size={16} />
            </Button>
          </div>

          <div className="mt-3 grid gap-2">
            <Button
              aria-label={text.newWorld}
              disabled={!isHydrated}
              onClick={startNewWorld}
              variant="secondary"
            >
              <RotateCcw aria-hidden="true" size={16} />
              {text.newWorld}
            </Button>
            <Button
              aria-label={text.reopenTutorial}
              onClick={() => {
                setTutorialStep(0);
                setTutorialOpen(true);
                setSettingsOpen(false);
                window.requestAnimationFrame(() => settingsToggleRef.current?.focus());
              }}
              variant="secondary"
            >
              <BookOpen aria-hidden="true" size={16} />
              {text.reopenTutorial}
            </Button>
          </div>
        </div>
      )}

      {tutorialOpen && (
        <section
          role="dialog"
          aria-modal="false"
          aria-label={text.tutorialTitle}
          className="pointer-events-none fixed left-3 right-3 top-32 z-20 mx-auto flex max-h-[calc(100dvh-7rem)] max-w-xl flex-col overflow-y-auto rounded-2xl border border-white/10 bg-card/95 p-4 text-left shadow-2xl backdrop-blur-xl sm:left-4 sm:right-auto sm:top-32 sm:max-h-[calc(100dvh-8rem)] sm:w-[min(100%-2rem,34rem)] sm:p-5"
        >
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.24em] text-emerald-300">
                {language === "de" ? "Kurze Einführung" : "Quick introduction"}
              </p>
              <h1 className="mt-1 text-xl font-bold tracking-tight text-foreground sm:text-2xl">
                {text.tutorialTitle}
              </h1>
              <h2 className="mt-2 text-lg font-bold text-foreground sm:text-xl">
                {text.heading}
              </h2>
            </div>
            <Button
              ref={tutorialCloseRef}
              aria-label={text.close}
              onClick={closeTutorial}
              size="icon"
              variant="secondary"
              className="pointer-events-auto shrink-0"
            >
              <X aria-hidden="true" size={16} />
            </Button>
          </div>

          <div className="mt-4 rounded-xl border border-white/10 bg-background/40 p-4">
            <p className="text-sm font-bold text-emerald-300">
              {tutorialStep + 1} / {text.tutorialSteps.length}
            </p>
            <h2 className="mt-1 text-lg font-bold text-foreground">
              {text.tutorialSteps[tutorialStep].title}
            </h2>
            <div className="mt-3 grid gap-2 text-sm leading-6 text-slate-300">
              <p>
                <strong className="text-foreground">
                  {language === "de" ? "Desktop:" : "Desktop:"}
                </strong>{" "}
                {text.tutorialSteps[tutorialStep].desktop}
              </p>
              <p>
                <strong className="text-foreground">
                  {language === "de" ? "Touch:" : "Touch:"}
                </strong>{" "}
                {text.tutorialSteps[tutorialStep].touch}
              </p>
            </div>
          </div>

          <div className="mt-4 flex items-center justify-between gap-2">
            <Button
              aria-label={text.tutorialBack}
              disabled={tutorialStep === 0}
              onClick={() => setTutorialStep((step) => Math.max(0, step - 1))}
              variant="secondary"
              className="pointer-events-auto"
            >
              {text.tutorialBack}
            </Button>
            {tutorialStep < text.tutorialSteps.length - 1 ? (
              <Button
                aria-label={text.tutorialNext}
                onClick={() =>
                  setTutorialStep((step) =>
                    Math.min(text.tutorialSteps.length - 1, step + 1),
                  )
                }
                className="pointer-events-auto"
              >
                {text.tutorialNext}
              </Button>
            ) : (
              <Button
                aria-label={text.tutorialDone}
                onClick={closeTutorial}
                className="pointer-events-auto"
              >
                {text.tutorialDone}
              </Button>
            )}
          </div>
        </section>
      )}

      <div className="pointer-events-none fixed left-3 top-28 z-20 w-[calc(100%-1.5rem)] max-w-sm sm:left-4">
        {(currentSectorLocked || currentSectorUnlocked) && (
          <div
            aria-label={text.unlockProgress}
            className="mt-3 w-full rounded-xl border border-rose-300/20 bg-rose-300/5 p-3 text-left"
          >
            <p
              className={`text-sm font-semibold ${
                currentSectorLocked ? "text-rose-200" : "text-emerald-200"
              }`}
            >
              {currentSectorLocked
                ? `${language === "de" ? "Sektor gesperrt" : "Sector locked"}: ${currentSectorProgress}/6`
                : text.statusUnlocked}
            </p>
            <p className="mt-2 text-xs leading-5 text-slate-400">
              {text.sectorHint}
            </p>
            <div
              aria-label={text.neighborSectors}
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
                            ? text.lockedSector
                            : text.freeSector
                        }
                        className={`flex size-10 items-center justify-center rounded border ${
                          currentSectorLocked
                            ? "border-rose-300/30 text-rose-200"
                            : "border-emerald-300/40 text-emerald-200"
                        }`}
                        key="locked"
                      >
                        {currentSectorLocked ? text.locked : text.free}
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
                      aria-label={`${text.neighborSector} ${neighbor.x}, ${neighbor.y}, ${isSolved ? text.solvedState : text.unsolvedState}`}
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


        <p className="mt-2 text-xs leading-5 text-slate-500">
          {text.controlHint}
        </p>

        <p className="pt-10 text-xs text-slate-600">
          {text.footerTagline}
        </p>
      </div>
      <p
        aria-live="polite"
        className="pointer-events-none absolute inset-x-4 bottom-3 z-20 mx-auto max-w-xl rounded-lg bg-background/70 px-3 py-2 text-center text-sm font-medium text-emerald-200 backdrop-blur-sm sm:left-8 sm:right-auto sm:inset-x-auto sm:text-left"
        role="status"
      >
        {status}
      </p>
    </main>
  );
}
