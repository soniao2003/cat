import React, { useEffect, useState } from 'react';
import { tmApi } from '../utils/api';
import './TMGlossary.css';

const LANGUAGES = [
  { code: '', name: 'All Languages' },
  { code: 'en', name: 'English' }, { code: 'pl', name: 'Polish' },
  { code: 'de', name: 'German' }, { code: 'fr', name: 'French' },
  { code: 'es', name: 'Spanish' }, { code: 'it', name: 'Italian' },
];

export default function TranslationMemory() {
  const [entries, setEntries] = useState([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(false);
  const [sourceLang, setSourceLang] = useState('');
  const [targetLang, setTargetLang] = useState('');
  const [showAdd, setShowAdd] = useState(false);
  const [form, setForm] = useState({ sourceLang: 'en', targetLang: 'pl', sourceText: '', targetText: '' });
  const [editId, setEditId] = useState(null);
  const [editTarget, setEditTarget] = useState('');
  const [msg, setMsg] = useState('');

  const LIMIT = 30;

  function load(p = 1) {
    setLoading(true);
    const params = { page: p, limit: LIMIT };
    if (sourceLang) params.sourceLang = sourceLang;
    if (targetLang) params.targetLang = targetLang;
    tmApi.list(params).then(data => {
      setEntries(data.entries);
      setTotal(data.total);
      setPage(p);
    }).finally(() => setLoading(false));
  }

  useEffect(() => { load(1); }, [sourceLang, targetLang]);

  async function handleAdd(e) {
    e.preventDefault();
    if (!form.sourceText.trim() || !form.targetText.trim()) return;
    await tmApi.add(form);
    setShowAdd(false);
    setMsg('Entry added.');
    load(1);
    setTimeout(() => setMsg(''), 3000);
  }

  async function handleDelete(id) {
    if (!window.confirm('Delete this TM entry?')) return;
    await tmApi.delete(id);
    setEntries(e => e.filter(x => x.id !== id));
    setTotal(t => t - 1);
  }

  async function handleSaveEdit(id) {
    await tmApi.update(id, { targetText: editTarget });
    setEntries(e => e.map(x => x.id === id ? { ...x, target_text: editTarget } : x));
    setEditId(null);
  }

  return (
    <div>
      <div className="page-header">
        <div>
          <div className="page-title">Translation Memory</div>
          <div className="page-sub">{total} entries</div>
        </div>
        <button className="btn btn-primary" onClick={() => setShowAdd(s => !s)}>+ Add Entry</button>
      </div>

      <div className="page-body">
        {msg && <div className="success-msg" style={{marginBottom:12}}>{msg}</div>}

        {/* Filters */}
        <div className="filter-row">
          <select className="input" style={{width:160}} value={sourceLang} onChange={e => setSourceLang(e.target.value)}>
            {LANGUAGES.map(l => <option key={l.code} value={l.code}>{l.name || 'Source'}</option>)}
          </select>
          <select className="input" style={{width:160}} value={targetLang} onChange={e => setTargetLang(e.target.value)}>
            {LANGUAGES.map(l => <option key={l.code} value={l.code}>{l.name || 'Target'}</option>)}
          </select>
        </div>

        {/* Add form */}
        {showAdd && (
          <form className="add-form card" onSubmit={handleAdd}>
            <div className="form-row-4">
              <div className="form-field">
                <label className="form-label">Source Lang</label>
                <select className="input" value={form.sourceLang} onChange={e => setForm(f => ({ ...f, sourceLang: e.target.value }))}>
                  {LANGUAGES.slice(1).map(l => <option key={l.code} value={l.code}>{l.name}</option>)}
                </select>
              </div>
              <div className="form-field">
                <label className="form-label">Target Lang</label>
                <select className="input" value={form.targetLang} onChange={e => setForm(f => ({ ...f, targetLang: e.target.value }))}>
                  {LANGUAGES.slice(1).map(l => <option key={l.code} value={l.code}>{l.name}</option>)}
                </select>
              </div>
            </div>
            <div className="form-field">
              <label className="form-label">Source Text</label>
              <textarea className="input" rows={2} value={form.sourceText} onChange={e => setForm(f => ({ ...f, sourceText: e.target.value }))} placeholder="Original text" />
            </div>
            <div className="form-field">
              <label className="form-label">Target Text</label>
              <textarea className="input" rows={2} value={form.targetText} onChange={e => setForm(f => ({ ...f, targetText: e.target.value }))} placeholder="Translation" />
            </div>
            <div style={{display:'flex', gap:8, justifyContent:'flex-end'}}>
              <button type="button" className="btn btn-secondary btn-sm" onClick={() => setShowAdd(false)}>Cancel</button>
              <button type="submit" className="btn btn-primary btn-sm">Add</button>
            </div>
          </form>
        )}

        {/* Table */}
        <div className="tm-table-wrap">
          {loading ? (
            <div className="empty-state"><div className="spinner" /></div>
          ) : entries.length === 0 ? (
            <div className="empty-state">
              <div className="empty-state-title">No TM entries found</div>
              <div>Entries are added automatically when you translate segments</div>
            </div>
          ) : (
            <table className="data-table">
              <thead>
                <tr>
                  <th>Source</th>
                  <th>Translation</th>
                  <th style={{width:80}}>Langs</th>
                  <th style={{width:60}}>Uses</th>
                  <th style={{width:90}} />
                </tr>
              </thead>
              <tbody>
                {entries.map(e => (
                  <tr key={e.id}>
                    <td className="cell-text">{e.source_text}</td>
                    <td className="cell-text">
                      {editId === e.id ? (
                        <div style={{display:'flex', gap:6}}>
                          <textarea className="input" rows={2} value={editTarget} onChange={ev => setEditTarget(ev.target.value)} style={{fontSize:12}} />
                          <div style={{display:'flex', flexDirection:'column', gap:4}}>
                            <button className="btn btn-primary btn-sm" onClick={() => handleSaveEdit(e.id)}>✓</button>
                            <button className="btn btn-secondary btn-sm" onClick={() => setEditId(null)}>✕</button>
                          </div>
                        </div>
                      ) : e.target_text}
                    </td>
                    <td>
                      <span style={{fontSize:10, color:'var(--text-muted)', fontFamily:'var(--font-mono)'}}>
                        {e.source_lang}→{e.target_lang}
                      </span>
                    </td>
                    <td style={{textAlign:'center', fontSize:12, color:'var(--text-muted)'}}>{e.usage_count}</td>
                    <td>
                      <div style={{display:'flex', gap:4, justifyContent:'flex-end'}}>
                        <button className="btn btn-ghost btn-sm" onClick={() => { setEditId(e.id); setEditTarget(e.target_text); }} title="Edit">✎</button>
                        <button className="btn btn-ghost btn-sm" onClick={() => handleDelete(e.id)} title="Delete" style={{color:'var(--error)'}}>✕</button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>

        {/* Pagination */}
        {total > LIMIT && (
          <div className="pagination">
            <button className="btn btn-secondary btn-sm" onClick={() => load(page - 1)} disabled={page === 1}>← Prev</button>
            <span style={{fontSize:12, color:'var(--text-muted)'}}>Page {page} of {Math.ceil(total / LIMIT)}</span>
            <button className="btn btn-secondary btn-sm" onClick={() => load(page + 1)} disabled={page >= Math.ceil(total / LIMIT)}>Next →</button>
          </div>
        )}
      </div>
    </div>
  );
}
