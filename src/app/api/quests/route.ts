import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/roles";
import { rerollOpenWeekQuests } from "@/lib/quests";

/** Team: Wochenquests neu auslosen, die noch niemand geschafft hat */
export async function POST() {
  const me = await getSessionUser();
  if (me?.role !== "admin" && me?.role !== "moderator") {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  return NextResponse.json(await rerollOpenWeekQuests());
}
