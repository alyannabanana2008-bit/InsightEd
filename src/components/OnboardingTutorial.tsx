import React, { useCallback, useEffect, useLayoutEffect, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Compass,
  HelpCircle,
  Play,
  RotateCcw,
  X,
} from 'lucide-react';
import {
  FEATURE_ORDER,
  FEATURE_TUTORIALS,
  type FeatureTutorialId,
} from '../config/tutorialSteps';

export type TutorialMode = 'closed' | 'feature_intro' | 'feature_tour' | 'help_menu';

interface RectBox {
  top: number;
  left: number;
  width: number;
  height: number;
}

interface OnboardingTutorialProps {
  activeFeatureId: FeatureTutorialId;
  mode: TutorialMode;
  completedMap: Partial<Record<FeatureTutorialId, 'completed' | 'skipped'>>;
  onSetMode: (mode: TutorialMode) => void;
  onCompleteOrSkip: (
    featureId: FeatureTutorialId,
    status: 'completed' | 'skipped'
  ) => void;
  onEnsureSidebarForMobile: (open: boolean) => void;
  onLaunchFeatureTutorial: (featureId: FeatureTutorialId, startMode: 'feature_intro' | 'feature_tour') => void;
}

export const OnboardingTutorial: React.FC<OnboardingTutorialProps> = ({
  activeFeatureId,
  mode,
  completedMap,
  onSetMode,
  onCompleteOrSkip,
  onEnsureSidebarForMobile,
  onLaunchFeatureTutorial,
}) => {
  const [stepIndex, setStepIndex] = useState(0);
  const [targetRect, setTargetRect] = useState<RectBox | null>(null);
  const [viewport, setViewport] = useState({
    w: typeof window !== 'undefined' ? window.innerWidth : 1280,
    h: typeof window !== 'undefined' ? window.innerHeight : 800,
  });

  const feature = FEATURE_TUTORIALS[activeFeatureId] || FEATURE_TUTORIALS.dashboard;
  const steps = feature.steps;
  const safeStepIdx = Math.min(stepIndex, Math.max(steps.length - 1, 0));
  const activeStep = steps[safeStepIdx];

  // Reset step index when switching feature or opening tour
  useEffect(() => {
    setStepIndex(0);
  }, [activeFeatureId, mode]);

  const measureTarget = useCallback(() => {
    setViewport({ w: window.innerWidth, h: window.innerHeight });
    if (mode !== 'feature_tour' || !activeStep) return;

    const el = document.querySelector(activeStep.targetSelector) as HTMLElement | null;
    if (!el) {
      setTargetRect(null);
      return;
    }

    const rect = el.getBoundingClientRect();
    if (rect.width === 0 && rect.height === 0) {
      setTargetRect(null);
      return;
    }

    setTargetRect({
      top: rect.top,
      left: rect.left,
      width: rect.width,
      height: rect.height,
    });
  }, [mode, activeStep]);

  useEffect(() => {
    if (mode !== 'feature_tour' || !activeStep) return;
    if (activeStep.needsSidebarOnMobile && window.innerWidth < 1024) {
      onEnsureSidebarForMobile(true);
    } else if (!activeStep.needsSidebarOnMobile) {
      onEnsureSidebarForMobile(false);
    }

    const timer = window.setTimeout(() => {
      const el = document.querySelector(activeStep.targetSelector) as HTMLElement | null;
      if (el) {
        el.scrollIntoView({ behavior: 'smooth', block: 'center', inline: 'nearest' });
      }
      window.setTimeout(measureTarget, 220);
    }, 80);

    return () => window.clearTimeout(timer);
  }, [mode, safeStepIdx, activeStep, onEnsureSidebarForMobile, measureTarget]);

  useLayoutEffect(() => {
    if (mode !== 'feature_tour') return;
    measureTarget();
    window.addEventListener('resize', measureTarget);
    window.addEventListener('scroll', measureTarget, true);
    return () => {
      window.removeEventListener('resize', measureTarget);
      window.removeEventListener('scroll', measureTarget, true);
    };
  }, [mode, measureTarget]);

  // Keyboard navigation
  useEffect(() => {
    if (mode === 'closed') return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (mode === 'help_menu') {
          onSetMode('closed');
        } else {
          onCompleteOrSkip(activeFeatureId, 'skipped');
        }
      } else if (mode === 'feature_tour') {
        if (e.key === 'ArrowRight') {
          if (safeStepIdx < steps.length - 1) {
            setStepIndex((i) => i + 1);
          } else {
            onCompleteOrSkip(activeFeatureId, 'completed');
          }
        } else if (e.key === 'ArrowLeft' && safeStepIdx > 0) {
          setStepIndex((i) => i - 1);
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [mode, safeStepIdx, steps.length, activeFeatureId, onCompleteOrSkip, onSetMode]);

  const computeTooltipStyle = (): React.CSSProperties => {
    const tooltipW = Math.min(360, viewport.w - 32);
    const estTooltipH = 235;
    const pad = 16;

    if (!targetRect || viewport.w < 640) {
      return {
        width: tooltipW,
        left: Math.max(pad, (viewport.w - tooltipW) / 2),
        bottom: pad,
      };
    }

    const gap = 14;
    let top = targetRect.top + targetRect.height + gap;
    let left = targetRect.left;

    if (activeStep?.preferredPlacement === 'right') {
      const rightSpace = viewport.w - (targetRect.left + targetRect.width);
      if (rightSpace >= tooltipW + gap + pad) {
        left = targetRect.left + targetRect.width + gap;
        top = Math.max(pad, Math.min(targetRect.top, viewport.h - estTooltipH - pad));
      } else {
        top = targetRect.top + targetRect.height + gap;
      }
    } else if (activeStep?.preferredPlacement === 'left') {
      const leftSpace = targetRect.left;
      if (leftSpace >= tooltipW + gap + pad) {
        left = targetRect.left - tooltipW - gap;
        top = Math.max(pad, Math.min(targetRect.top, viewport.h - estTooltipH - pad));
      }
    } else if (activeStep?.preferredPlacement === 'top') {
      if (targetRect.top >= estTooltipH + gap + pad) {
        top = targetRect.top - estTooltipH - gap;
      }
    } else if (activeStep?.preferredPlacement === 'bottom') {
      const spaceBelow = viewport.h - (targetRect.top + targetRect.height);
      if (spaceBelow < estTooltipH + gap + pad && targetRect.top > estTooltipH + gap + pad) {
        top = targetRect.top - estTooltipH - gap;
      }
    }

    left = Math.max(pad, Math.min(left, viewport.w - tooltipW - pad));
    top = Math.max(pad, Math.min(top, viewport.h - estTooltipH - pad));

    return { width: tooltipW, top, left };
  };

  return (
    <>
      {/* 1. Persistent Floating "How to Use" Button (bottom-right, always accessible) */}
      {mode === 'closed' && (
        <button
          type="button"
          onClick={() => onSetMode('help_menu')}
          aria-label={`How to use ${feature.shortLabel}`}
          className="no-print fixed bottom-5 right-5 z-[55] inline-flex items-center gap-2 rounded-full border border-slate-800 bg-slate-900 px-4 py-2.5 text-xs font-semibold text-white shadow-lg transition-all duration-150 hover:border-blue-600 hover:bg-blue-600 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 sm:bottom-6 sm:right-6 whitespace-nowrap shrink-0"
        >
          <HelpCircle className="h-4 w-4 shrink-0" />
          <span>How to Use</span>
        </button>
      )}

      {/* 2. Per-Feature First-Time Intro Card */}
      {mode === 'feature_intro' && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="feature-intro-title"
          className="no-print fixed inset-0 z-[60] flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-[2px]"
        >
          <div className="w-full max-w-xl rounded-2xl border border-slate-200 bg-white shadow-2xl">
            <div className="flex items-start justify-between border-b border-slate-200 px-6 py-5">
              <div>
                <p className="font-mono text-xs font-semibold text-blue-600">
                  Section Guide · {feature.shortLabel}
                </p>
                <h2
                  id="feature-intro-title"
                  className="mt-1 text-xl font-bold tracking-tight text-slate-900"
                >
                  {feature.title}
                </h2>
                <p className="mt-1.5 text-sm leading-relaxed text-slate-600">
                  {feature.purpose}
                </p>
              </div>
              <button
                type="button"
                onClick={() => onCompleteOrSkip(activeFeatureId, 'skipped')}
                aria-label="Skip feature tutorial"
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="space-y-4 p-6">
              <div>
                <h3 className="text-xs font-semibold text-slate-900">
                  What You Can Do Here
                </h3>
                <ul className="mt-2 space-y-1.5 text-xs leading-relaxed text-slate-600">
                  {feature.capabilities.map((cap, idx) => (
                    <li key={idx} className="flex items-start gap-2">
                      <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-blue-600" />
                      <span>{cap}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
                <h3 className="text-xs font-semibold text-slate-900">Basic Workflow</h3>
                <ol className="mt-2 space-y-1.5 text-xs text-slate-700">
                  {feature.basicSteps.map((stepText, idx) => (
                    <li key={idx} className="flex items-start gap-2">
                      <span className="font-mono font-semibold text-blue-600">
                        {idx + 1}.
                      </span>
                      <span>{stepText}</span>
                    </li>
                  ))}
                </ol>
              </div>

              <div className="flex flex-col-reverse items-stretch justify-between gap-3 border-t border-slate-200 pt-4 sm:flex-row sm:items-center">
                <button
                  type="button"
                  onClick={() => onCompleteOrSkip(activeFeatureId, 'skipped')}
                  className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-xs font-medium text-slate-600 hover:bg-slate-50 hover:text-slate-900"
                >
                  Skip
                </button>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => onCompleteOrSkip(activeFeatureId, 'completed')}
                    className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
                  >
                    Got It
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setStepIndex(0);
                      onSetMode('feature_tour');
                    }}
                    className="inline-flex flex-1 items-center justify-center gap-2 rounded-lg bg-blue-600 px-5 py-2 text-xs font-semibold text-white hover:bg-blue-700 sm:flex-initial"
                  >
                    <Play className="h-3.5 w-3.5" />
                    Show Controls ({steps.length} steps)
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 3. Per-Feature Step-by-Step Spotlight Tour */}
      {mode === 'feature_tour' && activeStep && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`${feature.shortLabel} step-by-step tutorial`}
          className="no-print fixed inset-0 z-[60]"
        >
          {targetRect ? (
            <div
              className="pointer-events-none fixed rounded-xl transition-all duration-200"
              style={{
                top: Math.max(0, targetRect.top - 6),
                left: Math.max(0, targetRect.left - 6),
                width: targetRect.width + 12,
                height: targetRect.height + 12,
                boxShadow: '0 0 0 9999px rgba(15, 23, 42, 0.54)',
                border: '2px solid #2563EB',
              }}
            />
          ) : (
            <div className="fixed inset-0 bg-slate-900/55" />
          )}

          <div
            className="fixed inset-0"
            onClick={(e) => e.stopPropagation()}
            aria-hidden="true"
          />

          <div
            style={computeTooltipStyle()}
            className="fixed z-10 rounded-xl border border-slate-200 bg-white p-5 shadow-2xl transition-all duration-200"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="font-mono text-xs font-semibold text-blue-600 tabular-nums">
                {feature.shortLabel} · Step {safeStepIdx + 1} of {steps.length}
              </span>
              <button
                type="button"
                onClick={() => onCompleteOrSkip(activeFeatureId, 'skipped')}
                className="text-xs font-medium text-slate-500 hover:text-slate-900"
              >
                Skip
              </button>
            </div>

            <h3 className="mt-2 text-base font-bold text-slate-900">{activeStep.title}</h3>
            <p className="mt-1.5 text-sm leading-relaxed text-slate-600">
              {activeStep.description}
            </p>

            <div className="mt-4 flex items-center gap-1.5">
              {steps.map((st, idx) => (
                <button
                  key={st.id}
                  type="button"
                  aria-label={`Step ${idx + 1}: ${st.title}`}
                  onClick={() => setStepIndex(idx)}
                  className={`h-1.5 rounded-full transition-all ${
                    idx === safeStepIdx
                      ? 'w-5 bg-blue-600'
                      : idx < safeStepIdx
                        ? 'w-2 bg-blue-200'
                        : 'w-2 bg-slate-200'
                  }`}
                />
              ))}
            </div>

            <div className="mt-5 flex items-center justify-between gap-2 border-t border-slate-100 pt-4">
              <button
                type="button"
                onClick={() => {
                  if (safeStepIdx > 0) {
                    setStepIndex((i) => i - 1);
                  } else {
                    onSetMode('feature_intro');
                  }
                }}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                Back
              </button>
              <button
                type="button"
                onClick={() => {
                  if (safeStepIdx < steps.length - 1) {
                    setStepIndex((i) => i + 1);
                  } else {
                    onCompleteOrSkip(activeFeatureId, 'completed');
                  }
                }}
                className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-4 py-1.5 text-xs font-semibold text-white hover:bg-blue-700"
              >
                <span>{safeStepIdx === steps.length - 1 ? 'Finish' : 'Next'}</span>
                {safeStepIdx < steps.length - 1 && <ArrowRight className="h-3.5 w-3.5" />}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 4. Floating "How to Use" Contextual Help Menu & All-Features Replay Launcher */}
      {mode === 'help_menu' && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="how-to-use-heading"
          className="no-print fixed inset-0 z-[60] flex items-end justify-end bg-slate-900/35 p-4 sm:p-6"
          onClick={() => onSetMode('closed')}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="flex max-h-[85vh] w-full max-w-md flex-col rounded-2xl border border-slate-200 bg-white shadow-2xl"
          >
            <div className="flex items-start justify-between border-b border-slate-200 px-5 py-4">
              <div className="flex items-center gap-2.5">
                <Compass className="h-5 w-5 text-blue-600 shrink-0" />
                <div>
                  <p className="font-mono text-[11px] font-medium text-blue-600">
                    Current Section Help
                  </p>
                  <h2 id="how-to-use-heading" className="text-base font-bold text-slate-900">
                    {feature.title}
                  </h2>
                </div>
              </div>
              <button
                type="button"
                onClick={() => onSetMode('closed')}
                aria-label="Close help menu"
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="flex-1 space-y-4 overflow-y-auto p-5">
              <p className="text-xs leading-relaxed text-slate-600">{feature.purpose}</p>

              <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5">
                <p className="text-xs font-semibold text-slate-900">Basic Steps</p>
                <ol className="mt-2 space-y-1.5 text-xs text-slate-700">
                  {feature.basicSteps.map((st, idx) => (
                    <li key={idx} className="flex items-start gap-2">
                      <span className="font-mono font-semibold text-blue-600">
                        {idx + 1}.
                      </span>
                      <span>{st}</span>
                    </li>
                  ))}
                </ol>
              </div>

              <div className="flex flex-col gap-2 sm:flex-row">
                <button
                  type="button"
                  onClick={() => {
                    setStepIndex(0);
                    onSetMode('feature_tour');
                  }}
                  className="inline-flex flex-1 items-center justify-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  Replay {feature.shortLabel} Tour
                </button>
                <button
                  type="button"
                  onClick={() => onSetMode('feature_intro')}
                  className="inline-flex items-center justify-center rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
                >
                  Overview
                </button>
              </div>

              <div className="border-t border-slate-200 pt-4">
                <p className="text-xs font-semibold text-slate-900">All Feature Tutorials</p>
                <p className="mt-0.5 text-[11px] text-slate-500">
                  Jump directly to any section and replay its guided walkthrough.
                </p>
                <div className="mt-2.5 grid grid-cols-2 gap-2">
                  {FEATURE_ORDER.map((fid) => {
                    const item = FEATURE_TUTORIALS[fid];
                    const status = completedMap[fid];
                    const isCurrent = fid === activeFeatureId;
                    return (
                      <button
                        key={fid}
                        type="button"
                        onClick={() => onLaunchFeatureTutorial(fid, 'feature_intro')}
                        className={`flex items-center justify-between gap-2 rounded-lg border px-3 py-2 text-left text-xs transition-colors ${
                          isCurrent
                            ? 'border-blue-600 bg-blue-50/70 font-semibold text-blue-700'
                            : 'border-slate-200 bg-white font-medium text-slate-700 hover:bg-slate-50'
                        }`}
                      >
                        <span className="truncate">{item.shortLabel}</span>
                        {status === 'completed' && (
                          <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-600" />
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
