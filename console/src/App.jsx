import { useEffect, useMemo, useState } from 'react';
import { api, getToken, setToken, getUser, setUser } from './api';

const NAV = [
  { id: 'overview', label: 'نظرة عامة', icon: '◔' },
  { id: 'checkins', label: 'سجل الـ Check-ins', icon: '✓' },
  { id: 'labs', label: 'التحاليل والرسوم', icon: '▤' },
  { id: 'rules', label: 'القواعد', icon: '⚖' },
  { id: 'targets', label: 'أهداف المرضى', icon: '◎' },
  { id: 'audit', label: 'سجل التدقيق', icon: '☰' },
];

function fmtDate(iso) {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString('ar-EG', { dateStyle: 'medium', timeStyle: 'short' });
}
function fmtDateOnly(iso) {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return String(iso).slice(0,10);
  return d.toLocaleDateString('ar-EG', { year: 'numeric', month: 'short', day: 'numeric' });
}

function TriageBadge({ triage, color }) {
  const t = triage || '—';
  const cls = color === 'red' ? 'badge-red' : color === 'orange' ? 'badge-orange' : color === 'green' ? 'badge-green' : 'badge-gray';
  return <span className={`badge ${cls}`}>{t}</span>;
}

function StatusBadge({ status }) {
  const map = {
    open: ['badge-red', 'مفتوح'],
    acknowledged: ['badge-green', 'تم الاطلاع'],
    escalated: ['badge-orange', 'تم التصعيد'],
    closed: ['badge-gray', 'مغلق'],
    approved: ['badge-green', 'معتمد'],
    draft: ['badge-orange', 'مسودة'],
  };
  const [cls, label] = map[status] || ['badge-gray', status || '—'];
  return <span className={`badge ${cls}`}>{label}</span>;
}

function LineChart({ series, label, color = '#1a7a6a', unit = '' }) {
  if (!series || series.length === 0) return <div className="empty">لا توجد بيانات كافية للرسم.</div>;
  const w = 720, h = 280, pad = { l: 50, r: 20, t: 20, b: 40 };
  const xs = series.map((_, i) => i);
  const ys = series.map(s => Number(s.value));
  const minY = Math.min(...ys);
  const maxY = Math.max(...ys);
  const yPad = Math.max((maxY - minY) * 0.25, 0.5);
  const y0 = Math.floor((minY - yPad) * 10) / 10;
  const y1 = Math.ceil((maxY + yPad) * 10) / 10;
  const xScale = (i) => pad.l + (i * (w - pad.l - pad.r)) / Math.max(xs.length - 1, 1);
  const yScale = (v) => h - pad.b - ((v - y0) * (h - pad.t - pad.b)) / Math.max(y1 - y0, 1);
  const points = series.map((s, i) => `${xScale(i)},${yScale(Number(s.value))}`).join(' ');
  const yTicks = 4;
  const ticks = Array.from({ length: yTicks + 1 }, (_, i) => y0 + ((y1 - y0) * i) / yTicks);

  return (
    <div className="chart-wrap">
      <svg viewBox={`0 0 ${w} ${h}`} style={{ width: '100%', height: 'auto', display: 'block' }}>
        {ticks.map((t, i) => {
          const y = yScale(t);
          return (
            <g key={i}>
              <line x1={pad.l} x2={w - pad.r} y1={y} y2={y} stroke="#e6eeeb" strokeDasharray="4 4" />
              <text x={pad.l - 8} y={y + 4} textAnchor="end" fontSize="11" fill="#7a8a86">{t.toFixed(1)}</text>
            </g>
          );
        })}
        <polyline fill="none" stroke={color} strokeWidth="3" points={points} strokeLinejoin="round" strokeLinecap="round" />
        {series.map((s, i) => (
          <g key={i}>
            <circle cx={xScale(i)} cy={yScale(Number(s.value))} r="4.5" fill={color} />
            <circle cx={xScale(i)} cy={yScale(Number(s.value))} r="2.5" fill="#fff" />
            <text x={xScale(i)} y={h - 10} textAnchor="middle" fontSize="10" fill="#6a7f7a">{fmtDateOnly(s.date)}</text>
            <text x={xScale(i)} y={yScale(Number(s.value)) - 10} textAnchor="middle" fontSize="11" fill="#24423c" fontWeight="700">{s.value}</text>
          </g>
        ))}
      </svg>
      <div className="chart-legend">
        <span><span className="legend-dot" style={{ background: color }}></span>{label} {unit ? `(${unit})` : ''}</span>
        <span className="muted">آخر {series.length} قراءات</span>
      </div>
    </div>
  );
}

function Login({ onLogin }) {
  const [phone, setPhone] = useState('01000000099');
  const [password, setPassword] = useState('demo1234');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  async function submit(e) {
    e.preventDefault();
    setError(''); setLoading(true);
    try {
      const data = await api('/api/auth/login', { method: 'POST', body: { phone, password }, token: '' });
      if (data.user?.role !== 'doctor') {
        setError('هذه اللوحة مخصصة للدكتور. استخدم حساب الدكتور.');
        setLoading(false);
        return;
      }
      setToken(data.token); setUser(data.user);
      onLogin(data.user);
    } catch (err) {
      setError(err.message || 'فشل تسجيل الدخول');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="login-wrap">
      <div className="card login-card">
        <div className="login-brand">
          <div className="mark">R</div>
          <h1>Renal Compass</h1>
          <p>لوحة الدكتور — متابعة المرضى والقواعد</p>
        </div>
        {error && <div className="error-msg">{error}</div>}
        <form onSubmit={submit}>
          <label className="field">
            <span>رقم الهاتف</span>
            <input className="input" value={phone} onChange={e => setPhone(e.target.value)} placeholder="01000000099" />
          </label>
          <label className="field">
            <span>كلمة المرور</span>
            <input className="input" type="password" value={password} onChange={e => setPassword(e.target.value)} placeholder="••••••" />
          </label>
          <button className="btn btn-primary" style={{ width: '100%', justifyContent: 'center', marginTop: 6 }} disabled={loading}>
            {loading ? 'جارٍ الدخول...' : 'دخول'}
          </button>
        </form>
        <div style={{ marginTop: 18, padding: 12, background: '#f7fbfa', borderRadius: 10, fontSize: 13, color: '#56706a' }}>
          <div style={{ fontWeight: 700, marginBottom: 6, color: '#24423c' }}>حساب تجريبي (الدكتور):</div>
          <div>الهاتف: <span dir="ltr">01000000099</span></div>
          <div>كلمة المرور: <span dir="ltr">demo1234</span></div>
        </div>
      </div>
    </div>
  );
}

function Overview({ patients, onNavigate }) {
  const [alerts, setAlerts] = useState([]);
  const [checkins, setCheckins] = useState([]);
  const [ruleset, setRuleset] = useState(null);
  const [error, setError] = useState('');

  const patient = patients[0];
  useEffect(() => {
    (async () => {
      try {
        const [a, c, r] = await Promise.all([
          api('/api/alerts' + (patient ? `?patient_id=${patient.id}` : '')),
          patient ? api(`/api/checkins?patient_id=${patient.id}&limit=10`) : Promise.resolve({ checkins: [] }),
          api('/api/rules/active').catch(() => ({ ruleset: null })),
        ]);
        setAlerts(a.alerts || []);
        setCheckins(c.checkins || []);
        setRuleset(r.ruleset || null);
      } catch (e) { setError(e.message); }
    })();
  }, [patient?.id]);

  const openAlerts = alerts.filter(a => a.status === 'open' || a.status === 'escalated');
  const urgentCount = alerts.filter(a => a.triage === 'عاجل').length;

  return (
    <div>
      <div className="page-header">
        <div>
          <h2>نظرة عامة</h2>
          <p>ملخص حالة المرضى والتنبيهات — {patient ? `المريض: ${patient.name}` : 'لا يوجد مرضى'}</p>
        </div>
        <div className="header-actions">
          <button className="btn" onClick={() => onNavigate('audit')}>سجل التدقيق</button>
          <button className="btn btn-primary" onClick={() => onNavigate('rules')}>إدارة القواعد</button>
        </div>
      </div>
      {error && <div className="error-msg">{error}</div>}
      <div className="stats-grid">
        <div className="card stat-card">
          <div className="stat-label">تنبيهات مفتوحة</div>
          <div className="stat-value" style={{ color: openAlerts.length ? '#c0392b' : 'var(--ink)' }}>{openAlerts.length}</div>
          <div className="stat-meta">تحتاج متابعة</div>
        </div>
        <div className="card stat-card">
          <div className="stat-label">تنبيهات عاجلة (إجمالي)</div>
          <div className="stat-value">{urgentCount}</div>
          <div className="stat-meta">من سجل التنبيهات</div>
        </div>
        <div className="card stat-card">
          <div className="stat-label">آخر Check-ins</div>
          <div className="stat-value">{checkins.length}</div>
          <div className="stat-meta">للمريض الحالي</div>
        </div>
        <div className="card stat-card">
          <div className="stat-label">نسخة القواعد النشطة</div>
          <div className="stat-value" style={{ color: 'var(--brand)' }}>v{ruleset?.version ?? '—'}</div>
          <div className="stat-meta">{ruleset ? 'معتمدة' : 'لا توجد نسخة معتمدة'}</div>
        </div>
      </div>

      <div className="grid-2">
        <div className="card card-pad">
          <h3 className="card-title">آخر التنبيهات</h3>
          {alerts.length === 0 ? <div className="empty">لا توجد تنبيهات.</div> : (
            <table>
              <thead><tr><th>الوقت</th><th>المريض</th><th>الحالة</th><th>الرسالة</th><th>الحالة</th></tr></thead>
              <tbody>
                {alerts.slice(0, 6).map(a => (
                  <tr key={a.id}>
                    <td style={{ whiteSpace: 'nowrap' }}>{fmtDate(a.createdAt)}</td>
                    <td>{a.patient?.name || '—'}</td>
                    <td><TriageBadge triage={a.triage} color={a.triage === 'عاجل' ? 'red' : a.triage === 'متابعة قريبة' ? 'orange' : 'green'} /></td>
                    <td style={{ fontSize: 13 }}>{a.message?.slice(0, 80)}{a.message?.length > 80 ? '…' : ''}</td>
                    <td><StatusBadge status={a.status} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
        <div className="card card-pad">
          <h3 className="card-title">آخر Check-ins</h3>
          {checkins.length === 0 ? <div className="empty">لا توجد تقييمات بعد.</div> : (
            <table>
              <thead><tr><th>الوقت</th><th>النتيجة</th><th>القاعدة</th></tr></thead>
              <tbody>
                {checkins.slice(0, 6).map(c => (
                  <tr key={c.id}>
                    <td style={{ whiteSpace: 'nowrap' }}>{fmtDate(c.createdAt)}</td>
                    <td><TriageBadge triage={c.triage} color={c.color} /></td>
                    <td><span className="muted">{c.matchedRuleId ? `${c.matchedRuleId} v${c.matchedRuleVersion}` : '—'}</span></td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </div>
  );
}

function CheckinsPage({ patients }) {
  const [checkins, setCheckins] = useState([]);
  const [patientId, setPatientId] = useState(patients[0]?.id || '');
  const [error, setError] = useState('');
  useEffect(() => { if (patients[0] && !patientId) setPatientId(patients[0].id); }, [patients, patientId]);
  useEffect(() => {
    if (!patientId) return;
    (async () => {
      try { const d = await api(`/api/checkins?patient_id=${patientId}&limit=50`); setCheckins(d.checkins || []); }
      catch (e) { setError(e.message); }
    })();
  }, [patientId]);

  return (
    <div>
      <div className="page-header">
        <div>
          <h2>سجل الـ Check-ins</h2>
          <p>آخر تقييمات الأعراض مع القاعدة المطابقة والسبب.</p>
        </div>
        <div className="filter-bar">
          <select className="input" value={patientId} onChange={e => setPatientId(e.target.value)}>
            {patients.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
          </select>
        </div>
      </div>
      {error && <div className="error-msg">{error}</div>}
      <div className="card card-pad">
        {checkins.length === 0 ? <div className="empty">لا توجد تقييمات بعد.</div> : (
          <table>
            <thead><tr><th>الوقت</th><th>المصدر</th><th>النتيجة</th><th>القاعدة</th><th>السبب</th><th>الإجراء التالي</th></tr></thead>
            <tbody>
              {checkins.map(c => (
                <tr key={c.id}>
                  <td style={{ whiteSpace: 'nowrap' }}>{fmtDate(c.createdAt)}</td>
                  <td>{c.source === 'voice' ? '🎙 صوت' : 'كتابة'}</td>
                  <td><TriageBadge triage={c.triage} color={c.color} /></td>
                  <td>{c.matchedRuleId ? <span className="badge badge-blue">{c.matchedRuleId} v{c.matchedRuleVersion}</span> : '—'}</td>
                  <td style={{ minWidth: 220 }}>{c.reason || '—'}</td>
                  <td style={{ minWidth: 220, fontSize: 13 }}>{c.nextStep || '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}

function LabsPage({ patients }) {
  const [patientId, setPatientId] = useState(patients[0]?.id || '');
  const [testName, setTestName] = useState('Potassium');
  const [series, setSeries] = useState([]);
  const [labs, setLabs] = useState([]);
  const [error, setError] = useState('');
  const tests = ['Potassium', 'Sodium', 'Creatinine', 'Hemoglobin', 'Phosphorus', 'Urea'];

  useEffect(() => { if (patients[0] && !patientId) setPatientId(patients[0].id); }, [patients, patientId]);
  useEffect(() => {
    if (!patientId) return;
    (async () => {
      try {
        const [s, l] = await Promise.all([
          api(`/api/labs/series?patient_id=${patientId}&test_name=${encodeURIComponent(testName)}`),
          api(`/api/labs?patient_id=${patientId}`),
        ]);
        setSeries(s.series || []);
        setLabs(l.labs || []);
      } catch (e) { setError(e.message); }
    })();
  }, [patientId, testName]);

  const latest = series[series.length - 1];

  return (
    <div>
      <div className="page-header">
        <div>
          <h2>التحاليل والرسوم</h2>
          <p>متابعة نتائج التحاليل عبر الزمن (مطلوب في العرض: رسم البوتاسيوم على مدار 3 شهور).</p>
        </div>
        <div className="filter-bar">
          <select className="input" value={patientId} onChange={e => setPatientId(e.target.value)}>
            {patients.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
          </select>
          <select className="input" value={testName} onChange={e => setTestName(e.target.value)}>
            {tests.map(t => <option key={t} value={t}>{t}</option>)}
          </select>
        </div>
      </div>
      {error && <div className="error-msg">{error}</div>}

      <div className="grid-2">
        <div className="card card-pad">
          <h3 className="card-title">رسم {testName} عبر الزمن</h3>
          <LineChart series={series} label={testName} color="#1a7a6a" unit={latest?.unit || ''} />
        </div>
        <div className="card card-pad">
          <h3 className="card-title">ملخص</h3>
          <div style={{ display: 'grid', gap: 12 }}>
            <div style={{ padding: 14, background: '#f7fbfa', borderRadius: 10 }}>
              <div className="muted" style={{ fontSize: 13 }}>آخر قراءة</div>
              <div style={{ fontSize: 28, fontWeight: 800, color: 'var(--brand)' }}>{latest ? `${latest.value} ${latest.unit}` : '—'}</div>
              <div className="muted" style={{ fontSize: 13 }}>{latest ? fmtDateOnly(latest.date) : ''}</div>
            </div>
            <div style={{ padding: 14, background: '#f7fbfa', borderRadius: 10 }}>
              <div className="muted" style={{ fontSize: 13 }}>عدد القراءات</div>
              <div style={{ fontSize: 24, fontWeight: 800 }}>{series.length}</div>
            </div>
            <div style={{ padding: 14, background: '#fffaf2', borderRadius: 10, fontSize: 13, color: '#7a5a2a' }}>
              ملاحظة: الرسم للمتابعة فقط ولا يُستخدم للتشخيص. الحدود المرجعية يحددها الطبيب حسب حالة المريض.
            </div>
          </div>
        </div>
      </div>

      <div className="card card-pad">
        <h3 className="card-title">كل النتائج المسجلة</h3>
        {labs.length === 0 ? <div className="empty">لا توجد نتائج.</div> : (
          <table>
            <thead><tr><th>التاريخ</th><th>التحليل</th><th>القيمة</th><th>الوحدة</th><th>المصدر</th><th>مؤكد</th></tr></thead>
            <tbody>
              {labs.map(l => (
                <tr key={l.id}>
                  <td>{fmtDateOnly(l.takenAt)}</td>
                  <td style={{ fontWeight: 600 }}>{l.testName}</td>
                  <td dir="ltr" style={{ textAlign: 'right' }}>{l.value}</td>
                  <td>{l.unit}</td>
                  <td>{l.source === 'ocr' ? 'OCR' : 'يدوي'}</td>
                  <td>{l.confirmed ? <span className="badge badge-green">مؤكد</span> : <span className="badge badge-gray">غير مؤكد</span>}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}

function RulesPage() {
  const [rulesets, setRulesets] = useState([]);
  const [selectedVersion, setSelectedVersion] = useState(null);
  const [draftRules, setDraftRules] = useState(null);
  const [draftNotes, setDraftNotes] = useState('');
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [loading, setLoading] = useState(false);

  async function load() {
    try {
      const d = await api('/api/rules');
      const list = d.rulesets || [];
      setRulesets(list);
      const active = list.find(r => r.status === 'approved') || list[0];
      if (active && !selectedVersion) setSelectedVersion(active.version);
    } catch (e) { setError(e.message); }
  }
  useEffect(() => { load(); }, []);

  const selected = rulesets.find(r => r.version === selectedVersion) || rulesets[0];
  const active = rulesets.find(r => r.status === 'approved');

  function startDraftFromActive() {
    const base = active || selected;
    if (!base) return;
    setDraftRules(JSON.parse(JSON.stringify(base.rules || [])));
    setDraftNotes(`مسودة مبنية على v${base.version}`);
    setSuccess('');
    setError('');
  }

  function updateDraftRule(idx, patch) {
    setDraftRules(prev => prev.map((r, i) => i === idx ? { ...r, ...patch, then: { ...r.then, ...(patch.then || {}) } } : r));
  }
  function updateDraftCondition(ruleIdx, condIdx, patch) {
    setDraftRules(prev => prev.map((r, i) => {
      if (i !== ruleIdx) return r;
      const conds = (r.when?.conditions || []).map((c, j) => j === condIdx ? { ...c, ...patch } : c);
      return { ...r, when: { ...r.when, conditions: conds } };
    }));
  }

  async function saveDraft() {
    if (!draftRules) return;
    setLoading(true); setError(''); setSuccess('');
    try {
      const payload = { base_version: active?.version, notes: draftNotes, rules: draftRules };
      const d = await api('/api/rules', { method: 'POST', body: payload });
      setSuccess(`تم إنشاء المسودة v${d.ruleset.version}. راجعها ثم اضغط "اعتماد".`);
      setDraftRules(null);
      await load();
      setSelectedVersion(d.ruleset.version);
    } catch (e) { setError(e.message); }
    finally { setLoading(false); }
  }

  async function approve(version) {
    if (!window.confirm(`اعتماد النسخة v${version}؟ بعد الاعتماد ستصبح هي النسخة النشطة.`)) return;
    setLoading(true); setError(''); setSuccess('');
    try {
      await api(`/api/rules/${version}/approve`, { method: 'POST', body: {} });
      setSuccess(`تم اعتماد القواعد v${version} وأصبحت النسخة النشطة.`);
      await load();
      setSelectedVersion(version);
    } catch (e) { setError(e.message); }
    finally { setLoading(false); }
  }

  return (
    <div>
      <div className="page-header">
        <div>
          <h2>القواعد</h2>
          <p>محرك القواعد يعمل فقط على نسخة <strong>معتمدة</strong>. أي تعديل ينشئ نسخة جديدة ثم تعتمدها.</p>
        </div>
        <div className="header-actions">
          <button className="btn" onClick={startDraftFromActive}>+ إنشاء مسودة من النشطة</button>
        </div>
      </div>
      {error && <div className="error-msg">{error}</div>}
      {success && <div className="success-msg">{success}</div>}

      <div className="grid-2-even">
        <div className="card card-pad">
          <h3 className="card-title">النسخ</h3>
          {rulesets.length === 0 ? <div className="empty">لا توجد نسخ.</div> : (
            <table>
              <thead><tr><th>النسخة</th><th>الحالة</th><th>ملاحظات</th><th>تاريخ</th><th></th></tr></thead>
              <tbody>
                {rulesets.map(r => (
                  <tr key={r.id} style={{ background: selectedVersion === r.version ? '#f7fbfa' : undefined }}>
                    <td style={{ fontWeight: 700 }}>v{r.version}</td>
                    <td><StatusBadge status={r.status} /></td>
                    <td style={{ fontSize: 13 }}>{r.notes || '—'}</td>
                    <td style={{ whiteSpace: 'nowrap' }}>{fmtDate(r.approvedAt || r.createdAt)}</td>
                    <td style={{ whiteSpace: 'nowrap' }}>
                      <button className="btn btn-sm" onClick={() => setSelectedVersion(r.version)}>عرض</button>
                      {r.status === 'draft' && <button className="btn btn-sm btn-primary" style={{ marginRight: 6 }} onClick={() => approve(r.version)} disabled={loading}>اعتماد</button>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
        <div className="card card-pad">
          <h3 className="card-title">ملخص النسخة النشطة</h3>
          {active ? (
            <div>
              <div style={{ display: 'flex', gap: 8, alignItems: 'center', marginBottom: 12 }}>
                <span className="badge badge-green">معتمدة</span>
                <span style={{ fontWeight: 800, fontSize: 20 }}>v{active.version}</span>
              </div>
              <div className="muted" style={{ marginBottom: 8 }}>عدد القواعد: {active.rules?.length || 0}</div>
              <div className="muted" style={{ marginBottom: 8 }}>اعتمدها: {active.approvedBy?.name || '—'}</div>
              <div className="muted" style={{ marginBottom: 8 }}>وقت الاعتماد: {fmtDate(active.approvedAt)}</div>
              <div style={{ padding: 12, background: '#f7fbfa', borderRadius: 10, fontSize: 13, color: '#44615a' }}>
                القاعدة الذهبية: الـ AI بيفهم كلام المريض بس. الخطورة بيحددها محرك القواعد ده — والقواعد المعتمدة فقط.
              </div>
            </div>
          ) : <div className="empty">لا توجد نسخة معتمدة.</div>}
        </div>
      </div>

      {draftRules && (
        <div className="card card-pad" style={{ marginBottom: 24, borderColor: '#f0d9a8', background: '#fffdf7' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12, alignItems: 'flex-start', marginBottom: 16 }}>
            <div>
              <h3 className="card-title" style={{ marginBottom: 4 }}>مسودة جديدة (لم تُحفظ بعد)</h3>
              <p className="muted" style={{ margin: 0, fontSize: 14 }}>عدّل القواعد ثم احفظ المسودة. بعد الحفظ يمكنك اعتمادها لتصبح النسخة النشطة.</p>
            </div>
            <div style={{ display: 'flex', gap: 8 }}>
              <button className="btn" onClick={() => setDraftRules(null)}>إلغاء</button>
              <button className="btn btn-primary" onClick={saveDraft} disabled={loading}>{loading ? 'جارٍ الحفظ...' : 'حفظ كمسودة'}</button>
            </div>
          </div>
          <label className="field" style={{ maxWidth: 520 }}>
            <span>ملاحظات النسخة</span>
            <input className="input" value={draftNotes} onChange={e => setDraftNotes(e.target.value)} />
          </label>
          {draftRules.map((r, idx) => (
            <div className="rule-card" key={idx} style={{ background: '#fff' }}>
              <div className="rule-head">
                <div>
                  <div className="rule-id">{r.id} <span className="muted" style={{ fontWeight: 500 }}>v{r.version}</span></div>
                  <input className="input" style={{ marginTop: 6, fontWeight: 700 }} value={r.name || ''} onChange={e => updateDraftRule(idx, { name: e.target.value })} />
                </div>
                <div style={{ minWidth: 160 }}>
                  <label className="field" style={{ margin: 0 }}>
                    <span>النتيجة (triage)</span>
                    <select className="input" value={r.then?.triage || ''} onChange={e => {
                      const triage = e.target.value;
                      const color = triage === 'عاجل' ? 'red' : triage === 'متابعة قريبة' ? 'orange' : triage === 'اطمئن' ? 'green' : 'gray';
                      updateDraftRule(idx, { then: { ...r.then, triage, color } });
                    }}>
                      <option value="ناقص">ناقص</option>
                      <option value="اطمئن">اطمئن</option>
                      <option value="متابعة قريبة">متابعة قريبة</option>
                      <option value="عاجل">عاجل</option>
                    </select>
                  </label>
                </div>
              </div>
              <label className="field">
                <span>نص الإجراء للمريض</span>
                <textarea className="input" rows={2} value={r.then?.action || ''} onChange={e => updateDraftRule(idx, { then: { ...r.then, action: e.target.value } })} />
              </label>
              <div style={{ display: 'flex', gap: 16, alignItems: 'center', flexWrap: 'wrap', marginBottom: 8 }}>
                <label style={{ display: 'flex', gap: 8, alignItems: 'center', fontSize: 14 }}>
                  <input type="checkbox" checked={!!r.then?.notify_caregiver} onChange={e => updateDraftRule(idx, { then: { ...r.then, notify_caregiver: e.target.checked } })} />
                  تنبيه المرافق
                </label>
                <label style={{ display: 'flex', gap: 8, alignItems: 'center', fontSize: 14 }}>
                  <span className="muted">تصعيد بعد (دقائق):</span>
                  <input className="input" style={{ width: 100 }} type="number" value={r.then?.escalation_minutes ?? ''} onChange={e => updateDraftRule(idx, { then: { ...r.then, escalation_minutes: e.target.value === '' ? null : Number(e.target.value) } })} />
                </label>
                <label style={{ display: 'flex', gap: 8, alignItems: 'center', fontSize: 14 }}>
                  <span className="muted">priority:</span>
                  <input className="input" style={{ width: 90 }} type="number" value={r.priority ?? ''} onChange={e => updateDraftRule(idx, { priority: Number(e.target.value) })} />
                </label>
              </div>
              {r.when?.conditions && r.when.conditions.length > 0 && (
                <div>
                  <div className="muted" style={{ fontSize: 13, marginBottom: 6 }}>الشروط (all):</div>
                  <div style={{ display: 'grid', gap: 8 }}>
                    {r.when.conditions.map((c, ci) => (
                      <div key={ci} style={{ display: 'grid', gridTemplateColumns: '1fr 100px 1fr', gap: 8 }}>
                        <input className="input" value={c.field} onChange={e => updateDraftCondition(idx, ci, { field: e.target.value })} placeholder="field" />
                        <select className="input" value={c.op} onChange={e => updateDraftCondition(idx, ci, { op: e.target.value })}>
                          <option value="eq">eq</option>
                          <option value="neq">neq</option>
                          <option value="in">in</option>
                          <option value="gt">gt</option>
                          <option value="gte">gte</option>
                          <option value="lt">lt</option>
                          <option value="lte">lte</option>
                        </select>
                        <input className="input" value={Array.isArray(c.value) ? c.value.join(',') : (c.value ?? '')} onChange={e => {
                          const raw = e.target.value;
                          const v = c.op === 'in' ? raw.split(',').map(s => s.trim()).filter(Boolean) : raw;
                          updateDraftCondition(idx, ci, { value: v });
                        }} placeholder="value" />
                      </div>
                    ))}
                  </div>
                </div>
              )}
              {r.when?.type === 'any_missing' && (
                <div className="muted" style={{ fontSize: 13 }}>شرط: أي حقل ناقص من ({(r.when.fields || []).join(', ')})</div>
              )}
            </div>
          ))}
        </div>
      )}

      <div className="card card-pad">
        <h3 className="card-title">قواعد النسخة v{selected?.version ?? '—'} {selected?.status === 'approved' ? <span className="badge badge-green">معتمدة</span> : selected ? <span className="badge badge-orange">مسودة</span> : null}</h3>
        {!selected ? <div className="empty">اختر نسخة.</div> : (
          <div>
            {(selected.rules || []).slice().sort((a,b)=>(a.priority??999)-(b.priority??999)).map((r) => (
              <div className="rule-card" key={r.id + '-' + r.version}>
                <div className="rule-head">
                  <div>
                    <div className="rule-id">{r.id} <span className="muted" style={{ fontWeight: 500 }}>v{r.version} · أولوية {r.priority}</span></div>
                    <div className="rule-name">{r.name}</div>
                  </div>
                  <div className="rule-meta">
                    <TriageBadge triage={r.then?.triage} color={r.then?.color} />
                    {r.then?.notify_caregiver && <span className="badge badge-orange">ينبّه المرافق</span>}
                  </div>
                </div>
                <div className="rule-body">
                  {r.when?.type === 'any_missing' && <div>الشرط: أي حقل ناقص من — {(r.when.fields || []).join('، ')}</div>}
                  {r.when?.conditions && (
                    <div className="rule-conditions">
                      {r.when.conditions.map((c, i) => (
                        <span className="cond-pill" key={i}>{c.field} {c.op} {Array.isArray(c.value) ? `[${c.value.join('|')}]` : String(c.value)}</span>
                      ))}
                    </div>
                  )}
                  <div className="rule-action"><strong>الإجراء:</strong> {r.then?.action}</div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

function TargetsPage({ patients }) {
  const [patientId, setPatientId] = useState(patients[0]?.id || '');
  const [targets, setTargets] = useState([]);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => { if (patients[0] && !patientId) setPatientId(patients[0].id); }, [patients, patientId]);
  useEffect(() => {
    if (!patientId) return;
    (async () => {
      try {
        const d = await api(`/api/targets?patient_id=${patientId}`);
        setTargets(d.targets || []);
        setError(''); setSuccess('');
      } catch (e) { setError(e.message); }
    })();
  }, [patientId]);

  function updateTarget(idx, patch) {
    setTargets(prev => prev.map((t, i) => i === idx ? { ...t, ...patch } : t));
  }
  function addTarget() {
    setTargets(prev => [...prev, { key: '', label: '', value: 0, unit: '' }]);
  }
  function removeTarget(idx) {
    setTargets(prev => prev.filter((_, i) => i !== idx));
  }

  async function save() {
    setLoading(true); setError(''); setSuccess('');
    try {
      const clean = targets.filter(t => t.key && t.label).map(t => ({ ...t, value: Number(t.value) }));
      await api(`/api/targets/${patientId}`, { method: 'PUT', body: { targets: clean } });
      setTargets(clean);
      setSuccess('تم حفظ أهداف المريض.');
    } catch (e) { setError(e.message); }
    finally { setLoading(false); }
  }

  return (
    <div>
      <div className="page-header">
        <div>
          <h2>أهداف المرضى</h2>
          <p>يحددها الدكتور لكل مريض (مثلاً أقصى بوتاسيوم/يوم). التطبيق يعرضها للمريض ويقارن الوجبات بها.</p>
        </div>
        <div className="filter-bar">
          <select className="input" value={patientId} onChange={e => setPatientId(e.target.value)}>
            {patients.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
          </select>
        </div>
      </div>
      {error && <div className="error-msg">{error}</div>}
      {success && <div className="success-msg">{success}</div>}

      <div className="card card-pad">
        <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12, alignItems: 'center', marginBottom: 16 }}>
          <h3 className="card-title" style={{ margin: 0 }}>الأهداف الحالية</h3>
          <div style={{ display: 'flex', gap: 8 }}>
            <button className="btn" onClick={addTarget}>+ إضافة هدف</button>
            <button className="btn btn-primary" onClick={save} disabled={loading}>{loading ? 'جارٍ الحفظ...' : 'حفظ الأهداف'}</button>
          </div>
        </div>
        {targets.length === 0 ? <div className="empty">لا توجد أهداف محددة لهذا المريض.</div> : (
          <table>
            <thead><tr><th>المفتاح (key)</th><th>الاسم</th><th>القيمة</th><th>الوحدة</th><th></th></tr></thead>
            <tbody>
              {targets.map((t, idx) => (
                <tr key={idx}>
                  <td><input className="input" value={t.key} onChange={e => updateTarget(idx, { key: e.target.value })} placeholder="potassium_mg_per_day" dir="ltr" /></td>
                  <td><input className="input" value={t.label} onChange={e => updateTarget(idx, { label: e.target.value })} placeholder="أقصى بوتاسيوم/يوم" /></td>
                  <td><input className="input" type="number" value={t.value} onChange={e => updateTarget(idx, { value: e.target.value })} dir="ltr" /></td>
                  <td><input className="input" value={t.unit} onChange={e => updateTarget(idx, { unit: e.target.value })} placeholder="mg" dir="ltr" /></td>
                  <td><button className="btn btn-sm btn-danger" onClick={() => removeTarget(idx)}>حذف</button></td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
        <div style={{ marginTop: 16, padding: 12, background: '#f7fbfa', borderRadius: 10, fontSize: 13, color: '#56706a' }}>
          ملاحظة: هذه أهداف متابعة يحددها الدكتور. التطبيق يعرض المقارنة فقط ولا يغير خطة العلاج.
        </div>
      </div>
    </div>
  );
}

function AuditPage() {
  const [logs, setLogs] = useState([]);
  const [error, setError] = useState('');
  useEffect(() => {
    (async () => {
      try { const d = await api('/api/audit?limit=100'); setLogs(d.logs || []); }
      catch (e) { setError(e.message); }
    })();
  }, []);

  return (
    <div>
      <div className="page-header">
        <div>
          <h2>سجل التدقيق (Audit Log)</h2>
          <p>كل تعديل/إجراء مهم مسجل: مين عمله، إمتى، وعلى أي كيان.</p>
        </div>
      </div>
      {error && <div className="error-msg">{error}</div>}
      <div className="card card-pad">
        {logs.length === 0 ? <div className="empty">لا توجد سجلات.</div> : (
          <table>
            <thead><tr><th>الوقت</th><th>الفاعل</th><th>الإجراء</th><th>الكيان</th><th>الملخص</th></tr></thead>
            <tbody>
              {logs.map(l => (
                <tr key={l.id}>
                  <td style={{ whiteSpace: 'nowrap' }}>{fmtDate(l.at)}</td>
                  <td>
                    <div style={{ fontWeight: 600 }}>{l.actorName || 'النظام'}</div>
                    <div className="muted" style={{ fontSize: 12 }}>{l.actorRole || 'system'}</div>
                  </td>
                  <td><span className="audit-meta">{l.action}</span></td>
                  <td><span className="audit-meta">{l.entity}{l.entityId ? ` #${String(l.entityId).slice(-6)}` : ''}</span></td>
                  <td>{l.summary}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}

export default function App() {
  const [user, setUserState] = useState(getUser());
  const [page, setPage] = useState('overview');
  const [patients, setPatients] = useState([]);
  const [bootError, setBootError] = useState('');

  useEffect(() => {
    if (!user) return;
    (async () => {
      try {
        const d = await api('/api/users?role=patient');
        setPatients(d.users || []);
      } catch (e) {
        setBootError(e.message);
        if (e.status === 401) { setToken(''); setUser(null); setUserState(null); }
      }
    })();
  }, [user]);

  if (!user) {
    return <Login onLogin={(u) => { setUserState(u); setPage('overview'); }} />;
  }

  function logout() {
    setToken(''); setUser(null); setUserState(null); setPatients([]);
  }

  return (
    <div className="app">
      <aside className="sidebar">
        <div className="brand">
          <div className="brand-mark">R</div>
          <div>
            <h1>Renal Compass</h1>
            <p>لوحة الدكتور</p>
          </div>
        </div>
        {NAV.map(item => (
          <button key={item.id} className={`nav-item ${page === item.id ? 'active' : ''}`} onClick={() => setPage(item.id)}>
            <span className="nav-icon">{item.icon}</span>
            <span>{item.label}</span>
          </button>
        ))}
        <div className="sidebar-spacer" />
        <div className="sidebar-user">
          <div className="name">{user.name}</div>
          <div>دكتور · {user.phone}</div>
          <button className="logout-btn" onClick={logout}>تسجيل الخروج</button>
        </div>
      </aside>
      <main className="main">
        {bootError && <div className="error-msg" style={{ marginBottom: 16 }}>{bootError}</div>}
        {page === 'overview' && <Overview patients={patients} onNavigate={setPage} />}
        {page === 'checkins' && <CheckinsPage patients={patients} />}
        {page === 'labs' && <LabsPage patients={patients} />}
        {page === 'rules' && <RulesPage />}
        {page === 'targets' && <TargetsPage patients={patients} />}
        {page === 'audit' && <AuditPage />}
      </main>
    </div>
  );
}
