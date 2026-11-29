import { Search } from 'lucide-react';
import { useMemo, useState } from 'react';
import type { PatientRecord } from '../types/triage';
import {
  formatWaitMinutes,
  getAcuityMeta,
  getEffectiveAcuity,
} from '../utils/clinical';

interface QueueSidebarProps {
  patients: PatientRecord[];
  selectedId: string | null;
  onSelectPatient: (id: string) => void;
  onNewPatient: () => void;
}

type QueueFilter = 'all' | 'critical' | 'urgent' | 'routine';

export function QueueSidebar({
  patients,
  selectedId,
  onSelectPatient,
  onNewPatient,
}: QueueSidebarProps) {
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<QueueFilter>('all');

  const sortedAndFiltered = useMemo(() => {
    const query = search.trim().toLowerCase();
    return [...patients]
      .filter((p) => {
        const level = getEffectiveAcuity(p);
        if (filter === 'critical' && level > 2) return false;
        if (filter === 'urgent' && level !== 3) return false;
        if (filter === 'routine' && level < 4) return false;

        if (!query) return true;
        return (
          p.intake.patientName.toLowerCase().includes(query) ||
          p.mrn.toLowerCase().includes(query) ||
          p.intake.chiefComplaint.toLowerCase().includes(query)
        );
      })
      .sort((a, b) => {
        const activeOrder = (status: string) =>
          status === 'Discharged' || status === 'Referred / Transferred' ? 1 : 0;
        const statusDiff = activeOrder(a.status) - activeOrder(b.status);
        if (statusDiff !== 0) return statusDiff;

        const levelDiff = getEffectiveAcuity(a) - getEffectiveAcuity(b);
        if (levelDiff !== 0) return levelDiff;

        return new Date(a.arrivedAt).getTime() - new Date(b.arrivedAt).getTime();
      });
  }, [patients, search, filter]);

  const filterTabs: Array<{ id: QueueFilter; label: string }> = [
    { id: 'all', label: 'All' },
    { id: 'critical', label: 'Critical 1–2' },
    { id: 'urgent', label: 'Urgent 3' },
    { id: 'routine', label: 'Routine 4–5' },
  ];

  return (
    <aside className="no-print w-full lg:w-[360px] shrink-0 bg-white border border-slate-200 rounded-lg flex flex-col overflow-hidden">
      <div className="p-4 border-b border-slate-200 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h2 className="font-display text-sm font-semibold text-slate-900">
            Clinic Triage Queue
          </h2>
          <span className="font-mono text-xs tabular-nums text-slate-500">
            {patients.length} patients
          </span>
        </div>

        <div className="relative">
          <Search
            className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
            aria-hidden="true"
          />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search name, MRN, complaint"
            aria-label="Search triage queue"
            className="w-full pl-9 pr-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-md text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-teal-700 focus:bg-white"
          />
        </div>

        <div className="grid grid-cols-4 gap-1 p-1 bg-slate-100 rounded-md">
          {filterTabs.map((tab) => {
            const active = filter === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setFilter(tab.id)}
                className={`px-2 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap truncate cursor-pointer ${
                  active
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>
      </div>

      <div className="flex-1 divide-y divide-slate-100 overflow-y-auto max-h-[540px] lg:max-h-[calc(100vh-230px)]">
        {sortedAndFiltered.length === 0 ? (
          <div className="p-6 text-center space-y-3">
            <p className="text-sm text-slate-600">
              No patients match the current queue filter.
            </p>
            <button
              type="button"
              onClick={onNewPatient}
              className="px-4 py-2 text-xs font-semibold text-teal-700 border border-teal-700 rounded-md hover:bg-teal-50 transition-colors cursor-pointer"
            >
              Intake New Patient
            </button>
          </div>
        ) : (
          sortedAndFiltered.map((patient) => {
            const level = getEffectiveAcuity(patient);
            const meta = getAcuityMeta(level);
            const isSelected = patient.id === selectedId;
            const v = patient.intake.vitals;

            return (
              <button
                key={patient.id}
                type="button"
                onClick={() => onSelectPatient(patient.id)}
                className={`w-full text-left px-4 py-3.5 transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-inset focus-visible:outline-teal-700 ${
                  isSelected ? 'bg-teal-50/60' : 'bg-white hover:bg-slate-50'
                }`}
              >
                <div className="flex items-baseline justify-between gap-2">
                  <span className="font-display text-sm font-semibold text-slate-900 truncate">
                    {patient.intake.patientName}
                  </span>
                  <span
                    className={`text-xs font-semibold whitespace-nowrap shrink-0 ${meta.textClass}`}
                  >
                    {meta.shortLabel}
                  </span>
                </div>

                <div className="mt-1 flex items-center gap-1.5 text-xs text-slate-500">
                  <span className="font-mono tabular-nums">{patient.mrn}</span>
                  <span aria-hidden="true">·</span>
                  <span className="tabular-nums">
                    {patient.intake.ageValue}
                    {patient.intake.ageUnit === 'months' ? 'mo' : 'y'}{' '}
                    {patient.intake.sex.charAt(0)}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>{patient.status}</span>
                </div>

                <p className="mt-1.5 text-xs text-slate-700 line-clamp-2 leading-relaxed">
                  {patient.intake.chiefComplaint}
                </p>

                <div className="mt-2 flex items-center justify-between text-[11px] font-mono tabular-nums text-slate-500">
                  <span>
                    SpO2 {v.spo2Percent ?? '--'}% · HR {v.heartRateBpm ?? '--'} · BP{' '}
                    {v.systolicBp ?? '--'}/{v.diastolicBp ?? '--'}
                  </span>
                  <span>Wait {formatWaitMinutes(patient.arrivedAt)}</span>
                </div>
              </button>
            );
          })
        )}
      </div>
    </aside>
  );
}
