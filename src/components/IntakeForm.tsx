import { AlertCircle, ImagePlus, Loader2, X } from 'lucide-react';
import { useState, type ChangeEvent, type FormEvent } from 'react';
import {
  CLINIC_RESOURCES,
  INTAKE_PRESETS,
  RED_FLAG_OPTIONS,
} from '../data/presets';
import type {
  AvpuStatus,
  PatientIntakeInput,
  SexOption,
} from '../types/triage';

interface IntakeFormProps {
  onSubmitIntake: (intake: PatientIntakeInput) => Promise<void>;
  onCancel: () => void;
  isSubmitting: boolean;
  errorMessage: string | null;
}

const EMPTY_INTAKE: PatientIntakeInput = {
  patientName: '',
  ageValue: 30,
  ageUnit: 'years',
  sex: 'Female',
  pregnancyStatus: 'Not Applicable',
  chiefComplaint: '',
  symptomDuration: '',
  historyAndAllergies: '',
  redFlagsSelected: [],
  availableResources: [
    'Pulse Oximeter',
    'Oxygen Concentrator / Cylinder',
    'Glucometer',
    'IV Fluids & Cannulas',
    'Malaria / Dengue RDT',
    'Urine Dipstick',
  ],
  referralDistanceKm: 42,
  referralTravelMinutes: 55,
  vitals: {
    temperatureC: 37.0,
    heartRateBpm: 84,
    systolicBp: 120,
    diastolicBp: 78,
    respiratoryRate: 18,
    spo2Percent: 98,
    bloodGlucoseMgDl: 96,
    weightKg: 60,
    painScore: 2,
    avpu: 'Alert',
  },
};

export function IntakeForm({
  onSubmitIntake,
  onCancel,
  isSubmitting,
  errorMessage,
}: IntakeFormProps) {
  const [form, setForm] = useState<PatientIntakeInput>(EMPTY_INTAKE);
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const [localError, setLocalError] = useState<string | null>(null);

  const applyPreset = (presetId: string) => {
    const preset = INTAKE_PRESETS.find((p) => p.id === presetId);
    if (!preset) return;
    setForm(structuredClone(preset.intake));
    setImagePreview(null);
    setLocalError(null);
  };

  const toggleRedFlag = (flag: string) => {
    setForm((prev) => ({
      ...prev,
      redFlagsSelected: prev.redFlagsSelected.includes(flag)
        ? prev.redFlagsSelected.filter((f) => f !== flag)
        : [...prev.redFlagsSelected, flag],
    }));
  };

  const toggleResource = (resource: string) => {
    setForm((prev) => ({
      ...prev,
      availableResources: prev.availableResources.includes(resource)
        ? prev.availableResources.filter((r) => r !== resource)
        : [...prev.availableResources, resource],
    }));
  };

  const updateVital = <K extends keyof PatientIntakeInput['vitals']>(
    key: K,
    raw: string
  ) => {
    if (key === 'avpu') {
      setForm((prev) => ({
        ...prev,
        vitals: { ...prev.vitals, avpu: raw as AvpuStatus },
      }));
      return;
    }
    const num = raw.trim() === '' ? null : Number(raw);
    setForm((prev) => ({
      ...prev,
      vitals: {
        ...prev.vitals,
        [key]: Number.isNaN(num) ? null : num,
      },
    }));
  };

  const handleImageUpload = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setLocalError('Please select a valid image file (JPEG, PNG, or WebP).');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const result = typeof reader.result === 'string' ? reader.result : '';
      const base64 = result.split(',')[1] ?? '';
      setImagePreview(result);
      setForm((prev) => ({
        ...prev,
        clinicalImageBase64: base64,
        clinicalImageMimeType: file.type,
      }));
      setLocalError(null);
    };
    reader.readAsDataURL(file);
  };

  const clearImage = () => {
    setImagePreview(null);
    setForm((prev) => ({
      ...prev,
      clinicalImageBase64: undefined,
      clinicalImageMimeType: undefined,
    }));
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!form.patientName.trim()) {
      setLocalError('Please enter patient name or clinic identifier.');
      return;
    }
    if (!form.chiefComplaint.trim()) {
      setLocalError('Please enter the chief complaint and presenting symptoms.');
      return;
    }
    setLocalError(null);
    await onSubmitIntake(form);
  };

  const v = form.vitals;
  const spo2Flag =
    v.spo2Percent !== null && v.spo2Percent < 90
      ? 'Hypoxic (< 90%)'
      : v.spo2Percent !== null && v.spo2Percent < 94
        ? 'Borderline (< 94%)'
        : null;
  const tempFlag =
    v.temperatureC !== null && v.temperatureC >= 38.0
      ? 'Febrile'
      : v.temperatureC !== null && v.temperatureC < 35.5
        ? 'Hypothermic'
        : null;
  const bpFlag =
    v.systolicBp !== null &&
    v.diastolicBp !== null &&
    (v.systolicBp >= 160 || v.diastolicBp >= 110)
      ? 'Severe HTN'
      : v.systolicBp !== null && v.systolicBp < 90
        ? 'Hypotensive'
        : null;

  return (
    <div className="bg-white border border-slate-200 rounded-lg p-5 sm:p-6 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-200">
        <div>
          <h1 className="font-display text-xl font-bold text-slate-900">
            New Rural Patient Triage Intake
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Capture vitals, danger signs, and local clinic stock for immediate AI acuity stratification.
          </p>
        </div>
        <button
          type="button"
          onClick={onCancel}
          className="px-3.5 py-2 text-xs font-medium text-slate-700 border border-slate-300 rounded-md hover:bg-slate-50 whitespace-nowrap shrink-0 cursor-pointer"
        >
          Back to Queue
        </button>
      </div>

      <div>
        <p className="text-xs font-semibold text-slate-700 mb-2">
          Load Clinical Scenario Preset
        </p>
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-2.5">
          {INTAKE_PRESETS.map((preset) => (
            <button
              key={preset.id}
              type="button"
              onClick={() => applyPreset(preset.id)}
              className="text-left p-3 border border-slate-200 rounded-md hover:border-teal-700 hover:bg-teal-50/40 transition-colors cursor-pointer"
            >
              <div className="text-xs font-semibold text-slate-900 truncate">
                {preset.title}
              </div>
              <div className="mt-0.5 text-[11px] font-mono text-slate-500 truncate">
                {preset.subtitle}
              </div>
            </button>
          ))}
        </div>
      </div>

      {(localError || errorMessage) && (
        <div
          role="alert"
          className="flex items-start gap-2.5 p-3.5 bg-red-50 border border-red-200 rounded-md text-sm text-red-800"
        >
          <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" aria-hidden="true" />
          <span>{localError || errorMessage}</span>
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-6">
        <section className="space-y-4">
          <h2 className="font-display text-sm font-semibold text-slate-900">
            01. Patient Demographics & Referral Distance
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <label className="block space-y-1.5">
              <span className="text-xs font-medium text-slate-700">
                Patient Name / Initials *
              </span>
              <input
                type="text"
                required
                value={form.patientName}
                onChange={(e) => setForm({ ...form, patientName: e.target.value })}
                placeholder="e.g. Sunita D."
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:border-teal-700"
              />
            </label>

            <div className="grid grid-cols-2 gap-2">
              <label className="block space-y-1.5">
                <span className="text-xs font-medium text-slate-700">Age *</span>
                <input
                  type="number"
                  min={0}
                  max={120}
                  required
                  value={form.ageValue}
                  onChange={(e) =>
                    setForm({ ...form, ageValue: Math.max(0, Number(e.target.value)) })
                  }
                  className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-slate-300 rounded-md focus:outline-none focus:border-teal-700"
                />
              </label>
              <label className="block space-y-1.5">
                <span className="text-xs font-medium text-slate-700">Unit</span>
                <select
                  value={form.ageUnit}
                  onChange={(e) =>
                    setForm({ ...form, ageUnit: e.target.value as 'years' | 'months' })
                  }
                  className="w-full px-2.5 py-2 text-sm border border-slate-300 rounded-md bg-white focus:outline-none focus:border-teal-700"
                >
                  <option value="years">Years</option>
                  <option value="months">Months</option>
                </select>
              </label>
            </div>

            <label className="block space-y-1.5">
              <span className="text-xs font-medium text-slate-700">Sex</span>
              <select
                value={form.sex}
                onChange={(e) =>
                  setForm({ ...form, sex: e.target.value as SexOption })
                }
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md bg-white focus:outline-none focus:border-teal-700"
              >
                <option value="Female">Female</option>
                <option value="Male">Male</option>
                <option value="Other">Other</option>
              </select>
            </label>

            <label className="block space-y-1.5">
              <span className="text-xs font-medium text-slate-700">
                Pregnancy Status
              </span>
              <select
                value={form.pregnancyStatus}
                onChange={(e) =>
                  setForm({
                    ...form,
                    pregnancyStatus: e.target.value as PatientIntakeInput['pregnancyStatus'],
                  })
                }
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md bg-white focus:outline-none focus:border-teal-700"
              >
                <option value="Not Applicable">Not Applicable</option>
                <option value="Pregnant">Pregnant</option>
                <option value="Postpartum (<6 wks)">Postpartum (&lt;6 wks)</option>
                <option value="Unknown">Unknown</option>
              </select>
            </label>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <label className="block space-y-1.5">
              <span className="text-xs font-medium text-slate-700">
                Nearest Referral Hospital Distance (km)
              </span>
              <input
                type="number"
                min={1}
                value={form.referralDistanceKm}
                onChange={(e) =>
                  setForm({ ...form, referralDistanceKm: Number(e.target.value) || 0 })
                }
                className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-slate-300 rounded-md focus:outline-none focus:border-teal-700"
              />
            </label>
            <label className="block space-y-1.5">
              <span className="text-xs font-medium text-slate-700">
                Estimated Ambulance Transit Time (minutes)
              </span>
              <input
                type="number"
                min={5}
                value={form.referralTravelMinutes}
                onChange={(e) =>
                  setForm({ ...form, referralTravelMinutes: Number(e.target.value) || 0 })
                }
                className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-slate-300 rounded-md focus:outline-none focus:border-teal-700"
              />
            </label>
          </div>
        </section>

        <section className="pt-4 border-t border-slate-200 space-y-4">
          <h2 className="font-display text-sm font-semibold text-slate-900">
            02. Vital Signs & Consciousness
          </h2>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3.5">
            <label className="block space-y-1">
              <div className="flex items-center justify-between text-xs">
                <span className="font-medium text-slate-700">Temp (°C)</span>
                {tempFlag && <span className="text-amber-700 font-semibold">{tempFlag}</span>}
              </div>
              <input
                type="number"
                step="0.1"
                value={v.temperatureC ?? ''}
                onChange={(e) => updateVital('temperatureC', e.target.value)}
                className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-slate-300 rounded-md focus:outline-none focus:border-teal-700"
              />
            </label>

            <label className="block space-y-1">
              <span className="text-xs font-medium text-slate-700">Heart Rate (bpm)</span>
              <input
                type="number"
                value={v.heartRateBpm ?? ''}
                onChange={(e) => updateVital('heartRateBpm', e.target.value)}
                className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-slate-300 rounded-md focus:outline-none focus:border-teal-700"
              />
            </label>

            <label className="block space-y-1">
              <div className="flex items-center justify-between text-xs">
                <span className="font-medium text-slate-700">Systolic BP</span>
                {bpFlag && <span className="text-red-700 font-semibold">{bpFlag}</span>}
              </div>
              <input
                type="number"
                value={v.systolicBp ?? ''}
                onChange={(e) => updateVital('systolicBp', e.target.value)}
                className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-slate-300 rounded-md focus:outline-none focus:border-teal-700"
              />
            </label>

            <label className="block space-y-1">
              <span className="text-xs font-medium text-slate-700">Diastolic BP</span>
              <input
                type="number"
                value={v.diastolicBp ?? ''}
                onChange={(e) => updateVital('diastolicBp', e.target.value)}
                className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-slate-300 rounded-md focus:outline-none focus:border-teal-700"
              />
            </label>

            <label className="block space-y-1">
              <span className="text-xs font-medium text-slate-700">Resp Rate (/min)</span>
              <input
                type="number"
                value={v.respiratoryRate ?? ''}
                onChange={(e) => updateVital('respiratoryRate', e.target.value)}
                className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-slate-300 rounded-md focus:outline-none focus:border-teal-700"
              />
            </label>

            <label className="block space-y-1">
              <div className="flex items-center justify-between text-xs">
                <span className="font-medium text-slate-700">SpO2 (%)</span>
                {spo2Flag && <span className="text-red-700 font-semibold">{spo2Flag}</span>}
              </div>
              <input
                type="number"
                min={40}
                max={100}
                value={v.spo2Percent ?? ''}
                onChange={(e) => updateVital('spo2Percent', e.target.value)}
                className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-slate-300 rounded-md focus:outline-none focus:border-teal-700"
              />
            </label>

            <label className="block space-y-1">
              <span className="text-xs font-medium text-slate-700">Glucose (mg/dL)</span>
              <input
                type="number"
                value={v.bloodGlucoseMgDl ?? ''}
                onChange={(e) => updateVital('bloodGlucoseMgDl', e.target.value)}
                className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-slate-300 rounded-md focus:outline-none focus:border-teal-700"
              />
            </label>

            <label className="block space-y-1">
              <span className="text-xs font-medium text-slate-700">Weight (kg)</span>
              <input
                type="number"
                step="0.5"
                value={v.weightKg ?? ''}
                onChange={(e) => updateVital('weightKg', e.target.value)}
                className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-slate-300 rounded-md focus:outline-none focus:border-teal-700"
              />
            </label>

            <label className="block space-y-1">
              <span className="text-xs font-medium text-slate-700">Pain (0–10)</span>
              <input
                type="number"
                min={0}
                max={10}
                value={v.painScore ?? ''}
                onChange={(e) => updateVital('painScore', e.target.value)}
                className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-slate-300 rounded-md focus:outline-none focus:border-teal-700"
              />
            </label>

            <label className="block space-y-1">
              <span className="text-xs font-medium text-slate-700">AVPU Level</span>
              <select
                value={v.avpu}
                onChange={(e) => updateVital('avpu', e.target.value)}
                className="w-full px-2.5 py-2 text-sm border border-slate-300 rounded-md bg-white focus:outline-none focus:border-teal-700"
              >
                <option value="Alert">Alert</option>
                <option value="Verbal">Verbal</option>
                <option value="Pain">Pain</option>
                <option value="Unresponsive">Unresponsive</option>
              </select>
            </label>
          </div>
        </section>

        <section className="pt-4 border-t border-slate-200 space-y-4">
          <h2 className="font-display text-sm font-semibold text-slate-900">
            03. Presenting Symptoms & Red-Flag Screen
          </h2>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            <label className="block space-y-1.5 lg:col-span-2">
              <span className="text-xs font-medium text-slate-700">
                Chief Complaint & Focused Observations *
              </span>
              <textarea
                rows={3}
                required
                value={form.chiefComplaint}
                onChange={(e) => setForm({ ...form, chiefComplaint: e.target.value })}
                placeholder="Describe onset, severity, breathing effort, bleeding, hydration, or injury mechanism..."
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:border-teal-700"
              />
            </label>

            <div className="space-y-3">
              <label className="block space-y-1.5">
                <span className="text-xs font-medium text-slate-700">Symptom Duration</span>
                <input
                  type="text"
                  value={form.symptomDuration}
                  onChange={(e) => setForm({ ...form, symptomDuration: e.target.value })}
                  placeholder="e.g. 6 hours, 3 days"
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:border-teal-700"
                />
              </label>

              <label className="block space-y-1.5">
                <span className="text-xs font-medium text-slate-700">
                  Medical History & Allergies
                </span>
                <input
                  type="text"
                  value={form.historyAndAllergies}
                  onChange={(e) =>
                    setForm({ ...form, historyAndAllergies: e.target.value })
                  }
                  placeholder="Allergies, meds, chronic conditions"
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:border-teal-700"
                />
              </label>
            </div>
          </div>

          <div>
            <p className="text-xs font-medium text-slate-700 mb-2">
              Rapid Danger-Sign Screen (Check any observed)
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {RED_FLAG_OPTIONS.map((flag) => {
                const checked = form.redFlagsSelected.includes(flag);
                return (
                  <label
                    key={flag}
                    className={`flex items-start gap-2.5 p-2.5 border rounded-md text-xs cursor-pointer transition-colors ${
                      checked
                        ? 'border-red-300 bg-red-50/70 text-red-900 font-medium'
                        : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => toggleRedFlag(flag)}
                      className="mt-0.5 accent-red-700"
                    />
                    <span>{flag}</span>
                  </label>
                );
              })}
            </div>
          </div>
        </section>

        <section className="pt-4 border-t border-slate-200 grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 space-y-2">
            <h2 className="font-display text-sm font-semibold text-slate-900">
              04. Equipment & Stock Available at This Clinic
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {CLINIC_RESOURCES.map((resource) => {
                const checked = form.availableResources.includes(resource);
                return (
                  <label
                    key={resource}
                    className={`flex items-center gap-2.5 px-3 py-2 border rounded-md text-xs cursor-pointer transition-colors ${
                      checked
                        ? 'border-teal-700 bg-teal-50/50 text-slate-900 font-medium'
                        : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => toggleResource(resource)}
                      className="accent-teal-700"
                    />
                    <span>{resource}</span>
                  </label>
                );
              })}
            </div>
          </div>

          <div className="space-y-2">
            <h2 className="font-display text-sm font-semibold text-slate-900">
              Optional Visual Attachment
            </h2>
            <p className="text-xs text-slate-500">
              Attach a wound, rash, snakebite, or ECG strip photo for AI visual review.
            </p>
            {imagePreview ? (
              <div className="relative border border-slate-200 rounded-md overflow-hidden bg-slate-50">
                <img
                  src={imagePreview}
                  alt="Uploaded clinical presentation"
                  className="w-full h-36 object-cover"
                />
                <button
                  type="button"
                  onClick={clearImage}
                  aria-label="Remove uploaded clinical photo"
                  className="absolute top-2 right-2 p-1.5 bg-white/95 border border-slate-200 rounded-md text-slate-700 hover:text-red-700 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            ) : (
              <label className="flex flex-col items-center justify-center gap-2 h-36 border border-dashed border-slate-300 rounded-md bg-slate-50 hover:bg-slate-100/70 transition-colors cursor-pointer px-4 text-center">
                <ImagePlus className="w-5 h-5 text-slate-500" aria-hidden="true" />
                <span className="text-xs font-medium text-slate-700">
                  Upload clinical image
                </span>
                <span className="text-[11px] text-slate-500">
                  JPEG, PNG, or WebP
                </span>
                <input
                  type="file"
                  accept="image/*"
                  onChange={handleImageUpload}
                  className="sr-only"
                />
              </label>
            )}
          </div>
        </section>

        <div className="pt-4 border-t border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <p className="text-xs text-slate-500">
            AI triage supports clinical prioritization; clinician judgment governs final care.
          </p>
          <button
            type="submit"
            disabled={isSubmitting}
            className="inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-teal-700 rounded-md hover:bg-teal-800 disabled:opacity-60 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            {isSubmitting && <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />}
            {isSubmitting ? 'Running Clinical Triage...' : 'Run AI Triage Assessment'}
          </button>
        </div>
      </form>
    </div>
  );
}
