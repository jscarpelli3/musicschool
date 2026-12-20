"use client";

import { useEffect, useState } from "react";
import { MdAddToHomeScreen, MdCheckCircle, MdClose, MdIosShare } from "react-icons/md";

type InstallChoice = { outcome: "accepted" | "dismissed"; platform: string };
type InstallEvent = Event & { prompt: () => Promise<void>; userChoice: Promise<InstallChoice> };
const DISMISSED_KEY = "common-time:pwa-install-dismissed";
const THIRTY_DAYS = 30 * 24 * 60 * 60 * 1000;

function useInstallOffer() {
  const [event, setEvent] = useState<InstallEvent | null>(null);
  const [ios, setIos] = useState(false);
  const [standalone, setStandalone] = useState(false);

  useEffect(() => {
    const installedMode = window.matchMedia("(display-mode: standalone)").matches
      || (navigator as Navigator & { standalone?: boolean }).standalone === true;
    queueMicrotask(() => {
      setStandalone(installedMode);
      setIos(/iPad|iPhone|iPod/.test(navigator.userAgent));
    });
    if (installedMode) return;

    const before = (incoming: Event) => {
      incoming.preventDefault();
      setEvent(incoming as InstallEvent);
    };
    const installed = () => {
      setStandalone(true);
      setEvent(null);
      localStorage.removeItem(DISMISSED_KEY);
    };
    window.addEventListener("beforeinstallprompt", before);
    window.addEventListener("appinstalled", installed);
    return () => {
      window.removeEventListener("beforeinstallprompt", before);
      window.removeEventListener("appinstalled", installed);
    };
  }, []);

  async function install() {
    if (!event) return false;
    await event.prompt();
    const choice = await event.userChoice;
    setEvent(null);
    return choice.outcome === "accepted";
  }

  return { event, ios, standalone, install };
}

export function InviteInstallCard() {
  const { event, ios, standalone, install } = useInstallOffer();
  const [message, setMessage] = useState("");

  if (standalone) return <div className="mt-6 w-full rounded-control border border-brand/30 bg-brand/10 p-4 text-left"><p className="flex items-center gap-2 text-sm font-medium text-brand"><MdCheckCircle aria-hidden className="text-xl" />Common Time is installed on this device.</p></div>;

  return <section className="mt-6 w-full rounded-control border border-line bg-surface/75 p-4 text-left" aria-labelledby="teacher-install-title">
    <div className="flex gap-3"><MdAddToHomeScreen aria-hidden className="mt-0.5 shrink-0 text-2xl text-brand" /><div><h2 id="teacher-install-title" className="font-medium">Install Common Time on this device</h2><p className="mt-1 text-xs leading-5 text-muted">Optional, but useful for opening your schedule from the home screen and receiving teacher notifications later.</p></div></div>
    {ios ? <div className="mt-4 rounded-control bg-canvas p-3 text-xs leading-5"><p className="flex items-center gap-2 font-medium"><MdIosShare aria-hidden className="text-lg" />On iPhone or iPad</p><p className="mt-1 text-muted">Tap Share, then choose <strong className="text-ink">Add to Home Screen</strong>.</p></div> : event ? <button type="button" onClick={async () => { const installed = await install(); setMessage(installed ? "Common Time was installed." : "Installation was not completed. You can try again from your browser menu."); }} className="mt-4 w-full rounded-control bg-ink px-4 py-2.5 text-sm text-canvas">Install Common Time</button> : <p className="mt-4 text-xs leading-5 text-muted">If an Install button does not appear, open your browser menu and choose <strong className="text-ink">Install app</strong> or <strong className="text-ink">Add to Home screen</strong>.</p>}
    {message ? <p className="mt-3 text-xs text-muted" role="status">{message}</p> : null}
  </section>;
}

export function InstallPrompt() {
  const { event, ios, standalone, install } = useInstallOffer();
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    if (standalone) return;
    const dismissed = Number(localStorage.getItem(DISMISSED_KEY) ?? 0);
    if (dismissed && Date.now() - dismissed < THIRTY_DAYS) return;
    if (!event && !ios) return;
    const timer = window.setTimeout(() => setVisible(true), 1200);
    return () => window.clearTimeout(timer);
  }, [event, ios, standalone]);

  function dismiss() {
    localStorage.setItem(DISMISSED_KEY, String(Date.now()));
    setVisible(false);
  }

  if (!visible || standalone || (!event && !ios)) return null;
  return <aside role="dialog" aria-label="Install Common Time" className="fixed inset-x-4 bottom-4 z-[90] mx-auto max-w-xl rounded-card border border-brand/35 bg-surface p-5 shadow-2xl sm:bottom-6">
    <button type="button" onClick={dismiss} aria-label="Dismiss installation prompt" className="absolute right-3 top-3 grid size-9 place-items-center rounded-full text-muted hover:bg-canvas"><MdClose aria-hidden /></button>
    <div className="flex gap-4 pr-8"><span className="grid size-12 shrink-0 place-items-center rounded-card bg-brand/10 text-2xl text-brand"><MdAddToHomeScreen aria-hidden /></span><div><h2 className="font-display text-2xl">Put Common Time on this device</h2><p className="mt-2 text-sm leading-6 text-muted">Open it from your home screen or app launcher in its own window, just like an app.</p></div></div>
    {ios ? <div className="mt-5 rounded-control bg-canvas p-4 text-sm leading-6"><p className="flex items-center gap-2 font-medium"><MdIosShare aria-hidden className="text-xl" />On iPhone or iPad</p><p className="mt-1 text-muted">Tap Share, then choose <strong className="text-ink">Add to Home Screen</strong>.</p></div> : <div className="mt-5 flex flex-wrap items-center gap-4"><button type="button" onClick={async () => { if (await install()) setVisible(false); else dismiss(); }} className="rounded-control bg-ink px-4 py-2.5 text-sm text-canvas">Install Common Time</button><button type="button" onClick={dismiss} className="text-sm text-muted">Not now</button></div>}
  </aside>;
}
