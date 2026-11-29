export type AcuityLevel = 1 | 2 | 3 | 4 | 5;

export type PatientStatus =
  | 'Waiting'
  | 'In Stabilization'
  | 'Referred / Transferred'
  | 'Discharged';

export type AvpuStatus = 'Alert' | 'Verbal' | 'Pain' | 'Unresponsive';

export type SexOption = 'Female' | 'Male' | 'Other';

export interface VitalSigns {
  temperatureC: number | null;
  heartRateBpm: number | null;
  systolicBp: number | null;
  diastolicBp: number | null;
  respiratoryRate: number | null;
  spo2Percent: number | null;
  bloodGlucoseMgDl: number | null;
  weightKg: number | null;
  painScore: number | null;
  avpu: AvpuStatus;
}

export interface PatientIntakeInput {
  patientName: string;
  ageValue: number;
  ageUnit: 'years' | 'months';
  sex: SexOption;
  pregnancyStatus: 'Not Applicable' | 'Pregnant' | 'Postpartum (<6 wks)' | 'Unknown';
  chiefComplaint: string;
  symptomDuration: string;
  historyAndAllergies: string;
  redFlagsSelected: string[];
  availableResources: string[];
  referralDistanceKm: number;
  referralTravelMinutes: number;
  vitals: VitalSigns;
  clinicalImageBase64?: string;
  clinicalImageMimeType?: string;
}

export interface DifferentialConsideration {
  condition: string;
  likelihood: 'High' | 'Moderate' | 'Low';
  rationale: string;
  bedsideCheck: string;
}

export interface StabilizationStep {
  stepNumber: number;
  action: string;
  timing: string;
  resourceNote: string;
}

export interface TriageAssessment {
  acuityLevel: AcuityLevel;
  acuityLabel: string;
  recommendedDisposition: string;
  maxSafeWaitMinutes: number;
  summaryImpression: string;
  redFlagsIdentified: string[];
  vitalSignAlerts: string[];
  immediateActions: StabilizationStep[];
  differentialDiagnoses: DifferentialConsideration[];
  localDiagnosticsToRun: string[];
  referralRequired: boolean;
  referralUrgency: 'Immediate Ambulance' | 'Same-Day Transfer' | 'Outpatient Follow-Up' | 'Clinic Management Only';
  referralChecklist: string[];
  sbarHandover: {
    situation: string;
    background: string;
    assessment: string;
    recommendation: string;
  };
  cautionNotes: string;
}

export interface FollowUpEntry {
  id: string;
  question: string;
  answer: string;
  createdAt: string;
}

export interface PatientRecord {
  id: string;
  mrn: string;
  arrivedAt: string;
  triagedAt: string;
  status: PatientStatus;
  clinicianOverrideLevel?: AcuityLevel;
  clinicianNote?: string;
  intake: PatientIntakeInput;
  assessment: TriageAssessment;
  followUps: FollowUpEntry[];
}

export interface IntakePreset {
  id: string;
  title: string;
  subtitle: string;
  intake: PatientIntakeInput;
}

export interface RuralProtocol {
  id: string;
  title: string;
  category: string;
  triggerCriteria: string;
  immediateSteps: string[];
  medicationsAndDosing: string[];
  transferCriteria: string;
}

export interface ReferralFacility {
  id: string;
  name: string;
  tier: string;
  distanceKm: number;
  travelMinutes: number;
  phone: string;
  capabilities: string[];
  ambulanceAvailable: boolean;
}
