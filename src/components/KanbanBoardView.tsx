import React, { useEffect, useMemo, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  Plus,
  Copy,
  Check,
  Star,
  Link2,
  GitCompare,
  FolderOpen,
  Kanban as KanbanIcon,
  Loader2,
  GripVertical,
  ArrowLeftRight,
  Pencil,
  Trash2,
  X,
  Columns3,
} from 'lucide-react';
import {
  collection,
  deleteDoc,
  doc,
  limit,
  onSnapshot,
  orderBy,
  query,
  setDoc,
  updateDoc,
} from 'firebase/firestore';
import {
  Prompt,
  Folder,
  Category,
  PromptWorkflowStatus,
  CustomKanbanColumn,
} from '../types';
import { db, handleFirestoreError, OperationType } from '../firebase';
import { copyTextToClipboard } from '../utils/clipboard';
import { createQuickShortShareLink } from '../utils/shareService';

export type KanbanGroupBy = 'status' | 'folder';

const CUSTOM_COLUMNS_STORAGE_KEY = 'promptvault_custom_kanban_columns_v1';

interface KanbanColumnColorPreset {
  id: string;
  label: string;
  hex: string;
  dotClass: string;
  headerBgClass: string;
  swatchClass: string;
}

const COLUMN_COLOR_PRESETS: KanbanColumnColorPreset[] = [
  {
    id: 'indigo',
    label: 'אינדיגו',
    hex: '#4f46e5',
    dotClass: 'bg-indigo-500',
    headerBgClass: 'bg-indigo-50/75 dark:bg-indigo-950/25',
    swatchClass: 'bg-indigo-500',
  },
  {
    id: 'emerald',
    label: 'אמרלד',
    hex: '#10b981',
    dotClass: 'bg-emerald-500',
    headerBgClass: 'bg-emerald-50/75 dark:bg-emerald-950/25',
    swatchClass: 'bg-emerald-500',
  },
  {
    id: 'amber',
    label: 'ענבר',
    hex: '#f59e0b',
    dotClass: 'bg-amber-500',
    headerBgClass: 'bg-amber-50/75 dark:bg-amber-950/25',
    swatchClass: 'bg-amber-500',
  },
  {
    id: 'rose',
    label: 'ורוד-אדום',
    hex: '#f43f5e',
    dotClass: 'bg-rose-500',
    headerBgClass: 'bg-rose-50/75 dark:bg-rose-950/25',
    swatchClass: 'bg-rose-500',
  },
  {
    id: 'cyan',
    label: 'טורקיז',
    hex: '#06b6d4',
    dotClass: 'bg-cyan-500',
    headerBgClass: 'bg-cyan-50/75 dark:bg-cyan-950/25',
    swatchClass: 'bg-cyan-500',
  },
  {
    id: 'violet',
    label: 'סגול',
    hex: '#8b5cf6',
    dotClass: 'bg-violet-500',
    headerBgClass: 'bg-violet-50/75 dark:bg-violet-950/25',
    swatchClass: 'bg-violet-500',
  },
];

function getColorPreset(colorKey?: string): KanbanColumnColorPreset {
  return (
    COLUMN_COLOR_PRESETS.find((c) => c.id === colorKey || c.hex === colorKey) ||
    COLUMN_COLOR_PRESETS[0]
  );
}

interface KanbanColumnDef {
  id: string;
  label: string;
  description: string;
  accentDotClass: string;
  headerBgClass: string;
  isCustom?: boolean;
  customRecord?: CustomKanbanColumn;
}

const DEFAULT_STATUS_COLUMNS: KanbanColumnDef[] = [
  {
    id: 'draft',
    label: 'טיוטה',
    description: 'רעיונות ופרומפטים בתחילת עבודה',
    accentDotClass: 'bg-slate-400',
    headerBgClass: 'bg-slate-100/80 dark:bg-white/[0.04]',
  },
  {
    id: 'in_review',
    label: 'בבדיקה ועריכה',
    description: 'פרומפטים בשיפור או השוואת גרסאות',
    accentDotClass: 'bg-amber-500',
    headerBgClass: 'bg-amber-50/70 dark:bg-amber-950/20',
  },
  {
    id: 'ready',
    label: 'מוכן לשימוש',
    description: 'פרומפטים מאומתים ושימושיים',
    accentDotClass: 'bg-emerald-500',
    headerBgClass: 'bg-emerald-50/70 dark:bg-emerald-950/20',
  },
  {
    id: 'archived',
    label: 'ארכיון',
    description: 'פרומפטים שמורים לעיון עתידי',
    accentDotClass: 'bg-indigo-400',
    headerBgClass: 'bg-indigo-50/60 dark:bg-indigo-950/20',
  },
];

function loadCachedCustomColumns(): CustomKanbanColumn[] {
  try {
    const raw = localStorage.getItem(CUSTOM_COLUMNS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter(
        (c): c is CustomKanbanColumn =>
          Boolean(c && typeof c.id === 'string' && typeof c.label === 'string')
      )
      .sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
  } catch {
    return [];
  }
}

function saveCachedCustomColumns(cols: CustomKanbanColumn[]): void {
  try {
    localStorage.setItem(CUSTOM_COLUMNS_STORAGE_KEY, JSON.stringify(cols));
  } catch {
    // ignore quota errors
  }
}

export function resolvePromptWorkflowStatus(
  prompt: Prompt,
  customColumnIds?: Set<string>
): PromptWorkflowStatus {
  if (
    prompt.status === 'draft' ||
    prompt.status === 'in_review' ||
    prompt.status === 'ready' ||
    prompt.status === 'archived' ||
    (typeof prompt.status === 'string' && customColumnIds?.has(prompt.status))
  ) {
    return prompt.status;
  }
  if (prompt.folder === 'archive') return 'archived';
  if ((prompt.useCount || 0) >= 3 || prompt.favorite || prompt.isPublic) return 'ready';
  if (Array.isArray(prompt.history) && prompt.history.length > 0) return 'in_review';
  return 'draft';
}

interface KanbanBoardViewProps {
  prompts: Prompt[];
  folders: Folder[];
  categories: Category[];
  userId?: string | null;
  selectedPromptId: string | null;
  copiedCardId: string | null;
  onSelectPrompt: (id: string) => void;
  onCopy: (text: string, id: string) => void;
  onToggleFavorite: (id: string, e: React.MouseEvent) => void;
  onMovePromptStatus: (
    prompt: Prompt,
    nextStatus: PromptWorkflowStatus,
    targetLabel?: string
  ) => void;
  onMovePromptFolder: (prompt: Prompt, nextFolderId: string) => void;
  onCreatePromptInColumn: (defaults: { status?: PromptWorkflowStatus; folder?: string }) => void;
  onCreateFolderColumn?: (name: string, color: string) => Promise<void> | void;
  onOpenVersionDiff?: (prompt: Prompt) => void;
  onShowToast?: (msg: string, type: 'success' | 'info' | 'error') => void;
}

export const KanbanBoardView: React.FC<KanbanBoardViewProps> = ({
  prompts,
  folders,
  categories,
  userId,
  selectedPromptId,
  copiedCardId,
  onSelectPrompt,
  onCopy,
  onToggleFavorite,
  onMovePromptStatus,
  onMovePromptFolder,
  onCreatePromptInColumn,
  onCreateFolderColumn,
  onOpenVersionDiff,
  onShowToast,
}) => {
  const [groupBy, setGroupBy] = useState<KanbanGroupBy>(() => {
    try {
      const saved = localStorage.getItem('promptvault_kanban_groupby');
      return saved === 'folder' ? 'folder' : 'status';
    } catch {
      return 'status';
    }
  });

  const [customColumns, setCustomColumns] = useState<CustomKanbanColumn[]>(loadCachedCustomColumns);
  const [isColumnModalOpen, setIsColumnModalOpen] = useState(false);
  const [editingColumn, setEditingColumn] = useState<CustomKanbanColumn | null>(null);
  const [columnLabelDraft, setColumnLabelDraft] = useState('');
  const [columnDescDraft, setColumnDescDraft] = useState('');
  const [columnColorDraft, setColumnColorDraft] = useState<string>(COLUMN_COLOR_PRESETS[0].id);
  const [isSavingColumn, setIsSavingColumn] = useState(false);
  const [confirmDeleteColId, setConfirmDeleteColId] = useState<string | null>(null);

  const [draggingId, setDraggingId] = useState<string | null>(null);
  const [dragOverColumnId, setDragOverColumnId] = useState<string | null>(null);
  const [sharingPromptId, setSharingPromptId] = useState<string | null>(null);
  const [sharedCopiedId, setSharedCopiedId] = useState<string | null>(null);

  // Real-time Firestore subscription for user's custom Kanban columns (bounded to 50)
  useEffect(() => {
    if (!userId) return;
    const colPath = `users/${userId}/kanban_columns`;
    const q = query(
      collection(db, colPath),
      orderBy('order', 'asc'),
      limit(50)
    );
    const unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        const fetched: CustomKanbanColumn[] = snapshot.docs.map((d) => {
          const data = d.data() as Partial<CustomKanbanColumn>;
          return {
            id: d.id,
            label: String(data.label || 'עמודה מותאמת'),
            description: data.description ? String(data.description) : '',
            color: String(data.color || 'indigo'),
            order: typeof data.order === 'number' ? data.order : 10,
            createdAt: String(data.createdAt || new Date().toISOString()),
            updatedAt: String(data.updatedAt || new Date().toISOString()),
          };
        });
        setCustomColumns(fetched);
        saveCachedCustomColumns(fetched);
      },
      (error) => {
        handleFirestoreError(error, OperationType.LIST, colPath);
      }
    );
    return unsubscribe;
  }, [userId]);

  const customColumnIds = useMemo(
    () => new Set(customColumns.map((c) => c.id)),
    [customColumns]
  );

  const handleGroupByChange = (mode: KanbanGroupBy) => {
    setGroupBy(mode);
    setConfirmDeleteColId(null);
    try {
      localStorage.setItem('promptvault_kanban_groupby', mode);
    } catch {
      // ignore storage errors
    }
  };

  const openCreateColumnModal = () => {
    setEditingColumn(null);
    setColumnLabelDraft('');
    setColumnDescDraft('');
    setColumnColorDraft(
      COLUMN_COLOR_PRESETS[customColumns.length % COLUMN_COLOR_PRESETS.length].id
    );
    setIsColumnModalOpen(true);
  };

  const openEditColumnModal = (col: CustomKanbanColumn) => {
    setEditingColumn(col);
    setColumnLabelDraft(col.label);
    setColumnDescDraft(col.description || '');
    setColumnColorDraft(getColorPreset(col.color).id);
    setIsColumnModalOpen(true);
  };

  const handleSaveColumn = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedLabel = columnLabelDraft.trim().slice(0, 60);
    const trimmedDesc = columnDescDraft.trim().slice(0, 200);
    if (!trimmedLabel || isSavingColumn) return;

    setIsSavingColumn(true);
    try {
      // If in folder grouping mode and creating a new column, create a persisted folder column
      if (groupBy === 'folder' && !editingColumn && onCreateFolderColumn) {
        const preset = getColorPreset(columnColorDraft);
        await onCreateFolderColumn(trimmedLabel, preset.hex);
        setIsColumnModalOpen(false);
        onShowToast?.(`נוצרה עמודת תיקייה חדשה "${trimmedLabel}"`, 'success');
        return;
      }

      const nowIso = new Date().toISOString();

      if (editingColumn) {
        const updatedRecord: CustomKanbanColumn = {
          ...editingColumn,
          label: trimmedLabel,
          description: trimmedDesc,
          color: columnColorDraft,
          updatedAt: nowIso,
        };
        const nextList = customColumns.map((c) =>
          c.id === editingColumn.id ? updatedRecord : c
        );
        setCustomColumns(nextList);
        saveCachedCustomColumns(nextList);

        if (userId) {
          const docPath = `users/${userId}/kanban_columns/${editingColumn.id}`;
          try {
            await updateDoc(doc(db, 'users', userId, 'kanban_columns', editingColumn.id), {
              label: trimmedLabel,
              description: trimmedDesc,
              color: columnColorDraft,
              updatedAt: nowIso,
            });
          } catch (err) {
            handleFirestoreError(err, OperationType.UPDATE, docPath);
          }
        }
        onShowToast?.(`העמודה "${trimmedLabel}" עודכנה`, 'success');
      } else {
        const nextOrder =
          customColumns.length > 0
            ? Math.max(...customColumns.map((c) => c.order || 0)) + 1
            : 10;
        const newId = `col_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
        const newColumn: CustomKanbanColumn = {
          id: newId,
          label: trimmedLabel,
          description: trimmedDesc || 'עמודה מותאמת אישית',
          color: columnColorDraft,
          order: nextOrder,
          createdAt: nowIso,
          updatedAt: nowIso,
        };

        const nextList = [...customColumns, newColumn];
        setCustomColumns(nextList);
        saveCachedCustomColumns(nextList);

        if (userId) {
          const docPath = `users/${userId}/kanban_columns/${newId}`;
          try {
            await setDoc(doc(db, 'users', userId, 'kanban_columns', newId), newColumn);
          } catch (err) {
            handleFirestoreError(err, OperationType.CREATE, docPath);
          }
        }
        onShowToast?.(
          userId
            ? `נוצרה עמודה חדשה "${trimmedLabel}" ונשמרה בענן`
            : `נוצרה עמודה חדשה "${trimmedLabel}"`,
          'success'
        );
      }

      setIsColumnModalOpen(false);
    } catch {
      onShowToast?.('שגיאה בשמירת העמודה, נסה שוב', 'error');
    } finally {
      setIsSavingColumn(false);
    }
  };

  const handleDeleteCustomColumn = async (col: CustomKanbanColumn) => {
    setConfirmDeleteColId(null);

    // Move any prompts currently in this custom column back to 'draft' so none are orphaned
    const affectedPrompts = prompts.filter(
      (p) => resolvePromptWorkflowStatus(p, customColumnIds) === col.id
    );
    affectedPrompts.forEach((p) => {
      onMovePromptStatus(p, 'draft', 'טיוטה');
    });

    const nextList = customColumns.filter((c) => c.id !== col.id);
    setCustomColumns(nextList);
    saveCachedCustomColumns(nextList);

    if (userId) {
      const docPath = `users/${userId}/kanban_columns/${col.id}`;
      try {
        await deleteDoc(doc(db, 'users', userId, 'kanban_columns', col.id));
      } catch (err) {
        handleFirestoreError(err, OperationType.DELETE, docPath);
      }
    }

    onShowToast?.(
      affectedPrompts.length > 0
        ? `העמודה "${col.label}" נמחקה ו-${affectedPrompts.length} פרומפטים הועברו ל"טיוטה"`
        : `העמודה "${col.label}" נמחקה`,
      'info'
    );
  };

  const columns = useMemo<KanbanColumnDef[]>(() => {
    if (groupBy === 'status') {
      const mappedCustom: KanbanColumnDef[] = customColumns.map((c) => {
        const preset = getColorPreset(c.color);
        return {
          id: c.id,
          label: c.label,
          description: c.description || 'עמודה מותאמת אישית',
          accentDotClass: preset.dotClass,
          headerBgClass: preset.headerBgClass,
          isCustom: true,
          customRecord: c,
        };
      });
      return [...DEFAULT_STATUS_COLUMNS, ...mappedCustom];
    }

    const folderCols: KanbanColumnDef[] = folders.map((f, index) => {
      const dotPalette = [
        'bg-blue-500',
        'bg-indigo-500',
        'bg-emerald-500',
        'bg-amber-500',
        'bg-purple-500',
        'bg-rose-500',
      ];
      return {
        id: f.id,
        label: f.name,
        description: `תיקייה · ${f.name}`,
        accentDotClass: dotPalette[index % dotPalette.length],
        headerBgClass: 'bg-slate-100/80 dark:bg-white/[0.04]',
      };
    });

    const knownIds = new Set(folderCols.map((c) => c.id));
    const hasUnassigned = prompts.some((p) => !p.folder || !knownIds.has(p.folder));
    if (hasUnassigned || folderCols.length === 0) {
      folderCols.push({
        id: '__unassigned__',
        label: 'ללא תיקייה',
        description: 'פרומפטים כלליים ללא שיוך',
        accentDotClass: 'bg-slate-400',
        headerBgClass: 'bg-slate-100/80 dark:bg-white/[0.04]',
      });
    }

    return folderCols;
  }, [groupBy, customColumns, folders, prompts]);

  const groupedPrompts = useMemo(() => {
    const map = new Map<string, Prompt[]>();
    columns.forEach((col) => map.set(col.id, []));

    const knownFolderIds = new Set(folders.map((f) => f.id));

    prompts.forEach((prompt) => {
      if (groupBy === 'status') {
        const statusKey = resolvePromptWorkflowStatus(prompt, customColumnIds);
        const list = map.get(statusKey) || [];
        list.push(prompt);
        map.set(statusKey, list);
      } else {
        const folderKey =
          prompt.folder && knownFolderIds.has(prompt.folder) ? prompt.folder : '__unassigned__';
        const list = map.get(folderKey) || [];
        list.push(prompt);
        map.set(folderKey, list);
      }
    });

    return map;
  }, [prompts, columns, groupBy, folders, customColumnIds]);

  const handleDropOnColumn = (e: React.DragEvent, targetColId: string) => {
    e.preventDefault();
    const promptId = e.dataTransfer.getData('text/plain') || draggingId;
    setDragOverColumnId(null);
    setDraggingId(null);
    if (!promptId) return;

    const targetPrompt = prompts.find((p) => p.id === promptId);
    if (!targetPrompt) return;

    const targetCol = columns.find((c) => c.id === targetColId);

    if (groupBy === 'status') {
      const nextStatus = targetColId as PromptWorkflowStatus;
      if (resolvePromptWorkflowStatus(targetPrompt, customColumnIds) === nextStatus) return;
      onMovePromptStatus(targetPrompt, nextStatus, targetCol?.label);
    } else {
      const nextFolder = targetColId === '__unassigned__' ? '' : targetColId;
      if ((targetPrompt.folder || '') === nextFolder) return;
      onMovePromptFolder(targetPrompt, nextFolder);
    }
  };

  const handleQuickShareFromCard = async (prompt: Prompt, e: React.MouseEvent) => {
    e.stopPropagation();
    if (sharingPromptId) return;
    setSharingPromptId(prompt.id);
    try {
      const { shortUrl } = await createQuickShortShareLink(prompt);
      const ok = await copyTextToClipboard(shortUrl);
      if (ok) {
        setSharedCopiedId(prompt.id);
        setTimeout(() => setSharedCopiedId((curr) => (curr === prompt.id ? null : curr)), 2200);
        onShowToast?.('קישור ציבורי מקוצר נוצר והועתק ללוח!', 'success');
      } else {
        onShowToast?.(`קישור ציבורי מקוצר: ${shortUrl}`, 'info');
      }
    } catch {
      onShowToast?.('שגיאה ביצירת קישור מקוצר', 'error');
    } finally {
      setSharingPromptId(null);
    }
  };

  return (
    <div className="flex flex-col gap-4 min-h-0">
      {/* Kanban Mode Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 px-1">
        <div className="flex items-center gap-2.5 text-xs text-slate-500 dark:text-slate-400">
          <KanbanIcon className="w-4 h-4 text-blue-600 dark:text-blue-400 shrink-0" />
          <span className="font-bold text-slate-800 dark:text-slate-100">לוח קנבן</span>
          <span aria-hidden="true">·</span>
          <span className="tabular-nums">{prompts.length} פרומפטים</span>
          <span aria-hidden="true">·</span>
          <span className="tabular-nums">{columns.length} עמודות</span>
        </div>

        <div className="flex items-center gap-2 flex-wrap w-full sm:w-auto">
          {/* Create Custom Column Action */}
          <button
            type="button"
            onClick={openCreateColumnModal}
            className="min-h-[44px] sm:min-h-[40px] px-3.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold inline-flex items-center gap-1.5 shadow-xs transition-colors whitespace-nowrap shrink-0 active:scale-95"
          >
            <Plus className="w-4 h-4" />
            <span>{groupBy === 'status' ? 'עמודה חדשה' : 'עמודת תיקייה חדשה'}</span>
          </button>

          {/* Group By Segmented Control (Status vs Folders) */}
          <div
            className="inline-flex items-center p-1 rounded-xl bg-slate-200/70 dark:bg-white/[0.06] border border-slate-200/80 dark:border-white/10"
            role="tablist"
            aria-label="ארגון לוח קנבן"
          >
            <button
              type="button"
              role="tab"
              aria-selected={groupBy === 'status'}
              onClick={() => handleGroupByChange('status')}
              className={`min-h-[40px] sm:min-h-[34px] inline-flex items-center gap-1.5 px-3 py-1 rounded-lg text-xs font-bold transition-colors whitespace-nowrap ${
                groupBy === 'status'
                  ? 'bg-white dark:bg-[#222634] text-blue-600 dark:text-blue-400 shadow-2xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <ArrowLeftRight className="w-3.5 h-3.5" />
              <span>לפי סטטוסים</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={groupBy === 'folder'}
              onClick={() => handleGroupByChange('folder')}
              className={`min-h-[40px] sm:min-h-[34px] inline-flex items-center gap-1.5 px-3 py-1 rounded-lg text-xs font-bold transition-colors whitespace-nowrap ${
                groupBy === 'folder'
                  ? 'bg-white dark:bg-[#222634] text-blue-600 dark:text-blue-400 shadow-2xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <FolderOpen className="w-3.5 h-3.5" />
              <span>לפי תיקיות</span>
            </button>
          </div>
        </div>
      </div>

      {/* Horizontally Scrollable Columns */}
      <div className="flex items-start gap-3 sm:gap-4 overflow-x-auto pb-4 snap-x snap-mandatory scroll-strip-x touch-pan-x -mx-1 px-1">
        <AnimatePresence initial={false}>
        {columns.map((col) => {
          const items = groupedPrompts.get(col.id) || [];
          const isDropActive = dragOverColumnId === col.id;
          const isConfirmingDelete = confirmDeleteColId === col.id;

          return (
            <motion.section
              key={col.id}
              layout="position"
              initial={{ opacity: 0, scale: 0.96 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.94, transition: { duration: 0.16 } }}
              transition={{ type: 'spring', stiffness: 420, damping: 34 }}
              aria-label={`עמודת ${col.label}`}
              onDragOver={(e) => {
                e.preventDefault();
                e.dataTransfer.dropEffect = 'move';
                if (dragOverColumnId !== col.id) setDragOverColumnId(col.id);
              }}
              onDragLeave={(e) => {
                if (!e.currentTarget.contains(e.relatedTarget as Node)) {
                  setDragOverColumnId((curr) => (curr === col.id ? null : curr));
                }
              }}
              onDrop={(e) => handleDropOnColumn(e, col.id)}
              className={`w-[84vw] max-w-[320px] sm:w-[320px] shrink-0 snap-start flex flex-col rounded-2xl border transition-colors ${
                isDropActive
                  ? 'bg-blue-50/70 dark:bg-blue-950/25 border-blue-400 dark:border-blue-500 ring-2 ring-blue-500/20'
                  : 'bg-slate-100/75 dark:bg-white/[0.025] border-slate-200/80 dark:border-white/10'
              }`}
            >
              {/* Column Header */}
              <div
                className={`flex items-center justify-between gap-2 px-3.5 py-3 rounded-t-2xl border-b border-slate-200/70 dark:border-white/10 ${col.headerBgClass}`}
              >
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <span className={`w-2 h-2 rounded-full shrink-0 ${col.accentDotClass}`} aria-hidden="true" />
                    <h3 className="text-sm font-bold text-slate-900 dark:text-white truncate">
                      {col.label}
                    </h3>
                    <span className="text-xs font-mono font-semibold text-slate-500 dark:text-slate-400 tabular-nums">
                      {items.length}
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate mt-0.5">
                    {col.description}
                  </p>
                </div>

                <div className="flex items-center gap-0.5 shrink-0">
                  {col.isCustom && col.customRecord && (
                    <>
                      <button
                        type="button"
                        onClick={() => openEditColumnModal(col.customRecord!)}
                        className="min-w-[32px] min-h-[32px] flex items-center justify-center rounded-xl text-slate-500 dark:text-slate-400 hover:text-indigo-600 dark:hover:text-indigo-400 hover:bg-white dark:hover:bg-white/10 transition-colors"
                        title={`ערוך עמודה "${col.label}"`}
                        aria-label={`ערוך עמודה ${col.label}`}
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setConfirmDeleteColId(isConfirmingDelete ? null : col.id)
                        }
                        className="min-w-[32px] min-h-[32px] flex items-center justify-center rounded-xl text-slate-500 dark:text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-white dark:hover:bg-white/10 transition-colors"
                        title={`מחק עמודה "${col.label}"`}
                        aria-label={`מחק עמודה ${col.label}`}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </>
                  )}

                  <button
                    type="button"
                    onClick={() =>
                      onCreatePromptInColumn(
                        groupBy === 'status'
                          ? { status: col.id as PromptWorkflowStatus }
                          : { folder: col.id === '__unassigned__' ? '' : col.id }
                      )
                    }
                    className="min-w-[34px] min-h-[34px] flex items-center justify-center rounded-xl text-slate-500 dark:text-slate-400 hover:text-blue-600 dark:hover:text-blue-400 hover:bg-white dark:hover:bg-white/10 transition-colors shrink-0"
                    title={`צור פרומפט חדש תחת ${col.label}`}
                    aria-label={`צור פרומפט חדש תחת ${col.label}`}
                  >
                    <Plus className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {/* Inline Delete Confirmation Strip for Custom Column */}
              <AnimatePresence initial={false}>
                {isConfirmingDelete && col.customRecord && (
                  <motion.div
                    initial={{ opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: 'auto' }}
                    exit={{ opacity: 0, height: 0 }}
                    className="overflow-hidden border-b border-rose-200 dark:border-rose-500/30 bg-rose-50/90 dark:bg-rose-950/30"
                  >
                    <div className="px-3.5 py-2.5 flex items-center justify-between gap-2 text-xs">
                      <span className="text-rose-700 dark:text-rose-300 font-semibold">
                        למחוק עמודה?{items.length > 0 ? ` (${items.length} יועברו לטיוטה)` : ''}
                      </span>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => handleDeleteCustomColumn(col.customRecord!)}
                          className="min-h-[30px] px-2.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white font-bold"
                        >
                          מחק
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteColId(null)}
                          className="min-h-[30px] px-2 rounded-lg bg-white dark:bg-white/10 text-slate-600 dark:text-slate-200 font-semibold"
                        >
                          ביטול
                        </button>
                      </div>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>

              {/* Column Cards */}
              <div className="p-2.5 flex flex-col gap-2.5 min-h-[140px] max-h-[calc(100vh-290px)] overflow-y-auto">
                {items.length === 0 ? (
                  <div className="py-8 px-4 text-center rounded-xl border border-dashed border-slate-300/80 dark:border-white/10 text-xs text-slate-400 dark:text-slate-500">
                    גרור פרומפט לכאן או לחץ על + להוספה
                  </div>
                ) : (
                  items.map((prompt) => {
                    const isSelected = selectedPromptId === prompt.id;
                    const isCopied = copiedCardId === prompt.id;
                    const isShareCopied = sharedCopiedId === prompt.id;
                    const isSharing = sharingPromptId === prompt.id;
                    const versionsCount = prompt.history?.length || 0;
                    const primaryCategoryName = prompt.categories?.[0]
                      ? (
                          categories.find(
                            (c) => c.id === prompt.categories?.[0] || c.name === prompt.categories?.[0]
                          )?.name || prompt.categories[0]
                        ).replace(/\s*\([^)]*\)/, '')
                      : null;

                    return (
                      <article
                        key={prompt.id}
                        draggable
                        onDragStart={(e) => {
                          e.dataTransfer.setData('text/plain', prompt.id);
                          e.dataTransfer.effectAllowed = 'move';
                          setDraggingId(prompt.id);
                        }}
                        onDragEnd={() => {
                          setDraggingId(null);
                          setDragOverColumnId(null);
                        }}
                        onClick={() => onSelectPrompt(prompt.id)}
                        className={`group p-3.5 rounded-xl bg-white dark:bg-[#161618] border transition-all duration-150 cursor-pointer select-none ${
                          isSelected
                            ? 'border-blue-500 dark:border-blue-400 ring-2 ring-blue-500/15'
                            : draggingId === prompt.id
                              ? 'opacity-50 border-blue-400 border-dashed'
                              : 'border-slate-200/85 dark:border-white/10 hover:border-slate-300 dark:hover:border-white/20 hover:shadow-md'
                        }`}
                      >
                        {/* Top Metadata Strip (Unboxed) */}
                        <div className="flex items-center justify-between gap-2 mb-1.5 text-[11px] text-slate-500 dark:text-slate-400">
                          <div className="flex items-center gap-1.5 min-w-0 truncate">
                            <GripVertical className="w-3.5 h-3.5 text-slate-300 dark:text-slate-600 shrink-0 cursor-grab" />
                            <span className="font-semibold text-slate-700 dark:text-slate-300 shrink-0">
                              {prompt.platform || 'כללי'}
                            </span>
                            {primaryCategoryName && (
                              <>
                                <span aria-hidden="true">·</span>
                                <span className="truncate">{primaryCategoryName}</span>
                              </>
                            )}
                          </div>

                          <button
                            type="button"
                            onClick={(e) => onToggleFavorite(prompt.id, e)}
                            className={`min-w-[28px] min-h-[28px] flex items-center justify-center rounded-lg transition-colors shrink-0 ${
                              prompt.favorite
                                ? 'text-amber-500'
                                : 'text-slate-300 dark:text-slate-600 hover:text-amber-500'
                            }`}
                            title={prompt.favorite ? 'הסר ממועדפים' : 'הוסף למועדפים'}
                            aria-label={prompt.favorite ? 'הסר ממועדפים' : 'הוסף למועדפים'}
                          >
                            <Star className={`w-3.5 h-3.5 ${prompt.favorite ? 'fill-amber-400' : ''}`} />
                          </button>
                        </div>

                        {/* Title & Snippet */}
                        <h4 className="font-bold text-sm text-slate-900 dark:text-white leading-snug line-clamp-2 group-hover:text-blue-600 dark:group-hover:text-blue-400 transition-colors">
                          {prompt.title}
                        </h4>
                        <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 line-clamp-2 leading-relaxed">
                          {prompt.description || prompt.content}
                        </p>

                        {/* Quiet Unboxed Tags Line */}
                        {prompt.tags && prompt.tags.length > 0 && (
                          <div className="mt-2 text-[11px] text-slate-400 dark:text-slate-500 truncate">
                            {prompt.tags.slice(0, 3).map((tag, i) => (
                              <React.Fragment key={tag}>
                                {i > 0 && <span className="mx-1" aria-hidden="true">·</span>}
                                <span>#{tag}</span>
                              </React.Fragment>
                            ))}
                            {prompt.tags.length > 3 && (
                              <span className="ms-1 tabular-nums">+{prompt.tags.length - 3}</span>
                            )}
                          </div>
                        )}

                        {/* Quick Card Controls & Mobile-Friendly Column Move Selector */}
                        <div
                          className="mt-3 pt-2.5 border-t border-slate-100 dark:border-white/[0.06] flex items-center justify-between gap-1.5"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => onCopy(prompt.content, prompt.id)}
                              className={`min-h-[32px] px-2 rounded-lg text-[11px] font-bold inline-flex items-center gap-1 transition-colors ${
                                isCopied
                                  ? 'bg-emerald-600 text-white'
                                  : 'bg-slate-100 dark:bg-white/5 text-slate-700 dark:text-slate-200 hover:bg-blue-600 hover:text-white'
                              }`}
                              title="העתק פרומפט"
                            >
                              {isCopied ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                              <span>{isCopied ? 'הועתק' : 'העתק'}</span>
                            </button>

                            <button
                              type="button"
                              disabled={isSharing}
                              onClick={(e) => handleQuickShareFromCard(prompt, e)}
                              className={`min-h-[32px] min-w-[32px] px-2 rounded-lg text-[11px] font-bold inline-flex items-center justify-center gap-1 transition-colors ${
                                isShareCopied
                                  ? 'bg-emerald-600 text-white'
                                  : 'text-slate-500 dark:text-slate-400 hover:text-emerald-600 dark:hover:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-950/30'
                              }`}
                              title="שיתוף מהיר (קישור ציבורי מקוצר)"
                              aria-label="שיתוף מהיר קישור ציבורי מקוצר"
                            >
                              {isSharing ? (
                                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                              ) : isShareCopied ? (
                                <Check className="w-3.5 h-3.5" />
                              ) : (
                                <Link2 className="w-3.5 h-3.5" />
                              )}
                            </button>

                            {versionsCount > 0 && onOpenVersionDiff && (
                              <button
                                type="button"
                                onClick={() => onOpenVersionDiff(prompt)}
                                className="min-h-[32px] px-1.5 rounded-lg text-[11px] font-bold text-blue-600 dark:text-blue-400 hover:bg-blue-50 dark:hover:bg-blue-950/40 inline-flex items-center gap-0.5 tabular-nums transition-colors"
                                title="השוואת גרסאות (Diff)"
                              >
                                <GitCompare className="w-3.5 h-3.5" />
                                <span>{versionsCount}</span>
                              </button>
                            )}
                          </div>

                          {/* Touch/Keyboard Accessible Column Switcher */}
                          <select
                            aria-label={groupBy === 'status' ? 'שנה סטטוס' : 'העבר לתיקייה'}
                            value={col.id}
                            onChange={(e) => {
                              const nextVal = e.target.value;
                              const nextColObj = columns.find((c) => c.id === nextVal);
                              if (groupBy === 'status') {
                                onMovePromptStatus(
                                  prompt,
                                  nextVal as PromptWorkflowStatus,
                                  nextColObj?.label
                                );
                              } else {
                                onMovePromptFolder(prompt, nextVal === '__unassigned__' ? '' : nextVal);
                              }
                            }}
                            className="min-h-[32px] max-w-[116px] px-2 py-1 rounded-lg bg-slate-50 dark:bg-white/[0.05] border border-slate-200/80 dark:border-white/10 text-[11px] font-semibold text-slate-600 dark:text-slate-300 outline-none focus:ring-2 focus:ring-blue-500/40 truncate"
                          >
                            {columns.map((targetCol) => (
                              <option key={targetCol.id} value={targetCol.id}>
                                {targetCol.label}
                              </option>
                            ))}
                          </select>
                        </div>
                      </article>
                    );
                  })
                )}
              </div>
            </motion.section>
          );
        })}
        </AnimatePresence>

        {/* Trailing "Add Custom Column" Ghost Card */}
        <button
          type="button"
          onClick={openCreateColumnModal}
          className="w-[78vw] max-w-[280px] sm:w-[270px] min-h-[168px] shrink-0 snap-start rounded-2xl border-2 border-dashed border-slate-300/80 dark:border-white/15 hover:border-indigo-500 dark:hover:border-indigo-400 bg-slate-50/70 dark:bg-white/[0.015] hover:bg-indigo-50/40 dark:hover:bg-indigo-500/10 flex flex-col items-center justify-center gap-2.5 p-6 text-slate-500 dark:text-slate-400 hover:text-indigo-600 dark:hover:text-indigo-300 transition-colors"
        >
          <span className="w-11 h-11 rounded-xl bg-white dark:bg-white/10 border border-slate-200 dark:border-white/10 flex items-center justify-center shadow-2xs">
            <Plus className="w-5 h-5" />
          </span>
          <span className="text-sm font-bold">
            {groupBy === 'status' ? 'הוסף עמודה מותאמת אישית' : 'הוסף עמודת תיקייה חדשה'}
          </span>
          <span className="text-[11px] text-center opacity-80">
            {userId ? 'נשמרת אוטומטית ומסונכרנת ב-Firestore' : 'נשמרת אוטומטית בדפדפן'}
          </span>
        </button>
      </div>

      {/* Create / Edit Custom Column Modal */}
      <AnimatePresence>
        {isColumnModalOpen && (
          <motion.div
            key="kanban-col-modal-backdrop"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.16 }}
            onClick={() => !isSavingColumn && setIsColumnModalOpen(false)}
            className="fixed inset-0 z-[170] bg-slate-900/50 dark:bg-black/70 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4"
          >
            <motion.form
              key="kanban-col-modal-card"
              initial={{ opacity: 0, y: 24, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 16, scale: 0.98 }}
              transition={{ type: 'spring', stiffness: 420, damping: 32 }}
              onClick={(e) => e.stopPropagation()}
              onSubmit={handleSaveColumn}
              className="w-full sm:max-w-md bg-white dark:bg-[#111114] border border-slate-200 dark:border-white/10 rounded-t-3xl sm:rounded-2xl shadow-2xl overflow-hidden pb-[env(safe-area-inset-bottom)]"
            >
              <div className="px-5 py-4 border-b border-slate-200 dark:border-white/10 flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <span className="w-9 h-9 rounded-xl bg-indigo-50 dark:bg-indigo-500/15 text-indigo-600 dark:text-indigo-400 flex items-center justify-center shrink-0">
                    <Columns3 className="w-4 h-4" />
                  </span>
                  <div>
                    <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                      {editingColumn
                        ? 'עריכת עמודת קנבן'
                        : groupBy === 'status'
                          ? 'יצירת עמודת סטטוס חדשה'
                          : 'יצירת עמודת תיקייה חדשה'}
                    </h3>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                      {userId
                        ? 'תישמר מיידית ותסונכרן בכל המכשירים שלך'
                        : 'תישמר בדפדפן (התחבר לסנכרון ענן)'}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setIsColumnModalOpen(false)}
                  className="min-h-[40px] min-w-[40px] rounded-xl flex items-center justify-center text-slate-400 hover:text-slate-700 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-white/10"
                  aria-label="סגור חלון"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="p-5 space-y-4">
                <label className="block">
                  <span className="text-xs font-bold text-slate-700 dark:text-slate-200 block mb-1.5">
                    שם העמודה *
                  </span>
                  <input
                    type="text"
                    required
                    maxLength={60}
                    autoFocus
                    value={columnLabelDraft}
                    onChange={(e) => setColumnLabelDraft(e.target.value)}
                    placeholder={
                      groupBy === 'status'
                        ? 'למשל: ממתין לאישור לקוח, בייצור, QA...'
                        : 'למשל: קמפיין Q2, פרויקט מובייל...'
                    }
                    className="w-full min-h-[44px] px-3.5 rounded-xl bg-slate-50 dark:bg-black/30 border border-slate-200 dark:border-white/10 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500/40"
                  />
                </label>

                {groupBy === 'status' && (
                  <label className="block">
                    <span className="text-xs font-bold text-slate-700 dark:text-slate-200 block mb-1.5">
                      תיאור קצר (אופציונלי)
                    </span>
                    <input
                      type="text"
                      maxLength={200}
                      value={columnDescDraft}
                      onChange={(e) => setColumnDescDraft(e.target.value)}
                      placeholder="מתי להעביר פרומפטים לעמודה זו?"
                      className="w-full min-h-[44px] px-3.5 rounded-xl bg-slate-50 dark:bg-black/30 border border-slate-200 dark:border-white/10 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500/40"
                    />
                  </label>
                )}

                <div>
                  <span className="text-xs font-bold text-slate-700 dark:text-slate-200 block mb-2">
                    צבע זיהוי לעמודה
                  </span>
                  <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
                    {COLUMN_COLOR_PRESETS.map((preset) => {
                      const isSelectedColor = columnColorDraft === preset.id;
                      return (
                        <button
                          key={preset.id}
                          type="button"
                          onClick={() => setColumnColorDraft(preset.id)}
                          className={`min-h-[42px] px-2 rounded-xl border flex items-center justify-center gap-1.5 text-xs font-semibold transition-all ${
                            isSelectedColor
                              ? 'border-indigo-500 bg-indigo-50 dark:bg-indigo-500/15 text-indigo-700 dark:text-indigo-200 ring-2 ring-indigo-500/20'
                              : 'border-slate-200 dark:border-white/10 bg-white dark:bg-white/[0.03] text-slate-600 dark:text-slate-300 hover:border-slate-300'
                          }`}
                        >
                          <span className={`w-3 h-3 rounded-full shrink-0 ${preset.swatchClass}`} />
                          <span className="sm:hidden">{preset.label}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>

              <div className="px-5 py-4 border-t border-slate-200 dark:border-white/10 bg-slate-50/70 dark:bg-white/[0.02] flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setIsColumnModalOpen(false)}
                  disabled={isSavingColumn}
                  className="min-h-[44px] px-4 rounded-xl border border-slate-200 dark:border-white/10 text-xs font-bold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-white/10"
                >
                  ביטול
                </button>
                <button
                  type="submit"
                  disabled={!columnLabelDraft.trim() || isSavingColumn}
                  className="min-h-[44px] px-5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold inline-flex items-center gap-2 disabled:opacity-50"
                >
                  {isSavingColumn && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  <span>{editingColumn ? 'שמור שינויים' : 'צור עמודה'}</span>
                </button>
              </div>
            </motion.form>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};
