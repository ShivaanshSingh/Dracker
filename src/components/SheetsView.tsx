import React, { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  ArrowLeft,
  ArrowUpRight,
  Check,
  ExternalLink,
  FileSpreadsheet,
  FolderOpen,
  Layers,
  Plus,
  Search,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { DailyState } from '../hooks/useDailyState';
import { SheetColumn, SheetRow, SheetSection } from '../types';
import { ImportSheetModal } from './ImportSheetModal';

interface SheetsViewProps {
  daily: DailyState;
  onNavigateToToday: () => void;
}

type RowStatusFilter = 'all' | 'todo' | 'done';

interface SheetCollection {
  key: string;
  title: string;
  description?: string;
  sourceFileName: string;
  createdAt: number;
  sections: SheetSection[];
  completedRows: number;
  totalRows: number;
}

function fallbackCollectionTitle(sourceFileName: string): string {
  return (
    sourceFileName
      .replace(/\.(csv|tsv|xlsx|xls)$/i, '')
      .replace(/\s*\(\d+\)\s*$/, '')
      .replace(/[_-]+/g, ' ')
      .trim() || 'Imported Sheet'
  );
}

function extractHttpUrl(value: string): { url: string; label: string } | null {
  const match = value.match(/https?:\/\/[^\s)]+/i);
  if (!match) return null;
  const url = match[0];
  try {
    const parsed = new URL(url);
    const host = parsed.hostname.replace(/^www\./, '');
    return { url: parsed.toString(), label: host };
  } catch {
    return null;
  }
}

function getBadgeStyle(value: string): string {
  const norm = value.trim().toLowerCase();
  if (norm === 'easy' || norm === 'beginner') {
    return 'border-emerald-500/30 bg-emerald-500/15 text-emerald-600 dark:text-emerald-300';
  }
  if (norm === 'medium' || norm === 'intermediate') {
    return 'border-[#0094C6]/35 bg-[#0094C6]/15 text-[#005E7C] dark:text-[#98CFE2]';
  }
  if (norm === 'hard' || norm === 'advanced') {
    return 'border-rose-500/30 bg-rose-500/15 text-rose-600 dark:text-rose-300';
  }
  return 'border-accent/25 bg-accent/10 text-accent';
}

function buildTaskTitleFromRow(section: SheetSection, row: SheetRow): string {
  const textCol =
    section.columns.find((c) => c.type === 'text') ?? section.columns[0];
  const mainText = textCol ? row.cells[textCol.key] : '';
  const fallback =
    Object.values(row.cells).find((v) => v.trim() !== '') ?? 'Practice item';
  const title = (mainText || fallback).trim();
  return `[${section.title}] ${title}`;
}

export const SheetsView: React.FC<SheetsViewProps> = ({
  daily,
  onNavigateToToday,
}) => {
  const {
    sheets,
    addSheetSections,
    toggleSheetRow,
    deleteSheetSection,
    deleteSheetCollection,
    addTask,
  } = daily;

  // Null means user is on the Sheet Collections index view; non-null opens that collection's parts
  const [openedCollectionKey, setOpenedCollectionKey] = useState<string | null>(null);
  const [selectedSectionId, setSelectedSectionId] = useState<string | null>(null);

  const [isImportOpen, setIsImportOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<RowStatusFilter>('all');
  const [badgeFilter, setBadgeFilter] = useState<string>('all');
  const [confirmDeleteKey, setConfirmDeleteKey] = useState<string | null>(null);
  const [confirmDeleteSectionId, setConfirmDeleteSectionId] = useState<string | null>(
    null
  );
  const [addedRowIds, setAddedRowIds] = useState<Record<string, boolean>>({});

  // Group all SheetSection entries by uploaded sheet collection
  const collections = useMemo<SheetCollection[]>(() => {
    const map = new Map<string, SheetCollection>();

    sheets.forEach((sec) => {
      const key = sec.collectionId ?? sec.sourceFileName;
      const existing = map.get(key);
      const secDone = sec.rows.filter((r) => r.completed).length;

      if (!existing) {
        map.set(key, {
          key,
          title: sec.collectionTitle || fallbackCollectionTitle(sec.sourceFileName),
          description: sec.collectionDescription,
          sourceFileName: sec.sourceFileName,
          createdAt: sec.createdAt,
          sections: [sec],
          completedRows: secDone,
          totalRows: sec.rows.length,
        });
      } else {
        existing.sections.push(sec);
        existing.completedRows += secDone;
        existing.totalRows += sec.rows.length;
        if (!existing.description && sec.collectionDescription) {
          existing.description = sec.collectionDescription;
        }
      }
    });

    return Array.from(map.values()).sort((a, b) => b.createdAt - a.createdAt);
  }, [sheets]);

  const openedCollection = useMemo(
    () => collections.find((c) => c.key === openedCollectionKey) ?? null,
    [collections, openedCollectionKey]
  );

  useEffect(() => {
    if (openedCollectionKey && !openedCollection) {
      setOpenedCollectionKey(null);
      setSelectedSectionId(null);
    }
  }, [openedCollectionKey, openedCollection]);

  useEffect(() => {
    if (!openedCollection) {
      setSelectedSectionId(null);
      return;
    }
    if (
      !selectedSectionId ||
      !openedCollection.sections.some((s) => s.id === selectedSectionId)
    ) {
      setSelectedSectionId(openedCollection.sections[0]?.id ?? null);
    }
  }, [openedCollection, selectedSectionId]);

  useEffect(() => {
    setSearchQuery('');
    setStatusFilter('all');
    setBadgeFilter('all');
    setConfirmDeleteSectionId(null);
  }, [selectedSectionId, openedCollectionKey]);

  const activeSection = useMemo(() => {
    if (!openedCollection) return null;
    return (
      openedCollection.sections.find((s) => s.id === selectedSectionId) ??
      openedCollection.sections[0] ??
      null
    );
  }, [openedCollection, selectedSectionId]);

  const primaryBadgeCol = useMemo(() => {
    if (!activeSection) return null;
    return activeSection.columns.find((c) => c.type === 'badge') ?? null;
  }, [activeSection]);

  const badgeOptions = useMemo(() => {
    if (!activeSection || !primaryBadgeCol) return [];
    const unique = new Set<string>();
    activeSection.rows.forEach((r) => {
      const val = (r.cells[primaryBadgeCol.key] ?? '').trim();
      if (val) unique.add(val);
    });
    return Array.from(unique);
  }, [activeSection, primaryBadgeCol]);

  const filteredRows = useMemo(() => {
    if (!activeSection) return [];
    const q = searchQuery.trim().toLowerCase();
    return activeSection.rows.filter((row) => {
      if (statusFilter === 'todo' && row.completed) return false;
      if (statusFilter === 'done' && !row.completed) return false;
      if (badgeFilter !== 'all' && primaryBadgeCol) {
        const val = (row.cells[primaryBadgeCol.key] ?? '').trim();
        if (val !== badgeFilter) return false;
      }
      if (q) {
        const matches = Object.values(row.cells).some((v) =>
          v.toLowerCase().includes(q)
        );
        if (!matches) return false;
      }
      return true;
    });
  }, [activeSection, searchQuery, statusFilter, badgeFilter, primaryBadgeCol]);

  const completedCount = useMemo(
    () => activeSection?.rows.filter((r) => r.completed).length ?? 0,
    [activeSection]
  );
  const totalCount = activeSection?.rows.length ?? 0;
  const pct = totalCount > 0 ? Math.round((completedCount / totalCount) * 100) : 0;

  const handleSendToToday = (section: SheetSection, row: SheetRow) => {
    addTask(buildTaskTitleFromRow(section, row), 30, 'normal');
    setAddedRowIds((prev) => ({ ...prev, [row.id]: true }));
  };

  const renderCell = (col: SheetColumn, value: string, completed: boolean) => {
    if (!value) {
      return <span className="text-neutral-400 dark:text-neutral-600">—</span>;
    }

    if (col.type === 'link') {
      const extracted = extractHttpUrl(value);
      if (extracted) {
        return (
          <a
            href={extracted.url}
            target="_blank"
            rel="noopener noreferrer"
            className="glass-pill inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold text-accent transition hover:bg-accent hover:text-onAccent"
          >
            <span className="max-w-[140px] truncate">{extracted.label}</span>
            <ExternalLink className="h-3.5 w-3.5 shrink-0" />
          </a>
        );
      }
    }

    if (col.type === 'badge') {
      return (
        <span
          className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold ${getBadgeStyle(
            value
          )}`}
        >
          {value}
        </span>
      );
    }

    return (
      <span
        className={`text-sm font-medium leading-snug ${
          completed
            ? 'text-neutral-400 line-through dark:text-neutral-500'
            : 'text-neutral-900 dark:text-neutral-100'
        }`}
      >
        {value}
      </span>
    );
  };

  return (
    <div className="space-y-6">
      <AnimatePresence mode="wait">
        {!openedCollection ? (
          /* LEVEL 1: Uploaded Sheet Collections Directory */
          <motion.div
            key="collections-index"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
            className="space-y-6"
          >
            <div className="glass-panel flex flex-wrap items-center justify-between gap-4 rounded-3xl p-5 sm:p-6">
              <div>
                <h2 className="text-xl font-bold tracking-tight text-[#040F16] dark:text-[#E8F6FC]">
                  Sheet Library
                </h2>
                <p className="mt-0.5 text-sm text-neutral-500 dark:text-neutral-400">
                  Upload CSV or Excel sheets, then open any section to inspect its parts and checklists.
                </p>
              </div>

              <button
                type="button"
                onClick={() => setIsImportOpen(true)}
                className="inline-flex items-center gap-2 rounded-2xl bg-[#005E7C] px-5 py-2.5 text-sm font-semibold text-white shadow-md shadow-[#005E7C]/25 transition hover:bg-[#001242] dark:bg-[#0094C6] dark:text-[#040F16] dark:shadow-[#0094C6]/25 dark:hover:bg-[#26B2E0]"
              >
                <Plus className="h-4 w-4" />
                Import CSV / Excel
              </button>
            </div>

            {collections.length === 0 ? (
              <div className="glass-panel rounded-3xl px-8 py-16 text-center sm:py-20">
                <div className="glass-pill mx-auto mb-5 flex h-16 w-16 items-center justify-center rounded-3xl text-accent">
                  <Sparkles className="h-8 w-8" />
                </div>
                <h3 className="text-2xl font-bold tracking-tight text-[#040F16] dark:text-[#E8F6FC]">
                  Turn any CSV or Excel sheet into an organized section
                </h3>
                <p className="mx-auto mt-2.5 max-w-xl text-sm leading-relaxed text-neutral-500 sm:text-base dark:text-neutral-400">
                  Upload your DSA practice sheets, interview prep links, or study roadmaps. Gemini analyzes the file and creates a dedicated section card you can open anytime.
                </p>
                <button
                  type="button"
                  onClick={() => setIsImportOpen(true)}
                  className="mt-6 inline-flex items-center gap-2 rounded-2xl bg-[#005E7C] px-6 py-3.5 text-base font-semibold text-white shadow-md shadow-[#005E7C]/25 transition hover:bg-[#001242] dark:bg-[#0094C6] dark:text-[#040F16] dark:shadow-[#0094C6]/25 dark:hover:bg-[#26B2E0]"
                >
                  <FileSpreadsheet className="h-5 w-5" />
                  Upload CSV or Excel
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
                {collections.map((col) => {
                  const colPct =
                    col.totalRows > 0
                      ? Math.round((col.completedRows / col.totalRows) * 100)
                      : 0;
                  const isDeleting = confirmDeleteKey === col.key;

                  return (
                    <motion.div
                      key={col.key}
                      layout
                      whileHover={{ y: -3 }}
                      transition={{ type: 'spring', stiffness: 400, damping: 30 }}
                      className="glass-panel group flex flex-col justify-between rounded-3xl p-6 transition hover:border-accent/40"
                    >
                      <div>
                        <div className="flex items-start justify-between gap-3">
                          <button
                            type="button"
                            onClick={() => {
                              setOpenedCollectionKey(col.key);
                              setSelectedSectionId(col.sections[0]?.id ?? null);
                            }}
                            className="flex min-w-0 flex-1 items-start gap-3.5 text-left"
                          >
                            <span className="glass-pill flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl text-accent transition group-hover:scale-105">
                              <FolderOpen className="h-5 w-5" />
                            </span>
                            <div className="min-w-0">
                              <h3 className="truncate text-lg font-bold tracking-tight text-[#040F16] group-hover:text-accent dark:text-[#E8F6FC]">
                                {col.title}
                              </h3>
                              <p className="mt-0.5 truncate font-mono text-[11px] text-neutral-400">
                                {col.sourceFileName}
                              </p>
                            </div>
                          </button>

                          {!isDeleting && (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                setConfirmDeleteKey(col.key);
                              }}
                              title={`Remove ${col.title}`}
                              aria-label={`Remove ${col.title}`}
                              className="glass-pill rounded-xl p-2 text-neutral-400 opacity-70 transition hover:text-red-500 hover:opacity-100"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          )}
                        </div>

                        {isDeleting && (
                          <div className="mt-3 flex items-center justify-between gap-2 rounded-2xl border border-red-500/30 bg-red-500/10 px-3 py-2">
                            <span className="text-xs font-medium text-red-600 dark:text-red-300">
                              Remove entire sheet?
                            </span>
                            <div className="flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => {
                                  deleteSheetCollection(col.key);
                                  setConfirmDeleteKey(null);
                                }}
                                className="rounded-lg bg-red-500 px-2.5 py-1 text-xs font-semibold text-white"
                              >
                                Remove
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteKey(null)}
                                className="glass-pill rounded-lg px-2.5 py-1 text-xs font-semibold text-neutral-600 dark:text-neutral-300"
                              >
                                Cancel
                              </button>
                            </div>
                          </div>
                        )}

                        {col.description && (
                          <p className="mt-3 line-clamp-2 text-xs leading-relaxed text-neutral-500 dark:text-neutral-400">
                            {col.description}
                          </p>
                        )}

                        {/* Preview of parts inside this sheet */}
                        <div className="mt-4 flex flex-wrap gap-1.5">
                          {col.sections.slice(0, 4).map((sec) => (
                            <span
                              key={sec.id}
                              className="glass-pill rounded-lg px-2.5 py-1 text-[11px] font-medium text-neutral-600 dark:text-neutral-300"
                            >
                              {sec.title}
                            </span>
                          ))}
                          {col.sections.length > 4 && (
                            <span className="glass-pill rounded-lg px-2.5 py-1 font-mono text-[11px] text-neutral-400">
                              +{col.sections.length - 4} more
                            </span>
                          )}
                        </div>
                      </div>

                      <div className="mt-5 border-t border-black/5 pt-4 dark:border-white/10">
                        <div className="mb-2 flex items-center justify-between text-xs">
                          <span className="inline-flex items-center gap-1.5 font-medium text-neutral-500 dark:text-neutral-400">
                            <Layers className="h-3.5 w-3.5" />
                            {col.sections.length}{' '}
                            {col.sections.length === 1 ? 'part' : 'parts'} ·{' '}
                            {col.completedRows}/{col.totalRows} done
                          </span>
                          <span className="font-mono font-bold text-[#040F16] dark:text-[#E8F6FC]">
                            {colPct}%
                          </span>
                        </div>
                        <div className="h-1.5 w-full overflow-hidden rounded-full bg-black/5 dark:bg-white/10">
                          <div
                            className="h-full rounded-full bg-gradient-to-r from-[#005E7C] to-[#0094C6] transition-all duration-300"
                            style={{ width: `${colPct}%` }}
                          />
                        </div>

                        <button
                          type="button"
                          onClick={() => {
                            setOpenedCollectionKey(col.key);
                            setSelectedSectionId(col.sections[0]?.id ?? null);
                          }}
                          className="mt-4 inline-flex w-full items-center justify-center gap-2 rounded-2xl bg-[#001242] px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-[#005E7C] dark:bg-[#0094C6] dark:text-[#040F16] dark:hover:bg-[#26B2E0]"
                        >
                          Open Section
                          <ArrowUpRight className="h-4 w-4 text-accent" />
                        </button>
                      </div>
                    </motion.div>
                  );
                })}
              </div>
            )}
          </motion.div>
        ) : (
          /* LEVEL 2: Opened Sheet Parts & Checklist Interface */
          <motion.div
            key={`collection-${openedCollection.key}`}
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
            className="space-y-6"
          >
            {/* Top Breadcrumb + Parts Switcher */}
            <div className="glass-panel space-y-4 rounded-3xl p-5 sm:p-6">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div className="flex items-center gap-3.5">
                  <button
                    type="button"
                    onClick={() => setOpenedCollectionKey(null)}
                    className="glass-pill inline-flex items-center gap-2 rounded-2xl px-3.5 py-2 text-sm font-semibold text-neutral-700 transition hover:text-neutral-900 dark:text-neutral-200 dark:hover:text-white"
                  >
                    <ArrowLeft className="h-4 w-4" />
                    All Sheets
                  </button>

                  <div>
                    <h2 className="text-xl font-bold tracking-tight text-[#040F16] dark:text-[#E8F6FC]">
                      {openedCollection.title}
                    </h2>
                    <p className="font-mono text-xs text-neutral-400">
                      {openedCollection.sections.length}{' '}
                      {openedCollection.sections.length === 1 ? 'part' : 'parts'} ·{' '}
                      {openedCollection.completedRows}/
                      {openedCollection.totalRows} completed
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => setIsImportOpen(true)}
                  className="glass-pill inline-flex items-center gap-2 rounded-2xl px-4 py-2 text-sm font-semibold text-neutral-700 transition hover:text-neutral-900 dark:text-neutral-200 dark:hover:text-white"
                >
                  <Plus className="h-4 w-4 text-accent" />
                  Import Another
                </button>
              </div>

              {/* Parts of this sheet (scrollable strip on phones, wrapping on desktop) */}
              <div className="flex flex-nowrap items-center gap-2 overflow-x-auto border-t border-black/5 pt-4 pb-1 sm:flex-wrap sm:overflow-visible sm:pb-0 dark:border-white/10">
                {openedCollection.sections.map((section) => {
                  const done = section.rows.filter((r) => r.completed).length;
                  const active = activeSection?.id === section.id;
                  return (
                    <button
                      key={section.id}
                      type="button"
                      onClick={() => setSelectedSectionId(section.id)}
                      className={`relative inline-flex shrink-0 items-center gap-2 rounded-2xl px-4 py-2 text-sm font-semibold transition-colors ${
                        active
                          ? 'text-white dark:text-[#040F16]'
                          : 'glass-pill text-[#005E7C] hover:bg-[#0094C6]/10 dark:text-[#98CFE2] dark:hover:bg-[#0094C6]/15'
                      }`}
                    >
                      {active && (
                        <motion.span
                          layoutId="active-sheet-pill"
                          transition={{ type: 'spring', stiffness: 420, damping: 34 }}
                          className="absolute inset-0 rounded-2xl bg-[#001242] shadow-sm dark:bg-[#0094C6]"
                        />
                      )}
                      <span
                        className={`relative z-10 ${
                          active ? 'text-white dark:text-[#040F16]' : ''
                        }`}
                      >
                        {section.title}
                      </span>
                      <span
                        className={`relative z-10 rounded-full px-2 py-0.5 font-mono text-xs tabular-nums ${
                          active
                            ? 'bg-white/15 text-white dark:bg-[#040F16]/15 dark:text-[#040F16]'
                            : 'bg-[#005E7C]/10 text-[#005E7C] dark:bg-[#0094C6]/15 dark:text-[#98CFE2]'
                        }`}
                      >
                        {done}/{section.rows.length}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {activeSection && (
              <AnimatePresence mode="wait">
                <motion.div
                  key={activeSection.id}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -6 }}
                  transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
                  className="space-y-5"
                >
                  {/* Active Part Header & Filters */}
                  <div className="glass-panel rounded-3xl p-6 sm:p-7">
                    <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                      <div>
                        <div className="flex flex-wrap items-center gap-2.5">
                          <h3 className="text-2xl font-bold tracking-tight text-neutral-900 dark:text-white">
                            {activeSection.title}
                          </h3>
                          <span className="glass-pill rounded-full px-3 py-1 font-mono text-xs font-medium text-neutral-500 dark:text-neutral-300">
                            {activeSection.sourceFileName}
                          </span>
                        </div>
                        {activeSection.description && (
                          <p className="mt-1 text-sm text-neutral-500 dark:text-neutral-400">
                            {activeSection.description}
                          </p>
                        )}
                      </div>

                      <div className="flex items-center gap-3 shrink-0">
                        <div className="text-right">
                          <p className="font-mono text-2xl font-bold tabular-nums text-neutral-900 dark:text-white">
                            {pct}%
                          </p>
                          <p className="text-xs font-medium text-neutral-500 dark:text-neutral-400">
                            {completedCount} of {totalCount} done
                          </p>
                        </div>

                        {confirmDeleteSectionId === activeSection.id ? (
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => {
                                deleteSheetSection(activeSection.id);
                                setConfirmDeleteSectionId(null);
                              }}
                              className="rounded-xl bg-red-500 px-3 py-2 text-xs font-semibold text-white"
                            >
                              Remove part
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteSectionId(null)}
                              className="glass-pill rounded-xl px-3 py-2 text-xs font-semibold text-neutral-600 dark:text-neutral-300"
                            >
                              Cancel
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteSectionId(activeSection.id)}
                            title="Remove this part"
                            aria-label={`Remove ${activeSection.title}`}
                            className="glass-pill rounded-2xl p-2.5 text-neutral-400 transition hover:text-red-500"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        )}
                      </div>
                    </div>

                    <div className="mt-4 h-2 w-full overflow-hidden rounded-full bg-black/5 dark:bg-white/10">
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-[#005E7C] to-[#0094C6] transition-all duration-300"
                        style={{ width: `${pct}%` }}
                      />
                    </div>

                    {/* Search & Filters */}
                    <div className="mt-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                      <div className="relative flex-1">
                        <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-400" />
                        <input
                          type="text"
                          value={searchQuery}
                          onChange={(e) => setSearchQuery(e.target.value)}
                          placeholder={`Search in ${activeSection.title}...`}
                          className="glass-pill w-full rounded-2xl py-2.5 pl-10 pr-4 text-base text-neutral-900 placeholder:text-neutral-400 focus:outline-none focus:ring-2 focus:ring-accent/40 sm:text-sm dark:text-white dark:placeholder:text-neutral-500"
                        />
                      </div>

                      <div className="flex flex-wrap items-center gap-2.5">
                        {badgeOptions.length > 0 && primaryBadgeCol && (
                          <select
                            value={badgeFilter}
                            onChange={(e) => setBadgeFilter(e.target.value)}
                            aria-label={`Filter by ${primaryBadgeCol.label}`}
                            className="glass-pill rounded-2xl px-3.5 py-2.5 text-xs font-semibold text-[#040F16] focus:outline-none dark:bg-[#001242] dark:text-[#E8F6FC]"
                          >
                            <option value="all">All {primaryBadgeCol.label}</option>
                            {badgeOptions.map((opt) => (
                              <option key={opt} value={opt}>
                                {opt}
                              </option>
                            ))}
                          </select>
                        )}

                        <div className="glass-pill inline-flex rounded-2xl p-1">
                          {(['all', 'todo', 'done'] as const).map((status) => {
                            const active = statusFilter === status;
                            return (
                              <button
                                key={status}
                                type="button"
                                onClick={() => setStatusFilter(status)}
                                className={`relative rounded-xl px-3.5 py-1.5 text-xs font-semibold capitalize transition-colors ${
                                  active
                                    ? 'text-onAccent'
                                    : 'text-[#005E7C] hover:text-[#040F16] dark:text-[#98CFE2] dark:hover:text-white'
                                }`}
                              >
                                {active && (
                                  <motion.span
                                    layoutId="sheet-status-pill"
                                    transition={{
                                      type: 'spring',
                                      stiffness: 450,
                                      damping: 34,
                                    }}
                                    className="absolute inset-0 rounded-xl bg-accent shadow-sm"
                                  />
                                )}
                                <span className="relative z-10">{status}</span>
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Mobile Cards Layout (zero horizontal scroll on phones) */}
                  <div className="space-y-3 md:hidden">
                    {filteredRows.length === 0 ? (
                      <div className="glass-panel rounded-3xl px-6 py-12 text-center text-sm text-neutral-500 dark:text-neutral-400">
                        No matching items found.
                      </div>
                    ) : (
                      filteredRows.map((row) => {
                        const wasAdded = !!addedRowIds[row.id];
                        const primaryCol =
                          activeSection.columns.find((c) => c.type === 'text') ??
                          activeSection.columns[0];
                        const secondaryCols = activeSection.columns.filter(
                          (c) => c.key !== primaryCol?.key
                        );

                        return (
                          <div
                            key={`mobile-${row.id}`}
                            className={`glass-panel rounded-3xl p-4 transition ${
                              row.completed ? 'opacity-70' : ''
                            }`}
                          >
                            <div className="flex items-start gap-3">
                              <button
                                type="button"
                                onClick={() =>
                                  toggleSheetRow(activeSection.id, row.id)
                                }
                                aria-label={
                                  row.completed
                                    ? 'Mark row incomplete'
                                    : 'Mark row complete'
                                }
                                className={`mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-xl border-2 transition ${
                                  row.completed
                                    ? 'border-accent bg-accent text-onAccent shadow-sm shadow-accent/25'
                                    : 'border-[#005E7C]/35 hover:border-accent dark:border-[#0094C6]/40'
                                }`}
                              >
                                {row.completed && (
                                  <Check className="h-4 w-4 stroke-[3]" />
                                )}
                              </button>

                              <div className="min-w-0 flex-1">
                                {primaryCol && (
                                  <div className="text-base font-semibold leading-snug text-[#040F16] dark:text-[#E8F6FC]">
                                    {renderCell(
                                      primaryCol,
                                      row.cells[primaryCol.key] ?? '',
                                      row.completed
                                    )}
                                  </div>
                                )}

                                {secondaryCols.length > 0 && (
                                  <div className="mt-2.5 flex flex-wrap items-center gap-2">
                                    {secondaryCols.map((col) => {
                                      const val = row.cells[col.key] ?? '';
                                      if (!val) return null;
                                      if (col.type === 'link' || col.type === 'badge') {
                                        return (
                                          <React.Fragment key={col.key}>
                                            {renderCell(col, val, row.completed)}
                                          </React.Fragment>
                                        );
                                      }
                                      return (
                                        <span
                                          key={col.key}
                                          className="glass-pill rounded-lg px-2.5 py-1 text-xs text-neutral-600 dark:text-neutral-300"
                                        >
                                          <span className="font-semibold opacity-65">
                                            {col.label}:{' '}
                                          </span>
                                          {val}
                                        </span>
                                      );
                                    })}
                                  </div>
                                )}
                              </div>
                            </div>

                            <div className="mt-3 flex justify-end border-t border-black/5 pt-2.5 dark:border-white/10">
                              {wasAdded ? (
                                <button
                                  type="button"
                                  onClick={onNavigateToToday}
                                  className="inline-flex items-center gap-1 rounded-xl bg-emerald-500/15 px-3 py-1.5 text-xs font-semibold text-emerald-600 dark:text-emerald-300"
                                >
                                  <Check className="h-3.5 w-3.5" />
                                  In Today
                                </button>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() =>
                                    handleSendToToday(activeSection, row)
                                  }
                                  className="glass-pill inline-flex items-center gap-1 rounded-xl px-3.5 py-1.5 text-xs font-semibold text-[#040F16] transition hover:bg-accent hover:text-onAccent dark:text-[#E8F6FC]"
                                >
                                  <Plus className="h-3.5 w-3.5" />
                                  Add to Today
                                </button>
                              )}
                            </div>
                          </div>
                        );
                      })
                    )}
                  </div>

                  {/* Desktop Interactive Table */}
                  <div className="glass-panel hidden overflow-hidden rounded-3xl md:block">
                    <div className="overflow-x-auto">
                      <table className="w-full border-collapse text-left">
                        <thead>
                          <tr className="border-b border-black/5 text-xs font-semibold uppercase tracking-wider text-neutral-500 dark:border-white/10 dark:text-neutral-400">
                            <th className="w-14 px-5 py-4">Done</th>
                            {activeSection.columns.map((col) => (
                              <th key={col.key} className="px-4 py-4">
                                {col.label}
                              </th>
                            ))}
                            <th className="w-28 px-5 py-4 text-right">Plan</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-black/5 dark:divide-white/10">
                          {filteredRows.length === 0 ? (
                            <tr>
                              <td
                                colSpan={activeSection.columns.length + 2}
                                className="px-6 py-12 text-center text-sm text-neutral-500 dark:text-neutral-400"
                              >
                                No matching items found.
                              </td>
                            </tr>
                          ) : (
                            filteredRows.map((row) => {
                              const wasAdded = !!addedRowIds[row.id];
                              return (
                                <tr
                                  key={row.id}
                                  className={`transition hover:bg-black/[0.02] dark:hover:bg-white/[0.03] ${
                                    row.completed ? 'opacity-70' : ''
                                  }`}
                                >
                                  <td className="px-5 py-4">
                                    <button
                                      type="button"
                                      onClick={() =>
                                        toggleSheetRow(activeSection.id, row.id)
                                      }
                                      aria-label={
                                        row.completed
                                          ? 'Mark row incomplete'
                                          : 'Mark row complete'
                                      }
                                      className={`flex h-6 w-6 items-center justify-center rounded-lg border-2 transition ${
                                        row.completed
                                          ? 'border-accent bg-accent text-onAccent shadow-sm shadow-accent/25'
                                          : 'border-[#005E7C]/35 hover:border-accent dark:border-[#0094C6]/40'
                                      }`}
                                    >
                                      {row.completed && (
                                        <motion.span
                                          initial={{ scale: 0.4, opacity: 0 }}
                                          animate={{ scale: 1, opacity: 1 }}
                                          transition={{
                                            type: 'spring',
                                            stiffness: 520,
                                            damping: 24,
                                          }}
                                        >
                                          <Check className="h-3.5 w-3.5 stroke-[3]" />
                                        </motion.span>
                                      )}
                                    </button>
                                  </td>

                                  {activeSection.columns.map((col) => (
                                    <td
                                      key={col.key}
                                      className="px-4 py-4 align-middle"
                                    >
                                      {renderCell(
                                        col,
                                        row.cells[col.key] ?? '',
                                        row.completed
                                      )}
                                    </td>
                                  ))}

                                  <td className="px-5 py-4 text-right">
                                    {wasAdded ? (
                                      <button
                                        type="button"
                                        onClick={onNavigateToToday}
                                        className="inline-flex items-center gap-1 rounded-xl bg-emerald-500/15 px-3 py-1.5 text-xs font-semibold text-emerald-600 dark:text-emerald-300"
                                      >
                                        <Check className="h-3.5 w-3.5" />
                                        In Today
                                      </button>
                                    ) : (
                                      <button
                                        type="button"
                                        onClick={() =>
                                          handleSendToToday(activeSection, row)
                                        }
                                        title="Add to Today's tasks"
                                        className="glass-pill inline-flex items-center gap-1 rounded-xl px-3 py-1.5 text-xs font-semibold text-[#040F16] transition hover:bg-accent hover:text-onAccent dark:text-[#E8F6FC]"
                                      >
                                        <Plus className="h-3.5 w-3.5" />
                                        Today
                                      </button>
                                    )}
                                  </td>
                                </tr>
                              );
                            })
                          )}
                        </tbody>
                      </table>
                    </div>
                  </div>
                </motion.div>
              </AnimatePresence>
            )}
          </motion.div>
        )}
      </AnimatePresence>

      <ImportSheetModal
        isOpen={isImportOpen}
        onImportSections={(sections) => {
          addSheetSections(sections);
          // Return to Sheet Library so the newly created collection section appears cleanly below
          setOpenedCollectionKey(null);
        }}
        onClose={() => setIsImportOpen(false)}
      />
    </div>
  );
};
