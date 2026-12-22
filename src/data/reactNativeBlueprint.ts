export interface ImplementationPhase {
  step: number;
  id: string;
  titleHe: string;
  titleEn: string;
  durationHe: string;
  durationEn: string;
  summaryHe: string;
  summaryEn: string;
  packages: string[];
  deliverablesHe: string[];
  deliverablesEn: string[];
  fileIds: string[];
}

export interface StarterCodeFile {
  id: string;
  path: string;
  language: 'typescript' | 'tsx' | 'rules' | 'bash';
  titleHe: string;
  titleEn: string;
  summaryHe: string;
  summaryEn: string;
  code: string;
}

export const RN_IMPLEMENTATION_PHASES: ImplementationPhase[] = [
  {
    step: 1,
    id: 'bootstrap',
    titleHe: 'אתחול פרויקט React Native (Expo) והגדרת RTL מובנה',
    titleEn: 'Bootstrap Expo Router (TypeScript) & Native RTL Engine',
    durationHe: 'שלב 1 · תשתית',
    durationEn: 'Phase 1 · Foundation',
    summaryHe:
      'יצירת אפליקציית Expo TypeScript מודרנית, הפעלת I18nManager.forceRTL(true) לעברית טבעית וטעינת גופני Heebo ו-Rubik.',
    summaryEn:
      'Initialize Expo Router with strict TypeScript, configure I18nManager for native Hebrew RTL layout, and load Heebo + Rubik typography.',
    packages: ['expo-router', 'expo-localization', '@expo-google-fonts/heebo', 'react-native-safe-area-context'],
    deliverablesHe: [
      'אתחול Expo Router עם ניווט טאבים מותאם RTL',
      'נעילת כיוון ימין-לשמאל (I18nManager) ומילון תרגום מוקלד (Type-Safe)',
      'בידוד בלוקי קוד וכתובות אימייל ב-LTR ללא שבירת משפטים בעברית',
    ],
    deliverablesEn: [
      'Expo Router tab & stack navigation with RTL mirroring',
      'Native I18nManager RTL lock with typed Hebrew/English dictionary',
      'LTR isolation for email, code snippets, and {{VARIABLE}} chips',
    ],
    fileIds: ['setup-cli', 'rtl-setup'],
  },
  {
    step: 2,
    id: 'firebase-core',
    titleHe: 'חיבור Firebase SDK ואימות משתמשים מאובטח',
    titleEn: 'Firebase Core, Persistent Auth & Protected Routes',
    durationHe: 'שלב 2 · אבטחה ואימות',
    durationEn: 'Phase 2 · Auth & Security',
    summaryHe:
      'הגדרת Firebase Auth עם AsyncStorage persistence, מסך התחברות/הרשמה מלא עם מד חוזק סיסמה, והגנת מסכים באמצעות AuthContext.',
    summaryEn:
      'Configure Firebase Auth with React Native AsyncStorage persistence, AuthContext session listener, and full sign-in/sign-up validation.',
    packages: ['firebase', '@react-native-async-storage/async-storage'],
    deliverablesHe: [
      'שמירת סשן מאובטחת בין הפעלות האפליקציה עם getReactNativePersistence',
      'AuthContext ריאקטיבי שמפנה אוטומטית בין AuthStack ל-AppTabs',
      'טיפול בשגיאות Firebase בעברית ברורה ואימות סיסמה חזקה',
    ],
    deliverablesEn: [
      'Persistent mobile auth session via getReactNativePersistence',
      'Reactive AuthContext guarding private routes automatically',
      'Localized Hebrew error mapping & password strength validation',
    ],
    fileIds: ['firebase-init', 'auth-context', 'auth-screen'],
  },
  {
    step: 3,
    id: 'firestore-rules',
    titleHe: 'סכימת Firestore וחוקי אבטחה מבודדי משתמש',
    titleEn: 'Firestore Data Model & Owner-Scoped Security Rules',
    durationHe: 'שלב 3 · מסד נתונים',
    durationEn: 'Phase 3 · Database & Rules',
    summaryHe:
      'בניית תת-אוסף /users/{uid}/prompts/{promptId} עם אינדקסים לחיפוש מהיר וחוקי אבטחה שאוכפים בעלות, אורכי שדות וטיפוסי מטה-דאטה.',
    summaryEn:
      'Model /users/{uid}/prompts/{promptId} subcollections with strict owner isolation, payload length limits, and metadata schema checks.',
    packages: ['firebase/firestore'],
    deliverablesHe: [
      'בידוד מוחלט של נתונים לפי request.auth.uid == userId',
      'ולידציית סכמה ברמת שרת לכותרת, תוכן, קטגוריה, פלטפורמה ותגיות',
      'תמיכה בסנכרון אופליין אוטומטי ובזמן אמת בין מכשירים',
    ],
    deliverablesEn: [
      'Strict tenant isolation via request.auth.uid == userId',
      'Server-side validation of title, content, platform, category & tags',
      'Real-time onSnapshot listeners with automatic offline cache',
    ],
    fileIds: ['firestore-rules'],
  },
  {
    step: 4,
    id: 'dashboard-screen',
    titleHe: 'בניית מסך דאשבורד המשתמש (User Dashboard)',
    titleEn: 'User Dashboard Screen with Live KPIs & Quick Copy',
    durationHe: 'שלב 4 · דאשבורד',
    durationEn: 'Phase 4 · Dashboard',
    summaryHe:
      'מסך ראשי מהיר עם מדדי שימוש בזמן אמת (onSnapshot), סינון קטגוריות, חיפוש מיידי והעתקה בלחיצה אחת ללוח עם משוב הפטי.',
    summaryEn:
      'Real-time dashboard featuring live KPIs, category filter chips, instant search, and one-tap clipboard copy with haptic confirmation.',
    packages: ['expo-clipboard', 'expo-haptics', 'lucide-react-native'],
    deliverablesHe: [
      'כרטיסי מדדים (סה"כ פרומפטים, מועדפים, שימושים) ביישור RTL מדויק',
      'רשימת FlatList ממוטבת עם טעינה הדרגתית (initialNumToRender)',
      'העתקה מיידית ועדכון מונה שימושים אטומי באמצעות increment(1)',
    ],
    deliverablesEn: [
      'RTL-aligned KPI summary cards (total prompts, favorites, uses)',
      'Virtualized FlatList tuned for mobile memory performance',
      'One-tap copy with Haptics feedback and atomic increment(1) counter',
    ],
    fileIds: ['dashboard-screen'],
  },
  {
    step: 5,
    id: 'save-prompt-screen',
    titleHe: 'מסך שמירת פרומפט עם מטה-דאטה ומשתנים דינמיים',
    titleEn: 'Save Prompt Screen with Metadata, Tags & {{Variables}}',
    durationHe: 'שלב 5 · יצירה ועריכה',
    durationEn: 'Phase 5 · Prompt Composer',
    summaryHe:
      'טופס עשיר ונוח למובייל לשמירת פרומפטים עם פלטפורמת AI, קטגוריה, תגיות מרובות, זיהוי אוטומטי של משתני {{NAME}} ושמירה מאובטחת ל-Firestore.',
    summaryEn:
      'Mobile-first composer with AI platform selector, category picker, multi-tag chips, automatic {{VARIABLE}} extraction, and Firestore writes.',
    packages: ['firebase/firestore', 'lucide-react-native'],
    deliverablesHe: [
      'זיהוי אוטומטי בזמן אמת של משתנים בתבנית {{PLACEHOLDER}}',
      'הוספה והסרה מהירה של תגיות, קטגוריה ופלטפורמת יעד',
      'KeyboardAvoidingView מותאם iOS/Android ואימות קלט לפני שליחה',
    ],
    deliverablesEn: [
      'Live regex extraction of {{VARIABLE}} placeholders as you type',
      'Interactive tag chips, category selector, and target AI model picker',
      'KeyboardAvoidingView polish and pre-write payload sanitization',
    ],
    fileIds: ['save-prompt-screen'],
  },
];

export const RN_STARTER_FILES: StarterCodeFile[] = [
  {
    id: 'setup-cli',
    path: '01-setup-commands.sh',
    language: 'bash',
    titleHe: 'פקודות התקנה ומבנה תיקיות',
    titleEn: 'CLI Setup & Project Tree',
    summaryHe: 'יצירת פרויקט Expo TypeScript והתקנת כל התלויות הנדרשות ל-Firebase, ניווט ו-RTL.',
    summaryEn: 'Bootstrap the Expo TypeScript app and install Firebase, Auth persistence, Haptics, and Hebrew fonts.',
    code: `# 1. Create modern Expo Router TypeScript project
npx create-expo-app@latest prompt-vault-mobile --template tabs
cd prompt-vault-mobile

# 2. Install Firebase, Persistent Auth, Clipboard, Icons & Hebrew Fonts
npx expo install firebase @react-native-async-storage/async-storage
npx expo install expo-localization expo-clipboard expo-haptics expo-updates
npx expo install lucide-react-native react-native-svg @expo-google-fonts/heebo

# Recommended Modular Folder Architecture:
# src/
# ├── lib/firebase.ts            # Firebase App, Persistent Auth & Firestore init
# ├── context/AuthContext.tsx    # Session state, Google/Email auth & guards
# ├── i18n/rtlSetup.ts           # I18nManager RTL enforcement + Hebrew dictionary
# ├── types/prompt.ts            # Strict Prompt & Metadata interfaces
# └── screens/
#     ├── AuthScreen.tsx         # Secure Hebrew RTL Sign-In / Sign-Up
#     ├── DashboardScreen.tsx    # Real-time KPIs, search & FlatList vault
#     └── SavePromptScreen.tsx   # Prompt composer with metadata, tags & {{vars}}`,
  },
  {
    id: 'firebase-init',
    path: 'src/lib/firebase.ts',
    language: 'typescript',
    titleHe: 'אתחול Firebase עם שמירת סשן למובייל',
    titleEn: 'Firebase Init with Mobile Persistence',
    summaryHe: 'אתחול מאובטח של Firebase Auth עם AsyncStorage ו-Firestore עם תמיכה במזהה מסד נתונים מותאם.',
    summaryEn: 'Initializes Firebase Auth with React Native AsyncStorage persistence and named Firestore instance.',
    code: `import { initializeApp, getApps, getApp } from 'firebase/app';
import { initializeAuth, getAuth, getReactNativePersistence } from 'firebase/auth';
import { getFirestore } from 'firebase/firestore';
import AsyncStorage from '@react-native-async-storage/async-storage';

const firebaseConfig = {
  apiKey: process.env.EXPO_PUBLIC_FIREBASE_API_KEY!,
  authDomain: process.env.EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN!,
  projectId: process.env.EXPO_PUBLIC_FIREBASE_PROJECT_ID!,
  storageBucket: process.env.EXPO_PUBLIC_FIREBASE_STORAGE_BUCKET!,
  messagingSenderId: process.env.EXPO_PUBLIC_FIREBASE_MESSAGING_SENDER_ID!,
  appId: process.env.EXPO_PUBLIC_FIREBASE_APP_ID!,
};

const app = getApps().length ? getApp() : initializeApp(firebaseConfig);

// Persist auth session securely across mobile app restarts
export const auth = getApps().length
  ? getAuth(app)
  : initializeAuth(app, {
      persistence: getReactNativePersistence(AsyncStorage),
    });

// Connect to your dedicated Prompt Vault Firestore database
export const db = getFirestore(
  app,
  process.env.EXPO_PUBLIC_FIRESTORE_DATABASE_ID || '(default)'
);`,
  },
  {
    id: 'auth-context',
    path: 'src/context/AuthContext.tsx',
    language: 'tsx',
    titleHe: 'ניהול סשן ואימות (AuthContext)',
    titleEn: 'Secure Auth Context & Profile Sync',
    summaryHe: 'מעקב ריאקטיבי אחר מצב המשתמש, יצירת מסמך פרופיל אוטומטית ב-Firestore והתנתקות נקייה.',
    summaryEn: 'Reactive Firebase Auth provider with automatic /users/{uid} profile hydration and sign-in/up actions.',
    code: `import React, { createContext, useContext, useEffect, useState } from 'react';
import {
  User,
  onAuthStateChanged,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  updateProfile,
  signOut,
} from 'firebase/auth';
import { doc, serverTimestamp, setDoc } from 'firebase/firestore';
import { auth, db } from '../lib/firebase';

interface AuthContextValue {
  user: User | null;
  loading: boolean;
  signIn: (email: string, password: string) => Promise<void>;
  signUp: (name: string, email: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (firebaseUser) => {
      setUser(firebaseUser);
      setLoading(false);
    });
    return unsubscribe;
  }, []);

  const signIn = async (email: string, password: string) => {
    await signInWithEmailAndPassword(auth, email.trim(), password);
  };

  const signUp = async (name: string, email: string, password: string) => {
    const cred = await createUserWithEmailAndPassword(auth, email.trim(), password);
    if (name.trim()) {
      await updateProfile(cred.user, { displayName: name.trim() });
    }
    await setDoc(
      doc(db, 'users', cred.user.uid),
      {
        uid: cred.user.uid,
        displayName: name.trim() || email.split('@')[0],
        email: email.trim().toLowerCase(),
        role: 'user',
        locale: 'he',
        updatedAt: serverTimestamp(),
      },
      { merge: true }
    );
  };

  const logout = async () => {
    await signOut(auth);
  };

  return (
    <AuthContext.Provider value={{ user, loading, signIn, signUp, logout }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
};`,
  },
  {
    id: 'auth-screen',
    path: 'src/screens/AuthScreen.tsx',
    language: 'tsx',
    titleHe: 'מסך התחברות והרשמה בעברית (RTL)',
    titleEn: 'Hebrew RTL Authentication Screen',
    summaryHe: 'מסך אימות מובייל עם יישור RTL טבעי, ולידציית סיסמה ושדות אימייל מבודדים ב-LTR.',
    summaryEn: 'Native RTL authentication UI with localized Hebrew error handling and BiDi-safe email/password inputs.',
    code: `import React, { useState } from 'react';
import {
  View, Text, TextInput, TouchableOpacity,
  KeyboardAvoidingView, Platform, StyleSheet, ActivityIndicator
} from 'react-native';
import { useAuth } from '../context/AuthContext';

export const AuthScreen: React.FC = () => {
  const { signIn, signUp } = useAuth();
  const [mode, setMode] = useState<'login' | 'signup'>('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async () => {
    setError(null);
    if (!email.includes('@') || password.length < 8) {
      setError('יש להזין אימייל תקין וסיסמה בת 8 תווים לפחות.');
      return;
    }
    setSubmitting(true);
    try {
      if (mode === 'login') {
        await signIn(email, password);
      } else {
        await signUp(name, email, password);
      }
    } catch (err: any) {
      setError(
        err?.code === 'auth/invalid-credential'
          ? 'פרטי ההתחברות שגויים. אנא נסה שוב.'
          : 'אירעה שגיאה באימות. בדוק את החיבור ונסה שוב.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      style={styles.container}
    >
      <Text style={styles.title}>
        {mode === 'login' ? 'התחברות ל-Prompt Vault' : 'יצירת חשבון מאובטח'}
      </Text>

      {mode === 'signup' && (
        <TextInput
          style={styles.input}
          placeholder="שם מלא"
          textAlign="right"
          value={name}
          onChangeText={setName}
        />
      )}

      <TextInput
        style={styles.inputLtr}
        placeholder="name@example.com"
        keyboardType="email-address"
        autoCapitalize="none"
        value={email}
        onChangeText={setEmail}
      />

      <TextInput
        style={styles.inputLtr}
        placeholder="סיסמה (8+ תווים)"
        secureTextEntry
        value={password}
        onChangeText={setPassword}
      />

      {error && <Text style={styles.errorText}>{error}</Text>}

      <TouchableOpacity
        style={styles.primaryBtn}
        onPress={handleSubmit}
        disabled={submitting}
      >
        {submitting ? (
          <ActivityIndicator color="#fff" />
        ) : (
          <Text style={styles.primaryBtnText}>
            {mode === 'login' ? 'התחבר' : 'צור חשבון'}
          </Text>
        )}
      </TouchableOpacity>

      <TouchableOpacity onPress={() => setMode(mode === 'login' ? 'signup' : 'login')}>
        <Text style={styles.switchText}>
          {mode === 'login' ? 'אין לך חשבון? הירשם עכשיו' : 'כבר יש לך חשבון? התחבר'}
        </Text>
      </TouchableOpacity>
    </KeyboardAvoidingView>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, justifyContent: 'center', padding: 24, backgroundColor: '#0B0C10' },
  title: { fontSize: 24, fontWeight: '800', color: '#F8FAFC', textAlign: 'right', marginBottom: 20 },
  input: { backgroundColor: '#161822', color: '#fff', borderRadius: 12, padding: 14, marginBottom: 12, borderWidth: 1, borderColor: '#272A3A' },
  inputLtr: { backgroundColor: '#161822', color: '#fff', borderRadius: 12, padding: 14, marginBottom: 12, borderWidth: 1, borderColor: '#272A3A', writingDirection: 'ltr', textAlign: 'right' },
  errorText: { color: '#FB7185', textAlign: 'right', marginBottom: 12, fontSize: 13 },
  primaryBtn: { backgroundColor: '#4F46E5', paddingVertical: 15, borderRadius: 12, alignItems: 'center', marginTop: 4 },
  primaryBtnText: { color: '#fff', fontWeight: '700', fontSize: 16 },
  switchText: { color: '#818CF8', textAlign: 'center', marginTop: 18, fontWeight: '600' },
});`,
  },
  {
    id: 'dashboard-screen',
    path: 'src/screens/DashboardScreen.tsx',
    language: 'tsx',
    titleHe: 'מסך דאשבורד משתמש (DashboardScreen)',
    titleEn: 'Real-Time User Dashboard Screen',
    summaryHe: 'האזנה בזמן אמת ל-Firestore, מדדי KPI, סינון חיפוש והעתקה בלחיצה אחת עם משוב הפטי.',
    summaryEn: 'Live Firestore prompt stream, RTL KPI header cards, search bar, and one-tap copy with Haptics.',
    code: `import React, { useEffect, useMemo, useState } from 'react';
import {
  View, Text, FlatList, TextInput, TouchableOpacity, StyleSheet, SafeAreaView
} from 'react-native';
import {
  collection, onSnapshot, orderBy, query, doc, updateDoc, increment
} from 'firebase/firestore';
import * as Clipboard from 'expo-clipboard';
import * as Haptics from 'expo-haptics';
import { db } from '../lib/firebase';
import { useAuth } from '../context/AuthContext';

export interface MobilePrompt {
  id: string;
  title: string;
  content: string;
  platform: string;
  category: string;
  tags: string[];
  favorite: boolean;
  useCount: number;
}

export const DashboardScreen: React.FC<{ onOpenComposer: () => void }> = ({ onOpenComposer }) => {
  const { user } = useAuth();
  const [prompts, setPrompts] = useState<MobilePrompt[]>([]);
  const [search, setSearch] = useState('');

  useEffect(() => {
    if (!user) return;
    const q = query(
      collection(db, 'users', user.uid, 'prompts'),
      orderBy('updatedAt', 'desc')
    );
    return onSnapshot(q, (snap) => {
      setPrompts(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<MobilePrompt, 'id'>) })));
    });
  }, [user]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return prompts;
    return prompts.filter(
      (p) =>
        p.title.toLowerCase().includes(q) ||
        p.content.toLowerCase().includes(q) ||
        p.tags.some((t) => t.toLowerCase().includes(q))
    );
  }, [prompts, search]);

  const totalUses = useMemo(
    () => prompts.reduce((sum, p) => sum + (p.useCount || 0), 0),
    [prompts]
  );

  const handleQuickCopy = async (item: MobilePrompt) => {
    await Clipboard.setStringAsync(item.content);
    await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    if (user) {
      await updateDoc(doc(db, 'users', user.uid, 'prompts', item.id), {
        useCount: increment(1),
      });
    }
  };

  return (
    <SafeAreaView style={styles.screen}>
      <View style={styles.headerRow}>
        <Text style={styles.heading}>הכספת שלי</Text>
        <TouchableOpacity style={styles.addBtn} onPress={onOpenComposer}>
          <Text style={styles.addBtnText}>+ פרומפט חדש</Text>
        </TouchableOpacity>
      </View>

      {/* KPI Summary Strip */}
      <View style={styles.kpiRow}>
        <View style={styles.kpiCard}>
          <Text style={styles.kpiValue}>{prompts.length}</Text>
          <Text style={styles.kpiLabel}>פרומפטים</Text>
        </View>
        <View style={styles.kpiCard}>
          <Text style={styles.kpiValue}>{prompts.filter((p) => p.favorite).length}</Text>
          <Text style={styles.kpiLabel}>מועדפים</Text>
        </View>
        <View style={styles.kpiCard}>
          <Text style={styles.kpiValue}>{totalUses}</Text>
          <Text style={styles.kpiLabel}>שימושים</Text>
        </View>
      </View>

      <TextInput
        style={styles.searchInput}
        placeholder="חיפוש לפי כותרת, תוכן או תגית..."
        placeholderTextColor="#64748B"
        textAlign="right"
        value={search}
        onChangeText={setSearch}
      />

      <FlatList
        data={filtered}
        keyExtractor={(item) => item.id}
        initialNumToRender={10}
        windowSize={7}
        contentContainerStyle={{ paddingBottom: 32 }}
        renderItem={({ item }) => (
          <View style={styles.card}>
            <View style={styles.cardTop}>
              <Text style={styles.metaText}>{item.platform} · {item.category}</Text>
              <TouchableOpacity style={styles.copyBtn} onPress={() => handleQuickCopy(item)}>
                <Text style={styles.copyBtnText}>העתק</Text>
              </TouchableOpacity>
            </View>
            <Text style={styles.cardTitle} numberOfLines={1}>{item.title}</Text>
            <Text style={styles.cardBody} numberOfLines={2}>{item.content}</Text>
          </View>
        )}
      />
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#0B0C10', paddingHorizontal: 16 },
  headerRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginVertical: 14 },
  heading: { fontSize: 22, fontWeight: '800', color: '#F8FAFC' },
  addBtn: { backgroundColor: '#4F46E5', paddingHorizontal: 14, paddingVertical: 9, borderRadius: 10 },
  addBtnText: { color: '#fff', fontWeight: '700', fontSize: 13 },
  kpiRow: { flexDirection: 'row', gap: 10, marginBottom: 14 },
  kpiCard: { flex: 1, backgroundColor: '#161822', borderRadius: 14, padding: 12, borderWidth: 1, borderColor: '#23263A', alignItems: 'flex-start' },
  kpiValue: { fontSize: 20, fontWeight: '800', color: '#F8FAFC', fontVariant: ['tabular-nums'] },
  kpiLabel: { fontSize: 12, color: '#94A3B8', marginTop: 2 },
  searchInput: { backgroundColor: '#161822', color: '#F8FAFC', borderRadius: 12, padding: 12, marginBottom: 14, borderWidth: 1, borderColor: '#23263A' },
  card: { backgroundColor: '#161822', borderRadius: 16, padding: 14, marginBottom: 10, borderWidth: 1, borderColor: '#23263A' },
  cardTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 },
  metaText: { fontSize: 11, color: '#94A3B8', fontWeight: '600' },
  copyBtn: { backgroundColor: '#1E1B4B', paddingHorizontal: 10, paddingVertical: 5, borderRadius: 8 },
  copyBtnText: { color: '#A5B4FC', fontSize: 12, fontWeight: '700' },
  cardTitle: { fontSize: 16, fontWeight: '700', color: '#F8FAFC', textAlign: 'right', marginBottom: 4 },
  cardBody: { fontSize: 13, color: '#94A3B8', textAlign: 'right', lineHeight: 20 },
});`,
  },
  {
    id: 'save-prompt-screen',
    path: 'src/screens/SavePromptScreen.tsx',
    language: 'tsx',
    titleHe: 'מסך שמירת פרומפט + מטה-דאטה (SavePromptScreen)',
    titleEn: 'Save Prompt & Metadata Composer',
    summaryHe: 'שמירת פרומפט ל-Firestore עם קטגוריה, פלטפורמה, תגיות וזיהוי אוטומטי של משתני {{VARIABLE}}.',
    summaryEn: 'Full prompt composer capturing platform, category, multi-tags, and live {{PLACEHOLDER}} variable detection.',
    code: `import React, { useMemo, useState } from 'react';
import {
  View, Text, TextInput, TouchableOpacity, ScrollView, StyleSheet, ActivityIndicator
} from 'react-native';
import { addDoc, collection, serverTimestamp } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { useAuth } from '../context/AuthContext';

const PLATFORMS = ['Gemini', 'ChatGPT', 'Claude', 'Midjourney'] as const;
const CATEGORIES = ['כתיבה', 'קוד ופיתוח', 'שיווק', 'אמנות', 'מחקר'] as const;

export const SavePromptScreen: React.FC<{ onSaved: () => void }> = ({ onSaved }) => {
  const { user } = useAuth();
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [platform, setPlatform] = useState<string>('Gemini');
  const [category, setCategory] = useState<string>('קוד ופיתוח');
  const [tagInput, setTagInput] = useState('');
  const [tags, setTags] = useState<string[]>([]);
  const [saving, setSaving] = useState(false);

  // Auto-detect {{VARIABLE}} placeholders inside prompt text
  const detectedVariables = useMemo(() => {
    const matches = content.matchAll(/\\{\\{\\s*([A-Za-z0-9_א-ת-]+)\\s*\\}\\}/g);
    return Array.from(new Set(Array.from(matches, (m) => m[1])));
  }, [content]);

  const addTag = () => {
    const clean = tagInput.replace(/^#/, '').trim();
    if (clean && !tags.includes(clean) && tags.length < 15) {
      setTags((prev) => [...prev, clean]);
      setTagInput('');
    }
  };

  const handleSave = async () => {
    if (!user || !title.trim() || !content.trim()) return;
    setSaving(true);
    try {
      await addDoc(collection(db, 'users', user.uid, 'prompts'), {
        title: title.trim().slice(0, 200),
        content: content.trim().slice(0, 50000),
        platform,
        category,
        tags,
        variables: detectedVariables.map((name) => ({ name, defaultValue: '' })),
        favorite: false,
        useCount: 0,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      onSaved();
    } finally {
      setSaving(false);
    }
  };

  return (
    <ScrollView style={styles.screen} contentContainerStyle={{ paddingBottom: 40 }}>
      <Text style={styles.label}>כותרת הפרומפט</Text>
      <TextInput
        style={styles.input}
        placeholder="לדוגמה: סקירת קוד TypeScript מקצועית"
        placeholderTextColor="#64748B"
        textAlign="right"
        value={title}
        onChangeText={setTitle}
      />

      <Text style={styles.label}>פלטפורמת יעד</Text>
      <View style={styles.chipRow}>
        {PLATFORMS.map((item) => (
          <TouchableOpacity
            key={item}
            onPress={() => setPlatform(item)}
            style={[styles.chip, platform === item && styles.chipActive]}
          >
            <Text style={[styles.chipText, platform === item && styles.chipTextActive]}>{item}</Text>
          </TouchableOpacity>
        ))}
      </View>

      <Text style={styles.label}>קטגוריה</Text>
      <View style={styles.chipRow}>
        {CATEGORIES.map((cat) => (
          <TouchableOpacity
            key={cat}
            onPress={() => setCategory(cat)}
            style={[styles.chip, category === cat && styles.chipActive]}
          >
            <Text style={[styles.chipText, category === cat && styles.chipTextActive]}>{cat}</Text>
          </TouchableOpacity>
        ))}
      </View>

      <Text style={styles.label}>תוכן הפרומפט (תומך במשתנים כמו {'{{ROLE}}'})</Text>
      <TextInput
        style={[styles.input, styles.textArea]}
        multiline
        textAlignVertical="top"
        textAlign="right"
        placeholder="פעל כ-{{ROLE}} וכתוב..."
        placeholderTextColor="#64748B"
        value={content}
        onChangeText={setContent}
      />

      {detectedVariables.length > 0 && (
        <Text style={styles.helperText}>
          משתנים שזוהו אוטומטית: {detectedVariables.map((v) => \`{{\${v}}}\`).join(' · ')}
        </Text>
      )}

      <Text style={styles.label}>תגיות</Text>
      <View style={styles.tagInputRow}>
        <TextInput
          style={[styles.input, { flex: 1, marginBottom: 0 }]}
          placeholder="הוסף תגית..."
          placeholderTextColor="#64748B"
          textAlign="right"
          value={tagInput}
          onChangeText={setTagInput}
          onSubmitEditing={addTag}
        />
        <TouchableOpacity style={styles.addTagBtn} onPress={addTag}>
          <Text style={styles.addTagBtnText}>הוסף</Text>
        </TouchableOpacity>
      </View>

      <TouchableOpacity
        style={styles.saveBtn}
        onPress={handleSave}
        disabled={saving || !title.trim() || !content.trim()}
      >
        {saving ? <ActivityIndicator color="#fff" /> : <Text style={styles.saveBtnText}>שמור בכספת</Text>}
      </TouchableOpacity>
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#0B0C10', padding: 16 },
  label: { color: '#CBD5E1', fontSize: 13, fontWeight: '700', textAlign: 'right', marginBottom: 6, marginTop: 12 },
  input: { backgroundColor: '#161822', color: '#F8FAFC', borderRadius: 12, padding: 13, borderWidth: 1, borderColor: '#23263A' },
  textArea: { minHeight: 160, lineHeight: 22 },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { paddingHorizontal: 12, paddingVertical: 8, borderRadius: 10, backgroundColor: '#161822', borderWidth: 1, borderColor: '#23263A' },
  chipActive: { backgroundColor: '#4F46E5', borderColor: '#6366F1' },
  chipText: { color: '#94A3B8', fontSize: 12, fontWeight: '600' },
  chipTextActive: { color: '#FFFFFF' },
  helperText: { color: '#818CF8', fontSize: 12, textAlign: 'right', marginTop: 6 },
  tagInputRow: { flexDirection: 'row', gap: 8, alignItems: 'center' },
  addTagBtn: { backgroundColor: '#1E293B', paddingHorizontal: 16, paddingVertical: 13, borderRadius: 12 },
  addTagBtnText: { color: '#F8FAFC', fontWeight: '700' },
  saveBtn: { backgroundColor: '#4F46E5', paddingVertical: 15, borderRadius: 14, alignItems: 'center', marginTop: 24 },
  saveBtnText: { color: '#FFFFFF', fontWeight: '800', fontSize: 16 },
});`,
  },
  {
    id: 'rtl-setup',
    path: 'src/i18n/rtlSetup.ts',
    language: 'typescript',
    titleHe: 'תמיכת RTL ועברית טבעית במובייל',
    titleEn: 'Native React Native RTL & Hebrew i18n',
    summaryHe: 'הפעלת I18nManager.forceRTL(true) ב-React Native, החלפת שפה בטוחה ומילון עברי/אנגלי.',
    summaryEn: 'Configures I18nManager.forceRTL for Hebrew layouts with typed translation helpers.',
    code: `import { I18nManager } from 'react-native';
import * as Updates from 'expo-updates';

export type AppLocale = 'he' | 'en';

export const strings = {
  he: {
    vaultTitle: 'כספת הפרומפטים',
    newPrompt: 'פרומפט חדש',
    searchPlaceholder: 'חיפוש פרומפטים, קטגוריות ותגיות...',
    copySuccess: 'הפרומפט הועתק ללוח!',
  },
  en: {
    vaultTitle: 'Prompt Vault',
    newPrompt: 'New Prompt',
    searchPlaceholder: 'Search prompts, categories & tags...',
    copySuccess: 'Prompt copied to clipboard!',
  },
} as const;

export async function configureNativeDirection(locale: AppLocale) {
  const shouldBeRTL = locale === 'he';
  I18nManager.allowRTL(shouldBeRTL);
  if (I18nManager.isRTL !== shouldBeRTL) {
    I18nManager.forceRTL(shouldBeRTL);
    // Reload JS bundle so Yoga flexDirection flips cleanly across all screens
    if (!__DEV__) {
      await Updates.reloadAsync();
    }
  }
}`,
  },
  {
    id: 'firestore-rules',
    path: 'firestore.rules',
    language: 'rules',
    titleHe: 'חוקי אבטחה ל-Firestore (Production)',
    titleEn: 'Hardened Firestore Security Rules',
    summaryHe: 'בידוד משתמשים, בדיקת טיפוסי מטה-דאטה, הגבלת אורך טקסטים ומניעת הסלמת הרשאות.',
    summaryEn: 'Owner-only read/write isolation, payload bounds, tag array limits, and immutable ownership checks.',
    code: `rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    function isOwner(userId) {
      return request.auth != null && request.auth.uid == userId;
    }

    function isValidPrompt(data) {
      return data.keys().hasAll(['title', 'content', 'platform'])
        && data.title is string && data.title.size() >= 1 && data.title.size() <= 200
        && data.content is string && data.content.size() <= 50000
        && data.platform is string && data.platform.size() <= 50
        && (!('tags' in data) || (data.tags is list && data.tags.size() <= 30));
    }

    match /users/{userId} {
      allow read: if isOwner(userId);
      allow create, update: if isOwner(userId)
        && request.resource.data.uid == userId
        && (!('role' in request.resource.data) || request.resource.data.role == 'user');
    }

    match /users/{userId}/prompts/{promptId} {
      allow read, delete: if isOwner(userId);
      allow create, update: if isOwner(userId) && isValidPrompt(request.resource.data);
    }

    match /{document=**} {
      allow read, write: if false;
    }
  }
}`,
  },
];
