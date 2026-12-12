import React, { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  FileSpreadsheet,
  Loader2,
  Sparkles,
  Upload,
  X,
} from 'lucide-react';
import { SheetSection } from '../types';
import { ParsedSpreadsheetSheet, parseSpreadsheetFile } from '../lib/spreadsheet';
import {
  analyzeSheetsWithGemini,
  buildFallbackSections,
} from '../lib/geminiSheetParser';
import { getGeminiApiKey, isGeminiConfigured } from '../lib/geminiConfig';

interface ImportSheetModalProps {
  isOpen: boolean;
  onImportSections: (sections: SheetSection[]) => void;
  onClose: () => void;
}

export const ImportSheetModal: React.FC<ImportSheetModalProps> = ({
  isOpen,
  onImportSections,
  onClose,
}) => {
  const [instruction, setInstruction] = useState('');
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [parsedSheets, setParsedSheets] = useState<ParsedSpreadsheetSheet[] | null>(
    null
  );
  const [isDragging, setIsDragging] = useState(false);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const hasGeminiKey = isGeminiConfigured();

  useEffect(() => {
    if (isOpen) {
      setError(null);
      setStatusMessage(null);
    } else {
      setSelectedFile(null);
      setParsedSheets(null);
      setInstruction('');
      setIsAnalyzing(false);
    }
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !isAnalyzing) onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, isAnalyzing, onClose]);

  const handleFile = async (file: File) => {
    setError(null);
    setSelectedFile(file);
    try {
      const sheets = await parseSpreadsheetFile(file);
      if (sheets.length === 0) {
        setError('This file appears to be empty or has no readable rows.');
        setParsedSheets(null);
        return;
      }
      setParsedSheets(sheets);
    } catch (err) {
      setParsedSheets(null);
      setError(
        err instanceof Error
          ? err.message
          : 'Could not read that file. Please upload a valid CSV or Excel (.xlsx/.xls) file.'
      );
    }
  };

  const handleGeminiImport = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedFile || !parsedSheets) {
      setError('Please select a CSV or Excel file first.');
      return;
    }
    const apiKey = getGeminiApiKey();
    if (!apiKey) {
      setError(
        'Gemini API key is not configured. Set VITE_GEMINI_API_KEY in .env (then restart dev server) or set CODE_GEMINI_API_KEY in src/lib/geminiConfig.ts, or use Quick Local Import.'
      );
      return;
    }

    setError(null);
    setIsAnalyzing(true);
    setStatusMessage('Analyzing sheet columns and sections with Gemini...');

    try {
      const sections = await analyzeSheetsWithGemini({
        apiKey,
        fileName: selectedFile.name,
        parsedSheets,
        userInstruction: instruction,
      });
      onImportSections(sections);
      onClose();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Gemini analysis failed. Please try again or use Quick Local Import.'
      );
    } finally {
      setIsAnalyzing(false);
      setStatusMessage(null);
    }
  };

  const handleLocalImport = () => {
    if (!selectedFile || !parsedSheets) {
      setError('Please select a CSV or Excel file first.');
      return;
    }
    setError(null);
    const sections = buildFallbackSections(parsedSheets, selectedFile.name);
    if (sections.length === 0) {
      setError('Could not detect a header row and data rows in this file.');
      return;
    }
    onImportSections(sections);
    onClose();
  };

  const totalPreviewRows = parsedSheets
    ? parsedSheets.reduce((sum, s) => sum + s.rows.length, 0)
    : 0;

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.18 }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-md"
          role="dialog"
          aria-modal="true"
          aria-labelledby="import-sheet-title"
          onClick={() => !isAnalyzing && onClose()}
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.95, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 8 }}
            transition={{ type: 'spring', stiffness: 420, damping: 32 }}
            className="glass-panel max-h-[88vh] w-full max-w-xl overflow-y-auto rounded-3xl p-5 sm:p-8"
            onClick={(e) => e.stopPropagation()}
          >
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <span className="glass-pill flex h-12 w-12 items-center justify-center rounded-2xl text-accent">
              <FileSpreadsheet className="h-6 w-6" />
            </span>
            <div>
              <h2
                id="import-sheet-title"
                className="text-xl font-bold tracking-tight text-neutral-900 dark:text-white"
              >
                Import Tracker Sheet
              </h2>
              <p className="mt-0.5 text-sm text-neutral-500 dark:text-neutral-400">
                Upload a CSV or Excel file and let Gemini build interactive checklists.
              </p>
            </div>
          </div>
          <button
            type="button"
            disabled={isAnalyzing}
            onClick={onClose}
            aria-label="Close import modal"
            className="glass-pill rounded-2xl p-2.5 text-neutral-500 transition hover:text-neutral-900 disabled:opacity-40 dark:text-neutral-300 dark:hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleGeminiImport} className="mt-6 space-y-5">
          {/* Drag & Drop File Zone */}
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setIsDragging(true);
            }}
            onDragLeave={() => setIsDragging(false)}
            onDrop={(e) => {
              e.preventDefault();
              setIsDragging(false);
              const file = e.dataTransfer.files?.[0];
              if (file) void handleFile(file);
            }}
            onClick={() => fileInputRef.current?.click()}
            className={`cursor-pointer rounded-3xl border-2 border-dashed p-6 text-center transition ${
              isDragging
                ? 'border-accent bg-accent/10'
                : 'border-black/10 bg-black/[0.02] hover:border-accent/50 dark:border-white/15 dark:bg-white/[0.02]'
            }`}
          >
            <input
              ref={fileInputRef}
              type="file"
              accept=".csv,.tsv,.xlsx,.xls"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) void handleFile(file);
              }}
            />
            <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-accent/15 text-accent">
              <Upload className="h-6 w-6" />
            </div>
            {selectedFile && parsedSheets ? (
              <div>
                <p className="text-base font-semibold text-neutral-900 dark:text-white">
                  {selectedFile.name}
                </p>
                <p className="mt-1 text-xs font-medium text-emerald-600 dark:text-emerald-400">
                  Ready · {parsedSheets.length}{' '}
                  {parsedSheets.length === 1 ? 'sheet' : 'sheets'} · {totalPreviewRows}{' '}
                  rows detected
                </p>
              </div>
            ) : (
              <div>
                <p className="text-sm font-semibold text-neutral-800 sm:text-base dark:text-neutral-100">
                  Drop your CSV or Excel file here, or click to browse
                </p>
                <p className="mt-1 text-xs text-neutral-500 dark:text-neutral-400">
                  Supports .csv, .xlsx, .xls (e.g., DSA Practice sheets, study plans, roadmaps)
                </p>
              </div>
            )}
          </div>

          {/* Optional Guidance */}
          <div>
            <label
              htmlFor="sheet-instruction"
              className="mb-2 block text-sm font-semibold text-neutral-700 dark:text-neutral-200"
            >
              Section Hint{' '}
              <span className="font-normal text-neutral-400">(optional)</span>
            </label>
            <input
              id="sheet-instruction"
              type="text"
              value={instruction}
              onChange={(e) => setInstruction(e.target.value)}
              placeholder='e.g. "Show a DSA Practice section with Topic, Problem, Difficulty, and Link"'
              className="glass-pill w-full rounded-2xl px-4 py-3 text-sm text-neutral-900 placeholder:text-neutral-400 focus:outline-none focus:ring-2 focus:ring-accent/40 dark:text-white dark:placeholder:text-neutral-500"
            />
          </div>

          {!hasGeminiKey && !error && (
            <div className="rounded-2xl border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-xs font-medium leading-relaxed text-amber-700 dark:text-amber-300">
              Gemini API key is not configured yet. Add{' '}
              <code className="font-mono font-semibold">VITE_GEMINI_API_KEY</code> in{' '}
              <code className="font-mono font-semibold">.env</code> (and restart Vite) or set{' '}
              <code className="font-mono font-semibold">CODE_GEMINI_API_KEY</code> in{' '}
              <code className="font-mono font-semibold">src/lib/geminiConfig.ts</code>. Quick Local Import works immediately without a key.
            </div>
          )}

          {error && (
            <div className="rounded-2xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm font-medium text-red-600 dark:text-red-300">
              {error}
            </div>
          )}

          {statusMessage && (
            <div className="flex items-center gap-2.5 rounded-2xl border border-accent/30 bg-accent/10 px-4 py-3 text-sm font-medium text-accent">
              <Loader2 className="h-4 w-4 animate-spin" />
              {statusMessage}
            </div>
          )}

          <div className="flex flex-col gap-3 pt-1 sm:flex-row">
            <button
              type="submit"
              disabled={isAnalyzing || !parsedSheets}
              className="inline-flex flex-1 items-center justify-center gap-2 rounded-2xl bg-accent px-5 py-3.5 text-sm font-semibold text-white shadow-md shadow-accent/25 transition hover:bg-accent-hover disabled:cursor-not-allowed disabled:opacity-40"
            >
              {isAnalyzing ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Analyzing...
                </>
              ) : (
                <>
                  <Sparkles className="h-4 w-4" />
                  Analyze with Gemini
                </>
              )}
            </button>

            <button
              type="button"
              disabled={isAnalyzing || !parsedSheets}
              onClick={handleLocalImport}
              className="glass-pill inline-flex items-center justify-center rounded-2xl px-5 py-3.5 text-sm font-semibold text-neutral-700 transition hover:bg-black/5 disabled:cursor-not-allowed disabled:opacity-40 dark:text-neutral-200 dark:hover:bg-white/10"
            >
              Quick Local Import
            </button>
          </div>
        </form>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
