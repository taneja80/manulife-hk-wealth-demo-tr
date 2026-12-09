import type { LifeEventKey } from '@/lib/quant/lifeEvents';
import type { PriorityFilterTag } from '@/lib/quant/priorityScore';

export type HkLocale = 'en' | 'zh-HK' | 'yue-HK';
export type TextScale = 'normal' | 'large' | 'xlarge';

export interface HkDictionary {
  localeLabel: string;
  navAdvisor: {
    today: string;
    clients: string;
    reviews: string;
    cases: string;
    knowledge: string;
    policyXray: string;
    protectionReview: string;
    clientPortal: string;
    copilot: string;
  };
  navClient: { home: string; plan: string; activity: string; ask: string; profile: string };
  badges: { fact: string; illustration: string; recommendation: string; instruction: string };
  pillars: {
    protection: string;
    ilp: string;
    retirement: string;
    investment: string;
    subLabels: {
      protectionMetric: string;
      protectionLiquidity: string;
      ilpMetric: string;
      ilpLiquidity: string;
      retirementMetric: string;
      retirementLiquidity: string;
      investmentMetric: string;
      investmentLiquidity: string;
      totalWealthAum: string;
      totalProtectionCover: string;
      shownSeparately: string;
    };
  };
  advisorHeader: {
    greeting: string;
    todayQueue: string;
    exportOverview: string;
    refresh: string;
    updatedAt: string;
    openWorkspace: string;
  };
  advisorOverview: {
    bookOverviewTitle: string;
    kpiBookAum: string;
    kpiBookAumSub: string;
    kpiProtectionInForce: string;
    kpiProtectionInForceSub: string;
    kpiUnderwaterClients: string;
    kpiUnderwaterClientsSub: string;
    kpiActiveProposals: string;
    kpiActiveProposalsSub: string;
    priorityQueueTitle: string;
    priorityQueueSub: string;
    searchPlaceholder: string;
    sortScore: string;
    sortOpportunity: string;
    sortIntent: string;
    colClient: string;
    colScore: string;
    colTrigger: string;
    colReadiness: string;
    colAction: string;
    filterPills: Record<'all' | PriorityFilterTag, string>;
  };
  lifeEvents: {
    tag: string;
    title: string;
    subtitle: string;
    impactPreviewTitle: string;
    neverSummedNote: string;
    scoreLabel: string;
    lifeGapLabel: string;
    ciGapLabel: string;
    noAdditionalGap: string;
    reviewRunwayLabel: string;
    syncDescription: string;
    applyCta: string;
    applyingCta: string;
    appliedBanner: string;
    milestones: Record<LifeEventKey, { label: string; hint: string }>;
  };
  mpfPortability: {
    dateBadge: string;
    title: string;
    description: string;
    cta: string;
  };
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
      policyXray: 'Policy X-Ray',
      protectionReview: 'Protection Review',
      clientPortal: 'Client Portal',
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
      subLabels: {
        protectionMetric: 'Life & CI Sum Assured',
        protectionLiquidity: 'Insurance cover — not liquid cash. Medical claims stay private.',
        ilpMetric: 'Policy Account Value',
        ilpLiquidity: 'Policy-wrapped notional units (surrender rules apply; 105% death benefit).',
        retirementMetric: 'MPF & TVC Balance',
        retirementLiquidity: 'Preserved until age 65 (statutory MPF). Actions execute via eMPF.',
        investmentMetric: 'Invested Portfolio Value',
        investmentLiquidity: 'Liquid mutual funds & model portfolios (T+2 to T+4 settlement).',
        totalWealthAum: 'Total Managed Wealth & Retirement (AUM)',
        totalProtectionCover: 'Total Protection Coverage',
        shownSeparately: 'Shown separately from AUM',
      },
    },
    advisorHeader: {
      greeting: 'Good morning, {name}.',
      todayQueue: 'Today queue',
      exportOverview: 'Export CSV',
      refresh: 'Refresh',
      updatedAt: 'Updated',
      openWorkspace: '+ Client Workspace',
    },
    advisorOverview: {
      bookOverviewTitle: 'Book Overview',
      kpiBookAum: 'Book AUM',
      kpiBookAumSub: 'Consented deterministic market value',
      kpiProtectionInForce: 'Protection In-Force',
      kpiProtectionInForceSub: 'Sum assured (life, CI & VHIS)',
      kpiUnderwaterClients: 'Underwater Clients',
      kpiUnderwaterClientsSub: 'Loss beyond 10% below cost',
      kpiActiveProposals: 'Active Proposals',
      kpiActiveProposalsSub: 'Versioned two-way drafts',
      priorityQueueTitle: 'Closing-Velocity Client Prioritisation Queue',
      priorityQueueSub: 'Ranked deterministically by event urgency, opportunity size, digital intent & close readiness.',
      searchPlaceholder: 'Search client, trigger, case ID...',
      sortScore: 'Sort: Closing Score',
      sortOpportunity: 'Sort: Opportunity HK$',
      sortIntent: 'Sort: Digital Intent',
      colClient: 'Client',
      colScore: 'Closing Score',
      colTrigger: 'Key Trigger & Opportunity',
      colReadiness: 'Readiness',
      colAction: 'Fast Action',
      filterPills: {
        all: 'All Clients',
        ready_to_close: 'Ready to Close',
        maturing_policy: 'Maturing Policy (<60d)',
        premium_step_up: 'Premium Step-Up',
        pre_retirement: 'Pre-Retirement',
        zero_protection: 'Zero Protection',
        underwater: 'Underwater (>10%)',
        ilp_concentration: 'ILP Concentrated',
        risk_expired: 'Risk Expired',
        warm_handoff: 'Warm AI Handoff',
      },
    },
    lifeEvents: {
      tag: 'JOURNEY J3 · LIFE MILESTONE SIMULATOR',
      title: 'Update a Life Milestone',
      subtitle: 'Tell us what changed — see the instant Protection 360° gap update and alert your advisor in one tap.',
      impactPreviewTitle: 'Instant Protection 360° Recalculation (Before vs. After)',
      neverSummedNote: 'Coverage shown separately from AUM',
      scoreLabel: 'Protection 360° Score',
      lifeGapLabel: 'Added Life Cover Gap',
      ciGapLabel: 'Added CI / Income Impact',
      noAdditionalGap: 'No extra shortfall',
      reviewRunwayLabel: 'Review glidepath',
      syncDescription: 'Applying updates your shared case fact-find (zero re-keying) and sends a live alert to your advisor.',
      applyCta: 'Apply to Shared Plan & Alert Advisor',
      applyingCta: 'Syncing Milestone...',
      appliedBanner: 'Milestone saved to your shared case! Protection 360° recalculated and live alert sent to your advisor.',
      milestones: {
        new_baby: { label: 'New Baby', hint: '+Dependant & HK$2M family buffer' },
        promotion_20: { label: 'Promotion (+20%)', hint: 'Higher income & CI recovery need' },
        home_purchase: { label: 'Home Purchase', hint: '+HK$4M HK mortgage shield check' },
        planning_retirement: { label: 'Planning Retirement', hint: 'Glidepath & MPF portability review' },
      },
    },
    mpfPortability: {
      dateBadge: 'EFFECTIVE 21 DEC 2026 · HONG KONG eMPF',
      title: 'Phase One MPF Full Portability ("全自由行") Launch Window',
      description:
        'From 21 December 2026, Hong Kong members can transfer current-employment mandatory MPF balances more flexibly via the eMPF Platform. Review fee overlap and over-allocated Conservative Fund (SHK125) holdings here, then continue cleanly on eMPF.',
      cta: 'Review & Continue on eMPF →',
    },
    copilot: {
      title: 'Advisor Client & Knowledge Copilot',
      subtitle: 'Grounded in consented client records, 29 HK MPF funds & 15 flagship MGF/ILAS products.',
      scopeClient: 'Selected Client',
      scopeBook: 'Full 20-Client Book',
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
      handoffSuccess: 'Conversation summary sent to your advisor (Alex Cheung) and logged on your shared case timeline so you will not have to repeat yourself.',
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
      policyXray: '保單透視對比',
      protectionReview: '保障檢視',
      clientPortal: '客戶端程式',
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
      subLabels: {
        protectionMetric: '人壽及危疾保額',
        protectionLiquidity: '保險保障並非流動現金；醫療索償紀錄絕對保密。',
        ilpMetric: '保單戶口價值',
        ilpLiquidity: '保單名義單位（或涉退保費用；附105%身故賠償）。',
        retirementMetric: '強積金及 TVC 結餘',
        retirementLiquidity: '法定保留至65歲；所有強積金指示經積金易 (eMPF) 執行。',
        investmentMetric: '基金投資組合總值',
        investmentLiquidity: '高流動性互惠基金及核准模型組合（T+2至T+4結算）。',
        totalWealthAum: '已授權財富及退休管理資產 (AUM)',
        totalProtectionCover: '現有保障總額',
        shownSeparately: '與管理資產分開列示',
      },
    },
    advisorHeader: {
      greeting: '早安，{name}。',
      todayQueue: '今日跟進清單',
      exportOverview: '匯出 CSV',
      refresh: '重新整理',
      updatedAt: '更新於',
      openWorkspace: '+ 開啟客戶工作台',
    },
    advisorOverview: {
      bookOverviewTitle: '客戶簿總覽',
      kpiBookAum: '管理資產總值 (AUM)',
      kpiBookAumSub: '已授權賬面市值合計',
      kpiProtectionInForce: '生效保障總額',
      kpiProtectionInForceSub: '人壽、危疾及自願醫保保額',
      kpiUnderwaterClients: '賬面虧損客戶',
      kpiUnderwaterClientsSub: '低於成本逾 10%',
      kpiActiveProposals: '進行中方案',
      kpiActiveProposalsSub: '雙向同步版本草稿',
      priorityQueueTitle: '高成交優先客戶排序清單',
      priorityQueueSub: '按事件逼切性、商機金額、數碼意向及合規就緒程度自動排序。',
      searchPlaceholder: '搜尋客戶、觸發事件或個案編號…',
      sortScore: '排序：成交優先分',
      sortOpportunity: '排序：商機金額 (HK$)',
      sortIntent: '排序：數碼意向分',
      colClient: '客戶',
      colScore: '優先評分',
      colTrigger: '核心觸發因素及商機',
      colReadiness: '合規就緒度',
      colAction: '快速行動',
      filterPills: {
        all: '全部客戶',
        ready_to_close: '即日可成交',
        maturing_policy: '保單即將期滿 (<60日)',
        premium_step_up: '年齡段保費跳升',
        pre_retirement: '退休前減險',
        zero_protection: '零宏利保障',
        underwater: '虧損逾 10%',
        ilp_concentration: '投連險高度集中',
        risk_expired: '風險評估過期',
        warm_handoff: 'AI 轉介通話',
      },
    },
    lifeEvents: {
      tag: '旅程 J3 · 人生里程碑模擬器',
      title: '更新人生里程碑',
      subtitle: '告知我們最新家庭或事業變化，即時重算「保障360°」缺口並一鍵通知您的理財顧問。',
      impactPreviewTitle: '即時「保障360°」缺口重算（更新前 vs 更新後）',
      neverSummedNote: '保額與投資資產分開計算',
      scoreLabel: '保障 360° 評分',
      lifeGapLabel: '新增人壽保障缺口',
      ciGapLabel: '新增危疾／收入影響',
      noAdditionalGap: '無新增缺口',
      reviewRunwayLabel: '檢視退休過渡配置',
      syncDescription: '套用後將自動同步至共享個案資料（無須重複填表），並即時推送通知予顧問。',
      applyCta: '套用至共享方案並通知顧問',
      applyingCta: '正在同步里程碑…',
      appliedBanner: '已更新至共享個案！保障 360° 缺口已即時重算並已通知您的理財顧問。',
      milestones: {
        new_baby: { label: '迎接新生命', hint: '新增受養人及 HK$200萬家庭緩衝' },
        promotion_20: { label: '事業晉升 (+20%)', hint: '收入上升及危疾恢復儲備調整' },
        home_purchase: { label: '香港置業', hint: '新增 HK$400萬按揭保障檢視' },
        planning_retirement: { label: '籌備退休', hint: '退休減險及強積金全自由行檢視' },
      },
    },
    mpfPortability: {
      dateBadge: '2026年12月21日生效 · 香港積金易 eMPF',
      title: '強積金「全自由行」第一階段啟動窗口',
      description:
        '自2026年12月21日起，香港僱員可透過積金易 (eMPF) 平台更靈活轉移現職強制性供款結餘。歡迎先在此檢視重複收費及過度配置保守基金 (SHK125) 的情況，再轉往 eMPF 完成指示。',
      cta: '檢視並前往積金易 (eMPF) →',
    },
    copilot: {
      title: '理財顧問客戶及知識庫助手',
      subtitle: '建基於已授權客戶資料、29隻宏利強積金成分基金及15隻香港旗艦基金／投連險產品。',
      scopeClient: '目前客戶',
      scopeBook: '全部20位客戶',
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
      handoffSuccess: '對話摘要已傳送予您的理財顧問（Alex Cheung）並記錄於共享個案時間軸，無須重複說明。',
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
      policyXray: '保單透視對比',
      protectionReview: '保障檢視',
      clientPortal: '客戶 App',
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
      subLabels: {
        protectionMetric: '人壽同危疾總保額',
        protectionLiquidity: '保障額唔等於現金；醫療索償紀錄絕對保密。',
        ilpMetric: '保單戶口價值',
        ilpLiquidity: '保單內名義單位（提早退保或有費用；包105%身故賠償）。',
        retirementMetric: 'MPF 同 TVC 結餘',
        retirementLiquidity: '法定保留到65歲；MPF 指示全部去返積金易 (eMPF) 做。',
        investmentMetric: '基金投資總值',
        investmentLiquidity: '高流動性基金同核准模型組合（T+2至T+4交收）。',
        totalWealthAum: '已授權財富同退休資產 (AUM)',
        totalProtectionCover: '現有總保障額',
        shownSeparately: '同資產分開顯示',
      },
    },
    advisorHeader: {
      greeting: '早晨，{name}。',
      todayQueue: '今日即跟清單',
      exportOverview: '匯出 CSV',
      refresh: '更新資料',
      updatedAt: '更新時間',
      openWorkspace: '+ 入客戶工作台',
    },
    advisorOverview: {
      bookOverviewTitle: '客戶簿一覽',
      kpiBookAum: '管理資產 (AUM)',
      kpiBookAumSub: '已授權實際市值',
      kpiProtectionInForce: '生效保障總額',
      kpiProtectionInForceSub: '人壽、危疾同自願醫保',
      kpiUnderwaterClients: '賬面跌逾一成客戶',
      kpiUnderwaterClientsSub: '需要優先跟進止血',
      kpiActiveProposals: '跟進緊嘅方案',
      kpiActiveProposalsSub: '客戶顧問雙向同步草稿',
      priorityQueueTitle: '最快成交客戶優先排序',
      priorityQueueSub: '按截數急迫性、金額大細、數碼意向同合規就緒度即時排位。',
      searchPlaceholder: '搵客名、觸發事項或者個案編號…',
      sortScore: '排位：成交優先分',
      sortOpportunity: '排位：商機金額 (HK$)',
      sortIntent: '排位：數碼意向',
      colClient: '客戶',
      colScore: '優先分',
      colTrigger: '急迫觸發點同商機',
      colReadiness: '成交就緒度',
      colAction: '即刻行動',
      filterPills: {
        all: '全部客戶',
        ready_to_close: '今日即傾即簽',
        maturing_policy: '保單就到期 (<60日)',
        premium_step_up: '過生日保費跳升',
        pre_retirement: '就快退休減險',
        zero_protection: '零宏利保險',
        underwater: '跌逾 10%',
        ilp_concentration: '投連險太集中',
        risk_expired: '風險評估過期',
        warm_handoff: 'AI 轉介搵顧問',
      },
    },
    lifeEvents: {
      tag: '旅程 J3 · 人生大事模擬器',
      title: '匯報人生新階段',
      subtitle: '揀一項最新變化，即刻重計「保障360°」缺口，一撳同步俾你嘅理財顧問跟進。',
      impactPreviewTitle: '即時「保障360°」變化預覽（更新前 vs 更新後）',
      neverSummedNote: '保額永遠唔會同資產加埋一齊',
      scoreLabel: '保障 360° 分數',
      lifeGapLabel: '新增人壽缺口',
      ciGapLabel: '新增危疾／收入影響',
      noAdditionalGap: '暫無新增缺口',
      reviewRunwayLabel: '檢視退休穩健過渡',
      syncDescription: '一撳就會自動更新共享個案（唔使再填表），仲會即刻彈通知俾你嘅顧問。',
      applyCta: '更新共享計劃並通知顧問',
      applyingCta: '同步緊資料…',
      appliedBanner: '已經更新咗你嘅共享計劃！保障 360° 缺口重計完成，亦已經即刻通知咗顧問。',
      milestones: {
        new_baby: { label: '生咗 BB', hint: '加多一位受養人 + HK$200萬緩衝' },
        promotion_20: { label: '升職加薪 (+20%)', hint: '人工升咗，危疾同收入保障要跟貼' },
        home_purchase: { label: '香港買樓上車', hint: '+HK$400萬按揭保障即刻計一計' },
        planning_retirement: { label: '準備退休', hint: '退休減險同 MPF 全自由行檢視' },
      },
    },
    mpfPortability: {
      dateBadge: '2026年12月21日生效 · 積金易 eMPF',
      title: '強積金「全自由行」第一階段正式啟動',
      description:
        '由 2026 年 12 月 21 日起，打工仔可以透過積金易 (eMPF) 更靈活調動現職強積金強制性供款。可以先喺度睇清手續費重疊同係咪擺咗太多落保守基金 (SHK125)，再去 eMPF 落實。',
      cta: '睇清詳情並去 eMPF 處理 →',
    },
    copilot: {
      title: '顧問 AI 客戶及產品助手',
      subtitle: '只會睇客戶授權咗嘅資料、29隻宏利 MPF 基金同 15 隻香港旗艦基金／投連險產品。',
      scopeClient: '呢位客戶',
      scopeBook: '成個客戶簿 (20位)',
      scopeKnowledge: '香港基金同合規庫',
      placeholder: '直接用廣東話問：開會重點、邊個客就快保單期滿、或者 MPF 收費對比…',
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
      handoffSuccess: '我已經將呢段對話摘要放上你同顧問（Alex Cheung）嘅共享個案時間軸，你唔使再由頭講過。',
      guardrailNote: '只係根據你嘅帳單同宏利核准資料作答 · 涉及揀基金或個人建議會即刻轉介持牌顧問。',
      quickPrompts: [
        { label: '點解我份投連險 (ILP) 價值跌咗？', prompt: '點解我份投連險 (ILP) 價值跌咗？而家係咪太集中喺亞洲股？' },
        { label: 'TVC 可以幫我慳幾多香港稅？', prompt: '咩係 TVC？如果我今年供滿上限，大概可以慳到幾多香港薪俸稅？' },
        { label: '我應唔應該轉基金？（合規示範）', prompt: '我而家應唔應該轉基金？幫我揀基金啦。' },
      ],
    },
  },
};
