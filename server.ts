import express from 'express';
import fs from 'fs';
import path from 'path';
import dotenv from 'dotenv';
import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';
import { createServer as createViteServer } from 'vite';
import { INITIAL_PATIENT_QUEUE } from './src/data/presets.ts';
import type {
  AcuityLevel,
  FollowUpEntry,
  PatientIntakeInput,
  PatientRecord,
  PatientStatus,
  TriageAssessment,
} from './src/types/triage.ts';

dotenv.config();

const PORT = 3000;
const DATA_FILE = '/tmp/fieldcare-rural-triage-queue.json';

const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: {
    headers: {
      'User-Agent': 'aistudio-build',
    },
  },
});

function loadQueue(): PatientRecord[] {
  try {
    if (fs.existsSync(DATA_FILE)) {
      const raw = fs.readFileSync(DATA_FILE, 'utf-8');
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0) {
        return parsed as PatientRecord[];
      }
    }
  } catch (err) {
    console.warn('Could not read persisted triage queue, using initial seed:', err);
  }
  return structuredClone(INITIAL_PATIENT_QUEUE);
}

function saveQueue(records: PatientRecord[]): void {
  try {
    fs.writeFileSync(DATA_FILE, JSON.stringify(records, null, 2), 'utf-8');
  } catch (err) {
    console.warn('Could not persist triage queue:', err);
  }
}

let patientQueue: PatientRecord[] = loadQueue();

function computeVitalSignAlerts(intake: PatientIntakeInput): string[] {
  const alerts: string[] = [];
  const v = intake.vitals;
  const ageYears = intake.ageUnit === 'months' ? intake.ageValue / 12 : intake.ageValue;

  if (v.spo2Percent !== null) {
    if (v.spo2Percent < 90) alerts.push(`SpO2 ${v.spo2Percent}% (CRITICAL HYPOXIA)`);
    else if (v.spo2Percent < 94) alerts.push(`SpO2 ${v.spo2Percent}% (Low Oxygenation)`);
  }
  if (v.temperatureC !== null) {
    if (v.temperatureC >= 39.0) alerts.push(`Temp ${v.temperatureC}°C (High Fever)`);
    else if (v.temperatureC >= 38.0) alerts.push(`Temp ${v.temperatureC}°C (Febrile)`);
    else if (v.temperatureC < 35.5) alerts.push(`Temp ${v.temperatureC}°C (Hypothermia)`);
  }
  if (v.systolicBp !== null && v.diastolicBp !== null) {
    if (v.systolicBp < 90 && ageYears >= 12) alerts.push(`BP ${v.systolicBp}/${v.diastolicBp} mmHg (Hypotension)`);
    if (v.systolicBp >= 160 || v.diastolicBp >= 110) {
      alerts.push(`BP ${v.systolicBp}/${v.diastolicBp} mmHg (Severe Hypertension)`);
    } else if (v.systolicBp >= 140 || v.diastolicBp >= 90) {
      alerts.push(`BP ${v.systolicBp}/${v.diastolicBp} mmHg (Elevated BP)`);
    }
  }
  if (v.heartRateBpm !== null) {
    if (ageYears >= 12 && v.heartRateBpm > 120) alerts.push(`HR ${v.heartRateBpm} bpm (Marked Tachycardia)`);
    else if (ageYears >= 12 && v.heartRateBpm < 50) alerts.push(`HR ${v.heartRateBpm} bpm (Bradycardia)`);
    else if (ageYears < 5 && v.heartRateBpm > 150) alerts.push(`HR ${v.heartRateBpm} bpm (Pediatric Tachycardia)`);
  }
  if (v.respiratoryRate !== null) {
    if (ageYears >= 12 && v.respiratoryRate >= 24) alerts.push(`RR ${v.respiratoryRate}/min (Tachypnea)`);
    else if (ageYears < 5 && ageYears >= 1 && v.respiratoryRate >= 40) alerts.push(`RR ${v.respiratoryRate}/min (IMCI Tachypnea)`);
    else if (ageYears < 1 && v.respiratoryRate >= 50) alerts.push(`RR ${v.respiratoryRate}/min (Infant Tachypnea)`);
  }
  if (v.bloodGlucoseMgDl !== null) {
    if (v.bloodGlucoseMgDl < 70) alerts.push(`Glucose ${v.bloodGlucoseMgDl} mg/dL (Hypoglycemia)`);
    else if (v.bloodGlucoseMgDl >= 250) alerts.push(`Glucose ${v.bloodGlucoseMgDl} mg/dL (Marked Hyperglycemia)`);
  }
  if (v.avpu !== 'Alert') {
    alerts.push(`AVPU: ${v.avpu} (Altered Consciousness)`);
  }
  return alerts;
}

const TRIAGE_SYSTEM_INSTRUCTION = `You are a senior rural emergency medicine and primary health care clinical decision-support specialist assisting nurses and Community Health Officers (CHOs) in low-resource rural clinics.

Your job is to produce a structured, conservative, safety-first clinical triage assessment following WHO Emergency Triage Assessment and Treatment (ETAT) / IMCI / Emergency Severity Index (ESI 1–5) principles, tailored specifically to the clinic's available equipment and distance to the referral hospital.

Clinical rules:
1. Acuity Levels:
   - 1 = Immediate / Resuscitation (life-threatening airway, breathing, circulation, coma, severe obstetric danger, active convulsions, SpO2 < 90% with distress). maxSafeWaitMinutes = 0.
   - 2 = Emergent (high-risk chest pain, severe pain, altered mental status, pediatric distress, high fever with lethargy, sepsis suspicion). maxSafeWaitMinutes = 10.
   - 3 = Urgent (stable vitals but needs multiple clinic diagnostics/IV therapy or close observation). maxSafeWaitMinutes = 30.
   - 4 = Less Urgent (single focal complaint, normal/mild vitals, outpatient management). maxSafeWaitMinutes = 60.
   - 5 = Non-Urgent (routine refill, minor chronic check). maxSafeWaitMinutes = 120.
2. Tailor immediateActions strictly to what is realistically doable at a rural clinic using ONLY the listed availableResources (plus universal physical exam / positioning). Never order CT scans or MRI at the rural clinic; place advanced hospital workups inside referralChecklist or differential bedsideCheck.
3. Keep all prose concise, direct, scannable, and free of hedging filler. Always highlight maternal, pediatric, sepsis, and cardiac red flags conservatively.
4. Provide a complete SBAR handover note ready for ambulance or phone handoff to the District Hospital.`;

const triageResponseSchema = {
  type: Type.OBJECT,
  properties: {
    acuityLevel: {
      type: Type.INTEGER,
      description: 'ESI/ETAT clinical acuity level from 1 (Immediate) to 5 (Non-Urgent).',
    },
    acuityLabel: {
      type: Type.STRING,
      description: 'Short label like "Level 1 · Immediate" or "Level 2 · Emergent".',
    },
    recommendedDisposition: {
      type: Type.STRING,
      description: 'One concise line summarizing immediate clinic disposition.',
    },
    maxSafeWaitMinutes: {
      type: Type.INTEGER,
      description: 'Maximum safe waiting time in minutes (0 for Level 1, 10 for Level 2, etc.).',
    },
    summaryImpression: {
      type: Type.STRING,
      description: '2-3 sentence clinical synthesis of vitals, symptoms, and primary risk.',
    },
    redFlagsIdentified: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
      description: 'Specific clinical danger signs identified from vitals, history, or photo.',
    },
    vitalSignAlerts: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
      description: 'Abnormal vital signs with concise clinical tag.',
    },
    immediateActions: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          stepNumber: { type: Type.INTEGER },
          action: { type: Type.STRING },
          timing: { type: Type.STRING },
          resourceNote: { type: Type.STRING },
        },
        required: ['stepNumber', 'action', 'timing', 'resourceNote'],
      },
      description: '3 to 5 prioritized stabilization steps for the first 0-15 minutes.',
    },
    differentialDiagnoses: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          condition: { type: Type.STRING },
          likelihood: { type: Type.STRING },
          rationale: { type: Type.STRING },
          bedsideCheck: { type: Type.STRING },
        },
        required: ['condition', 'likelihood', 'rationale', 'bedsideCheck'],
      },
    },
    localDiagnosticsToRun: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
    },
    referralRequired: { type: Type.BOOLEAN },
    referralUrgency: {
      type: Type.STRING,
      description: 'One of: Immediate Ambulance, Same-Day Transfer, Outpatient Follow-Up, Clinic Management Only',
    },
    referralChecklist: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
    },
    sbarHandover: {
      type: Type.OBJECT,
      properties: {
        situation: { type: Type.STRING },
        background: { type: Type.STRING },
        assessment: { type: Type.STRING },
        recommendation: { type: Type.STRING },
      },
      required: ['situation', 'background', 'assessment', 'recommendation'],
    },
    cautionNotes: {
      type: Type.STRING,
      description: 'Specific medication contraindications, allergy precautions, or deterioration watchpoints.',
    },
  },
  required: [
    'acuityLevel',
    'acuityLabel',
    'recommendedDisposition',
    'maxSafeWaitMinutes',
    'summaryImpression',
    'redFlagsIdentified',
    'vitalSignAlerts',
    'immediateActions',
    'differentialDiagnoses',
    'localDiagnosticsToRun',
    'referralRequired',
    'referralUrgency',
    'referralChecklist',
    'sbarHandover',
    'cautionNotes',
  ],
};

function buildTriagePrompt(intake: PatientIntakeInput, computedAlerts: string[]): string {
  const v = intake.vitals;
  return [
    `PATIENT INTAKE RECORD:`,
    `- Name/Identifier: ${intake.patientName}`,
    `- Age & Sex: ${intake.ageValue} ${intake.ageUnit}, ${intake.sex}`,
    `- Pregnancy/Postpartum: ${intake.pregnancyStatus}`,
    `- Chief Complaint: ${intake.chiefComplaint}`,
    `- Duration: ${intake.symptomDuration || 'Not specified'}`,
    `- History & Allergies: ${intake.historyAndAllergies || 'None reported'}`,
    `- Clinician-Flagged Red Flags: ${intake.redFlagsSelected.length > 0 ? intake.redFlagsSelected.join('; ') : 'None checked'}`,
    ``,
    `VITAL SIGNS:`,
    `- Temperature: ${v.temperatureC !== null ? `${v.temperatureC} °C` : 'Not measured'}`,
    `- Heart Rate: ${v.heartRateBpm !== null ? `${v.heartRateBpm} bpm` : 'Not measured'}`,
    `- Blood Pressure: ${v.systolicBp !== null && v.diastolicBp !== null ? `${v.systolicBp}/${v.diastolicBp} mmHg` : 'Not measured'}`,
    `- Respiratory Rate: ${v.respiratoryRate !== null ? `${v.respiratoryRate} breaths/min` : 'Not measured'}`,
    `- SpO2: ${v.spo2Percent !== null ? `${v.spo2Percent}%` : 'Not measured'}`,
    `- Blood Glucose: ${v.bloodGlucoseMgDl !== null ? `${v.bloodGlucoseMgDl} mg/dL` : 'Not measured'}`,
    `- Weight: ${v.weightKg !== null ? `${v.weightKg} kg` : 'Not measured'}`,
    `- Pain Score (0-10): ${v.painScore !== null ? v.painScore : 'Not assessed'}`,
    `- Consciousness (AVPU): ${v.avpu}`,
    `- Automated Vital Alerts: ${computedAlerts.length > 0 ? computedAlerts.join('; ') : 'Within baseline ranges'}`,
    ``,
    `RURAL CLINIC CONTEXT:`,
    `- Nearest Referral Hospital: ${intake.referralDistanceKm} km (~${intake.referralTravelMinutes} minutes by ambulance)`,
    `- Available Clinic Resources: ${intake.availableResources.length > 0 ? intake.availableResources.join(', ') : 'Basic physical exam only'}`,
  ].join('\n');
}

function normalizeAcuityLevel(raw: unknown): AcuityLevel {
  const num = Number(raw);
  if (num <= 1) return 1;
  if (num === 2) return 2;
  if (num === 3) return 3;
  if (num === 4) return 4;
  return 5;
}

function getAcuityLabel(level: AcuityLevel): string {
  switch (level) {
    case 1:
      return 'Level 1 · Immediate';
    case 2:
      return 'Level 2 · Emergent';
    case 3:
      return 'Level 3 · Urgent';
    case 4:
      return 'Level 4 · Less Urgent';
    case 5:
      return 'Level 5 · Non-Urgent';
  }
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '10mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, count: patientQueue.length });
  });

  app.get('/api/patients', (_req, res) => {
    res.json({ patients: patientQueue });
  });

  app.post('/api/triage', async (req, res) => {
    try {
      const intake = req.body?.intake as PatientIntakeInput | undefined;
      if (!intake || !intake.patientName?.trim() || !intake.chiefComplaint?.trim()) {
        res.status(400).json({ error: 'Patient name and chief complaint are required for triage.' });
        return;
      }

      if (!process.env.GEMINI_API_KEY) {
        res.status(500).json({
          error: 'GEMINI_API_KEY is not configured on the server. Please add it in Settings > Secrets.',
        });
        return;
      }

      const computedAlerts = computeVitalSignAlerts(intake);
      const textPrompt = buildTriagePrompt(intake, computedAlerts);

      const parts: Array<{ text: string } | { inlineData: { mimeType: string; data: string } }> = [];
      if (intake.clinicalImageBase64 && intake.clinicalImageMimeType) {
        parts.push({
          inlineData: {
            mimeType: intake.clinicalImageMimeType,
            data: intake.clinicalImageBase64,
          },
        });
      }
      parts.push({ text: textPrompt });

      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: { parts },
        config: {
          systemInstruction: TRIAGE_SYSTEM_INSTRUCTION,
          responseMimeType: 'application/json',
          responseSchema: triageResponseSchema,
          thinkingConfig: {
            thinkingLevel: ThinkingLevel.MEDIUM,
          },
        },
      });

      const rawText = (response.text ?? '').trim();
      if (!rawText) {
        res.status(502).json({ error: 'Empty response received from Gemini clinical triage model.' });
        return;
      }

      const parsed = JSON.parse(rawText) as TriageAssessment;
      const normalizedLevel = normalizeAcuityLevel(parsed.acuityLevel);
      const assessment: TriageAssessment = {
        ...parsed,
        acuityLevel: normalizedLevel,
        acuityLabel: getAcuityLabel(normalizedLevel),
        vitalSignAlerts: Array.from(
          new Set([...(parsed.vitalSignAlerts ?? []), ...computedAlerts])
        ),
        redFlagsIdentified: parsed.redFlagsIdentified ?? [],
        immediateActions: parsed.immediateActions ?? [],
        differentialDiagnoses: parsed.differentialDiagnoses ?? [],
        localDiagnosticsToRun: parsed.localDiagnosticsToRun ?? [],
        referralChecklist: parsed.referralChecklist ?? [],
      };

      const nowIso = new Date().toISOString();
      const serial = String(Math.floor(1000 + Math.random() * 9000));
      const newRecord: PatientRecord = {
        id: `case-${Date.now()}`,
        mrn: `FC-2026-${serial}`,
        arrivedAt: nowIso,
        triagedAt: nowIso,
        status: assessment.acuityLevel === 1 ? 'In Stabilization' : 'Waiting',
        intake: {
          ...intake,
          // Keep thumbnail out of oversized persistent JSON if huge, or retain for session view
          clinicalImageBase64: intake.clinicalImageBase64,
          clinicalImageMimeType: intake.clinicalImageMimeType,
        },
        assessment,
        followUps: [],
      };

      patientQueue = [newRecord, ...patientQueue];
      saveQueue(patientQueue);

      res.status(201).json({ patient: newRecord });
    } catch (error) {
      console.error('Triage API error:', error);
      const message =
        error instanceof Error ? error.message : 'Unexpected failure running AI triage assessment.';
      res.status(500).json({ error: message });
    }
  });

  app.post('/api/triage/followup', async (req, res) => {
    try {
      const { patientId, question } = req.body as { patientId?: string; question?: string };
      if (!patientId || !question?.trim()) {
        res.status(400).json({ error: 'Patient ID and follow-up question are required.' });
        return;
      }

      const patient = patientQueue.find((p) => p.id === patientId);
      if (!patient) {
        res.status(404).json({ error: 'Patient record not found in active shift queue.' });
        return;
      }

      if (!process.env.GEMINI_API_KEY) {
        res.status(500).json({
          error: 'GEMINI_API_KEY is not configured on the server. Please add it in Settings > Secrets.',
        });
        return;
      }

      const contextPrompt = [
        `Active Rural Clinic Patient Context:`,
        buildTriagePrompt(patient.intake, patient.assessment.vitalSignAlerts),
        `Current AI Triage Assessment: ${patient.assessment.acuityLabel} — ${patient.assessment.summaryImpression}`,
        `Immediate Actions Already Proposed: ${patient.assessment.immediateActions.map((s) => s.action).join(' | ')}`,
        ``,
        `Clinician Follow-Up Question: ${question.trim()}`,
        ``,
        `Provide a concise, practical, safety-first clinical answer (3-6 sentences or bullet points) tailored to this patient's vitals, allergies, and available clinic resources.`,
      ].join('\n');

      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: contextPrompt,
        config: {
          systemInstruction:
            'You are an experienced rural emergency physician advising a clinic nurse or CHO. Be direct, practical, specific about medication/fluid safety, and clearly flag when immediate transfer is safer than local management.',
          thinkingConfig: {
            thinkingLevel: ThinkingLevel.LOW,
          },
        },
      });

      const answer = (response.text ?? '').trim();
      if (!answer) {
        res.status(502).json({ error: 'No clinical answer returned by model.' });
        return;
      }

      const entry: FollowUpEntry = {
        id: `fu-${Date.now()}`,
        question: question.trim(),
        answer,
        createdAt: new Date().toISOString(),
      };

      patient.followUps = [...patient.followUps, entry];
      saveQueue(patientQueue);

      res.json({ followUp: entry, patient });
    } catch (error) {
      console.error('Follow-up API error:', error);
      const message =
        error instanceof Error ? error.message : 'Failed to process clinical follow-up question.';
      res.status(500).json({ error: message });
    }
  });

  app.patch('/api/patients/:id', (req, res) => {
    const { id } = req.params;
    const { status, clinicianOverrideLevel, clinicianNote } = req.body as {
      status?: PatientStatus;
      clinicianOverrideLevel?: AcuityLevel | null;
      clinicianNote?: string;
    };

    const idx = patientQueue.findIndex((p) => p.id === id);
    if (idx === -1) {
      res.status(404).json({ error: 'Patient not found.' });
      return;
    }

    const updated: PatientRecord = {
      ...patientQueue[idx],
      ...(status ? { status } : {}),
      ...(clinicianOverrideLevel !== undefined
        ? { clinicianOverrideLevel: clinicianOverrideLevel ?? undefined }
        : {}),
      ...(clinicianNote !== undefined ? { clinicianNote } : {}),
    };

    patientQueue[idx] = updated;
    saveQueue(patientQueue);
    res.json({ patient: updated });
  });

  app.delete('/api/patients/:id', (req, res) => {
    const { id } = req.params;
    patientQueue = patientQueue.filter((p) => p.id !== id);
    saveQueue(patientQueue);
    res.json({ ok: true });
  });

  app.post('/api/patients/reset', (_req, res) => {
    patientQueue = structuredClone(INITIAL_PATIENT_QUEUE);
    saveQueue(patientQueue);
    res.json({ patients: patientQueue });
  });

  const isProd = process.env.NODE_ENV === 'production';
  if (isProd) {
    const distPath = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  } else {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`FieldCare Triage server listening on http://localhost:${PORT}`);
  });
}

startServer();
