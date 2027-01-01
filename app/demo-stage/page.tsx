'use client';

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import {
  LEADERSHIP_9_SCENE_STORYBOARD,
  ONE_MANULIFE_STORYBOARD,
} from '@/data/demo-storyboard';
import { KELVIN_WONG_ID } from '@/data/seed-kelvin-wong';
import {
  LanguageAndA11yControls,
  useHkLocale,
} from '@/components/one-manulife/LanguageAndA11yProvider';
import { Scene12ImpactModal } from '@/components/one-manulife/Scene12ImpactModal';
import { relaySyncToSiblingFrames } from '@/components/one-manulife/useOneManulifeSync';
import { logDemoEvent, resetDemoPrepTimer } from '@/lib/telemetry/demoTelemetry';

type LayoutMode = 'split_65_35' | 'split_50_50' | 'advisor_only' | 'client_only';

export default function ExecutiveDemoStagePage() {
  const { copy } = useHkLocale();
  const [storyboardMode, setStoryboardMode] = useState<'leadership9' | 'full12'>('leadership9');
  const [sceneIndex, setSceneIndex] = useState(0);
  const [layoutMode, setLayoutMode] = useState<LayoutMode>('split_65_35');
  const [showCueDrawer, setShowCueDrawer] = useState(false);
  const [impactModalOpen, setImpactModalOpen] = useState(false);
  const [resetting, setResetting] = useState(false);
  const [stageNotice, setStageNotice] = useState<string | null>(null);
  const [stageNoticeIsError, setStageNoticeIsError] = useState(false);
  const [sessionReady, setSessionReady] = useState(false);

  const advisorFrameRef = useRef<HTMLIFrameElement | null>(null);
  const clientFrameRef = useRef<HTMLIFrameElement | null>(null);
  const stageOpenedLoggedRef = useRef(false);

  const activeStoryboard =
    storyboardMode === 'leadership9'
      ? LEADERSHIP_9_SCENE_STORYBOARD
      : ONE_MANULIFE_STORYBOARD;
  const currentScene =
    activeStoryboard[Math.min(sceneIndex, activeStoryboard.length - 1)] ||
    activeStoryboard[0];

  useEffect(() => {
    if (!sessionReady || stageOpenedLoggedRef.current) return;
    stageOpenedLoggedRef.current = true;
    logDemoEvent('stage_opened', { defaultHero: 'Kelvin Wong' }, KELVIN_WONG_ID);
  }, [sessionReady]);

  useEffect(() => {
    let cancelled = false;
    async function ensurePresenterAdvisorSession() {
      try {
        const response = await fetch('/api/auth', { cache: 'no-store' });
        const data = (await response.json().catch(() => null)) as {
          role?: string | null;
          canSwitchSurface?: boolean;
          localBypass?: boolean;
        } | null;
        if (data?.canSwitchSurface && !data.localBypass && data.role !== 'advisor') {
          await fetch('/api/auth', {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ role: 'advisor' }),
          });
        }
      } catch {
        // Iframes still load; a failed restore surfaces as the existing empty book state.
      } finally {
        if (!cancelled) setSessionReady(true);
      }
    }
    void ensurePresenterAdvisorSession();
    return () => {
      cancelled = true;
    };
  }, []);

  // Relay CLIENT_REFRESH (and other sync) only to the sibling iframe for <1s split-screen sync
  useEffect(() => {
    function onMessage(event: MessageEvent) {
      relaySyncToSiblingFrames(event, window.location.origin, [
        advisorFrameRef.current?.contentWindow,
        clientFrameRef.current?.contentWindow,
      ]);
    }
    window.addEventListener('message', onMessage);
    return () => window.removeEventListener('message', onMessage);
  }, []);

  function notifyPanes(payload: Record<string, unknown>) {
    const origin = typeof window !== 'undefined' ? window.location.origin : '*';
    const stampedPayload =
      typeof payload.timestamp === 'number'
        ? payload
        : { ...payload, timestamp: Date.now() };
    const envelope = { channel: 'one-manulife-sync', payload: stampedPayload };
    const frames = [
      advisorFrameRef.current?.contentWindow,
      clientFrameRef.current?.contentWindow,
    ].filter((win): win is Window => Boolean(win));

    if (frames.length > 0) {
      for (const win of frames) {
        win.postMessage(envelope, origin);
      }
      return;
    }

    if (typeof window !== 'undefined' && 'BroadcastChannel' in window) {
      try {
        const ch = new BroadcastChannel('one-manulife-sync');
        ch.postMessage(stampedPayload);
        ch.close();
      } catch {
        // ignore
      }
    }
  }

  function jumpToScene(idx: number, deck = activeStoryboard, mode = storyboardMode) {
    const clamped = Math.max(0, Math.min(deck.length - 1, idx));
    const scene = deck[clamped];
    setSceneIndex(clamped);
    setStageNotice(null);
    setStageNoticeIsError(false);

    logDemoEvent(
      'scene_selected',
      { sceneNumber: scene.sceneNumber, title: scene.title, mode },
      KELVIN_WONG_ID
    );

    if (
      (mode === 'leadership9' && scene.sceneNumber === 9) ||
      (mode === 'full12' && scene.sceneNumber === 12)
    ) {
      setImpactModalOpen(true);
      return;
    }

    notifyPanes({
      type: 'STAGE_SELECT_TAB',
      clientId: KELVIN_WONG_ID,
      surface: 'advisor',
      tab: scene.targetAdvisorTab,
      timestamp: Date.now(),
    });

    notifyPanes({
      type: 'STAGE_SELECT_TAB',
      clientId: KELVIN_WONG_ID,
      surface: 'client',
      tab: scene.targetClientTab,
      timestamp: Date.now(),
    });
  }

  function switchStoryboardMode(nextMode: 'leadership9' | 'full12') {
    setStoryboardMode(nextMode);
    const nextDeck =
      nextMode === 'leadership9'
        ? LEADERSHIP_9_SCENE_STORYBOARD
        : ONE_MANULIFE_STORYBOARD;
    jumpToScene(0, nextDeck, nextMode);
  }

  async function handleResetDemo() {
    setResetting(true);
    setStageNotice(null);
    setStageNoticeIsError(false);
    try {
      const res = await fetch('/api/clients/reset', {
        method: 'POST',
        headers: { 'x-demo-surface': 'advisor' },
      });
      if (!res.ok) throw new Error('Reset failed');
      resetDemoPrepTimer();
      setSceneIndex(0);
      notifyPanes({ type: 'STAGE_RESET_DEMO', clientId: KELVIN_WONG_ID, timestamp: Date.now() });
      if (advisorFrameRef.current)
        advisorFrameRef.current.src = `/advisor?embed=stage&clientId=${KELVIN_WONG_ID}&t=${Date.now()}`;
      if (clientFrameRef.current)
        clientFrameRef.current.src = `/client?embed=mobile&clientId=${KELVIN_WONG_ID}&t=${Date.now()}`;
      setStageNotice(
        'Demo database reset cleanly to Kelvin Wong (Current Annual Review, Expired Risk Profile) + 19 HK personas.'
      );
      setStageNoticeIsError(false);
    } catch {
      setStageNotice('Reset failed — please check /api/clients/reset logs.');
      setStageNoticeIsError(true);
    } finally {
      setResetting(false);
    }
  }

  return (
    <div className="min-h-screen bg-[#1B1E2B] text-white flex flex-col">
      {/* Slim Top Control Bar */}
      <header className="bg-[#282B3E] border-b border-white/10 px-3 py-1.5 flex flex-wrap lg:flex-nowrap items-center justify-between gap-1.5">
        <div className="flex items-center gap-2.5 min-w-0 shrink-0">
          <div className="border-l-4 border-l-[#00A758] pl-2">
            <h1 className="!text-[13px] !m-0 font-bold text-white leading-tight whitespace-nowrap">
              One Manulife HK · Stage
            </h1>
          </div>
          <div className="hidden 2xl:flex items-center gap-1.5 text-[11px]">
            <Link href="/advisor" className="px-2 py-0.5 bg-white/10 hover:bg-white/20 text-white font-medium whitespace-nowrap">
              Full /advisor ↗
            </Link>
            <Link href="/client" className="px-2 py-0.5 bg-white/10 hover:bg-white/20 text-white font-medium whitespace-nowrap">
              Full /client ↗
            </Link>
          </div>
        </div>

        <div className="flex flex-wrap lg:flex-nowrap items-center gap-1.5">
          <div className="inline-flex border border-white/20 text-[11px] overflow-hidden shrink-0" role="group" aria-label="Storyboard mode">
            <button
              type="button"
              title="9-Scene Leadership Storyboard"
              onClick={() => switchStoryboardMode('leadership9')}
              className={`min-h-[30px] px-2 font-semibold cursor-pointer whitespace-nowrap ${
                storyboardMode === 'leadership9'
                  ? 'bg-[#00A758] text-white'
                  : 'bg-[#1F2233] text-[#D7DCE6] hover:bg-white/10'
              }`}
            >
              9-Scene
            </button>
            <button
              type="button"
              title="12-Scene Full Storyboard"
              onClick={() => switchStoryboardMode('full12')}
              className={`min-h-[30px] px-2 font-semibold cursor-pointer whitespace-nowrap ${
                storyboardMode === 'full12'
                  ? 'bg-[#00A758] text-white'
                  : 'bg-[#1F2233] text-[#D7DCE6] hover:bg-white/10'
              }`}
            >
              12-Scene
            </button>
          </div>
          <div className="inline-flex border border-white/20 text-[11px] overflow-hidden shrink-0">
            {(
              [
                { id: 'split_65_35', label: '65 / 35' },
                { id: 'split_50_50', label: '50 / 50' },
                { id: 'advisor_only', label: 'Advisor' },
                { id: 'client_only', label: 'Phone' },
              ] as const
            ).map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => setLayoutMode(m.id)}
                className={`min-h-[30px] px-2 font-semibold cursor-pointer whitespace-nowrap ${
                  layoutMode === m.id
                    ? 'bg-[#00A758] text-white'
                    : 'bg-[#1F2233] text-[#D7DCE6] hover:bg-white/10'
                }`}
              >
                {m.label}
              </button>
            ))}
          </div>

          <LanguageAndA11yControls compact />

          <button
            type="button"
            onClick={() => setShowCueDrawer((v) => !v)}
            className="min-h-[30px] px-2 text-[11px] font-semibold bg-white/10 hover:bg-white/20 text-white cursor-pointer whitespace-nowrap shrink-0"
          >
            {showCueDrawer ? 'Cue ▲' : 'Cue ▼'}
          </button>

          <button
            type="button"
            onClick={() => setImpactModalOpen(true)}
            className="min-h-[30px] px-2.5 text-[11px] font-bold bg-[#00A758] hover:bg-[#008F4B] text-white cursor-pointer whitespace-nowrap shrink-0"
          >
            {copy.wave1Copy.navigation.pilotGovernanceBtn}
          </button>

          <button
            type="button"
            disabled={resetting}
            onClick={handleResetDemo}
            className="min-h-[30px] px-2 text-[11px] font-semibold border border-[#EC6453] text-[#FFB4AB] hover:bg-[#EC6453] hover:text-white cursor-pointer whitespace-nowrap shrink-0"
          >
            {resetting ? 'Resetting...' : 'Reset Demo'}
          </button>
        </div>
      </header>

      {/* Compact Single-Row Storyboard Ribbon */}
      <section
        aria-label="Executive Demo Storyboard"
        className="bg-[#212436] border-b border-white/10 px-3 py-1.5 space-y-1.5"
      >
        <div className="flex items-center gap-1.5">
          <div className="flex-1 flex items-center gap-1 overflow-x-auto no-scrollbar">
            {activeStoryboard.map((sc, idx) => {
              const active = idx === sceneIndex;
              return (
                <button
                  key={`${storyboardMode}-${sc.sceneNumber}`}
                  type="button"
                  onClick={() => jumpToScene(idx)}
                  className={`shrink-0 min-h-[28px] px-2 py-0.5 text-[11px] font-semibold border transition-colors cursor-pointer whitespace-nowrap ${
                    active
                      ? 'bg-[#00A758] border-[#00A758] text-white'
                      : 'bg-[#282B3E] border-white/15 text-[#D7DCE6] hover:border-[#06C7BA]'
                  }`}
                >
                  <span className="font-mono mr-1">#{sc.sceneNumber}</span>
                  {sc.title}
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              disabled={sceneIndex === 0}
              onClick={() => jumpToScene(sceneIndex - 1)}
              className="min-h-[28px] px-2 bg-white/10 hover:bg-white/20 disabled:opacity-40 text-white text-[11px] font-semibold cursor-pointer"
            >
              ← Prev
            </button>
            <button
              type="button"
              onClick={() =>
                sceneIndex === activeStoryboard.length - 1
                  ? setImpactModalOpen(true)
                  : jumpToScene(sceneIndex + 1)
              }
              className="min-h-[28px] px-2.5 bg-[#00A758] hover:bg-[#008F4B] text-white text-[11px] font-bold cursor-pointer"
            >
              {sceneIndex === activeStoryboard.length - 1 ? 'Summary →' : 'Next →'}
            </button>
          </div>
        </div>

        {/* Collapsible Presenter Cue Drawer (Hidden by Default for Maximum Stage Real Estate) */}
        {showCueDrawer ? (
          <div className="bg-[#1A1D2B] border border-white/10 border-l-4 border-l-[#06C7BA] px-3 py-2 text-xs space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-mono font-bold text-[#06C7BA]">
                SCENE {currentScene.sceneNumber} / {activeStoryboard.length} ({currentScene.durationHint})
              </span>
              <span className="font-bold text-white">{currentScene.screensLabel}</span>
              {currentScene.blueprintPrinciples.map((p) => (
                <span key={p} className="text-[10px] px-1.5 py-0.5 bg-white/10 text-[#9BF2C7] font-semibold">
                  {p}
                </span>
              ))}
            </div>
            <p className="text-[#D7DCE6]">
              <strong className="text-white">Moment to land:</strong> {currentScene.momentToLand}
            </p>
            <p className="text-[11px] text-[#A8B0C2]">
              <strong className="text-[#06C7BA]">Presenter cue:</strong> {currentScene.presenterCue}
            </p>
          </div>
        ) : null}

        {stageNotice ? (
          <div
            role={stageNoticeIsError ? 'alert' : 'status'}
            className={`px-3 py-1.5 border text-xs ${
              stageNoticeIsError
                ? 'bg-[#EC6453]/20 border-[#EC6453] text-[#FFD4CE]'
                : 'bg-[#00A758]/20 border-[#00A758] text-[#9BF2C7]'
            }`}
          >
            {stageNotice}
          </div>
        ) : null}
      </section>

      {/* Maximized Live Split-Screen Stage Workspace (both iframes stay mounted to preserve state & sync) */}
      <main className="flex-1 p-2.5 flex flex-col md:flex-row gap-2.5 min-h-0">
        <div
          className={`${layoutMode === 'client_only' ? 'hidden' : 'flex'} flex-col bg-white border border-white/15 overflow-hidden ${
            layoutMode === 'advisor_only'
              ? 'w-full'
              : layoutMode === 'split_50_50'
              ? 'w-full md:w-1/2 md:min-w-0'
              : 'w-full md:flex-1 md:min-w-0'
          }`}
          style={{ minHeight: '80vh' }}
        >
          <div className="bg-[#282B3E] text-white px-3 py-1.5 flex items-center justify-between text-[11px]">
            <span className="font-bold truncate">
              ADVISOR COCKPIT — Kelvin Wong (CASE-2026-HK-0045)
            </span>
            <span className="text-[#9BF2C7] font-mono shrink-0 ml-2">Advisor View</span>
          </div>
          {sessionReady ? (
            <iframe
              ref={advisorFrameRef}
              title="One Manulife Advisor Workspace"
              src={`/advisor?embed=stage&clientId=${KELVIN_WONG_ID}`}
              className="w-full flex-1 border-0 bg-[#F5F7F8]"
              style={{ minHeight: '76vh' }}
            />
          ) : (
            <div className="flex-1 bg-[#F5F7F8]" style={{ minHeight: '76vh' }} />
          )}
        </div>

        <div
          className={`${layoutMode === 'advisor_only' ? 'hidden' : 'flex'} flex-col items-center justify-start ${
            layoutMode === 'client_only'
              ? 'w-full'
              : layoutMode === 'split_50_50'
              ? 'w-full md:w-1/2 md:min-w-0'
              : 'w-full md:w-[330px] lg:w-[370px] xl:w-[400px] shrink-0'
          }`}
        >
          <div
            className="w-full max-w-[400px] flex flex-col bg-[#11131C] p-2 rounded-[26px] border-2 border-white/20 shadow-2xl"
            style={{ height: '80vh', minHeight: '620px' }}
          >
            <div className="px-4 py-1 flex items-center justify-between text-[10px] text-[#D7DCE6]">
              <span className="font-bold">9:41 HKT</span>
              <span className="px-3 py-0.5 bg-black rounded-full text-[9px] text-[#06C7BA] font-semibold">
                CLIENT APP
              </span>
              <span>5G · 100%</span>
            </div>

            <div className="flex-1 bg-white rounded-[18px] overflow-hidden border border-white/10">
              {sessionReady ? (
                <iframe
                  ref={clientFrameRef}
                  title="One Manulife Client Mobile App"
                  src={`/client?embed=mobile&clientId=${KELVIN_WONG_ID}`}
                  className="w-full h-full border-0 bg-[#F5F7F8]"
                />
              ) : (
                <div className="w-full h-full bg-[#F5F7F8]" />
              )}
            </div>
          </div>
        </div>
      </main>

      <Scene12ImpactModal open={impactModalOpen} onClose={() => setImpactModalOpen(false)} />
    </div>
  );
}
