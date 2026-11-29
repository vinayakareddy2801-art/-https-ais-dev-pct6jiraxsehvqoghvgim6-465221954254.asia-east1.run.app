import {
  AlertTriangle,
  Check,
  Copy,
  Loader2,
  Printer,
  Send,
  Trash2,
} from 'lucide-react';
import { useState, type FormEvent } from 'react';
import type {
  AcuityLevel,
  PatientRecord,
  PatientStatus,
} from '../types/triage';
import {
  formatClockTime,
  formatWaitMinutes,
  getAcuityMeta,
  getEffectiveAcuity,
} from '../utils/clinical';

interface PatientChartProps {
  patient: PatientRecord;
  onUpdatePatient: (
    id: string,
    patch: {
      status?: PatientStatus;
      clinicianOverrideLevel?: AcuityLevel | null;
      clinicianNote?: string;
    }
  ) => Promise<void>;
  onAskFollowUp: (patientId: string, question: string) => Promise<void>;
  onRemovePatient: (id: string) => Promise<void>;
}

const STATUS_OPTIONS: PatientStatus[] = [
  'Waiting',
  'In Stabilization',
  'Referred / Transferred',
  'Discharged',
];

export function PatientChart({
  patient,
  onUpdatePatient,
  onAskFollowUp,
  onRemovePatient,
}: PatientChartProps) {
  const [question, setQuestion] = useState('');
  const [isAsking, setIsAsking] = useState(false);
  const [followUpError, setFollowUpError] = useState<string | null>(null);
  const [copiedSbar, setCopiedSbar] = useState(false);
  const [noteDraft, setNoteDraft] = useState(patient.clinicianNote ?? '');
  const [savingNote, setSavingNote] = useState(false);

  const effectiveLevel = getEffectiveAcuity(patient);
  const acuityMeta = getAcuityMeta(effectiveLevel);
  const { intake, assessment } = patient;
  const v = intake.vitals;

  const handleFollowUpSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!question.trim() || isAsking) return;
    setIsAsking(true);
    setFollowUpError(null);
    try {
      await onAskFollowUp(patient.id, question.trim());
      setQuestion('');
    } catch (err) {
      setFollowUpError(
        err instanceof Error ? err.message : 'Unable to send clinical question.'
      );
    } finally {
      setIsAsking(false);
    }
  };

  const handleQuickQuestion = async (promptText: string) => {
    if (isAsking) return;
    setIsAsking(true);
    setFollowUpError(null);
    try {
      await onAskFollowUp(patient.id, promptText);
    } catch (err) {
      setFollowUpError(
        err instanceof Error ? err.message : 'Unable to send clinical question.'
      );
    } finally {
      setIsAsking(false);
    }
  };

  const copySbarToClipboard = async () => {
    const sbarText = [
      `FIELDCARE RURAL CLINIC — SBAR REFERRAL HANDOVER`,
      `Patient: ${intake.patientName} (${intake.ageValue} ${intake.ageUnit}, ${intake.sex}) · MRN: ${patient.mrn}`,
      `Acuity: ${acuityMeta.label} · Vitals: T ${v.temperatureC ?? '--'}°C, HR ${v.heartRateBpm ?? '--'}, BP ${v.systolicBp ?? '--'}/${v.diastolicBp ?? '--'}, RR ${v.respiratoryRate ?? '--'}, SpO2 ${v.spo2Percent ?? '--'}%, Glu ${v.bloodGlucoseMgDl ?? '--'} mg/dL, AVPU ${v.avpu}`,
      ``,
      `S — Situation: ${assessment.sbarHandover.situation}`,
      `B — Background: ${assessment.sbarHandover.background}`,
      `A — Assessment: ${assessment.sbarHandover.assessment}`,
      `R — Recommendation: ${assessment.sbarHandover.recommendation}`,
    ].join('\n');

    try {
      await navigator.clipboard.writeText(sbarText);
      setCopiedSbar(true);
      setTimeout(() => setCopiedSbar(false), 2500);
    } catch {
      setCopiedSbar(false);
    }
  };

  const saveClinicianNote = async () => {
    setSavingNote(true);
    try {
      await onUpdatePatient(patient.id, { clinicianNote: noteDraft });
    } finally {
      setSavingNote(false);
    }
  };

  const vitalCells = [
    {
      label: 'Temp',
      value: v.temperatureC !== null ? `${v.temperatureC}°C` : '--',
      alert:
        v.temperatureC !== null && (v.temperatureC >= 38.0 || v.temperatureC < 35.5),
    },
    {
      label: 'Heart Rate',
      value: v.heartRateBpm !== null ? `${v.heartRateBpm} bpm` : '--',
      alert: v.heartRateBpm !== null && (v.heartRateBpm > 120 || v.heartRateBpm < 50),
    },
    {
      label: 'Blood Pressure',
      value:
        v.systolicBp !== null && v.diastolicBp !== null
          ? `${v.systolicBp}/${v.diastolicBp}`
          : '--',
      alert:
        v.systolicBp !== null &&
        v.diastolicBp !== null &&
        (v.systolicBp >= 140 || v.diastolicBp >= 90 || v.systolicBp < 90),
    },
    {
      label: 'Resp Rate',
      value: v.respiratoryRate !== null ? `${v.respiratoryRate}/min` : '--',
      alert: v.respiratoryRate !== null && v.respiratoryRate >= 24,
    },
    {
      label: 'SpO2',
      value: v.spo2Percent !== null ? `${v.spo2Percent}%` : '--',
      alert: v.spo2Percent !== null && v.spo2Percent < 94,
    },
    {
      label: 'Glucose',
      value: v.bloodGlucoseMgDl !== null ? `${v.bloodGlucoseMgDl} mg/dL` : '--',
      alert:
        v.bloodGlucoseMgDl !== null &&
        (v.bloodGlucoseMgDl < 70 || v.bloodGlucoseMgDl >= 250),
    },
  ];

  return (
    <div className="bg-white border border-slate-200 rounded-lg divide-y divide-slate-200">
      {/* Header & Acuity Summary */}
      <div className="p-5 sm:p-6 space-y-4">
        <div className="flex flex-col xl:flex-row xl:items-start justify-between gap-4">
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
              <span className="font-mono tabular-nums font-medium text-slate-700">
                {patient.mrn}
              </span>
              <span aria-hidden="true">·</span>
              <span>
                Arrived {formatClockTime(patient.arrivedAt)} (Wait{' '}
                <span className="font-mono tabular-nums">
                  {formatWaitMinutes(patient.arrivedAt)}
                </span>
                )
              </span>
              <span aria-hidden="true">·</span>
              <span>
                Referral hospital {intake.referralDistanceKm} km (
                {intake.referralTravelMinutes} min)
              </span>
            </div>

            <div className="flex flex-wrap items-baseline gap-3">
              <h1 className="font-display text-2xl font-bold text-slate-900">
                {intake.patientName}
              </h1>
              <span className="text-sm text-slate-600 tabular-nums">
                {intake.ageValue} {intake.ageUnit} · {intake.sex}
                {intake.pregnancyStatus !== 'Not Applicable'
                  ? ` · ${intake.pregnancyStatus}`
                  : ''}
                {intake.vitals.weightKg ? ` · ${intake.vitals.weightKg} kg` : ''}
              </span>
            </div>
          </div>

          <div className="no-print flex flex-wrap items-center gap-2.5 shrink-0">
            <label className="flex items-center gap-2 text-xs text-slate-600">
              <span>Status</span>
              <select
                value={patient.status}
                onChange={(e) =>
                  onUpdatePatient(patient.id, {
                    status: e.target.value as PatientStatus,
                  })
                }
                className="px-2.5 py-1.5 text-xs font-medium text-slate-900 bg-white border border-slate-300 rounded-md focus:outline-none focus:border-teal-700"
              >
                {STATUS_OPTIONS.map((statusOpt) => (
                  <option key={statusOpt} value={statusOpt}>
                    {statusOpt}
                  </option>
                ))}
              </select>
            </label>

            <label className="flex items-center gap-2 text-xs text-slate-600">
              <span>Acuity Override</span>
              <select
                value={patient.clinicianOverrideLevel ?? ''}
                onChange={(e) => {
                  const val = e.target.value;
                  onUpdatePatient(patient.id, {
                    clinicianOverrideLevel: val
                      ? (Number(val) as AcuityLevel)
                      : null,
                  });
                }}
                className="px-2.5 py-1.5 text-xs font-medium text-slate-900 bg-white border border-slate-300 rounded-md focus:outline-none focus:border-teal-700"
              >
                <option value="">AI Default (L{assessment.acuityLevel})</option>
                <option value="1">Override: Level 1</option>
                <option value="2">Override: Level 2</option>
                <option value="3">Override: Level 3</option>
                <option value="4">Override: Level 4</option>
                <option value="5">Override: Level 5</option>
              </select>
            </label>

            <button
              type="button"
              onClick={() => onRemovePatient(patient.id)}
              title="Remove patient from active shift queue"
              aria-label="Remove patient from active shift queue"
              className="p-2 text-slate-500 border border-slate-200 rounded-md hover:text-red-700 hover:border-red-200 transition-colors cursor-pointer"
            >
              <Trash2 className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div
          className={`p-4 border rounded-md ${acuityMeta.surfaceClass} ${acuityMeta.borderClass}`}
        >
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <span className={`font-display text-base font-bold ${acuityMeta.textClass}`}>
                {acuityMeta.label}
              </span>
              {patient.clinicianOverrideLevel && (
                <span className="text-xs text-slate-700">
                  (Clinician override from AI Level {assessment.acuityLevel})
                </span>
              )}
            </div>
            <span className="font-mono text-xs tabular-nums font-medium text-slate-700">
              Target review window:{' '}
              {assessment.maxSafeWaitMinutes === 0
                ? 'Immediate (0 min)'
                : `<= ${assessment.maxSafeWaitMinutes} min`}
            </span>
          </div>
          <p className="mt-1.5 text-sm font-semibold text-slate-900">
            {assessment.recommendedDisposition}
          </p>
          <p className="mt-1 text-sm text-slate-700 leading-relaxed">
            {assessment.summaryImpression}
          </p>
        </div>

        {/* Vitals Strip */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
          {vitalCells.map((cell) => (
            <div
              key={cell.label}
              className={`px-3 py-2.5 border rounded-md ${
                cell.alert
                  ? 'border-red-200 bg-red-50/50'
                  : 'border-slate-200 bg-slate-50/60'
              }`}
            >
              <div className="text-[11px] font-medium text-slate-500">
                {cell.label}
              </div>
              <div
                className={`mt-0.5 font-mono text-sm font-semibold tabular-nums ${
                  cell.alert ? 'text-red-700' : 'text-slate-900'
                }`}
              >
                {cell.value}
              </div>
            </div>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-600">
          <span>
            <strong className="text-slate-900">AVPU:</strong> {v.avpu}
          </span>
          <span aria-hidden="true">·</span>
          <span>
            <strong className="text-slate-900">Pain:</strong>{' '}
            <span className="font-mono tabular-nums">
              {v.painScore !== null ? `${v.painScore}/10` : '--'}
            </span>
          </span>
          <span aria-hidden="true">·</span>
          <span>
            <strong className="text-slate-900">Chief Complaint:</strong>{' '}
            {intake.chiefComplaint}
          </span>
          {intake.historyAndAllergies && (
            <>
              <span aria-hidden="true">·</span>
              <span>
                <strong className="text-slate-900">History/Allergies:</strong>{' '}
                {intake.historyAndAllergies}
              </span>
            </>
          )}
        </div>

        {intake.clinicalImageBase64 && intake.clinicalImageMimeType && (
          <div className="pt-2">
            <p className="text-xs font-medium text-slate-600 mb-1.5">
              Attached Clinical Image
            </p>
            <img
              src={`data:${intake.clinicalImageMimeType};base64,${intake.clinicalImageBase64}`}
              alt="Patient clinical attachment"
              className="max-h-48 rounded-md border border-slate-200 object-contain bg-slate-50"
            />
          </div>
        )}
      </div>

      {/* Red Flags & Vital Alerts */}
      {(assessment.redFlagsIdentified.length > 0 ||
        assessment.vitalSignAlerts.length > 0 ||
        assessment.cautionNotes) && (
        <div className="p-5 sm:p-6 grid grid-cols-1 md:grid-cols-2 gap-6 bg-slate-50/40">
          <div className="space-y-2">
            <h2 className="font-display text-sm font-semibold text-slate-900 flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-red-700" aria-hidden="true" />
              Red Flags & Vital Sign Alerts
            </h2>
            <ul className="space-y-1.5 text-sm text-slate-800">
              {assessment.redFlagsIdentified.map((flag, idx) => (
                <li key={`rf-${idx}`} className="flex items-start gap-2">
                  <span className="text-red-700 font-semibold" aria-hidden="true">
                    •
                  </span>
                  <span>{flag}</span>
                </li>
              ))}
              {assessment.vitalSignAlerts.map((alert, idx) => (
                <li key={`va-${idx}`} className="flex items-start gap-2 text-red-800">
                  <span className="font-semibold" aria-hidden="true">
                    •
                  </span>
                  <span className="font-mono text-xs mt-0.5">{alert}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="space-y-2">
            <h2 className="font-display text-sm font-semibold text-slate-900">
              Clinical Safety & Contraindication Notes
            </h2>
            <p className="text-sm text-slate-700 leading-relaxed">
              {assessment.cautionNotes}
            </p>
            {assessment.localDiagnosticsToRun.length > 0 && (
              <div className="pt-2">
                <span className="text-xs font-semibold text-slate-700">
                  Recommended Point-of-Care Tests:{' '}
                </span>
                <span className="text-xs text-slate-700">
                  {assessment.localDiagnosticsToRun.join(' · ')}
                </span>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Immediate Stabilization Protocol */}
      <div className="p-5 sm:p-6 space-y-4">
        <div className="flex items-baseline justify-between gap-4">
          <h2 className="font-display text-base font-bold text-slate-900">
            Immediate Clinic Stabilization Protocol (0–15 Minutes)
          </h2>
          <span className="text-xs text-slate-500">
            Tailored to clinic stock
          </span>
        </div>

        <div className="divide-y divide-slate-100 border border-slate-200 rounded-md">
          {assessment.immediateActions.map((step) => (
            <div
              key={step.stepNumber}
              className="p-3.5 flex flex-col sm:flex-row sm:items-start justify-between gap-2 bg-white"
            >
              <div className="flex items-start gap-3">
                <span className="font-mono text-xs font-semibold text-teal-800 bg-teal-50 border border-teal-200 rounded px-2 py-0.5 shrink-0 tabular-nums">
                  {String(step.stepNumber).padStart(2, '0')}
                </span>
                <div className="space-y-0.5">
                  <p className="text-sm font-medium text-slate-900">
                    {step.action}
                  </p>
                  <p className="text-xs text-slate-500">{step.resourceNote}</p>
                </div>
              </div>
              <span className="font-mono text-xs tabular-nums text-slate-600 whitespace-nowrap shrink-0">
                {step.timing}
              </span>
            </div>
          ))}
        </div>
      </div>

      {/* Differential Considerations */}
      <div className="p-5 sm:p-6 space-y-4">
        <h2 className="font-display text-base font-bold text-slate-900">
          Differential Considerations & Bedside Checks
        </h2>
        <div className="overflow-x-auto border border-slate-200 rounded-md">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-700">
                <th className="py-2.5 px-3.5">Condition</th>
                <th className="py-2.5 px-3.5">Likelihood</th>
                <th className="py-2.5 px-3.5">Clinical Rationale</th>
                <th className="py-2.5 px-3.5">Bedside Check</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {assessment.differentialDiagnoses.map((diff, idx) => (
                <tr key={idx} className="align-top">
                  <td className="py-3 px-3.5 font-semibold text-slate-900">
                    {diff.condition}
                  </td>
                  <td className="py-3 px-3.5 whitespace-nowrap">
                    <span
                      className={`text-xs font-semibold ${
                        diff.likelihood === 'High'
                          ? 'text-red-700'
                          : diff.likelihood === 'Moderate'
                            ? 'text-amber-700'
                            : 'text-slate-600'
                      }`}
                    >
                      {diff.likelihood}
                    </span>
                  </td>
                  <td className="py-3 px-3.5 text-slate-700">{diff.rationale}</td>
                  <td className="py-3 px-3.5 text-slate-700">{diff.bedsideCheck}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* SBAR Referral & Transport Handover */}
      <div className="p-5 sm:p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-base font-bold text-slate-900">
              Referral & SBAR Handover Brief
            </h2>
            <p className="text-xs text-slate-600 mt-0.5">
              Disposition urgency:{' '}
              <strong className="text-slate-900">
                {assessment.referralUrgency}
              </strong>
              {assessment.referralRequired
                ? ` · ${intake.referralDistanceKm} km (~${intake.referralTravelMinutes} min transit)`
                : ' · Manage locally with return precautions'}
            </p>
          </div>

          <div className="no-print flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={copySbarToClipboard}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 border border-slate-300 rounded-md hover:bg-slate-50 transition-colors whitespace-nowrap cursor-pointer"
            >
              {copiedSbar ? (
                <>
                  <Check className="w-3.5 h-3.5 text-teal-700" aria-hidden="true" />
                  Copied SBAR
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                  Copy SBAR
                </>
              )}
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 border border-slate-300 rounded-md hover:bg-slate-50 transition-colors whitespace-nowrap cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5" aria-hidden="true" />
              Print Handover
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-sm">
          <div className="p-3 bg-slate-50 border border-slate-200 rounded-md">
            <div className="text-xs font-semibold text-slate-600">
              S — Situation
            </div>
            <p className="mt-1 text-slate-800">{assessment.sbarHandover.situation}</p>
          </div>
          <div className="p-3 bg-slate-50 border border-slate-200 rounded-md">
            <div className="text-xs font-semibold text-slate-600">
              B — Background
            </div>
            <p className="mt-1 text-slate-800">{assessment.sbarHandover.background}</p>
          </div>
          <div className="p-3 bg-slate-50 border border-slate-200 rounded-md">
            <div className="text-xs font-semibold text-slate-600">
              A — Assessment
            </div>
            <p className="mt-1 text-slate-800">{assessment.sbarHandover.assessment}</p>
          </div>
          <div className="p-3 bg-slate-50 border border-slate-200 rounded-md">
            <div className="text-xs font-semibold text-slate-600">
              R — Recommendation
            </div>
            <p className="mt-1 text-slate-800">
              {assessment.sbarHandover.recommendation}
            </p>
          </div>
        </div>

        {assessment.referralChecklist.length > 0 && (
          <div className="pt-1">
            <p className="text-xs font-semibold text-slate-700 mb-1.5">
              Pre-Transfer / Discharge Checklist
            </p>
            <ul className="space-y-1 text-xs text-slate-700">
              {assessment.referralChecklist.map((item, idx) => (
                <li key={idx} className="flex items-start gap-2">
                  <span className="text-teal-700 font-bold" aria-hidden="true">
                    ✓
                  </span>
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>

      {/* Clinician Shift Notes */}
      <div className="no-print p-5 sm:p-6 space-y-3 bg-slate-50/40">
        <label className="block space-y-1.5">
          <span className="font-display text-sm font-semibold text-slate-900">
            Clinician Bedside Notes & Treatments Given
          </span>
          <div className="flex flex-col sm:flex-row gap-2">
            <input
              type="text"
              value={noteDraft}
              onChange={(e) => setNoteDraft(e.target.value)}
              placeholder="Document vitals recheck, meds given, ambulance departure time..."
              className="flex-1 px-3 py-2 text-sm bg-white border border-slate-300 rounded-md focus:outline-none focus:border-teal-700"
            />
            <button
              type="button"
              onClick={saveClinicianNote}
              disabled={savingNote}
              className="px-4 py-2 text-xs font-semibold text-slate-800 bg-white border border-slate-300 rounded-md hover:bg-slate-100 whitespace-nowrap shrink-0 cursor-pointer"
            >
              {savingNote ? 'Saving...' : 'Save Note'}
            </button>
          </div>
        </label>
      </div>

      {/* AI Clinical Follow-Up Q&A */}
      <div className="no-print p-5 sm:p-6 space-y-4">
        <div>
          <h2 className="font-display text-base font-bold text-slate-900">
            Clinical Follow-Up Consult
          </h2>
          <p className="text-xs text-slate-600 mt-0.5">
            Ask medication alternatives, pediatric dosing checks, or transit stabilization questions for this patient.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          {[
            'What if first-line IV medication is out of stock?',
            'What monitoring is required during ambulance transit?',
            'Are there any critical fluid or oxygen limits to watch?',
          ].map((promptText) => (
            <button
              key={promptText}
              type="button"
              disabled={isAsking}
              onClick={() => handleQuickQuestion(promptText)}
              className="px-3 py-1.5 text-xs font-medium text-teal-800 bg-teal-50/70 border border-teal-200 rounded-md hover:bg-teal-100/70 transition-colors cursor-pointer"
            >
              {promptText}
            </button>
          ))}
        </div>

        {patient.followUps.length > 0 && (
          <div className="space-y-3">
            {patient.followUps.map((item) => (
              <div
                key={item.id}
                className="p-3.5 border border-slate-200 rounded-md bg-slate-50/70 space-y-2"
              >
                <div className="flex items-baseline justify-between gap-2">
                  <p className="text-xs font-semibold text-slate-900">
                    Q: {item.question}
                  </p>
                  <span className="font-mono text-[11px] tabular-nums text-slate-500 shrink-0">
                    {formatClockTime(item.createdAt)}
                  </span>
                </div>
                <p className="text-sm text-slate-700 whitespace-pre-line leading-relaxed">
                  {item.answer}
                </p>
              </div>
            ))}
          </div>
        )}

        {followUpError && (
          <p className="text-xs text-red-700" role="alert">
            {followUpError}
          </p>
        )}

        <form onSubmit={handleFollowUpSubmit} className="flex gap-2">
          <input
            type="text"
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            placeholder="Ask a patient-specific clinical question..."
            className="flex-1 px-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:border-teal-700"
          />
          <button
            type="submit"
            disabled={isAsking || !question.trim()}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-teal-700 rounded-md hover:bg-teal-800 disabled:opacity-50 whitespace-nowrap shrink-0 cursor-pointer"
          >
            {isAsking ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
            ) : (
              <Send className="w-3.5 h-3.5" aria-hidden="true" />
            )}
            {isAsking ? 'Consulting...' : 'Ask'}
          </button>
        </form>
      </div>
    </div>
  );
}
