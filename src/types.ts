export interface FewShotExample {
  id: string;
  input: string;
  output: string;
  isActive: boolean;
}

export interface PromptVersion {
  versionId?: string;
  version?: number;
  content: string;
  updatedAt: string;
  currentVersionName?: string;
  versionName?: string;
  changeNote?: string;
  author?: string;
}

export interface PromptBundle {
  id: string;
  title: string;
  description: string;
  category: string;
  icon?: string;
  promptIds: string[];
  tags: string[];
  createdAt: string;
  updatedAt?: string;
  isPreset?: boolean;
}

export type PromptType = 'text' | 'image' | 'code';

export type PromptWorkflowStatus = 'draft' | 'in_review' | 'ready' | 'archived' | (string & {});

export interface CustomKanbanColumn {
  id: string;
  label: string;
  description?: string;
  color: string;
  order: number;
  createdAt: string;
  updatedAt: string;
}

export interface CustomPlaceholder {
  id: string;
  name: string; // e.g. "topic" or "customer_name"
  label: string; // e.g. "נושא הפרומפט"
  type: 'text' | 'textarea' | 'select' | 'number' | 'date';
  defaultValue?: string;
  options?: string[]; // for 'select' type
  description?: string;
  required?: boolean;
}

export interface PromptTestScenario {
  id: string;
  name: string;
  variables: Record<string, string>;
  systemInstruction?: string;
  model?: string;
  baselineOutput?: string;
  baselineUpdatedAt?: string;
  createdAt: string;
}

export type ReminderPriority = 'low' | 'medium' | 'high' | 'normal' | 'urgent';

export interface PromptReminder {
  id: string;
  dateTime: string; // ISO string e.g. "2026-10-06T14:30"
  note?: string;
  isCompleted?: boolean;
  notified?: boolean;
  priority?: ReminderPriority;
  snoozedUntil?: string;
}

export interface Category {
  id: string;
  name: string;
  color: string;
  icon?: string;
  description?: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface TagRecord {
  id: string;
  name: string;
  color?: string;
  usageCount?: number;
  createdAt?: string;
  updatedAt?: string;
}

export interface Prompt {
  id: string;
  title: string;
  content: string;
  platform: string; 
  tags: string[];
  categories?: string[]; // IDs or names of categories the prompt belongs to
  reminder?: PromptReminder;
  folder: string; 
  projectId: string | null;
  favorite: boolean;
  createdAt: string;
  updatedAt: string;
  useCount: number;
  type?: PromptType; // 'text' | 'image' | 'code'
  imageModel?: string; // e.g. 'Midjourney v6', 'DALL-E 3', 'FLUX.1'
  aspectRatio?: string; // e.g. '16:9', '1:1', '9:16'
  negativePrompt?: string;
  imageStyle?: string; // e.g. 'Photorealistic', 'Anime', '3D Render'
  codeLanguage?: string; // e.g. 'TypeScript', 'Python', 'React'
  codeFramework?: string;
  isAIOptimized?: boolean;
  aiOptimized?: boolean;
  currentVersionName?: string;
  description?: string;
  dueDate?: string;
  lastUsedAt?: string;
  notes?: string;
  exampleOutput?: string;
  language: 'he' | 'en';
  topic?: string;
  history?: PromptVersion[];
  isReadOnly?: boolean;
  usageHistory?: string[];
  sortIndex?: number;
  testChatHistory?: {role: 'user'|'assistant', content: string}[];
  fewShotExamples?: FewShotExample[];
  qualityScore?: { upvotes: number; downvotes: number };
  forkedFromId?: string;
  forkedFromTitle?: string;
  mediaAttachments?: string[];
  keyboardShortcut?: string;
  chainNextPromptId?: string;
  teamComments?: PromptComment[];
  isPublic?: boolean;
  status?: PromptWorkflowStatus;
  accentColor?: string;
  variables?: string[]; // Defined placeholder variables (e.g. ['{{NAME}}', '{{ROLE}}'])
  customPlaceholders?: CustomPlaceholder[];
  testScenarios?: PromptTestScenario[];
  summary?: string;
  archived?: boolean;
}

export interface Folder {
  id: string;
  name: string;
  color?: string;
  icon?: string; 
  sharedWith?: string[];
  createdAt?: string;
  updatedAt?: string;
}

export interface Project {
  id: string;
  name: string;
  description?: string;
  color?: string;
}

export interface PlatformConfig {
  id: string;
  name: string;
  color: string;      
  bgColor: string;    
  textColor: string;  
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: string;
}

export interface UserProfile {
  uid: string;
  displayName: string;
  photoURL?: string;
  bio?: string;
  socialLinks?: {
    twitter?: string;
    github?: string;
    website?: string;
  };
  followers?: string[];
  following?: string[];
  createdAt?: string;
  updatedAt?: string;
}

export interface PublicPrompt extends Prompt {
  authorId: string;
  authorName: string;
  authorPhoto?: string;
  likes: string[];
  ratings?: Record<string, number>;
  ratingsCount?: number;
  averageRating?: number;
  commentsCount: number;
  trendingScore?: number;
}

export interface PromptComment {
  id: string;
  promptId: string;
  authorId: string;
  authorName: string;
  authorPhoto?: string;
  text: string;
  createdAt: string;
}

export interface AutomationRule {
  id: string;
  keyword: string;
  targetFolderId: string;
  matchIn: 'tags' | 'content' | 'both';
  isActive: boolean;
}

export type ShareVisibility = 'unlisted' | 'private_friends';

export interface SharedPromptLink {
  id: string;
  promptId: string;
  ownerId: string;
  ownerName: string;
  visibility: ShareVisibility;
  recipientEmails?: string[];
  message?: string;
  allowRemix?: boolean;
  title: string;
  description?: string;
  content: string;
  platform: string;
  tags?: string[];
  categories?: string[];
  type?: PromptType;
  variables?: string[];
  createdAt: string;
  updatedAt?: string;
}

export type ChainModelId = 'gemini-helium' | 'gemini-4-hydrogen' | 'gemini-3.5-flash-lite';
export type ChainThinkingLevel = 'auto' | 'minimal' | 'low' | 'medium' | 'high';

export interface WorkflowStep {
  id: string;
  title: string;
  promptId?: string;
  promptTemplate: string;
  systemInstruction?: string;
  model: ChainModelId;
  thinkingLevel?: ChainThinkingLevel;
}

export interface SavedWorkflowChain {
  id: string;
  name: string;
  description: string;
  defaultInput: string;
  steps: WorkflowStep[];
  createdAt: string;
  updatedAt: string;
}

export interface WorkflowStepRunResult {
  stepId: string;
  stepTitle: string;
  resolvedPrompt: string;
  output: string;
  model: string;
  latencyMs: number;
  estimatedTokens: number;
  status: 'idle' | 'running' | 'completed' | 'error';
  error?: string;
}

export interface WorkflowRunRecord {
  id: string;
  chainId: string;
  chainName: string;
  initialInput: string;
  startedAt: string;
  totalLatencyMs: number;
  status: 'completed' | 'failed' | 'stopped';
  stepResults: WorkflowStepRunResult[];
}

export type CoachGoal = 'production' | 'clarity' | 'structured' | 'concise' | 'creative';

export interface CoachRubricItem {
  criterion: string;
  label: string;
  score: number;
  status: 'strong' | 'needs_work' | 'missing';
  finding: string;
  fix: string;
}

export interface CoachEvaluationResult {
  overallScore: number;
  estimatedImprovedScore: number;
  summary: string;
  rubric: CoachRubricItem[];
  changesSummary: string[];
  rewrittenPrompt: string;
  suggestedVariables: string[];
  latencyMs?: number;
}

export interface CuratedPromptPackItem {
  title: string;
  description: string;
  content: string;
  platform: string;
  tags: string[];
  type?: PromptType;
}

export interface CuratedPromptPack {
  id: string;
  title: string;
  subtitle: string;
  category: string;
  curatorName: string;
  curatorId: string;
  accentColor: string;
  prompts: CuratedPromptPackItem[];
}
