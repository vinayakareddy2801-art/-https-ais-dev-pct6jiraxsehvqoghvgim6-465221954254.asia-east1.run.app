import { Printer, RotateCcw } from 'lucide-react';
import type { AcuityLevel, PatientRecord } from '../types/triage';
import {
  formatClockTime,
  formatWaitMinutes,
  getAcuityMeta,
  getEffectiveAcuity,
} from '../utils/clinical';

interface ShiftSummaryProps {
  patients: PatientRecord[];
  onSelectPatient: (id: string) => void;
  onResetDemoQueue: () => Promise<void>;
}

export function ShiftSummary({
  patients,
  onSelectPatient,
  onResetDemoQueue,
}: ShiftSummaryProps) {
  const countsByLevel: Record<AcuityLevel, number> = {
    1: 0,
    2: 0,
    3: 0,
    4: 0,
    5: 0,
  };

  let transfersCount = 0;
  let activeStabilization = 0;

  for (const p of patients) {
    const level = getEffectiveAcuity(p);
    countsByLevel[level] += 1;
    if (p.assessment.referralRequired || p.status === 'Referred / Transferred') {
      transfersCount += 1;
    }
    if (p.status === 'In Stabilization') {
      activeStabilization += 1;
    }
  }

  const criticalCount = countsByLevel[1] + countsByLevel[2];

  return (
    <div className="space-y-6">
      <div className="bg-white border border-slate-200 rounded-lg p-5 sm:p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="font-display text-xl font-bold text-slate-900">
              Shift Operations & Handover Summary
            </h1>
            <p className="mt-1 text-sm text-slate-600">
              Live overview of clinic triage caseload, critical acuity load, and outgoing referrals.
            </p>
          </div>
          <div className="no-print flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-700 border border-slate-300 rounded-md hover:bg-slate-50 whitespace-nowrap cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5" aria-hidden="true" />
              Print Shift Log
            </button>
            <button
              type="button"
              onClick={onResetDemoQueue}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-700 border border-slate-300 rounded-md hover:bg-slate-50 whitespace-nowrap cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
              Reset Sample Shift
            </button>
          </div>
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
          <div className="p-4 border border-slate-200 rounded-md bg-slate-50/60">
            <div className="text-xs text-slate-600">Total Shift Caseload</div>
            <div className="mt-1 font-mono text-2xl font-bold tabular-nums text-slate-900">
              {patients.length}
            </div>
          </div>
          <div className="p-4 border border-red-200 rounded-md bg-red-50/50">
            <div className="text-xs text-red-800">Critical (Level 1–2)</div>
            <div className="mt-1 font-mono text-2xl font-bold tabular-nums text-red-700">
              {criticalCount}
            </div>
          </div>
          <div className="p-4 border border-slate-200 rounded-md bg-slate-50/60">
            <div className="text-xs text-slate-600">In Stabilization Bay</div>
            <div className="mt-1 font-mono text-2xl font-bold tabular-nums text-slate-900">
              {activeStabilization}
            </div>
          </div>
          <div className="p-4 border border-slate-200 rounded-md bg-slate-50/60">
            <div className="text-xs text-slate-600">Referral / Transfer Indicated</div>
            <div className="mt-1 font-mono text-2xl font-bold tabular-nums text-slate-900">
              {transfersCount}
            </div>
          </div>
        </div>

        <div className="pt-2">
          <h2 className="font-display text-sm font-semibold text-slate-900 mb-3">
            Acuity Breakdown
          </h2>
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
            {([1, 2, 3, 4, 5] as AcuityLevel[]).map((level) => {
              const meta = getAcuityMeta(level);
              return (
                <div
                  key={level}
                  className={`p-3 border rounded-md ${meta.surfaceClass} ${meta.borderClass}`}
                >
                  <div className={`text-xs font-semibold ${meta.textClass}`}>
                    {meta.label}
                  </div>
                  <div className="mt-1 font-mono text-lg font-bold tabular-nums text-slate-900">
                    {countsByLevel[level]}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      <div className="bg-white border border-slate-200 rounded-lg p-5 sm:p-6 space-y-4">
        <h2 className="font-display text-base font-bold text-slate-900">
          Shift Patient Ledger
        </h2>
        {patients.length === 0 ? (
          <p className="text-sm text-slate-600">No patients recorded in the current shift.</p>
        ) : (
          <div className="overflow-x-auto border border-slate-200 rounded-md">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-700">
                  <th className="py-2.5 px-3.5">MRN</th>
                  <th className="py-2.5 px-3.5">Patient</th>
                  <th className="py-2.5 px-3.5">Acuity</th>
                  <th className="py-2.5 px-3.5">Status</th>
                  <th className="py-2.5 px-3.5">Key Vitals</th>
                  <th className="py-2.5 px-3.5">Referral</th>
                  <th className="py-2.5 px-3.5 text-right">Arrived / Wait</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {patients.map((p) => {
                  const level = getEffectiveAcuity(p);
                  const meta = getAcuityMeta(level);
                  const v = p.intake.vitals;
                  return (
                    <tr
                      key={p.id}
                      onClick={() => onSelectPatient(p.id)}
                      className="hover:bg-slate-50 cursor-pointer"
                    >
                      <td className="py-3 px-3.5 font-mono text-xs tabular-nums text-slate-600 whitespace-nowrap">
                        {p.mrn}
                      </td>
                      <td className="py-3 px-3.5 font-semibold text-slate-900 whitespace-nowrap">
                        {p.intake.patientName} ({p.intake.ageValue}
                        {p.intake.ageUnit === 'months' ? 'mo' : 'y'})
                      </td>
                      <td className={`py-3 px-3.5 text-xs font-semibold whitespace-nowrap ${meta.textClass}`}>
                        {meta.shortLabel}
                      </td>
                      <td className="py-3 px-3.5 text-xs text-slate-700 whitespace-nowrap">
                        {p.status}
                      </td>
                      <td className="py-3 px-3.5 font-mono text-xs tabular-nums text-slate-600 whitespace-nowrap">
                        SpO2 {v.spo2Percent ?? '--'}% · BP {v.systolicBp ?? '--'}/
                        {v.diastolicBp ?? '--'} · T {v.temperatureC ?? '--'}°C
                      </td>
                      <td className="py-3 px-3.5 text-xs text-slate-700 whitespace-nowrap">
                        {p.assessment.referralUrgency}
                      </td>
                      <td className="py-3 px-3.5 font-mono text-xs tabular-nums text-slate-600 text-right whitespace-nowrap">
                        {formatClockTime(p.arrivedAt)} ({formatWaitMinutes(p.arrivedAt)})
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
