import { CuratedPromptPack } from '../types';

export const CURATED_PROMPT_PACKS: CuratedPromptPack[] = [
  {
    id: 'pack-fullstack-eng',
    title: 'ערכת הנדסת Full-Stack וארכיטקטורה',
    subtitle: '4 פרומפטים מוכנים לפרודקשן לסקירת קוד, ארכיטקטורת TypeScript, אופטימיזציית DB ואבטחת API.',
    category: 'פיתוח וקוד',
    curatorName: 'אלון ברק',
    curatorId: 'dev_master_il',
    accentColor: '#6366f1',
    prompts: [
      {
        title: 'אדריכל React & TypeScript — קומפוננטה נקייה',
        description: 'מייצר קומפוננטות מודולריות עם טיפוסים קשיחים, נגישות וטיפול מלא במקרי קצה.',
        platform: 'Claude',
        type: 'code',
        tags: ['React', 'TypeScript', 'Clean Code', 'ארכיטקטורה'],
        content: `פעל כארכיטקט Frontend בכיר המומחה ב-React ו-TypeScript.
בנה קומפוננטה עבור הדרישה הבאה: {{feature_spec}}

דרישות מחייבות:
1. טיפוסים מלאים ומחמירים ללא any.
2. הפרדה נקייה בין לוגיקה (custom hook) לתצוגה.
3. טיפול במצבי טעינה, שגיאה ורשימה ריקה.
4. נגישות מלאה (aria-label, ניווט מקלדת) ורספונסיביות לנייד.
החזר קוד מוכן להדבקה והסבר קצר של 3 החלטות תכנון מרכזיות.`,
      },
      {
        title: 'מבקר אבטחת API ו-Edge Cases',
        description: 'מזהה פרצות הרשאות, הזרקות, Rate Limiting ודליפות מידע לפני עלייה לפרודקשן.',
        platform: 'Gemini',
        type: 'code',
        tags: ['אבטחה', 'Backend', 'API', 'Code Review'],
        content: `פעל כמהנדס אבטחת אפליקציות (AppSec). בצע ביקורת קפדנית לקוד ה-API הבא:
{{api_code}}

הפק דוח תמציתי בטבלה עם העמודות: חומרה (קריטי/גבוה/בינוני), מיקום, סיכון מדויק, ותיקון קוד קונקרטי.
בדוק במיוחד: אימות והרשאות (IDOR/BOLA), ולידציית קלט, הגבלת קצב, וטיפול בטוח בשגיאות.`,
      },
      {
        title: 'מאמן PR Review וריפקטורינג ממוקד',
        description: 'נותן הערות Code Review בונות, חדות ומדורגות לפי השפעה אמיתית.',
        platform: 'ChatGPT',
        type: 'code',
        tags: ['Code Review', 'Refactoring', 'איכות קוד'],
        content: `בצע סקירת Pull Request מקצועית ל-Diff הבא:
{{git_diff}}

חלק את ההערות ל-3 רמות בלבד:
- חוסם (חובה לתקן לפני מיזוג): באגים, בעיות ביצועים או אבטחה.
- שיפור מומלץ: קריאות, שכפול קוד, או חלוקת אחריות.
- נקודות חזקות: דבר אחד שנעשה היטב.
שמור על טון ענייני ומכבד והצע תיקון קוד קצר לכל הערה חוסמת.`,
      },
      {
        title: 'אופטימיזציית שאילתות SQL ואינדקסים',
        description: 'מנתח שאילתות איטיות ומציע אינדקסים ושכתוב שאילתה מהיר יותר.',
        platform: 'Gemini',
        type: 'code',
        tags: ['SQL', 'PostgreSQL', 'ביצועים', 'Database'],
        content: `פעל כ-Database Performance Engineer. נתח את השאילתה והסכימה הבאות:
סכימה: {{schema}}
שאילתה: {{sql_query}}

1. הסבר היכן צוואר הבקבוק (Full Table Scan, N+1, מיון יקר).
2. הצע את הגדרות האינדקסים המדויקות (CREATE INDEX).
3. כתוב מחדש את השאילתה לגרסה מהירה ויעילה יותר עם הסבר להבדל.`,
      },
    ],
  },
  {
    id: 'pack-growth-copy',
    title: 'ערכת שיווק, קופי וצמיחה אורגנית',
    subtitle: '4 פרומפטים מנצחים לפוסטים ויראליים בלינקדאין, דפי נחיתה ממירים ורצפי אימיילים.',
    category: 'שיווק ותוכן',
    curatorName: 'מאיה רוזן',
    curatorId: 'marketing_queen',
    accentColor: '#ec4899',
    prompts: [
      {
        title: 'פוסט לינקדאין סמכותי ללא קלישאות AI',
        description: 'ממיר תובנה מקצועית לפוסט חד, קריא ואותנטי שמייצר תגובות איכותיות.',
        platform: 'Claude',
        type: 'text',
        tags: ['לינקדאין', 'תוכן', 'מיתוג אישי', 'קופירייטינג'],
        content: `פעל כעורך תוכן B2B בכיר. הפוך את התובנה הגולמית הבאה לפוסט לינקדאין בעברית:
נושא ותובנה: {{core_insight}}
קהל יעד: {{target_audience}}

כללים קשיחים:
- שורת פתיחה (Hook) של עד 12 מילים שמעוררת סקרנות או מפריכה מיתוס.
- פסקאות קצרות של 1-2 שורות עם ריווח נוח לנייד.
- 3 צעדים פרקטיים שניתן ליישם היום.
- סיום בשאלה ממוקדת שמזמינה דיון.
- אסור להשתמש בביטויים שחוקים כמו "בעולם המשתנה של היום" או "בואו נצלול פנימה".`,
      },
      {
        title: 'ארכיטקט דף נחיתה ממיר (Above the Fold)',
        description: 'כותב כותרת ראשית, תת-כותרת, הוכחה חברתית ו-CTA ממוקדי המרה.',
        platform: 'ChatGPT',
        type: 'text',
        tags: ['דף נחיתה', 'המרה', 'SaaS', 'שיווק'],
        content: `פעל כקופירייטר המרה (CRO Copywriter).
מוצר: {{product_description}}
קהל יעד: {{audience}}
כאב מרכזי: {{main_pain}}

הפק 3 וריאציות שונות לחלק העליון של דף הנחיתה (זווית תוצאה, זווית כאב, זווית בידול):
לכל וריאציה ספק: H1 (עד 9 מילים), תת-כותרת (עד 22 מילים), כפתור CTA ראשי, ושורת הרגעה מתחת לכפתור.`,
      },
      {
        title: 'רצף 3 אימיילים ל-Onboarding משתמשים',
        description: 'מוביל משתמשים חדשים להצלחה ראשונה מהירה (Aha Moment) ומעלה שימור.',
        platform: 'Gemini',
        type: 'text',
        tags: ['Email Marketing', 'Onboarding', 'Retention'],
        content: `בנה רצף של 3 אימיילים קצרים למשתמשים שנרשמו כעת ל-{{product_name}}.
מטרת העל של המשתמש: {{user_goal}}

- אימייל 1 (מיידי): ברוכים הבאים + פעולה אחת שלוקחת 2 דקות.
- אימייל 2 (יום 2): דוגמה אמיתית לשימוש מתקדם + טיפ קצר.
- אימייל 3 (יום 5): הסרת חסם נפוץ + קריאה ברורה לפעולה.
לכל אימייל ציין: 2 אפשרויות לשורת נושא, גוף מייל (עד 130 מילים), וכפתור CTA.`,
      },
      {
        title: 'מחולל 10 פתיחות (Hooks) לסרטונים קצרים',
        description: 'יוצר פתיחות חזקות ל-3 השניות הראשונות ל-Reels, TikTok ו-Shorts.',
        platform: 'ChatGPT',
        type: 'text',
        tags: ['וידאו', 'Reels', 'TikTok', 'Hooks'],
        content: `צור 10 פתיחות (Hooks) ממוקדות ל-3 השניות הראשונות של סרטון קצר על: {{video_topic}}.
חלק ל-5 סוגים (2 לכל סוג): שאלה מפתיעה, שבירת מיתוס, מספר קונקרטי, טעות יקרה, והבטחת תוצאה מהירה.
לכל פתיחה הוסף הערה של שורה אחת על מה רואים על המסך בזמן הדיבור.`,
      },
    ],
  },
  {
    id: 'pack-visual-studio',
    title: 'ערכת יצירת תמונות — Midjourney & FLUX',
    subtitle: '3 פרומפטים מדויקים לצילומי מוצר, עולמות תלת-ממד איזומטריים ופורטרטים ממותגים.',
    category: 'עיצוב ותמונות',
    curatorName: 'שירן עזר',
    curatorId: 'game_dev_guy',
    accentColor: '#f59e0b',
    prompts: [
      {
        title: 'צילום מוצר סטודיו אולטרה-נקי (Editorial Packshot)',
        description: 'תאורת סטודיו רכה, חומרים טבעיים וקומפוזיציה מינימליסטית לדפי מוצר ופרסום.',
        platform: 'Midjourney',
        type: 'image',
        tags: ['Midjourney', 'צילום מוצר', 'סטודיו', 'מינימליזם'],
        content: `Commercial luxury product photography of {{product_subject}} resting on a honed travertine stone plinth, soft diffused directional daylight from left creating gentle architectural shadows, warm neutral linen backdrop, subtle condensation and crisp tactile micro-textures, shot on Hasselblad X2D 100C, 90mm macro lens, f/4, ultra clean editorial aesthetic, zero text, zero watermark --ar 4:5 --style raw --v 6.1`,
      },
      {
        title: 'דיורמה תלת-ממדית איזומטרית מוארת',
        description: 'סצנות מיניאטוריות מעוצבות לאפליקציות, אתרי SaaS ומצגות מוצר.',
        platform: 'FLUX',
        type: 'image',
        tags: ['FLUX', '3D', 'איזומטרי', 'UI Design'],
        content: `Isometric 3D architectural diorama of {{scene_concept}}, clean matte clay and frosted glass materials, subtle warm interior glow against a soft cool studio background, meticulous miniature props, octane render, global illumination, crisp ambient occlusion, high-end SaaS hero illustration style, centered composition with generous negative space, 8k detail`,
      },
      {
        title: 'פורטרט מותג קולנועי עם תאורה טבעית',
        description: 'פורטרט מקצועי ואנושי לעמודי אודות, פרופילים ומאמרים ללא מראה פלסטיקי.',
        platform: 'Midjourney',
        type: 'image',
        tags: ['פורטרט', 'מיתוג', 'קולנועי', 'תאורה טבעית'],
        content: `Authentic editorial portrait of {{subject_description}} inside a sunlit modern architectural studio with concrete walls and indoor greenery, natural window light sculpting facial features, subtle film grain, Leica SL2-S 50mm f/1.8, shallow depth of field, warm natural skin tones, confident relaxed expression, Kinfolk magazine photography --ar 3:4 --style raw --v 6.1`,
      },
    ],
  },
  {
    id: 'pack-product-strategy',
    title: 'ערכת מוצר, מחקר ואסטרטגיה',
    subtitle: '3 פרומפטים מובנים לאפיון PRD, ניתוח מתחרים ומזכר קבלת החלטות להנהלה.',
    category: 'מוצר ועסקים',
    curatorName: 'דניאל כהן',
    curatorId: 'data_ninja',
    accentColor: '#10b981',
    prompts: [
      {
        title: 'מחולל PRD ו-User Stories מדויקים',
        description: 'הופך רעיון מוצרי למסמך אפיון מובנה עם קריטריוני קבלה ומדדי הצלחה.',
        platform: 'Gemini',
        type: 'text',
        tags: ['PRD', 'ניהול מוצר', 'אפיון', 'Agile'],
        content: `פעל כ-Principal Product Manager. כתוב מסמך PRD חד ותמציתי עבור הפיצ׳ר הבא:
רעיון: {{feature_idea}}
סוג מוצר: {{product_type}}

כלול בדיוק את הסעיפים הבאים:
1. הבעיה וההשערה העסקית (עד 4 שורות).
2. קהל יעד ותרחישי שימוש מרכזיים.
3. 5 User Stories בפורמט Given/When/Then עם Acceptance Criteria מדידים.
4. מה מחוץ ל-Scope בגרסה הראשונה (Out of Scope).
5. 3 מדדי הצלחה (KPIs) כמותיים למדידה לאחר ההשקה.`,
      },
      {
        title: 'מטריצת ניתוח מתחרים ובידול',
        description: 'משווה שחקנים בשוק ומזהה פערים שאפשר לנצל ליתרון תחרותי.',
        platform: 'Claude',
        type: 'text',
        tags: ['אסטרטגיה', 'מתחרים', 'מחקר שוק'],
        content: `בצע ניתוח תחרותי עבור {{my_product}} מול המתחרים הבאים: {{competitors}}.

1. צור טבלת השוואה לפי: מודל תמחור, חוזקה בולטת, נקודת תורפה מרכזית, וקהל יעד עיקרי.
2. זהה 3 פערים (White Spaces) שאף מתחרה אינו פותר היטב.
3. המלץ על מסר בידול אחד חד שמבליט את היתרון הלא-הוגן שלנו.`,
      },
      {
        title: 'מזכר החלטה להנהלה (Executive 1-Pager)',
        description: 'מזקק התלבטות מורכבת למסמך החלטה ברור עם חלופות, סיכונים והמלצה.',
        platform: 'Gemini',
        type: 'text',
        tags: ['ניהול', 'קבלת החלטות', 'אסטרטגיה'],
        content: `פעל כיועץ אסטרטגי להנהלה בכירה. נסח Executive 1-Pager עבור ההחלטה הבאה:
נושא ההחלטה: {{decision_topic}}
רקע ואילוצים: {{context_constraints}}

מבנה המסמך:
- שורה תחתונה והמלצה (בפסקה אחת למעלה).
- 3 חלופות אפשריות בטבלת יתרונות / חסרונות / עלות / סיכון.
- סיכונים עיקריים ותוכנית מיתון.
- צעדי ביצוע ל-14 הימים הקרובים במידה וההמלצה תאושר.`,
      },
    ],
  },
];
