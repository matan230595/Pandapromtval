import React, { useState, useRef, useEffect, useMemo } from 'react';
import { motion, PanInfo, AnimatePresence, useReducedMotion } from 'motion/react';
import {
  Play, Bell, Copy, Check, Star, Archive, Globe, Sparkles,
  Clock, Palette, Plus, X, Layers, Tag as TagIcon,
  MoreHorizontal, Maximize2, Wand2, Loader2, FolderOpen, RefreshCw,
  ChevronDown, Calendar, Hash, Code2, Image as ImageIcon, FileText, BarChart3,
  GitCompare, Link2, RotateCcw, Share2, ExternalLink, CopyPlus
} from 'lucide-react';
import { Prompt, Category, Folder } from '../types';
import { getTagColor } from '../utils/colors';
import { calculatePromptReadability, getReadabilityBadgeStyle } from '../utils/readability';
import { apiFetch } from '../utils/api';
import { copyTextToClipboard } from '../utils/clipboard';
import { createQuickShortShareLink } from '../utils/shareService';
import { ComplexityScoreBadge } from './ComplexityScoreBadge';
import { PromptTrendIndicator } from './PromptTrendIndicator';
import { DiffViewer } from './DiffViewer';
import { SearchMatchField, parseSearchQuery } from '../utils/searchEngine';

function getHighlightTerms(rawQuery?: string): string[] {
  if (!rawQuery || !rawQuery.trim()) return [];
  const parsed = parseSearchQuery(rawQuery);
  return Array.from(new Set([...parsed.phrases, ...parsed.terms].filter(t => t.length >= 2)));
}

function escapeRegExp(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function renderHighlightedText(text: string, terms: string[]): React.ReactNode {
  if (!text || terms.length === 0) return text;
  const sorted = [...terms].sort((a, b) => b.length - a.length);
  const regex = new RegExp(`(${sorted.map(escapeRegExp).join('|')})`, 'gi');
  const parts = text.split(regex);
  if (parts.length <= 1) return text;
  return parts.map((part, i) =>
    i % 2 === 1 ? (
      <mark
        key={i}
        className="bg-amber-200/85 dark:bg-amber-500/35 text-slate-900 dark:text-amber-100 rounded px-0.5 font-semibold"
      >
        {part}
      </mark>
    ) : (
      <React.Fragment key={i}>{part}</React.Fragment>
    )
  );
}

function extractMatchedContentSnippet(content: string, terms: string[]): string | null {
  if (!content || terms.length === 0) return null;
  const lower = content.toLowerCase();
  let firstIdx = -1;
  for (const term of terms) {
    const idx = lower.indexOf(term.toLowerCase());
    if (idx !== -1 && (firstIdx === -1 || idx < firstIdx)) {
      firstIdx = idx;
    }
  }
  if (firstIdx === -1) return null;
  const start = Math.max(0, firstIdx - 48);
  const end = Math.min(content.length, firstIdx + 130);
  const prefix = start > 0 ? '…' : '';
  const suffix = end < content.length ? '…' : '';
  return `${prefix}${content.slice(start, end).replace(/\s+/g, ' ').trim()}${suffix}`;
}

interface SmartGroupSuggestion {
  suggestedCategoryIds: string[];
  suggestedCategoryNames?: string[];
  suggestedFolderId?: string;
  suggestedFolderName?: string;
  folderReason?: string;
  suggestedTags: string[];
  suggestedTitle?: string;
}

interface Props {
  prompt: Prompt;
  idx: number;
  isSelected: boolean;
  isDragOver: boolean;
  isDragging: boolean;
  isCopied: boolean;
  categories: Category[];
  folders: Folder[];
  onSelect: () => void;
  onSave: (prompt: Prompt) => void;
  onCopy: (text: string, id: string) => void;
  onQuickTest: (prompt: Prompt) => void;
  onSummarize: (id: string, content: string, title: string, e: React.MouseEvent) => void;
  onToggleFavorite: (id: string, e: React.MouseEvent) => void;
  onSetReminder: (prompt: Prompt) => void;
  onOpenFocusMode?: () => void;
  onOpenShareModal?: (prompt: Prompt) => void;
  onPublishToCommunity?: (prompt: Prompt) => void;
  onOpenVersionDiff?: (prompt: Prompt) => void;
  onDuplicate?: (prompt: Prompt) => void;
  onCategoryFilter: (catId: string) => void;
  onTagFilter: (tag: string) => void;
  onTagColorPicker: (tag: string) => void;
  onDragOverHandler?: (e: React.DragEvent, id: string) => void;
  onDropHandler?: (e: React.DragEvent, id: string) => void;
  onSetDraggingId?: (id: string | null) => void;
  onShowToast?: (msg: string, type: 'success' | 'info' | 'error') => void;
  allTags?: string[];
  searchQuery?: string;
  matchedIn?: SearchMatchField[];
  t: (key: string) => string;
}

const PLATFORM_DOT_COLORS: Record<string, string> = {
  ChatGPT: 'bg-emerald-500',
  Claude: 'bg-amber-500',
  Gemini: 'bg-blue-500',
  Midjourney: 'bg-purple-500',
  'DALL-E': 'bg-fuchsia-500',
};

const COPY_CONFETTI_PARTICLES = [
  { x: -24, y: -22, rotate: -45, color: 'bg-emerald-400', shape: 'w-1.5 h-1.5 rounded-full' },
  { x: 24, y: -24, rotate: 50, color: 'bg-indigo-400', shape: 'w-1.5 h-1 rounded-xs' },
  { x: -30, y: -6, rotate: -80, color: 'bg-amber-400', shape: 'w-1.5 h-1 rounded-xs' },
  { x: 30, y: -8, rotate: 75, color: 'bg-sky-400', shape: 'w-1.5 h-1.5 rounded-full' },
  { x: -16, y: -30, rotate: -30, color: 'bg-rose-400', shape: 'w-1.5 h-1 rounded-xs' },
  { x: 14, y: -31, rotate: 40, color: 'bg-violet-400', shape: 'w-1.5 h-1.5 rounded-full' },
  { x: 0, y: -34, rotate: 15, color: 'bg-emerald-500', shape: 'w-1 h-2 rounded-xs' },
  { x: -20, y: 14, rotate: -60, color: 'bg-amber-500', shape: 'w-1.5 h-1.5 rounded-full' },
  { x: 20, y: 14, rotate: 65, color: 'bg-indigo-500', shape: 'w-1.5 h-1 rounded-xs' },
  { x: 0, y: 20, rotate: 90, color: 'bg-teal-400', shape: 'w-1.5 h-1.5 rounded-full' },
];

const CARD_ACCENT_SWATCHES = [
  { hex: '#6366f1', name: 'אינדיגו' },
  { hex: '#3b82f6', name: 'כחול' },
  { hex: '#10b981', name: 'אזמרגד' },
  { hex: '#f59e0b', name: 'ענבר' },
  { hex: '#f43f5e', name: 'ורוד-אדום' },
  { hex: '#8b5cf6', name: 'סגול' },
  { hex: '#14b8a6', name: 'טורקיז' },
  { hex: '#0ea5e9', name: 'תכלת' },
];

export const PromptCard: React.FC<Props> = ({
  prompt,
  idx,
  isSelected,
  isDragOver,
  isDragging,
  isCopied,
  categories,
  folders,
  onSelect,
  onSave,
  onCopy,
  onQuickTest,
  onSummarize,
  onToggleFavorite,
  onSetReminder,
  onOpenFocusMode,
  onOpenShareModal,
  onPublishToCommunity,
  onOpenVersionDiff,
  onDuplicate,
  onCategoryFilter,
  onTagFilter,
  onTagColorPicker,
  onDragOverHandler,
  onDropHandler,
  onSetDraggingId,
  onShowToast,
  allTags = [],
  searchQuery = '',
  matchedIn,
  t
}) => {
  const prefersReducedMotion = useReducedMotion();
  const [swipeOffset, setSwipeOffset] = useState(0);
  const [isAddingTag, setIsAddingTag] = useState(false);
  const [newTagInput, setNewTagInput] = useState('');
  const [isCategoryMenuOpen, setIsCategoryMenuOpen] = useState(false);
  const [isActionsMenuOpen, setIsActionsMenuOpen] = useState(false);
  const [isColorPickerOpen, setIsColorPickerOpen] = useState(false);
  const [justDuplicated, setJustDuplicated] = useState(false);
  const [isMetadataExpanded, setIsMetadataExpanded] = useState(false);
  const [isDiffOpen, setIsDiffOpen] = useState(false);
  const [selectedDiffHistoryIdx, setSelectedDiffHistoryIdx] = useState(0);
  const [isQuickSharing, setIsQuickSharing] = useState(false);
  const [quickShortUrl, setQuickShortUrl] = useState<string | null>(null);
  const [shortUrlCopied, setShortUrlCopied] = useState(false);
  const [copyBurstId, setCopyBurstId] = useState(0);
  const [showCopyConfetti, setShowCopyConfetti] = useState(false);
  const copyBurstTimerRef = useRef<number | null>(null);
  const actionsMenuRef = useRef<HTMLDivElement>(null);
  const colorPickerRef = useRef<HTMLDivElement>(null);
  const cardRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    return () => {
      if (copyBurstTimerRef.current) window.clearTimeout(copyBurstTimerRef.current);
    };
  }, []);

  useEffect(() => {
    if (!isColorPickerOpen) return;
    const handleOutside = (event: MouseEvent | TouchEvent) => {
      if (colorPickerRef.current && !colorPickerRef.current.contains(event.target as Node)) {
        setIsColorPickerOpen(false);
      }
    };
    const handleEsc = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setIsColorPickerOpen(false);
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('touchstart', handleOutside);
    document.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('touchstart', handleOutside);
      document.removeEventListener('keydown', handleEsc);
    };
  }, [isColorPickerOpen]);

  // Smoothly scroll the selected card into comfortable view inside the list rail
  useEffect(() => {
    if (!isSelected || !cardRef.current) return;
    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    cardRef.current.scrollIntoView({
      behavior: prefersReduced ? 'auto' : 'smooth',
      block: 'nearest',
      inline: 'nearest',
    });
  }, [isSelected]);

  // Inline AI Smart Grouping state
  const [isSmartGroupOpen, setIsSmartGroupOpen] = useState(false);
  const [isSmartGrouping, setIsSmartGrouping] = useState(false);
  const [smartGroupError, setSmartGroupError] = useState<string | null>(null);
  const [smartSuggestion, setSmartSuggestion] = useState<SmartGroupSuggestion | null>(null);
  const [pickedCatIds, setPickedCatIds] = useState<string[]>([]);
  const [pickedTags, setPickedTags] = useState<string[]>([]);

  useEffect(() => {
    if (!isActionsMenuOpen) return;
    const handleOutside = (event: MouseEvent | TouchEvent) => {
      if (actionsMenuRef.current && !actionsMenuRef.current.contains(event.target as Node)) {
        setIsActionsMenuOpen(false);
      }
    };
    const handleEsc = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setIsActionsMenuOpen(false);
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('touchstart', handleOutside);
    document.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('touchstart', handleOutside);
      document.removeEventListener('keydown', handleEsc);
    };
  }, [isActionsMenuOpen]);

  const textToMeasure = prompt.content || '';
  const wordCount = useMemo(
    () => (textToMeasure.trim() ? (textToMeasure.trim().match(/\S+/g) || []).length : 0),
    [textToMeasure]
  );
  const charCount = textToMeasure.length;
  const estimatedTokens = useMemo(() => Math.max(1, Math.ceil(charCount / 4)), [charCount]);
  const detectedVariables = useMemo(() => {
    const matches = new Set<string>(prompt.variables || []);
    const regex = /(?:\{\{\s*([^{}]+?)\s*\}\}|\$\(\s*([^()]+?)\s*\)|\[\[\s*([^\[\]]+?)\s*\]\])/g;
    let m: RegExpExecArray | null;
    while ((m = regex.exec(textToMeasure)) !== null) {
      const name = (m[1] || m[2] || m[3] || '').trim();
      if (name) matches.add(name);
    }
    return Array.from(matches);
  }, [textToMeasure, prompt.variables]);
  const readability = useMemo(() => calculatePromptReadability(textToMeasure), [textToMeasure]);
  const readabilityStyle = useMemo(() => getReadabilityBadgeStyle(readability.score), [readability.score]);
  const folderName = useMemo(
    () => (prompt.folder ? folders.find(f => f.id === prompt.folder)?.name || '' : ''),
    [prompt.folder, folders]
  );

  // Ordered version history (newest historical version first) for inline Diff viewer
  const versionHistory = useMemo(() => {
    if (!Array.isArray(prompt.history) || prompt.history.length === 0) return [];
    return [...prompt.history].sort(
      (a, b) => new Date(b.updatedAt || 0).getTime() - new Date(a.updatedAt || 0).getTime()
    );
  }, [prompt.history]);

  const activeDiffVersion = versionHistory[Math.min(selectedDiffHistoryIdx, Math.max(0, versionHistory.length - 1))] || null;

  const handleQuickShortShare = async (e?: React.MouseEvent) => {
    e?.stopPropagation();
    if (isQuickSharing) return;
    setIsActionsMenuOpen(false);
    setIsQuickSharing(true);
    try {
      const { shortUrl } = await createQuickShortShareLink(prompt);
      setQuickShortUrl(shortUrl);
      const copied = await copyTextToClipboard(shortUrl);
      if (copied) {
        setShortUrlCopied(true);
        setTimeout(() => setShortUrlCopied(false), 2600);
        onShowToast?.('קישור ציבורי מקוצר נוצר והועתק ללוח!', 'success');
      } else {
        onShowToast?.('קישור ציבורי מקוצר מוכן להעתקה', 'info');
      }
    } catch (err: any) {
      console.error('Quick short share error:', err);
      onShowToast?.('לא ניתן היה ליצור קישור מקוצר כרגע', 'error');
    } finally {
      setIsQuickSharing(false);
    }
  };

  const handleRestoreVersionFromCard = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (!activeDiffVersion || prompt.isReadOnly) return;
    const now = new Date().toISOString();
    const nextHistory = [
      ...(prompt.history || []),
      {
        versionId: `v_${Date.now()}`,
        version: (prompt.history?.length || 0) + 1,
        content: prompt.content,
        updatedAt: prompt.updatedAt || now,
        versionName: prompt.currentVersionName || `לפני שחזור`,
        changeNote: 'גיבוי אוטומטי לפני שחזור מגרסה קודמת',
      },
    ];
    onSave({
      ...prompt,
      content: activeDiffVersion.content,
      history: nextHistory,
      updatedAt: now,
    });
    onShowToast?.('הגרסה הקודמת שוחזרה בהצלחה (הגרסה הקודמת נשמרה בהיסטוריה)', 'success');
    setIsDiffOpen(false);
  };

  const runSmartGrouping = async (e?: React.MouseEvent) => {
    e?.stopPropagation();
    setIsActionsMenuOpen(false);
    setIsSmartGroupOpen(true);

    if (!prompt.content || prompt.content.trim().length < 10) {
      setSmartGroupError('תוכן הפרומפט קצר מדי לניתוח AI.');
      return;
    }

    setIsSmartGrouping(true);
    setSmartGroupError(null);
    try {
      const apiKey = localStorage.getItem('promptvault_gemini_key') || '';
      const res = await apiFetch('/api/gemini/suggest-metadata', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(apiKey ? { 'x-gemini-api-key': apiKey } : {})
        },
        body: JSON.stringify({
          title: prompt.title,
          content: prompt.content,
          folders: folders.map(f => ({ id: f.id, name: f.name })),
          categories: categories.map(c => ({ id: c.id, name: c.name })),
          existingTags: allTags
        })
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'שגיאה בקבלת הצעות קיבוץ חכם');
      }

      const nextSuggestion: SmartGroupSuggestion = {
        suggestedCategoryIds: Array.isArray(data.suggestedCategoryIds) ? data.suggestedCategoryIds : [],
        suggestedCategoryNames: Array.isArray(data.suggestedCategoryNames) ? data.suggestedCategoryNames : [],
        suggestedFolderId: data.suggestedFolderId,
        suggestedFolderName: data.suggestedFolderName,
        folderReason: data.folderReason,
        suggestedTags: Array.isArray(data.suggestedTags) ? data.suggestedTags : [],
        suggestedTitle: data.suggestedTitle
      };

      setSmartSuggestion(nextSuggestion);
      setPickedCatIds(nextSuggestion.suggestedCategoryIds);
      setPickedTags(nextSuggestion.suggestedTags);
    } catch (err: any) {
      setSmartGroupError(err?.message || 'לא ניתן היה לנתח את הפרומפט כרגע.');
    } finally {
      setIsSmartGrouping(false);
    }
  };

  const handleApplySmartGroup = (e: React.MouseEvent) => {
    e.stopPropagation();
    const mergedCats = Array.from(new Set([...(prompt.categories || []), ...pickedCatIds]));
    const mergedTags = Array.from(
      new Set([...(prompt.tags || []), ...pickedTags.map(tag => tag.replace(/^#/, '').trim()).filter(Boolean)])
    );
    const nextFolder =
      smartSuggestion?.suggestedFolderId &&
      folders.some(f => f.id === smartSuggestion.suggestedFolderId) &&
      (!prompt.folder || prompt.folder === 'general')
        ? smartSuggestion.suggestedFolderId
        : prompt.folder;

    onSave({
      ...prompt,
      categories: mergedCats,
      tags: mergedTags,
      folder: nextFolder
    });

    onShowToast?.(
      `קיבוץ חכם הוחל (${pickedCatIds.length} קטגוריות, ${pickedTags.length} תגיות)`,
      'success'
    );
    setIsSmartGroupOpen(false);
  };

  const handleQuickAddTag = (rawTag: string) => {
    const clean = rawTag.replace(/^#/, '').trim();
    if (!clean) return;
    const currentTags = prompt.tags || [];
    if (currentTags.some(tag => tag.toLowerCase() === clean.toLowerCase())) {
      onShowToast?.(`התגית #${clean} כבר קיימת בפרומפט`, 'info');
      setNewTagInput('');
      setIsAddingTag(false);
      return;
    }
    onSave({ ...prompt, tags: [...currentTags, clean] });
    onShowToast?.(`התגית #${clean} נוספה לפרומפט`, 'success');
    setNewTagInput('');
    setIsAddingTag(false);
  };

  const handleQuickRemoveTag = (tagToRemove: string, e: React.MouseEvent) => {
    e.stopPropagation();
    const nextTags = (prompt.tags || []).filter(tag => tag !== tagToRemove);
    onSave({ ...prompt, tags: nextTags });
    onShowToast?.(`התגית #${tagToRemove} הוסרה`, 'info');
  };

  const handleToggleCategory = (catId: string, catName: string, e: React.MouseEvent) => {
    e.stopPropagation();
    const currentCats = prompt.categories || [];
    const exists = currentCats.includes(catId) || currentCats.includes(catName);
    const nextCats = exists
      ? currentCats.filter(c => c !== catId && c !== catName)
      : [...currentCats, catId];
    onSave({ ...prompt, categories: nextCats });
    onShowToast?.(
      exists ? `הוסר מקטגוריית "${catName}"` : `שויך לקטגוריית "${catName}"`,
      exists ? 'info' : 'success'
    );
  };

  const suggestedTags = allTags
    .filter(tag => !(prompt.tags || []).some(pt => pt.toLowerCase() === tag.toLowerCase()))
    .filter(tag => !newTagInput.trim() || tag.toLowerCase().includes(newTagInput.trim().toLowerCase()))
    .slice(0, 5);

  // Framer Motion drag end handler for touch swipe-left to archive
  const handleDragEnd = (_e: MouseEvent | TouchEvent | PointerEvent, info: PanInfo) => {
    setSwipeOffset(0);
    if (info.offset.x < -70 || info.velocity.x < -350) {
      const isAlreadyArchived = prompt.folder === 'archive';
      const targetFolder = isAlreadyArchived ? '' : 'archive';
      onSave({ ...prompt, folder: targetFolder });
      onShowToast?.(
        isAlreadyArchived
          ? 'הפרומפט שוחזר מהארכיון בהחלקה'
          : 'הפרומפט הועבר לארכיון בהחלקה',
        'success'
      );
    }
  };

  const isArchived = prompt.folder === 'archive';

  return (
    <div ref={cardRef} className="relative rounded-2xl">
      {/* Background Revealed on Swipe-to-Archive (hidden at rest so hover elevation never exposes it) */}
      <div
        className={`absolute inset-0 bg-gradient-to-l from-amber-500 to-rose-600 rounded-2xl flex items-center justify-end px-5 text-white font-bold text-xs gap-2 select-none pointer-events-none transition-opacity duration-150 ${
          swipeOffset < -4 ? 'opacity-100' : 'opacity-0'
        }`}
        aria-hidden="true"
      >
        <span>{isArchived ? 'שחזור מארכיון' : 'העברה לארכיון'}</span>
        <Archive className="w-4 h-4" />
      </div>

      <motion.div
        layout="position"
        initial={{ opacity: 0, y: 10 }}
        whileHover={
          !isDragging && !prefersReducedMotion && !isActionsMenuOpen && !isColorPickerOpen
            ? {
                y: -5,
                scale: 1.022,
                transition: { duration: 0.2, ease: [0.16, 1, 0.3, 1] },
              }
            : undefined
        }
        whileTap={
          !prefersReducedMotion
            ? { scale: 0.992, transition: { duration: 0.1 } }
            : undefined
        }
        drag="x"
        dragDirectionLock
        dragConstraints={{ left: -120, right: 0 }}
        dragElastic={{ left: 0.65, right: 0.05 }}
        onDrag={(_e, info) => setSwipeOffset(info.offset.x)}
        onDragEnd={handleDragEnd}
        animate={
          isDragging
            ? {
                rotate: [-1.2, 1.2, -1.2, 1.2, 0],
                scale: 1.02,
                transition: { repeat: Infinity, duration: 0.24, ease: 'easeInOut' }
              }
            : {
                rotate: 0,
                opacity: 1,
                y: 0,
                scale: 1,
                transition: { duration: 0.2, ease: [0.16, 1, 0.3, 1] }
              }
        }
        transition={{ delay: Math.min(idx * 0.02, 0.2) }}
        draggable={typeof window !== 'undefined' ? window.matchMedia('(pointer: fine)').matches : true}
        // @ts-ignore
        onDragStart={(e: any) => {
          if (onSetDraggingId) {
            e.dataTransfer?.setData('text/plain', prompt.id);
            onSetDraggingId(prompt.id);
          }
        }}
        onDragEndCapture={() => {
          if (onSetDraggingId) onSetDraggingId(null);
        }}
        onDragOver={(e) => onDragOverHandler?.(e, prompt.id)}
        onDrop={(e) => onDropHandler?.(e, prompt.id)}
        onClick={() => {
          if (Math.abs(swipeOffset) < 10) {
            onSelect();
            if (typeof window !== 'undefined' && window.innerWidth >= 768) {
              setIsMetadataExpanded(prev => !prev);
            }
          }
        }}
        aria-selected={isSelected}
        aria-expanded={isMetadataExpanded}
        style={
          prompt.accentColor && !isSelected && !isDragging && !isDragOver
            ? { borderColor: `${prompt.accentColor}48` }
            : undefined
        }
        className={`group relative p-3.5 sm:p-4.5 bg-white dark:bg-[#161618] dark:hover:bg-[#1b1b1f] border rounded-2xl cursor-pointer transition-[box-shadow,border-color,background-color] duration-200 ease-[cubic-bezier(0.16,1,0.3,1)] will-change-transform shadow-[0_1px_2px_rgba(15,23,42,0.04)] dark:shadow-[0_1px_3px_rgba(0,0,0,0.28)] hover:shadow-[0_20px_38px_-12px_rgba(15,23,42,0.18),0_8px_18px_-6px_rgba(79,70,229,0.14)] dark:hover:shadow-[0_22px_42px_-12px_rgba(0,0,0,0.75),0_8px_20px_-6px_rgba(99,102,241,0.22),0_0_0_1px_rgba(129,140,248,0.25)] select-none ${
          isActionsMenuOpen || isColorPickerOpen ? 'z-30' : isSelected ? 'z-10' : 'z-0 hover:z-20'
        } ${
          isSelected
            ? 'border-indigo-500/80 dark:border-indigo-400/80 shadow-md shadow-indigo-500/10'
            : isDragOver
              ? 'border-blue-400 border-dashed scale-[1.01]'
              : isDragging
                ? 'border-indigo-500 bg-indigo-50/70 dark:bg-indigo-950/35 shadow-2xl ring-2 ring-indigo-500/30 cursor-grabbing'
                : 'border-slate-200/80 dark:border-white/10 hover:border-indigo-300/90 dark:hover:border-indigo-500/60'
        }`}
      >
        {/* Personalized Top Accent Hairline Bar */}
        {prompt.accentColor && (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute top-0 inset-x-0 h-[3px] rounded-t-2xl"
            style={{ backgroundColor: prompt.accentColor }}
          />
        )}

        {/* Subtle Motion Highlighted Selection Ring & Ambient Wash */}
        {isSelected && (
          <motion.div
            layoutId="prompt-card-active-highlight"
            aria-hidden="true"
            transition={{ type: 'spring', stiffness: 440, damping: 34, mass: 0.75 }}
            className="pointer-events-none absolute -inset-[1px] rounded-2xl border-2 border-indigo-500/85 dark:border-indigo-400/85 shadow-[0_0_0_4px_rgba(99,102,241,0.12)] dark:shadow-[0_0_0_4px_rgba(129,140,248,0.16)]"
          />
        )}
        <AnimatePresence initial={false}>
          {isSelected && (
            <motion.div
              key="selected-surface-wash"
              aria-hidden="true"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
              className="pointer-events-none absolute inset-0 rounded-2xl bg-indigo-50/45 dark:bg-indigo-500/[0.08]"
            />
          )}
        </AnimatePresence>

        {/* Card Top Row: Quiet Unboxed Metadata + Custom Accent Color Picker + Hover Toolbar */}
        <div className="flex items-center justify-between gap-2 mb-2.5">
          <div className="flex items-center gap-2 min-w-0 text-[11px] font-semibold text-slate-500 dark:text-slate-400">
            <span className="inline-flex items-center gap-1.5 text-slate-700 dark:text-slate-200 font-bold shrink-0">
              <span
                className={`w-2 h-2 rounded-full ${prompt.accentColor ? '' : (PLATFORM_DOT_COLORS[prompt.platform] || 'bg-slate-400')}`}
                style={prompt.accentColor ? { backgroundColor: prompt.accentColor } : undefined}
              />
              <span>{prompt.platform || 'כללי'}</span>
            </span>

            {folderName && (
              <>
                <span className="text-slate-300 dark:text-slate-600">·</span>
                <span className="truncate">{folderName}</span>
              </>
            )}

            {prompt.isPublic && (
              <span
                className="inline-flex items-center gap-1 text-emerald-600 dark:text-emerald-400 shrink-0"
                title="פרומפט פורסם לקהילה"
              >
                <span className="text-slate-300 dark:text-slate-600">·</span>
                <Globe className="w-3 h-3" />
                <span className="hidden sm:inline">ציבורי</span>
              </span>
            )}
          </div>

          <div className="flex items-center gap-1 shrink-0">
            {/* Direct One-Click Duplication Button on Hover Toolbar (Desktop — available in overflow menu on mobile) */}
            {onDuplicate && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onDuplicate(prompt);
                  setJustDuplicated(true);
                  window.setTimeout(() => setJustDuplicated(false), 1600);
                }}
                className={`hidden sm:flex min-h-[34px] min-w-[34px] items-center justify-center rounded-xl transition-all duration-150 ${
                  justDuplicated
                    ? 'bg-emerald-600 text-white opacity-100'
                    : 'text-slate-500 dark:text-slate-400 hover:text-indigo-600 dark:hover:text-indigo-400 hover:bg-indigo-50 dark:hover:bg-indigo-950/40 sm:opacity-0 sm:group-hover:opacity-100 sm:focus-visible:opacity-100'
                }`}
                title="שכפל פרומפט בלחיצה אחת"
                aria-label="שכפל פרומפט בלחיצה אחת"
              >
                {justDuplicated ? <Check className="w-3.5 h-3.5 stroke-[3]" /> : <CopyPlus className="w-3.5 h-3.5" />}
              </button>
            )}

            {/* Custom Accent Color Picker in Card Header (Desktop — keeps mobile card header clean & uncrushed) */}
            {!prompt.isReadOnly && (
              <div className="hidden sm:block relative" ref={colorPickerRef} onClick={(e) => e.stopPropagation()}>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setIsColorPickerOpen((prev) => !prev);
                    setIsActionsMenuOpen(false);
                  }}
                  className={`min-h-[34px] min-w-[34px] flex items-center justify-center rounded-xl transition-all duration-150 ${
                    isColorPickerOpen
                      ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-900 opacity-100'
                      : prompt.accentColor
                        ? 'hover:bg-slate-100 dark:hover:bg-white/10 opacity-100'
                        : 'text-slate-400 hover:text-indigo-600 dark:hover:text-indigo-400 hover:bg-slate-100 dark:hover:bg-white/10 sm:opacity-0 sm:group-hover:opacity-100 sm:focus-visible:opacity-100'
                  }`}
                  title="התאם צבע הדגשה אישי לכרטיס"
                  aria-label="בחר צבע הדגשה לכרטיס הפרומפט"
                  aria-expanded={isColorPickerOpen}
                >
                  {prompt.accentColor && !isColorPickerOpen ? (
                    <span
                      className="w-4 h-4 rounded-full border-2 border-white dark:border-[#161618] shadow-xs ring-1 ring-slate-300 dark:ring-white/25"
                      style={{ backgroundColor: prompt.accentColor }}
                    />
                  ) : (
                    <Palette className="w-3.5 h-3.5" />
                  )}
                </button>

                <AnimatePresence>
                  {isColorPickerOpen && (
                    <motion.div
                      initial={{ opacity: 0, scale: 0.96, y: -4 }}
                      animate={{ opacity: 1, scale: 1, y: 0 }}
                      exit={{ opacity: 0, scale: 0.96, y: -4 }}
                      transition={{ duration: 0.14 }}
                      className="absolute end-0 mt-1.5 w-52 rounded-2xl bg-white dark:bg-[#1d1d20] border border-slate-200 dark:border-white/15 shadow-2xl p-3 z-50 space-y-2.5 text-xs"
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-bold text-slate-800 dark:text-slate-100">צבע כרטיס אישי</span>
                        {prompt.accentColor && (
                          <button
                            type="button"
                            onClick={() => {
                              const { accentColor: _removed, ...rest } = prompt;
                              onSave(rest);
                              setIsColorPickerOpen(false);
                              onShowToast?.('צבע הכרטיס אופס לברירת מחדל', 'info');
                            }}
                            className="text-[11px] font-semibold text-slate-400 hover:text-rose-500 transition-colors"
                          >
                            איפוס
                          </button>
                        )}
                      </div>

                      <div className="grid grid-cols-4 gap-2">
                        {CARD_ACCENT_SWATCHES.map((swatch) => {
                          const active = prompt.accentColor?.toLowerCase() === swatch.hex.toLowerCase();
                          return (
                            <button
                              key={swatch.hex}
                              type="button"
                              onClick={() => {
                                onSave({ ...prompt, accentColor: swatch.hex });
                                setIsColorPickerOpen(false);
                                onShowToast?.(`צבע הדגשה עודכן (${swatch.name})`, 'success');
                              }}
                              className={`h-7 rounded-lg transition-transform hover:scale-105 flex items-center justify-center ${
                                active ? 'ring-2 ring-offset-2 ring-slate-900 dark:ring-white dark:ring-offset-[#1d1d20]' : ''
                              }`}
                              style={{ backgroundColor: swatch.hex }}
                              title={swatch.name}
                              aria-label={`בחר צבע ${swatch.name}`}
                            >
                              {active && <Check className="w-3.5 h-3.5 text-white stroke-[3]" />}
                            </button>
                          );
                        })}
                      </div>

                      <label className="flex items-center justify-between gap-2 pt-2 border-t border-slate-100 dark:border-white/10 cursor-pointer">
                        <span className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                          צבע מותאם אישית
                        </span>
                        <div className="flex items-center gap-1.5">
                          <span className="font-mono text-[10px] text-slate-400 uppercase">
                            {prompt.accentColor || '#6366F1'}
                          </span>
                          <input
                            type="color"
                            value={prompt.accentColor || '#6366f1'}
                            onChange={(e) => {
                              onSave({ ...prompt, accentColor: e.target.value });
                            }}
                            aria-label="בחר צבע מותאם אישית"
                            className="w-6 h-6 rounded-md border border-slate-200 dark:border-white/15 bg-transparent cursor-pointer p-0"
                          />
                        </div>
                      </label>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            )}

            {/* One-Click Copy to Clipboard Button with Celebratory Confetti & Spring Scale Micro-Interaction */}
            <div className="relative">
              <AnimatePresence>
                {showCopyConfetti && (
                  <div
                    key={copyBurstId}
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-0 flex items-center justify-center overflow-visible z-30"
                  >
                    {COPY_CONFETTI_PARTICLES.map((p, i) => (
                      <motion.span
                        key={i}
                        initial={{ x: 0, y: 0, scale: 0, opacity: 1, rotate: 0 }}
                        animate={{
                          x: p.x,
                          y: p.y,
                          scale: [0, 1.15, 0.7],
                          opacity: [1, 1, 0],
                          rotate: p.rotate,
                        }}
                        exit={{ opacity: 0 }}
                        transition={{ duration: 0.56, ease: [0.16, 1, 0.3, 1], delay: (i % 3) * 0.02 }}
                        className={`absolute ${p.color} ${p.shape}`}
                      />
                    ))}
                  </div>
                )}
              </AnimatePresence>

              <motion.button
                type="button"
                whileHover={{ scale: 1.04 }}
                whileTap={{ scale: 0.92 }}
                animate={
                  isCopied
                    ? { scale: [1, 1.14, 0.97, 1.02, 1] }
                    : { scale: 1 }
                }
                transition={{ duration: 0.36, ease: [0.16, 1, 0.3, 1] }}
                onClick={(e) => {
                  e.stopPropagation();
                  onCopy(prompt.content, prompt.id);
                  const prefersReduced =
                    typeof window !== 'undefined' &&
                    window.matchMedia('(prefers-reduced-motion: reduce)').matches;
                  if (!prefersReduced) {
                    setCopyBurstId((prev) => prev + 1);
                    setShowCopyConfetti(true);
                    if (copyBurstTimerRef.current) window.clearTimeout(copyBurstTimerRef.current);
                    copyBurstTimerRef.current = window.setTimeout(() => setShowCopyConfetti(false), 620);
                  }
                }}
                className={`relative min-h-[44px] md:min-h-[34px] inline-flex items-center gap-1.5 px-3 md:px-2.5 py-1.5 md:py-1 rounded-xl text-xs md:text-[11px] font-bold transition-colors duration-150 ${
                  isCopied
                    ? 'bg-emerald-600 text-white shadow-sm shadow-emerald-600/25 ring-2 ring-emerald-400/40'
                    : 'bg-indigo-50 dark:bg-indigo-950/50 text-indigo-700 dark:text-indigo-300 hover:bg-indigo-600 hover:text-white border border-indigo-200/70 dark:border-indigo-800/50'
                }`}
                title={isCopied ? 'הועתק ללוח בהצלחה!' : 'העתק פרומפט ללוח'}
                aria-label={isCopied ? 'הועתק ללוח בהצלחה' : 'העתק פרומפט ללוח'}
              >
                <AnimatePresence mode="wait" initial={false}>
                  {isCopied ? (
                    <motion.span
                      key="check"
                      initial={{ scale: 0.5, opacity: 0, rotate: -18 }}
                      animate={{ scale: 1, opacity: 1, rotate: 0 }}
                      exit={{ scale: 0.6, opacity: 0 }}
                      transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
                      className="inline-flex items-center gap-1"
                    >
                      <Check className="w-3.5 h-3.5 stroke-[3]" />
                      <span>הועתק</span>
                    </motion.span>
                  ) : (
                    <motion.span
                      key="copy"
                      initial={{ scale: 0.9, opacity: 0 }}
                      animate={{ scale: 1, opacity: 1 }}
                      exit={{ scale: 0.9, opacity: 0 }}
                      transition={{ duration: 0.12 }}
                      className="inline-flex items-center gap-1"
                    >
                      <Copy className="w-3.5 h-3.5" />
                      <span>העתק</span>
                    </motion.span>
                  )}
                </AnimatePresence>
              </motion.button>
            </div>

            {/* Favorite Star */}
            <button
              type="button"
              onClick={(e) => onToggleFavorite(prompt.id, e)}
              className={`min-h-[44px] min-w-[44px] md:min-h-[34px] md:min-w-[34px] flex items-center justify-center rounded-xl transition-colors active:scale-95 ${
                prompt.favorite
                  ? 'text-amber-500 bg-amber-50 dark:bg-amber-950/40'
                  : 'text-slate-400 hover:text-amber-500 hover:bg-slate-100 dark:hover:bg-white/10'
              }`}
              title={prompt.favorite ? t('card.removeFromFavorites') : t('card.addToFavorites')}
              aria-label={prompt.favorite ? t('card.removeFromFavorites') : t('card.addToFavorites')}
            >
              <Star className={`w-4 h-4 ${prompt.favorite ? 'fill-amber-400 text-amber-500' : ''}`} />
            </button>

            {/* Actions Menu (Focus Mode, AI Smart Grouping, Test, Summarize, Reminder, Archive) */}
            <div className="relative" ref={actionsMenuRef} onClick={(e) => e.stopPropagation()}>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setIsActionsMenuOpen(prev => !prev);
                }}
                className={`min-h-[44px] min-w-[44px] md:min-h-[34px] md:min-w-[34px] flex items-center justify-center rounded-xl transition-colors active:scale-95 ${
                  isActionsMenuOpen
                    ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-900'
                    : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-white/10'
                }`}
                title="פעולות נוספות"
                aria-label="תפריט פעולות פרומפט"
                aria-expanded={isActionsMenuOpen}
              >
                <MoreHorizontal className="w-4 h-4" />
              </button>

              <AnimatePresence>
                {isActionsMenuOpen && (
                  <motion.div
                    initial={{ opacity: 0, scale: 0.96, y: -4 }}
                    animate={{ opacity: 1, scale: 1, y: 0 }}
                    exit={{ opacity: 0, scale: 0.96, y: -4 }}
                    transition={{ duration: 0.14 }}
                    className="absolute end-0 mt-1.5 w-60 max-w-[calc(100vw-2rem)] max-h-[65dvh] overflow-y-auto overscroll-contain rounded-2xl bg-white dark:bg-[#1d1d20] border border-slate-200 dark:border-white/15 shadow-2xl p-1.5 z-50 text-xs font-semibold"
                  >
                    {/* 1. One-Click Quick Share (Short Public Link) */}
                    <button
                      type="button"
                      disabled={isQuickSharing}
                      onClick={handleQuickShortShare}
                      className="w-full min-h-[44px] md:min-h-[40px] flex items-center gap-2.5 px-3 py-2 rounded-xl text-emerald-700 dark:text-emerald-300 bg-emerald-50/80 dark:bg-emerald-950/35 hover:bg-emerald-100 dark:hover:bg-emerald-950/60 transition-colors text-start font-bold disabled:opacity-60"
                    >
                      {isQuickSharing ? (
                        <Loader2 className="w-4 h-4 shrink-0 animate-spin text-emerald-600 dark:text-emerald-400" />
                      ) : (
                        <Link2 className="w-4 h-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
                      )}
                      <span className="flex-1 truncate">שיתוף מהיר (קישור מקוצר)</span>
                    </button>

                    {/* 1b. Inline Visual Diff Viewer */}
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setIsActionsMenuOpen(false);
                        setIsDiffOpen(prev => !prev);
                      }}
                      className="w-full min-h-[44px] md:min-h-[38px] flex items-center gap-2.5 px-3 py-2 mt-0.5 rounded-xl text-blue-700 dark:text-blue-300 hover:bg-blue-50 dark:hover:bg-blue-950/40 transition-colors text-start font-bold"
                    >
                      <GitCompare className="w-4 h-4 shrink-0 text-blue-600 dark:text-blue-400" />
                      <span className="flex-1">השוואת גרסאות (Diff)</span>
                      {versionHistory.length > 0 && (
                        <span className="text-[10px] font-mono tabular-nums text-blue-600/80 dark:text-blue-300/80">
                          {versionHistory.length}
                        </span>
                      )}
                    </button>

                    {/* 2. One-Click Wide Focus Reading Mode */}
                    {onOpenFocusMode && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setIsActionsMenuOpen(false);
                          onOpenFocusMode();
                        }}
                        className="w-full min-h-[44px] md:min-h-[38px] flex items-center gap-2.5 px-3 py-2 mt-0.5 rounded-xl text-indigo-700 dark:text-indigo-300 bg-indigo-50/70 dark:bg-indigo-950/40 hover:bg-indigo-100 dark:hover:bg-indigo-950/70 transition-colors text-start font-bold"
                      >
                        <Maximize2 className="w-4 h-4 shrink-0 text-indigo-600 dark:text-indigo-400" />
                        <span className="flex-1">מצב קריאה רחב (Focus)</span>
                      </button>
                    )}

                    {/* 3. AI Smart Grouping */}
                    {!prompt.isReadOnly && (
                      <button
                        type="button"
                        onClick={runSmartGrouping}
                        className="w-full min-h-[44px] md:min-h-[38px] flex items-center gap-2.5 px-3 py-2 mt-0.5 rounded-xl text-purple-700 dark:text-purple-300 hover:bg-purple-50 dark:hover:bg-purple-950/40 transition-colors text-start font-bold"
                      >
                        <Sparkles className="w-4 h-4 shrink-0 text-purple-600 dark:text-purple-400" />
                        <span className="flex-1">קיבוץ חכם ב-AI</span>
                      </button>
                    )}

                    <div className="my-1 border-t border-slate-100 dark:border-white/10" />

                    {/* 3b. Duplicate Prompt (accessible on mobile from overflow menu) */}
                    {onDuplicate && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setIsActionsMenuOpen(false);
                          onDuplicate(prompt);
                        }}
                        className="w-full min-h-[44px] md:min-h-[36px] flex items-center gap-2.5 px-3 py-1.5 rounded-xl text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-white/10 transition-colors text-start"
                      >
                        <CopyPlus className="w-4 h-4 md:w-3.5 md:h-3.5 shrink-0 text-indigo-500" />
                        <span>שכפל פרומפט</span>
                      </button>
                    )}

                    {/* 4. Full Share Options Modal */}
                    {onOpenShareModal && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setIsActionsMenuOpen(false);
                          onOpenShareModal(prompt);
                        }}
                        className="w-full min-h-[44px] md:min-h-[36px] flex items-center gap-2.5 px-3 py-1.5 rounded-xl text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-white/10 transition-colors text-start"
                      >
                        <Share2 className="w-4 h-4 md:w-3.5 md:h-3.5 shrink-0 text-purple-500" />
                        <span>הגדרות שיתוף מתקדמות</span>
                      </button>
                    )}

                    {/* 4b. Publish Directly to Community */}
                    {onPublishToCommunity && !prompt.isReadOnly && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setIsActionsMenuOpen(false);
                          onPublishToCommunity(prompt);
                        }}
                        className="w-full min-h-[44px] md:min-h-[36px] flex items-center gap-2.5 px-3 py-1.5 rounded-xl text-indigo-700 dark:text-indigo-300 hover:bg-indigo-50 dark:hover:bg-indigo-950/40 transition-colors text-start font-semibold"
                      >
                        <Globe className="w-4 h-4 md:w-3.5 md:h-3.5 shrink-0 text-indigo-500" />
                        <span>{prompt.isPublic ? 'עדכן פרסום בקהילה' : 'פרסם לקהילה'}</span>
                      </button>
                    )}

                    {/* 5. Quick Run in Playground */}
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setIsActionsMenuOpen(false);
                        onQuickTest(prompt);
                      }}
                      className="w-full min-h-[44px] md:min-h-[36px] flex items-center gap-2.5 px-3 py-1.5 rounded-xl text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-white/10 transition-colors text-start"
                    >
                      <Play className="w-4 h-4 md:w-3.5 md:h-3.5 shrink-0 text-slate-400" />
                      <span>הרצה מהירה ב-Playground</span>
                    </button>

                    {/* 6. AI Summarize */}
                    <button
                      type="button"
                      onClick={(e) => {
                        setIsActionsMenuOpen(false);
                        onSummarize(prompt.id, prompt.content, prompt.title, e);
                      }}
                      className="w-full min-h-[44px] md:min-h-[36px] flex items-center gap-2.5 px-3 py-1.5 rounded-xl text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-white/10 transition-colors text-start"
                    >
                      <Wand2 className="w-4 h-4 md:w-3.5 md:h-3.5 shrink-0 text-amber-500" />
                      <span>סכם עם AI</span>
                    </button>

                    {/* 7. Reminder */}
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setIsActionsMenuOpen(false);
                        onSetReminder(prompt);
                      }}
                      className="w-full min-h-[44px] md:min-h-[36px] flex items-center gap-2.5 px-3 py-1.5 rounded-xl text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-white/10 transition-colors text-start"
                    >
                      <Bell className={`w-4 h-4 md:w-3.5 md:h-3.5 shrink-0 ${prompt.reminder ? 'text-amber-500 fill-amber-500' : 'text-slate-400'}`} />
                      <span>{prompt.reminder ? 'ערוך תזכורת' : 'הגדר תזכורת'}</span>
                    </button>

                    <div className="my-1 border-t border-slate-100 dark:border-white/10" />

                    {/* 8. Archive / Restore */}
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setIsActionsMenuOpen(false);
                        onSave({
                          ...prompt,
                          folder: isArchived ? '' : 'archive',
                          status: isArchived ? 'draft' : 'archived',
                        });
                        onShowToast?.(
                          isArchived ? 'הפרומפט שוחזר מהארכיון' : 'הפרומפט הועבר לארכיון',
                          'success'
                        );
                      }}
                      className="w-full min-h-[44px] md:min-h-[36px] flex items-center gap-2.5 px-3 py-1.5 rounded-xl text-amber-700 dark:text-amber-300 hover:bg-amber-50 dark:hover:bg-amber-950/40 transition-colors text-start"
                    >
                      <Archive className="w-4 h-4 md:w-3.5 md:h-3.5 shrink-0" />
                      <span>{isArchived ? 'שחזר מארכיון' : 'העבר לארכיון'}</span>
                    </button>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </div>
        </div>

        {/* Card Title */}
        {(() => {
          const highlightTerms = getHighlightTerms(searchQuery);
          const contentSnippet =
            highlightTerms.length > 0 && (matchedIn?.includes('content') || !prompt.description)
              ? extractMatchedContentSnippet(prompt.content || '', highlightTerms)
              : null;

          return (
            <>
              <h3 className="font-bold text-slate-900 dark:text-white text-[15px] leading-snug line-clamp-1 group-hover:text-indigo-600 dark:group-hover:text-indigo-400 transition-colors mb-1.5">
                {renderHighlightedText(prompt.title, highlightTerms)}
              </h3>

              {/* Search Content Match Snippet (surfaces exact matching passage inside prompt text) */}
              {contentSnippet ? (
                <div className="mb-2.5 p-2.5 rounded-xl bg-amber-50/75 dark:bg-amber-950/25 border border-amber-200/70 dark:border-amber-800/40 text-xs text-slate-700 dark:text-slate-200 leading-relaxed">
                  <div className="text-[10px] font-bold text-amber-700 dark:text-amber-300 mb-0.5">
                    נמצא בתוך טקסט הפרומפט
                  </div>
                  <p className="line-clamp-2">{renderHighlightedText(contentSnippet, highlightTerms)}</p>
                </div>
              ) : prompt.summary ? (
                <div className="mb-2.5 p-2.5 rounded-xl bg-amber-50/70 dark:bg-amber-950/25 border border-amber-200/60 dark:border-amber-800/40 text-xs text-amber-900 dark:text-amber-200 leading-relaxed flex items-start gap-2">
                  <Sparkles className="w-3.5 h-3.5 text-amber-500 shrink-0 mt-0.5" />
                  <p className="line-clamp-2">{renderHighlightedText(prompt.summary, highlightTerms)}</p>
                </div>
              ) : (
                <p className="text-xs sm:text-[13px] text-slate-500 dark:text-slate-400 line-clamp-2 leading-relaxed mb-2.5">
                  {renderHighlightedText(prompt.description || prompt.content, highlightTerms)}
                </p>
              )}
            </>
          );
        })()}

        {/* Quick Short Public Share Link Confirmation Bar */}
        <AnimatePresence>
          {quickShortUrl && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 'auto' }}
              exit={{ opacity: 0, height: 0 }}
              onClick={(e) => e.stopPropagation()}
              className="mb-2.5 overflow-hidden"
            >
              <div className="flex items-center gap-2 px-2.5 py-2 rounded-xl bg-emerald-50/90 dark:bg-emerald-950/30 border border-emerald-200/80 dark:border-emerald-800/50 text-xs">
                <Link2 className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                <a
                  href={quickShortUrl}
                  target="_blank"
                  rel="noreferrer"
                  dir="ltr"
                  className="flex-1 min-w-0 truncate font-mono text-[11px] font-semibold text-emerald-800 dark:text-emerald-200 hover:underline"
                  title={quickShortUrl}
                >
                  {quickShortUrl.replace(/^https?:\/\//, '')}
                </a>
                <button
                  type="button"
                  onClick={async (e) => {
                    e.stopPropagation();
                    const ok = await copyTextToClipboard(quickShortUrl);
                    if (ok) {
                      setShortUrlCopied(true);
                      setTimeout(() => setShortUrlCopied(false), 2000);
                      onShowToast?.('הקישור המקוצר הועתק ללוח', 'success');
                    }
                  }}
                  className="min-h-[28px] px-2 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-bold inline-flex items-center gap-1 transition-colors shrink-0"
                >
                  {shortUrlCopied ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                  <span>{shortUrlCopied ? 'הועתק' : 'העתק'}</span>
                </button>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setQuickShortUrl(null);
                  }}
                  className="p-1 text-emerald-700/70 dark:text-emerald-300/70 hover:text-emerald-900 dark:hover:text-white rounded-md"
                  title="סגור"
                  aria-label="סגור שורת קישור מקוצר"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Inline AI Smart Grouping Drawer */}
        <AnimatePresence>
          {isSmartGroupOpen && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 'auto' }}
              exit={{ opacity: 0, height: 0 }}
              onClick={(e) => e.stopPropagation()}
              className="mb-3 overflow-hidden"
            >
              <div className="p-3 rounded-xl bg-indigo-50/70 dark:bg-indigo-950/30 border border-indigo-200/80 dark:border-indigo-800/50 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 text-xs font-bold text-indigo-800 dark:text-indigo-200">
                    <Sparkles className="w-3.5 h-3.5 text-indigo-500" />
                    <span>קיבוץ חכם ב-AI</span>
                  </div>
                  <div className="flex items-center gap-1">
                    {!isSmartGrouping && (
                      <button
                        type="button"
                        onClick={runSmartGrouping}
                        className="p-1 text-indigo-500 hover:bg-indigo-100 dark:hover:bg-indigo-900/50 rounded-lg transition-colors"
                        title="נתח מחדש"
                      >
                        <RefreshCw className="w-3 h-3" />
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={(e) => { e.stopPropagation(); setIsSmartGroupOpen(false); }}
                      className="p-1 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 rounded-lg transition-colors"
                      title="סגור"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                {isSmartGrouping ? (
                  <div className="flex items-center gap-2 py-2 text-xs text-indigo-600 dark:text-indigo-300 font-medium">
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    <span>מנתח את תוכן הפרומפט ומציע קטגוריות ותגיות...</span>
                  </div>
                ) : smartGroupError ? (
                  <div className="text-xs text-rose-600 dark:text-rose-400 font-medium">
                    {smartGroupError}
                  </div>
                ) : smartSuggestion ? (
                  <div className="space-y-2.5">
                    {/* Suggested Categories */}
                    {smartSuggestion.suggestedCategoryIds.length > 0 && (
                      <div>
                        <div className="text-[10px] font-bold text-slate-500 dark:text-slate-400 mb-1">קטגוריות מוצעות:</div>
                        <div className="flex flex-wrap gap-1.5">
                          {smartSuggestion.suggestedCategoryIds.map(catId => {
                            const cat = categories.find(c => c.id === catId || c.name === catId);
                            const label = cat?.name.replace(/\s*\([^)]*\)/, '') || catId;
                            const color = cat?.color || '#6366f1';
                            const active = pickedCatIds.includes(catId);
                            return (
                              <button
                                key={catId}
                                type="button"
                                onClick={() =>
                                  setPickedCatIds(prev =>
                                    prev.includes(catId) ? prev.filter(id => id !== catId) : [...prev, catId]
                                  )
                                }
                                className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-bold border transition-all ${
                                  active ? 'shadow-2xs' : 'opacity-45 line-through'
                                }`}
                                style={{
                                  backgroundColor: `${color}18`,
                                  color,
                                  borderColor: `${color}45`
                                }}
                              >
                                {active && <Check className="w-3 h-3" />}
                                <span>{label}</span>
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    )}

                    {/* Suggested Tags */}
                    {smartSuggestion.suggestedTags.length > 0 && (
                      <div>
                        <div className="text-[10px] font-bold text-slate-500 dark:text-slate-400 mb-1">תגיות מוצעות:</div>
                        <div className="flex flex-wrap gap-1">
                          {smartSuggestion.suggestedTags.map(tag => {
                            const active = pickedTags.includes(tag);
                            return (
                              <button
                                key={tag}
                                type="button"
                                onClick={() =>
                                  setPickedTags(prev =>
                                    prev.includes(tag) ? prev.filter(tItem => tItem !== tag) : [...prev, tag]
                                  )
                                }
                                className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-lg text-[11px] font-semibold border transition-all ${
                                  active
                                    ? 'bg-white dark:bg-[#1e1e22] text-indigo-700 dark:text-indigo-300 border-indigo-300 dark:border-indigo-700'
                                    : 'bg-transparent text-slate-400 border-slate-200 dark:border-white/10 line-through'
                                }`}
                              >
                                {active && <Check className="w-2.5 h-2.5" />}
                                <span>#{tag}</span>
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    )}

                    {smartSuggestion.suggestedFolderName && (
                      <div className="flex items-center gap-1.5 text-[11px] text-slate-600 dark:text-slate-300">
                        <FolderOpen className="w-3.5 h-3.5 text-indigo-500 shrink-0" />
                        <span>תיקייה מומלצת: <strong>{smartSuggestion.suggestedFolderName}</strong></span>
                      </div>
                    )}

                    <div className="flex items-center justify-end gap-2 pt-1">
                      <button
                        type="button"
                        onClick={handleApplySmartGroup}
                        disabled={pickedCatIds.length === 0 && pickedTags.length === 0}
                        className="px-3 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-40 text-white text-xs font-bold transition-colors flex items-center gap-1.5"
                      >
                        <Check className="w-3.5 h-3.5" />
                        <span>החל קטגוריות ותגיות</span>
                      </button>
                    </div>
                  </div>
                ) : null}
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Categories Row (on mobile, only show when categories actually exist; inline add/remove stays on sm+) */}
        {((prompt.categories && prompt.categories.length > 0) || !prompt.isReadOnly) && (
          <div className={`${(prompt.categories && prompt.categories.length > 0) ? 'flex' : 'hidden sm:flex'} items-center gap-1.5 flex-wrap mb-2 sm:mb-2.5 relative`}>
            {(prompt.categories || []).slice(0, 3).map(cId => {
              const cat = categories.find(c => c.id === cId || c.name === cId);
              const name = (cat?.name || cId).replace(/\s*\([^)]*\)/, '');
              const color = cat?.color || '#6366f1';
              return (
                <span
                  key={cId}
                  className="inline-flex items-center gap-1 text-[11px] font-semibold px-2 py-0.5 rounded-lg border"
                  style={{
                    backgroundColor: `${color}12`,
                    color: color,
                    borderColor: `${color}30`
                  }}
                >
                  <button
                    type="button"
                    onClick={(e) => { e.stopPropagation(); onCategoryFilter(cId); }}
                    className="inline-flex items-center gap-1 hover:opacity-80 transition-opacity"
                    title={`סנן לפי קטגוריה: ${name}`}
                  >
                    <span className="w-1.5 h-1.5 rounded-full" style={{ backgroundColor: color }} />
                    <span>{name}</span>
                  </button>
                  {!prompt.isReadOnly && (
                    <button
                      type="button"
                      onClick={(e) => handleToggleCategory(cat?.id || cId, name, e)}
                      className="hidden sm:inline-flex opacity-55 hover:opacity-100 transition-opacity ms-0.5"
                      title={`הסר מקטגוריית ${name}`}
                    >
                      <X className="w-2.5 h-2.5" />
                    </button>
                  )}
                </span>
              );
            })}

            {!prompt.isReadOnly && categories.length > 0 && (
              <div className="hidden sm:block relative" onClick={(e) => e.stopPropagation()}>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setIsCategoryMenuOpen(prev => !prev);
                    setIsAddingTag(false);
                  }}
                  className="inline-flex items-center gap-1 text-[11px] font-semibold px-2 py-0.5 rounded-lg text-slate-400 hover:text-indigo-600 dark:hover:text-indigo-400 hover:bg-slate-100 dark:hover:bg-white/5 transition-colors"
                  title="שייך לקטגוריה"
                >
                  <Layers className="w-3 h-3" />
                  <span>+ קטגוריה</span>
                </button>

                {isCategoryMenuOpen && (
                  <div className="mt-1.5 p-2 rounded-xl bg-white dark:bg-[#1f1f22] border border-slate-200 dark:border-white/15 shadow-xl flex flex-wrap gap-1 z-30">
                    {categories.map(cat => {
                      const isAssigned = (prompt.categories || []).includes(cat.id) || (prompt.categories || []).includes(cat.name);
                      return (
                        <button
                          key={cat.id}
                          type="button"
                          onClick={(e) => handleToggleCategory(cat.id, cat.name, e)}
                          className={`inline-flex items-center gap-1 text-[11px] font-bold px-2 py-1 rounded-lg border transition-all ${
                            isAssigned ? 'ring-1 ring-indigo-500' : 'opacity-75 hover:opacity-100'
                          }`}
                          style={{
                            backgroundColor: isAssigned ? `${cat.color}22` : `${cat.color}10`,
                            color: cat.color,
                            borderColor: `${cat.color}40`
                          }}
                        >
                          {isAssigned && <Check className="w-2.5 h-2.5" />}
                          <span>{cat.name.replace(/\s*\([^)]*\)/, '')}</span>
                        </button>
                      );
                    })}
                    <button
                      type="button"
                      onClick={(e) => { e.stopPropagation(); setIsCategoryMenuOpen(false); }}
                      className="ms-auto px-2 py-0.5 text-[11px] font-bold text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
                    >
                      סגור
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {/* Active Reminder Bar */}
        {prompt.reminder && (
          <div
            onClick={(e) => { e.stopPropagation(); onSetReminder(prompt); }}
            className={`mb-2.5 px-2.5 py-1.5 rounded-xl text-[11px] font-semibold flex items-center justify-between gap-1.5 border transition-colors ${
              prompt.reminder.isCompleted
                ? 'bg-emerald-50 border-emerald-200 text-emerald-700 dark:bg-emerald-950/35 dark:border-emerald-800 dark:text-emerald-300'
                : new Date(prompt.reminder.dateTime) < new Date()
                  ? 'bg-rose-50 border-rose-200 text-rose-700 dark:bg-rose-950/35 dark:border-rose-800 dark:text-rose-300'
                  : 'bg-amber-50 border-amber-200 text-amber-800 dark:bg-amber-950/35 dark:border-amber-800 dark:text-amber-300'
            }`}
            title="לחץ לעריכה או סיום התזכורת"
          >
            <div className="flex items-center gap-1.5 truncate">
              <Clock className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate tabular-nums">
                {prompt.reminder.isCompleted
                  ? 'תזכורת הושלמה ✓'
                  : new Date(prompt.reminder.dateTime) < new Date()
                    ? `באיחור: ${new Date(prompt.reminder.dateTime).toLocaleDateString('he-IL')} ${new Date(prompt.reminder.dateTime).toLocaleTimeString('he-IL', { hour: '2-digit', minute: '2-digit' })}`
                    : `תזכורת: ${new Date(prompt.reminder.dateTime).toLocaleDateString('he-IL')} ${new Date(prompt.reminder.dateTime).toLocaleTimeString('he-IL', { hour: '2-digit', minute: '2-digit' })}`}
              </span>
            </div>
            {prompt.reminder.priority === 'urgent' && (
              <span className="shrink-0 text-[10px] font-black text-rose-700 dark:text-rose-300">
                דחוף
              </span>
            )}
          </div>
        )}

        {/* Card Footer: Tags & Quiet Unboxed Metrics */}
        <div className="flex items-center justify-between gap-2 pt-2.5 border-t border-slate-100 dark:border-white/5 text-[11px] text-slate-400">
          <div className="flex items-center gap-1.5 flex-wrap flex-1 min-w-0">
            {prompt.tags?.slice(0, 3).map(tName => {
              const tColor = getTagColor(tName);
              return (
                <div key={tName} className="inline-flex items-center gap-0.5 group/tag">
                  <span
                    className={`px-2 py-0.5 rounded-md text-[10px] font-semibold transition-colors inline-flex items-center gap-1 border ${tColor.bg} ${tColor.text} ${tColor.border}`}
                  >
                    <button
                      type="button"
                      onClick={(e) => { e.stopPropagation(); onTagFilter(tName); }}
                      className="inline-flex items-center gap-1 hover:underline"
                      title={`סנן לפי תגית #${tName}`}
                    >
                      <span>#{tName}</span>
                    </button>
                    {!prompt.isReadOnly && (
                      <button
                        type="button"
                        onClick={(e) => handleQuickRemoveTag(tName, e)}
                        className="hidden sm:inline-flex opacity-50 hover:opacity-100 transition-opacity"
                        title={`הסר תגית #${tName}`}
                      >
                        <X className="w-2.5 h-2.5" />
                      </button>
                    )}
                  </span>
                  <button
                    type="button"
                    onClick={(e) => { e.stopPropagation(); onTagColorPicker(tName); }}
                    className="p-0.5 opacity-0 group-hover/tag:opacity-100 transition-opacity text-slate-400 hover:text-indigo-600 dark:hover:text-indigo-400 hidden sm:inline-flex"
                    title="בחר צבע אישי לתגית"
                  >
                    <Palette className="w-3 h-3" />
                  </button>
                </div>
              );
            })}
            {prompt.tags && prompt.tags.length > 3 && (
              <span className="text-[10px] text-slate-400 tabular-nums">+{prompt.tags.length - 3}</span>
            )}

            {/* Inline Quick-Add Tag Label (Desktop — mobile edits tags in full prompt view) */}
            {!prompt.isReadOnly && (
              isAddingTag ? (
                <div
                  onClick={(e) => e.stopPropagation()}
                  className="inline-flex flex-col gap-1 bg-slate-50 dark:bg-white/5 border border-indigo-300 dark:border-indigo-700 rounded-lg p-1.5 w-full max-w-[210px]"
                >
                  <div className="flex items-center gap-1">
                    <input
                      type="text"
                      value={newTagInput}
                      onChange={(e) => setNewTagInput(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          handleQuickAddTag(newTagInput);
                        } else if (e.key === 'Escape') {
                          setIsAddingTag(false);
                          setNewTagInput('');
                        }
                      }}
                      placeholder="שם תגית..."
                      autoFocus
                      className="flex-1 min-w-0 bg-white dark:bg-[#111] text-[11px] text-slate-800 dark:text-slate-100 px-2 py-0.5 rounded border border-slate-200 dark:border-white/10 outline-none focus:ring-1 focus:ring-indigo-500"
                    />
                    <button
                      type="button"
                      onClick={() => handleQuickAddTag(newTagInput)}
                      className="px-1.5 py-0.5 rounded bg-indigo-600 text-white text-[10px] font-bold hover:bg-indigo-700"
                    >
                      הוסף
                    </button>
                    <button
                      type="button"
                      onClick={() => { setIsAddingTag(false); setNewTagInput(''); }}
                      className="p-0.5 text-slate-400 hover:text-slate-600"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </div>
                  {suggestedTags.length > 0 && (
                    <div className="flex items-center gap-1 flex-wrap pt-0.5">
                      {suggestedTags.map(st => (
                        <button
                          key={st}
                          type="button"
                          onClick={() => handleQuickAddTag(st)}
                          className="text-[10px] px-1.5 py-0.5 rounded bg-white dark:bg-white/10 text-slate-600 dark:text-slate-300 hover:bg-indigo-50 hover:text-indigo-600 border border-slate-200/70 dark:border-white/10 font-semibold"
                        >
                          +#{st}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              ) : (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setIsAddingTag(true);
                    setIsCategoryMenuOpen(false);
                  }}
                  className="hidden sm:inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-md text-[10px] font-semibold text-slate-400 hover:text-indigo-600 dark:hover:text-indigo-400 hover:bg-slate-100 dark:hover:bg-white/5 transition-colors"
                  title="הוסף תגית חדשה לפרומפט"
                >
                  <Plus className="w-2.5 h-2.5" />
                  <TagIcon className="w-2.5 h-2.5" />
                </button>
              )
            )}
          </div>

          {/* Unboxed Quiet Metrics (Mobile shows calm word count + Diff shortcut; desktop shows full telemetry) */}
          <div className="flex items-center gap-2 shrink-0 text-[11px] tabular-nums text-slate-400">
            <span className="hidden sm:inline-flex items-center gap-2">
              <PromptTrendIndicator prompt={prompt} />
              <span className="text-slate-300 dark:text-slate-700" aria-hidden="true">·</span>
              <ComplexityScoreBadge
                content={prompt.content}
                title={prompt.title}
                variables={prompt.variables}
                variant="compact"
              />
              <span
                className="inline-flex items-center gap-1 font-semibold"
                title={`רמת קריאות: ${readability.score}/100 (${readabilityStyle.label})`}
              >
                <span className={`w-1.5 h-1.5 rounded-full ${readabilityStyle.dot}`} />
                <span className="text-slate-600 dark:text-slate-300">{readability.score}</span>
              </span>
              <span className="text-slate-300 dark:text-slate-700" aria-hidden="true">·</span>
            </span>
            <span>
              {wordCount} {t('card.words')}
            </span>
            {versionHistory.length > 0 && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setIsDiffOpen(prev => !prev);
                }}
                aria-expanded={isDiffOpen}
                title="השוואת גרסאות חזותית (Diff)"
                className={`min-h-[32px] sm:min-h-[28px] inline-flex items-center gap-1 px-2 py-0.5 rounded-lg text-[11px] font-bold transition-colors whitespace-nowrap ${
                  isDiffOpen
                    ? 'bg-blue-600 text-white'
                    : 'bg-blue-50 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300 hover:bg-blue-100 dark:hover:bg-blue-900/50'
                }`}
              >
                <GitCompare className="w-3 h-3 shrink-0" />
                <span>Diff</span>
                <span className="opacity-80 tabular-nums">({versionHistory.length})</span>
              </button>
            )}
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setIsMetadataExpanded(prev => !prev);
              }}
              aria-expanded={isMetadataExpanded}
              aria-label={isMetadataExpanded ? 'הסתר מטא-דאטה מפורט' : 'הצג מטא-דאטה מפורט'}
              title={isMetadataExpanded ? 'הסתר פרטים נוספים' : 'הצג מטא-דאטה מפורט'}
              className={`hidden sm:inline-flex min-w-[28px] min-h-[28px] items-center justify-center rounded-lg transition-colors ${
                isMetadataExpanded
                  ? 'bg-indigo-100 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-300'
                  : 'text-slate-400 hover:text-indigo-600 hover:bg-slate-100 dark:hover:bg-white/10'
              }`}
            >
              <ChevronDown className={`w-3.5 h-3.5 transition-transform duration-200 ${isMetadataExpanded ? 'rotate-180' : ''}`} />
            </button>
          </div>
        </div>

        {/* Inline Visual Version Diff Viewer Drawer */}
        <AnimatePresence initial={false}>
          {isDiffOpen && (
            <motion.div
              key="inline-version-diff-drawer"
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 'auto' }}
              exit={{ opacity: 0, height: 0 }}
              transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
              onClick={(e) => e.stopPropagation()}
              className="overflow-hidden"
            >
              <div className="mt-3 pt-3 border-t border-slate-200/80 dark:border-white/10 space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 text-xs font-bold text-slate-800 dark:text-slate-100">
                    <GitCompare className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400 shrink-0" />
                    <span>השוואת גרסאות (Diff)</span>
                  </div>

                  <div className="flex items-center gap-1.5 flex-wrap">
                    {versionHistory.length > 0 && (
                      <select
                        value={Math.min(selectedDiffHistoryIdx, versionHistory.length - 1)}
                        onChange={(e) => setSelectedDiffHistoryIdx(Number(e.target.value))}
                        aria-label="בחר גרסה קודמת להשוואה"
                        className="min-h-[30px] max-w-[200px] px-2 py-1 rounded-lg bg-slate-100 dark:bg-white/10 border border-slate-200 dark:border-white/15 text-[11px] font-semibold text-slate-700 dark:text-slate-200 outline-none focus:ring-2 focus:ring-blue-500/40"
                      >
                        {versionHistory.map((ver, i) => {
                          const vNum = ver.version ?? versionHistory.length - i;
                          const dateStr = ver.updatedAt
                            ? new Date(ver.updatedAt).toLocaleDateString('he-IL')
                            : '';
                          return (
                            <option key={ver.versionId || `${ver.updatedAt}-${i}`} value={i}>
                              {ver.versionName ? `${ver.versionName} (v${vNum})` : `גרסה v${vNum}`}
                              {dateStr ? ` · ${dateStr}` : ''}
                            </option>
                          );
                        })}
                      </select>
                    )}

                    {onOpenVersionDiff && versionHistory.length > 0 && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onOpenVersionDiff(prompt);
                        }}
                        className="min-h-[30px] inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-white/10 transition-colors"
                        title="פתח השוואה במסך מלא"
                      >
                        <ExternalLink className="w-3 h-3" />
                        <span className="hidden sm:inline">מסך מלא</span>
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setIsDiffOpen(false);
                      }}
                      className="p-1 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 rounded-lg"
                      title="סגור השוואת גרסאות"
                      aria-label="סגור השוואת גרסאות"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                {activeDiffVersion ? (
                  <>
                    {activeDiffVersion.changeNote && (
                      <p className="text-[11px] text-slate-500 dark:text-slate-400">
                        הערת גרסה: {activeDiffVersion.changeNote}
                      </p>
                    )}
                    <DiffViewer
                      oldText={activeDiffVersion.content || ''}
                      newText={prompt.content || ''}
                      oldLabel={
                        activeDiffVersion.versionName ||
                        `גרסה v${activeDiffVersion.version ?? versionHistory.length - selectedDiffHistoryIdx}`
                      }
                      newLabel={prompt.currentVersionName || 'גרסה נוכחית'}
                      isCode={prompt.type === 'code'}
                      compact
                    />
                    {!prompt.isReadOnly && (
                      <div className="flex items-center justify-end gap-2 pt-0.5">
                        <button
                          type="button"
                          onClick={handleRestoreVersionFromCard}
                          className="min-h-[34px] inline-flex items-center gap-1.5 px-3 py-1 rounded-xl bg-slate-900 dark:bg-white text-white dark:text-slate-900 hover:opacity-90 text-[11px] font-bold transition-opacity"
                        >
                          <RotateCcw className="w-3.5 h-3.5" />
                          <span>שחזר גרסה זו</span>
                        </button>
                      </div>
                    )}
                  </>
                ) : (
                  <div className="p-3 rounded-xl bg-slate-50 dark:bg-white/[0.03] border border-slate-200/80 dark:border-white/10 text-xs text-slate-500 dark:text-slate-400">
                    עדיין אין גרסאות קודמות לפרומפט זה. ברגע שתערוך ותשמור שינויים בתוכן הפרומפט, ההשוואה החזותית (Diff) תופיע כאן אוטומטית.
                  </div>
                )}
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Expandable Deeper Metadata Accordion */}
        <AnimatePresence initial={false}>
          {isMetadataExpanded && (
            <motion.div
              key="deep-metadata-accordion"
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 'auto' }}
              exit={{ opacity: 0, height: 0 }}
              transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
              onClick={(e) => e.stopPropagation()}
              className="overflow-hidden"
            >
              <div className="mt-3 pt-3 border-t border-slate-200/80 dark:border-white/10 space-y-3 text-xs">
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-white/[0.03] border border-slate-200/70 dark:border-white/5">
                    <div className="text-[10px] font-bold text-slate-400 flex items-center gap-1 mb-0.5">
                      {prompt.type === 'image' ? <ImageIcon className="w-3 h-3 text-purple-500" /> : prompt.type === 'code' ? <Code2 className="w-3 h-3 text-emerald-500" /> : <FileText className="w-3 h-3 text-blue-500" />}
                      <span>סוג ופלטפורמה</span>
                    </div>
                    <div className="font-bold text-slate-800 dark:text-slate-200 truncate">
                      {prompt.type === 'image' ? 'תמונה AI' : prompt.type === 'code' ? 'קוד' : 'טקסט / LLM'} · {prompt.platform || 'כללי'}
                    </div>
                  </div>

                  <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-white/[0.03] border border-slate-200/70 dark:border-white/5">
                    <div className="text-[10px] font-bold text-slate-400 flex items-center gap-1 mb-0.5">
                      <BarChart3 className="w-3 h-3 text-indigo-500" />
                      <span>שימושים וגרסאות</span>
                    </div>
                    <div className="font-bold text-slate-800 dark:text-slate-200 tabular-nums">
                      {prompt.useCount || 0} שימושים · {Math.max(1, prompt.history?.length || 1)} גרסאות
                    </div>
                  </div>

                  <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-white/[0.03] border border-slate-200/70 dark:border-white/5">
                    <div className="text-[10px] font-bold text-slate-400 flex items-center gap-1 mb-0.5">
                      <Hash className="w-3 h-3 text-amber-500" />
                      <span>אורך וטוקנים</span>
                    </div>
                    <div className="font-bold text-slate-800 dark:text-slate-200 tabular-nums">
                      {charCount} תווים · ~{estimatedTokens} טוקנים
                    </div>
                  </div>

                  <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-white/[0.03] border border-slate-200/70 dark:border-white/5">
                    <div className="text-[10px] font-bold text-slate-400 flex items-center gap-1 mb-0.5">
                      <Calendar className="w-3 h-3 text-emerald-500" />
                      <span>נוצר בתאריך</span>
                    </div>
                    <div className="font-bold text-slate-800 dark:text-slate-200 tabular-nums">
                      {prompt.createdAt ? new Date(prompt.createdAt).toLocaleDateString('he-IL') : '—'}
                    </div>
                  </div>

                  <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-white/[0.03] border border-slate-200/70 dark:border-white/5">
                    <div className="text-[10px] font-bold text-slate-400 flex items-center gap-1 mb-0.5">
                      <Clock className="w-3 h-3 text-sky-500" />
                      <span>עדכון אחרון</span>
                    </div>
                    <div className="font-bold text-slate-800 dark:text-slate-200 tabular-nums">
                      {prompt.updatedAt ? new Date(prompt.updatedAt).toLocaleDateString('he-IL') : '—'}
                    </div>
                  </div>

                  <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-white/[0.03] border border-slate-200/70 dark:border-white/5">
                    <div className="text-[10px] font-bold text-slate-400 flex items-center gap-1 mb-0.5">
                      <FolderOpen className="w-3 h-3 text-purple-500" />
                      <span>תיקייה וקריאות</span>
                    </div>
                    <div className="font-bold text-slate-800 dark:text-slate-200 truncate">
                      {folderName || 'כללי'} · {readabilityStyle.label}
                    </div>
                  </div>
                </div>

                {(prompt.imageModel || prompt.aspectRatio || prompt.codeLanguage || prompt.codeFramework) && (
                  <div className="flex flex-wrap items-center gap-1.5">
                    {prompt.imageModel && (
                      <span className="px-2.5 py-1 rounded-lg bg-purple-50 dark:bg-purple-950/40 text-purple-700 dark:text-purple-300 text-[11px] font-bold border border-purple-200/60 dark:border-purple-800/40">
                        מודל: {prompt.imageModel}
                      </span>
                    )}
                    {prompt.aspectRatio && (
                      <span className="px-2.5 py-1 rounded-lg bg-purple-50 dark:bg-purple-950/40 text-purple-700 dark:text-purple-300 text-[11px] font-bold border border-purple-200/60 dark:border-purple-800/40">
                        יחס: {prompt.aspectRatio}
                      </span>
                    )}
                    {prompt.codeLanguage && (
                      <span className="px-2.5 py-1 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 text-[11px] font-bold border border-emerald-200/60 dark:border-emerald-800/40">
                        שפה: {prompt.codeLanguage}
                      </span>
                    )}
                    {prompt.codeFramework && (
                      <span className="px-2.5 py-1 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 text-[11px] font-bold border border-emerald-200/60 dark:border-emerald-800/40">
                        פריימוורק: {prompt.codeFramework}
                      </span>
                    )}
                  </div>
                )}

                {detectedVariables.length > 0 && (
                  <div className="space-y-1">
                    <div className="text-[10px] font-bold text-slate-400">משתנים דינמיים ({detectedVariables.length}):</div>
                    <div className="flex flex-wrap gap-1.5">
                      {detectedVariables.map(v => (
                        <span
                          key={v}
                          className="px-2 py-0.5 rounded-md bg-indigo-50 dark:bg-indigo-950/40 text-indigo-700 dark:text-indigo-300 border border-indigo-200/70 dark:border-indigo-800/50 font-mono text-[11px]"
                        >
                          {`{{${v}}}`}
                        </span>
                      ))}
                    </div>
                  </div>
                )}

                {prompt.tags && prompt.tags.length > 3 && (
                  <div className="space-y-1">
                    <div className="text-[10px] font-bold text-slate-400">כל התגיות ({prompt.tags.length}):</div>
                    <div className="flex flex-wrap gap-1.5">
                      {prompt.tags.map(tName => {
                        const tColor = getTagColor(tName);
                        return (
                          <button
                            key={tName}
                            type="button"
                            onClick={() => onTagFilter(tName)}
                            className={`px-2 py-0.5 rounded-md text-[11px] font-semibold border ${tColor.bg} ${tColor.text} ${tColor.border}`}
                          >
                            #{tName}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                {onOpenFocusMode && (
                  <div className="flex justify-end pt-1">
                    <button
                      type="button"
                      onClick={() => onOpenFocusMode()}
                      className="min-h-[36px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-indigo-50 dark:bg-indigo-950/40 hover:bg-indigo-100 dark:hover:bg-indigo-900/50 text-indigo-700 dark:text-indigo-300 text-[11px] font-bold transition-colors"
                    >
                      <Maximize2 className="w-3.5 h-3.5" />
                      <span>פתח במצב קריאה מלא</span>
                    </button>
                  </div>
                )}
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </motion.div>
    </div>
  );
};
