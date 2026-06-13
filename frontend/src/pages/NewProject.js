import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { projectsApi } from '../utils/api';
import './NewProject.css';

const LANGUAGES = [
  { code: 'en', name: 'English' }, { code: 'pl', name: 'Polish' },
  { code: 'de', name: 'German' }, { code: 'fr', name: 'French' },
  { code: 'es', name: 'Spanish' }, { code: 'it', name: 'Italian' },
  { code: 'nl', name: 'Dutch' }, { code: 'ru', name: 'Russian' },
  { code: 'cs', name: 'Czech' }, { code: 'sk', name: 'Slovak' },
  { code: 'uk', name: 'Ukrainian' }, { code: 'pt', name: 'Portuguese' },
];

export default function NewProject() {
  const navigate = useNavigate();
  const [form, setForm] = useState({
    name: '', sourceLang: 'en', targetLang: 'pl',
    description: '', sourceText: ''
  });
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const set = (k, v) => setForm(f => ({ ...f, [k]: v }));

  async function handleSubmit(e) {
    e.preventDefault();
    if (!form.name.trim()) return setError('Project name is required');
    if (!form.sourceText.trim()) return setError('Source text is required');
    setLoading(true);
    setError('');
    try {
      const project = await projectsApi.create(form);
      navigate(`/projects/${project.id}`);
    } catch (err) {
      setError(err.message);
      setLoading(false);
    }
  }

  return (
    <div>
      <div className="page-header">
        <div>
          <div className="page-title">New Project</div>
          <div className="page-sub">Set up a new translation project</div>
        </div>
        <button className="btn btn-secondary" onClick={() => navigate('/')}>← Back</button>
      </div>

      <div className="page-body">
        <form className="new-project-form" onSubmit={handleSubmit}>
          {error && <div className="error-msg">{error}</div>}

          <div className="form-row">
            <div className="form-field" style={{flex:2}}>
              <label className="form-label">Project Name</label>
              <input className="input" placeholder="e.g. Annual Report 2025" value={form.name} onChange={e => set('name', e.target.value)} />
            </div>
          </div>

          <div className="form-row">
            <div className="form-field">
              <label className="form-label">Source Language</label>
              <select className="input" value={form.sourceLang} onChange={e => set('sourceLang', e.target.value)}>
                {LANGUAGES.map(l => <option key={l.code} value={l.code}>{l.name}</option>)}
              </select>
            </div>
            <div className="form-field">
              <label className="form-label">Target Language</label>
              <select className="input" value={form.targetLang} onChange={e => set('targetLang', e.target.value)}>
                {LANGUAGES.map(l => <option key={l.code} value={l.code}>{l.name}</option>)}
              </select>
            </div>
          </div>

          <div className="form-field">
            <label className="form-label">Description (optional)</label>
            <input className="input" placeholder="Brief project description" value={form.description} onChange={e => set('description', e.target.value)} />
          </div>

          <div className="form-field">
            <label className="form-label">Source Text</label>
            <textarea
              className="input"
              style={{minHeight: 240}}
              placeholder="Paste the text to translate here. It will be automatically split into segments."
              value={form.sourceText}
              onChange={e => set('sourceText', e.target.value)}
            />
            <div style={{fontSize:11, color:'var(--text-muted)', marginTop:4}}>
              Text will be split into segments by sentence boundaries.
            </div>
          </div>

          <div style={{display:'flex', gap:10, justifyContent:'flex-end'}}>
            <button type="button" className="btn btn-secondary" onClick={() => navigate('/')}>Cancel</button>
            <button type="submit" className="btn btn-primary" disabled={loading}>
              {loading ? <span className="spinner" /> : 'Create Project'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
