"use client";
// Die Werkstatt füllt wie das Spiel den ganzen Bildschirm und läuft nur im Browser

import dynamic from "next/dynamic";

const Loading = () => <div className="grid h-dvh place-items-center text-muted">Werkstatt wird geladen …</div>;
export const WorkshopList = dynamic(() => import("./CampaignList"), { ssr: false, loading: Loading });
export const WorkshopEditor = dynamic(() => import("./CampaignEditor"), { ssr: false, loading: Loading });
export const WorkshopHeroes = dynamic(() => import("./HeroTextEditor"), { ssr: false, loading: Loading });
