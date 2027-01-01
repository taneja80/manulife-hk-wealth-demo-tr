/**
 * Curated Hong Kong Reference Catalog for One Manulife Executive Demo
 * - All 29 constituent funds of the Manulife Global Select (MPF) Scheme (MPFA public register)
 * - 12 flagship Manulife Global Fund (MGF) Hong Kong SFC-authorized sub-funds (iFUNDS / InvestChoice)
 * - 3 Hong Kong Manulife ILAS product wrappers
 *
 * NOTE: Fund names, codes, and categories reflect public Hong Kong product shelves.
 * Indicative FER/TER percentages and commentary are SYNTHETIC DEMO REFERENCE FIGURES only
 * and must not be used for live marketing or client transactions.
 */

export type CatalogShelf = 'MPF' | 'MGF_IFUNDS' | 'ILAS_WRAPPER';

export interface HkFundCatalogItem {
  code: string;
  shelf: CatalogShelf;
  nameEn: string;
  nameZhHk: string;
  category: 'Equity' | 'Mixed Assets' | 'Bond' | 'Money Market' | 'Guaranteed' | 'ILAS Plan';
  regionFocus: string;
  riskClass: 1 | 2 | 3 | 4 | 5 | 6; // HK MPFA / SFC style 1-6 scale
  indicativeFeePct: number; // Synthetic demo FER/TER reference
  isDisDefault?: boolean;
  isIncomeOriented?: boolean;
  keyNoteEn: string;
  keyNoteZhHk: string;
}

export const MANULIFE_HK_MPF_FUNDS: HkFundCatalogItem[] = [
  { code: 'DHK121', shelf: 'MPF', nameEn: 'Manulife MPF Interest Fund', nameZhHk: '宏利MPF利息基金', category: 'Guaranteed', regionFocus: 'Hong Kong', riskClass: 1, indicativeFeePct: 1.44, keyNoteEn: 'Capital-guaranteed HKD fixed-income fund (subject to guarantee terms).', keyNoteZhHk: '提供本金保證之港元固定收益基金（受保證條款約束）。' },
  { code: 'SHK122', shelf: 'MPF', nameEn: 'Manulife MPF Stable Fund', nameZhHk: '宏利MPF穩健基金', category: 'Guaranteed', regionFocus: 'Global / HK', riskClass: 4, indicativeFeePct: 1.44, keyNoteEn: 'Interest-guaranteed mixed assets (up to 40% equities).', keyNoteZhHk: '利息保證混合資產基金（最多40%投資於股票）。' },
  { code: 'SHK123', shelf: 'MPF', nameEn: 'Manulife MPF Growth Fund', nameZhHk: '宏利MPF增長基金', category: 'Mixed Assets', regionFocus: 'Global', riskClass: 5, indicativeFeePct: 1.42, keyNoteEn: 'Diversified 50%–90% equity balanced growth fund.', keyNoteZhHk: '約50%至90%投資於股票之多元增長基金。' },
  { code: 'SHK124', shelf: 'MPF', nameEn: 'Manulife MPF Aggressive Fund', nameZhHk: '宏利MPF進取基金', category: 'Mixed Assets', regionFocus: 'Global', riskClass: 6, indicativeFeePct: 1.45, keyNoteEn: 'Long-term capital growth primarily in global equities.', keyNoteZhHk: '主要投資於環球股票以爭取長線資本增值。' },
  { code: 'SHK125', shelf: 'MPF', nameEn: 'Manulife MPF Conservative Fund', nameZhHk: '宏利MPF保守基金', category: 'Money Market', regionFocus: 'Hong Kong', riskClass: 1, indicativeFeePct: 0.72, keyNoteEn: 'MPFA-mandated HKD money-market fund; no capital guarantee.', keyNoteZhHk: '積金局規定之港元貨幣市場基金，不設資本保證。' },
  { code: 'SHK126', shelf: 'MPF', nameEn: 'Manulife MPF Hong Kong Equity Fund', nameZhHk: '宏利MPF香港股票基金', category: 'Equity', regionFocus: 'Hong Kong', riskClass: 6, indicativeFeePct: 1.48, keyNoteEn: 'Active Hong Kong listed equities; higher single-market concentration.', keyNoteZhHk: '主動型香港上市股票基金，單一市場集中度較高。' },
  { code: 'SHK127', shelf: 'MPF', nameEn: 'Manulife MPF International Equity Fund', nameZhHk: '宏利MPF國際股票基金', category: 'Equity', regionFocus: 'Global', riskClass: 5, indicativeFeePct: 1.45, keyNoteEn: 'Broad developed-market global equity diversification.', keyNoteZhHk: '廣泛分散投資於環球已發展市場股票。' },
  { code: 'SHK128', shelf: 'MPF', nameEn: 'Manulife MPF Pacific Asia Equity Fund', nameZhHk: '宏利MPF亞太股票基金', category: 'Equity', regionFocus: 'Asia Pacific', riskClass: 6, indicativeFeePct: 1.52, keyNoteEn: 'Regional Asia-Pacific equities excluding Japan.', keyNoteZhHk: '投資於亞太區（日本除外）股票市場。' },
  { code: 'SHK129', shelf: 'MPF', nameEn: 'Manulife MPF European Equity Fund', nameZhHk: '宏利MPF歐洲股票基金', category: 'Equity', regionFocus: 'Europe', riskClass: 6, indicativeFeePct: 1.48, keyNoteEn: 'Diversified European listed equities.', keyNoteZhHk: '分散投資於歐洲各大行業上市股票。' },
  { code: 'SHK130', shelf: 'MPF', nameEn: 'Manulife MPF North American Equity Fund', nameZhHk: '宏利MPF北美股票基金', category: 'Equity', regionFocus: 'North America', riskClass: 5, indicativeFeePct: 1.46, keyNoteEn: 'US and Canadian large-cap equity exposure.', keyNoteZhHk: '涵蓋美國及加拿大大型企業股票。' },
  { code: 'SHK131', shelf: 'MPF', nameEn: 'Manulife MPF Japan Equity Fund', nameZhHk: '宏利MPF日本股票基金', category: 'Equity', regionFocus: 'Japan', riskClass: 5, indicativeFeePct: 1.49, keyNoteEn: 'Japanese listed equities across sectors.', keyNoteZhHk: '投資於日本各行業上市股票。' },
  { code: 'SHK132', shelf: 'MPF', nameEn: 'Manulife MPF Hong Kong Bond Fund', nameZhHk: '宏利MPF香港債券基金', category: 'Bond', regionFocus: 'Hong Kong', riskClass: 3, indicativeFeePct: 1.05, keyNoteEn: 'At least 70% HKD-denominated government and corporate debt.', keyNoteZhHk: '最少70%投資於港元政府及企業債券。' },
  { code: 'SHK133', shelf: 'MPF', nameEn: 'Manulife MPF International Bond Fund', nameZhHk: '宏利MPF國際債券基金', category: 'Bond', regionFocus: 'Global', riskClass: 4, indicativeFeePct: 1.08, keyNoteEn: 'Global sovereign and investment-grade fixed income.', keyNoteZhHk: '環球主權及投資級別定息債券。' },
  { code: 'SHK134', shelf: 'MPF', nameEn: 'Manulife MPF Fidelity Growth Fund', nameZhHk: '宏利MPF富達增長基金', category: 'Mixed Assets', regionFocus: 'Global', riskClass: 5, indicativeFeePct: 1.55, keyNoteEn: 'Third-party managed global balanced growth strategy.', keyNoteZhHk: '由富達管理之環球均衡增長混合資產策略。' },
  { code: 'SHK135', shelf: 'MPF', nameEn: 'Manulife MPF Fidelity Stable Growth Fund', nameZhHk: '宏利MPF富達平穩增長基金', category: 'Mixed Assets', regionFocus: 'Global', riskClass: 4, indicativeFeePct: 1.52, keyNoteEn: 'Moderate equity-bond mix managed by Fidelity.', keyNoteZhHk: '由富達管理之溫和股債配置基金。' },
  { code: 'SHK136', shelf: 'MPF', nameEn: 'Manulife MPF China Value Fund', nameZhHk: '宏利MPF中華威力基金', category: 'Equity', regionFocus: 'Greater China', riskClass: 6, indicativeFeePct: 1.58, keyNoteEn: 'Greater China value equities; high volatility & single-region risk.', keyNoteZhHk: '大中華價值型股票基金，波動性及單一地區風險較高。' },
  { code: 'SHK137', shelf: 'MPF', nameEn: 'Manulife MPF Healthcare Fund', nameZhHk: '宏利MPF康健護理基金', category: 'Equity', regionFocus: 'Global Sector', riskClass: 5, indicativeFeePct: 1.56, keyNoteEn: 'Global healthcare, pharma & biotech sector equity fund.', keyNoteZhHk: '環球醫療保健、製藥及生物科技行業股票基金。' },
  { code: 'SHK138', shelf: 'MPF', nameEn: 'Manulife MPF Smart Retirement Fund', nameZhHk: '宏利MPF智優裕退休基金', category: 'Mixed Assets', regionFocus: 'Global', riskClass: 4, indicativeFeePct: 1.02, keyNoteEn: 'Post-target-date conservative balanced retirement allocation.', keyNoteZhHk: '目標日期後之平穩退休資產配置。' },
  { code: 'SHK140', shelf: 'MPF', nameEn: 'Manulife MPF 2025 Retirement Fund', nameZhHk: '宏利MPF 2025退休基金', category: 'Mixed Assets', regionFocus: 'Global', riskClass: 4, indicativeFeePct: 1.02, keyNoteEn: 'Target-date glidepath for near-term retirees.', keyNoteZhHk: '專為接近退休人士而設之目標日期配置基金。' },
  { code: 'SHK141', shelf: 'MPF', nameEn: 'Manulife MPF 2030 Retirement Fund', nameZhHk: '宏利MPF 2030退休基金', category: 'Mixed Assets', regionFocus: 'Global', riskClass: 5, indicativeFeePct: 1.04, keyNoteEn: 'Target-date glidepath maturing around 2030.', keyNoteZhHk: '以2030年退休為目標之自動降險混合資產基金。' },
  { code: 'SHK142', shelf: 'MPF', nameEn: 'Manulife MPF 2035 Retirement Fund', nameZhHk: '宏利MPF 2035退休基金', category: 'Mixed Assets', regionFocus: 'Global', riskClass: 5, indicativeFeePct: 1.04, keyNoteEn: 'Target-date glidepath maturing around 2035.', keyNoteZhHk: '以2035年退休為目標之自動降險混合資產基金。' },
  { code: 'SHK143', shelf: 'MPF', nameEn: 'Manulife MPF 2040 Retirement Fund', nameZhHk: '宏利MPF 2040退休基金', category: 'Mixed Assets', regionFocus: 'Global', riskClass: 5, indicativeFeePct: 1.04, keyNoteEn: 'Target-date glidepath maturing around 2040.', keyNoteZhHk: '以2040年退休為目標之自動降險混合資產基金。' },
  { code: 'SHK144', shelf: 'MPF', nameEn: 'Manulife MPF 2045 Retirement Fund', nameZhHk: '宏利MPF 2045退休基金', category: 'Mixed Assets', regionFocus: 'Global', riskClass: 5, indicativeFeePct: 1.04, keyNoteEn: 'Target-date glidepath for mid-career savers retiring ~2045.', keyNoteZhHk: '以2045年退休為目標之長期增長混合資產基金。' },
  { code: 'SHK145', shelf: 'MPF', nameEn: 'Manulife MPF Hang Seng Index ESG Fund', nameZhHk: '宏利MPF恒指ESG基金', category: 'Equity', regionFocus: 'Hong Kong', riskClass: 6, indicativeFeePct: 0.78, keyNoteEn: 'Lower-fee index tracking of Hang Seng ESG Index.', keyNoteZhHk: '較低收費之恒指ESG指數追蹤基金。' },
  { code: 'SHK146', shelf: 'MPF', nameEn: 'Manulife MPF Sustainable Pacific Asia Bond Fund', nameZhHk: '宏利MPF可持續太平洋亞洲債券基金', category: 'Bond', regionFocus: 'Asia Pacific', riskClass: 3, indicativeFeePct: 1.08, keyNoteEn: 'ESG-screened Asia-Pacific bond portfolio.', keyNoteZhHk: '融入ESG篩選準則之亞太區債券組合。' },
  { code: 'SHK147', shelf: 'MPF', nameEn: 'Manulife MPF RMB Bond Fund', nameZhHk: '宏利MPF人民幣債券基金', category: 'Bond', regionFocus: 'China / Offshore RMB', riskClass: 3, indicativeFeePct: 1.06, keyNoteEn: 'Offshore/onshore RMB fixed income; carries RMB currency risk.', keyNoteZhHk: '人民幣定息債券基金，附帶人民幣匯率風險。' },
  { code: 'DIS148', shelf: 'MPF', nameEn: 'Manulife MPF Core Accumulation Fund', nameZhHk: '宏利MPF核心累積基金', category: 'Mixed Assets', regionFocus: 'Global', riskClass: 4, indicativeFeePct: 0.59, isDisDefault: true, keyNoteEn: 'Fee-capped DIS fund (~60% global equities / 40% bonds).', keyNoteZhHk: '設收費上限之預設投資策略基金（約60%環球股票 / 40%債券）。' },
  { code: 'DIS149', shelf: 'MPF', nameEn: 'Manulife MPF Age 65 Plus Fund', nameZhHk: '宏利MPF 65歲後基金', category: 'Mixed Assets', regionFocus: 'Global', riskClass: 3, indicativeFeePct: 0.59, isDisDefault: true, keyNoteEn: 'Fee-capped DIS fund (~20% global equities / 80% bonds).', keyNoteZhHk: '設收費上限之預設投資策略基金（約20%環球股票 / 80%債券）。' },
  { code: 'MGRI', shelf: 'MPF', nameEn: 'Manulife MPF Retirement Income Fund', nameZhHk: '宏利MPF退休收益基金', category: 'Mixed Assets', regionFocus: 'Global', riskClass: 4, indicativeFeePct: 1.03, isIncomeOriented: true, keyNoteEn: '20%–60% global equities + bonds aiming for regular retirement payouts (non-guaranteed).', keyNoteZhHk: '20%至60%環球股債配置，旨在提供定期退休收益（非保證）。' },
];

export const MANULIFE_HK_FLAGSHIP_FUNDS: HkFundCatalogItem[] = [
  { code: 'MGF-GMADI', shelf: 'MGF_IFUNDS', nameEn: 'Manulife Global Fund - Global Multi-Asset Diversified Income Fund', nameZhHk: '宏利環球基金 - 環球多元資產入息基金', category: 'Mixed Assets', regionFocus: 'Global', riskClass: 4, indicativeFeePct: 1.5, isIncomeOriented: true, keyNoteEn: 'Flagship multi-asset income strategy across global equities, credits, and options (payouts non-guaranteed).', keyNoteZhHk: '旗艦環球多元資產入息策略，涵蓋環球股票、信貸及期權收益（派息非保證）。' },
  { code: 'MGF-GEDI', shelf: 'MGF_IFUNDS', nameEn: 'Manulife Global Fund - Global Equity Diversified Income Fund', nameZhHk: '宏利環球基金 - 環球股票多元入息基金', category: 'Equity', regionFocus: 'Global', riskClass: 5, indicativeFeePct: 1.55, isIncomeOriented: true, keyNoteEn: 'Global dividend equities paired with covered-call income overlay.', keyNoteZhHk: '環球高息股票配合備兌認購期權入息策略。' },
  { code: 'MGF-GEQ', shelf: 'MGF_IFUNDS', nameEn: 'Manulife Global Fund - Global Equity Fund', nameZhHk: '宏利環球基金 - 環球股票基金', category: 'Equity', regionFocus: 'Global', riskClass: 5, indicativeFeePct: 1.5, keyNoteEn: 'Core developed-market global equity compounder for long-horizon goals.', keyNoteZhHk: '適合長線目標之核心環球已發展市場股票基金。' },
  { code: 'MGF-DYN', shelf: 'MGF_IFUNDS', nameEn: 'Manulife Global Fund - Dynamic Leaders Fund', nameZhHk: '宏利環球基金 - 動力領袖基金', category: 'Equity', regionFocus: 'Global', riskClass: 5, indicativeFeePct: 1.5, keyNoteEn: 'High-conviction global secular leaders portfolio.', keyNoteZhHk: '高確信度環球行業領袖股票組合。' },
  { code: 'MGF-GCA', shelf: 'MGF_IFUNDS', nameEn: 'Manulife Global Fund - Global Climate Action Fund', nameZhHk: '宏利環球基金 - 環球氣候行動基金', category: 'Equity', regionFocus: 'Global ESG', riskClass: 5, indicativeFeePct: 1.5, keyNoteEn: 'SFC-authorized ESG climate transition global equity fund.', keyNoteZhHk: '證監會認可之環球氣候轉型ESG股票基金。' },
  { code: 'MGF-PSI', shelf: 'MGF_IFUNDS', nameEn: 'Manulife Global Fund - Preferred Securities Income Fund', nameZhHk: '宏利環球基金 - 優先證券入息基金', category: 'Bond', regionFocus: 'North America / Global', riskClass: 4, indicativeFeePct: 1.1, isIncomeOriented: true, keyNoteEn: 'Preferred securities & hybrid fixed income targeting regular income.', keyNoteZhHk: '投資於優先證券及混合定息工具以爭取定期收益。' },
  { code: 'MGF-SAB', shelf: 'MGF_IFUNDS', nameEn: 'Manulife Global Fund - Sustainable Asia Bond Fund', nameZhHk: '宏利環球基金 - 可持續亞洲債券基金', category: 'Bond', regionFocus: 'Asia', riskClass: 3, indicativeFeePct: 1.0, keyNoteEn: 'Investment-grade & ESG-screened Asian fixed income stabilizer.', keyNoteZhHk: '投資級別及ESG篩選之亞洲定息債券防禦配置。' },
  { code: 'MGF-USDI', shelf: 'MGF_IFUNDS', nameEn: 'Manulife Global Fund - USD Income Fund', nameZhHk: '宏利環球基金 - 美元入息基金', category: 'Bond', regionFocus: 'US / Global', riskClass: 3, indicativeFeePct: 1.0, isIncomeOriented: true, keyNoteEn: 'USD multi-sector investment-grade and credit bond income fund.', keyNoteZhHk: '美元多元界別投資級別及信貸債券入息基金。' },
  { code: 'MGF-APREIT', shelf: 'MGF_IFUNDS', nameEn: 'Manulife Global Fund - Asia Pacific REIT Fund', nameZhHk: '宏利環球基金 - 亞太房地產信託基金', category: 'Equity', regionFocus: 'Asia Pacific', riskClass: 5, indicativeFeePct: 1.5, isIncomeOriented: true, keyNoteEn: 'Listed Asia-Pacific REITs (Singapore, HK, Japan, Australia).', keyNoteZhHk: '亞太區上市房地產信託基金（新加坡、香港、日本、澳洲）。' },
  { code: 'MGF-GREIT', shelf: 'MGF_IFUNDS', nameEn: 'Manulife Global Fund - Global REIT Fund', nameZhHk: '宏利環球基金 - 環球房地產信託基金', category: 'Equity', regionFocus: 'Global', riskClass: 5, indicativeFeePct: 1.5, isIncomeOriented: true, keyNoteEn: 'Global listed real estate investment trusts.', keyNoteZhHk: '環球上市房地產投資信託基金。' },
  { code: 'MGF-DRG', shelf: 'MGF_IFUNDS', nameEn: 'Manulife Global Fund - Dragon Growth Fund', nameZhHk: '宏利環球基金 - 龍躍增長基金', category: 'Equity', regionFocus: 'Greater China', riskClass: 6, indicativeFeePct: 1.5, keyNoteEn: 'Focused Hong Kong & Mainland China growth equities (concentration risk).', keyNoteZhHk: '專注香港及中國內地增長股（附帶地區集中風險）。' },
  { code: 'MGF-SAE', shelf: 'MGF_IFUNDS', nameEn: 'Manulife Global Fund - Sustainable Asia Equity Fund', nameZhHk: '宏利環球基金 - 可持續亞洲股票基金', category: 'Equity', regionFocus: 'Asia ex-Japan', riskClass: 5, indicativeFeePct: 1.5, keyNoteEn: 'ESG-integrated Asia ex-Japan core equity portfolio.', keyNoteZhHk: '融入ESG因素之亞洲（日本除外）核心股票組合。' },
  { code: 'ILAS-APOLLO', shelf: 'ILAS_WRAPPER', nameEn: 'Apollo Protection Linked Plan (PLP / ILAS)', nameZhHk: '宏利「赤霞珠」/ Apollo 保障相連計劃 (ILAS)', category: 'ILAS Plan', regionFocus: 'Hong Kong LifeCo', riskClass: 4, indicativeFeePct: 1.85, keyNoteEn: 'HK IA Protection Linked Plan: 150% minimum death benefit before age 65; policy-wrapped indicative units.', keyNoteZhHk: '符合香港保監局保障相連計劃要求（65歲前最低150%身故賠償）；保單內參考單位。' },
  { code: 'ILAS-MIPLUS2', shelf: 'ILAS_WRAPPER', nameEn: 'Manulife Investment Plus 2 (MI Plus 2)', nameZhHk: '宏利「投資精選2」投資相連壽險計劃', category: 'ILAS Plan', regionFocus: 'Hong Kong LifeCo', riskClass: 4, indicativeFeePct: 1.95, keyNoteEn: 'Class C ILAS contract (105% account-value death benefit); early surrender charges apply.', keyNoteZhHk: 'C類投資相連壽險合約（105%戶口價值身故賠償）；提早退保或涉費用。' },
  { code: 'ILAS-ALPHA', shelf: 'ILAS_WRAPPER', nameEn: 'Alpha Regular Investor (ILAS)', nameZhHk: '宏利「智富」定期投資相連壽險計劃', category: 'ILAS Plan', regionFocus: 'Hong Kong LifeCo', riskClass: 4, indicativeFeePct: 2.05, keyNoteEn: 'Regular-premium ILAS wrapper requiring separate existing-holdings vs. future-premium review.', keyNoteZhHk: '定期供款投連險計劃，須分開檢視現有持倉及未來保費分配。' },
];

export const ALL_MANULIFE_HK_CATALOG: HkFundCatalogItem[] = [
  ...MANULIFE_HK_MPF_FUNDS,
  ...MANULIFE_HK_FLAGSHIP_FUNDS,
];

/**
 * Lightweight grounded retrieval over the 29 MPF + 15 flagship MGF/ILAS catalog
 * for Advisor Knowledge Copilot (A13) and Ask Manulife (C12).
 */
export function searchHkFundCatalog(query: string, limit = 6): HkFundCatalogItem[] {
  const q = query.toLowerCase();
  const scored = ALL_MANULIFE_HK_CATALOG.map((item) => {
    const haystack = `${item.code} ${item.shelf} ${item.nameEn} ${item.nameZhHk} ${item.category} ${item.regionFocus} ${item.keyNoteEn} ${item.keyNoteZhHk}`.toLowerCase();
    let score = 0;
    if (q.includes('mpf') && item.shelf === 'MPF') score += 3;
    if ((q.includes('dis') || q.includes('core accumulation') || q.includes('核心累積') || q.includes('low fee') || q.includes('低收費')) && item.isDisDefault) score += 6;
    if ((q.includes('income') || q.includes('退休收益') || q.includes('入息') || q.includes('dividend')) && item.isIncomeOriented) score += 5;
    if ((q.includes('ilp') || q.includes('ilas') || q.includes('apollo') || q.includes('投連險')) && item.shelf === 'ILAS_WRAPPER') score += 5;
    if ((q.includes('china') || q.includes('hong kong') || q.includes('中華') || q.includes('香港')) && item.regionFocus.toLowerCase().includes('china')) score += 4;
    if ((q.includes('esg') || q.includes('sustainable') || q.includes('可持續')) && haystack.includes('esg')) score += 4;
    if ((q.includes('bond') || q.includes('債券')) && item.category === 'Bond') score += 3;
    if ((q.includes('reit') || q.includes('房地產')) && haystack.includes('reit')) score += 5;

    // Exact product codes in the question always win retrieval slots for demo queries.
    if (q.includes(item.code.toLowerCase())) score += 10;

    for (const token of q.split(/[\s,?.!？，。]+/).filter((t) => t.length >= 2)) {
      if (haystack.includes(token)) score += 2;
    }
    return { item, score };
  });

  const matched = scored
    .filter((s) => s.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, limit)
    .map((s) => s.item);

  if (matched.length > 0) return matched;
  // Default flagship slice if query is broad
  return [
    MANULIFE_HK_MPF_FUNDS.find((f) => f.code === 'DIS148')!,
    MANULIFE_HK_MPF_FUNDS.find((f) => f.code === 'MGRI')!,
    MANULIFE_HK_MPF_FUNDS.find((f) => f.code === 'SHK136')!,
    MANULIFE_HK_FLAGSHIP_FUNDS.find((f) => f.code === 'MGF-GMADI')!,
    MANULIFE_HK_FLAGSHIP_FUNDS.find((f) => f.code === 'MGF-GEQ')!,
    MANULIFE_HK_FLAGSHIP_FUNDS.find((f) => f.code === 'ILAS-APOLLO')!,
  ].filter(Boolean);
}
