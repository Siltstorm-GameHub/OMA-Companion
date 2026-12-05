"use client";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { ChevronRight, Download, Share, X, Menu } from "@/components/icons";

interface BeforeInstallPromptEvent extends Event {
  prompt(): Promise<void>;
  readonly userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

function isIosSafari() {
  const ua = navigator.userAgent;
  return /iphone|ipad|ipod/i.test(ua) && /safari/i.test(ua) && !/crios|fxios|opios|mercury/i.test(ua);
}

function isMobileBrowser() {
  return /android|iphone|ipad|ipod|mobile/i.test(navigator.userAgent);
}

type Mode = "none" | "native" | "ios" | "manual";

const HINT_HEIGHT_ESTIMATE = 220; // ungefähre Höhe des Popups inkl. Steps

function HintPortal({
  btnRef,
  onClose,
  children,
}: {
  btnRef: React.RefObject<HTMLButtonElement | null>;
  onClose: () => void;
  children: React.ReactNode;
}) {
  const [pos, setPos] = useState<{ top?: number; bottom?: number; right: number; placement: "above" | "below" }>({
    right: 0,
    placement: "above",
  });

  useEffect(() => {
    if (btnRef.current) {
      const r = btnRef.current.getBoundingClientRect();
      const spaceAbove = r.top;
      const spaceBelow = window.innerHeight - r.bottom;
      // Nur nach unten öffnen, wenn oben nicht genug Platz ist, aber unten mehr
      const placement: "above" | "below" =
        spaceAbove < HINT_HEIGHT_ESTIMATE && spaceBelow > spaceAbove ? "below" : "above";

      setPos({
        right: window.innerWidth - r.right,
        placement,
        ...(placement === "above"
          ? { bottom: window.innerHeight - r.top + 8 }
          : { top: r.bottom + 8 }),
      });
    }

    const handler = (e: PointerEvent) => {
      if (btnRef.current && !btnRef.current.contains(e.target as Node)) {
        onClose();
      }
    };
    document.addEventListener("pointerdown", handler);
    return () => document.removeEventListener("pointerdown", handler);
  }, [btnRef, onClose]);

  const isAbove = pos.placement === "above";

  return createPortal(
    <div
      style={{
        position: "fixed",
        top: pos.top,
        bottom: pos.bottom,
        right: pos.right,
        maxHeight: "calc(100vh - 16px)",
        overflowY: "auto",
        zIndex: 99999,
        width: 272,
        background: "rgba(4,10,9,0.97)",
        border: "1px solid color-mix(in srgb, var(--color-primary) 20%, transparent)",
        borderRadius: "0.75rem",
        padding: "1rem",
        boxShadow: "0 8px 32px rgba(0,0,0,0.7)",
      }}
    >
      {children}
      {/* Pfeil zeigt Richtung Knopf */}
      <div
        style={{
          position: "absolute",
          ...(isAbove ? { bottom: -6 } : { top: -6 }),
          right: 16,
          width: 12,
          height: 12,
          transform: "rotate(45deg)",
          background: "rgba(4,10,9,0.97)",
          ...(isAbove
            ? { borderRight: "1px solid color-mix(in srgb, var(--color-primary) 20%, transparent)", borderBottom: "1px solid color-mix(in srgb, var(--color-primary) 20%, transparent)" }
            : { borderLeft: "1px solid color-mix(in srgb, var(--color-primary) 20%, transparent)", borderTop: "1px solid color-mix(in srgb, var(--color-primary) 20%, transparent)" }),
        }}
      />
    </div>,
    document.body,
  );
}

/**
 * "App installieren" — erscheint nur, solange die App noch nicht installiert ist: im Handy-Browser immer
 * (sonst mit Anleitung), am Desktop nur, wenn der Browser die Installation selbst anbietet (Chrome/Edge).
 * variant "menu": schmale Zeile · "tile": Kachel wie auf der Community-Seite · "icon": kleines Symbol (Seitenleiste).
 */
export default function PwaInstallButton({ variant = "menu" }: { variant?: "menu" | "tile" | "icon" }) {
  const [mode, setMode]         = useState<Mode>("none");
  const [prompt, setPrompt]     = useState<BeforeInstallPromptEvent | null>(null);
  const [showHint, setShowHint] = useState(false);
  const btnRef                  = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const standalone =
      window.matchMedia("(display-mode: standalone)").matches ||
      (navigator as Navigator & { standalone?: boolean }).standalone === true;
    if (standalone) return;
    if (isIosSafari()) { setMode("ios"); return; }
    // Handy: Anleitung als Rückfall · Desktop: nur, wenn der Browser die Installation anbietet
    if (isMobileBrowser()) setMode("manual");

    const handler = (e: Event) => {
      e.preventDefault();
      setPrompt(e as BeforeInstallPromptEvent);
      setMode("native");
    };
    const installed = () => { setMode("none"); setPrompt(null); };
    window.addEventListener("beforeinstallprompt", handler);
    window.addEventListener("appinstalled", installed);
    return () => {
      window.removeEventListener("beforeinstallprompt", handler);
      window.removeEventListener("appinstalled", installed);
    };
  }, []);

  async function install() {
    if (!prompt) return;
    await prompt.prompt();
    const { outcome } = await prompt.userChoice;
    if (outcome === "accepted") { setMode("none"); setShowHint(false); }
  }

  const steps = {
    ios: [
      <>Tippe auf das <Share className="inline w-3 h-3 text-primary mx-0.5" /><strong className="text-white">Teilen</strong>-Symbol unten in Safari</>,
      <>Wähle <strong className="text-white">„Zum Home-Bildschirm"</strong></>,
      <>Tippe oben rechts auf <strong className="text-white">„Hinzufügen"</strong></>,
    ],
    manual: [
      <><Menu className="inline w-3 h-3 text-primary mr-0.5" />Tippe auf das <strong className="text-white">Menü (⋮)</strong> oben rechts im Browser</>,
      <>Wähle <strong className="text-white">„App installieren"</strong> oder <strong className="text-white">„Zum Startbildschirm"</strong></>,
      <>Tippe auf <strong className="text-white">„Installieren"</strong></>,
    ],
  };

  if (mode === "none") return null;

  function trigger(onClick: () => void) {
    if (variant === "icon") {
      return (
        <button ref={btnRef} type="button" onClick={onClick} title="App installieren" aria-label="App installieren"
          className="grid size-9 place-items-center rounded-control text-subtle transition-colors hover:bg-surface-2 hover:text-primary-fg">
          <Download className="size-[1.125rem]" aria-hidden />
        </button>
      );
    }
    if (variant === "tile") {
      return (
        <button ref={btnRef} type="button" onClick={onClick}
          className="card-hover flex min-h-20 w-full items-center gap-3.5 rounded-card border border-line bg-surface p-4 text-left">
          <span className="grid size-11 shrink-0 place-items-center rounded-control bg-primary-soft text-primary-fg">
            <Download className="size-5" aria-hidden />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block font-bold text-fg">App installieren</span>
            <span className="block text-xs leading-snug text-muted">OMA auf den Startbildschirm legen — startet wie eine echte App</span>
          </span>
          <ChevronRight className="size-4 shrink-0 text-subtle" aria-hidden />
        </button>
      );
    }
    return (
      <button
        ref={btnRef}
        onClick={onClick}
        className="flex items-center gap-2 px-3 py-2 rounded-lg text-xs text-primary hover:text-primary-fg hover:bg-primary/8 transition-colors w-full"
      >
        <Download style={{ width: 13, height: 13 }} />
        App installieren
      </button>
    );
  }

  if (mode === "native") {
    return trigger(install);
  }

  const stepList = mode === "ios" ? steps.ios : steps.manual;

  return (
    <>
      {trigger(() => setShowHint(v => !v))}

      {showHint && (
        <HintPortal btnRef={btnRef} onClose={() => setShowHint(false)}>
          <div className="flex items-center justify-between mb-3">
            <p className="text-xs font-semibold text-white">App zum Home-Bildschirm</p>
            <button onClick={() => setShowHint(false)} className="text-gray-600 hover:text-gray-400 transition-colors">
              <X style={{ width: 13, height: 13 }} />
            </button>
          </div>
          <ol className="space-y-2.5">
            {stepList.map((step, i) => (
              <li key={i} className="flex items-start gap-2.5 text-xs text-gray-400">
                <span className="w-4 h-4 rounded-full bg-primary/20 text-primary text-[10px] font-bold flex items-center justify-center shrink-0 mt-0.5">
                  {i + 1}
                </span>
                <span>{step}</span>
              </li>
            ))}
          </ol>
        </HintPortal>
      )}
    </>
  );
}
