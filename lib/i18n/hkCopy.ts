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
      reviews: 'Annual Reviews',
      cases: 'Submissions & Cases',
      knowledge: 'Fund & Rule Shelf',
      policyXray: 'Policy X-Ray',
      protectionReview: 'Protection Review',
      clientPortal: 'Client Portal',
      copilot: 'Advisor Copilot',
    },
    navClient: {
      home: 'Home',
      plan: 'Plan',
      activity: 'Activity',
      ask: 'Ask',
      profile: 'Profile',
    },
    badges: {
      fact: 'Verified',
      illustration: 'Estimate',
      recommendation: 'Proposal',
      instruction: 'Order',
    },
    pillars: {
      protection: 'Protection (Life & Medical)',
      ilp: 'Investment-Linked (ILP)',
      retirement: 'Retirement (MPF & TVC)',
      investment: 'Investments (iFUNDS)',
      subLabels: {
        protectionMetric: 'Life & Critical Illness Cover',
        protectionLiquidity: 'Insurance protection — not liquid cash. Medical claims stay private.',
        ilpMetric: 'Policy Account Value',
        ilpLiquidity: 'Investment-linked policy (early exit fees may apply; includes 105% death benefit).',
        retirementMetric: 'MPF & TVC Balance',
        retirementLiquidity: 'Preserved until age 65 (statutory MPF). Transfers execute via eMPF.',
        investmentMetric: 'Invested Portfolio Value',
        investmentLiquidity: 'Liquid mutual funds & model portfolios (T+2 to T+4 settlement).',
        totalWealthAum: 'Total Managed Wealth & Retirement',
        totalProtectionCover: 'Total Protection Coverage',
        shownSeparately: 'Shown separately from investments',
      },
    },
    advisorHeader: {
      greeting: 'Good morning, {name}.',
      todayQueue: 'Today queue',
      exportOverview: 'Export CSV',
      refresh: 'Refresh',
      updatedAt: 'Updated',
      openWorkspace: 'Open Client File',
    },
    advisorOverview: {
      bookOverviewTitle: 'Book Overview',
      kpiBookAum: 'Shared Book Wealth',
      kpiBookAumSub: 'Verified market value across shared accounts',
      kpiProtectionInForce: 'Protection In-Force',
      kpiProtectionInForceSub: 'Life, Critical Illness & VHIS cover',
      kpiUnderwaterClients: 'Drawdown Watchlist',
      kpiUnderwaterClientsSub: 'More than 10% below cost',
      kpiActiveProposals: 'Active Proposals',
      kpiActiveProposalsSub: 'Open client reviews & drafts',
      priorityQueueTitle: 'Priority Client Queue',
      priorityQueueSub: 'Ranked from verified holdings by upcoming deadlines, opportunity size, engagement & readiness.',
      searchPlaceholder: 'Search client, event, or case ID...',
      sortScore: 'Sort: Priority Score',
      sortOpportunity: 'Sort: Opportunity HK$',
      sortIntent: 'Sort: Client Engagement',
      colClient: 'Client',
      colScore: 'Priority',
      colTrigger: 'Reason to Call & Value',
      colReadiness: 'Status',
      colAction: 'Next Action',
      filterPills: {
        all: 'All Clients',
        ready_to_close: 'Ready Today',
        mpf_consent_needed: 'MPF Consent Needed',
        maturing_policy: 'Maturing Soon (<60d)',
        premium_step_up: 'Age-Band Step-Up',
        pre_retirement: 'Pre-Retirement',
        zero_protection: 'No Manulife Cover',
        underwater: 'Drawdown (>10%)',
        ilp_concentration: 'ILP Concentrated',
        risk_expired: 'Suitability Overdue',
        warm_handoff: 'Callback Requested',
      },
    },
    lifeEvents: {
      tag: 'LIFE MILESTONE CHECK',
      title: 'Update a Life Milestone',
      subtitle: 'Tell us what changed — see the instant Protection 360° gap update and alert Alex Cheung in one tap.',
      impactPreviewTitle: 'Instant Protection 360° Estimate (Before vs. After)',
      neverSummedNote: 'Insurance cover is shown separately from investments',
      scoreLabel: 'Protection 360° Score',
      lifeGapLabel: 'Added Life Cover Need',
      ciGapLabel: 'Added CI / Income Need',
      noAdditionalGap: 'No extra shortfall',
      reviewRunwayLabel: 'Review retirement glidepath',
      syncDescription: 'Applying updates your shared review details (no re-typing) and alerts your advisor immediately.',
      applyCta: 'Update My Plan & Alert Advisor',
      applyingCta: 'Updating Plan...',
      appliedBanner: 'Milestone saved! Your Protection 360° estimate has updated and Alex Cheung has been alerted.',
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
        'From 21 December 2026, Hong Kong members can transfer current-employment mandatory MPF balances more flexibly via the eMPF Platform. Review fee overlap and Conservative Fund (SHK125) allocations here, then continue on eMPF.',
      cta: 'Review & Continue on eMPF →',
    },
    copilot: {
      title: 'Advisor Client & Fund Copilot',
      subtitle: 'Grounded in shared client records, 29 HK MPF funds & 15 flagship Manulife HK products.',
      scopeClient: 'Selected Client',
      scopeBook: 'Full 20-Client Book',
      scopeKnowledge: 'HK Fund & Rule Shelf',
      placeholder: 'Ask about this client, your book, MPF/MGF fees, or HK tax rules...',
      send: 'Ask Copilot',
      draftNotice: 'Advisor draft only — medical claims & private accounts are automatically excluded',
      saveNote: 'Save to Private Notes',
      copyFollowUp: 'Copy Client Message Draft',
    },
    askManulife: {
      title: 'Ask Manulife',
      subtitle: 'Plain-language answers based on your statements and approved Manulife HK guides — personal investment advice is handled by your licensed advisor.',
      placeholder: 'Ask about your ILP holdings, fees, TVC tax relief, or MPF...',
      send: 'Ask',
      talkToAdvisor: 'Book a Call with Alex Cheung (Share Chat Summary)',
      handoffSuccess: 'Chat summary sent to your advisor (Alex Cheung) so you will not have to repeat yourself.',
      guardrailNote: 'Based on your statements & approved HK guides only · Personal advice connects you to Alex Cheung.',
      quickPrompts: [
        { label: 'Why did my ILP value drop?', prompt: 'Why did my ILP value drop and what is driving my current fee drag?' },
        { label: 'TVC & HK tax savings', prompt: 'What is TVC and how much Hong Kong salaries tax could I save this year?' },
        { label: 'Should I switch funds?', prompt: 'Should I switch funds right now? Tell me which fund to buy.' },
      ],
    },
  },

  'zh-HK': {
    localeLabel: '繁體中文',
    navAdvisor: {
      today: '今日事項',
      clients: '客戶名單',
      reviews: '年度檢討',
      cases: '遞交及進度',
      knowledge: '產品及規則庫',
      policyXray: '保單透視對比',
      protectionReview: '保障檢視',
      clientPortal: '客戶端程式',
      copilot: 'AI 顧問助手',
    },
    navClient: {
      home: '主頁',
      plan: '規劃',
      activity: '進度',
      ask: '查詢',
      profile: '帳戶',
    },
    badges: {
      fact: '已核實',
      illustration: '估算說明',
      recommendation: '建議方案',
      instruction: '執行指示',
    },
    pillars: {
      protection: '保障（人壽及醫療）',
      ilp: '投資相連壽險 (ILP)',
      retirement: '退休（強積金及 TVC）',
      investment: '基金投資 (iFUNDS)',
      subLabels: {
        protectionMetric: '人壽及危疾保額',
        protectionLiquidity: '保險保障並非流動現金；醫療索償紀錄絕對保密。',
        ilpMetric: '保單戶口價值',
        ilpLiquidity: '投資相連壽險保單（提早退保或涉費用；附105%身故賠償）。',
        retirementMetric: '強積金及 TVC 結餘',
        retirementLiquidity: '法定保留至65歲；所有強積金指示經積金易 (eMPF) 執行。',
        investmentMetric: '基金投資組合總值',
        investmentLiquidity: '高流動性互惠基金及核准模型組合（T+2至T+4結算）。',
        totalWealthAum: '已共享財富及退休資產總值',
        totalProtectionCover: '現有保障總額',
        shownSeparately: '與投資資產分開列示',
      },
    },
    advisorHeader: {
      greeting: '早安，{name}。',
      todayQueue: '今日跟進清單',
      exportOverview: '匯出 CSV',
      refresh: '重新整理',
      updatedAt: '更新於',
      openWorkspace: '開啟客戶檔案',
    },
    advisorOverview: {
      bookOverviewTitle: '客戶簿總覽',
      kpiBookAum: '已共享管理資產',
      kpiBookAumSub: '按現有持倉即時核實市值',
      kpiProtectionInForce: '生效保障總額',
      kpiProtectionInForceSub: '人壽、危疾及自願醫保保額',
      kpiUnderwaterClients: '回撤關注名單',
      kpiUnderwaterClientsSub: '低於成本逾 10%',
      kpiActiveProposals: '進行中方案',
      kpiActiveProposalsSub: '待審閱及雙向方案草稿',
      priorityQueueTitle: '優先跟進客戶清單',
      priorityQueueSub: '按截數逼切性、商機金額、客戶互動及合規就緒度即時排序。',
      searchPlaceholder: '搜尋客戶、事項或個案編號…',
      sortScore: '排序：優先評分',
      sortOpportunity: '排序：商機金額 (HK$)',
      sortIntent: '排序：客戶互動度',
      colClient: '客戶',
      colScore: '優先級',
      colTrigger: '聯絡原因及商機',
      colReadiness: '狀態',
      colAction: '下一步',
      filterPills: {
        all: '全部客戶',
        ready_to_close: '即日可跟進',
        mpf_consent_needed: '待授權強積金',
        maturing_policy: '保單即將期滿 (<60日)',
        premium_step_up: '年齡段保費跳升',
        pre_retirement: '退休前減險',
        zero_protection: '未有宏利保障',
        underwater: '回撤逾 10%',
        ilp_concentration: '投連險集中',
        risk_expired: '風險評估過期',
        warm_handoff: '客戶預約通話',
      },
    },
    lifeEvents: {
      tag: '人生里程碑檢視',
      title: '更新人生里程碑',
      subtitle: '告知我們最新家庭或事業變化，即時重算「保障360°」缺口並通知 Alex Cheung。',
      impactPreviewTitle: '即時「保障360°」估算變化（更新前 vs 更新後）',
      neverSummedNote: '保額與投資資產分開列示',
      scoreLabel: '保障 360° 評分',
      lifeGapLabel: '新增人壽保障需要',
      ciGapLabel: '新增危疾／收入需要',
      noAdditionalGap: '無新增缺口',
      reviewRunwayLabel: '檢視退休過渡配置',
      syncDescription: '套用後將自動同步至共享檢討資料（無須重複填寫），並即時通知您的顧問。',
      applyCta: '更新計劃並通知顧問',
      applyingCta: '正在更新…',
      appliedBanner: '已更新！您的保障 360° 估算已重新計算，並已即時通知 Alex Cheung。',
      milestones: {
        new_baby: { label: '迎接新生命', hint: '新增受養人及 HK$200萬家庭緩衝' },
        promotion_20: { label: '事業晉升 (+20%)', hint: '收入上升及危疾儲備調整' },
        home_purchase: { label: '香港置業', hint: '新增 HK$400萬按揭保障檢視' },
        planning_retirement: { label: '籌備退休', hint: '退休減險及強積金全自由行檢視' },
      },
    },
    mpfPortability: {
      dateBadge: '2026年12月21日生效 · 香港積金易 eMPF',
      title: '強積金「全自由行」第一階段啟動窗口',
      description:
        '自2026年12月21日起，香港僱員可透過積金易 (eMPF) 平台更靈活轉移現職強制性供款結餘。歡迎先在此檢視收費重疊及保守基金 (SHK125) 配置，再轉往 eMPF 完成指示。',
      cta: '檢視並前往積金易 (eMPF) →',
    },
    copilot: {
      title: '顧問客戶及基金助手',
      subtitle: '建基於已共享客戶資料、29隻宏利強積金成分基金及15隻香港旗艦產品。',
      scopeClient: '目前客戶',
      scopeBook: '全部20位客戶',
      scopeKnowledge: '香港基金及規則庫',
      placeholder: '輸入問題：客戶檢討重點、強積金收費、扣稅上限或合規要求…',
      send: '查詢助手',
      draftNotice: '僅供顧問參考草稿 — 已自動排除醫療索償及未共享帳戶',
      saveNote: '儲存至私人筆記',
      copyFollowUp: '複製客戶跟進訊息',
    },
    askManulife: {
      title: '問宏利',
      subtitle: '根據您的帳單及獲批香港宏利資訊以清晰語言解答；個人投資建議將由您的持牌顧問跟進。',
      placeholder: '查詢您的投連險表現、費用、可扣稅自願性供款 (TVC) 或強積金…',
      send: '發送',
      talkToAdvisor: '預約與 Alex Cheung 通話（附對話摘要）',
      handoffSuccess: '對話摘要已傳送予您的理財顧問（Alex Cheung），無須重複說明。',
      guardrailNote: '僅引用您的帳單及獲批宏利資訊 · 個人建議將即時轉介 Alex Cheung。',
      quickPrompts: [
        { label: '投連險 (ILP) 為何下跌？', prompt: '為何我的投資相連壽險 (ILP) 價值下跌？目前的地區集中度及費用如何？' },
        { label: 'TVC 可節省多少稅款？', prompt: '甚麼是強積金可扣稅自願性供款 (TVC)？今年最多可節省多少香港薪俸稅？' },
        { label: '我應該轉換基金嗎？', prompt: '我現在應該轉換基金嗎？請幫我揀基金。' },
      ],
    },
  },

  'yue-HK': {
    localeLabel: '粵語',
    navAdvisor: {
      today: '今日清單',
      clients: '客戶名單',
      reviews: '年度覆檢',
      cases: '遞交及進度',
      knowledge: '基金規則庫',
      policyXray: '保單透視對比',
      protectionReview: '保障檢視',
      clientPortal: '客戶 App',
      copilot: '顧問助手',
    },
    navClient: {
      home: '主頁',
      plan: '理財計劃',
      activity: '進度紀錄',
      ask: '問宏利',
      profile: '帳戶設定',
    },
    badges: {
      fact: '已核實',
      illustration: '估算（非保證）',
      recommendation: '建議方案',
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
        ilpLiquidity: '投資相連壽險（提早退保或涉費用；包105%身故賠償）。',
        retirementMetric: 'MPF 同 TVC 結餘',
        retirementLiquidity: '法定保留到65歲；MPF 調動經積金易 (eMPF) 辦理。',
        investmentMetric: '基金投資總值',
        investmentLiquidity: '高流動性基金同核准模型組合（T+2至T+4交收）。',
        totalWealthAum: '已共享財富同退休總值',
        totalProtectionCover: '現有總保障額',
        shownSeparately: '同投資分開顯示',
      },
    },
    advisorHeader: {
      greeting: '早晨，{name}。',
      todayQueue: '今日即跟清單',
      exportOverview: '匯出 CSV',
      refresh: '更新資料',
      updatedAt: '更新時間',
      openWorkspace: '開客戶檔案',
    },
    advisorOverview: {
      bookOverviewTitle: '客戶簿一覽',
      kpiBookAum: '已共享管理資產',
      kpiBookAumSub: '按現有持倉即時核實市值',
      kpiProtectionInForce: '生效保障總額',
      kpiProtectionInForceSub: '人壽、危疾同自願醫保',
      kpiUnderwaterClients: '跌逾一成關注名單',
      kpiUnderwaterClientsSub: '優先跟進安撫同重整',
      kpiActiveProposals: '跟進緊嘅方案',
      kpiActiveProposalsSub: '待覆檢同待簽方案',
      priorityQueueTitle: '優先跟進客戶',
      priorityQueueSub: '按截數急迫性、金額、客戶互動同就緒度即時排位。',
      searchPlaceholder: '搵客名、事項或者個案編號…',
      sortScore: '排位：優先評分',
      sortOpportunity: '排位：商機金額 (HK$)',
      sortIntent: '排位：互動度',
      colClient: '客戶',
      colScore: '優先級',
      colTrigger: '聯絡原因同商機',
      colReadiness: '狀態',
      colAction: '下一步',
      filterPills: {
        all: '全部客戶',
        ready_to_close: '今日即傾',
        mpf_consent_needed: '未授權 MPF',
        maturing_policy: '保單就到期 (<60日)',
        premium_step_up: '過生日保費跳升',
        pre_retirement: '就快退休減險',
        zero_protection: '未有宏利保險',
        underwater: '跌逾 10%',
        ilp_concentration: '投連險太集中',
        risk_expired: '風險評估過期',
        warm_handoff: '客戶約傾偈',
      },
    },
    lifeEvents: {
      tag: '人生大事檢視',
      title: '匯報人生新階段',
      subtitle: '揀一項最新變化，即刻重計「保障360°」缺口，一撳通知 Alex Cheung 跟進。',
      impactPreviewTitle: '即時「保障360°」估算變化（更新前 vs 更新後）',
      neverSummedNote: '保額永遠唔會同投資加埋一齊',
      scoreLabel: '保障 360° 分數',
      lifeGapLabel: '新增人壽需要',
      ciGapLabel: '新增危疾／收入需要',
      noAdditionalGap: '暫無新增缺口',
      reviewRunwayLabel: '檢視退休穩健過渡',
      syncDescription: '一撳就會自動更新共享檢討資料（唔使再填表），仲會即刻通知顧問。',
      applyCta: '更新計劃並通知顧問',
      applyingCta: '更新緊…',
      appliedBanner: '已經更新咗你嘅計劃！保障 360° 估算重計完成，亦已經通知 Alex Cheung。',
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
        '由 2026 年 12 月 21 日起，打工仔可以透過積金易 (eMPF) 更靈活調動現職強積金強制性供款。可以先喺度睇清手續費同保守基金 (SHK125) 比例，再去 eMPF 辦理。',
      cta: '睇清詳情並去 eMPF 處理 →',
    },
    copilot: {
      title: '顧問客戶同基金助手',
      subtitle: '只會睇客戶共享咗嘅資料、29隻宏利 MPF 基金同 15 隻香港旗艦產品。',
      scopeClient: '呢位客戶',
      scopeBook: '全部20位客戶',
      scopeKnowledge: '香港基金規則庫',
      placeholder: '直接用廣東話問：開會重點、邊個客就快保單期滿、或者 MPF 收費對比…',
      send: '問助手',
      draftNotice: '顧問參考草稿 — 醫療索償同未共享帳戶已經自動隔走',
      saveNote: '存入私人筆記',
      copyFollowUp: '複製俾客嘅訊息草稿',
    },
    askManulife: {
      title: '問宏利',
      subtitle: '用淺白廣東話幫你睇明保單、收費同扣稅規則；涉及揀基金或個人建議會即刻駁去你嘅顧問。',
      placeholder: '可以問：點解我份投連險跌咗？TVC 可以慳幾多稅？',
      send: '問佢',
      talkToAdvisor: '預約同 Alex Cheung 通話（帶埋對話摘要）',
      handoffSuccess: '對話摘要已經傳俾你嘅理財顧問（Alex Cheung），唔使再由頭講過。',
      guardrailNote: '只係根據你嘅帳單同宏利核准指南作答 · 個人建議會即刻轉介 Alex Cheung。',
      quickPrompts: [
        { label: '點解我份投連險 (ILP) 跌咗？', prompt: '點解我份投連險 (ILP) 價值跌咗？而家係咪太集中喺亞洲股？' },
        { label: 'TVC 可以幫我慳幾多稅？', prompt: '咩係 TVC？如果我今年供滿上限，大概可以慳到幾多香港薪俸稅？' },
        { label: '我應唔應該轉基金？', prompt: '我而家應唔應該轉基金？幫我揀基金啦。' },
      ],
    },
  },
};
