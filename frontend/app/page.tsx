'use client';

import Image from 'next/image';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Activity, ArrowDownUp, ArrowRight, BarChart3, Check, ChevronDown, ClipboardList, FileQuestion, MoreHorizontal, Pencil, Plus, Search, Trash2, Users, X, Play, Trophy, LogOut, RotateCcw } from 'lucide-react';

const API = (process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000').replace(/\/$/, '');
const BASE_PATH = (process.env.NEXT_PUBLIC_BASE_PATH || '').replace(/\/$/, '');
const LOGO_SRC = `${BASE_PATH}/pt-rapid-plast-indonesia.png`;
type Test = { id: number; name: string; description?: string | null; duration_minutes?: number | null; status?: 'inactive' | 'active'; questions_count?: number; attempts_count?: number; latest_attempt?: string | null; questions?: Question[]; created_at?: string };
type Choice = { id: number; question_id: number; text: string; is_correct: boolean; position: number };
type Question = { id: number; test_id: number; prompt: string; answer: string | null; points?: number; choices?: Choice[]; media_url?: string | null; media_type?: 'image' | 'video' | null };
type AppUser = { id: number; name: string; email: string; role: 'admin' | 'employee' };
type EmployeeTest = { id: number; name: string; description?: string | null; duration_minutes?: number | null; questions_count: number; latest_attempt?: string | null };
type AttemptQuestion = { id: number; prompt: string; points: number; position?: number; media_url?: string | null; media_type?: string | null; choices: Array<{id:number;text:string;is_correct?:boolean}>; is_correct?: boolean; points_awarded?: number; selected_choice_id?: number | null; selected_choice_text?: string | null; answer_text?: string | null; correct_answer?: string };
type Attempt = { id: number; status: string; duration_minutes?: number|null; expires_at?: string|null; test: {id:number;name:string;description?:string|null}; score: number|null; max_score: number|null; questions: AttemptQuestion[] };
type AttemptRow = {id:number;status:string;score:number;max_score:number;submitted_at:string|null;in_progress_attempt?:number|null;correct_answers_count:number;incorrect_answers_count:number;employee:{id:number;name:string;email:string};test:{id:number;name:string}};
type PageInfo = { current_page: number; last_page: number; total: number };
type Confirmation = { message: string; actionLabel: string; onConfirm: () => Promise<void> };
type AskConfirmation = (message: string, actionLabel: string, onConfirm: () => Promise<void>) => void;

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  const headers = new Headers(options.headers);
  const response = await fetch(`${API}/api${path}`, { ...options, headers, credentials: 'include' });
  if (!response.ok) {
    const data = await response.json().catch(() => ({}));
    throw new Error(data.message || 'Permintaan gagal. Pastikan API Laravel berjalan.');
  }
  if (response.status === 204) return undefined as T;
  return response.json();
}

function durationLabel(minutes?: number | null): string {
  if (!minutes) return 'Tanpa batas waktu';
  const hours = Math.floor(minutes / 60);
  const remaining = minutes % 60;
  return [hours ? `${hours} jam` : '', remaining ? `${remaining} menit` : ''].filter(Boolean).join(' ');
}

function countdownLabel(seconds: number): string {
  const safe = Math.max(0, seconds);
  const hours = Math.floor(safe / 3600);
  const minutes = Math.floor((safe % 3600) / 60);
  const remaining = safe % 60;
  return [hours, minutes, remaining].map(value => String(value).padStart(2, '0')).join(':');
}

function AdminHome({ user, onLogout }: { user: AppUser; onLogout: () => void }) {
  const [tests, setTests] = useState<Test[]>([]);
  const [questionTotal, setQuestionTotal] = useState(0);
  const [pageInfo, setPageInfo] = useState<PageInfo>({current_page:1,last_page:1,total:0});
  const [selected, setSelected] = useState<Test | null>(null);
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [testModal, setTestModal] = useState<Test | null | false>(false);
  const [questionModal, setQuestionModal] = useState<Question | null | false>(false);
  const [notice, setNotice] = useState('');
  const [activeSection, setActiveSection] = useState<'assessments' | 'people' | 'resets' | 'results'>('assessments');
  const [confirmation, setConfirmation] = useState<Confirmation | null>(null);
  const askConfirmation: AskConfirmation = (message, actionLabel, onConfirm) => setConfirmation({ message, actionLabel, onConfirm });

  const loadTests = useCallback(async (page = 1) => {
    setLoading(true);
    try { const params = new URLSearchParams({page:String(page),per_page:'50'}); if(query.trim()) params.set('q',query.trim()); const result = await request<{ data: { data: Test[] } & PageInfo; meta:{question_count:number} }>(`/admin/tests?${params}`); setTests(result.data.data); setPageInfo({current_page:result.data.current_page,last_page:result.data.last_page,total:result.data.total}); setQuestionTotal(result.meta.question_count); setError(''); }
    catch (e) { setError(e instanceof Error ? e.message : 'Tidak dapat memuat data.'); }
    finally { setLoading(false); }
  }, [query]);
  useEffect(() => { const timer = window.setTimeout(() => void loadTests(1), 250); return () => window.clearTimeout(timer); }, [loadTests]);
  const loadDetail = useCallback(async (id: number) => {
    try { const result = await request<{ data: Test }>(`/admin/tests/${id}`); setSelected(result.data); }
    catch (e) { setError(e instanceof Error ? e.message : 'Tidak dapat memuat tes.'); }
  }, []);

  const filtered = useMemo(() => tests.filter(t => `${t.name} ${t.description || ''}`.toLowerCase().includes(query.toLowerCase())), [tests, query]);

  function deleteTest(test: Test) {
    askConfirmation(`Hapus tes “${test.name}” beserta pertanyaannya?`, 'Hapus tes', async () => {
      try { await request(`/admin/tests/${test.id}`, { method: 'DELETE' }); setTests(v => v.filter(x => x.id !== test.id)); if (selected?.id === test.id) setSelected(null); toast('Tes berhasil dihapus'); }
      catch (e) { setError(e instanceof Error ? e.message : 'Gagal menghapus tes.'); }
    });
  }
  function deleteQuestion(question: Question) {
    if (!selected) return;
    const testId = selected.id;
    askConfirmation('Hapus pertanyaan ini?', 'Hapus pertanyaan', async () => {
      try { await request(`/admin/tests/${testId}/questions/${question.id}`, { method: 'DELETE' }); await loadDetail(testId); await loadTests(); toast('Pertanyaan berhasil dihapus'); }
      catch (e) { setError(e instanceof Error ? e.message : 'Gagal menghapus pertanyaan.'); }
    });
  }
  function updateTestStatus(test: Test) {
    const nextStatus = test.status === 'active' ? 'inactive' : 'active';
    const activating = nextStatus === 'active';
    askConfirmation(
      activating ? `Aktifkan “${test.name}” agar tersedia untuk karyawan?` : `Nonaktifkan “${test.name}”? Karyawan tidak dapat memulai tes baru selama status ini nonaktif.`,
      activating ? 'Aktifkan' : 'Nonaktifkan',
      async () => {
        try {
          await request(`/admin/tests/${test.id}/status`, { method: 'PATCH', headers: {'Content-Type':'application/json'}, body: JSON.stringify({status: nextStatus}) });
          await loadTests();
          if (selected?.id === test.id) await loadDetail(test.id);
          toast(activating ? 'Tes berhasil diaktifkan' : 'Tes berhasil dinonaktifkan');
        } catch (e) { setError(e instanceof Error ? e.message : 'Gagal mengubah status tes.'); }
      },
    );
  }
  function toast(message: string) { setNotice(message); window.setTimeout(() => setNotice(''), 2600); }

  return <main className="shell">
    <aside className="sidebar">
      <a className="brand" href="#"><Image className="brand-logo" src={LOGO_SRC} alt="Logo PT Rapid Plast Indonesia" width={42} height={42} priority unoptimized/><span className="brand-copy">EPA<small>PT RAPID PLAST INDONESIA</small></span></a>
      <div className="nav-label">MENU</div>
      <nav><button className={`nav-item nav-button ${activeSection === 'people' ? 'active' : ''}`} onClick={() => { setSelected(null); setActiveSection('people'); }}><Users size={17}/> People</button><button className={`nav-item nav-button ${activeSection === 'assessments' ? 'active' : ''}`} onClick={() => { setSelected(null); setActiveSection('assessments'); }}><FileQuestion size={17}/> Assessments</button><button className={`nav-item nav-button ${activeSection === 'results' ? 'active' : ''}`} onClick={() => { setSelected(null); setActiveSection('results'); }}><BarChart3 size={17}/> Hasil Tes</button><button className={`nav-item nav-button ${activeSection === 'resets' ? 'active' : ''}`} onClick={() => { setSelected(null); setActiveSection('resets'); setError(''); }}><RotateCcw size={17}/> Reset Jawaban</button></nav>
    </aside>

    <section className="main-area">
      <header className="topbar"><div className="breadcrumbs">EPA <span>/</span> <b>{activeSection === 'people' ? 'People' : activeSection === 'resets' ? 'Reset Jawaban' : activeSection === 'results' ? 'Hasil Tes' : 'Assessments'}</b></div><div className="top-actions"><span className="role-pill">ADMIN</span><ProfileMenu user={user} onLogout={onLogout}/></div></header>
      <div className="content">
        {activeSection === 'assessments' ? <>
        <div className="page-heading"><div><div className="eyebrow">PEOPLE DEVELOPMENT <span>·</span> PERFORMANCE</div><h1>Assessment library</h1><p>Build and manage the assessments that help your people grow.</p></div><div className="heading-actions"><button className="primary-button" onClick={() => setTestModal(null)}><Plus size={17}/> Create assessment</button></div></div>
        <div className="stats-grid"><Stat label="TOTAL ASSESSMENTS" value={String(tests.length).padStart(2, '0')} foot="Across all teams" icon={<ClipboardList/>} tone="lavender"/><Stat label="TOTAL QUESTIONS" value={String(questionTotal).padStart(2, '0')} foot="Ready to be assigned" icon={<FileQuestion/>} tone="mint"/><Stat label="COMPLETION RATE" value="—" foot="No active campaigns" icon={<Activity/>} tone="peach"/><div className="formula-card"><div className="formula-head">TOTAL NILAI PER TES</div><div className="equation"><strong>100</strong><span className="score-unit">poin</span></div><p>Dibagi otomatis ke semua pertanyaan</p><div className="formula-dots"><i/><i/><i/><i/><i/></div></div></div>
        <section className="panel"><div className="panel-top"><div><h2>Your assessments <span className="result-count">{pageInfo.total}</span></h2><p>Manage question sets for your performance reviews.</p></div><div className="panel-tools"><label className="search-box"><Search size={16}/><input value={query} onChange={e => setQuery(e.target.value)} placeholder="Search assessments..."/></label><button className="filter-button" onClick={() => toast('Daftar diurutkan berdasarkan nama.')}><ArrowDownUp size={15}/> Sort <ChevronDown size={14}/></button><button className="square-button" aria-label="Opsi tampilan"><MoreHorizontal size={18}/></button></div></div>
          {error && <div className="error-banner"><span>{error}</span><button onClick={() => setError('')} aria-label="Tutup"><X size={16}/></button></div>}
          <div className="table-wrap"><table><thead><tr><th>ASSESSMENT NAME</th><th>QUESTIONS</th><th>LAST UPDATED</th><th>STATUS</th><th/></tr></thead><tbody>
            {loading ? <tr><td colSpan={5} className="empty-row">Loading assessments...</td></tr> : filtered.length === 0 ? <tr><td colSpan={5} className="empty-row"><div className="empty-icon"><FileQuestion size={21}/></div><b>{query ? 'No assessments found' : 'Your library is ready'}</b><span>{query ? 'Try another search term.' : 'Create your first assessment to get started.'}</span>{!query && <button className="text-button" onClick={() => setTestModal(null)}><Plus size={15}/> Create an assessment</button>}</td></tr> : filtered.map((test, index) => <tr key={test.id} className="test-row"><td><button className="name-cell" onClick={() => void loadDetail(test.id)}><span className={`test-icon icon-${index % 3}`}><ClipboardList size={17}/></span><span><b>{test.name}</b><small>{test.description || 'Performance assessment'}</small>{test.duration_minutes && <small className="duration-label">Batas waktu: {durationLabel(test.duration_minutes)}</small>}</span></button></td><td><span className="question-count">{String(test.questions_count || 0).padStart(2, '0')} <small>questions</small></span></td><td><span className="updated">{test.created_at ? new Date(test.created_at).toLocaleDateString('id-ID', { day: '2-digit', month: 'short', year: 'numeric' }) : 'Just now'}</span></td><td><button type="button" className={`test-status-switch ${test.status === 'active' ? 'is-active' : ''}`} aria-pressed={test.status === 'active'} aria-label={test.status === 'active' ? `Nonaktifkan ${test.name}` : `Aktifkan ${test.name}`} onClick={() => updateTestStatus(test)}><span className="switch-track"><i/></span><span>{test.status === 'active' ? 'Aktif' : 'Nonaktif'}</span></button></td><td><div className="row-actions"><button aria-label="Kelola pertanyaan" title="Kelola pertanyaan" onClick={() => void loadDetail(test.id)}><ArrowRight size={16}/></button><button aria-label="Edit tes" title="Edit tes" onClick={() => setTestModal(test)}><Pencil size={15}/></button><button aria-label="Hapus tes" title="Hapus tes" onClick={() => void deleteTest(test)}><Trash2 size={15}/></button></div></td></tr>)}
          </tbody></table></div><div className="panel-footer"><span>Showing <b>{pageInfo.total ? (pageInfo.current_page - 1) * 50 + 1 : 0}–{Math.min(pageInfo.current_page * 50, pageInfo.total)}</b> of <b>{pageInfo.total}</b> assessments</span><div><button disabled={pageInfo.current_page <= 1} onClick={() => void loadTests(pageInfo.current_page - 1)}>← Previous</button><button disabled={pageInfo.current_page >= pageInfo.last_page} onClick={() => void loadTests(pageInfo.current_page + 1)}>Next →</button></div></div>
        </section><footer className="page-footer"><span>© 2026 PT Rapid Plast Indonesia <i>·</i> Employee Performance Assessment</span><span><a href="#">Privacy</a><a href="#">Terms</a><span>Made with care <b>♥</b></span></span></footer>
        </> : activeSection === 'resets' ? <AdminResults/> : activeSection === 'results' ? <AdminScoreResults/> : <>
          <div className="page-heading"><div><div className="eyebrow">PEOPLE DEVELOPMENT</div><h1>People</h1><p>Kelola akun karyawan yang dapat mengerjakan assessment.</p></div></div>
          <EmployeeManager onNotice={toast} askConfirmation={askConfirmation}/>
        </>}
      </div>
    </section>
    {selected && <div className="overlay" onMouseDown={e => { if (e.target === e.currentTarget) setSelected(null); }}><section className="drawer"><div className="drawer-head"><div><div className="eyebrow">ASSESSMENT DETAILS</div><h2>{selected.name}</h2><p>{selected.description || 'Manage the questions in this assessment.'}</p></div><button className="icon-button" onClick={() => setSelected(null)} aria-label="Tutup"><X size={19}/></button></div><div className="drawer-content"><div className="question-summary"><div><span className="metric-label">QUESTIONS IN THIS TEST</span><b>{String(selected.questions?.length || 0).padStart(2, '0')}</b></div><span className={`status ${selected.status === 'active' ? 'status-active' : ''}`}><i/> {selected.status === 'active' ? 'Aktif' : 'Nonaktif'}</span></div><div className="question-list-head"><h3>Questions</h3><button className="primary-button compact" onClick={() => setQuestionModal(null)}><Plus size={15}/> Add question</button></div>{(selected.questions || []).length === 0 ? <div className="question-empty"><FileQuestion size={22}/><b>No questions yet</b><span>Add a question to start building this assessment.</span></div> : <div className="question-list">{selected.questions?.map((q, i) => <article className="question-card" key={q.id}><div className="question-number">{String(i + 1).padStart(2, '0')}</div><div className="question-copy"><b>{q.prompt}</b><span className="points-label">{q.points} poin</span>{q.choices?.length ? <div className="choice-preview">{q.choices.map(choice => <span className={choice.is_correct ? 'correct-choice' : ''} key={choice.id}><i>{choice.is_correct ? '✓' : '○'}</i>{choice.text}{choice.is_correct && <small>BENAR</small>}</span>)}</div> : <span>Answer: {q.answer}</span>}{q.media_url && <a href={q.media_url.startsWith('http') ? q.media_url : `${API}${q.media_url}`} target="_blank" rel="noreferrer" className="media-link">{q.media_type === 'video' ? '▶ View video' : '▧ View image'}</a>}</div><div className="row-actions"><button aria-label="Edit pertanyaan" onClick={() => setQuestionModal(q)}><Pencil size={15}/></button><button aria-label="Hapus pertanyaan" onClick={() => void deleteQuestion(q)}><Trash2 size={15}/></button></div></article>)}</div>}<div className="drawer-note"><span className="note-mark">i</span><span><b>Penilaian otomatis</b><small>Perubahan berlaku untuk percobaan baru. Jawaban dan nilai dari percobaan sebelumnya tetap tersimpan sesuai versi pertanyaan saat tes dimulai. Total nilai tes 100 poin dan dibagi otomatis.</small></span></div></div></section></div>}
    {testModal !== false && <TestForm initial={testModal} onClose={() => setTestModal(false)} onSave={async (values) => { try { if (testModal) await request(`/admin/tests/${testModal.id}`, { method: 'PUT', headers: {'Content-Type':'application/json'}, body: JSON.stringify(values) }); else await request('/admin/tests', { method: 'POST', headers: {'Content-Type':'application/json'}, body: JSON.stringify(values) }); setTestModal(false); await loadTests(); toast(testModal ? 'Assessment updated' : 'Assessment created'); } catch (e) { throw e; } }}/>} 
    {questionModal !== false && selected && <QuestionForm initial={questionModal} onClose={() => setQuestionModal(false)} onSave={async (values) => { const form = new FormData(); form.append('prompt', values.prompt); form.append('answer', values.answer); if (values.clearChoices) form.append('clear_choices', '1'); values.choices.forEach((choice, index) => { if (choice.id) form.append(`choices[${index}][id]`, String(choice.id)); form.append(`choices[${index}][text]`, choice.text); form.append(`choices[${index}][is_correct]`, choice.is_correct ? '1' : '0'); form.append(`choices[${index}][position]`, String(index + 1)); }); if (values.media) form.append('media', values.media); if (questionModal) form.append('_method', 'PUT'); await request(`/admin/tests/${selected.id}/questions${questionModal ? `/${questionModal.id}` : ''}`, { method: 'POST', body: form }); setQuestionModal(false); await loadDetail(selected.id); await loadTests(); toast(questionModal ? 'Question updated' : 'Question added'); }}/>} 
    {confirmation && <ConfirmationModal confirmation={confirmation} onClose={() => setConfirmation(null)}/>}
    {notice && <div className="toast"><Check size={16}/>{notice}</div>}
  </main>;
}

function Stat({ label, value, foot, icon, tone }: { label: string; value: string; foot: string; icon: React.ReactNode; tone: string }) { return <div className="stat-card"><div className="stat-top"><span>{label}</span><i className={`stat-icon ${tone}`}>{icon}</i></div><strong>{value}</strong><small>{foot}</small></div>; }

function TestForm({ initial, onClose, onSave }: { initial: Test | null; onClose: () => void; onSave: (data: {name:string;description:string;duration_minutes:number|null}) => Promise<void> }) {
  const initialDuration = initial?.duration_minutes;
  const useHours = Boolean(initialDuration && initialDuration % 60 === 0);
  const [name, setName] = useState(initial?.name || ''); const [description, setDescription] = useState(initial?.description || ''); const [durationValue,setDurationValue]=useState(initialDuration ? String(useHours ? initialDuration / 60 : initialDuration) : ''); const [durationUnit,setDurationUnit]=useState<'minutes'|'hours'>(useHours ? 'hours' : 'minutes'); const [busy, setBusy] = useState(false); const [error, setError] = useState('');
  async function submit(e: React.FormEvent) { e.preventDefault(); setBusy(true); setError(''); try { await onSave({ name, description, duration_minutes: durationValue ? Number(durationValue) * (durationUnit === 'hours' ? 60 : 1) : null }); } catch (x) { setError(x instanceof Error ? x.message : 'Save failed'); } finally { setBusy(false); } }
  return <div className="overlay" onMouseDown={e => { if (e.target === e.currentTarget) onClose(); }}><form className="modal" onSubmit={submit}><div className="modal-head"><div><div className="eyebrow">ASSESSMENT LIBRARY</div><h2>{initial ? 'Edit assessment' : 'Create assessment'}</h2><p>Atur nama, deskripsi, dan batas waktu pengerjaan.</p></div><button type="button" className="icon-button" onClick={onClose}><X size={19}/></button></div><label className="field-label">Nama tes <span>*</span><input required maxLength={150} value={name} onChange={e => setName(e.target.value)} placeholder="Contoh: Evaluasi tengah tahun"/></label><label className="field-label">Deskripsi <small>OPSIONAL</small><textarea rows={3} maxLength={1000} value={description} onChange={e => setDescription(e.target.value)} placeholder="Keterangan tes"/></label><div className="duration-fields"><label className="field-label">Batas pengerjaan <small>OPSIONAL</small><input type="number" min="1" max={durationUnit === 'hours' ? 24 : 1440} value={durationValue} onChange={e=>setDurationValue(e.target.value)} placeholder="Tanpa batas"/></label><label className="field-label">Satuan<select value={durationUnit} onChange={e=>setDurationUnit(e.target.value as 'minutes'|'hours')}><option value="minutes">Menit</option><option value="hours">Jam</option></select></label></div><p className="duration-hint">Kosongkan untuk tes tanpa batas waktu. Perubahan durasi berlaku untuk percobaan berikutnya.</p>{error && <div className="form-error">{error}</div>}<div className="modal-actions"><button type="button" className="secondary-button" onClick={onClose}>Batal</button><button className="primary-button" disabled={busy}>{busy ? 'Menyimpan…' : initial ? 'Simpan perubahan' : 'Buat tes'}</button></div></form></div>;
}

function QuestionForm({ initial, onClose, onSave }: { initial: Question | null; onClose: () => void; onSave: (data: { prompt: string; answer: string; media: File | null; choices: Array<{ id?: number; text: string; is_correct: boolean }>; clearChoices: boolean }) => Promise<void> }) {
  const initialChoices = initial?.choices || [];
  const [prompt, setPrompt] = useState(initial?.prompt || '');
  const [answer, setAnswer] = useState(initial?.answer || '');
  const [useChoices, setUseChoices] = useState(initial ? initialChoices.length > 0 : true);
  const [choices, setChoices] = useState<Array<{ id?: number; text: string; is_correct: boolean }>>(initialChoices.length ? initialChoices.map(({ id, text, is_correct }) => ({ id, text, is_correct })) : initial ? [] : [{ text: '', is_correct: true }, { text: '', is_correct: false }]);
  const [media, setMedia] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  function updateChoice(index: number, text: string) {
    setChoices(current => current.map((choice, i) => i === index ? { ...choice, text } : choice));
  }
  function markCorrect(index: number) {
    setChoices(current => current.map((choice, i) => ({ ...choice, is_correct: i === index })));
  }
  function removeChoice(index: number) {
    setChoices(current => {
      const next = current.filter((_, i) => i !== index);
      if (!next.some(choice => choice.is_correct) && next.length) next[0].is_correct = true;
      return next;
    });
  }
  function toggleChoices(enabled: boolean) {
    setUseChoices(enabled);
    if (enabled && choices.length === 0) setChoices([{ text: '', is_correct: true }, { text: '', is_correct: false }]);
  }
  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    const selectedChoices = useChoices ? choices.map(choice => ({ ...choice, text: choice.text.trim() })) : [];
    if (useChoices && (selectedChoices.length < 2 || selectedChoices.some(choice => !choice.text))) {
      setError('Isi minimal dua pilihan jawaban.');
      return;
    }
    if (useChoices && selectedChoices.filter(choice => choice.is_correct).length !== 1) {
      setError('Pilih tepat satu jawaban yang benar.');
      return;
    }
    if (!useChoices && !answer.trim()) {
      setError('Jawaban wajib diisi.');
      return;
    }
    const correctAnswer = selectedChoices.find(choice => choice.is_correct)?.text || answer.trim();
    setBusy(true);
    try { await onSave({ prompt, answer: correctAnswer, media, choices: selectedChoices, clearChoices: !useChoices }); }
    catch (x) { setError(x instanceof Error ? x.message : 'Save failed'); }
    finally { setBusy(false); }
  }

  return <div className="overlay" onMouseDown={e => { if (e.target === e.currentTarget) onClose(); }}><form className="modal question-modal" onSubmit={submit}>
    <div className="modal-head"><div><div className="eyebrow">QUESTION BUILDER</div><h2>{initial ? 'Edit question' : 'Add a question'}</h2><p>Tambahkan pertanyaan dan atur pilihan jawaban sesuka kebutuhan.</p></div><button type="button" className="icon-button" onClick={onClose}><X size={19}/></button></div>
    <label className="field-label">Pertanyaan <span>*</span><textarea required maxLength={5000} rows={3} value={prompt} onChange={e => setPrompt(e.target.value)} placeholder="Contoh: Berapakah 1 + 1?"/></label>
    <div className="score-allocation-hint"><b>Total nilai tes: 100 poin</b><span>Poin tiap pertanyaan dibagi otomatis sesuai jumlah pertanyaan. Contoh: 5 pertanyaan mendapat 20 poin per pertanyaan.</span></div>
    <div className="choice-toggle"><div><b>Pilihan jawaban</b><small>Aktifkan untuk membuat pilihan ganda. Jumlah pilihan bebas.</small></div><label className="switch"><input type="checkbox" checked={useChoices} onChange={e => toggleChoices(e.target.checked)}/><span/></label></div>
    {useChoices ? <div className="choice-builder"><div className="choice-builder-head"><span>PILIHAN</span><span>TANDAI JAWABAN BENAR</span></div>{choices.map((choice, index) => <div className="choice-edit-row" key={choice.id || `new-${index}`}><span className="choice-edit-index">{String(index + 1).padStart(2, '0')}</span><input required maxLength={5000} value={choice.text} onChange={e => updateChoice(index, e.target.value)} placeholder={`Teks pilihan ${index + 1}`}/><label className="correct-radio" title="Tandai sebagai jawaban benar"><input type="radio" name="correct-choice" checked={choice.is_correct} onChange={() => markCorrect(index)}/><span>{choice.is_correct ? 'Benar' : ''}</span></label><button type="button" className="choice-remove" aria-label={`Hapus pilihan ${index + 1}`} disabled={choices.length <= 2} onClick={() => removeChoice(index)}><Trash2 size={15}/></button></div>)}<button type="button" className="add-choice-button" onClick={() => setChoices(current => [...current, { text: '', is_correct: false }])}><Plus size={15}/> Tambah pilihan</button><small className="choice-hint">Pilih satu jawaban benar. Maksimal 20 pilihan.</small></div> : <label className="field-label">Jawaban teks <span>*</span><textarea required maxLength={5000} rows={2} value={answer} onChange={e => setAnswer(e.target.value)} placeholder="Masukkan jawaban yang benar..."/></label>}
    <label className="field-label">Gambar atau video <small>OPSIONAL · MAKS. 20 MB</small><input className="file-input" type="file" accept="image/jpeg,image/png,image/webp,video/mp4,video/webm,video/quicktime" onChange={e => setMedia(e.target.files?.[0] || null)}/>{initial?.media_url && !media && <small className="existing-file">Media lama masih terpasang. Pilih file baru untuk menggantinya.</small>}</label>
    {error && <div className="form-error">{error}</div>}<div className="modal-actions"><button type="button" className="secondary-button" onClick={onClose}>Batal</button><button className="primary-button" disabled={busy}>{busy ? 'Menyimpan...' : initial ? 'Simpan perubahan' : 'Tambah pertanyaan'}</button></div>
  </form></div>;
}

function Login({ onLogin }: { onLogin: (user: AppUser) => void }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  async function submit(event: React.FormEvent) {
    event.preventDefault(); setBusy(true); setError('');
    try {
      const result = await request<{data:{user:AppUser}}>('/auth/login', { method: 'POST', headers: {'Content-Type':'application/json'}, body: JSON.stringify({email, password}) });
      onLogin(result.data.user);
    } catch (e) { setError(e instanceof Error ? e.message : 'Tidak bisa masuk.'); }
    finally { setBusy(false); }
  }
  return <main className="auth-screen"><form className="auth-card" onSubmit={submit}><div className="auth-brand"><Image className="brand-logo" src={LOGO_SRC} alt="Logo PT Rapid Plast Indonesia" width={48} height={48} priority unoptimized/><span className="brand-copy">EPA<small>PT RAPID PLAST INDONESIA</small></span></div><div className="eyebrow">EMPLOYEE PERFORMANCE ASSESSMENT</div><h1>Masuk ke EPA</h1><p>Gunakan akun admin atau karyawan yang sudah dibuat.</p><label className="field-label">Email<input type="email" required autoComplete="username" value={email} onChange={e => setEmail(e.target.value)} placeholder="nama@perusahaan.com"/></label><label className="field-label">Kata sandi<input type="password" required autoComplete="current-password" value={password} onChange={e => setPassword(e.target.value)} placeholder="Masukkan kata sandi"/></label>{error && <div className="form-error">{error}</div>}<button className="primary-button auth-submit" disabled={busy}>{busy ? 'Memeriksa akun...' : 'Masuk'}</button><small>Akun karyawan diberikan oleh administrator.</small></form></main>;
}

function EmployeeHome({ user, onLogout }: { user: AppUser; onLogout: () => void }) {
  const [tests, setTests] = useState<EmployeeTest[]>([]);
  const [attempt, setAttempt] = useState<Attempt | null>(null);
  const [answers, setAnswers] = useState<Record<number, string | number>>({});
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [confirmation, setConfirmation] = useState<Confirmation | null>(null);
  const [clockNow, setClockNow] = useState(Date.now());
  const timeoutSubmitted = useRef<number | null>(null);
  const submittingAttempt = useRef<number | null>(null);
  const remainingSeconds = attempt?.status === 'in_progress' && attempt.expires_at
    ? Math.ceil((new Date(attempt.expires_at).getTime() - clockNow) / 1000)
    : null;

  const loadTests = useCallback(async () => {
    setLoading(true);
    try { const result = await request<{data:{data:EmployeeTest[]}}>('/employee/tests'); setTests(result.data.data); setError(''); }
    catch (e) { setError(e instanceof Error ? e.message : 'Gagal memuat daftar tes.'); }
    finally { setLoading(false); }
  }, []);
  useEffect(() => { void loadTests(); }, [loadTests]);
  useEffect(() => {
    if (!attempt || attempt.status !== 'in_progress' || !attempt.expires_at) return;
    const timer = window.setInterval(() => setClockNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, [attempt?.id, attempt?.status, attempt?.expires_at]);
  useEffect(() => {
    if (!attempt || attempt.status !== 'in_progress' || remainingSeconds === null || remainingSeconds > 0 || timeoutSubmitted.current === attempt.id) return;
    timeoutSubmitted.current = attempt.id;
    setConfirmation(null);
    setError('Waktu habis. Jawaban yang sudah terisi sedang dikirim.');
    void submitAnswers();
  }, [attempt, remainingSeconds]);
  useEffect(() => {
    if (!attempt || attempt.status !== 'in_progress') return;
    let stopped = false;
    const refreshAttempt = async () => {
      try {
        const result = await request<{data:Attempt}>(`/employee/attempts/${attempt.id}`);
        if (stopped) return;
        const questionsChanged = JSON.stringify(attempt.questions) !== JSON.stringify(result.data.questions);
        const testChanged = JSON.stringify(attempt.test) !== JSON.stringify(result.data.test);
        const statusChanged = attempt.status !== result.data.status;
        if (questionsChanged || testChanged || statusChanged) {
          if (questionsChanged) {
            setAnswers({});
            setError('Admin memperbarui pertanyaan. Tampilan tes sudah diperbarui; silakan periksa kembali jawaban Anda.');
          }
          setAttempt(result.data);
        }
      } catch { /* Keep the current assessment visible if the API is briefly unavailable. */ }
    };
    const timer = window.setInterval(() => void refreshAttempt(), 15000);
    return () => { stopped = true; window.clearInterval(timer); };
  }, [attempt]);

  async function start(test: EmployeeTest) {
    setBusy(true); setError('');
    try { const result = await request<{data:Attempt}>(`/employee/tests/${test.id}/attempts`, { method: 'POST' }); timeoutSubmitted.current = null; setAttempt(result.data); setClockNow(Date.now()); setAnswers({}); }
    catch (e) { setError(e instanceof Error ? e.message : 'Tidak dapat memulai tes.'); }
    finally { setBusy(false); }
  }
  function submitAttempt() {
    if (!attempt) return;
    if (remainingSeconds !== null && remainingSeconds <= 0) { void submitAnswers(); return; }
    const incomplete = attempt.questions.some(q => answers[q.id] === undefined || answers[q.id] === '');
    if (incomplete) { setError('Jawab semua pertanyaan sebelum mengirim.'); return; }
    setConfirmation({ message: 'Kirim jawaban sekarang? Jawaban tidak dapat diubah setelah dikirim.', actionLabel: 'Kirim jawaban', onConfirm: submitAnswers });
  }

  async function submitAnswers() {
    if (!attempt) return;
    if (submittingAttempt.current === attempt.id) return;
    submittingAttempt.current = attempt.id;
    setBusy(true); setError('');
    const payload = attempt.questions.filter(q => answers[q.id] !== undefined && answers[q.id] !== '').map(q => q.choices.length
      ? { question_id: q.id, choice_id: Number(answers[q.id]) }
      : { question_id: q.id, answer_text: String(answers[q.id]) });
    try { const result = await request<{data:Attempt}>(`/employee/attempts/${attempt.id}/submit`, { method: 'POST', headers: {'Content-Type':'application/json'}, body: JSON.stringify({answers: payload}) }); setAttempt(result.data); await loadTests(); }
    catch (e) { setError(e instanceof Error ? e.message : 'Gagal mengirim jawaban.'); }
    finally { submittingAttempt.current = null; setBusy(false); }
  }

  return <main className="employee-shell"><header className="employee-topbar"><a className="brand" href="#"><Image className="brand-logo" src={LOGO_SRC} alt="Logo PT Rapid Plast Indonesia" width={38} height={38} priority unoptimized/><span className="brand-copy">EPA<small>PT RAPID PLAST INDONESIA</small></span></a><div className="top-actions"><span className="role-pill employee-role">KARYAWAN</span><ProfileMenu user={user} onLogout={onLogout}/></div></header>
    <section className="employee-content">{!attempt ? <><div className="eyebrow">PENGEMBANGAN KINERJA</div><h1>Tes untuk Anda</h1><p className="employee-intro">Pilih tes yang tersedia. Jawaban Anda disimpan saat dikirim.</p>{error && <div className="error-banner">{error}</div>}{loading ? <div className="employee-empty">Memuat daftar tes…</div> : tests.length === 0 ? <div className="employee-empty"><ClipboardList size={25}/><b>Tidak ada tes yang perlu dikerjakan</b><span>Tes yang sudah selesai disembunyikan. Hubungi admin jika perlu mengulang tes.</span></div> : <div className="employee-test-list">{tests.map(test => <article className="employee-test-card" key={test.id}><span className="test-icon icon-0"><ClipboardList size={19}/></span><div className="employee-test-copy"><h2>{test.name}</h2><p>{test.description || 'Assessment kinerja'} · {test.questions_count} pertanyaan</p>{test.duration_minutes && <small className="duration-label">Batas waktu: {durationLabel(test.duration_minutes)}</small>}{test.latest_attempt === 'submitted' && <small className="completed-note">Selesai · Hubungi admin jika perlu mengulang tes</small>}</div><button className="primary-button" disabled={busy || test.latest_attempt === 'submitted'} onClick={() => void start(test)}><Play size={15}/> {test.latest_attempt === 'submitted' ? 'Selesai' : test.latest_attempt === 'in_progress' ? 'Lanjutkan tes' : 'Mulai tes'}</button></article>)}</div>}</> : <><button className="back-button" onClick={() => { setAttempt(null); setAnswers({}); setError(''); }}>← Kembali ke daftar tes</button><div className="eyebrow">{attempt.status === 'submitted' ? 'HASIL PENILAIAN' : 'SEDANG MENGERJAKAN'}</div><h1>{attempt.test.name}</h1><p className="employee-intro">{attempt.status === 'submitted' ? 'Jawaban dan hasil tes Anda.' : `${attempt.questions.length} pertanyaan · Setiap jawaban benar mendapat poin sesuai bobot.`}</p>{attempt.status === 'in_progress' && remainingSeconds !== null && <div className={`assessment-timer ${remainingSeconds <= 60 ? 'timer-warning' : ''}`}><span>Batas pengerjaan</span><strong>{countdownLabel(remainingSeconds)}</strong></div>}{error && <div className="error-banner">{error}</div>}
      {attempt.status === 'submitted' ? <><div className="score-card"><span><Trophy size={22}/></span><div><small>SKOR AKHIR</small><strong>{attempt.score} <i>/</i> {attempt.max_score}</strong></div><b>{attempt.max_score ? Math.round((Number(attempt.score) / Number(attempt.max_score)) * 100) : 0}%</b></div><div className="employee-question-list">{attempt.questions.map((q, index) => <article className="employee-question-card" key={q.id}><div className="question-card-top"><span className="question-number">{String(index + 1).padStart(2, '0')}</span><span className={q.is_correct ? 'answer-result correct' : 'answer-result incorrect'}>{q.is_correct ? 'Benar' : 'Belum tepat'} · {q.points_awarded}/{q.points} poin</span></div><h3>{q.prompt}</h3><p>Jawaban Anda: <b>{q.selected_choice_text || q.answer_text || '—'}</b></p><p>Jawaban benar: <b>{q.correct_answer}</b></p></article>)}</div></> : <><div className="progress-line"><span>{Object.keys(answers).filter(id => answers[Number(id)] !== '').length} dari {attempt.questions.length} dijawab</span><div><i style={{width:`${attempt.questions.length ? Object.keys(answers).length / attempt.questions.length * 100 : 0}%`}}/></div></div><div className="employee-question-list">{attempt.questions.map((q, index) => <article className="employee-question-card" key={q.id}><div className="question-card-top"><span className="question-number">{String(index + 1).padStart(2, '0')}</span><span className="points-label">{q.points} poin</span></div><h3>{q.prompt}</h3>{q.media_url && <a className="media-link" href={`${API}${q.media_url}`} target="_blank" rel="noreferrer">{q.media_type === 'video' ? 'Lihat video' : 'Lihat gambar'}</a>}{q.choices.length ? <div className="employee-choices">{q.choices.map(choice => <label className={answers[q.id] === choice.id ? 'employee-choice selected' : 'employee-choice'} key={choice.id}><input type="radio" name={`question-${q.id}`} checked={answers[q.id] === choice.id} onChange={() => setAnswers(current => ({...current, [q.id]: choice.id}))}/><span>{choice.text}</span></label>)}</div> : <textarea className="employee-text-answer" rows={2} value={String(answers[q.id] || '')} onChange={e => setAnswers(current => ({...current, [q.id]: e.target.value}))} placeholder="Tulis jawaban Anda…"/>}</article>)}</div><div className="submit-row"><span>Pastikan semua jawaban sudah benar sebelum dikirim.</span><button className="primary-button" disabled={busy} onClick={() => void submitAttempt()}>{busy ? 'Mengirim...' : 'Kirim jawaban'}</button></div></>}
    </>}</section>{confirmation && <ConfirmationModal confirmation={confirmation} onClose={() => setConfirmation(null)}/>}</main>;
}

function EmployeeManager({ onNotice, askConfirmation }: { onNotice: (message: string) => void; askConfirmation: AskConfirmation }) {
  const [employees, setEmployees] = useState<Array<{id:number;name:string;email:string;is_active:boolean}>>([]);
  const [name, setName] = useState(''); const [email, setEmail] = useState(''); const [password, setPassword] = useState('');
  const [error, setError] = useState(''); const [busy, setBusy] = useState(false);
  const load = useCallback(async () => { try { const result = await request<{data:{data:Array<{id:number;name:string;email:string;is_active:boolean}>}}>('/admin/employees'); setEmployees(result.data.data); } catch (e) { setError(e instanceof Error ? e.message : 'Gagal memuat karyawan.'); } }, []);
  useEffect(() => { void load(); }, [load]);
  async function add(event: React.FormEvent) { event.preventDefault(); setBusy(true); setError(''); try { await request('/admin/employees', {method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({name,email,password})}); setName(''); setEmail(''); setPassword(''); await load(); onNotice('Akun karyawan berhasil dibuat'); } catch (e) { setError(e instanceof Error ? e.message : 'Gagal membuat akun.'); } finally { setBusy(false); } }
  function deactivate(employee: {id:number;name:string}) { askConfirmation(`Nonaktifkan akun ${employee.name}?`, 'Nonaktifkan', async () => { try { await request(`/admin/employees/${employee.id}`,{method:'DELETE'}); await load(); onNotice('Akun dinonaktifkan'); } catch (e) { setError(e instanceof Error ? e.message : 'Gagal menonaktifkan akun.'); } }); }
  return <section className="panel people-panel"><div className="panel-top"><div><h2>Daftar karyawan <span className="result-count">{employees.length}</span></h2><p>Buat akun baru dan kelola akses karyawan.</p></div></div><form onSubmit={add} className="employee-create-form"><label className="field-label">Nama<input required maxLength={150} value={name} onChange={e=>setName(e.target.value)} placeholder="Nama karyawan"/></label><label className="field-label">Email<input required type="email" maxLength={254} value={email} onChange={e=>setEmail(e.target.value)} placeholder="nama@perusahaan.com"/></label><label className="field-label">Kata sandi awal <small>MIN. 12 KARAKTER</small><input required type="password" minLength={12} value={password} onChange={e=>setPassword(e.target.value)} placeholder="Buat kata sandi"/></label><button className="primary-button" disabled={busy}><Plus size={14}/> {busy ? 'Membuat akun…' : 'Tambah karyawan'}</button></form>{error&&<div className="form-error people-error">{error}</div>}<div className="employee-admin-list">{employees.length === 0 && !error ? <div className="people-empty">Belum ada karyawan. Tambahkan akun pertama melalui formulir di atas.</div> : employees.map(person=><div key={person.id}><span><b>{person.name}</b><small>{person.email} · {person.is_active?'Aktif':'Nonaktif'}</small></span>{person.is_active&&<button className="secondary-button" onClick={()=>void deactivate(person)}>Nonaktifkan</button>}</div>)}</div></section>;
}

function ProfileMenu({ user, onLogout }: { user: AppUser; onLogout: () => void }) {
  const [open,setOpen]=useState(false);
  const menuRef=useRef<HTMLDivElement>(null);
  useEffect(()=>{
    if(!open)return;
    const closeOutside=(event:PointerEvent)=>{if(event.target instanceof Node&&!menuRef.current?.contains(event.target))setOpen(false);};
    const closeEscape=(event:KeyboardEvent)=>{if(event.key==='Escape')setOpen(false);};
    document.addEventListener('pointerdown',closeOutside);
    document.addEventListener('keydown',closeEscape);
    return ()=>{document.removeEventListener('pointerdown',closeOutside);document.removeEventListener('keydown',closeEscape);};
  },[open]);
  return <div className="profile-menu" ref={menuRef}>
    <button type="button" className="profile-trigger" aria-haspopup="menu" aria-expanded={open} aria-label={`Profil ${user.name}`} onClick={()=>setOpen(value=>!value)}>
      <span className="profile-avatar" aria-hidden="true">{user.name.trim().charAt(0).toUpperCase()}</span><span className="profile-trigger-name">{user.name}</span><ChevronDown className="profile-menu-chevron" size={14}/>
    </button>
    {open&&<div className="profile-popover" role="menu"><div className="profile-popover-user"><b>{user.name}</b><small>{user.email}</small></div><button type="button" role="menuitem" className="profile-logout" onClick={()=>{setOpen(false);onLogout();}}><LogOut size={15}/> Keluar</button></div>}
  </div>;
}

function ConfirmationModal({ confirmation, onClose }: { confirmation: Confirmation; onClose: () => void }) {
  const [busy, setBusy] = useState(false);
  async function confirm() {
    setBusy(true);
    try { await confirmation.onConfirm(); onClose(); }
    finally { setBusy(false); }
  }
  return <div className="overlay confirmation-overlay" onMouseDown={event => { if (event.target === event.currentTarget && !busy) onClose(); }}><section className="modal confirmation-modal" role="alertdialog" aria-modal="true" aria-labelledby="confirmation-title" aria-describedby="confirmation-message"><div className="modal-head"><div><div className="eyebrow">KONFIRMASI</div><h2 id="confirmation-title">Lanjutkan tindakan?</h2><p id="confirmation-message">{confirmation.message}</p></div></div><div className="modal-actions"><button type="button" className="secondary-button" disabled={busy} onClick={onClose}>Batal</button><button type="button" className="primary-button" disabled={busy} onClick={() => void confirm()}>{busy ? 'Memproses…' : confirmation.actionLabel}</button></div></section></div>;
}

function AdminScoreResults() {
  const [rows,setRows]=useState<AttemptRow[]>([]);
  const [loading,setLoading]=useState(true);
  const [error,setError]=useState('');
  const loadRows=useCallback(async()=>{
    setLoading(true); setError('');
    try { const result=await request<{data:{data:AttemptRow[]}}>('/admin/attempts'); setRows(result.data.data); }
    catch(e) { setError(e instanceof Error?e.message:'Gagal memuat hasil tes.'); }
    finally { setLoading(false); }
  },[]);
  useEffect(()=>{void loadRows();},[loadRows]);
  const results=rows.filter(row=>row.status==='submitted');
  return <div className="score-results-page">
    <div className="page-heading"><div><div className="eyebrow">RINGKASAN PENILAIAN</div><h1>Hasil Tes</h1><p>Lihat skor dan jumlah jawaban benar atau salah dari percobaan terakhir.</p></div><button className="secondary-button" onClick={()=>void loadRows()} disabled={loading}>{loading?'Memuat…':'Muat ulang'}</button></div>
    <section className="panel"><div className="panel-top"><div><h2>Hasil karyawan <span className="result-count">{results.length}</span></h2><p>Hanya percobaan terakhir yang sudah dikirim ditampilkan.</p></div></div>
      {error&&<div className="error-banner"><span>{error}</span><button onClick={()=>setError('')} aria-label="Tutup"><X size={16}/></button></div>}
      <div className="table-wrap"><table><thead><tr><th>KARYAWAN</th><th>TES</th><th>SKOR</th><th>BENAR</th><th>SALAH</th><th>WAKTU KIRIM</th></tr></thead><tbody>
        {loading?<tr><td colSpan={6} className="empty-row">Memuat hasil tes…</td></tr>:results.map(row=><tr key={row.id}><td><span className="result-person"><b>{row.employee.name}</b><small>{row.employee.email}</small></span></td><td>{row.test.name}</td><td><strong className="result-score">{row.score}/{row.max_score}</strong></td><td><span className="result-answer-count is-correct">{Number(row.correct_answers_count)} benar</span></td><td><span className="result-answer-count is-incorrect">{Number(row.incorrect_answers_count)} salah</span></td><td>{row.submitted_at?new Date(row.submitted_at).toLocaleString('id-ID'):'—'}</td></tr>)}
        {!loading&&!error&&results.length===0&&<tr><td colSpan={6} className="empty-row">Belum ada hasil tes yang dikirim.</td></tr>}
      </tbody></table></div>
    </section>
  </div>;
}

function AdminResults() {
  const [rows, setRows] = useState<AttemptRow[]>([]);
  const [error,setError]=useState('');
  const [notice,setNotice]=useState('');
  const [loading,setLoading]=useState(true);
  const [confirmation,setConfirmation]=useState<Confirmation|null>(null);
  const loadRows=useCallback(async()=>{
    setLoading(true); setError('');
    try { const result=await request<{data:{data:AttemptRow[]}}>('/admin/attempts'); setRows(result.data.data); }
    catch(e) { setError(e instanceof Error?e.message:'Gagal memuat hasil.'); }
    finally { setLoading(false); }
  },[]);
  useEffect(()=>{void loadRows();},[loadRows]);
  async function grantReset(row:AttemptRow) {
    setError('');
    try {
      const result=await request<{data:AttemptRow}>(`/admin/attempts/${row.id}/reset`,{method:'POST'});
      setRows(current=>current.map(item=>item.employee.id===row.employee.id&&item.test.id===row.test.id?{...result.data,in_progress_attempt:result.data.id}:item));
      setNotice(`Jawaban dan hasil lama ${row.employee.name} untuk tes ini dihapus. Satu percobaan baru sudah disiapkan.`);
    } catch(e) { setError(e instanceof Error?e.message:'Gagal menyiapkan percobaan ulang.'); }
  }
  const displayRows=rows;
  return <div className="reset-page">
    <div className="page-heading"><div><div className="eyebrow">PENGELOLAAN PERCOBAAN</div><h1>Reset Jawaban</h1><p>Reset menghapus jawaban dan hasil lama untuk karyawan dan tes yang dipilih, lalu menyiapkan satu percobaan baru.</p></div><button className="secondary-button" onClick={()=>void loadRows()} disabled={loading}>{loading?'Memuat…':'Muat ulang'}</button></div>
    <section className="panel reset-results-panel"><div className="panel-top"><div><h2>Percobaan terakhir <span className="result-count">{displayRows.length}</span></h2><p>Ditampilkan satu percobaan terbaru untuk setiap karyawan dan tes.</p></div></div>
      {error&&<div className="error-banner"><span>{error}</span><button onClick={()=>setError('')} aria-label="Tutup"><X size={16}/></button></div>}
      {notice&&<div className="results-reset-notice">{notice}</div>}
      <div className="results-list">{loading?<div className="question-empty">Memuat percobaan…</div>:displayRows.map(row=><div key={`${row.employee.id}-${row.test.id}`}><span><b>{row.employee.name}</b><small>{row.test.name} · {row.status==='submitted'&&row.submitted_at?new Date(row.submitted_at).toLocaleString('id-ID'):'Sedang dikerjakan'}</small></span><strong>{row.status==='submitted'?`${row.score}/${row.max_score}`:'—'}</strong><button className="secondary-button" disabled={row.status!=='submitted'} onClick={()=>setConfirmation({message:`Reset jawaban ${row.employee.name} untuk “${row.test.name}”? Semua jawaban dan hasil terdahulu untuk tes ini akan dihapus. Satu percobaan baru akan disiapkan.`,actionLabel:'Hapus & reset',onConfirm:()=>grantReset(row)})}>{row.status==='in_progress'?'Sedang dikerjakan':'Reset jawaban'}</button></div>)}{!loading&&!error&&displayRows.length===0&&<div className="question-empty">Belum ada percobaan untuk ditampilkan.</div>}</div>
    </section>
    {confirmation&&<ConfirmationModal confirmation={confirmation} onClose={()=>setConfirmation(null)}/>}
  </div>;
}

export default function Home() {
  const [user,setUser]=useState<AppUser|null>(null);
  const [checking,setChecking]=useState(true);
  useEffect(()=>{
    window.localStorage.removeItem('epa_token');
    void request<{data:AppUser}>('/auth/me').then(result=>setUser(result.data)).catch(()=>setUser(null)).finally(()=>setChecking(false));
  },[]);
  function login(nextUser:AppUser){setUser(nextUser);}
  async function logout(){try{await request('/auth/logout',{method:'POST'});}catch{}setUser(null);}
  if(checking)return <main className="auth-screen"><div className="auth-loading">Memuat akun…</div></main>;
  if(!user)return <Login onLogin={login}/>;
  return user.role==='admin'?<AdminHome user={user} onLogout={()=>void logout()}/>:<EmployeeHome user={user} onLogout={()=>void logout()}/>;
}
