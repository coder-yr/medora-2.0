import React, { useState, useEffect } from 'react';
import { X, Search, UserPlus, Users, AlertTriangle, Stethoscope } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import type { Patient } from '../types/patient';
import type { Doctor } from '../types/doctor';

interface QuickPatientModalProps {
  isOpen: boolean;
  onClose: () => void;
  doctors: Doctor[];
  initialSearchQuery?: string;
  defaultAction?: 'walk_in' | 'register_only';
  onCompleted: (result: { patient: Patient; appointment?: any }) => void;
}

export const QuickPatientModal: React.FC<QuickPatientModalProps> = ({
  isOpen,
  onClose,
  doctors,
  initialSearchQuery = '',
  defaultAction = 'walk_in',
  onCompleted,
}) => {
  const { token, apiBaseUrl, activeBranchId, organizationEdition } = useAuth();
  const isClinic = organizationEdition === 'CLINIC';

  const [lookupQuery, setLookupQuery] = useState(initialSearchQuery);
  const [matches, setMatches] = useState<Patient[]>([]);
  const [searching, setSearching] = useState(false);
  const [selectedPatient, setSelectedPatient] = useState<Patient | null>(null);
  const [mode, setMode] = useState<'lookup' | 'new'>('lookup');

  // Minimal Quick Registration Fields
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [age, setAge] = useState('');
  const [birthdate, setBirthdate] = useState('');
  const [sex, setSex] = useState<'male' | 'female' | 'other'>('male');
  const [city, setCity] = useState('');
  const [showMore, setShowMore] = useState(false);

  // Optional immediate Walk-in Check-in
  const [createWalkIn, setCreateWalkIn] = useState(defaultAction === 'walk_in');
  const [doctorId, setDoctorId] = useState(doctors[0]?.id ? String(doctors[0].id) : '');
  const [reason, setReason] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    setLookupQuery(initialSearchQuery);
    setSelectedPatient(null);
    setError(null);
    setMode('lookup');
    if (doctors.length > 0 && !doctorId) {
      setDoctorId(String(doctors[0].id));
    }
  }, [isOpen, initialSearchQuery, doctors, doctorId]);

  useEffect(() => {
    if (!isOpen || !token) return;
    const q = lookupQuery.trim();
    if (q.length < 2) {
      setMatches([]);
      return;
    }

    const timer = setTimeout(async () => {
      setSearching(true);
      try {
        const url = new URL(`${apiBaseUrl}/api/v1/patients`);
        url.searchParams.set('q', q);
        url.searchParams.set('limit', '12');
        if (activeBranchId) url.searchParams.set('branchId', activeBranchId);

        const res = await fetch(url.toString(), {
          headers: { Authorization: `Bearer ${token}` },
        });
        const json = await res.json();
        const rows = Array.isArray(json.data?.items)
          ? json.data.items
          : Array.isArray(json.data)
            ? json.data
            : [];
        setMatches(rows);
      } catch {
        setMatches([]);
      } finally {
        setSearching(false);
      }
    }, 220);

    return () => clearTimeout(timer);
  }, [isOpen, lookupQuery, token, apiBaseUrl, activeBranchId]);

  if (!isOpen) return null;

  const isDigitsQuery = /^\+?\d[\d\s-]{4,}$/.test(lookupQuery.trim());

  const startNewFamilyMember = () => {
    setSelectedPatient(null);
    setMode('new');
    if (isDigitsQuery) {
      setPhone(lookupQuery.trim());
    } else if (lookupQuery.trim() && !name) {
      setName(lookupQuery.trim());
    }
  };

  const handleConfirmExisting = async (patient: Patient) => {
    if (!createWalkIn) {
      onCompleted({ patient });
      onClose();
      return;
    }
    if (!doctorId) {
      setError('Select a doctor for the walk-in visit, or uncheck Walk-In.');
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      const res = await fetch(`${apiBaseUrl}/api/v1/appointments/walk-in`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          patient: patient.id,
          doctor: doctorId,
          reason: reason.trim() || undefined,
          branchId: activeBranchId ? Number(activeBranchId) : undefined,
        }),
      });
      const json = await res.json();
      if (res.ok && json.success) {
        onCompleted({ patient, appointment: json.data });
        onClose();
      } else {
        setError(json.error?.message || json.message || 'Could not add walk-in visit.');
      }
    } catch {
      setError('Network error checking in walk-in patient.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleSubmitNew = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setError('Patient full name is required.');
      return;
    }
    if (createWalkIn && !doctorId) {
      setError('Please select a consulting doctor.');
      return;
    }

    setSubmitting(true);
    setError(null);
    try {
      const patientPayload = {
        name: name.trim(),
        phone: phone.trim() || undefined,
        age: age.trim() || undefined,
        birthdate: birthdate || undefined,
        sex,
        city: city.trim() || undefined,
        branchId: activeBranchId ? Number(activeBranchId) : undefined,
      };

      if (createWalkIn && doctorId) {
        const res = await fetch(`${apiBaseUrl}/api/v1/appointments/walk-in`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({
            doctor: doctorId,
            reason: reason.trim() || undefined,
            branchId: activeBranchId ? Number(activeBranchId) : undefined,
            newPatient: patientPayload,
          }),
        });
        const json = await res.json();
        if (res.ok && json.success && json.data) {
          onCompleted({
            patient: json.data.patient || {
              id: json.data.patientId,
              patientId: '',
              name: name.trim(),
              phone: phone.trim(),
            },
            appointment: json.data,
          });
          onClose();
          return;
        }
        const msg = json.error?.message || json.message || 'Walk-in registration failed.';
        setError(Array.isArray(msg) ? msg.join(', ') : msg);
      } else {
        const res = await fetch(`${apiBaseUrl}/api/v1/patients`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify(patientPayload),
        });
        const json = await res.json();
        if (res.ok && json.success && json.data) {
          onCompleted({ patient: json.data });
          onClose();
          return;
        }
        const msg = json.error?.message || json.message || 'Patient registration failed.';
        setError(Array.isArray(msg) ? msg.join(', ') : msg);
      }
    } catch {
      setError('Network error communicating with server.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        background: 'rgba(15, 23, 42, 0.55)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        zIndex: 110,
        padding: 16,
      }}
    >
      <div
        className="card"
        style={{
          width: '100%',
          maxWidth: 620,
          background: '#FFFFFF',
          borderRadius: 12,
          padding: 24,
          maxHeight: '90vh',
          overflowY: 'auto',
          border: '1px solid #E2E8F0',
        }}
      >
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            marginBottom: 16,
            paddingBottom: 12,
            borderBottom: '1px solid #E2E8F0',
          }}
        >
          <div>
            <h3 style={{ margin: 0, fontSize: 18, fontWeight: 700, color: '#0F172A' }}>
              {mode === 'lookup' ? 'Find Patient or Family Member' : 'Quick Patient Registration'}
            </h3>
            <p style={{ margin: '2px 0 0 0', fontSize: 12.5, color: '#475569' }}>
              {isClinic
                ? 'Search by mobile number (+91) to pick a family member, or register in seconds.'
                : 'Search existing records or register a quick walk-in patient.'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#64748B' }}
            aria-label="Close modal"
          >
            <X size={20} />
          </button>
        </div>

        {error && (
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 8,
              padding: '10px 12px',
              borderRadius: 8,
              background: '#FEF2F2',
              border: '1px solid #FECACA',
              color: '#DC2626',
              fontSize: 13,
              marginBottom: 14,
            }}
          >
            <AlertTriangle size={16} />
            <span>{error}</span>
          </div>
        )}

        {/* Walk-in Toggle + Doctor */}
        <div
          style={{
            background: '#F0FDFA',
            border: '1px solid #CCFBF1',
            borderRadius: 8,
            padding: 12,
            marginBottom: 16,
          }}
        >
          <label
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 8,
              fontSize: 13,
              fontWeight: 700,
              color: '#0F766E',
              cursor: 'pointer',
            }}
          >
            <input
              type="checkbox"
              checked={createWalkIn}
              onChange={(e) => setCreateWalkIn(e.target.checked)}
            />
            <Stethoscope size={15} />
            Add directly to Today’s OPD Queue (Walk-In Token)
          </label>

          {createWalkIn && (
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10, marginTop: 10 }}>
              <div>
                <label className="form-label" style={{ fontSize: 11.5 }}>Consulting Doctor *</label>
                <select
                  className="form-select"
                  value={doctorId}
                  onChange={(e) => setDoctorId(e.target.value)}
                >
                  {doctors.length === 0 && <option value="">No doctors available</option>}
                  {doctors.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.name}{d.department ? ` (${d.department})` : ''}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="form-label" style={{ fontSize: 11.5 }}>Chief Complaint (Optional)</label>
                <input
                  type="text"
                  className="form-input"
                  placeholder="e.g. Fever & cough 2 days"
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                />
              </div>
            </div>
          )}
        </div>

        {/* Mode Switch */}
        <div style={{ display: 'flex', gap: 8, marginBottom: 16 }}>
          <button
            type="button"
            className={mode === 'lookup' ? 'btn btn-primary' : 'btn btn-secondary'}
            style={{ flex: 1, fontSize: 13 }}
            onClick={() => setMode('lookup')}
          >
            <Search size={15} /> Mobile / Name Lookup
          </button>
          <button
            type="button"
            className={mode === 'new' ? 'btn btn-primary' : 'btn btn-secondary'}
            style={{ flex: 1, fontSize: 13 }}
            onClick={startNewFamilyMember}
          >
            <UserPlus size={15} /> Register New Patient
          </button>
        </div>

        {mode === 'lookup' ? (
          <div>
            <div style={{ position: 'relative', marginBottom: 12 }}>
              <input
                type="text"
                className="form-input"
                autoFocus
                placeholder="Enter mobile number (+91 98204...), patient name, or MRN..."
                value={lookupQuery}
                onChange={(e) => {
                  setLookupQuery(e.target.value);
                  setSelectedPatient(null);
                }}
                style={{ paddingLeft: 36 }}
              />
              <Search size={16} style={{ position: 'absolute', left: 11, top: 12, color: '#64748B' }} />
            </div>

            {searching ? (
              <div style={{ padding: 20, textAlign: 'center', fontSize: 13, color: '#475569' }}>
                Searching clinic patients...
              </div>
            ) : matches.length > 0 ? (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', fontSize: 12, color: '#475569', fontWeight: 600 }}>
                  <span style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                    <Users size={14} /> Matching Patients / Family Members ({matches.length})
                  </span>
                  <button
                    type="button"
                    onClick={startNewFamilyMember}
                    style={{
                      background: 'none',
                      border: 'none',
                      color: '#0F766E',
                      fontWeight: 700,
                      fontSize: 12,
                      cursor: 'pointer',
                    }}
                  >
                    + Add New Family Member{isDigitsQuery ? ` (${lookupQuery.trim()})` : ''}
                  </button>
                </div>

                {matches.map((p) => {
                  const isPicked = selectedPatient?.id === p.id;
                  return (
                    <div
                      key={p.id}
                      onClick={() => setSelectedPatient(p)}
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        padding: '10px 12px',
                        borderRadius: 8,
                        border: isPicked ? '2px solid #0F766E' : '1px solid #E2E8F0',
                        background: isPicked ? '#F0FDFA' : '#FFFFFF',
                        cursor: 'pointer',
                      }}
                    >
                      <div>
                        <div style={{ fontWeight: 700, fontSize: 14, color: '#0F172A' }}>
                          {p.name}
                          <span style={{ marginLeft: 8, fontSize: 11.5, fontWeight: 600, color: '#0F766E' }}>
                            #{p.patientId || p.id}
                          </span>
                        </div>
                        <div style={{ fontSize: 12, color: '#475569', marginTop: 2 }}>
                          {p.age ? `${p.age} yrs` : 'Age N/A'} • {(p.sex || 'N/A').toUpperCase()} • {p.phone || 'No phone'}
                          {p.city ? ` • ${p.city}` : ''}
                        </div>
                      </div>
                      <button
                        type="button"
                        className="btn btn-primary"
                        disabled={submitting}
                        style={{ padding: '6px 12px', fontSize: 12.5 }}
                        onClick={(e) => {
                          e.stopPropagation();
                          handleConfirmExisting(p);
                        }}
                      >
                        {createWalkIn ? 'Select & Check-In' : 'Select'}
                      </button>
                    </div>
                  );
                })}
              </div>
            ) : lookupQuery.trim().length >= 2 ? (
              <div
                style={{
                  padding: 20,
                  textAlign: 'center',
                  background: '#F8FAFC',
                  borderRadius: 8,
                  border: '1px dashed #CBD5E1',
                }}
              >
                <p style={{ margin: '0 0 10px 0', fontSize: 13, color: '#475569' }}>
                  No patient matched <strong>"{lookupQuery}"</strong>.
                </p>
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={startNewFamilyMember}
                >
                  <UserPlus size={15} /> Register New Patient{isDigitsQuery ? ` with ${lookupQuery.trim()}` : ''}
                </button>
              </div>
            ) : (
              <div style={{ padding: 16, textAlign: 'center', fontSize: 12.5, color: '#64748B' }}>
                Type at least 2 characters (e.g. mobile digits or name) to find patients & family members.
              </div>
            )}
          </div>
        ) : (
          <form onSubmit={handleSubmitNew} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
              <div>
                <label className="form-label">Patient Name *</label>
                <input
                  type="text"
                  className="form-input"
                  required
                  placeholder="e.g. Rajeshwari Kulkarni"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                />
              </div>
              <div>
                <label className="form-label">Mobile Number (+91)</label>
                <input
                  type="tel"
                  className="form-input"
                  placeholder="+91 98204 11220"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                />
              </div>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
              <div>
                <label className="form-label">Age (Years)</label>
                <input
                  type="number"
                  min={0}
                  max={120}
                  className="form-input"
                  placeholder="e.g. 34"
                  value={age}
                  onChange={(e) => setAge(e.target.value)}
                />
              </div>
              <div>
                <label className="form-label">Gender</label>
                <select
                  className="form-select"
                  value={sex}
                  onChange={(e) => setSex(e.target.value as 'male' | 'female' | 'other')}
                >
                  <option value="male">Male</option>
                  <option value="female">Female</option>
                  <option value="other">Other</option>
                </select>
              </div>
            </div>

            <div>
              <button
                type="button"
                onClick={() => setShowMore(!showMore)}
                style={{
                  background: 'none',
                  border: 'none',
                  padding: 0,
                  color: '#0F766E',
                  fontSize: 12.5,
                  fontWeight: 600,
                  cursor: 'pointer',
                }}
              >
                {showMore ? 'Hide optional details' : '+ Add birthdate or area/city (optional)'}
              </button>
              {showMore && (
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12, marginTop: 10 }}>
                  <div>
                    <label className="form-label">Birthdate (Optional)</label>
                    <input
                      type="date"
                      className="form-input"
                      value={birthdate}
                      onChange={(e) => setBirthdate(e.target.value)}
                    />
                  </div>
                  <div>
                    <label className="form-label">Area / City</label>
                    <input
                      type="text"
                      className="form-input"
                      placeholder="e.g. Badlapur East"
                      value={city}
                      onChange={(e) => setCity(e.target.value)}
                    />
                  </div>
                </div>
              )}
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10, marginTop: 8 }}>
              <button type="button" className="btn btn-secondary" onClick={onClose}>
                Cancel
              </button>
              <button type="submit" className="btn btn-primary" disabled={submitting}>
                {submitting
                  ? 'Saving...'
                  : createWalkIn
                    ? 'Register & Check-In Now'
                    : 'Save Patient Record'}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
};
