'use client';

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { ONE_MANULIFE_STORYBOARD } from '@/data/demo-storyboard';
import { KELVIN_WONG_ID } from '@/data/seed-kelvin-wong';
import { LanguageAndA11yControls } from '@/components/one-manulife/LanguageAndA11yProvider';
import { Scene12ImpactModal } from '@/components/one-manulife/Scene12ImpactModal';
import { logDemoEvent, resetDemoPrepTimer } from '@/lib/telemetry/demoTelemetry';

type LayoutMode = 'split_65_35' | 'split_50_50' | 'advisor_only' | 'client_only';

export default function ExecutiveDemoStagePage() {
  const [sceneIndex, setSceneIndex] = useState(0);
  const [layoutMode, setLayoutMode] = useState<LayoutMode>('split_65_35');
  const [showStoryboardBar, setShowStoryboardBar] = useState(true);
  const [impactModalOpen, setImpactModalOpen] = useState(false);
  const [resetting, setResetting] = useState(false);
  const [stageNotice, setStageNotice] = useState<string | null>(null);

  const advisorFrameRef = useRef<HTMLIFrameElement | null>(null);
  const clientFrameRef = useRef<HTMLIFrameElement | null>(null);

  const currentScene = ONE_MANULIFE_STORYBOARD[sceneIndex];

  useEffect(() => {
    logDemoEvent('stage_opened', { defaultHero: 'Kelvin Wong' }, KELVIN_WONG_ID);
  }, []);

  // Relay CLIENT_REFRESH (and other sync) from either iframe to its sibling so
  // Journey J3 life-event alerts light the advisor bell within <1s on split-screen.
  useEffect(() => {
    function onMessage(event: MessageEvent) {
      if (event.origin !== window.location.origin) return;
      if (event.data?.channel !== 'one-manulife-sync' || !event.data?.payload) return;
      const payload = event.data.payload as Record<string, unknown>;
      const origin = window.location.origin;
      const envelope = { channel: 'one-manulife-sync', payload };
      advisorFrameRef.current?.contentWindow?.postMessage(envelope, origin);
      clientFrameRef.current?.contentWindow?.postMessage(envelope, origin);
    }
    window.addEventListener('message', onMessage);
    return () => window.removeEventListener('message', onMessage);
  }, []);

  function notifyPanes(payload: Record<string, unknown>) {
    const origin = typeof window !== 'undefined' ? window.location.origin : '*';
    const envelope = { channel: 'one-manulife-sync', payload };
    advisorFrameRef.current?.contentWindow?.postMessage(envelope, origin);
    clientFrameRef.current?.contentWindow?.postMessage(envelope, origin);

    if (typeof window !== 'undefined' && 'BroadcastChannel' in window) {
      try {
        const ch = new BroadcastChannel('one-manulife-sync');
        ch.postMessage(payload);
        ch.close();
      } catch {
        // ignore
      }
    }
  }

  function jumpToScene(idx: number) {
    const clamped = Math.max(0, Math.min(ONE_MANULIFE_STORYBOARD.length - 1, idx));
    const scene = ONE_MANULIFE_STORYBOARD[clamped];
    setSceneIndex(clamped);
    setStageNotice(null);

    logDemoEvent(
      'scene_selected',
      { sceneNumber: scene.sceneNumber, title: scene.title },
      KELVIN_WONG_ID
    );

    if (scene.sceneNumber === 12) {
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

  async function handleResetDemo() {
    setResetting(true);
    setStageNotice(null);
    try {
      const res = await fetch('/api/clients/reset', { method: 'POST' });
      if (!res.ok) throw new Error('Reset failed');
      resetDemoPrepTimer();
      setSceneIndex(0);
      notifyPanes({ type: 'STAGE_RESET_DEMO', clientId: KELVIN_WONG_ID, timestamp: Date.now() });
      // Hard-reload iframes so Kelvin Wong starts clean at Plan v1 + Expired Risk + All Consents Shared
      if (advisorFrameRef.current) advisorFrameRef.current.src = `/advisor?embed=stage&clientId=${KELVIN_WONG_ID}&t=${Date.now()}`;
      if (clientFrameRef.current) clientFrameRef.current.src = `/client?embed=mobile&clientId=${KELVIN_WONG_ID}&t=${Date.now()}`;
      setStageNotice('Demo database reset cleanly to Kelvin Wong (Plan v1, Expired Risk Profile) + 15 HK personas.');
    } catch {
      setStageNotice('Reset failed — please check /api/clients/reset logs.');
    } finally {
      setResetting(false);
    }
  }

  return (
    <div className="min-h-screen bg-[#1B1E2B] text-white flex flex-col">
      {/* Compact Executive Top Control Bar */}
      <header className="bg-[#282B3E] border-b border-white/10 px-4 py-2.5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3">
          <div className="border-l-4 border-l-[#00A758] pl-2.5">
            <div className="text-[10px] uppercase tracking-widest text-[#06C7BA] font-bold">
              One Manulife Hong Kong · Split-Screen Executive Stage
            </div>
            <h1 className="text-sm font-bold text-white leading-tight">
              Advisor Workspace + Client Mobile Twin (Live Synchronized)
            </h1>
          </div>

          <div className="hidden xl:flex items-center gap-1.5 text-[11px]">
            <Link
              href="/advisor"
              className="px-2.5 py-1 bg-white/10 hover:bg-white/20 text-white font-medium"
            >
              Open Full /advisor ↗
            </Link>
            <Link
              href="/client"
              className="px-2.5 py-1 bg-white/10 hover:bg-white/20 text-white font-medium"
            >
              Open Full /client ↗
            </Link>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Layout Switcher */}
          <div className="inline-flex border border-white/20 text-[11px] overflow-hidden">
            {(
              [
                { id: 'split_65_35', label: '65 / 35 Stage' },
                { id: 'split_50_50', label: '50 / 50' },
                { id: 'advisor_only', label: 'Advisor' },
                { id: 'client_only', label: 'Phone' },
              ] as const
            ).map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => setLayoutMode(m.id)}
                className={`min-h-[34px] px-2.5 font-semibold cursor-pointer ${
                  layoutMode === m.id ? 'bg-[#00A758] text-white' : 'bg-[#1F2233] text-[#D7DCE6] hover:bg-white/10'
                }`}
              >
                {m.label}
              </button>
            ))}
          </div>

          <LanguageAndA11yControls compact />

          <button
            type="button"
            onClick={() => setShowStoryboardBar((v) => !v)}
            className="min-h-[36px] px-3 text-[11px] font-semibold bg-white/10 hover:bg-white/20 text-white cursor-pointer"
          >
            {showStoryboardBar ? 'Hide 12-Scene Bar' : 'Show 12-Scene Bar'}
          </button>

          <button
            type="button"
            onClick={() => setImpactModalOpen(true)}
            className="min-h-[36px] px-3 text-[11px] font-bold bg-[#00A758] hover:bg-[#008F4B] text-white cursor-pointer"
          >
            Scene 12: Impact
          </button>

          <button
            type="button"
            disabled={resetting}
            onClick={handleResetDemo}
            className="min-h-[36px] px-3 text-[11px] font-semibold border border-[#EC6453] text-[#FFB4AB] hover:bg-[#EC6453] hover:text-white cursor-pointer"
          >
            {resetting ? 'Resetting...' : 'Reset Demo'}
          </button>
        </div>
      </header>

      {/* Collapsible 12-Scene Executive Storyboard Bar */}
      {showStoryboardBar ? (
        <section
          aria-label="12-Scene Executive Demo Storyboard"
          className="bg-[#212436] border-b border-white/10 px-4 py-3 space-y-2.5"
        >
          {/* Scene Number Pills */}
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
            {ONE_MANULIFE_STORYBOARD.map((sc, idx) => {
              const active = idx === sceneIndex;
              return (
                <button
                  key={sc.sceneNumber}
                  type="button"
                  onClick={() => jumpToScene(idx)}
                  className={`shrink-0 min-h-[34px] px-2.5 py-1 text-[11px] font-semibold border transition-colors cursor-pointer ${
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

          {/* Active Scene Presenter Cue */}
          <div className="bg-[#1A1D2B] border border-white/10 border-l-4 border-l-[#06C7BA] px-3.5 py-2.5 flex flex-col lg:flex-row lg:items-center justify-between gap-3 text-xs">
            <div className="space-y-1 max-w-4xl">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-mono font-bold text-[#06C7BA]">
                  SCENE {currentScene.sceneNumber} / 12 ({currentScene.durationHint})
                </span>
                <span className="font-bold text-white">{currentScene.screensLabel}</span>
                {currentScene.blueprintPrinciples.map((p) => (
                  <span
                    key={p}
                    className="text-[10px] px-1.5 py-0.5 bg-white/10 text-[#9BF2C7] font-semibold"
                  >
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

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                disabled={sceneIndex === 0}
                onClick={() => jumpToScene(sceneIndex - 1)}
                className="min-h-[36px] px-3 bg-white/10 hover:bg-white/20 disabled:opacity-40 text-white text-xs font-semibold cursor-pointer"
              >
                ← Prev
              </button>
              <button
                type="button"
                onClick={() =>
                  sceneIndex === ONE_MANULIFE_STORYBOARD.length - 1
                    ? setImpactModalOpen(true)
                    : jumpToScene(sceneIndex + 1)
                }
                className="min-h-[36px] px-3.5 bg-[#00A758] hover:bg-[#008F4B] text-white text-xs font-bold cursor-pointer"
              >
                {sceneIndex === ONE_MANULIFE_STORYBOARD.length - 1 ? 'Open Scene 12 Close' : 'Next Scene →'}
              </button>
            </div>
          </div>

          {stageNotice ? (
            <div className="px-3 py-2 bg-[#00A758]/20 border border-[#00A758] text-xs text-[#9BF2C7]">
              {stageNotice}
            </div>
          ) : null}
        </section>
      ) : null}

      {/* Live Split-Screen Stage Workspace */}
      <main className="flex-1 p-3 sm:p-4 flex flex-col lg:flex-row gap-4 min-h-0">
        {/* Left Pane: Advisor Desktop Workspace */}
        {layoutMode !== 'client_only' ? (
          <div
            className={`flex flex-col bg-white border border-white/15 overflow-hidden ${
              layoutMode === 'advisor_only'
                ? 'w-full'
                : layoutMode === 'split_50_50'
                ? 'w-full lg:w-1/2'
                : 'w-full lg:w-[66%]'
            }`}
            style={{ minHeight: '76vh' }}
          >
            <div className="bg-[#282B3E] text-white px-3.5 py-2 flex items-center justify-between text-[11px]">
              <span className="font-bold">
                LEFT DOOR · ADVISOR WORKSPACE (DESKTOP / TABLET) — Kelvin Wong (CASE-2026-HK-0045)
              </span>
              <span className="text-[#9BF2C7] font-mono">surface: advisor</span>
            </div>
            <iframe
              ref={advisorFrameRef}
              title="One Manulife Advisor Workspace"
              src={`/advisor?embed=stage&clientId=${KELVIN_WONG_ID}`}
              className="w-full flex-1 border-0 bg-[#F5F7F8]"
              style={{ minHeight: '72vh' }}
            />
          </div>
        ) : null}

        {/* Right Pane: Client Mobile Web Twin inside Realistic Device Frame */}
        {layoutMode !== 'advisor_only' ? (
          <div
            className={`flex flex-col items-center justify-start ${
              layoutMode === 'client_only'
                ? 'w-full'
                : layoutMode === 'split_50_50'
                ? 'w-full lg:w-1/2'
                : 'w-full lg:w-[34%]'
            }`}
          >
            <div
              className="w-full max-w-[430px] flex flex-col bg-[#11131C] p-2.5 rounded-[28px] border-2 border-white/20 shadow-2xl"
              style={{ height: '78vh', minHeight: '640px' }}
            >
              {/* Phone Status Notch Bar */}
              <div className="px-4 py-1.5 flex items-center justify-between text-[10px] text-[#D7DCE6]">
                <span className="font-bold">9:41 HKT</span>
                <span className="px-3 py-0.5 bg-black rounded-full text-[9px] text-[#06C7BA] font-semibold">
                  CLIENT MOBILE TWIN
                </span>
                <span>5G · 100%</span>
              </div>

              <div className="flex-1 bg-white rounded-[20px] overflow-hidden border border-white/10">
                <iframe
                  ref={clientFrameRef}
                  title="One Manulife Client Mobile App"
                  src={`/client?embed=mobile&clientId=${KELVIN_WONG_ID}`}
                  className="w-full h-full border-0 bg-[#F5F7F8]"
                />
              </div>
            </div>
          </div>
        ) : null}
      </main>

      <Scene12ImpactModal open={impactModalOpen} onClose={() => setImpactModalOpen(false)} />
    </div>
  );
}
