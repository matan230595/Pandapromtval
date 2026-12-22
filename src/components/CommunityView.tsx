import React, { useState, useEffect, useMemo } from 'react';
import { PublicPrompt, UserProfile, PromptComment, Prompt, PromptType, Category, SharedPromptLink, CuratedPromptPack } from '../types';
import { CURATED_PROMPT_PACKS } from '../data/curatedPacks';
import { db, auth, loginWithGoogle } from '../firebase';
import { 
  collection, query, orderBy, limit, getDocs, doc, getDoc, setDoc, updateDoc, 
  arrayUnion, arrayRemove, addDoc, deleteDoc 
} from 'firebase/firestore';
import { 
  Sparkles, Heart, MessageSquare, Download, Loader2, User as UserIcon, 
  CornerDownLeft, Plus, Search, Tag, FileText, Image as ImageIcon, 
  Code2, Award, Flame, Check, Copy, X, Trash2, Flag, Users, Link2, Lock, Layers, LogIn, ExternalLink, Globe,
  SlidersHorizontal, ChevronDown, Calendar, Hash, BarChart3, Cpu, MoreVertical, Share2, UserPlus, UserCheck, Star, Package
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { formatDistanceToNow } from 'date-fns';
import { he } from 'date-fns/locale';
import { recordScoreAction } from '../utils/scoreSystem';
import { loadCategories } from '../utils/categories';
import { matchesCategoryFilter } from '../utils/searchEngine';
import { 
  fetchPromptsSharedWithMe, 
  fetchMySharedLinks, 
  fetchSharedLinkById, 
  parseShareIdFromInput, 
  buildShareUrl, 
  revokeSharedLink 
} from '../utils/shareService';
import { FormattedPromptView } from './FormattedPromptView';

interface Props {
  onImport: (prompt: Partial<PublicPrompt>) => void;
  onImportPack?: (pack: CuratedPromptPack) => void;
  onShowToast: (message: string, type: 'success' | 'error' | 'info') => void;
  userPrompts?: Prompt[];
  categories?: Category[];
  initialTab?: 'discover' | 'packs' | 'shared_with_me' | 'my_shares';
}

const SEED_COMMUNITY_PROMPTS: PublicPrompt[] = [
  {
    id: 'seed-comm-1',
    title: 'Senior TypeScript & React Clean Architecture Architect',
    description: 'מייצר קומפוננטות React ו-Hooks ברמה הגבוהה ביותר עם טיפוסי TypeScript מחמירים ועמידה ב-Clean Code.',
    content: `You are a Principal Software Architect specializing in React 19, TypeScript, and clean modular frontend design.
Analyze the following feature requirement: $(feature_requirement)

Guidelines:
1. Provide production-ready, strictly typed TypeScript code without "any" or loose casts.
2. Separate business logic into custom hooks and pure utility functions.
3. Include error boundaries, accessibility (a11y) attributes, and defensive edge case handling.
4. Output concise explanation followed by complete code snippets.`,
    platform: 'Claude 3.5 Sonnet',
    folder: 'General',
    categories: ['cat-coding'],
    tags: ['פיתוח', 'TypeScript', 'React', 'ארכיטקטורה'],
    type: 'code',
    codeLanguage: 'TypeScript',
    codeFramework: 'React / Next.js',
    favorite: true,
    createdAt: new Date(Date.now() - 3600000 * 12).toISOString(),
    updatedAt: new Date(Date.now() - 3600000 * 12).toISOString(),
    useCount: 142,
    authorId: 'dev_master',
    authorName: 'אלון ברק',
    likes: ['user-1', 'user-2', 'user-3', 'user-4', 'user-5'],
    ratings: { 'user-1': 5, 'user-2': 5, 'user-3': 5, 'user-4': 4, 'user-5': 5 },
    ratingsCount: 5,
    averageRating: 4.8,
    commentsCount: 8,
    trendingScore: 98,
    language: 'he',
    projectId: null
  },
  {
    id: 'seed-comm-2',
    title: 'Cinematic Hyper-Realistic Portrait - Midjourney v6 & Flux',
    description: 'פרומפט מקצועי לצילום פורטרט קולנועי עם תאורת רימברנדט, חדות פוטוגרפית ועומק שדה רדוד.',
    content: `cinematic 8k portrait photography of a $(subject), dramatic rembrandt lighting, shot on 35mm Hasselblad H6D-100c, f/1.8 aperture, natural skin texture, atmospheric bokeh, subtle rim light, color graded film look --ar 16:9 --style raw --v 6.0`,
    platform: 'Midjourney',
    folder: 'General',
    categories: ['cat-art'],
    tags: ['תמונות', 'Midjourney', 'FLUX', 'פורטרט', 'קולנועי'],
    type: 'image',
    imageModel: 'Midjourney v6',
    aspectRatio: '16:9',
    negativePrompt: 'blurry, oversaturated, deformed hands, plastic skin, cartoon, watermark',
    favorite: true,
    createdAt: new Date(Date.now() - 3600000 * 24).toISOString(),
    updatedAt: new Date(Date.now() - 3600000 * 24).toISOString(),
    useCount: 215,
    authorId: 'visual_artist',
    authorName: 'מאיה רוזן',
    likes: ['user-2', 'user-5', 'user-6', 'user-7'],
    ratings: { 'user-2': 5, 'user-5': 5, 'user-6': 5, 'user-7': 5 },
    ratingsCount: 4,
    averageRating: 5.0,
    commentsCount: 14,
    trendingScore: 95,
    language: 'he',
    projectId: null
  },
  {
    id: 'seed-comm-3',
    title: 'אסטרטג שיווק וקופירייטינג ללינקדאין וויראלי',
    description: 'יוצר פוסטים סוחפים עם Hook עוצמתי, מבנה קריא לפלאפונים, וקריאה מניעה לפעולה (CTA).',
    content: `פעל כמומחה צמיחה וקופירייטינג מהשורה הראשונה בלינקדאין.
המטרה שלך היא לכתוב פוסט מבוסס תובנה עסקית אמיתית בנושא: $(topic)

כללים:
1. שורת פתיחה (Hook) קצרה ומפתיעה שתגרום לקורא ללחוץ על "...see more".
2. פסקאות בנות 1-2 שורות בלבד עם רווחים לקריאה מהירה בנייד.
3. סיפור אישי או מקרה בוחן עם לקח מעשי.
4. סיכום בשלוש נקודות מפתח.
5. שאלת סיום מעוררת דיון ו-CTA טבעי ללא ספאמיות.`,
    platform: 'ChatGPT',
    folder: 'General',
    categories: ['cat-marketing', 'cat-writing'],
    tags: ['שיווק', 'לינקדאין', 'קופירייטינג', 'צמיחה'],
    type: 'text',
    favorite: true,
    createdAt: new Date(Date.now() - 3600000 * 36).toISOString(),
    updatedAt: new Date(Date.now() - 3600000 * 36).toISOString(),
    useCount: 189,
    authorId: 'growth_guru',
    authorName: 'תומר לוי',
    likes: ['user-1', 'user-3', 'user-8'],
    ratings: { 'user-1': 5, 'user-3': 4, 'user-8': 5 },
    ratingsCount: 3,
    averageRating: 4.7,
    commentsCount: 6,
    trendingScore: 88,
    language: 'he',
    projectId: null
  },
  {
    id: 'seed-comm-4',
    title: 'Python Data Science & Pandas Performance Optimizer',
    description: 'מנתח קוד Pandas/NumPy איטי ומבצע וקטוריזציה מלאה להאצת עיבוד פי 50.',
    content: `You are an elite High-Performance Python & Data Engineering specialist.
Optimize the following slow Pandas code snippet:
\`\`\`python
$(code_snippet)
\`\`\`

1. Replace slow apply/iterative loops with vectorized Pandas / NumPy operations.
2. Benchmark memory footprint and provide before/after big-O complexity analysis.
3. Show clean, commented production-ready optimized code.`,
    platform: 'Claude 3.5 Sonnet',
    folder: 'General',
    categories: ['cat-coding', 'cat-research'],
    tags: ['פיתוח', 'Python', 'Data Science', 'ביצועים'],
    type: 'code',
    codeLanguage: 'Python',
    codeFramework: 'Pandas / NumPy',
    favorite: false,
    createdAt: new Date(Date.now() - 3600000 * 48).toISOString(),
    updatedAt: new Date(Date.now() - 3600000 * 48).toISOString(),
    useCount: 110,
    authorId: 'python_ninja',
    authorName: 'דניאל כהן',
    likes: ['user-4', 'user-9'],
    ratings: { 'user-4': 5, 'user-9': 4 },
    ratingsCount: 2,
    averageRating: 4.5,
    commentsCount: 3,
    trendingScore: 78,
    language: 'he',
    projectId: null
  },
  {
    id: 'seed-comm-5',
    title: '3D Isometric Game Asset Generator - Blender & Flux',
    description: 'יצירת נכסי משחק איזומטריים בתלת-ממד עם צבעים פסטליים וסגנון נקי למשחקים.',
    content: `3D isometric cute $(game_asset), low poly render, soft pastel color palette, ambient occlusion, clay shader, trending on artstation, stylized game asset, isolated on clean white background --v 6.0`,
    platform: 'FLUX',
    folder: 'General',
    categories: ['cat-art'],
    tags: ['תמונות', 'FLUX', 'גיימינג', 'תלת-ממד', 'איזומטרי'],
    type: 'image',
    imageModel: 'FLUX.1 [schnell]',
    aspectRatio: '1:1',
    favorite: false,
    createdAt: new Date(Date.now() - 3600000 * 60).toISOString(),
    updatedAt: new Date(Date.now() - 3600000 * 60).toISOString(),
    useCount: 94,
    authorId: 'game_dev_guy',
    authorName: 'שירן עזר',
    likes: ['user-10'],
    ratings: { 'user-10': 4, 'user-2': 5 },
    ratingsCount: 2,
    averageRating: 4.5,
    commentsCount: 5,
    trendingScore: 75,
    language: 'he',
    projectId: null
  }
];

type DiscoveryTab = 'discover' | 'packs' | 'shared_with_me' | 'my_shares';

const GUEST_FOLLOWING_KEY = 'promptvault_guest_following_v1';

export const CommunityView: React.FC<Props> = ({
  onImport,
  onImportPack,
  onShowToast,
  userPrompts = [],
  categories: propCategories,
  initialTab = 'discover',
}) => {
  const categories = useMemo(() => propCategories || loadCategories(), [propCategories]);

  const [activeTab, setActiveTab] = useState<DiscoveryTab>(initialTab);
  const [prompts, setPrompts] = useState<PublicPrompt[]>([]);
  const [loading, setLoading] = useState(true);
  const [sortFilter, setSortFilter] = useState<'trending' | 'top_rated' | 'popular' | 'recent'>('trending');
  const [typeFilter, setTypeFilter] = useState<'all' | 'text' | 'image' | 'code'>('all');
  const [followingOnly, setFollowingOnly] = useState(false);
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [selectedTags, setSelectedTags] = useState<string[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [following, setFollowing] = useState<string[]>(() => {
    try {
      const saved = localStorage.getItem(GUEST_FOLLOWING_KEY);
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });
  const [selectedPrompt, setSelectedPrompt] = useState<PublicPrompt | null>(null);
  const [selectedCreatorId, setSelectedCreatorId] = useState<string | null>(null);
  const [selectedPack, setSelectedPack] = useState<CuratedPromptPack | null>(null);
  const [importedPackIds, setImportedPackIds] = useState<Record<string, boolean>>({});
  const [comments, setComments] = useState<PromptComment[]>([]);
  const [newComment, setNewComment] = useState('');
  const [loadingComments, setLoadingComments] = useState(false);
  const [userProfile, setUserProfile] = useState<UserProfile | null>(null);
  const [copiedPromptId, setCopiedPromptId] = useState<string | null>(null);
  const [ratingHoverMap, setRatingHoverMap] = useState<Record<string, number>>({});
  const [isMobileFiltersOpen, setIsMobileFiltersOpen] = useState(false);
  const [mobileTagQuery, setMobileTagQuery] = useState('');
  const [detailMobileTab, setDetailMobileTab] = useState<'content' | 'comments'>('content');
  const [isDetailMetadataOpen, setIsDetailMetadataOpen] = useState(true);
  const [expandedSharedCardId, setExpandedSharedCardId] = useState<string | null>(null);
  const [quickMenuState, setQuickMenuState] = useState<{
    prompt: PublicPrompt;
    menuKey: string;
    top: number;
    left: number;
    openUpward: boolean;
  } | null>(null);

  useEffect(() => {
    if (initialTab) setActiveTab(initialTab);
  }, [initialTab]);

  const activeFilterCount =
    (typeFilter !== 'all' ? 1 : 0) +
    (followingOnly ? 1 : 0) +
    (selectedCategory !== 'all' ? 1 : 0) +
    selectedTags.length;

  // Private Sharing & Discovery State
  const [sharedWithMe, setSharedWithMe] = useState<SharedPromptLink[]>([]);
  const [myShares, setMyShares] = useState<SharedPromptLink[]>([]);
  const [loadingShares, setLoadingShares] = useState(false);
  const [shareLinkInput, setShareLinkInput] = useState('');
  const [isResolvingLink, setIsResolvingLink] = useState(false);
  const [resolvedLinkPreview, setResolvedLinkPreview] = useState<SharedPromptLink | null>(null);

  // Publish Modal State
  const [isPublishModalOpen, setIsPublishModalOpen] = useState(false);
  const [publishSource, setPublishSource] = useState<'saved' | 'new'>('saved');
  const [selectedSavedPromptId, setSelectedSavedPromptId] = useState<string>('');
  const [publishForm, setPublishForm] = useState({
    title: '',
    content: '',
    description: '',
    tags: 'פיתוח, AI, שיווק',
    categories: [] as string[],
    type: 'text' as PromptType,
    imageModel: 'Midjourney v6',
    aspectRatio: '16:9',
    negativePrompt: '',
    codeLanguage: 'TypeScript'
  });
  const [isPublishing, setIsPublishing] = useState(false);

  // Content Moderation & Reporting State
  const [hiddenPromptIds, setHiddenPromptIds] = useState<string[]>(() => {
    try {
      const raw = localStorage.getItem('promptvault_hidden_prompts');
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  });
  const [reportingPrompt, setReportingPrompt] = useState<PublicPrompt | null>(null);
  const [reportReason, setReportReason] = useState<'spam' | 'offensive' | 'copyright' | 'misleading' | 'other'>('spam');
  const [reportNotes, setReportNotes] = useState('');
  const [isSubmittingReport, setIsSubmittingReport] = useState(false);

  const toggleCommunityTag = (tag: string) => {
    setSelectedTags(prev =>
      prev.includes(tag) ? prev.filter(t => t !== tag) : [...prev, tag]
    );
  };

  const handleOpenReport = (prompt: PublicPrompt, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    setReportingPrompt(prompt);
    setReportReason('spam');
    setReportNotes('');
  };

  const handleReportSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reportingPrompt) return;
    setIsSubmittingReport(true);
    try {
      await addDoc(collection(db, 'reports'), {
        promptId: reportingPrompt.id,
        promptTitle: reportingPrompt.title,
        authorId: reportingPrompt.authorId,
        reporterId: auth.currentUser?.uid || 'guest_user',
        reason: reportReason,
        notes: reportNotes.trim(),
        createdAt: new Date().toISOString()
      });
    } catch {
      // ignore if offline
    }

    const updatedHidden = [...hiddenPromptIds, reportingPrompt.id];
    setHiddenPromptIds(updatedHidden);
    try {
      localStorage.setItem('promptvault_hidden_prompts', JSON.stringify(updatedHidden));
    } catch {}

    if (selectedPrompt?.id === reportingPrompt.id) {
      setSelectedPrompt(null);
    }
    setReportingPrompt(null);
    setIsSubmittingReport(false);
    onShowToast('הדיווח נשלח בהצלחה. הפרומפט הוסתר מפיד הקהילה שלך.', 'info');
  };

  useEffect(() => {
    loadData();
    loadPrivateShares();
  }, []);

  useEffect(() => {
    if (!quickMenuState) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setQuickMenuState(null);
    };
    const handleResize = () => setQuickMenuState(null);
    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('resize', handleResize);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('resize', handleResize);
    };
  }, [quickMenuState]);

  const loadData = async () => {
    setLoading(true);
    try {
      if (auth.currentUser) {
        const userDoc = await getDoc(doc(db, 'users', auth.currentUser.uid));
        if (userDoc.exists()) {
          const data = userDoc.data() as UserProfile;
          setUserProfile(data);
          setFollowing(data.following || []);
        }
      }

      const promptsQuery = query(collection(db, 'public_prompts'), orderBy('createdAt', 'desc'), limit(50));
      const snapshot = await getDocs(promptsQuery);
      const firestorePrompts = snapshot.docs.map(d => ({
        ...(d.data() as any),
        id: d.id
      } as PublicPrompt));

      const mergedMap = new Map<string, PublicPrompt>();
      SEED_COMMUNITY_PROMPTS.forEach(p => mergedMap.set(p.id, p));
      firestorePrompts.forEach(p => mergedMap.set(p.id, p));

      setPrompts(Array.from(mergedMap.values()));
    } catch (error) {
      console.warn('Could not load from firestore, using local seed community prompts', error);
      setPrompts(SEED_COMMUNITY_PROMPTS);
    } finally {
      setLoading(false);
    }
  };

  const loadPrivateShares = async () => {
    setLoadingShares(true);
    try {
      const [incoming, mine] = await Promise.all([
        auth.currentUser?.email ? fetchPromptsSharedWithMe(auth.currentUser.email).catch(() => []) : Promise.resolve([]),
        fetchMySharedLinks(auth.currentUser?.uid).catch(() => []),
      ]);
      setSharedWithMe(incoming);
      setMyShares(mine);
    } finally {
      setLoadingShares(false);
    }
  };

  const handleOpenShareLinkInput = async (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = parseShareIdFromInput(shareLinkInput);
    if (!parsed.value || parsed.type === 'unknown') {
      onShowToast('נא להדביק קישור שיתוף תקין או מזהה שיתוף (sh_...)', 'error');
      return;
    }

    setIsResolvingLink(true);
    try {
      if (parsed.type === 'b64') {
        const decoded = JSON.parse(decodeURIComponent(escape(atob(parsed.value))));
        setResolvedLinkPreview({
          id: 'b64_' + Date.now(),
          promptId: decoded.id || 'b64',
          ownerId: 'external',
          ownerName: 'קישור עצמאי',
          visibility: 'unlisted',
          title: decoded.title || 'פרומפט משותף',
          description: decoded.description,
          content: decoded.content || '',
          platform: decoded.platform || 'General',
          tags: decoded.tags || [],
          categories: decoded.categories || [],
          type: decoded.type || 'text',
          variables: decoded.variables || [],
          allowRemix: true,
          createdAt: new Date().toISOString(),
        });
        setIsResolvingLink(false);
        return;
      }

      if (parsed.type === 'share') {
        const shareDoc = await fetchSharedLinkById(parsed.value);
        if (shareDoc) {
          setResolvedLinkPreview(shareDoc);
          onShowToast('הפרומפט המשותף נטען בהצלחה!', 'success');
        } else {
          onShowToast('הקישור לא נמצא או שהוסר ע"י היוצר', 'error');
        }
      } else {
        const pubSnap = await getDoc(doc(db, 'public_prompts', parsed.value));
        if (pubSnap.exists()) {
          const d = pubSnap.data() as PublicPrompt;
          setSelectedPrompt({ ...d, id: pubSnap.id });
          loadComments(pubSnap.id);
        } else {
          onShowToast('הפרומפט הציבורי לא נמצא', 'error');
        }
      }
    } catch (err: any) {
      if (err?.code === 'permission-denied') {
        onShowToast('פרומפט זה פרטי לחברים — ודא שהתחברת עם המייל שקיבל הרשאה.', 'error');
      } else {
        onShowToast('לא ניתן היה לטעון את הקישור שהוזן', 'error');
      }
    } finally {
      setIsResolvingLink(false);
    }
  };

  const handleRevokeShare = async (shareId: string) => {
    try {
      await revokeSharedLink(shareId);
      setMyShares(prev => prev.filter(s => s.id !== shareId));
      onShowToast('השיתוף בוטל והקישור נחסם לגישה', 'info');
    } catch {
      onShowToast('שגיאה בביטול השיתוף', 'error');
    }
  };

  const allCommunityTags = useMemo(() => {
    const counts = new Map<string, number>();
    prompts.forEach(p => {
      if (!matchesCategoryFilter(p, selectedCategory, categories)) return;
      (p.tags || []).forEach(t => {
        const clean = t.trim();
        if (clean) counts.set(clean, (counts.get(clean) || 0) + 1);
      });
    });
    selectedTags.forEach(t => {
      if (!counts.has(t)) counts.set(t, 0);
    });
    return Array.from(counts.entries())
      .sort((a, b) => b[1] - a[1])
      .map(([name]) => name);
  }, [prompts, selectedCategory, categories, selectedTags]);

  const showcasePrompts = useMemo(() => {
    return prompts
      .filter(p => !hiddenPromptIds.includes(p.id))
      .sort((a, b) => ((b.trendingScore || 0) + (b.likes?.length || 0) * 5) - ((a.trendingScore || 0) + (a.likes?.length || 0) * 5))
      .slice(0, 3);
  }, [prompts, hiddenPromptIds]);

  const filteredPrompts = useMemo(() => {
    let result = prompts.filter(p => {
      if (hiddenPromptIds.includes(p.id)) return false;
      if (followingOnly && !following.includes(p.authorId)) return false;
      if (typeFilter !== 'all' && (p.type || 'text') !== typeFilter) return false;
      if (!matchesCategoryFilter(p, selectedCategory, categories)) return false;
      if (selectedTags.length > 0) {
        const pTagsLower = (p.tags || []).map(t => t.toLowerCase());
        const matchesAll = selectedTags.every(st => pTagsLower.includes(st.toLowerCase()));
        if (!matchesAll) return false;
      }
      if (searchQuery.trim()) {
        const tokens = searchQuery.toLowerCase().trim().split(/\s+/).filter(Boolean);
        const searchable = [
          p.title,
          p.description || '',
          p.content,
          p.authorName || '',
          p.platform || '',
          ...(p.tags || []),
          ...(p.categories || []),
        ]
          .join(' ')
          .toLowerCase();
        if (!tokens.every(tok => searchable.includes(tok.replace(/^#/, '')))) {
          return false;
        }
      }
      return true;
    });

    result.sort((a, b) => {
      if (sortFilter === 'trending') {
        const scoreA =
          (a.trendingScore || 0) +
          (a.likes?.length || 0) * 3 +
          (a.useCount || 0) +
          (a.averageRating || 0) * 6;
        const scoreB =
          (b.trendingScore || 0) +
          (b.likes?.length || 0) * 3 +
          (b.useCount || 0) +
          (b.averageRating || 0) * 6;
        return scoreB - scoreA;
      }
      if (sortFilter === 'top_rated') {
        const avgA = a.averageRating ?? 0;
        const avgB = b.averageRating ?? 0;
        if (avgB !== avgA) return avgB - avgA;
        const countDiff = (b.ratingsCount || 0) - (a.ratingsCount || 0);
        if (countDiff !== 0) return countDiff;
        return (b.likes?.length || 0) - (a.likes?.length || 0);
      }
      if (sortFilter === 'popular') {
        return (b.likes?.length || 0) - (a.likes?.length || 0);
      }
      if (sortFilter === 'recent') {
        return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
      }
      return 0;
    });

    return result;
  }, [prompts, hiddenPromptIds, followingOnly, following, typeFilter, selectedCategory, categories, selectedTags, searchQuery, sortFilter]);

  const selectedCreatorProfile = useMemo(() => {
    if (!selectedCreatorId) return null;
    const creatorPrompts = prompts.filter(
      (p) => p.authorId === selectedCreatorId && !hiddenPromptIds.includes(p.id)
    );
    const packByCreator = CURATED_PROMPT_PACKS.filter((pk) => pk.curatorId === selectedCreatorId);
    const primary = creatorPrompts[0];
    const displayName = primary?.authorName || packByCreator[0]?.curatorName || 'יוצר קהילה';
    const photoURL = primary?.authorPhoto;
    const totalLikes = creatorPrompts.reduce((acc, p) => acc + (p.likes?.length || 0), 0);
    const totalUses = creatorPrompts.reduce((acc, p) => acc + (p.useCount || 0), 0);
    const rated = creatorPrompts.filter((p) => (p.averageRating || 0) > 0);
    const avgRating =
      rated.length > 0
        ? rated.reduce((acc, p) => acc + (p.averageRating || 0), 0) / rated.length
        : 0;
    return {
      id: selectedCreatorId,
      name: displayName,
      photoURL,
      prompts: creatorPrompts,
      packs: packByCreator,
      totalLikes,
      totalUses,
      avgRating,
    };
  }, [selectedCreatorId, prompts, hiddenPromptIds]);

  const getRatingStats = (prompt: PublicPrompt) => {
    const uid = auth.currentUser?.uid;
    const ratingsMap = prompt.ratings || {};
    const values = Object.values(ratingsMap).filter(
      (v): v is number => typeof v === 'number' && v >= 1 && v <= 5
    );
    const count = values.length > 0 ? values.length : (prompt.ratingsCount || 0);
    const avg =
      values.length > 0
        ? Math.round((values.reduce((acc, v) => acc + v, 0) / values.length) * 10) / 10
        : (prompt.averageRating || 0);
    const userRating = uid ? (ratingsMap[uid] || 0) : 0;
    return { avg, count, userRating };
  };

  const ensureAuthenticatedForCommunity = async (actionLabel: string) => {
    if (auth.currentUser) return auth.currentUser;
    try {
      const signedInUser = await loginWithGoogle();
      if (signedInUser) return signedInUser;
    } catch (err) {
      console.error('Community auth error:', err);
    }
    onShowToast(`כדי ${actionLabel} יש להתחבר לחשבון Google`, 'info');
    return null;
  };

  const toggleLike = async (prompt: PublicPrompt, e: React.MouseEvent) => {
    e.stopPropagation();
    const user = await ensureAuthenticatedForCommunity('לתת לייק לפרומפטים');
    if (!user) return;

    const userId = user.uid;
    const previousLikes = prompt.likes || [];
    const isLiked = previousLikes.includes(userId);
    const updatedLikes = isLiked
      ? previousLikes.filter(id => id !== userId)
      : [...previousLikes, userId];

    setPrompts(prev => prev.map(p => p.id === prompt.id ? { ...p, likes: updatedLikes } : p));
    setSelectedPrompt(prev => prev?.id === prompt.id ? { ...prev, likes: updatedLikes } : prev);

    try {
      const promptRef = doc(db, 'public_prompts', prompt.id);
      if (isLiked) {
        await updateDoc(promptRef, { likes: arrayRemove(userId) });
      } else {
        await updateDoc(promptRef, { likes: arrayUnion(userId) });
      }
    } catch (err: any) {
      if (err?.code === 'not-found' && prompt.id.startsWith('seed-comm-')) {
        return;
      }
      console.error('Failed to update community like:', err);
      setPrompts(prev => prev.map(p => p.id === prompt.id ? { ...p, likes: previousLikes } : p));
      setSelectedPrompt(prev => prev?.id === prompt.id ? { ...prev, likes: previousLikes } : prev);
      onShowToast('לא הצלחנו לשמור את הלייק בענן. נסה שוב.', 'error');
    }
  };

  const handleRatePrompt = async (prompt: PublicPrompt, stars: number, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    if (stars < 1 || stars > 5) return;

    const user = await ensureAuthenticatedForCommunity('לדרג פרומפטים');
    if (!user) return;

    const uid = user.uid;
    const prevRatings = prompt.ratings || {};
    const prevCount = prompt.ratingsCount || Object.keys(prevRatings).length;
    const prevAvg = prompt.averageRating || 0;

    const updatedRatings: Record<string, number> = {
      ...prevRatings,
      [uid]: stars,
    };
    const vals = Object.values(updatedRatings).filter(
      (v): v is number => typeof v === 'number' && v >= 1 && v <= 5
    );
    const ratingsCount = vals.length;
    const averageRating =
      ratingsCount > 0
        ? Math.round((vals.reduce((acc, v) => acc + v, 0) / ratingsCount) * 10) / 10
        : stars;

    setPrompts(prev =>
      prev.map(p =>
        p.id === prompt.id
          ? { ...p, ratings: updatedRatings, ratingsCount, averageRating }
          : p
      )
    );
    setSelectedPrompt(prev =>
      prev?.id === prompt.id
        ? { ...prev, ratings: updatedRatings, ratingsCount, averageRating }
        : prev
    );

    try {
      const promptRef = doc(db, 'public_prompts', prompt.id);
      await updateDoc(promptRef, {
        [`ratings.${uid}`]: stars,
        ratingsCount,
        averageRating,
      });
      onShowToast(`דירגת ${stars} מתוך 5 כוכבים! ⭐`, 'success');
    } catch (err: any) {
      if (err?.code === 'not-found' && prompt.id.startsWith('seed-comm-')) {
        onShowToast(`דירגת ${stars} מתוך 5 כוכבים! ⭐`, 'success');
        return;
      }
      console.error('Failed to save community rating:', err);
      setPrompts(prev =>
        prev.map(p =>
          p.id === prompt.id
            ? { ...p, ratings: prevRatings, ratingsCount: prevCount, averageRating: prevAvg }
            : p
        )
      );
      setSelectedPrompt(prev =>
        prev?.id === prompt.id
          ? { ...prev, ratings: prevRatings, ratingsCount: prevCount, averageRating: prevAvg }
          : prev
      );
      onShowToast('שגיאה בשמירת הדירוג בענן. נסה שוב.', 'error');
    }
  };

  const handleDeletePublicPrompt = async (prompt: PublicPrompt, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    if (!auth.currentUser || auth.currentUser.uid !== prompt.authorId) return;

    try {
      await deleteDoc(doc(db, 'public_prompts', prompt.id));
      setPrompts(prev => prev.filter(p => p.id !== prompt.id));
      if (selectedPrompt?.id === prompt.id) {
        setSelectedPrompt(null);
      }
      onShowToast('הפרומפט הוסר מהקהילה הציבורית', 'info');
    } catch (err) {
      console.error('Failed to delete public prompt:', err);
      onShowToast('לא ניתן להסיר את הפרומפט כרגע', 'error');
    }
  };

  const toggleFollow = async (authorId: string, e: React.MouseEvent) => {
    e.stopPropagation();
    if (auth.currentUser && auth.currentUser.uid === authorId) return;
    const isFollowing = following.includes(authorId);
    const nextList = isFollowing
      ? following.filter(id => id !== authorId)
      : Array.from(new Set([...following, authorId]));

    setFollowing(nextList);
    try {
      localStorage.setItem(GUEST_FOLLOWING_KEY, JSON.stringify(nextList));
    } catch {
      // ignore storage errors
    }

    if (!auth.currentUser) {
      onShowToast(isFollowing ? 'הסרת מעקב אחר היוצר' : 'עוקב אחרי היוצר', isFollowing ? 'info' : 'success');
      return;
    }

    try {
      const userRef = doc(db, 'users', auth.currentUser.uid);
      await setDoc(userRef, { following: nextList, updatedAt: new Date().toISOString() }, { merge: true });
      onShowToast(isFollowing ? 'הסרת מעקב בהצלחה' : 'נוסף למעקב בהצלחה', isFollowing ? 'info' : 'success');
    } catch {
      onShowToast('שגיאה בעדכון מעקב', 'error');
    }
  };

  const handleImportCuratedPack = (pack: CuratedPromptPack, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    if (onImportPack) {
      onImportPack(pack);
    } else {
      pack.prompts.forEach((item, idx) => {
        onImport({
          id: `p_pack_${pack.id}_${Date.now()}_${idx}`,
          title: item.title,
          description: item.description,
          content: item.content,
          platform: item.platform,
          tags: item.tags,
          type: item.type || 'text',
          useCount: 0,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        });
      });
      onShowToast(`יובאו ${pack.prompts.length} פרומפטים מערכת "${pack.title}"`, 'success');
    }
    setImportedPackIds((prev) => ({ ...prev, [pack.id]: true }));
  };

  const handleImport = async (prompt: Partial<PublicPrompt>, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    const newPrompt: Partial<PublicPrompt> = {
      ...prompt,
      id: 'p_imp_' + Date.now(),
      useCount: 0,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      isReadOnly: false,
      history: []
    };
    onImport(newPrompt);
    onShowToast(`הפרומפט "${prompt.title}" יובא לספרייה שלך!`, 'success');

    if (prompt.id && !prompt.id.startsWith('sh_')) {
      try {
        const promptRef = doc(db, 'public_prompts', prompt.id);
        await updateDoc(promptRef, { useCount: (prompt.useCount || 0) + 1 });
        setPrompts(prev => prev.map(p => p.id === prompt.id ? { ...p, useCount: (p.useCount || 0) + 1 } : p));
      } catch {}
    }
  };

  const handleImportSharedLink = (shareDoc: SharedPromptLink, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    onImport({
      id: 'p_shared_' + Date.now(),
      title: shareDoc.title,
      description: shareDoc.description,
      content: shareDoc.content,
      platform: shareDoc.platform || 'General',
      tags: shareDoc.tags || [],
      categories: shareDoc.categories || [],
      type: shareDoc.type || 'text',
      variables: shareDoc.variables || [],
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      useCount: 0,
    });
    onShowToast(`הפרומפט "${shareDoc.title}" נשמר לכספת שלך!`, 'success');
  };

  const handleQuickCopy = (content: string, id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    navigator.clipboard.writeText(content);
    setCopiedPromptId(id);
    onShowToast('הפרומפט הועתק ללוח!', 'success');
    setTimeout(() => setCopiedPromptId(null), 2000);
  };

  const handleOpenQuickMenu = (prompt: PublicPrompt, menuKey: string, e: React.MouseEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    if (quickMenuState?.menuKey === menuKey) {
      setQuickMenuState(null);
      return;
    }
    const rect = e.currentTarget.getBoundingClientRect();
    const menuWidth = 232;
    const estimatedHeight = 320;
    let left = rect.left;
    if (left + menuWidth > window.innerWidth - 12) {
      left = rect.right - menuWidth;
    }
    left = Math.max(12, Math.min(left, window.innerWidth - menuWidth - 12));

    const spaceBelow = window.innerHeight - rect.bottom - 16;
    const openUpward = spaceBelow < estimatedHeight && rect.top > estimatedHeight;
    const top = openUpward ? Math.max(12, rect.top - 6) : Math.min(window.innerHeight - 12, rect.bottom + 6);

    setQuickMenuState({
      prompt,
      menuKey,
      top,
      left,
      openUpward,
    });
  };

  const handleSharePublicPrompt = async (prompt: PublicPrompt, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    const baseUrl =
      typeof window !== 'undefined'
        ? (window.location.origin + window.location.pathname).replace(/\/$/, '')
        : '';
    const shareUrl = `${baseUrl}?shared=${encodeURIComponent(prompt.id)}`;

    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      try {
        await navigator.share({
          title: prompt.title,
          text: prompt.description || prompt.content.slice(0, 140),
          url: shareUrl,
        });
        return;
      } catch (err: any) {
        if (err?.name === 'AbortError') return;
      }
    }

    try {
      await navigator.clipboard.writeText(shareUrl);
      onShowToast('קישור הפרומפט הועתק ללוח!', 'success');
    } catch {
      onShowToast('לא ניתן להעתיק את הקישור כרגע', 'error');
    }
  };

  const loadComments = async (promptId: string) => {
    setLoadingComments(true);
    try {
      const q = query(collection(db, 'public_prompts', promptId, 'comments'), orderBy('createdAt', 'asc'), limit(100));
      const snapshot = await getDocs(q);
      const fetched = snapshot.docs.map(d => ({ ...(d.data() as any), id: d.id } as PromptComment));
      setComments(fetched);
    } catch {
      setComments([]);
    } finally {
      setLoadingComments(false);
    }
  };

  const postComment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newComment.trim() || !selectedPrompt) return;

    const user = await ensureAuthenticatedForCommunity('להוסיף תגובה');
    if (!user) return;

    const authorName = userProfile?.displayName || user.displayName || 'משתמש קהילה';
    const authorPhoto = userProfile?.photoURL || user.photoURL || '';
    const authorId = user.uid;

    const commentData: PromptComment = {
      id: Date.now().toString(),
      promptId: selectedPrompt.id,
      authorId,
      authorName,
      authorPhoto,
      text: newComment.trim(),
      createdAt: new Date().toISOString()
    };

    const previousComments = comments;
    const previousCount = selectedPrompt.commentsCount || 0;
    const updatedCount = previousCount + 1;

    setComments(prev => [...prev, commentData]);
    setNewComment('');
    setSelectedPrompt(prev => prev ? { ...prev, commentsCount: updatedCount } : prev);
    setPrompts(prev => prev.map(p => p.id === selectedPrompt.id ? { ...p, commentsCount: updatedCount } : p));

    try {
      await setDoc(doc(db, 'public_prompts', selectedPrompt.id, 'comments', commentData.id), commentData);
      await updateDoc(doc(db, 'public_prompts', selectedPrompt.id), { commentsCount: updatedCount });
      onShowToast('התגובה נוספה בהצלחה!', 'success');
    } catch (err: any) {
      if (err?.code === 'not-found' && selectedPrompt.id.startsWith('seed-comm-')) {
        onShowToast('התגובה נוספה בהצלחה!', 'success');
        return;
      }
      console.error('Failed to post comment:', err);
      setComments(previousComments);
      setSelectedPrompt(prev => prev ? { ...prev, commentsCount: previousCount } : prev);
      setPrompts(prev => prev.map(p => p.id === selectedPrompt.id ? { ...p, commentsCount: previousCount } : p));
      onShowToast('לא הצלחנו לשמור את התגובה בענן. נסה שוב.', 'error');
    }
  };

  const deleteComment = async (commentId: string) => {
    if (!selectedPrompt) return;
    setComments(comments.filter(c => c.id !== commentId));
    const updatedCount = Math.max(0, (selectedPrompt.commentsCount || 1) - 1);
    setSelectedPrompt({ ...selectedPrompt, commentsCount: updatedCount });
    setPrompts(prompts.map(p => p.id === selectedPrompt.id ? { ...p, commentsCount: updatedCount } : p));
    onShowToast('התגובה נמחקה', 'info');

    try {
      await deleteDoc(doc(db, 'public_prompts', selectedPrompt.id, 'comments', commentId));
      await updateDoc(doc(db, 'public_prompts', selectedPrompt.id), { commentsCount: updatedCount });
    } catch {}
  };

  const handlePublishSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsPublishing(true);

    try {
      const user = await ensureAuthenticatedForCommunity('לפרסם פרומפט לקהילה');
      if (!user) {
        setIsPublishing(false);
        return;
      }

      let title = publishForm.title.trim();
      let content = publishForm.content.trim();
      let description = publishForm.description.trim();
      let tags = publishForm.tags.split(',').map(t => t.trim()).filter(Boolean);
      let cats = publishForm.categories;
      let type: PromptType = publishForm.type;
      let imageModel = publishForm.imageModel;
      let aspectRatio = publishForm.aspectRatio;
      let negativePrompt = publishForm.negativePrompt;
      let codeLanguage = publishForm.codeLanguage;

      if (publishSource === 'saved' && selectedSavedPromptId) {
        const saved = userPrompts.find(p => p.id === selectedSavedPromptId);
        if (saved) {
          title = saved.title;
          content = saved.content;
          description = saved.description || description;
          tags = saved.tags && saved.tags.length > 0 ? saved.tags : tags;
          cats = saved.categories || [];
          type = saved.type || type;
          imageModel = saved.imageModel || imageModel;
          aspectRatio = saved.aspectRatio || aspectRatio;
          negativePrompt = saved.negativePrompt || negativePrompt;
          codeLanguage = saved.codeLanguage || codeLanguage;
        }
      }

      if (!title || !content) {
        onShowToast('נא להזין כותרת ותוכן לפרומפט', 'error');
        setIsPublishing(false);
        return;
      }

      const authorName = userProfile?.displayName || user.displayName || 'יוצר קהילה';
      const authorPhoto = userProfile?.photoURL || user.photoURL || '';
      const authorId = user.uid;

      const newPublicPrompt: PublicPrompt = {
        id: 'pub_' + Date.now(),
        title,
        content,
        description,
        platform: type === 'image' ? imageModel : type === 'code' ? codeLanguage : 'ChatGPT / Claude',
        tags,
        categories: cats,
        type,
        ...(type === 'image'
          ? { imageModel, aspectRatio, ...(negativePrompt ? { negativePrompt } : {}) }
          : {}),
        ...(type === 'code' ? { codeLanguage } : {}),
        folder: 'Community',
        projectId: null,
        favorite: false,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        useCount: 1,
        authorId,
        authorName,
        authorPhoto,
        likes: [authorId],
        ratings: {},
        ratingsCount: 0,
        averageRating: 0,
        commentsCount: 0,
        trendingScore: 100,
        language: 'he'
      };

      const firestorePayload = Object.fromEntries(
        Object.entries(newPublicPrompt).filter(([, value]) => value !== undefined)
      );
      await setDoc(doc(db, 'public_prompts', newPublicPrompt.id), firestorePayload);

      setPrompts(prev => [newPublicPrompt, ...prev]);
      setIsPublishModalOpen(false);
      setPublishForm({
        title: '',
        description: '',
        content: '',
        tags: '',
        categories: [],
        type: 'text',
        imageModel: 'Midjourney v6',
        aspectRatio: '16:9',
        negativePrompt: '',
        codeLanguage: 'TypeScript',
      });
      setSelectedSavedPromptId('');

      const scoreRes = recordScoreAction('publish_prompt');
      if (scoreRes.unlockedAchievements.length > 0) {
        onShowToast(`הפרומפט פורסם לקהילה! נפתח הישג: ${scoreRes.unlockedAchievements.map(a => a.title).join(', ')} 🏆`, 'success');
      } else {
        onShowToast('הפרומפט פורסם בהצלחה לקהילה! 🎉 (+50 נק\')', 'success');
      }
    } catch (err) {
      console.error('Failed to publish public prompt:', err);
      onShowToast('שגיאה בפרסום הפרומפט לקהילה. בדוק חיבור ונסה שוב.', 'error');
    } finally {
      setIsPublishing(false);
    }
  };

  const renderTypeBadge = (type?: PromptType) => {
    switch (type) {
      case 'image':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-purple-50 dark:bg-purple-950/40 text-purple-700 dark:text-purple-300 border border-purple-200/60 dark:border-purple-800/40 shrink-0 whitespace-nowrap">
            <ImageIcon className="w-3 h-3 text-purple-500 shrink-0" />
            <span>תמונה AI</span>
          </span>
        );
      case 'code':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border border-emerald-200/60 dark:border-emerald-800/40 shrink-0 whitespace-nowrap">
            <Code2 className="w-3 h-3 text-emerald-500 shrink-0" />
            <span>קוד</span>
          </span>
        );
      default:
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-blue-50 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300 border border-blue-200/60 dark:border-blue-800/40 shrink-0 whitespace-nowrap">
            <FileText className="w-3 h-3 text-blue-500 shrink-0" />
            <span>טקסט / LLM</span>
          </span>
        );
    }
  };

  if (loading) {
    return (
      <div className="p-16 flex flex-col items-center justify-center gap-3">
        <Loader2 className="w-10 h-10 animate-spin text-indigo-500" />
        <span className="text-sm font-bold text-slate-500">טוען את מרכז הגילוי והשיתוף...</span>
      </div>
    );
  }

  const openPromptDetail = (p: PublicPrompt, initialTab: 'content' | 'comments' = 'content') => {
    setDetailMobileTab(initialTab);
    setSelectedPrompt(p);
    loadComments(p.id);
  };

  const activeQuickMenuPrompt = quickMenuState
    ? prompts.find(p => p.id === quickMenuState.prompt.id) || quickMenuState.prompt
    : null;

  return (
    <div
      className="h-full overflow-y-auto bg-slate-50/60 dark:bg-[#0a0a0a] pb-[calc(5.5rem+env(safe-area-inset-bottom))] md:pb-8"
      dir="rtl"
      onScroll={() => {
        if (quickMenuState) setQuickMenuState(null);
      }}
    >
      {/* Top Banner Header (scrolls naturally on mobile so cards have full breathing room) */}
      <div className="px-4 pt-4 pb-3 sm:px-6 sm:pt-6 sm:pb-4 bg-white dark:bg-[#111] border-b border-slate-200/80 dark:border-white/10">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3.5 sm:gap-4">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
              <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-2xl bg-gradient-to-tr from-indigo-600 to-purple-600 flex items-center justify-center text-white shadow-md shadow-indigo-500/20 shrink-0">
                <Sparkles className="w-4 h-4 sm:w-5 sm:h-5" />
              </div>
              <div className="min-w-0">
                <h2 className="text-lg sm:text-2xl font-black text-slate-900 dark:text-white flex items-center gap-2 truncate">
                  <span className="truncate">קהילה וגילוי</span>
                  <span className="text-[11px] sm:text-xs px-2 py-0.5 bg-indigo-50 dark:bg-indigo-900/30 text-indigo-600 dark:text-indigo-400 font-bold rounded-full shrink-0">
                    {prompts.length}
                  </span>
                </h2>
                <p className="hidden sm:block text-xs text-slate-500 dark:text-slate-400">
                  גלה פרומפטים לפי קטגוריות ותגיות, צפה בפרומפטים ששותפו איתך אישית ונהל את הקישורים שיצרת.
                </p>
              </div>
            </div>

            {/* Mobile Primary Publish CTA */}
            <button
              type="button"
              onClick={() => setIsPublishModalOpen(true)}
              className="lg:hidden inline-flex items-center justify-center gap-1.5 min-h-[44px] px-4 bg-indigo-600 hover:bg-indigo-700 active:scale-95 text-white rounded-xl text-xs font-bold shadow-md shadow-indigo-500/20 transition-all shrink-0"
            >
              <Plus className="w-4 h-4" />
              <span>פרסם</span>
            </button>
          </div>

          <div className="flex items-center gap-2.5">
            {/* Discovery Hub 4-Tab Switcher */}
            <div className="grid grid-cols-2 sm:grid-cols-4 lg:flex items-center gap-1.5 p-1 w-full lg:w-auto rounded-2xl bg-slate-100 dark:bg-white/5 border border-slate-200/70 dark:border-white/10">
              <button
                type="button"
                onClick={() => setActiveTab('discover')}
                className={`min-h-[44px] lg:min-h-[38px] px-2 sm:px-3.5 py-2 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition-all active:scale-[0.98] whitespace-nowrap ${
                  activeTab === 'discover'
                    ? 'bg-white dark:bg-[#222] text-indigo-600 dark:text-indigo-400 shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                <Globe className="w-4 h-4 sm:w-3.5 sm:h-3.5 shrink-0" />
                <span className="truncate">גילוי</span>
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('packs')}
                className={`min-h-[44px] lg:min-h-[38px] px-2 sm:px-3.5 py-2 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition-all active:scale-[0.98] whitespace-nowrap ${
                  activeTab === 'packs'
                    ? 'bg-white dark:bg-[#222] text-indigo-600 dark:text-indigo-400 shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                <Package className="w-4 h-4 sm:w-3.5 sm:h-3.5 shrink-0" />
                <span className="truncate">ערכות נבחרות</span>
              </button>
              <button
                type="button"
                onClick={() => { setActiveTab('shared_with_me'); loadPrivateShares(); }}
                className={`min-h-[44px] lg:min-h-[38px] px-2 sm:px-3.5 py-2 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition-all active:scale-[0.98] whitespace-nowrap ${
                  activeTab === 'shared_with_me'
                    ? 'bg-white dark:bg-[#222] text-indigo-600 dark:text-indigo-400 shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                <Users className="w-4 h-4 sm:w-3.5 sm:h-3.5 shrink-0" />
                <span className="truncate">שותפו איתי</span>
                {sharedWithMe.length > 0 && (
                  <span className="px-1.5 py-0.5 rounded-full bg-indigo-600 text-white text-[10px] leading-none shrink-0 tabular-nums">
                    {sharedWithMe.length}
                  </span>
                )}
              </button>
              <button
                type="button"
                onClick={() => { setActiveTab('my_shares'); loadPrivateShares(); }}
                className={`min-h-[44px] lg:min-h-[38px] px-2 sm:px-3.5 py-2 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition-all active:scale-[0.98] whitespace-nowrap ${
                  activeTab === 'my_shares'
                    ? 'bg-white dark:bg-[#222] text-indigo-600 dark:text-indigo-400 shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                <Link2 className="w-4 h-4 sm:w-3.5 sm:h-3.5 shrink-0" />
                <span className="truncate">השיתופים שלי</span>
              </button>
            </div>

            {/* Desktop Primary Publish CTA */}
            <button
              type="button"
              onClick={() => setIsPublishModalOpen(true)}
              className="hidden lg:flex items-center gap-2 px-4 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-bold shadow-md shadow-indigo-500/20 transition-all hover:scale-105 shrink-0"
            >
              <Plus className="w-4 h-4" />
              <span>פרסם לקהילה</span>
            </button>
          </div>
        </div>
      </div>

      {/* Compact Sticky Search & Filter Bar (Discover Tab) */}
      {activeTab === 'discover' && (
        <>
          <div className="sticky top-0 z-20 px-4 py-2 sm:px-6 sm:py-3.5 bg-white/95 dark:bg-[#111]/95 backdrop-blur-md border-b border-slate-200/80 dark:border-white/10 shadow-2xs">
            {/* Mobile Clean Single-Row Toolbar: Roomy Search + Bottom-Drawer Filter Trigger */}
            <div className="flex items-center gap-2 md:hidden">
              <div className="relative flex-1 min-w-0">
                <Search className="w-4 h-4 absolute start-3.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={e => setSearchQuery(e.target.value)}
                  placeholder="חיפוש בקהילה..."
                  aria-label="חיפוש פרומפטים בקהילה"
                  className="w-full min-h-[44px] ps-10 pe-11 py-2.5 bg-slate-100 dark:bg-white/5 border border-transparent focus:border-indigo-500 rounded-xl text-sm outline-none text-slate-900 dark:text-white"
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => setSearchQuery('')}
                    aria-label="נקה חיפוש"
                    className="absolute end-0 top-1/2 -translate-y-1/2 min-w-[44px] min-h-[44px] flex items-center justify-center text-slate-400 hover:text-slate-600 active:scale-95"
                  >
                    <X className="w-4 h-4" />
                  </button>
                )}
              </div>

              <button
                type="button"
                onClick={() => setIsMobileFiltersOpen(true)}
                aria-haspopup="dialog"
                aria-expanded={isMobileFiltersOpen}
                className={`min-h-[44px] min-w-[44px] px-3.5 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 border transition-all shrink-0 active:scale-95 ${
                  activeFilterCount > 0
                    ? 'bg-indigo-600 border-indigo-600 text-white shadow-xs'
                    : 'bg-slate-100 dark:bg-white/5 border-transparent text-slate-700 dark:text-slate-300'
                }`}
              >
                <SlidersHorizontal className="w-4 h-4 shrink-0" />
                <span>סינון</span>
                {activeFilterCount > 0 && (
                  <span className="min-w-[20px] h-[20px] px-1 rounded-full bg-white text-indigo-700 text-[11px] font-black flex items-center justify-center">
                    {activeFilterCount}
                  </span>
                )}
              </button>
            </div>

            {/* Desktop Full Inline Filter Bar */}
            <div className="hidden md:block">
            <div className="flex items-center justify-between gap-3">
              {/* Type Pills */}
              <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar scroll-strip-x">
                {[
                  { id: 'all', label: 'כל הסוגים', icon: <Sparkles className="w-3.5 h-3.5" /> },
                  { id: 'text', label: '📝 טקסט / LLM', icon: <FileText className="w-3.5 h-3.5" /> },
                  { id: 'image', label: '🎨 תמונות AI', icon: <ImageIcon className="w-3.5 h-3.5" /> },
                  { id: 'code', label: '💻 קוד ותכנות', icon: <Code2 className="w-3.5 h-3.5" /> },
                ].map(tab => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setTypeFilter(tab.id as any)}
                    className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold transition-all whitespace-nowrap ${
                      typeFilter === tab.id
                        ? 'bg-indigo-600 text-white shadow-xs'
                        : 'bg-slate-100 dark:bg-white/5 text-slate-600 dark:text-slate-400 hover:bg-slate-200 dark:hover:bg-white/10'
                    }`}
                  >
                    {tab.icon}
                    <span>{tab.label}</span>
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => setFollowingOnly(v => !v)}
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold transition-all whitespace-nowrap tabular-nums ${
                    followingOnly
                      ? 'bg-emerald-600 text-white shadow-xs'
                      : 'bg-slate-100 dark:bg-white/5 text-slate-600 dark:text-slate-400 hover:bg-slate-200 dark:hover:bg-white/10'
                  }`}
                >
                  <UserCheck className="w-3.5 h-3.5" />
                  <span>נעקבים ({following.length})</span>
                </button>
              </div>

              {/* Search & Sort */}
              <div className="flex items-center gap-2">
                <div className="relative w-64">
                  <Search className="w-3.5 h-3.5 absolute start-3 top-1/2 -translate-y-1/2 text-slate-400" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={e => setSearchQuery(e.target.value)}
                    placeholder="חיפוש לפי כותרת, תגית, פלטפורמה או יוצר..."
                    className="w-full ps-8 pe-8 py-1.5 bg-slate-100 dark:bg-white/5 border border-transparent focus:border-indigo-500 rounded-xl text-xs outline-none text-slate-900 dark:text-white"
                  />
                  {searchQuery && (
                    <button type="button" onClick={() => setSearchQuery('')} className="absolute end-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600">
                      <X className="w-3 h-3" />
                    </button>
                  )}
                </div>

                <div className="flex bg-slate-100 dark:bg-white/5 p-1 rounded-xl shrink-0">
                  {[
                    { id: 'trending', label: '🔥 חם' },
                    { id: 'top_rated', label: '⭐ מדורגים' },
                    { id: 'popular', label: '❤️ פופולרי' },
                    { id: 'recent', label: '⏱️ חדשים' }
                  ].map(f => (
                    <button
                      key={f.id}
                      type="button"
                      onClick={() => setSortFilter(f.id as any)}
                      className={`px-2.5 py-1 text-xs font-bold rounded-lg transition-all ${
                        sortFilter === f.id
                          ? 'bg-white dark:bg-[#222] text-indigo-600 dark:text-indigo-400 shadow-xs'
                          : 'text-slate-500 hover:text-slate-700 dark:hover:text-slate-300'
                      }`}
                    >
                      {f.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Category Filter Pills */}
            <div className="mt-3 flex items-center gap-1.5 overflow-x-auto no-scrollbar scroll-strip-x pb-1 text-xs">
              <span className="text-[11px] font-bold text-slate-400 flex items-center gap-1 shrink-0">
                <Layers className="w-3 h-3 text-indigo-500" /> קטגוריות:
              </span>
              <button
                type="button"
                onClick={() => setSelectedCategory('all')}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition-all shrink-0 ${
                  selectedCategory === 'all'
                    ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-900'
                    : 'bg-slate-100 dark:bg-white/5 text-slate-600 dark:text-slate-400 hover:bg-slate-200'
                }`}
              >
                הכל
              </button>
              {categories.map(cat => {
                const isSel = selectedCategory === cat.id;
                return (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => setSelectedCategory(isSel ? 'all' : cat.id)}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition-all shrink-0 border flex items-center gap-1 ${
                      isSel
                        ? 'text-white shadow-2xs'
                        : 'bg-white dark:bg-white/5 text-slate-600 dark:text-slate-300 border-slate-200/80 dark:border-white/10'
                    }`}
                    style={isSel ? { backgroundColor: cat.color, borderColor: cat.color } : {}}
                  >
                    <span className="w-1.5 h-1.5 rounded-full" style={{ backgroundColor: isSel ? '#fff' : cat.color }} />
                    <span>{cat.name.replace(/\s*\([^)]*\)/, '')}</span>
                  </button>
                );
              })}
            </div>

            {/* Multi-Tag Filter Chips */}
            <div className="mt-2 flex items-center gap-1.5 overflow-x-auto no-scrollbar scroll-strip-x pb-0.5 text-xs">
              <span className="text-[11px] font-bold text-slate-400 flex items-center gap-1 shrink-0">
                <Tag className="w-3 h-3" /> תגיות (בחירה מרובה):
              </span>
              {allCommunityTags.slice(0, 20).map(tag => {
                const isSelected = selectedTags.includes(tag);
                return (
                  <button
                    key={tag}
                    type="button"
                    onClick={() => toggleCommunityTag(tag)}
                    className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-medium transition-colors shrink-0 ${
                      isSelected
                        ? 'bg-indigo-600 text-white font-bold shadow-xs'
                        : 'bg-slate-100 hover:bg-slate-200 dark:bg-white/5 dark:hover:bg-white/10 text-slate-600 dark:text-slate-400'
                    }`}
                  >
                    <span>#{tag}</span>
                    {isSelected && <X className="w-3 h-3" />}
                  </button>
                );
              })}
              {(selectedTags.length > 0 || selectedCategory !== 'all' || typeFilter !== 'all' || searchQuery) && (
                <button
                  type="button"
                  onClick={() => {
                    setSelectedTags([]);
                    setSelectedCategory('all');
                    setTypeFilter('all');
                    setSearchQuery('');
                  }}
                  className="text-[11px] font-bold text-rose-500 hover:underline px-2 shrink-0"
                >
                  נקה הכל
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Mobile Quick Sort & Active Filter Strip (scrolls naturally so sticky chrome stays <= 15% of viewport) */}
        <div className="flex items-center gap-2 overflow-x-auto no-scrollbar scroll-strip-x touch-pan-x snap-x px-4 py-2 bg-white/80 dark:bg-[#111]/80 border-b border-slate-200/70 dark:border-white/5 md:hidden">
          {[
            { id: 'trending', label: '🔥 חם' },
            { id: 'top_rated', label: '⭐ מדורגים' },
            { id: 'popular', label: '❤️ פופולרי' },
            { id: 'recent', label: '⏱️ חדשים' }
          ].map(f => (
            <button
              key={f.id}
              type="button"
              onClick={() => setSortFilter(f.id as any)}
              className={`min-h-[44px] px-3.5 py-2 text-xs font-bold rounded-xl transition-all shrink-0 snap-start active:scale-95 ${
                sortFilter === f.id
                  ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-900 shadow-2xs'
                  : 'bg-slate-100 dark:bg-white/5 text-slate-600 dark:text-slate-400'
              }`}
            >
              {f.label}
            </button>
          ))}

          {typeFilter !== 'all' && (
            <button
              type="button"
              onClick={() => setTypeFilter('all')}
              className="min-h-[44px] inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold bg-indigo-50 dark:bg-indigo-950/40 text-indigo-700 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800/60 shrink-0 snap-start active:scale-95"
            >
              <span>{typeFilter === 'text' ? 'טקסט / LLM' : typeFilter === 'image' ? 'תמונות AI' : 'קוד'}</span>
              <X className="w-3.5 h-3.5" />
            </button>
          )}

          {selectedCategory !== 'all' && (
            <button
              type="button"
              onClick={() => setSelectedCategory('all')}
              className="min-h-[44px] inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold bg-indigo-50 dark:bg-indigo-950/40 text-indigo-700 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800/60 shrink-0 snap-start active:scale-95"
            >
              <span>
                {categories.find(c => c.id === selectedCategory)?.name.replace(/\s*\([^)]*\)/, '') || selectedCategory}
              </span>
              <X className="w-3.5 h-3.5" />
            </button>
          )}

          {selectedTags.map(tag => (
            <button
              key={tag}
              type="button"
              onClick={() => toggleCommunityTag(tag)}
              className="min-h-[44px] inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full text-xs font-bold bg-indigo-600 text-white shadow-xs whitespace-nowrap shrink-0 snap-start active:scale-95"
            >
              <span>#{tag}</span>
              <X className="w-3.5 h-3.5" />
            </button>
          ))}

          {(activeFilterCount > 0 || searchQuery) && (
            <button
              type="button"
              onClick={() => {
                setSelectedTags([]);
                setSelectedCategory('all');
                setTypeFilter('all');
                setSearchQuery('');
              }}
              className="min-h-[44px] px-3.5 py-2 text-xs font-bold text-rose-600 dark:text-rose-400 bg-rose-50 dark:bg-rose-950/30 rounded-xl shrink-0 ms-auto snap-start active:scale-95"
            >
              נקה הכל
            </button>
          )}
        </div>
        </>
      )}

      {/* Main Content Area */}
      <div className="p-4 sm:p-6 space-y-6 sm:space-y-8">
        {/* TAB 1: PUBLIC DISCOVERY */}
        {activeTab === 'discover' && (
          <>
            {selectedTags.length === 0 && selectedCategory === 'all' && !searchQuery && typeFilter === 'all' && (
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Flame className="w-4 h-4 sm:w-5 sm:h-5 text-amber-500 shrink-0" />
                    <h3 className="text-sm sm:text-base font-black text-slate-900 dark:text-white">
                      נבחרים וטרנדיים השבוע
                    </h3>
                  </div>
                  <span className="text-[11px] sm:text-xs font-bold text-indigo-600 dark:text-indigo-400 shrink-0">
                    החלק לצפייה ←
                  </span>
                </div>

                {/* Horizontal Snap Carousel on Mobile, 3-Col Grid on Desktop */}
                <div className="flex md:grid md:grid-cols-3 gap-3 sm:gap-4 overflow-x-auto md:overflow-visible no-scrollbar scroll-strip-x touch-pan-x snap-x snap-mandatory pb-2 -mx-4 px-4 md:mx-0 md:px-0">
                  {showcasePrompts.map((p, idx) => (
                    <div
                      key={p.id}
                      onClick={() => openPromptDetail(p)}
                      className="w-[86vw] max-w-[340px] md:w-auto md:max-w-none min-w-0 shrink-0 snap-center relative group bg-gradient-to-br from-white via-indigo-50/25 to-purple-50/35 dark:from-[#151515] dark:via-[#151520] dark:to-[#1a1525] border border-indigo-200/80 dark:border-indigo-900/50 rounded-2xl p-3.5 sm:p-4 shadow-sm transition-all duration-300 ease-out will-change-transform hover:scale-[1.02] hover:-translate-y-0.5 hover:shadow-xl hover:shadow-indigo-500/15 dark:hover:shadow-indigo-500/20 cursor-pointer flex flex-col justify-between"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center justify-between gap-2 mb-2.5">
                          <span className="inline-flex items-center gap-1 text-[11px] font-black px-2 py-0.5 rounded-lg bg-amber-100 dark:bg-amber-950/50 text-amber-700 dark:text-amber-300 shrink-0 whitespace-nowrap">
                            <Award className="w-3.5 h-3.5" />
                            #{idx + 1} בטרנדינג
                          </span>
                          <div className="flex items-center gap-1 shrink-0">
                            {renderTypeBadge(p.type)}
                            <button
                              type="button"
                              onClick={(e) => handleOpenQuickMenu(p, `showcase-${p.id}`, e)}
                              aria-label="תפריט פעולות מהירות"
                              aria-haspopup="menu"
                              aria-expanded={quickMenuState?.menuKey === `showcase-${p.id}`}
                              title="פעולות מהירות"
                              className={`min-w-[44px] min-h-[44px] md:min-w-[34px] md:min-h-[34px] -me-1.5 md:me-0 rounded-xl flex items-center justify-center touch-manipulation transition-all active:scale-95 ${
                                quickMenuState?.menuKey === `showcase-${p.id}`
                                  ? 'bg-indigo-600 text-white shadow-xs'
                                  : 'bg-white/80 dark:bg-white/10 text-slate-600 dark:text-slate-300 hover:bg-indigo-50 hover:text-indigo-600 dark:hover:bg-white/15'
                              }`}
                            >
                              <MoreVertical className="w-4 h-4" />
                            </button>
                          </div>
                        </div>

                        <h4 className="text-[15px] sm:text-sm font-bold text-slate-900 dark:text-white group-hover:text-indigo-600 dark:group-hover:text-indigo-400 transition-colors line-clamp-2 sm:line-clamp-1 leading-snug">
                          {p.title}
                        </h4>
                        <p className="text-[13px] sm:text-xs text-slate-600 dark:text-slate-400 line-clamp-2 mt-1.5 mb-3 leading-relaxed">
                          {p.description || p.content}
                        </p>

                        {p.tags && p.tags.length > 0 && (
                          <div
                            className="flex items-center gap-2 overflow-x-auto no-scrollbar scroll-strip-x touch-pan-x snap-x -mx-1 px-1 py-0.5 mb-3"
                            onClick={(e) => e.stopPropagation()}
                          >
                            {p.tags.map(tag => (
                              <button
                                key={tag}
                                type="button"
                                onClick={(e) => { e.stopPropagation(); toggleCommunityTag(tag); }}
                                className={`min-h-[44px] md:min-h-[30px] px-3.5 md:px-2.5 py-1.5 md:py-1 rounded-full text-xs md:text-[11px] font-medium transition-colors whitespace-nowrap shrink-0 snap-start active:scale-95 ${
                                  selectedTags.includes(tag)
                                    ? 'bg-indigo-600 text-white font-bold shadow-xs'
                                    : 'bg-white/90 dark:bg-white/10 text-slate-600 dark:text-slate-300 border border-slate-200/70 dark:border-white/10 hover:text-indigo-600'
                                }`}
                              >
                                #{tag}
                              </button>
                            ))}
                          </div>
                        )}
                      </div>

                      <div className="pt-3 border-t border-slate-200/60 dark:border-white/10 space-y-2.5">
                        <div className="flex items-center justify-between gap-2 text-xs text-slate-500 font-medium">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setSelectedCreatorId(p.authorId);
                            }}
                            className="truncate hover:text-indigo-600 dark:hover:text-indigo-400 font-semibold transition-colors text-right"
                          >
                            {p.authorName}
                          </button>
                          <div className="flex items-center gap-2.5 shrink-0 text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                            {(() => {
                              const stats = getRatingStats(p);
                              return (
                                <span className="inline-flex items-center gap-1 font-bold text-amber-600 dark:text-amber-400">
                                  <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />
                                  <span>{stats.count > 0 ? stats.avg.toFixed(1) : '—'}</span>
                                  {stats.count > 0 && <span className="text-slate-400 font-normal">({stats.count})</span>}
                                </span>
                              );
                            })()}
                            <span className="inline-flex items-center gap-1">
                              <Heart className="w-3.5 h-3.5 text-rose-400" />
                              <span>{p.likes?.length || 0}</span>
                            </span>
                          </div>
                        </div>
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={(e) => handleImport(p, e)}
                            className="flex-1 min-h-[44px] md:min-h-[38px] px-3.5 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-1.5 shadow-xs active:scale-[0.98]"
                          >
                            <Download className="w-4 h-4 md:w-3.5 md:h-3.5 shrink-0" />
                            <span>שמור</span>
                          </button>
                          <button
                            type="button"
                            onClick={(e) => handleQuickCopy(p.content, p.id, e)}
                            className="min-w-[44px] min-h-[44px] md:min-w-[38px] md:min-h-[38px] rounded-xl bg-white dark:bg-white/10 border border-slate-200/80 dark:border-white/10 text-slate-600 dark:text-slate-200 hover:text-slate-900 dark:hover:text-white transition-colors flex items-center justify-center shrink-0 active:scale-95"
                            title="העתק פרומפט"
                            aria-label="העתק פרומפט"
                          >
                            {copiedPromptId === p.id ? <Check className="w-4 h-4 text-emerald-500" /> : <Copy className="w-4 h-4" />}
                          </button>
                          <button
                            type="button"
                            onClick={(e) => handleOpenReport(p, e)}
                            className="min-w-[44px] min-h-[44px] md:min-w-[38px] md:min-h-[38px] rounded-xl bg-white dark:bg-white/10 border border-slate-200/80 dark:border-white/10 text-slate-400 hover:text-rose-500 transition-colors flex items-center justify-center shrink-0 active:scale-95"
                            title="דווח"
                            aria-label="דווח על פרומפט"
                          >
                            <Flag className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div className="space-y-3.5 sm:space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-extrabold text-slate-700 dark:text-slate-300">
                  כל הפרומפטים הציבוריים ({filteredPrompts.length})
                </h3>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5 sm:gap-5">
                <AnimatePresence>
                  {filteredPrompts.map(p => (
                    <motion.div
                      layout
                      key={p.id}
                      initial={{ opacity: 0, y: 12 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, scale: 0.96 }}
                      onClick={() => openPromptDetail(p)}
                      className="min-w-0 bg-white dark:bg-[#111] border border-slate-200/90 dark:border-white/10 rounded-2xl p-3.5 sm:p-5 transition-all duration-300 ease-out will-change-transform hover:scale-[1.02] hover:-translate-y-0.5 hover:shadow-xl hover:shadow-indigo-500/12 dark:hover:shadow-black/50 hover:border-indigo-300 dark:hover:border-indigo-700/70 cursor-pointer group flex flex-col justify-between"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center justify-between gap-2 mb-2.5 sm:mb-3">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setSelectedCreatorId(p.authorId);
                            }}
                            className="flex items-center gap-2.5 min-w-0 text-right group/author"
                          >
                            <div className="w-8 h-8 sm:w-9 sm:h-9 rounded-full overflow-hidden bg-slate-100 dark:bg-white/10 shrink-0">
                              {p.authorPhoto ? (
                                <img src={p.authorPhoto} alt="" className="w-full h-full object-cover" />
                              ) : (
                                <UserIcon className="w-4 h-4 m-2 sm:m-2.5 text-slate-400" />
                              )}
                            </div>
                            <div className="min-w-0">
                              <div className="text-xs font-bold text-slate-800 dark:text-slate-200 group-hover/author:text-indigo-600 dark:group-hover/author:text-indigo-400 truncate transition-colors">
                                {p.authorName}
                              </div>
                              <div className="text-[11px] text-slate-400 truncate">
                                {formatDistanceToNow(new Date(p.createdAt), { addSuffix: true, locale: he })}
                              </div>
                            </div>
                          </button>
                          <div className="flex items-center gap-1 shrink-0">
                            {renderTypeBadge(p.type)}
                            <button
                              type="button"
                              onClick={(e) => handleOpenQuickMenu(p, `card-${p.id}`, e)}
                              aria-label="תפריט פעולות מהירות"
                              aria-haspopup="menu"
                              aria-expanded={quickMenuState?.menuKey === `card-${p.id}`}
                              title="פעולות מהירות"
                              className={`min-w-[44px] min-h-[44px] md:min-w-[34px] md:min-h-[34px] -me-1.5 md:me-0 rounded-xl flex items-center justify-center touch-manipulation transition-all active:scale-95 ${
                                quickMenuState?.menuKey === `card-${p.id}`
                                  ? 'bg-indigo-600 text-white shadow-xs'
                                  : 'bg-slate-100/80 dark:bg-white/5 text-slate-600 dark:text-slate-300 hover:bg-indigo-50 hover:text-indigo-600 dark:hover:bg-white/10'
                              }`}
                            >
                              <MoreVertical className="w-4 h-4" />
                            </button>
                          </div>
                        </div>

                        <h4 className="text-[15px] sm:text-base font-bold text-slate-900 dark:text-white group-hover:text-indigo-600 dark:group-hover:text-indigo-400 transition-colors mb-1.5 line-clamp-2 leading-snug">
                          {p.title}
                        </h4>

                        <p className="text-[13px] text-slate-600 dark:text-slate-400 line-clamp-3 mb-3 leading-relaxed">
                          {p.description || p.content}
                        </p>

                        {p.tags && p.tags.length > 0 && (
                          <div
                            className="flex items-center gap-2 overflow-x-auto no-scrollbar scroll-strip-x touch-pan-x snap-x -mx-1 px-1 py-0.5 mb-3.5"
                            onClick={(e) => e.stopPropagation()}
                          >
                            {p.tags.map(tag => (
                              <button
                                key={tag}
                                type="button"
                                onClick={(e) => { e.stopPropagation(); toggleCommunityTag(tag); }}
                                className={`min-h-[44px] md:min-h-[30px] px-3.5 md:px-2.5 py-1.5 md:py-1 rounded-full text-xs md:text-[11px] font-medium transition-colors whitespace-nowrap shrink-0 snap-start active:scale-95 ${
                                  selectedTags.includes(tag)
                                    ? 'bg-indigo-600 text-white font-bold shadow-xs'
                                    : 'bg-slate-100 dark:bg-white/5 text-slate-600 dark:text-slate-300 border border-slate-200/60 dark:border-white/10 hover:bg-indigo-50 hover:text-indigo-600'
                                }`}
                              >
                                #{tag}
                              </button>
                            ))}
                          </div>
                        )}
                      </div>

                      <div className="pt-3 border-t border-slate-100 dark:border-white/5 space-y-2.5">
                        {/* Interactive Community Star Rating Row */}
                        {(() => {
                          const stats = getRatingStats(p);
                          const hoveredStar = ratingHoverMap[p.id] || 0;
                          const displayStars = hoveredStar || stats.userRating || Math.round(stats.avg);
                          return (
                            <div
                              onClick={(e) => e.stopPropagation()}
                              className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-xl bg-slate-50/90 dark:bg-white/[0.03] border border-slate-200/60 dark:border-white/5"
                            >
                              <div className="flex items-center gap-0.5" onMouseLeave={() => setRatingHoverMap(prev => ({ ...prev, [p.id]: 0 }))}>
                                {[1, 2, 3, 4, 5].map(starVal => {
                                  const isFilled = starVal <= displayStars;
                                  return (
                                    <button
                                      key={starVal}
                                      type="button"
                                      onClick={(e) => handleRatePrompt(p, starVal, e)}
                                      onMouseEnter={() => setRatingHoverMap(prev => ({ ...prev, [p.id]: starVal }))}
                                      aria-label={`דרג ${starVal} מתוך 5 כוכבים`}
                                      title={`דרג ${starVal} כוכבים`}
                                      className="min-w-[38px] min-h-[44px] md:min-w-[24px] md:min-h-[26px] flex items-center justify-center rounded-lg transition-transform hover:scale-110 active:scale-95"
                                    >
                                      <Star
                                        className={`w-4 h-4 md:w-3.5 md:h-3.5 transition-colors ${
                                          isFilled
                                            ? hoveredStar > 0 || stats.userRating > 0
                                              ? 'fill-amber-400 text-amber-400'
                                              : 'fill-amber-400/80 text-amber-400/80'
                                            : 'text-slate-300 dark:text-slate-600'
                                        }`}
                                      />
                                    </button>
                                  );
                                })}
                              </div>
                              <div className="text-[11px] font-bold text-slate-600 dark:text-slate-300 tabular-nums flex items-center gap-1 shrink-0">
                                {stats.count > 0 ? (
                                  <>
                                    <span className="text-amber-600 dark:text-amber-400">{stats.avg.toFixed(1)}</span>
                                    <span className="text-slate-400 font-medium">({stats.count})</span>
                                  </>
                                ) : (
                                  <span className="text-slate-400 font-medium">דרג ראשון</span>
                                )}
                                {stats.userRating > 0 && (
                                  <span className="text-[10px] text-indigo-600 dark:text-indigo-400 ms-1">
                                    · שלך {stats.userRating}★
                                  </span>
                                )}
                              </div>
                            </div>
                          );
                        })()}

                        <div className="flex items-center justify-between gap-2">
                          <div className="text-xs text-slate-500 font-medium truncate tabular-nums">
                            {p.useCount ? `${p.useCount} שימושים` : 'חדש'}
                          </div>
                          <div className="flex items-center gap-2 shrink-0 text-xs">
                            <button
                              type="button"
                              onClick={(e) => toggleLike(p, e)}
                              aria-label="אהבתי"
                              className={`min-h-[44px] min-w-[44px] md:min-h-[36px] md:min-w-[36px] px-2.5 rounded-xl border flex items-center justify-center gap-1.5 font-bold tabular-nums transition-all active:scale-95 ${
                                auth.currentUser?.uid && p.likes?.includes(auth.currentUser.uid)
                                  ? 'bg-red-50 dark:bg-red-950/30 border-red-200 dark:border-red-900/50 text-red-500'
                                  : 'bg-slate-50 dark:bg-white/5 border-slate-200/70 dark:border-white/10 text-slate-500 hover:text-red-500'
                              }`}
                            >
                              <Heart className={`w-4 h-4 ${auth.currentUser?.uid && p.likes?.includes(auth.currentUser.uid) ? 'fill-red-500' : ''}`} />
                              <span>{p.likes?.length || 0}</span>
                            </button>
                            <button
                              type="button"
                              onClick={(e) => { e.stopPropagation(); openPromptDetail(p, 'comments'); }}
                              aria-label="צפה בתגובות"
                              className="min-h-[44px] min-w-[44px] md:min-h-[36px] md:min-w-[36px] px-2.5 rounded-xl border bg-slate-50 dark:bg-white/5 border-slate-200/70 dark:border-white/10 text-slate-500 hover:text-indigo-600 dark:hover:text-indigo-400 flex items-center justify-center gap-1.5 font-bold tabular-nums transition-all active:scale-95"
                            >
                              <MessageSquare className="w-4 h-4" />
                              <span>{p.commentsCount || 0}</span>
                            </button>
                            <button
                              type="button"
                              onClick={(e) => handleOpenReport(p, e)}
                              className="min-h-[44px] min-w-[44px] md:min-h-[36px] md:min-w-[36px] rounded-xl border bg-slate-50 dark:bg-white/5 border-slate-200/70 dark:border-white/10 text-slate-400 hover:text-rose-500 hover:border-rose-200 dark:hover:border-rose-900/50 flex items-center justify-center transition-all active:scale-95"
                              title="דווח על תוכן פוגעני או ספאם"
                              aria-label="דווח על תוכן פוגעני או ספאם"
                            >
                              <Flag className="w-4 h-4" />
                            </button>
                          </div>
                        </div>

                        <div className="grid grid-cols-2 gap-2.5">
                          <button
                            type="button"
                            onClick={(e) => handleQuickCopy(p.content, p.id, e)}
                            className="min-h-[44px] md:min-h-[40px] py-2.5 px-3 bg-slate-100 hover:bg-slate-200 dark:bg-white/5 dark:hover:bg-white/10 text-slate-700 dark:text-slate-200 rounded-xl text-xs md:text-[13px] font-bold transition-all flex items-center justify-center gap-1.5 active:scale-[0.98]"
                          >
                            {copiedPromptId === p.id ? <Check className="w-4 h-4 text-emerald-500 shrink-0" /> : <Copy className="w-4 h-4 md:w-3.5 md:h-3.5 shrink-0" />}
                            <span className="truncate">{copiedPromptId === p.id ? 'הועתק!' : 'העתק'}</span>
                          </button>
                          <button
                            type="button"
                            onClick={(e) => handleImport(p, e)}
                            className="min-h-[44px] md:min-h-[40px] py-2.5 px-3 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs md:text-[13px] font-bold transition-all flex items-center justify-center gap-1.5 shadow-xs active:scale-[0.98]"
                          >
                            <Download className="w-4 h-4 md:w-3.5 md:h-3.5 shrink-0" />
                            <span className="truncate">שמור לספרייה</span>
                          </button>
                        </div>
                      </div>
                    </motion.div>
                  ))}
                </AnimatePresence>

                {filteredPrompts.length === 0 && (
                  <div className="col-span-full py-14 px-4 text-center bg-white dark:bg-[#111] rounded-3xl border border-slate-200 dark:border-white/10">
                    <Sparkles className="w-8 h-8 mx-auto text-slate-400 mb-2" />
                    <h4 className="text-sm font-bold text-slate-700 dark:text-slate-300">לא נמצאו פרומפטים תואמים</h4>
                    <p className="text-xs text-slate-500 mt-1">נסה לשנות את הסינון או לחפש מילות מפתח אחרות.</p>
                    <button
                      type="button"
                      onClick={() => { setTypeFilter('all'); setFollowingOnly(false); setSelectedCategory('all'); setSelectedTags([]); setSearchQuery(''); }}
                      className="mt-4 min-h-[44px] px-5 py-2.5 bg-indigo-50 dark:bg-indigo-900/30 text-indigo-600 dark:text-indigo-400 rounded-xl text-xs font-bold active:scale-95"
                    >
                      אפס סינונים
                    </button>
                  </div>
                )}
              </div>
            </div>
          </>
        )}

        {/* TAB: CURATED PROMPT PACKS */}
        {activeTab === 'packs' && (
          <div className="max-w-6xl mx-auto space-y-5">
            <div className="flex flex-wrap items-end justify-between gap-3">
              <div>
                <h2 className="text-lg sm:text-xl font-black text-slate-900 dark:text-white">
                  ערכות פרומפטים נבחרות (Prompt Packs)
                </h2>
                <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-1">
                  אוספים מקצועיים שמוכנים לייבוא בלחיצה אחת ישירות לתיקייה מסודרת בספרייה שלך.
                </p>
              </div>
              <div className="text-xs font-semibold text-slate-500 dark:text-slate-400 tabular-nums">
                {CURATED_PROMPT_PACKS.length} ערכות · {CURATED_PROMPT_PACKS.reduce((a, b) => a + b.prompts.length, 0)} פרומפטים
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-5">
              {CURATED_PROMPT_PACKS.map((pack) => {
                const isImported = !!importedPackIds[pack.id];
                const isFollowingCurator = following.includes(pack.curatorId);
                return (
                  <article
                    key={pack.id}
                    className="bg-white dark:bg-[#111] border border-slate-200 dark:border-white/10 rounded-2xl p-5 flex flex-col justify-between gap-4 hover:border-indigo-400 dark:hover:border-indigo-500/50 transition-colors"
                  >
                    <div className="space-y-3">
                      <div className="flex items-start justify-between gap-3">
                        <div className="space-y-1 min-w-0">
                          <div className="text-[11px] font-bold text-indigo-600 dark:text-indigo-400">
                            {pack.category} · {pack.prompts.length} פרומפטים
                          </div>
                          <h3 className="text-base font-black text-slate-900 dark:text-white">
                            {pack.title}
                          </h3>
                        </div>
                        <button
                          type="button"
                          onClick={() => setSelectedCreatorId(pack.curatorId)}
                          className="text-xs font-semibold text-slate-500 dark:text-slate-400 hover:text-indigo-600 dark:hover:text-indigo-400 whitespace-nowrap shrink-0"
                        >
                          אוצר: {pack.curatorName}
                        </button>
                      </div>

                      <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                        {pack.subtitle}
                      </p>

                      <ul className="space-y-1.5 pt-2 border-t border-slate-100 dark:border-white/5">
                        {pack.prompts.map((item, idx) => (
                          <li
                            key={idx}
                            className="text-xs text-slate-700 dark:text-slate-300 flex items-center justify-between gap-2"
                          >
                            <span className="truncate font-medium">
                              {idx + 1}. {item.title}
                            </span>
                            <span className="text-[11px] text-slate-400 shrink-0">{item.platform}</span>
                          </li>
                        ))}
                      </ul>
                    </div>

                    <div className="flex items-center gap-2 pt-3 border-t border-slate-100 dark:border-white/5">
                      <button
                        type="button"
                        onClick={(e) => handleImportCuratedPack(pack, e)}
                        className={`flex-1 min-h-[44px] px-4 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap ${
                          isImported
                            ? 'bg-emerald-600 hover:bg-emerald-700 text-white'
                            : 'bg-indigo-600 hover:bg-indigo-700 text-white'
                        }`}
                      >
                        {isImported ? <Check className="w-4 h-4" /> : <Download className="w-4 h-4" />}
                        {isImported ? 'יובא לספרייה (ייבא שוב)' : `ייבא ערכה מלאה (${pack.prompts.length})`}
                      </button>

                      <button
                        type="button"
                        onClick={() => setSelectedPack(pack)}
                        className="min-h-[44px] px-3.5 rounded-xl border border-slate-200 dark:border-white/10 text-xs font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-white/10 whitespace-nowrap shrink-0"
                      >
                        תצוגה מקדימה
                      </button>

                      <button
                        type="button"
                        onClick={(e) => toggleFollow(pack.curatorId, e)}
                        className={`min-h-[44px] px-3 rounded-xl border text-xs font-bold flex items-center gap-1 whitespace-nowrap shrink-0 ${
                          isFollowingCurator
                            ? 'border-emerald-500/40 bg-emerald-50 dark:bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                            : 'border-slate-200 dark:border-white/10 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-white/10'
                        }`}
                        title={isFollowingCurator ? 'עוקב אחרי האוצר' : 'עקוב אחרי האוצר'}
                      >
                        {isFollowingCurator ? <UserCheck className="w-4 h-4" /> : <UserPlus className="w-4 h-4" />}
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>
          </div>
        )}

        {/* TAB 2: SHARED WITH ME & DIRECT LINK LOOKUP */}
        {activeTab === 'shared_with_me' && (
          <div className="max-w-5xl mx-auto space-y-5 sm:space-y-6">
            {/* Open Any Private / Friend Share Link Card */}
            <div className="bg-white dark:bg-[#111] rounded-2xl sm:rounded-3xl p-4 sm:p-5 border border-slate-200 dark:border-white/10 shadow-xs space-y-3">
              <div className="flex items-center gap-2 text-sm font-extrabold text-slate-900 dark:text-white">
                <Link2 className="w-4 h-4 text-indigo-500 shrink-0" />
                <span>קיבלת קישור פרטי או מזהה שיתוף? פתח אותו כאן</span>
              </div>
              <form onSubmit={handleOpenShareLinkInput} className="flex flex-col sm:flex-row gap-2">
                <input
                  type="text"
                  value={shareLinkInput}
                  onChange={e => setShareLinkInput(e.target.value)}
                  placeholder="הדבק קישור (?share=sh_...) או מזהה שיתוף מחבר"
                  className="flex-1 min-h-[44px] bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 rounded-xl px-3.5 py-2.5 text-sm sm:text-xs text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-indigo-500/40"
                  dir="ltr"
                />
                <button
                  type="submit"
                  disabled={isResolvingLink}
                  className="min-h-[44px] px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs flex items-center justify-center gap-1.5 shrink-0 transition-colors"
                >
                  {isResolvingLink ? <Loader2 className="w-4 h-4 animate-spin" /> : <ExternalLink className="w-4 h-4" />}
                  <span>פתח פרומפט</span>
                </button>
              </form>

              {resolvedLinkPreview && (
                <div className="mt-4 p-4 rounded-2xl bg-indigo-50/40 dark:bg-indigo-950/20 border border-indigo-200 dark:border-indigo-800/40 space-y-3">
                  <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                    <div>
                      <div className="flex items-center gap-2 text-[11px] font-bold text-indigo-600 dark:text-indigo-400">
                        <Lock className="w-3.5 h-3.5" />
                        <span>שותף ע&quot;י {resolvedLinkPreview.ownerName}</span>
                      </div>
                      <h4 className="text-base font-black text-slate-900 dark:text-white mt-0.5">{resolvedLinkPreview.title}</h4>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleImportSharedLink(resolvedLinkPreview)}
                      className="min-h-[44px] px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold flex items-center justify-center gap-1.5 shrink-0 active:scale-[0.98]"
                    >
                      <Download className="w-4 h-4 md:w-3.5 md:h-3.5" />
                      <span>שמור לכספת שלי</span>
                    </button>
                  </div>
                  {resolvedLinkPreview.message && (
                    <div className="p-2.5 rounded-xl bg-white dark:bg-[#18181b] text-xs text-slate-700 dark:text-slate-300 border border-indigo-100 dark:border-white/5">
                      <strong>הודעה מצורפת:</strong> {resolvedLinkPreview.message}
                    </div>
                  )}
                  <div className="p-3 rounded-xl bg-white dark:bg-[#141416] border border-slate-200/80 dark:border-white/5 max-h-60 overflow-y-auto">
                    <FormattedPromptView content={resolvedLinkPreview.content} />
                  </div>
                </div>
              )}
            </div>

            {/* Incoming Shared Prompts List */}
            {!auth.currentUser ? (
              <div className="bg-white dark:bg-[#111] rounded-2xl sm:rounded-3xl p-8 sm:p-10 text-center border border-slate-200 dark:border-white/10 space-y-3">
                <LogIn className="w-10 h-10 text-indigo-500 mx-auto" />
                <h3 className="text-base font-black text-slate-900 dark:text-white">התחבר לצפייה בפרומפטים ששותפו עם האימייל שלך</h3>
                <p className="text-xs text-slate-500 max-w-md mx-auto">
                  כשחברים משתפים איתך פרומפטים לפי כתובת ה-Email שלך, הם מופיעים כאן אוטומטית עם ההודעה האישית שלהם.
                </p>
                <button
                  type="button"
                  onClick={async () => { await loginWithGoogle(); loadPrivateShares(); }}
                  className="min-h-[44px] px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold inline-flex items-center gap-2"
                >
                  <LogIn className="w-4 h-4" />
                  <span>התחבר עם Google</span>
                </button>
              </div>
            ) : loadingShares ? (
              <div className="py-12 flex justify-center">
                <Loader2 className="w-7 h-7 animate-spin text-indigo-500" />
              </div>
            ) : sharedWithMe.length === 0 ? (
              <div className="bg-white dark:bg-[#111] rounded-2xl sm:rounded-3xl p-8 sm:p-12 text-center border border-slate-200 dark:border-white/10 space-y-2">
                <Users className="w-10 h-10 text-slate-300 mx-auto" />
                <h3 className="text-sm font-extrabold text-slate-800 dark:text-slate-200">עדיין לא שותפו איתך פרומפטים אישיים</h3>
                <p className="text-xs text-slate-500">
                  כאשר חבר ישתף פרומפט עם <span className="font-mono font-bold">{auth.currentUser.email}</span>, תוכל לגלות ולשמור אותו כאן מיד.
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5 sm:gap-4">
                {sharedWithMe.map(item => {
                  const isExpanded = expandedSharedCardId === item.id;
                  const itemWords = item.content.trim() ? (item.content.trim().match(/\S+/g) || []).length : 0;
                  const itemTokens = Math.max(1, Math.ceil(item.content.length / 4));
                  return (
                  <div
                    key={item.id}
                    onClick={() => setExpandedSharedCardId(prev => prev === item.id ? null : item.id)}
                    aria-expanded={isExpanded}
                    className="min-w-0 bg-white dark:bg-[#111] rounded-2xl p-3.5 sm:p-5 border border-slate-200 dark:border-white/10 shadow-xs transition-all duration-300 ease-out will-change-transform hover:scale-[1.02] hover:-translate-y-0.5 hover:shadow-xl hover:shadow-indigo-500/12 dark:hover:shadow-black/50 hover:border-indigo-300 dark:hover:border-indigo-700/70 cursor-pointer space-y-3 flex flex-col justify-between"
                  >
                    <div className="space-y-2.5 min-w-0">
                      <div className="flex items-center justify-between gap-2">
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 truncate">
                          <Lock className="w-3 h-3 shrink-0" />
                          <span className="truncate">מאת {item.ownerName}</span>
                        </span>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <span className="text-[11px] text-slate-400">
                            {formatDistanceToNow(new Date(item.createdAt), { addSuffix: true, locale: he })}
                          </span>
                          <ChevronDown className={`w-4 h-4 text-slate-400 transition-transform duration-200 ${isExpanded ? 'rotate-180 text-indigo-500' : ''}`} />
                        </div>
                      </div>

                      <h4 className="font-extrabold text-[15px] sm:text-sm text-slate-900 dark:text-white leading-snug">{item.title}</h4>

                      {item.message && (
                        <div className="p-2.5 rounded-xl bg-indigo-50/70 dark:bg-indigo-950/30 border border-indigo-100 dark:border-indigo-900/40 text-xs text-indigo-900 dark:text-indigo-200">
                          &quot;{item.message}&quot;
                        </div>
                      )}

                      <p className={`text-[13px] sm:text-xs text-slate-600 dark:text-slate-400 font-sans leading-relaxed ${isExpanded ? 'whitespace-pre-wrap' : 'line-clamp-3'}`}>
                        {item.content}
                      </p>

                      {item.tags && item.tags.length > 0 && (
                        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar scroll-strip-x touch-pan-x snap-x -mx-1 px-1 py-0.5">
                          {item.tags.map(t => (
                            <span
                              key={t}
                              className="inline-flex items-center min-h-[30px] text-xs sm:text-[11px] px-2.5 py-0.5 rounded-full bg-slate-100 dark:bg-white/5 text-slate-600 dark:text-slate-300 border border-slate-200/60 dark:border-white/10 whitespace-nowrap shrink-0 snap-start"
                            >
                              #{t}
                            </span>
                          ))}
                        </div>
                      )}

                      <AnimatePresence initial={false}>
                        {isExpanded && (
                          <motion.div
                            initial={{ opacity: 0, height: 0 }}
                            animate={{ opacity: 1, height: 'auto' }}
                            exit={{ opacity: 0, height: 0 }}
                            transition={{ duration: 0.22 }}
                            className="overflow-hidden"
                            onClick={e => e.stopPropagation()}
                          >
                            <div className="pt-2.5 mt-1 border-t border-slate-100 dark:border-white/10 grid grid-cols-2 gap-2 text-[11px]">
                              <div className="p-2 rounded-xl bg-slate-50 dark:bg-white/5">
                                <span className="text-slate-400 block">תאריך שיתוף</span>
                                <span className="font-bold text-slate-800 dark:text-slate-200 tabular-nums">
                                  {new Date(item.createdAt).toLocaleDateString('he-IL')}
                                </span>
                              </div>
                              <div className="p-2 rounded-xl bg-slate-50 dark:bg-white/5">
                                <span className="text-slate-400 block">אורך הפרומפט</span>
                                <span className="font-bold text-slate-800 dark:text-slate-200 tabular-nums">
                                  {itemWords} מילים · ~{itemTokens} טוקנים
                                </span>
                              </div>
                              {item.platform && (
                                <div className="p-2 rounded-xl bg-slate-50 dark:bg-white/5">
                                  <span className="text-slate-400 block">פלטפורמה</span>
                                  <span className="font-bold text-slate-800 dark:text-slate-200">{item.platform}</span>
                                </div>
                              )}
                              <div className="p-2 rounded-xl bg-slate-50 dark:bg-white/5">
                                <span className="text-slate-400 block">סוג הרשאה</span>
                                <span className="font-bold text-slate-800 dark:text-slate-200">
                                  {item.visibility === 'private_friends' ? 'שיתוף פרטי' : 'קישור ישיר'}
                                </span>
                              </div>
                            </div>
                          </motion.div>
                        )}
                      </AnimatePresence>
                    </div>

                    <div className="grid grid-cols-2 gap-2.5 pt-3 border-t border-slate-100 dark:border-white/5" onClick={e => e.stopPropagation()}>
                      <button
                        type="button"
                        onClick={(e) => handleQuickCopy(item.content, item.id, e)}
                        className="min-h-[44px] py-2.5 px-3 rounded-xl bg-slate-100 dark:bg-white/5 hover:bg-slate-200 text-xs font-bold text-slate-700 dark:text-slate-200 flex items-center justify-center gap-1.5 active:scale-[0.98]"
                      >
                        {copiedPromptId === item.id ? <Check className="w-4 h-4 text-emerald-500 shrink-0" /> : <Copy className="w-4 h-4 sm:w-3.5 sm:h-3.5 shrink-0" />}
                        <span>{copiedPromptId === item.id ? 'הועתק!' : 'העתק'}</span>
                      </button>
                      <button
                        type="button"
                        onClick={(e) => handleImportSharedLink(item, e)}
                        className="min-h-[44px] py-2.5 px-3 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold flex items-center justify-center gap-1.5 active:scale-[0.98]"
                      >
                        <Download className="w-4 h-4 sm:w-3.5 sm:h-3.5 shrink-0" />
                        <span>שמור לכספת</span>
                      </button>
                    </div>
                  </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* TAB 3: MY SHARES MANAGEMENT */}
        {activeTab === 'my_shares' && (
          <div className="max-w-5xl mx-auto space-y-5 sm:space-y-6">
            <div className="flex items-center justify-between">
              <h3 className="text-sm sm:text-base font-black text-slate-900 dark:text-white">
                קישורים פרטיים ושיתופים שיצרתי ({myShares.length})
              </h3>
            </div>

            {loadingShares ? (
              <div className="py-12 flex justify-center">
                <Loader2 className="w-7 h-7 animate-spin text-indigo-500" />
              </div>
            ) : myShares.length === 0 ? (
              <div className="bg-white dark:bg-[#111] rounded-2xl sm:rounded-3xl p-8 sm:p-12 text-center border border-slate-200 dark:border-white/10 space-y-2">
                <Link2 className="w-10 h-10 text-slate-300 mx-auto" />
                <h4 className="text-sm font-extrabold text-slate-800 dark:text-slate-200">אין שיתופים פרטיים פעילים</h4>
                <p className="text-xs text-slate-500">
                  בחר כל פרומפט בספריה ולחץ על &quot;שתף&quot; כדי ליצור קישור סודי או לשלוח ישירות לחברים.
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5 sm:gap-4">
                {myShares.map(s => {
                  const url = buildShareUrl(s.id);
                  const isExpanded = expandedSharedCardId === s.id;
                  return (
                    <div
                      key={s.id}
                      onClick={() => setExpandedSharedCardId(prev => prev === s.id ? null : s.id)}
                      aria-expanded={isExpanded}
                      className="min-w-0 bg-white dark:bg-[#111] rounded-2xl p-3.5 sm:p-5 border border-slate-200 dark:border-white/10 shadow-xs transition-all duration-300 ease-out will-change-transform hover:scale-[1.02] hover:-translate-y-0.5 hover:shadow-xl hover:shadow-indigo-500/12 dark:hover:shadow-black/50 hover:border-indigo-300 dark:hover:border-indigo-700/70 cursor-pointer space-y-3 flex flex-col justify-between"
                    >
                      <div className="space-y-2.5 min-w-0">
                        <div className="flex items-center justify-between gap-2">
                          <span className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold shrink-0 ${
                            s.visibility === 'private_friends'
                              ? 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300'
                              : 'bg-indigo-50 dark:bg-indigo-950/40 text-indigo-700 dark:text-indigo-300'
                          }`}>
                            {s.visibility === 'private_friends' ? <Users className="w-3 h-3" /> : <Link2 className="w-3 h-3" />}
                            {s.visibility === 'private_friends' ? 'פרטי לחברים' : 'קישור סודי'}
                          </span>
                          <div className="flex items-center gap-1.5 shrink-0">
                            <span className="text-[11px] text-slate-400">
                              {formatDistanceToNow(new Date(s.createdAt), { addSuffix: true, locale: he })}
                            </span>
                            <ChevronDown className={`w-4 h-4 text-slate-400 transition-transform duration-200 ${isExpanded ? 'rotate-180 text-indigo-500' : ''}`} />
                          </div>
                        </div>

                        <h4 className="font-extrabold text-[15px] sm:text-sm text-slate-900 dark:text-white leading-snug">{s.title}</h4>

                        {s.recipientEmails && s.recipientEmails.length > 0 && (
                          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar scroll-strip-x touch-pan-x -mx-1 px-1 py-0.5">
                            {s.recipientEmails.map(em => (
                              <span key={em} className="text-[11px] px-2.5 py-1 rounded-full bg-slate-100 dark:bg-white/5 text-slate-600 dark:text-slate-300 font-mono whitespace-nowrap shrink-0" dir="ltr">
                                {em}
                              </span>
                            ))}
                          </div>
                        )}

                        {s.message && (
                          <p className="text-xs text-slate-500 dark:text-slate-400 italic">
                            הודעה: &quot;{s.message}&quot;
                          </p>
                        )}

                        <AnimatePresence initial={false}>
                          {isExpanded && (
                            <motion.div
                              initial={{ opacity: 0, height: 0 }}
                              animate={{ opacity: 1, height: 'auto' }}
                              exit={{ opacity: 0, height: 0 }}
                              transition={{ duration: 0.22 }}
                              className="overflow-hidden"
                              onClick={e => e.stopPropagation()}
                            >
                              <div className="pt-2.5 mt-1 border-t border-slate-100 dark:border-white/10 space-y-2 text-[11px]">
                                <div className="grid grid-cols-2 gap-2">
                                  <div className="p-2 rounded-xl bg-slate-50 dark:bg-white/5">
                                    <span className="text-slate-400 block">מזהה שיתוף</span>
                                    <span className="font-mono font-bold text-slate-700 dark:text-slate-200 truncate block" dir="ltr">{s.id}</span>
                                  </div>
                                  <div className="p-2 rounded-xl bg-slate-50 dark:bg-white/5">
                                    <span className="text-slate-400 block">נוצר בתאריך</span>
                                    <span className="font-bold text-slate-800 dark:text-slate-200 tabular-nums">
                                      {new Date(s.createdAt).toLocaleDateString('he-IL')}
                                    </span>
                                  </div>
                                </div>
                                {s.content && (
                                  <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-white/5 text-slate-600 dark:text-slate-300 max-h-36 overflow-y-auto whitespace-pre-wrap leading-relaxed">
                                    {s.content}
                                  </div>
                                )}
                              </div>
                            </motion.div>
                          )}
                        </AnimatePresence>
                      </div>

                      <div className="flex items-center gap-2.5 pt-3 border-t border-slate-100 dark:border-white/5" onClick={e => e.stopPropagation()}>
                        <button
                          type="button"
                          onClick={(e) => handleQuickCopy(url, s.id, e)}
                          className="flex-1 min-h-[44px] py-2.5 px-3 rounded-xl bg-indigo-50 dark:bg-indigo-950/40 hover:bg-indigo-100 text-indigo-700 dark:text-indigo-300 text-xs font-bold flex items-center justify-center gap-1.5 active:scale-[0.98]"
                        >
                          {copiedPromptId === s.id ? <Check className="w-4 h-4 shrink-0" /> : <Copy className="w-4 h-4 sm:w-3.5 sm:h-3.5 shrink-0" />}
                          <span>{copiedPromptId === s.id ? 'הועתק!' : 'העתק קישור'}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleRevokeShare(s.id)}
                          className="min-h-[44px] min-w-[84px] px-4 py-2.5 rounded-xl bg-rose-50 dark:bg-rose-950/30 hover:bg-rose-100 text-rose-600 dark:text-rose-400 text-xs font-bold flex items-center justify-center gap-1.5 active:scale-95"
                          title="בטל שיתוף וחסום קישור"
                        >
                          <Trash2 className="w-4 h-4 sm:w-3.5 sm:h-3.5 shrink-0" />
                          <span>בטל</span>
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Prompt Detail & Discussion Modal (Bottom-Sheet with Tabs on Mobile, 2-Col Modal on Desktop) */}
      {selectedPrompt && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-slate-900/60 backdrop-blur-xs"
          onClick={() => setSelectedPrompt(null)}
        >
          <motion.div
            initial={{ opacity: 0, y: 24 }}
            animate={{ opacity: 1, y: 0 }}
            className="bg-white dark:bg-[#111] rounded-t-3xl sm:rounded-3xl w-full max-w-4xl h-[92dvh] sm:h-auto sm:max-h-[90dvh] overflow-hidden flex flex-col shadow-2xl border border-slate-200 dark:border-white/10"
            onClick={e => e.stopPropagation()}
            dir="rtl"
          >
            {/* Mobile Sheet Handle & Always-Visible Top Close Header */}
            <div className="md:hidden shrink-0 px-4 pt-2.5 pb-2 border-b border-slate-200 dark:border-white/10 bg-white dark:bg-[#111]">
              <div className="w-10 h-1 rounded-full bg-slate-300 dark:bg-white/20 mx-auto mb-2.5" />
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  {renderTypeBadge(selectedPrompt.type)}
                  <h3 className="text-sm font-black text-slate-900 dark:text-white truncate">
                    {selectedPrompt.title}
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedPrompt(null)}
                  aria-label="סגור חלון"
                  className="min-w-[44px] min-h-[44px] rounded-xl bg-slate-100 dark:bg-white/10 text-slate-600 dark:text-slate-300 flex items-center justify-center shrink-0 active:scale-95"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {/* Mobile Content / Comments Sub-Tabs */}
              <div className="grid grid-cols-2 gap-1.5 p-1 mt-2.5 rounded-xl bg-slate-100 dark:bg-white/5">
                <button
                  type="button"
                  onClick={() => setDetailMobileTab('content')}
                  className={`min-h-[44px] rounded-lg text-xs font-bold transition-all ${
                    detailMobileTab === 'content'
                      ? 'bg-white dark:bg-[#222] text-indigo-600 dark:text-indigo-400 shadow-xs'
                      : 'text-slate-600 dark:text-slate-400'
                  }`}
                >
                  פרטי הפרומפט
                </button>
                <button
                  type="button"
                  onClick={() => setDetailMobileTab('comments')}
                  className={`min-h-[44px] rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 transition-all ${
                    detailMobileTab === 'comments'
                      ? 'bg-white dark:bg-[#222] text-indigo-600 dark:text-indigo-400 shadow-xs'
                      : 'text-slate-600 dark:text-slate-400'
                  }`}
                >
                  <MessageSquare className="w-4 h-4" />
                  <span>תגובות ({comments.length})</span>
                </button>
              </div>
            </div>

            <div className="flex-1 min-h-0 flex flex-col md:flex-row overflow-hidden">
              {/* Left/Main Prompt Pane */}
              <div
                className={`${
                  detailMobileTab === 'content' ? 'flex' : 'hidden md:flex'
                } flex-1 min-h-0 flex-col md:border-l border-slate-200 dark:border-white/10`}
              >
                <div className="flex-1 overflow-y-auto p-4 sm:p-6 md:p-8">
                  <div className="flex items-start justify-between gap-3 mb-4">
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-10 h-10 sm:w-11 sm:h-11 rounded-full overflow-hidden bg-slate-100 shrink-0">
                        {selectedPrompt.authorPhoto ? (
                          <img src={selectedPrompt.authorPhoto} alt="" className="w-full h-full object-cover" />
                        ) : (
                          <UserIcon className="w-5 h-5 m-2.5 sm:m-3 text-slate-400" />
                        )}
                      </div>
                      <div className="min-w-0">
                        <h3 className="text-base sm:text-lg font-black text-slate-900 dark:text-white leading-snug">
                          {selectedPrompt.title}
                        </h3>
                        <div className="text-xs text-slate-500 flex flex-wrap items-center gap-x-2 gap-y-0.5 mt-0.5">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setSelectedCreatorId(selectedPrompt.authorId);
                            }}
                            className="hover:text-indigo-600 dark:hover:text-indigo-400 transition-colors"
                          >
                            מאת <strong>{selectedPrompt.authorName}</strong>
                          </button>
                          <span>•</span>
                          <span>{formatDistanceToNow(new Date(selectedPrompt.createdAt), { addSuffix: true, locale: he })}</span>
                          {(!auth.currentUser || auth.currentUser.uid !== selectedPrompt.authorId) && (
                            <button
                              type="button"
                              onClick={(e) => toggleFollow(selectedPrompt.authorId, e)}
                              className="min-h-[44px] md:min-h-[32px] px-3 rounded-xl inline-flex items-center justify-center bg-indigo-50 dark:bg-indigo-950/40 text-indigo-600 dark:text-indigo-400 font-bold hover:bg-indigo-100 dark:hover:bg-indigo-900/40 transition-colors active:scale-95"
                            >
                              {following.includes(selectedPrompt.authorId) ? 'עוקב ✓' : '+ עקוב'}
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                    <div className="hidden md:block shrink-0">{renderTypeBadge(selectedPrompt.type)}</div>
                  </div>

                  {selectedPrompt.description && (
                    <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 mb-3.5 bg-slate-50 dark:bg-white/5 p-3.5 rounded-xl leading-relaxed">
                      {selectedPrompt.description}
                    </p>
                  )}

                  {selectedPrompt.tags && selectedPrompt.tags.length > 0 && (
                    <div className="flex items-center gap-2 overflow-x-auto no-scrollbar scroll-strip-x touch-pan-x snap-x -mx-1 px-1 py-0.5 mb-4">
                      {selectedPrompt.tags.map(tag => (
                        <button
                          key={tag}
                          type="button"
                          onClick={() => {
                            toggleCommunityTag(tag);
                            setSelectedPrompt(null);
                          }}
                          className={`min-h-[44px] md:min-h-[32px] px-3.5 md:px-3 py-1.5 md:py-1 rounded-full text-xs font-medium whitespace-nowrap shrink-0 snap-start transition-colors active:scale-95 ${
                            selectedTags.includes(tag)
                              ? 'bg-indigo-600 text-white font-bold shadow-xs'
                              : 'bg-slate-100 dark:bg-white/5 text-slate-600 dark:text-slate-300 border border-slate-200/60 dark:border-white/10'
                          }`}
                        >
                          #{tag}
                        </button>
                      ))}
                    </div>
                  )}

                  {/* Expandable Deeper Metadata Accordion inside Detail Modal */}
                  <div className="mb-4 rounded-2xl border border-slate-200/80 dark:border-white/10 bg-slate-50/80 dark:bg-white/[0.03] overflow-hidden">
                    <button
                      type="button"
                      onClick={() => setIsDetailMetadataOpen(prev => !prev)}
                      aria-expanded={isDetailMetadataOpen}
                      className="w-full min-h-[44px] px-3.5 py-2.5 flex items-center justify-between gap-2 text-xs font-extrabold text-slate-700 dark:text-slate-200 hover:bg-slate-100/70 dark:hover:bg-white/5 transition-colors"
                    >
                      <span className="inline-flex items-center gap-2">
                        <BarChart3 className="w-4 h-4 text-indigo-500" />
                        <span>מטא-דאטה ופרטים טכניים</span>
                      </span>
                      <ChevronDown className={`w-4 h-4 text-slate-400 transition-transform duration-200 ${isDetailMetadataOpen ? 'rotate-180' : ''}`} />
                    </button>

                    <AnimatePresence initial={false}>
                      {isDetailMetadataOpen && (() => {
                        const words = selectedPrompt.content.trim() ? (selectedPrompt.content.trim().match(/\S+/g) || []).length : 0;
                        const chars = selectedPrompt.content.length;
                        const tokens = Math.max(1, Math.ceil(chars / 4));
                        const varSet = new Set<string>(selectedPrompt.variables || []);
                        const vRegex = /(?:\{\{\s*([^{}]+?)\s*\}\}|\$\(\s*([^()]+?)\s*\)|\[\[\s*([^\[\]]+?)\s*\]\])/g;
                        let vm: RegExpExecArray | null;
                        while ((vm = vRegex.exec(selectedPrompt.content)) !== null) {
                          const vn = (vm[1] || vm[2] || vm[3] || '').trim();
                          if (vn) varSet.add(vn);
                        }
                        const extractedVars = Array.from(varSet);
                        const resolvedCats = (selectedPrompt.categories || []).map(cid => {
                          const found = categories.find(c => c.id === cid || c.name === cid);
                          return {
                            id: cid,
                            name: (found?.name || cid).replace(/\s*\([^)]*\)/, ''),
                            color: found?.color || '#6366f1'
                          };
                        });

                        return (
                          <motion.div
                            initial={{ opacity: 0, height: 0 }}
                            animate={{ opacity: 1, height: 'auto' }}
                            exit={{ opacity: 0, height: 0 }}
                            transition={{ duration: 0.22 }}
                            className="overflow-hidden border-t border-slate-200/70 dark:border-white/10"
                          >
                            <div className="p-3.5 space-y-3 text-xs">
                              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                                <div className="p-2.5 rounded-xl bg-white dark:bg-[#141416] border border-slate-200/70 dark:border-white/5">
                                  <div className="text-[10px] font-bold text-slate-400 flex items-center gap-1 mb-0.5">
                                    <Cpu className="w-3 h-3 text-indigo-500" />
                                    <span>פלטפורמה</span>
                                  </div>
                                  <div className="font-bold text-slate-800 dark:text-slate-100 truncate">
                                    {selectedPrompt.platform || 'כללי'}
                                  </div>
                                </div>
                                <div className="p-2.5 rounded-xl bg-white dark:bg-[#141416] border border-slate-200/70 dark:border-white/5">
                                  <div className="text-[10px] font-bold text-slate-400 flex items-center gap-1 mb-0.5">
                                    <Star className="w-3 h-3 text-amber-500 fill-amber-400" />
                                    <span>דירוג ושימושים</span>
                                  </div>
                                  <div className="font-bold text-slate-800 dark:text-slate-100 tabular-nums">
                                    {(() => {
                                      const stats = getRatingStats(selectedPrompt);
                                      return `${stats.count > 0 ? `${stats.avg.toFixed(1)}★ (${stats.count})` : 'ללא דירוג'} · ${selectedPrompt.useCount || 0} שימושים`;
                                    })()}
                                  </div>
                                </div>
                                <div className="p-2.5 rounded-xl bg-white dark:bg-[#141416] border border-slate-200/70 dark:border-white/5">
                                  <div className="text-[10px] font-bold text-slate-400 flex items-center gap-1 mb-0.5">
                                    <Hash className="w-3 h-3 text-emerald-500" />
                                    <span>אורך וטוקנים</span>
                                  </div>
                                  <div className="font-bold text-slate-800 dark:text-slate-100 tabular-nums">
                                    {words} מילים · ~{tokens} טוקנים
                                  </div>
                                </div>
                                <div className="p-2.5 rounded-xl bg-white dark:bg-[#141416] border border-slate-200/70 dark:border-white/5">
                                  <div className="text-[10px] font-bold text-slate-400 flex items-center gap-1 mb-0.5">
                                    <Calendar className="w-3 h-3 text-sky-500" />
                                    <span>פורסם בתאריך</span>
                                  </div>
                                  <div className="font-bold text-slate-800 dark:text-slate-100 tabular-nums">
                                    {new Date(selectedPrompt.createdAt).toLocaleDateString('he-IL')}
                                  </div>
                                </div>
                              </div>

                              {(selectedPrompt.imageModel || selectedPrompt.aspectRatio || selectedPrompt.codeLanguage || selectedPrompt.codeFramework || selectedPrompt.negativePrompt) && (
                                <div className="flex flex-wrap items-center gap-1.5">
                                  {selectedPrompt.imageModel && (
                                    <span className="px-2.5 py-1 rounded-lg bg-purple-50 dark:bg-purple-950/40 text-purple-700 dark:text-purple-300 text-[11px] font-bold border border-purple-200/60 dark:border-purple-800/40">
                                      מודל תמונה: {selectedPrompt.imageModel}
                                    </span>
                                  )}
                                  {selectedPrompt.aspectRatio && (
                                    <span className="px-2.5 py-1 rounded-lg bg-purple-50 dark:bg-purple-950/40 text-purple-700 dark:text-purple-300 text-[11px] font-bold border border-purple-200/60 dark:border-purple-800/40">
                                      יחס מסך: {selectedPrompt.aspectRatio}
                                    </span>
                                  )}
                                  {selectedPrompt.codeLanguage && (
                                    <span className="px-2.5 py-1 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 text-[11px] font-bold border border-emerald-200/60 dark:border-emerald-800/40">
                                      שפת קוד: {selectedPrompt.codeLanguage}
                                    </span>
                                  )}
                                  {selectedPrompt.codeFramework && (
                                    <span className="px-2.5 py-1 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 text-[11px] font-bold border border-emerald-200/60 dark:border-emerald-800/40">
                                      פריימוורק: {selectedPrompt.codeFramework}
                                    </span>
                                  )}
                                  {selectedPrompt.negativePrompt && (
                                    <div className="w-full p-2.5 rounded-xl bg-rose-50/70 dark:bg-rose-950/25 border border-rose-200/60 dark:border-rose-900/40 text-[11px] text-rose-800 dark:text-rose-200">
                                      <strong className="me-1">Negative Prompt:</strong>
                                      <span className="font-mono">{selectedPrompt.negativePrompt}</span>
                                    </div>
                                  )}
                                </div>
                              )}

                              {resolvedCats.length > 0 && (
                                <div className="flex flex-wrap items-center gap-1.5">
                                  <span className="text-[11px] font-bold text-slate-400">קטגוריות:</span>
                                  {resolvedCats.map(cat => (
                                    <span
                                      key={cat.id}
                                      className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-lg text-[11px] font-bold border"
                                      style={{
                                        backgroundColor: `${cat.color}14`,
                                        color: cat.color,
                                        borderColor: `${cat.color}40`
                                      }}
                                    >
                                      <span className="w-1.5 h-1.5 rounded-full" style={{ backgroundColor: cat.color }} />
                                      <span>{cat.name}</span>
                                    </span>
                                  ))}
                                </div>
                              )}

                              {extractedVars.length > 0 && (
                                <div className="flex flex-wrap items-center gap-1.5">
                                  <span className="text-[11px] font-bold text-slate-400">משתנים דינמיים:</span>
                                  {extractedVars.map(v => (
                                    <span
                                      key={v}
                                      className="px-2 py-0.5 rounded-md bg-indigo-50 dark:bg-indigo-950/40 text-indigo-700 dark:text-indigo-300 border border-indigo-200/70 dark:border-indigo-800/50 font-mono text-[11px]"
                                    >
                                      {`$(${v})`}
                                    </span>
                                  ))}
                                </div>
                              )}
                            </div>
                          </motion.div>
                        );
                      })()}
                    </AnimatePresence>
                  </div>

                  {/* Dedicated Interactive Community Rating Panel */}
                  {(() => {
                    const stats = getRatingStats(selectedPrompt);
                    const modalHoverKey = `modal-${selectedPrompt.id}`;
                    const hoveredStar = ratingHoverMap[modalHoverKey] || 0;
                    const activeStars = hoveredStar || stats.userRating;
                    return (
                      <div className="mb-4 p-3.5 rounded-2xl bg-amber-50/70 dark:bg-amber-950/15 border border-amber-200/70 dark:border-amber-800/30 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                        <div>
                          <div className="text-xs font-extrabold text-slate-900 dark:text-white flex items-center gap-1.5">
                            <Star className="w-4 h-4 fill-amber-400 text-amber-400 shrink-0" />
                            <span>דרג את הפרומפט</span>
                          </div>
                          <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 tabular-nums">
                            {stats.count > 0
                              ? `ממוצע קהילה: ${stats.avg.toFixed(1)} מתוך 5 · ${stats.count} דירוגים`
                              : 'היה הראשון לדרג את הפרומפט הזה בקהילה'}
                            {stats.userRating > 0 && (
                              <span className="font-bold text-indigo-600 dark:text-indigo-400 ms-1.5">
                                (הדירוג שלך: {stats.userRating}/5)
                              </span>
                            )}
                          </div>
                        </div>
                        <div
                          className="flex items-center gap-1"
                          onMouseLeave={() => setRatingHoverMap(prev => ({ ...prev, [modalHoverKey]: 0 }))}
                        >
                          {[1, 2, 3, 4, 5].map(starVal => {
                            const isFilled = starVal <= activeStars;
                            return (
                              <button
                                key={starVal}
                                type="button"
                                onClick={(e) => handleRatePrompt(selectedPrompt, starVal, e)}
                                onMouseEnter={() => setRatingHoverMap(prev => ({ ...prev, [modalHoverKey]: starVal }))}
                                aria-label={`דרג ${starVal} מתוך 5 כוכבים`}
                                className="min-w-[44px] min-h-[44px] sm:min-w-[36px] sm:min-h-[36px] rounded-xl flex items-center justify-center bg-white/90 dark:bg-white/5 border border-amber-200/70 dark:border-white/10 hover:border-amber-400 transition-all active:scale-95"
                              >
                                <Star
                                  className={`w-5 h-5 sm:w-4 sm:h-4 transition-colors ${
                                    isFilled
                                      ? 'fill-amber-400 text-amber-400'
                                      : 'text-slate-300 dark:text-slate-600'
                                  }`}
                                />
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    );
                  })()}

                  <div className="relative mb-2">
                    <div className="flex items-center justify-between text-xs font-bold text-slate-500 mb-2 px-1">
                      <span>תוכן הפרומפט:</span>
                      <button
                        type="button"
                        onClick={(e) => handleQuickCopy(selectedPrompt.content, selectedPrompt.id, e)}
                        className="min-h-[44px] md:min-h-[36px] px-3.5 text-indigo-600 hover:text-indigo-700 dark:text-indigo-400 flex items-center gap-1.5 text-xs rounded-xl bg-indigo-50/70 dark:bg-indigo-950/40 active:scale-95"
                      >
                        {copiedPromptId === selectedPrompt.id ? <Check className="w-4 h-4 text-emerald-500" /> : <Copy className="w-4 h-4" />}
                        <span>{copiedPromptId === selectedPrompt.id ? 'הועתק!' : 'העתק תוכן'}</span>
                      </button>
                    </div>
                    <div className="bg-slate-50 dark:bg-[#161616] p-4 rounded-2xl border border-slate-200 dark:border-white/10 md:max-h-72 overflow-y-auto">
                      <FormattedPromptView content={selectedPrompt.content} />
                    </div>
                  </div>
                </div>

                {/* Sticky Bottom Actions */}
                <div className="shrink-0 flex items-center gap-2.5 p-3.5 sm:px-6 sm:py-4 pb-safe border-t border-slate-100 dark:border-white/10 bg-white dark:bg-[#111]">
                  <button
                    type="button"
                    onClick={(e) => toggleLike(selectedPrompt, e)}
                    className={`min-h-[44px] flex items-center gap-1.5 px-3.5 sm:px-4 py-2 rounded-xl text-xs font-bold tabular-nums transition-colors shrink-0 ${
                      auth.currentUser?.uid && selectedPrompt.likes?.includes(auth.currentUser.uid)
                        ? 'bg-red-50 text-red-600 dark:bg-red-950/30'
                        : 'bg-slate-100 text-slate-600 dark:bg-white/5 hover:bg-slate-200'
                    }`}
                  >
                    <Heart className={`w-4 h-4 ${auth.currentUser?.uid && selectedPrompt.likes?.includes(auth.currentUser.uid) ? 'fill-red-600' : ''}`} />
                    <span>{selectedPrompt.likes?.length || 0}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => handleImport(selectedPrompt)}
                    className="flex-1 min-h-[44px] py-2.5 px-4 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs sm:text-sm font-bold shadow-md shadow-indigo-500/20 transition-all flex items-center justify-center gap-2"
                  >
                    <Download className="w-4 h-4" />
                    <span>שמור לספרייה שלי</span>
                  </button>

                  {auth.currentUser?.uid === selectedPrompt.authorId ? (
                    <button
                      type="button"
                      onClick={(e) => handleDeletePublicPrompt(selectedPrompt, e)}
                      className="min-w-[44px] min-h-[44px] flex items-center justify-center bg-rose-50 hover:bg-rose-100 text-rose-600 dark:bg-rose-950/30 dark:hover:bg-rose-950/50 dark:text-rose-400 rounded-xl transition-colors shrink-0"
                      title="הסר פרומפט מהקהילה"
                      aria-label="הסר פרומפט מהקהילה"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={(e) => handleOpenReport(selectedPrompt, e)}
                      className="min-w-[44px] min-h-[44px] flex items-center justify-center bg-slate-100 hover:bg-rose-50 text-slate-500 hover:text-rose-600 dark:bg-white/5 dark:hover:bg-rose-950/30 dark:hover:text-rose-400 rounded-xl transition-colors shrink-0"
                      title="דווח על תוכן פוגעני או ספאם"
                      aria-label="דווח על תוכן פוגעני או ספאם"
                    >
                      <Flag className="w-4 h-4" />
                    </button>
                  )}
                </div>
              </div>

              {/* Comments Sidebar / Mobile Comments Tab */}
              <div
                className={`${
                  detailMobileTab === 'comments' ? 'flex' : 'hidden md:flex'
                } flex-1 md:flex-none w-full md:w-96 min-h-0 flex-col bg-slate-50 dark:bg-[#0d0d0d]`}
              >
                <div className="hidden md:flex p-4 border-b border-slate-200 dark:border-white/10 font-bold text-xs text-slate-900 dark:text-white items-center justify-between shrink-0">
                  <div className="flex items-center gap-2">
                    <MessageSquare className="w-4 h-4 text-indigo-500" />
                    <span>תגובות הקהילה ({comments.length})</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setSelectedPrompt(null)}
                    aria-label="סגור חלון"
                    className="p-1 text-slate-400 hover:text-slate-600"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                <div className="flex-1 overflow-y-auto p-4 space-y-3">
                  {loadingComments ? (
                    <div className="flex justify-center py-8">
                      <Loader2 className="w-6 h-6 animate-spin text-slate-400" />
                    </div>
                  ) : comments.length > 0 ? (
                    comments.map(c => (
                      <div key={c.id} className="flex gap-2.5 group">
                        <div className="w-7 h-7 rounded-full overflow-hidden bg-slate-200 dark:bg-white/10 shrink-0 mt-0.5">
                          {c.authorPhoto ? (
                            <img src={c.authorPhoto} alt="" className="w-full h-full object-cover" />
                          ) : (
                            <UserIcon className="w-3.5 h-3.5 m-1.5 text-slate-500" />
                          )}
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="bg-white dark:bg-[#1a1a1a] p-3 rounded-2xl rounded-tr-none shadow-xs border border-slate-200/80 dark:border-white/5 relative">
                            <div className="flex items-center justify-between mb-1">
                              <span className="font-bold text-xs text-slate-900 dark:text-white">{c.authorName}</span>
                              {(auth.currentUser?.uid === c.authorId || c.authorId.startsWith('guest_')) && (
                                <button
                                  type="button"
                                  onClick={() => deleteComment(c.id)}
                                  className="min-w-[44px] min-h-[44px] md:min-w-[36px] md:min-h-[36px] flex items-center justify-center text-slate-400 hover:text-red-500 md:opacity-0 md:group-hover:opacity-100 transition-opacity rounded-xl active:scale-95"
                                  title="מחק תגובה"
                                  aria-label="מחק תגובה"
                                >
                                  <Trash2 className="w-4 h-4" />
                                </button>
                              )}
                            </div>
                            <p className="text-xs sm:text-[13px] text-slate-700 dark:text-slate-300 whitespace-pre-wrap leading-relaxed">{c.text}</p>
                          </div>
                          <div className="text-[11px] text-slate-400 mt-0.5 px-1">
                            {c.createdAt ? formatDistanceToNow(new Date(c.createdAt), { addSuffix: true, locale: he }) : ''}
                          </div>
                        </div>
                      </div>
                    ))
                  ) : (
                    <div className="text-center text-slate-400 py-12 text-xs">
                      אין עדיין תגובות. היה הראשון לכתוב תגובה!
                    </div>
                  )}
                </div>

                <div className="shrink-0 p-3 pb-safe bg-white dark:bg-[#111] border-t border-slate-200 dark:border-white/10">
                  <form onSubmit={postComment} className="relative">
                    <input
                      type="text"
                      value={newComment}
                      onChange={e => setNewComment(e.target.value)}
                      placeholder="כתוב תגובה לפרומפט זה..."
                      className="w-full min-h-[52px] bg-slate-100 dark:bg-white/5 border-none rounded-xl ps-3.5 pe-14 py-3 text-sm sm:text-xs focus:ring-2 focus:ring-indigo-500 outline-none text-slate-900 dark:text-white"
                    />
                    <button
                      type="submit"
                      disabled={!newComment.trim()}
                      aria-label="שלח תגובה"
                      className="absolute end-1 top-1/2 -translate-y-1/2 min-w-[44px] min-h-[44px] flex items-center justify-center bg-indigo-600 text-white rounded-xl hover:bg-indigo-700 disabled:opacity-40 transition-colors active:scale-95"
                    >
                      <CornerDownLeft className="w-4 h-4" />
                    </button>
                  </form>
                </div>
              </div>
            </div>
          </motion.div>
        </div>
      )}

      {/* Publish Prompt Modal (Bottom-Sheet on Mobile) */}
      {isPublishModalOpen && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-slate-900/60 backdrop-blur-xs" onClick={() => setIsPublishModalOpen(false)}>
          <motion.div
            initial={{ opacity: 0, y: 24 }}
            animate={{ opacity: 1, y: 0 }}
            className="bg-white dark:bg-[#111] rounded-t-3xl sm:rounded-3xl w-full max-w-xl p-5 sm:p-6 pb-safe shadow-2xl border border-slate-200 dark:border-white/10 max-h-[92dvh] overflow-y-auto"
            onClick={e => e.stopPropagation()}
            dir="rtl"
          >
            <div className="w-10 h-1 rounded-full bg-slate-300 dark:bg-white/20 mx-auto mb-3 sm:hidden" />
            <div className="flex items-center justify-between mb-5">
              <div className="flex items-center gap-2">
                <Sparkles className="w-5 h-5 text-indigo-500" />
                <h3 className="text-base sm:text-lg font-black text-slate-900 dark:text-white">פרסום פרומפט לקהילה</h3>
              </div>
              <button
                type="button"
                onClick={() => setIsPublishModalOpen(false)}
                aria-label="סגור חלון"
                className="min-w-[44px] min-h-[44px] rounded-xl bg-slate-100 dark:bg-white/10 text-slate-500 hover:text-slate-700 flex items-center justify-center active:scale-95"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handlePublishSubmit} className="space-y-4">
              {userPrompts.length > 0 && (
                <div>
                  <label className="block text-xs font-bold text-slate-600 dark:text-slate-400 mb-1.5">בחר מקור לפרומפט:</label>
                  <div className="grid grid-cols-2 gap-2 p-1 bg-slate-100 dark:bg-white/5 rounded-xl">
                    <button
                      type="button"
                      onClick={() => setPublishSource('saved')}
                      className={`min-h-[44px] py-2 text-xs font-bold rounded-lg transition-all ${
                        publishSource === 'saved' ? 'bg-white dark:bg-[#222] text-indigo-600 dark:text-indigo-400 shadow-xs' : 'text-slate-500'
                      }`}
                    >
                      מהספרייה שלי ({userPrompts.length})
                    </button>
                    <button
                      type="button"
                      onClick={() => setPublishSource('new')}
                      className={`min-h-[44px] py-2 text-xs font-bold rounded-lg transition-all ${
                        publishSource === 'new' ? 'bg-white dark:bg-[#222] text-indigo-600 dark:text-indigo-400 shadow-xs' : 'text-slate-500'
                      }`}
                    >
                      כתוב פרומפט חדש
                    </button>
                  </div>
                </div>
              )}

              {publishSource === 'saved' && userPrompts.length > 0 ? (
                <div>
                  <label className="block text-xs font-bold text-slate-600 dark:text-slate-400 mb-1.5">בחר פרומפט לפרסום:</label>
                  <select
                    value={selectedSavedPromptId}
                    onChange={e => setSelectedSavedPromptId(e.target.value)}
                    className="w-full min-h-[44px] bg-slate-50 dark:bg-[#1a1a1a] border border-slate-200 dark:border-white/10 rounded-xl px-3 py-2.5 text-sm sm:text-xs font-bold text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-indigo-500"
                    required
                  >
                    <option value="">-- בחר פרומפט מהספרייה --</option>
                    {userPrompts.map(p => (
                      <option key={p.id} value={p.id}>{p.title}</option>
                    ))}
                  </select>
                </div>
              ) : (
                <>
                  <div>
                    <label className="block text-xs font-bold text-slate-600 dark:text-slate-400 mb-1">כותרת הפרומפט:</label>
                    <input
                      type="text"
                      value={publishForm.title}
                      onChange={e => setPublishForm({ ...publishForm, title: e.target.value })}
                      placeholder="לדוגמה: פרומפט ליצירת תמונות מציאותיות"
                      className="w-full min-h-[44px] bg-slate-50 dark:bg-[#1a1a1a] border border-slate-200 dark:border-white/10 rounded-xl px-3.5 py-2.5 text-sm sm:text-xs font-bold text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-indigo-500"
                      required
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-600 dark:text-slate-400 mb-1">סוג הפרומפט:</label>
                    <div className="grid grid-cols-3 gap-2">
                      {[
                        { id: 'text', label: 'טקסט / LLM', icon: <FileText className="w-3.5 h-3.5" /> },
                        { id: 'image', label: 'תמונה AI', icon: <ImageIcon className="w-3.5 h-3.5" /> },
                        { id: 'code', label: 'קוד ותכנות', icon: <Code2 className="w-3.5 h-3.5" /> },
                      ].map(t => (
                        <button
                          key={t.id}
                          type="button"
                          onClick={() => setPublishForm({ ...publishForm, type: t.id as PromptType })}
                          className={`min-h-[44px] flex items-center justify-center gap-1.5 py-2 rounded-xl text-xs font-bold transition-all ${
                            publishForm.type === t.id ? 'bg-indigo-600 text-white shadow-xs' : 'bg-slate-100 dark:bg-white/5 text-slate-600 dark:text-slate-400'
                          }`}
                        >
                          {t.icon}
                          <span>{t.label}</span>
                        </button>
                      ))}
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-600 dark:text-slate-400 mb-1.5">קטגוריות:</label>
                    <div className="flex items-center sm:flex-wrap gap-2 overflow-x-auto sm:overflow-visible no-scrollbar scroll-strip-x touch-pan-x pb-1">
                      {categories.map(cat => {
                        const checked = publishForm.categories.includes(cat.id);
                        return (
                          <button
                            key={cat.id}
                            type="button"
                            onClick={() => setPublishForm(prev => ({
                              ...prev,
                              categories: checked ? prev.categories.filter(c => c !== cat.id) : [...prev.categories, cat.id]
                            }))}
                            className={`min-h-[44px] md:min-h-[36px] px-3.5 py-2 md:py-1.5 rounded-xl text-xs font-bold border transition-all whitespace-nowrap shrink-0 active:scale-95 ${
                              checked ? 'text-white' : 'bg-slate-50 dark:bg-white/5 text-slate-600 dark:text-slate-400 border-slate-200 dark:border-white/10'
                            }`}
                            style={checked ? { backgroundColor: cat.color, borderColor: cat.color } : {}}
                          >
                            {cat.name.replace(/\s*\([^)]*\)/, '')}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-600 dark:text-slate-400 mb-1">תוכן הפרומפט:</label>
                    <textarea
                      rows={5}
                      value={publishForm.content}
                      onChange={e => setPublishForm({ ...publishForm, content: e.target.value })}
                      placeholder="הכנס את תוכן הפרומפט שתרצה לשתף..."
                      className="w-full bg-slate-50 dark:bg-[#1a1a1a] border border-slate-200 dark:border-white/10 rounded-xl p-3 font-sans text-sm text-slate-800 dark:text-slate-200 outline-none focus:ring-2 focus:ring-indigo-500"
                      required
                    />
                  </div>
                </>
              )}

              <div>
                <label className="block text-xs font-bold text-slate-600 dark:text-slate-400 mb-1">תיאור קצר (אופציונלי):</label>
                <input
                  type="text"
                  value={publishForm.description}
                  onChange={e => setPublishForm({ ...publishForm, description: e.target.value })}
                  placeholder="הסבר קצר על מה הפרומפט עושה..."
                  className="w-full min-h-[44px] bg-slate-50 dark:bg-[#1a1a1a] border border-slate-200 dark:border-white/10 rounded-xl px-3.5 py-2.5 text-sm sm:text-xs text-slate-800 dark:text-white outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-600 dark:text-slate-400 mb-1">תגיות (מופרדות בפסיקים):</label>
                <input
                  type="text"
                  value={publishForm.tags}
                  onChange={e => setPublishForm({ ...publishForm, tags: e.target.value })}
                  placeholder="לדוגמה: שיווק, פיתוח, Midjourney"
                  className="w-full min-h-[44px] bg-slate-50 dark:bg-[#1a1a1a] border border-slate-200 dark:border-white/10 rounded-xl px-3.5 py-2.5 text-sm sm:text-xs text-slate-800 dark:text-white outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>

              <div className="flex items-center gap-2 pt-3 border-t border-slate-100 dark:border-white/5">
                <button
                  type="button"
                  onClick={() => setIsPublishModalOpen(false)}
                  className="min-h-[44px] px-4 py-2 text-xs font-bold text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-white/5 rounded-xl transition-colors"
                >
                  ביטול
                </button>
                <button
                  type="submit"
                  disabled={isPublishing}
                  className="flex-1 sm:flex-none min-h-[44px] px-5 py-2 bg-indigo-600 hover:bg-indigo-700 text-white text-xs sm:text-sm font-bold rounded-xl shadow-md transition-all flex items-center justify-center gap-1.5"
                >
                  {isPublishing ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
                  <span>פרסם עכשיו</span>
                </button>
              </div>
            </form>
          </motion.div>
        </div>
      )}

      {/* Report Modal (Bottom-Sheet on Mobile) */}
      {reportingPrompt && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-black/60 backdrop-blur-sm"
          onClick={() => !isSubmittingReport && setReportingPrompt(null)}
        >
          <motion.div
            initial={{ opacity: 0, y: 24 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 24 }}
            onClick={e => e.stopPropagation()}
            className="bg-white dark:bg-[#151515] border border-slate-200 dark:border-white/10 rounded-t-3xl sm:rounded-3xl p-5 sm:p-6 pb-safe w-full max-w-md shadow-2xl space-y-4 max-h-[90dvh] overflow-y-auto"
          >
            <div className="w-10 h-1 rounded-full bg-slate-300 dark:bg-white/20 mx-auto sm:hidden" />
            <div className="flex items-center justify-between border-b border-slate-100 dark:border-white/5 pb-3">
              <div className="flex items-center gap-2 text-rose-600 dark:text-rose-400 font-bold">
                <Flag className="w-5 h-5" />
                <h3 className="text-base font-extrabold text-slate-900 dark:text-white">דיווח על תוכן בקהילה</h3>
              </div>
              <button
                type="button"
                onClick={() => setReportingPrompt(null)}
                aria-label="סגור חלון"
                className="min-w-[44px] min-h-[44px] rounded-xl bg-slate-100 dark:bg-white/10 text-slate-500 flex items-center justify-center active:scale-95"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-3 bg-slate-50 dark:bg-white/5 rounded-xl border border-slate-200/60 dark:border-white/5 text-xs">
              <span className="font-bold text-slate-500">פרומפט מדווח:</span>
              <p className="font-extrabold text-slate-800 dark:text-slate-200 truncate mt-0.5">{reportingPrompt.title}</p>
            </div>

            <form onSubmit={handleReportSubmit} className="space-y-4">
              <div className="space-y-2">
                {[
                  { id: 'spam', label: 'ספאם, פרסומת מסחרית או תוכן חוזר' },
                  { id: 'offensive', label: 'תוכן פוגעני, אלים או בלתי הולם' },
                  { id: 'copyright', label: 'הפרת זכויות יוצרים או גניבת תוכן' },
                  { id: 'misleading', label: 'מידע שגוי, מטעה או פרומפט שבור' },
                  { id: 'other', label: 'אחר' },
                ].map(option => (
                  <label
                    key={option.id}
                    className={`min-h-[44px] flex items-center gap-2.5 p-3 rounded-xl border text-xs cursor-pointer transition-all ${
                      reportReason === option.id
                        ? 'bg-rose-50/70 dark:bg-rose-950/30 border-rose-300 dark:border-rose-800 text-rose-800 dark:text-rose-200 font-bold'
                        : 'bg-white dark:bg-white/5 border-slate-200 dark:border-white/10 text-slate-600 dark:text-slate-400 hover:bg-slate-50'
                    }`}
                  >
                    <input
                      type="radio"
                      name="reportReason"
                      value={option.id}
                      checked={reportReason === option.id}
                      onChange={() => setReportReason(option.id as any)}
                      className="accent-rose-600"
                    />
                    <span>{option.label}</span>
                  </label>
                ))}
              </div>

              <textarea
                rows={2}
                value={reportNotes}
                onChange={e => setReportNotes(e.target.value)}
                placeholder="הערות נוספות (אופציונלי)..."
                className="w-full bg-slate-50 dark:bg-[#1a1a1a] border border-slate-200 dark:border-white/10 rounded-xl p-3 text-sm sm:text-xs text-slate-800 dark:text-white outline-none focus:ring-2 focus:ring-rose-500 resize-none"
              />

              <div className="flex items-center gap-2 pt-2 border-t border-slate-100 dark:border-white/5">
                <button
                  type="button"
                  onClick={() => setReportingPrompt(null)}
                  className="min-h-[44px] px-4 py-2 text-xs font-bold text-slate-600 dark:text-slate-400 hover:bg-slate-100 rounded-xl"
                >
                  ביטול
                </button>
                <button
                  type="submit"
                  disabled={isSubmittingReport}
                  className="flex-1 sm:flex-none min-h-[44px] px-5 py-2 bg-rose-600 hover:bg-rose-700 text-white text-xs sm:text-sm font-bold rounded-xl shadow-md flex items-center justify-center gap-1.5"
                >
                  {isSubmittingReport ? <Loader2 className="w-4 h-4 animate-spin" /> : <Flag className="w-4 h-4" />}
                  <span>שלח דיווח והסתר</span>
                </button>
              </div>
            </form>
          </motion.div>
        </div>
      )}
      {/* Dedicated Mobile Filter Bottom Drawer (Categories, Tags & Prompt Type) */}
      <AnimatePresence>
        {isMobileFiltersOpen && (
          <div
            className="fixed inset-0 z-50 md:hidden flex items-end justify-center bg-slate-900/60 backdrop-blur-xs"
            onClick={() => setIsMobileFiltersOpen(false)}
            role="dialog"
            aria-modal="true"
            aria-label="סינון פרומפטים בקהילה"
          >
            <motion.div
              initial={{ y: '100%' }}
              animate={{ y: 0 }}
              exit={{ y: '100%' }}
              transition={{ type: 'spring', damping: 30, stiffness: 320 }}
              onClick={e => e.stopPropagation()}
              dir="rtl"
              className="bg-white dark:bg-[#111] rounded-t-3xl w-full max-h-[86dvh] flex flex-col shadow-2xl border-t border-slate-200 dark:border-white/10 overflow-hidden"
            >
              {/* Drawer Handle & Header */}
              <div className="shrink-0 px-4 pt-3 pb-3 border-b border-slate-200 dark:border-white/10">
                <div className="w-10 h-1 rounded-full bg-slate-300 dark:bg-white/20 mx-auto mb-3" />
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <SlidersHorizontal className="w-4 h-4 text-indigo-500 shrink-0" />
                    <h3 className="text-base font-black text-slate-900 dark:text-white">סינון קהילה</h3>
                    {activeFilterCount > 0 && (
                      <span className="px-2 py-0.5 rounded-full bg-indigo-100 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 text-xs font-bold">
                        {activeFilterCount} פעילים
                      </span>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => setIsMobileFiltersOpen(false)}
                    aria-label="סגור מגירת סינון"
                    className="min-w-[44px] min-h-[44px] rounded-xl bg-slate-100 dark:bg-white/10 text-slate-600 dark:text-slate-300 flex items-center justify-center active:scale-95"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>
              </div>

              {/* Drawer Scrollable Body */}
              <div className="flex-1 overflow-y-auto px-4 py-4 space-y-5">
                {/* Prompt Type */}
                <div className="space-y-2.5">
                  <div className="text-xs font-extrabold text-slate-500 dark:text-slate-400">סוג פרומפט</div>
                  <div className="grid grid-cols-2 gap-2">
                    {[
                      { id: 'all', label: 'כל הסוגים', icon: <Sparkles className="w-4 h-4 shrink-0" /> },
                      { id: 'text', label: 'טקסט / LLM', icon: <FileText className="w-4 h-4 shrink-0" /> },
                      { id: 'image', label: 'תמונות AI', icon: <ImageIcon className="w-4 h-4 shrink-0" /> },
                      { id: 'code', label: 'קוד ותכנות', icon: <Code2 className="w-4 h-4 shrink-0" /> },
                    ].map(tab => (
                      <button
                        key={tab.id}
                        type="button"
                        onClick={() => setTypeFilter(tab.id as any)}
                        className={`min-h-[44px] flex items-center justify-center gap-2 px-3.5 py-2.5 rounded-xl text-xs font-bold transition-all active:scale-[0.98] ${
                          typeFilter === tab.id
                            ? 'bg-indigo-600 text-white shadow-xs'
                            : 'bg-slate-100 dark:bg-white/5 text-slate-700 dark:text-slate-300 border border-slate-200/70 dark:border-white/10'
                        }`}
                      >
                        {tab.icon}
                        <span className="truncate">{tab.label}</span>
                      </button>
                    ))}
                  </div>
                </div>

                {/* Categories */}
                <div className="space-y-2.5">
                  <div className="text-xs font-extrabold text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
                    <Layers className="w-3.5 h-3.5 text-indigo-500" />
                    <span>קטגוריות</span>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => setSelectedCategory('all')}
                      className={`min-h-[44px] px-4 py-2 rounded-xl text-xs font-bold transition-all active:scale-95 ${
                        selectedCategory === 'all'
                          ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-900 shadow-2xs'
                          : 'bg-slate-100 dark:bg-white/5 text-slate-700 dark:text-slate-300 border border-slate-200/70 dark:border-white/10'
                      }`}
                    >
                      הכל
                    </button>
                    {categories.map(cat => {
                      const isSel = selectedCategory === cat.id;
                      return (
                        <button
                          key={cat.id}
                          type="button"
                          onClick={() => setSelectedCategory(isSel ? 'all' : cat.id)}
                          className={`min-h-[44px] px-4 py-2 rounded-xl text-xs font-bold transition-all border flex items-center gap-2 active:scale-95 ${
                            isSel
                              ? 'text-white shadow-xs'
                              : 'bg-white dark:bg-white/5 text-slate-700 dark:text-slate-300 border-slate-200/80 dark:border-white/10'
                          }`}
                          style={isSel ? { backgroundColor: cat.color, borderColor: cat.color } : {}}
                        >
                          <span className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: isSel ? '#fff' : cat.color }} />
                          <span>{cat.name.replace(/\s*\([^)]*\)/, '')}</span>
                          {isSel && <Check className="w-3.5 h-3.5 shrink-0" />}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Tags */}
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <div className="text-xs font-extrabold text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
                      <Tag className="w-3.5 h-3.5 text-indigo-500" />
                      <span>תגיות (בחירה מרובה)</span>
                    </div>
                    {selectedTags.length > 0 && (
                      <span className="text-[11px] font-bold text-indigo-600 dark:text-indigo-400">
                        נבחרו {selectedTags.length}
                      </span>
                    )}
                  </div>

                  {allCommunityTags.length > 8 && (
                    <div className="relative">
                      <Search className="w-4 h-4 absolute start-3.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
                      <input
                        type="text"
                        value={mobileTagQuery}
                        onChange={e => setMobileTagQuery(e.target.value)}
                        placeholder="חפש תגית..."
                        aria-label="חיפוש תגית"
                        className="w-full min-h-[44px] ps-10 pe-11 py-2.5 bg-slate-100 dark:bg-white/5 border border-transparent focus:border-indigo-500 rounded-xl text-sm outline-none text-slate-900 dark:text-white"
                      />
                      {mobileTagQuery && (
                        <button
                          type="button"
                          onClick={() => setMobileTagQuery('')}
                          aria-label="נקה חיפוש תגית"
                          className="absolute end-0 top-1/2 -translate-y-1/2 min-w-[44px] min-h-[44px] flex items-center justify-center text-slate-400 hover:text-slate-600"
                        >
                          <X className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  )}

                  <div className="flex flex-wrap gap-2">
                    {allCommunityTags
                      .filter(tag => !mobileTagQuery.trim() || tag.toLowerCase().includes(mobileTagQuery.trim().toLowerCase()))
                      .map(tag => {
                        const isSelected = selectedTags.includes(tag);
                        return (
                          <button
                            key={tag}
                            type="button"
                            onClick={() => toggleCommunityTag(tag)}
                            className={`min-h-[44px] inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-medium transition-all active:scale-95 ${
                              isSelected
                                ? 'bg-indigo-600 text-white font-bold shadow-xs'
                                : 'bg-slate-100 dark:bg-white/5 text-slate-700 dark:text-slate-300 border border-slate-200/70 dark:border-white/10'
                            }`}
                          >
                            <span>#{tag}</span>
                            {isSelected && <X className="w-3.5 h-3.5 shrink-0" />}
                          </button>
                        );
                      })}
                  </div>
                </div>
              </div>

              {/* Sticky Drawer Footer */}
              <div className="shrink-0 flex items-center gap-2.5 px-4 pt-3 pb-safe border-t border-slate-200 dark:border-white/10 bg-white dark:bg-[#111]">
                <button
                  type="button"
                  onClick={() => {
                    setSelectedTags([]);
                    setSelectedCategory('all');
                    setTypeFilter('all');
                    setMobileTagQuery('');
                  }}
                  disabled={activeFilterCount === 0}
                  className="min-h-[44px] px-4 py-2.5 rounded-xl text-xs font-bold text-slate-600 dark:text-slate-300 bg-slate-100 dark:bg-white/10 disabled:opacity-40 transition-colors active:scale-95"
                >
                  אפס הכל
                </button>
                <button
                  type="button"
                  onClick={() => setIsMobileFiltersOpen(false)}
                  className="flex-1 min-h-[44px] px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-bold shadow-md shadow-indigo-500/20 flex items-center justify-center gap-2 active:scale-[0.98]"
                >
                  <span>הצג {filteredPrompts.length} פרומפטים</span>
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Card Header Quick-Actions Popover Menu (Single-Tap Mobile & Desktop) */}
      <AnimatePresence>
        {quickMenuState && activeQuickMenuPrompt && (
          <div key={quickMenuState.menuKey} className="contents">
            <div
              className="fixed inset-0 z-40 bg-slate-900/10 dark:bg-black/25 md:bg-transparent"
              onClick={() => setQuickMenuState(null)}
              aria-hidden="true"
            />
            <motion.div
              role="menu"
              aria-label={`פעולות מהירות עבור ${activeQuickMenuPrompt.title}`}
              dir="rtl"
              initial={{ opacity: 0, scale: 0.96, y: quickMenuState.openUpward ? 6 : -6 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: quickMenuState.openUpward ? 6 : -6 }}
              transition={{ duration: 0.14, ease: [0.16, 1, 0.3, 1] }}
              style={{
                position: 'fixed',
                left: `${quickMenuState.left}px`,
                ...(quickMenuState.openUpward
                  ? { bottom: `${Math.max(12, window.innerHeight - quickMenuState.top)}px` }
                  : { top: `${quickMenuState.top}px` }),
              }}
              onClick={(e) => e.stopPropagation()}
              className="z-50 w-[232px] max-w-[calc(100vw-24px)] max-h-[calc(100dvh-24px)] overflow-y-auto rounded-2xl bg-white dark:bg-[#18181b] border border-slate-200/90 dark:border-white/15 shadow-2xl shadow-slate-900/15 dark:shadow-black/60 p-1.5"
            >
              <div className="px-2.5 py-1.5 mb-1 border-b border-slate-100 dark:border-white/10">
                <div className="text-[11px] font-extrabold text-slate-900 dark:text-white truncate">
                  {activeQuickMenuPrompt.title}
                </div>
                <div className="text-[10px] text-slate-400 truncate">
                  {activeQuickMenuPrompt.authorName} · {activeQuickMenuPrompt.platform || 'כללי'}
                </div>
              </div>

              <button
                type="button"
                role="menuitem"
                onClick={(e) => {
                  handleQuickCopy(activeQuickMenuPrompt.content, activeQuickMenuPrompt.id, e);
                  setQuickMenuState(null);
                }}
                className="w-full min-h-[44px] md:min-h-[38px] px-2.5 py-2 rounded-xl text-xs font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-white/10 flex items-center justify-between gap-2 touch-manipulation transition-colors active:scale-[0.98]"
              >
                <span className="flex items-center gap-2.5">
                  {copiedPromptId === activeQuickMenuPrompt.id ? (
                    <Check className="w-4 h-4 text-emerald-500 shrink-0" />
                  ) : (
                    <Copy className="w-4 h-4 text-slate-500 dark:text-slate-400 shrink-0" />
                  )}
                  <span>{copiedPromptId === activeQuickMenuPrompt.id ? 'הועתק ללוח!' : 'העתק פרומפט'}</span>
                </span>
              </button>

              <button
                type="button"
                role="menuitem"
                onClick={(e) => {
                  handleImport(activeQuickMenuPrompt, e);
                  setQuickMenuState(null);
                }}
                className="w-full min-h-[44px] md:min-h-[38px] px-2.5 py-2 rounded-xl text-xs font-bold text-indigo-600 dark:text-indigo-400 hover:bg-indigo-50 dark:hover:bg-indigo-950/40 flex items-center justify-between gap-2 touch-manipulation transition-colors active:scale-[0.98]"
              >
                <span className="flex items-center gap-2.5">
                  <Download className="w-4 h-4 shrink-0" />
                  <span>שמור לספרייה שלי</span>
                </span>
              </button>

              <button
                type="button"
                role="menuitem"
                onClick={(e) => {
                  toggleLike(activeQuickMenuPrompt, e);
                  setQuickMenuState(null);
                }}
                className="w-full min-h-[44px] md:min-h-[38px] px-2.5 py-2 rounded-xl text-xs font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-white/10 flex items-center justify-between gap-2 touch-manipulation transition-colors active:scale-[0.98]"
              >
                <span className="flex items-center gap-2.5">
                  <Heart
                    className={`w-4 h-4 shrink-0 ${
                      auth.currentUser?.uid && activeQuickMenuPrompt.likes?.includes(auth.currentUser.uid)
                        ? 'fill-red-500 text-red-500'
                        : 'text-slate-500 dark:text-slate-400'
                    }`}
                  />
                  <span>
                    {auth.currentUser?.uid && activeQuickMenuPrompt.likes?.includes(auth.currentUser.uid)
                      ? 'הסר לייק'
                      : 'אהבתי'}
                  </span>
                </span>
                <span className="text-[11px] font-bold text-slate-400 tabular-nums">
                  {activeQuickMenuPrompt.likes?.length || 0}
                </span>
              </button>

              <button
                type="button"
                role="menuitem"
                onClick={(e) => {
                  e.stopPropagation();
                  openPromptDetail(activeQuickMenuPrompt, 'comments');
                  setQuickMenuState(null);
                }}
                className="w-full min-h-[44px] md:min-h-[38px] px-2.5 py-2 rounded-xl text-xs font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-white/10 flex items-center justify-between gap-2 touch-manipulation transition-colors active:scale-[0.98]"
              >
                <span className="flex items-center gap-2.5">
                  <MessageSquare className="w-4 h-4 text-slate-500 dark:text-slate-400 shrink-0" />
                  <span>תגובות ופרטים</span>
                </span>
                <span className="text-[11px] font-bold text-slate-400 tabular-nums">
                  {activeQuickMenuPrompt.commentsCount || 0}
                </span>
              </button>

              <button
                type="button"
                role="menuitem"
                onClick={(e) => {
                  handleSharePublicPrompt(activeQuickMenuPrompt, e);
                  setQuickMenuState(null);
                }}
                className="w-full min-h-[44px] md:min-h-[38px] px-2.5 py-2 rounded-xl text-xs font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-white/10 flex items-center justify-between gap-2 touch-manipulation transition-colors active:scale-[0.98]"
              >
                <span className="flex items-center gap-2.5">
                  <Share2 className="w-4 h-4 text-slate-500 dark:text-slate-400 shrink-0" />
                  <span>שתף קישור</span>
                </span>
              </button>

              {auth.currentUser && auth.currentUser.uid !== activeQuickMenuPrompt.authorId && (
                <button
                  type="button"
                  role="menuitem"
                  onClick={(e) => {
                    toggleFollow(activeQuickMenuPrompt.authorId, e);
                    setQuickMenuState(null);
                  }}
                  className="w-full min-h-[44px] md:min-h-[38px] px-2.5 py-2 rounded-xl text-xs font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-white/10 flex items-center justify-between gap-2 touch-manipulation transition-colors active:scale-[0.98]"
                >
                  <span className="flex items-center gap-2.5">
                    {following.includes(activeQuickMenuPrompt.authorId) ? (
                      <UserCheck className="w-4 h-4 text-emerald-500 shrink-0" />
                    ) : (
                      <UserPlus className="w-4 h-4 text-slate-500 dark:text-slate-400 shrink-0" />
                    )}
                    <span>
                      {following.includes(activeQuickMenuPrompt.authorId) ? 'עוקב אחרי היוצר' : 'עקוב אחרי היוצר'}
                    </span>
                  </span>
                </button>
              )}

              <div className="my-1 border-t border-slate-100 dark:border-white/10" />

              {auth.currentUser?.uid === activeQuickMenuPrompt.authorId ? (
                <button
                  type="button"
                  role="menuitem"
                  onClick={(e) => {
                    handleDeletePublicPrompt(activeQuickMenuPrompt, e);
                    setQuickMenuState(null);
                  }}
                  className="w-full min-h-[44px] md:min-h-[38px] px-2.5 py-2 rounded-xl text-xs font-bold text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/30 flex items-center gap-2.5 touch-manipulation transition-colors active:scale-[0.98]"
                >
                  <Trash2 className="w-4 h-4 shrink-0" />
                  <span>הסר מהקהילה</span>
                </button>
              ) : (
                <button
                  type="button"
                  role="menuitem"
                  onClick={(e) => {
                    handleOpenReport(activeQuickMenuPrompt, e);
                    setQuickMenuState(null);
                  }}
                  className="w-full min-h-[44px] md:min-h-[38px] px-2.5 py-2 rounded-xl text-xs font-bold text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/30 flex items-center gap-2.5 touch-manipulation transition-colors active:scale-[0.98]"
                >
                  <Flag className="w-4 h-4 shrink-0" />
                  <span>דווח על תוכן</span>
                </button>
              )}
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Creator Profile Modal */}
      <AnimatePresence>
        {selectedCreatorProfile && (
          <div
            className="fixed inset-0 z-[170] bg-slate-950/60 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4"
            onClick={() => setSelectedCreatorId(null)}
            dir="rtl"
          >
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 20 }}
              onClick={(e) => e.stopPropagation()}
              className="w-full sm:max-w-2xl max-h-[88dvh] bg-white dark:bg-[#111114] border border-slate-200 dark:border-white/10 rounded-t-3xl sm:rounded-2xl shadow-2xl flex flex-col overflow-hidden pb-[env(safe-area-inset-bottom)]"
            >
              <div className="p-5 border-b border-slate-200 dark:border-white/10 flex items-center justify-between gap-3">
                <div className="flex items-center gap-3.5 min-w-0">
                  <div className="w-12 h-12 rounded-2xl overflow-hidden bg-indigo-100 dark:bg-indigo-500/15 flex items-center justify-center shrink-0">
                    {selectedCreatorProfile.photoURL ? (
                      <img src={selectedCreatorProfile.photoURL} alt="" className="w-full h-full object-cover" />
                    ) : (
                      <UserIcon className="w-6 h-6 text-indigo-600 dark:text-indigo-400" />
                    )}
                  </div>
                  <div className="min-w-0">
                    <h3 className="text-base sm:text-lg font-black text-slate-900 dark:text-white truncate">
                      {selectedCreatorProfile.name}
                    </h3>
                    <div className="text-xs text-slate-500 dark:text-slate-400 flex items-center gap-2 flex-wrap tabular-nums mt-0.5">
                      <span>{selectedCreatorProfile.prompts.length} פרומפטים</span>
                      <span>·</span>
                      <span>{selectedCreatorProfile.totalLikes} לייקים</span>
                      {selectedCreatorProfile.avgRating > 0 && (
                        <>
                          <span>·</span>
                          <span>דירוג {selectedCreatorProfile.avgRating.toFixed(1)}</span>
                        </>
                      )}
                      <span>·</span>
                      <span>{selectedCreatorProfile.totalUses} שימושים</span>
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  {(!auth.currentUser || auth.currentUser.uid !== selectedCreatorProfile.id) && (
                    <button
                      type="button"
                      onClick={(e) => toggleFollow(selectedCreatorProfile.id, e)}
                      className={`min-h-[42px] px-4 rounded-xl text-xs font-bold flex items-center gap-1.5 whitespace-nowrap shrink-0 ${
                        following.includes(selectedCreatorProfile.id)
                          ? 'bg-emerald-600 hover:bg-emerald-700 text-white'
                          : 'bg-indigo-600 hover:bg-indigo-700 text-white'
                      }`}
                    >
                      {following.includes(selectedCreatorProfile.id) ? (
                        <>
                          <UserCheck className="w-4 h-4" />
                          עוקב
                        </>
                      ) : (
                        <>
                          <UserPlus className="w-4 h-4" />
                          עקוב
                        </>
                      )}
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setSelectedCreatorId(null)}
                    aria-label="סגור פרופיל יוצר"
                    className="min-h-[42px] min-w-[42px] rounded-xl flex items-center justify-center text-slate-500 hover:bg-slate-100 dark:hover:bg-white/10"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>
              </div>

              <div className="flex-1 overflow-y-auto p-5 space-y-4">
                {selectedCreatorProfile.packs.length > 0 && (
                  <div className="space-y-2">
                    <h4 className="text-xs font-bold text-slate-500 dark:text-slate-400">
                      ערכות שאצר ({selectedCreatorProfile.packs.length})
                    </h4>
                    {selectedCreatorProfile.packs.map((pack) => (
                      <div
                        key={pack.id}
                        className="p-3.5 rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50/70 dark:bg-white/[0.03] flex items-center justify-between gap-3"
                      >
                        <div className="min-w-0">
                          <div className="text-sm font-bold truncate">{pack.title}</div>
                          <div className="text-xs text-slate-500 truncate">{pack.prompts.length} פרומפטים</div>
                        </div>
                        <button
                          type="button"
                          onClick={(e) => handleImportCuratedPack(pack, e)}
                          className="min-h-[38px] px-3 rounded-lg bg-indigo-600 text-white text-xs font-bold whitespace-nowrap shrink-0"
                        >
                          ייבא ערכה
                        </button>
                      </div>
                    ))}
                  </div>
                )}

                <div className="space-y-2">
                  <h4 className="text-xs font-bold text-slate-500 dark:text-slate-400">
                    פרומפטים שפורסמו ({selectedCreatorProfile.prompts.length})
                  </h4>
                  {selectedCreatorProfile.prompts.length === 0 ? (
                    <div className="py-8 text-center text-xs text-slate-500">
                      אין עדיין פרומפטים ציבוריים בודדים מיוצר זה
                    </div>
                  ) : (
                    selectedCreatorProfile.prompts.map((p) => (
                      <div
                        key={p.id}
                        onClick={() => {
                          setSelectedCreatorId(null);
                          openPromptDetail(p);
                        }}
                        className="p-3.5 rounded-xl border border-slate-200 dark:border-white/10 hover:border-indigo-400 cursor-pointer transition-colors space-y-1.5"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div className="text-sm font-bold text-slate-900 dark:text-white truncate">
                            {p.title}
                          </div>
                          <div className="text-[11px] text-slate-500 flex items-center gap-2 shrink-0 tabular-nums">
                            <span>❤️ {p.likes?.length || 0}</span>
                            {p.averageRating ? <span>⭐ {p.averageRating.toFixed(1)}</span> : null}
                          </div>
                        </div>
                        <p className="text-xs text-slate-500 dark:text-slate-400 line-clamp-2">
                          {p.description || p.content}
                        </p>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Curated Pack Preview Modal */}
      <AnimatePresence>
        {selectedPack && (
          <div
            className="fixed inset-0 z-[170] bg-slate-950/60 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4"
            onClick={() => setSelectedPack(null)}
            dir="rtl"
          >
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 20 }}
              onClick={(e) => e.stopPropagation()}
              className="w-full sm:max-w-3xl max-h-[90dvh] bg-white dark:bg-[#111114] border border-slate-200 dark:border-white/10 rounded-t-3xl sm:rounded-2xl shadow-2xl flex flex-col overflow-hidden pb-[env(safe-area-inset-bottom)]"
            >
              <div className="p-5 border-b border-slate-200 dark:border-white/10 flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="text-xs font-bold text-indigo-600 dark:text-indigo-400">
                    {selectedPack.category} · אוצר: {selectedPack.curatorName}
                  </div>
                  <h3 className="text-lg font-black text-slate-900 dark:text-white mt-0.5">
                    {selectedPack.title}
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">{selectedPack.subtitle}</p>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedPack(null)}
                  className="min-h-[42px] min-w-[42px] rounded-xl flex items-center justify-center text-slate-500 hover:bg-slate-100 dark:hover:bg-white/10 shrink-0"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="flex-1 overflow-y-auto p-5 space-y-3.5">
                {selectedPack.prompts.map((item, idx) => (
                  <div
                    key={idx}
                    className="p-4 rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50/70 dark:bg-white/[0.02] space-y-2"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <h4 className="text-sm font-bold text-slate-900 dark:text-white">
                        {idx + 1}. {item.title}
                      </h4>
                      <span className="text-xs text-slate-500 shrink-0">{item.platform}</span>
                    </div>
                    <p className="text-xs text-slate-500 dark:text-slate-400">{item.description}</p>
                    <pre className="text-xs leading-relaxed whitespace-pre-wrap font-sans bg-white dark:bg-black/30 border border-slate-200/70 dark:border-white/10 rounded-xl p-3 text-slate-800 dark:text-slate-200 max-h-44 overflow-y-auto">
                      {item.content}
                    </pre>
                  </div>
                ))}
              </div>

              <div className="p-4 border-t border-slate-200 dark:border-white/10 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setSelectedPack(null)}
                  className="min-h-[44px] px-4 rounded-xl border border-slate-200 dark:border-white/10 text-xs font-bold"
                >
                  סגור
                </button>
                <button
                  type="button"
                  onClick={(e) => {
                    handleImportCuratedPack(selectedPack, e);
                    setSelectedPack(null);
                  }}
                  className="min-h-[44px] px-5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-bold flex items-center gap-2"
                >
                  <Download className="w-4 h-4" />
                  ייבא את כל {selectedPack.prompts.length} הפרומפטים לספרייה
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
};
