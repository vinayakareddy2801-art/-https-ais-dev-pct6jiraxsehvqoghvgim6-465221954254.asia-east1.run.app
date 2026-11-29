import { Phone } from 'lucide-react';
import { useState } from 'react';
import { REFERRAL_FACILITIES, RURAL_PROTOCOLS } from '../data/presets';

export function ProtocolsDirectory() {
  const [weightKg, setWeightKg] = useState<number>(14);
  const [selectedCategory, setSelectedCategory] = useState<string>('All');

  const categories = ['All', 'Infectious / Critical', 'Maternal / Obstetric', 'Pediatric', 'Emergency'];

  const filteredProtocols = RURAL_PROTOCOLS.filter(
    (p) => selectedCategory === 'All' || p.category === selectedCategory
  );

  const safeWeight = Math.max(1, Math.min(180, weightKg || 1));
  const fluidBolus20 = Math.round(safeWeight * 20);
  const paracetamol15 = Math.round(safeWeight * 15);
  const epiImMg = Number((safeWeight * 0.01).toFixed(2));
  const epiCappedMg = Math.min(0.5, epiImMg);
  const ceftriaxone50 = Math.min(2000, Math.round(safeWeight * 50));

  return (
    <div className="space-y-6">
      <div className="bg-white border border-slate-200 rounded-lg p-5 sm:p-6">
        <h1 className="font-display text-xl font-bold text-slate-900">
          Rural Emergency Protocols & Referral Directory
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Weight-based emergency dosing reference, WHO/IMCI stabilization guides, and regional referral centers.
        </p>

        {/* Interactive Weight-Based Dosing Calculator */}
        <div className="mt-5 pt-5 border-t border-slate-200 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div>
              <h2 className="font-display text-sm font-semibold text-slate-900">
                Weight-Based Emergency Dosing Calculator
              </h2>
              <p className="text-xs text-slate-500">
                Enter patient weight to verify acute resuscitation fluid and first-dose medication volumes.
              </p>
            </div>
            <label className="flex items-center gap-2.5">
              <span className="text-xs font-medium text-slate-700 whitespace-nowrap">
                Patient Weight (kg)
              </span>
              <input
                type="number"
                min={1}
                max={180}
                step="0.5"
                value={weightKg}
                onChange={(e) => setWeightKg(Number(e.target.value))}
                className="w-24 px-3 py-1.5 text-sm font-mono tabular-nums border border-slate-300 rounded-md focus:outline-none focus:border-teal-700"
              />
            </label>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <div className="p-3.5 border border-slate-200 rounded-md bg-slate-50/70">
              <div className="text-xs text-slate-600">Isotonic Fluid Bolus (20 mL/kg)</div>
              <div className="mt-1 font-mono text-lg font-bold tabular-nums text-slate-900">
                {fluidBolus20} mL
              </div>
              <div className="mt-0.5 text-[11px] text-slate-500">
                Ringer Lactate or 0.9% NaCl
              </div>
            </div>
            <div className="p-3.5 border border-slate-200 rounded-md bg-slate-50/70">
              <div className="text-xs text-slate-600">IM Epinephrine 1:1000 (0.01 mg/kg)</div>
              <div className="mt-1 font-mono text-lg font-bold tabular-nums text-slate-900">
                {epiCappedMg} mg ({epiCappedMg} mL)
              </div>
              <div className="mt-0.5 text-[11px] text-slate-500">
                Capped at 0.5 mg per dose
              </div>
            </div>
            <div className="p-3.5 border border-slate-200 rounded-md bg-slate-50/70">
              <div className="text-xs text-slate-600">Paracetamol Oral/IV (15 mg/kg)</div>
              <div className="mt-1 font-mono text-lg font-bold tabular-nums text-slate-900">
                {Math.min(1000, paracetamol15)} mg
              </div>
              <div className="mt-0.5 text-[11px] text-slate-500">
                Capped at 1000 mg per dose
              </div>
            </div>
            <div className="p-3.5 border border-slate-200 rounded-md bg-slate-50/70">
              <div className="text-xs text-slate-600">Ceftriaxone Sepsis Dose (50 mg/kg)</div>
              <div className="mt-1 font-mono text-lg font-bold tabular-nums text-slate-900">
                {ceftriaxone50} mg
              </div>
              <div className="mt-0.5 text-[11px] text-slate-500">
                Capped at 2000 mg IV/IM
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Regional Referral Hospitals */}
      <div className="bg-white border border-slate-200 rounded-lg p-5 sm:p-6 space-y-4">
        <h2 className="font-display text-base font-bold text-slate-900">
          Regional Referral & Ambulance Directory
        </h2>
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          {REFERRAL_FACILITIES.map((facility) => (
            <div
              key={facility.id}
              className="p-4 border border-slate-200 rounded-md flex flex-col justify-between gap-3"
            >
              <div className="space-y-1.5">
                <div className="text-xs text-slate-500">{facility.tier}</div>
                <h3 className="font-display text-sm font-bold text-slate-900">
                  {facility.name}
                </h3>
                <div className="font-mono text-xs tabular-nums text-teal-800 font-medium">
                  {facility.distanceKm} km · ~{facility.travelMinutes} min transit
                </div>
                <p className="text-xs text-slate-600 pt-1 leading-relaxed">
                  {facility.capabilities.join(' · ')}
                </p>
              </div>
              <div className="pt-3 border-t border-slate-100 flex items-center justify-between text-xs">
                <span className="font-mono text-slate-800 flex items-center gap-1.5">
                  <Phone className="w-3.5 h-3.5 text-teal-700" aria-hidden="true" />
                  {facility.phone}
                </span>
                <span className="text-slate-600">
                  {facility.ambulanceAvailable ? '108 Dispatch Ready' : 'No Dispatch'}
                </span>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Clinical Protocols */}
      <div className="bg-white border border-slate-200 rounded-lg p-5 sm:p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <h2 className="font-display text-base font-bold text-slate-900">
            Field Stabilization Reference Protocols
          </h2>
          <div className="flex flex-wrap gap-1 p-1 bg-slate-100 rounded-md">
            {categories.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setSelectedCategory(cat)}
                className={`px-2.5 py-1 text-xs font-medium rounded transition-colors whitespace-nowrap cursor-pointer ${
                  selectedCategory === cat
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filteredProtocols.map((protocol) => (
            <article
              key={protocol.id}
              className="p-4 border border-slate-200 rounded-md space-y-3"
            >
              <div>
                <div className="text-xs text-slate-500">{protocol.category}</div>
                <h3 className="font-display text-base font-bold text-slate-900 mt-0.5">
                  {protocol.title}
                </h3>
                <p className="mt-1 text-xs text-slate-700">
                  <strong className="text-slate-900">Trigger:</strong>{' '}
                  {protocol.triggerCriteria}
                </p>
              </div>

              <div>
                <h4 className="text-xs font-semibold text-slate-800 mb-1">
                  Immediate Actions
                </h4>
                <ul className="space-y-1 text-xs text-slate-700">
                  {protocol.immediateSteps.map((step, i) => (
                    <li key={i} className="flex items-start gap-2">
                      <span className="font-mono text-teal-700">{i + 1}.</span>
                      <span>{step}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div>
                <h4 className="text-xs font-semibold text-slate-800 mb-1">
                  Medications & Fluids
                </h4>
                <ul className="space-y-1 text-xs text-slate-700">
                  {protocol.medicationsAndDosing.map((med, i) => (
                    <li key={i}>• {med}</li>
                  ))}
                </ul>
              </div>

              <div className="pt-2 border-t border-slate-100 text-xs text-red-800">
                <strong>Transfer Trigger:</strong> {protocol.transferCriteria}
              </div>
            </article>
          ))}
        </div>
      </div>
    </div>
  );
}
