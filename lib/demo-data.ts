export const cohorts = ['Paper-Loss Recovery', 'Insurance-to-Wealth & Tax', 'Long-Tail Autopilot', 'HNW & Next-Gen', 'Specialized HK'] as const

const profiles = [
  ['kenneth-wong','Kenneth Wong','KW',56,'Paper-Loss Recovery','4,280,000',94,'-28.4% ILAS drawdown','Review ILAS recovery','Viewed drawdown analysis'],
  ['grace-cheung','Grace Cheung','GC',49,'Paper-Loss Recovery','3,650,000',91,'-19.2% unit trusts','Revisit diversification','Reviewed unit trusts'],
  ['victor-leung','Victor Leung','VL',43,'Paper-Loss Recovery','5,120,000',89,'-22.5% equity concentration','Review equity exposure','Viewed portfolio'],
  ['raymond-michelle-chan','Raymond & Michelle Chan','RC',44,'Insurance-to-Wealth & Tax','6,200,000',88,'HK$120k QDAP/TVC + HK$48k VHIS tax gap','Explore tax deductions','Viewed tax solutions'],
  ['mei-ling-ho','Madam Mei-Ling Ho','MH',63,'Insurance-to-Wealth & Tax','2,800,000',86,'HK$2.8M maturing endowment','Discuss reinvestment','Endowment nearing maturity'],
  ['david-lin','David Lin','DL',52,'Insurance-to-Wealth & Tax','7,400,000',83,'GBA multi-currency needs','Review currency mix','Viewed currency options'],
  ['chloe-tam','Chloe Tam','CT',28,'Long-Tail Autopilot','850,000',82,'Inbound MPF/TVC draft','Review contribution draft','Submitted MPF draft'],
  ['jason-sarah-lam','Jason & Sarah Lam','JL',34,'Long-Tail Autopilot','2,150,000',80,'New mortgage and baby','Review family protection','Opened family guide'],
  ['marcus-yeung','Marcus Yeung','MY',40,'Long-Tail Autopilot','1,650,000',79,'CI grace period lapse risk','Discuss cover continuity','Payment grace period'],
  ['priya-nair','Dr. Priya Nair','PN',39,'HNW & Next-Gen','12,600,000',78,'HNW diversification','Explore wealth strategy','Viewed investment ideas'],
  ['sophia-lau','Sophia Lau','SL',26,'HNW & Next-Gen','8,200,000',77,'Inherited ESG shift','Discuss responsible investing','Explored ESG options'],
  ['arjun-mehta','Arjun Mehta','AM',46,'HNW & Next-Gen','15,400,000',75,'Multi-generational wealth','Review legacy planning','Reviewed estate guide'],
  ['catherine-kwok','Catherine Kwok','CK',51,'Specialized HK','5,800,000',74,'Longevity planning','Review retirement income','Viewed longevity guide'],
  ['peter-chan','Uncle Peter Chan','PC',68,'Specialized HK','3,400,000',73,'Cash inflation risk','Discuss purchasing power','Viewed deposit rates'],
  ['daniel-wu','Daniel Wu','DW',37,'Specialized HK','9,600,000',72,'Pre-liquidity planning','Prepare for liquidity event','Explored wealth planning'],
] as const
export const clients = profiles.map(([id,name,initials,age,segment,aum,score,concern,action,intentDetail],index)=>({id,name,initials,age,segment,aum,score,concern,action,intentDetail,intent:index<5?'High intent':'Engaged',status:index<5?'Priority':'On track',last:index<3?'Today':'This week',color:['mint','blue','lavender','sand'][index%4]}))
export const projection = [
  {year:'2026',stay:4.28,rebalance:4.28,protect:4.28,upper:4.28,lower:4.28},
  {year:'2027',stay:4.15,rebalance:4.39,protect:4.35,upper:4.8,lower:4.0},
  {year:'2028',stay:4.34,rebalance:4.67,protect:4.52,upper:5.4,lower:3.9},
  {year:'2029',stay:4.48,rebalance:4.92,protect:4.69,upper:6.0,lower:3.95},
  {year:'2030',stay:4.63,rebalance:5.20,protect:4.86,upper:6.6,lower:4.05},
  {year:'2031',stay:4.80,rebalance:5.48,protect:5.05,upper:7.2,lower:4.15},
]
