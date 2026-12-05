export type HkLocale = 'en' | 'zh-HK' | 'yue-HK';
export type TextScale = 'normal' | 'large' | 'xlarge';

export interface HkDictionary {
  localeLabel: string;
  navAdvisor: { today: string; clients: string; reviews: string; cases: string; knowledge: string; copilot: string };
  navClient: { home: string; plan: string; activity: string; ask: string; profile: string };
  badges: { fact: string; illustration: string; recommendation: string; instruction: string };
  pillars: { protection: string; ilp: string; retirement: string; investment: string };
  copilot: {
    title: string;
    subtitle: string;
    scopeClient: string;
    scopeBook: string;
    scopeKnowledge: string;
    placeholder: string;
    send: string;
    draftNotice: string;
    saveNote: string;
    copyFollowUp: string;
  };
  askManulife: {
    title: string;
    subtitle: string;
    placeholder: string;
    send: string;
    talkToAdvisor: string;
    handoffSuccess: string;
    guardrailNote: string;
    quickPrompts: Array<{ label: string; prompt: string }>;
  };
}

export const HK_COPY: Record<HkLocale, HkDictionary> = {
  en: {
    localeLabel: 'EN',
    navAdvisor: {
      today: 'Today',
      clients: 'Clients',
      reviews: 'Reviews',
      cases: 'Cases',
      knowledge: 'Knowledge',
      copilot: 'Ask AI Copilot',
    },
    navClient: {
      home: 'Home',
      plan: 'Plan',
      activity: 'Activity',
      ask: 'Ask',
      profile: 'Profile',
    },
    badges: {
      fact: 'FACT',
      illustration: 'ILLUSTRATION',
      recommendation: 'RECOMMENDATION',
      instruction: 'INSTRUCTION',
    },
    pillars: {
      protection: 'Protection (Life & Health)',
      ilp: 'Investment-Linked (ILP)',
      retirement: 'Retirement (MPF & TVC)',
      investment: 'Investments (iFUNDS)',
    },
    copilot: {
      title: 'Advisor Client & Knowledge Copilot',
      subtitle: 'Grounded in consented client records, 29 HK MPF funds & 15 flagship MGF/ILAS products.',
      scopeClient: 'Selected Client',
      scopeBook: 'Full 16-Client Book',
      scopeKnowledge: 'HK Fund & Compliance Shelf',
      placeholder: 'Ask about this client, your book, MPF/MGF fees, or HK tax rules...',
      send: 'Ask Copilot',
      draftNotice: 'AI DRAFT — ADVISOR REVIEW ONLY · Health claims & unconsented pillars automatically excluded',
      saveNote: 'Save to Private CRM Notes',
      copyFollowUp: 'Copy Client Follow-Up Draft',
    },
    askManulife: {
      title: 'Ask Manulife (AI Assistant)',
      subtitle: 'Plain-language answers grounded in your statements and approved Manulife HK knowledge — never personal investment advice.',
      placeholder: 'Ask about your ILP holdings, fees, TVC tax relief, or MPF...',
      send: 'Ask',
      talkToAdvisor: 'Talk to My Advisor (Share Context & Book Slot)',
      handoffSuccess: 'Conversation summary sent to your advisor (Alex Chan) and logged on your shared case timeline so you will not have to repeat yourself.',
      guardrailNote: 'Grounded in your statements & approved HK content only · Personal advice is handed off to a licensed advisor.',
      quickPrompts: [
        { label: 'Why did my ILP value drop?', prompt: 'Why did my ILP value drop and what is driving my current fee drag?' },
        { label: 'TVC & HK tax savings', prompt: 'What is TVC and how much Hong Kong salaries tax could I save this year?' },
        { label: 'Should I switch funds? (Refusal Demo)', prompt: 'Should I switch funds right now? Tell me which fund to buy.' },
      ],
    },
  },
  'zh-HK': {
    localeLabel: '繁體中文',
    navAdvisor: {
      today: '今日事項',
      clients: '客戶名單',
      reviews: '年度檢討',
      cases: '個案進度',
      knowledge: '產品知識',
      copilot: 'AI 顧問助手',
    },
    navClient: {
      home: '主頁',
      plan: '規劃',
      activity: '動態',
      ask: '查詢',
      profile: '帳戶',
    },
    badges: {
      fact: '事實',
      illustration: '模擬說明',
      recommendation: '建議',
      instruction: '指示',
    },
    pillars: {
      protection: '保障（人壽及醫療）',
      ilp: '投資相連壽險 (ILP)',
      retirement: '退休（強積金及可扣稅自願性供款）',
      investment: '基金投資 (iFUNDS)',
    },
    copilot: {
      title: '理財顧問客戶及知識庫助手',
      subtitle: '建基於已授權客戶資料、29隻宏利強積金成分基金及15隻香港旗艦基金／投連險產品。',
      scopeClient: '目前客戶',
      scopeBook: '全部16位客戶',
      scopeKnowledge: '香港基金及合規知識庫',
      placeholder: '輸入問題：客戶檢討重點、強積金收費、香港扣稅上限或合規要求…',
      send: '查詢助手',
      draftNotice: 'AI 草稿 — 僅供顧問審閱 · 已自動屏蔽醫療索償及未授權資料',
      saveNote: '儲存至顧問私人備忘',
      copyFollowUp: '複製客戶跟進訊息草稿',
    },
    askManulife: {
      title: '問宏利 (AI 助理)',
      subtitle: '根據您的保單及獲批香港宏利資訊以清晰語言解答，絕不提供個人投資建議。',
      placeholder: '查詢您的投連險表現、費用、可扣稅自願性供款 (TVC) 或強積金…',
      send: '發送',
      talkToAdvisor: '聯絡我的理財顧問（同步對話並預約）',
      handoffSuccess: '對話摘要已傳送予您的理財顧問（Alex Chan）並記錄於共享個案時間軸，無須重複說明。',
      guardrailNote: '僅引用您的帳戶資料及獲批宏利資訊 · 個人投資建議將轉介持牌顧問跟進。',
      quickPrompts: [
        { label: '投連險 (ILP) 為何下跌？', prompt: '為何我的投資相連壽險 (ILP) 價值下跌？目前的地區集中度及費用如何？' },
        { label: 'TVC 可節省多少稅款？', prompt: '甚麼是強積金可扣稅自願性供款 (TVC)？今年最多可節省多少香港薪俸稅？' },
        { label: '我應該轉換基金嗎？（合規拒絕示範）', prompt: '我現在應該轉換基金嗎？請幫我揀基金。' },
      ],
    },
  },
  'yue-HK': {
    localeLabel: '粵語',
    navAdvisor: {
      today: '今日清單',
      clients: '客戶總覽',
      reviews: '年度檢視',
      cases: '跟進個案',
      knowledge: '基金知識庫',
      copilot: '問 AI 助手',
    },
    navClient: {
      home: '主頁',
      plan: '理財計劃',
      activity: '進度紀錄',
      ask: '問宏利',
      profile: '個人設定',
    },
    badges: {
      fact: '事實資料',
      illustration: '假設模擬',
      recommendation: '顧問建議',
      instruction: '交易指示',
    },
    pillars: {
      protection: '保障（人壽同醫療）',
      ilp: '投資相連壽險 (ILP)',
      retirement: '退休（MPF 同 TVC）',
      investment: '基金投資 (iFUNDS)',
    },
    copilot: {
      title: '顧問 AI 客戶及產品助手',
      subtitle: '只會睇客戶授權咗嘅資料、29隻宏利 MPF 基金同 15 隻香港旗艦基金／投連險產品。',
      scopeClient: '呢位客戶',
      scopeBook: '成個客戶簿 (16位)',
      scopeKnowledge: '香港基金同合規庫',
      placeholder: '直接用廣東話問：開會重點、邊個客風險評估過期、或者 MPF 收費對比…',
      send: '問助手',
      draftNotice: 'AI 草稿 — 顧問審閱專用 · 醫療索償同未授權板塊已經喺伺服器自動隔走',
      saveNote: '存入顧問私人筆記',
      copyFollowUp: '複製俾客嘅跟進草稿',
    },
    askManulife: {
      title: '問宏利 (廣東話 AI 助理)',
      subtitle: '用淺白廣東話幫你睇明保單、收費同扣稅規則，但唔會代你揀基金或者落單。',
      placeholder: '可以問：點解我份投連險跌咗？TVC 可以慳幾多稅？',
      send: '問佢',
      talkToAdvisor: '搵我嘅理財顧問傾（帶埋對話摘要預約）',
      handoffSuccess: '我已經將呢段對話摘要放上你同顧問（Alex Chan）嘅共享個案時間軸，你唔使再由頭講過。',
      guardrailNote: '只係根據你嘅帳單同宏利核准資料作答 · 涉及揀基金或個人建議會即刻轉介持牌顧問。',
      quickPrompts: [
        { label: '點解我份投連險 (ILP) 價值跌咗？', prompt: '點解我份投連險 (ILP) 價值跌咗？而家係咪太集中喺亞洲股？' },
        { label: 'TVC 可以幫我慳幾多香港稅？', prompt: '咩係 TVC？如果我今年供滿上限，大概可以慳到幾多香港薪俸稅？' },
        { label: '我應唔應該轉基金？（合規示範）', prompt: '我而家應唔應該轉基金？幫我揀基金啦。' },
      ],
    },
  },
};
