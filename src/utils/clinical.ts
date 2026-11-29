import type { AcuityLevel, PatientRecord } from '../types/triage';

export function getEffectiveAcuity(patient: PatientRecord): AcuityLevel {
  return patient.clinicianOverrideLevel ?? patient.assessment.acuityLevel;
}

export function getAcuityMeta(level: AcuityLevel): {
  label: string;
  shortLabel: string;
  textClass: string;
  surfaceClass: string;
  borderClass: string;
} {
  switch (level) {
    case 1:
      return {
        label: 'Level 1 · Immediate',
        shortLabel: 'L1 Immediate',
        textClass: 'text-red-700',
        surfaceClass: 'bg-red-50',
        borderClass: 'border-red-200',
      };
    case 2:
      return {
        label: 'Level 2 · Emergent',
        shortLabel: 'L2 Emergent',
        textClass: 'text-orange-700',
        surfaceClass: 'bg-orange-50',
        borderClass: 'border-orange-200',
      };
    case 3:
      return {
        label: 'Level 3 · Urgent',
        shortLabel: 'L3 Urgent',
        textClass: 'text-amber-700',
        surfaceClass: 'bg-amber-50',
        borderClass: 'border-amber-200',
      };
    case 4:
      return {
        label: 'Level 4 · Less Urgent',
        shortLabel: 'L4 Less Urgent',
        textClass: 'text-teal-700',
        surfaceClass: 'bg-teal-50',
        borderClass: 'border-teal-200',
      };
    case 5:
      return {
        label: 'Level 5 · Non-Urgent',
        shortLabel: 'L5 Non-Urgent',
        textClass: 'text-slate-600',
        surfaceClass: 'bg-slate-100',
        borderClass: 'border-slate-200',
      };
  }
}

export function formatWaitMinutes(arrivedAtIso: string): string {
  const diffMs = Math.max(0, Date.now() - new Date(arrivedAtIso).getTime());
  const mins = Math.floor(diffMs / 60_000);
  if (mins < 60) return `${mins}m`;
  const hrs = Math.floor(mins / 60);
  const rem = mins % 60;
  return `${hrs}h ${rem}m`;
}

export function formatClockTime(iso: string): string {
  try {
    return new Date(iso).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  } catch {
    return '--:--';
  }
}
