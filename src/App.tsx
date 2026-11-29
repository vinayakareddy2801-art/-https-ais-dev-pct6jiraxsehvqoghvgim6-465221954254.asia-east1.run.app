/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { AlertCircle, Loader2, Stethoscope } from 'lucide-react';
import { useEffect, useState } from 'react';
import { IntakeForm } from './components/IntakeForm';
import { PatientChart } from './components/PatientChart';
import { ProtocolsDirectory } from './components/ProtocolsDirectory';
import { QueueSidebar } from './components/QueueSidebar';
import { ShiftSummary } from './components/ShiftSummary';
import { TopBar, type AppView } from './components/TopBar';
import type {
  AcuityLevel,
  PatientIntakeInput,
  PatientRecord,
  PatientStatus,
} from './types/triage';

export default function App() {
  const [activeView, setActiveView] = useState<AppView>('queue');
  const [patients, setPatients] = useState<PatientRecord[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [isLoadingQueue, setIsLoadingQueue] = useState(true);
  const [queueError, setQueueError] = useState<string | null>(null);
  const [isSubmittingTriage, setIsSubmittingTriage] = useState(false);
  const [triageError, setTriageError] = useState<string | null>(null);

  const loadPatients = async () => {
    setIsLoadingQueue(true);
    setQueueError(null);
    try {
      const res = await fetch('/api/patients');
      if (!res.ok) {
        throw new Error(`Failed to load patient queue (${res.status})`);
      }
      const data = (await res.json()) as { patients: PatientRecord[] };
      setPatients(data.patients);
      if (data.patients.length > 0) {
        setSelectedId((prev) =>
          prev && data.patients.some((p) => p.id === prev)
            ? prev
            : data.patients[0].id
        );
      } else {
        setSelectedId(null);
      }
    } catch (err) {
      setQueueError(
        err instanceof Error ? err.message : 'Unable to connect to triage server.'
      );
    } finally {
      setIsLoadingQueue(false);
    }
  };

  useEffect(() => {
    loadPatients();
  }, []);

  const selectedPatient =
    patients.find((p) => p.id === selectedId) ?? patients[0] ?? null;

  const handleSubmitIntake = async (intake: PatientIntakeInput) => {
    setIsSubmittingTriage(true);
    setTriageError(null);
    try {
      const res = await fetch('/api/triage', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ intake }),
      });
      const payload = (await res.json()) as {
        patient?: PatientRecord;
        error?: string;
      };
      if (!res.ok || !payload.patient) {
        throw new Error(
          payload.error || `AI triage request failed (${res.status}).`
        );
      }
      const created = payload.patient;
      setPatients((prev) => [created, ...prev]);
      setSelectedId(created.id);
      setActiveView('queue');
    } catch (err) {
      setTriageError(
        err instanceof Error
          ? err.message
          : 'Failed to generate AI clinical triage assessment.'
      );
    } finally {
      setIsSubmittingTriage(false);
    }
  };

  const handleUpdatePatient = async (
    id: string,
    patch: {
      status?: PatientStatus;
      clinicianOverrideLevel?: AcuityLevel | null;
      clinicianNote?: string;
    }
  ) => {
    const res = await fetch(`/api/patients/${id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(patch),
    });
    if (!res.ok) {
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      throw new Error(data.error || 'Failed to update patient status.');
    }
    const data = (await res.json()) as { patient: PatientRecord };
    setPatients((prev) =>
      prev.map((p) => (p.id === id ? data.patient : p))
    );
  };

  const handleAskFollowUp = async (patientId: string, question: string) => {
    const res = await fetch('/api/triage/followup', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ patientId, question }),
    });
    const data = (await res.json()) as {
      patient?: PatientRecord;
      error?: string;
    };
    if (!res.ok || !data.patient) {
      throw new Error(data.error || 'Follow-up consultation failed.');
    }
    setPatients((prev) =>
      prev.map((p) => (p.id === patientId ? data.patient! : p))
    );
  };

  const handleRemovePatient = async (id: string) => {
    const res = await fetch(`/api/patients/${id}`, { method: 'DELETE' });
    if (!res.ok) return;
    setPatients((prev) => {
      const next = prev.filter((p) => p.id !== id);
      if (selectedId === id) {
        setSelectedId(next[0]?.id ?? null);
      }
      return next;
    });
  };

  const handleResetDemoQueue = async () => {
    const res = await fetch('/api/patients/reset', { method: 'POST' });
    if (!res.ok) return;
    const data = (await res.json()) as { patients: PatientRecord[] };
    setPatients(data.patients);
    setSelectedId(data.patients[0]?.id ?? null);
    setActiveView('queue');
  };

  const startNewPatient = () => {
    setTriageError(null);
    setActiveView('intake');
  };

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900">
      <TopBar
        activeView={activeView}
        onNavigate={(view) => {
          setTriageError(null);
          setActiveView(view);
        }}
        onStartNewPatient={startNewPatient}
      />

      <main className="flex-1 w-full max-w-[1440px] mx-auto px-4 sm:px-6 py-5 sm:py-6">
        {queueError && (
          <div
            role="alert"
            className="mb-5 flex items-center justify-between gap-4 p-4 bg-red-50 border border-red-200 rounded-md text-sm text-red-800"
          >
            <div className="flex items-center gap-2.5">
              <AlertCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>{queueError}</span>
            </div>
            <button
              type="button"
              onClick={loadPatients}
              className="px-3 py-1.5 text-xs font-semibold bg-white border border-red-300 rounded-md hover:bg-red-50 cursor-pointer"
            >
              Retry
            </button>
          </div>
        )}

        {activeView === 'intake' && (
          <IntakeForm
            onSubmitIntake={handleSubmitIntake}
            onCancel={() => setActiveView('queue')}
            isSubmitting={isSubmittingTriage}
            errorMessage={triageError}
          />
        )}

        {activeView === 'protocols' && <ProtocolsDirectory />}

        {activeView === 'summary' && (
          <ShiftSummary
            patients={patients}
            onSelectPatient={(id) => {
              setSelectedId(id);
              setActiveView('queue');
            }}
            onResetDemoQueue={handleResetDemoQueue}
          />
        )}

        {activeView === 'queue' && (
          <div className="flex flex-col lg:flex-row items-start gap-6">
            <QueueSidebar
              patients={patients}
              selectedId={selectedPatient?.id ?? null}
              onSelectPatient={(id) => setSelectedId(id)}
              onNewPatient={startNewPatient}
            />

            <div className="flex-1 w-full min-w-0">
              {isLoadingQueue ? (
                <div className="bg-white border border-slate-200 rounded-lg p-12 flex flex-col items-center justify-center gap-3 text-slate-600">
                  <Loader2 className="w-6 h-6 animate-spin text-teal-700" />
                  <p className="text-sm">Loading active clinic triage queue...</p>
                </div>
              ) : selectedPatient ? (
                <PatientChart
                  key={selectedPatient.id}
                  patient={selectedPatient}
                  onUpdatePatient={handleUpdatePatient}
                  onAskFollowUp={handleAskFollowUp}
                  onRemovePatient={handleRemovePatient}
                />
              ) : (
                <div className="bg-white border border-slate-200 rounded-lg p-10 text-center space-y-4">
                  <div className="mx-auto w-10 h-10 rounded-full bg-teal-50 border border-teal-200 flex items-center justify-center text-teal-700">
                    <Stethoscope className="w-5 h-5" aria-hidden="true" />
                  </div>
                  <div className="space-y-1">
                    <h2 className="font-display text-lg font-bold text-slate-900">
                      No Active Patients in Queue
                    </h2>
                    <p className="text-sm text-slate-600 max-w-md mx-auto">
                      Start a new patient triage intake to run AI acuity stratification, vital-sign screening, and SBAR referral preparation.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={startNewPatient}
                    className="px-4 py-2 text-sm font-semibold text-white bg-teal-700 rounded-md hover:bg-teal-800 transition-colors cursor-pointer"
                  >
                    Start New Patient Triage
                  </button>
                </div>
              )}
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
