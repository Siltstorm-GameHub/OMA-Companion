"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Modal } from "@/components/ui/Modal";
import { SectionHeader } from "@/components/ui/SectionHeader";
import {
  CoachAttendance, CoachAvailability, CoachGuideList, CoachHelpInbox, CoachMentees, CoachNewcomers, CoachSpecialties, CoachStatsBlock,
} from "@/components/community-jobs/CoachTools";
import { CoachRatingsReceived, TrainingForm, TrainingSessionList, type TrainingPrefill } from "@/components/community-jobs/TrainingTools";
import { stashCompose } from "../../compose";

export default function HelpPanel({ availableUntil, specialties }: { availableUntil: string | null; specialties: string[] }) {
  const [form, setForm] = useState<TrainingPrefill | null>(null);
  const [listKey, setListKey] = useState(0);
  const [menteeKey, setMenteeKey] = useState(0);
  const router = useRouter();
  const menteeAdded = () => setMenteeKey(k => k + 1);

  return (
    <div className="space-y-6">
      <section aria-label="Anfragen">
        <SectionHeader title="Anfragen an dich" />
        <Card><CoachHelpInbox /></Card>
      </section>

      <section aria-label="Trainings">
        <SectionHeader title="Trainings" extra={<Button size="sm" onClick={() => setForm({})}>Neues Training</Button>} />
        <Card className="space-y-5">
          <TrainingSessionList key={listKey} onDuplicate={setForm} />
          <CoachAttendance onMenteeAdded={menteeAdded} />
        </Card>
      </section>

      <section aria-label="So findet man dich">
        <SectionHeader title="So findet man dich" />
        <Card className="space-y-5">
          <CoachAvailability initialUntil={availableUntil} />
          <CoachSpecialties initial={specialties} />
        </Card>
      </section>

      <section aria-label="Spieler begleiten">
        <SectionHeader title="Spieler begleiten" />
        <Card className="space-y-5">
          <CoachNewcomers onMenteeAdded={menteeAdded} />
          <CoachMentees refreshKey={menteeKey} />
        </Card>
      </section>

      <section aria-label="Anleitungen">
        <SectionHeader title="Anleitungen" extra={
          <Button size="sm" variant="secondary" onClick={() => { stashCompose({ kind: "guide" }); router.push("/community-board?neu=1"); }}>Anleitung schreiben</Button>
        } />
        <Card><CoachGuideList /></Card>
      </section>

      <section aria-label="Rückmeldungen">
        <SectionHeader title="Rückmeldungen" />
        <Card className="space-y-5">
          <CoachRatingsReceived />
          <CoachStatsBlock />
        </Card>
      </section>

      <Modal open={!!form} onClose={() => setForm(null)} title="Neues Training" size="md">
        {form && <TrainingForm prefill={form} onCancel={() => setForm(null)} onDone={() => { setForm(null); setListKey(k => k + 1); }} />}
      </Modal>
    </div>
  );
}
