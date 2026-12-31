import { describe, it, expect } from 'vitest';
import {
  LEADERSHIP_9_SCENE_STORYBOARD,
  ONE_MANULIFE_STORYBOARD,
} from '@/data/demo-storyboard';
import { HK_COPY, type HkLocale } from '@/lib/i18n/hkCopy';
import { resolveClientPortalTab } from '@/components/one-manulife/ClientMobileBottomNav';
import { isHkLocale, isTextScale } from '@/components/one-manulife/LanguageAndA11yProvider';
import { findProhibitedBankingTerms } from '@/lib/quant/bankingScrubGuard';

const LOCALES: HkLocale[] = ['en', 'zh-HK', 'yue-HK'];

describe('Wave 2: Simplified 4-Destination IA, Trilingual Dictionary & 9-Scene Storyboard', () => {
  it('provides a valid 9-scene leadership storyboard alongside the 12-scene full storyboard', () => {
    expect(LEADERSHIP_9_SCENE_STORYBOARD).toHaveLength(9);
    expect(ONE_MANULIFE_STORYBOARD).toHaveLength(12);

    LEADERSHIP_9_SCENE_STORYBOARD.forEach((scene, index) => {
      expect(scene.sceneNumber).toBe(index + 1);
      expect(scene.title.trim().length).toBeGreaterThan(3);
      expect(scene.momentToLand.trim().length).toBeGreaterThan(10);
      expect(scene.presenterCue.trim().length).toBeGreaterThan(10);
      expect(scene.blueprintPrinciples.length).toBeGreaterThan(0);

      const serialized = JSON.stringify(scene);
      expect(findProhibitedBankingTerms(serialized)).toEqual([]);
      expect(serialized).not.toMatch(/\b(?:J[1-9]|A1[0-5]|C1[0-5])\b/);
      expect(serialized).not.toMatch(/Alex Chan/i);
    });
  });

  it('ships complete EN, zh-HK, and yue-HK Wave 1/Wave 2 labels with zero banned terms', () => {
    for (const locale of LOCALES) {
      const dict = HK_COPY[locale];

      expect(dict.navAdvisor.today.trim().length).toBeGreaterThan(0);
      expect(dict.navAdvisor.clients.trim().length).toBeGreaterThan(0);
      expect(dict.navAdvisor.actions.trim().length).toBeGreaterThan(0);
      expect(dict.navAdvisor.library.trim().length).toBeGreaterThan(0);

      expect(dict.navClient.home.trim().length).toBeGreaterThan(0);
      expect(dict.navClient.wealth.trim().length).toBeGreaterThan(0);
      expect(dict.navClient.goals.trim().length).toBeGreaterThan(0);
      expect(dict.navClient.activity.trim().length).toBeGreaterThan(0);
      expect(dict.navClient.ask.trim().length).toBeGreaterThan(0);
      expect(dict.navClient.privacyHealth.trim().length).toBeGreaterThan(0);

      expect(dict.wave1Copy.holdings.title.trim().length).toBeGreaterThan(0);
      expect(Object.values(dict.wave1Copy.holdings.dimensions).every((v) => v.trim().length > 0)).toBe(true);
      expect(dict.wave1Copy.goals.title.trim().length).toBeGreaterThan(0);
      expect(dict.wave1Copy.cockpit.lane1Title.trim().length).toBeGreaterThan(0);
      expect(dict.wave1Copy.cockpit.lane4Title.trim().length).toBeGreaterThan(0);
      expect(dict.wave1Copy.navigation.pilotGovernanceBtn.trim().length).toBeGreaterThan(0);

      const serialized = JSON.stringify(dict.wave1Copy);
      expect(findProhibitedBankingTerms(serialized)).toEqual([]);
      expect(serialized).not.toMatch(/Warm AI Handoff|Closing-Velocity|deterministic|notional units|Alex Chan/i);

      const fullSerialized = JSON.stringify(dict);
      expect(fullSerialized).not.toMatch(
        /Live Vertex|Advisor Copilot|Intelligence Cockpit|智能行動中心|AI 顧問助手|->|rail status/i
      );
      expect(findProhibitedBankingTerms(fullSerialized)).toEqual([]);
    }

    expect(HK_COPY.en.navAdvisor.copilot).toBe('Advisor Reference');
    expect(HK_COPY.en.wave1Copy.cockpit.tabTitle).toBe("Today's Focus");
    expect(HK_COPY.en.wave1Copy.cockpit.lane2Title).toBe('2. Market Views · Affected Consented Clients');
    expect(HK_COPY.en.wave1Copy.cockpit.railUpdatedNotice).toBe(
      'Updated submission status reflected in client book.'
    );
    expect(HK_COPY.en.copilot.title).toBe('Advisor Client & Fund Reference');
    expect(HK_COPY.en.copilot.send).toBe('Ask');

    expect(HK_COPY['zh-HK'].navAdvisor.copilot).toBe('顧問參考');
    expect(HK_COPY['zh-HK'].wave1Copy.cockpit.tabTitle).toBe('今日重點');
    expect(HK_COPY['zh-HK'].wave1Copy.cockpit.lane2Title).toBe('2. 市場觀點 · 受影響已授權客戶');
    expect(HK_COPY['zh-HK'].copilot.title).toBe('顧問客戶與基金參考');
    expect(HK_COPY['zh-HK'].copilot.send).toBe('查詢');

    expect(HK_COPY['yue-HK'].navAdvisor.copilot).toBe('顧問參考');
    expect(HK_COPY['yue-HK'].wave1Copy.cockpit.tabTitle).toBe('今日重點');
    expect(HK_COPY['yue-HK'].wave1Copy.cockpit.lane2Title).toBe('2. 市場觀點 · 受影響已授權客戶');
    expect(HK_COPY['yue-HK'].copilot.title).toBe('顧問客戶同基金參考');
    expect(HK_COPY['yue-HK'].copilot.send).toBe('查詢');
  });

  it('maps legacy storyboard tabs and Wave 2 client destinations cleanly in resolveClientPortalTab', () => {
    expect(resolveClientPortalTab(undefined)).toBe('home');
    expect(resolveClientPortalTab('home')).toBe('home');
    expect(resolveClientPortalTab('wealth')).toBe('wealth');
    expect(resolveClientPortalTab('goals')).toBe('goals');
    expect(resolveClientPortalTab('plan')).toBe('goals');
    expect(resolveClientPortalTab('activity')).toBe('activity');
    expect(resolveClientPortalTab('approvals')).toBe('activity');
    expect(resolveClientPortalTab('ask')).toBe('ask');
    expect(resolveClientPortalTab('privacyHealth')).toBe('privacyHealth');
    expect(resolveClientPortalTab('profile')).toBe('privacyHealth');
    expect(resolveClientPortalTab('consent')).toBe('privacyHealth');
    expect(resolveClientPortalTab('health')).toBe('health');
  });

  it('validates HkLocale and TextScale guards for cross-frame language sync', () => {
    expect(isHkLocale('en')).toBe(true);
    expect(isHkLocale('zh-HK')).toBe(true);
    expect(isHkLocale('yue-HK')).toBe(true);
    expect(isHkLocale('fr-FR')).toBe(false);
    expect(isHkLocale(null)).toBe(false);

    expect(isTextScale('normal')).toBe(true);
    expect(isTextScale('large')).toBe(true);
    expect(isTextScale('xlarge')).toBe(true);
    expect(isTextScale('huge')).toBe(false);
  });

  it('names the Cantonese Ask Manulife handoff button in the Scene 10 presenter cue', () => {
    const scene = ONE_MANULIFE_STORYBOARD.find((item) => item.sceneNumber === 10);
    expect(scene?.presenterCue).toContain(HK_COPY['yue-HK'].askManulife.talkToAdvisor);
    expect(scene?.presenterCue).not.toContain('聯絡我嘅理財顧問');
  });
});
