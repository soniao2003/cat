import React, { useEffect, useState } from 'react';
import { glossaryApi } from '../utils/api';
import './TMGlossary.css';

const LANGUAGES = [
  { code: '', name: 'All Languages' },
  { code: 'en', name: 'English' }, { code: 'pl', name: 'Polish' },
  { code: 'de', name: 'German' }, { code: 'fr', name: 'French' },
  { code: 'es', name: 'Spanish' }, { code: 'it', name: 'Italian' },
];

export default function Glossary() {
  const [entries, setEntries] = useState([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(false);
  const [sourceLang, setSourceLang] = useState('');
  const [targetLang, setTargetLang] = useState('');
  const [search, setSearch] = useState('');
  const [domain, setDomain] = useState('');
  const [domains, setDomains] = useState([]);
  const [showAdd, setShowAdd] = useState(false);
  const [form, setForm] = useState({ sourceLang: 'en', targetLang: 'pl', sourceTerm: '', targetTerm: '', definition: '', domain: '' });
  const [editId, setEditId] = useState(null);
  const [editData, setEditData] = useState({});
  const [msg, setMsg] = useState('');
  const [importText, setImportText] = useState('');
  const [showImport, setShowImport] = useState(false);
  const LIMIT = 30;

  useEffect(() => {
    glossaryApi.domains().then(setDomains);
  }, []);

  function load(p = 1) {
    setLoading(true);
    const params = { page: p, limit: LIMIT };
    if (sourceLang) params.sourceLang = sourceLang;
    if (targetLang) params.targetLang = targetLang;
    if (search) params.search = search;
    if (domain) params.domain = domain;
    glossaryApi.list(params).then(data => {
      setEntries(data.entries);
      setTotal(data.total);
      setPage(p);
    }).finally(() => setLoading(false));
  }

  useEffect(() => { load(1); }, [sourceLang, targetLang, domain]);

  function handleSearch(e) {
    e.preventDefault();
    load(1);
  }

  async function handleAdd(e) {
    e.preventDefault();
    if (!form.sourceTerm.trim() || !form.targetTerm.trim()) return;
    await glossaryApi.add(form);
    setShowAdd(false);
    setMsg('Term added.');
    load(1);
    setTimeout(() => setMsg(''), 3000);
  }

  async function handleDelete(id) {
    if (!window.confirm('Delete this term?')) return;
    await glossaryApi.delete(id);
    setEntries(e => e.filter(x => x.id !== id));
    setTotal(t => t - 1);
  }

  async function handleSaveEdit(id) {
    await glossaryApi.update(id, editData);
    setEntries(e => e.map(x => x.id === id ? { ...x, ...editData } : x));
    setEditId(null);
  }

  async function handleImport(e) {
    e.preventDefault();
    const lines = importText.trim().split('\n').filter(Boolean);
    const entries = lines.map(line => {
      const [sourceTerm, targetTerm, definition, domain] = line.split('\t');
      return { sourceTerm, targetTerm, definition, domain };
    }).filter(e => e.sourceTerm && e.targetTerm);

    const result = await glossaryApi.import({ entries, sourceLang: form.sourceLang, targetLang: form.targetLang });
    setShowImport(false);
    setMsg(`Imported ${result.imported} terms.`);
    load(1);
    setTimeout(() => setMsg(''), 4000);
  }

  return (
    <div>
      <div className="page-header">
        <div>
          <div className="page-title">Glossary</div>
          <div className="page-sub">{total} terms</div>
        </div>
        <div style={{display:'flex', gap:8}}>
          <button className="btn btn-secondary" onClick={() => setShowImport(s => !s)}>↑ Import TSV</button>
          <button className="btn btn-primary" onClick={() => setShowAdd(s => !s)}>+ Add Term</button>
        </div>
      </div>

      <div className="page-body">
        {msg && <div className="success-msg" style={{marginBottom:12}}>{msg}</div>}

        {/* Filters */}
        <form className="filter-row" onSubmit={handleSearch}>
          <input className="input" style={{width:200}} placeholder="Search terms…" value={search} onChange={e => setSearch(e.target.value)} />
          <select className="input" style={{width:140}} value={sourceLang} onChange={e => setSourceLang(e.target.value)}>
            {LANGUAGES.map(l => <option key={l.code} value={l.code}>{l.name}</option>)}
          </select>
          <select className="input" style={{width:140}} value={targetLang} onChange={e => setTargetLang(e.target.value)}>
            {LANGUAGES.map(l => <option key={l.code} value={l.code}>{l.name}</option>)}
          </select>
          {domains.length > 0 && (
            <select className="input" style={{width:140}} value={domain} onChange={e => setDomain(e.target.value)}>
              <option value="">All Domains</option>
              {domains.map(d => <option key={d} value={d}>{d}</option>)}
            </select>
          )}
          <button type="submit" className="btn btn-secondary">Search</button>
        </form>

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
              <div className="form-field">
                <label className="form-label">Domain</label>
                <input className="input" placeholder="e.g. legal, medical" value={form.domain} onChange={e => setForm(f => ({ ...f, domain: e.target.value }))} />
              </div>
            </div>
            <div className="form-row-4">
              <div className="form-field">
                <label className="form-label">Source Term</label>
                <input className="input" placeholder="Original term" value={form.sourceTerm} onChange={e => setForm(f => ({ ...f, sourceTerm: e.target.value }))} />
              </div>
              <div className="form-field">
                <label className="form-label">Target Term</label>
                <input className="input" placeholder="Translation" value={form.targetTerm} onChange={e => setForm(f => ({ ...f, targetTerm: e.target.value }))} />
              </div>
            </div>
            <div className="form-field">
              <label className="form-label">Definition (optional)</label>
              <input className="input" placeholder="Definition or notes" value={form.definition} onChange={e => setForm(f => ({ ...f, definition: e.target.value }))} />
            </div>
            <div style={{display:'flex', gap:8, justifyContent:'flex-end'}}>
              <button type="button" className="btn btn-secondary btn-sm" onClick={() => setShowAdd(false)}>Cancel</button>
              <button type="submit" className="btn btn-primary btn-sm">Add Term</button>
            </div>
          </form>
        )}

        {/* Import form */}
        {showImport && (
          <form className="add-form card" onSubmit={handleImport}>
            <div style={{fontSize:13, color:'var(--text-secondary)', marginBottom:8}}>
              Paste tab-separated values: <code style={{fontFamily:'var(--font-mono)', fontSize:11}}>source_term[TAB]target_term[TAB]definition[TAB]domain</code>
            </div>
            <div className="form-row-4" style={{marginBottom:10}}>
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
            <textarea className="input" rows={6} placeholder="term1&#9;tłumaczenie1&#9;definicja&#10;term2&#9;tłumaczenie2" value={importText} onChange={e => setImportText(e.target.value)} />
            <div style={{display:'flex', gap:8, justifyContent:'flex-end', marginTop:8}}>
              <button type="button" className="btn btn-secondary btn-sm" onClick={() => setShowImport(false)}>Cancel</button>
              <button type="submit" className="btn btn-primary btn-sm">Import</button>
            </div>
          </form>
        )}

        {/* Table */}
        <div className="tm-table-wrap">
          {loading ? (
            <div className="empty-state"><div className="spinner" /></div>
          ) : entries.length === 0 ? (
            <div className="empty-state">
              <div className="empty-state-title">No glossary terms found</div>
              <div>Add terms manually or import from a TSV file</div>
            </div>
          ) : (
            <table className="data-table">
              <thead>
                <tr>
                  <th>Source Term</th>
                  <th>Target Term</th>
                  <th>Domain</th>
                  <th>Definition</th>
                  <th style={{width:80}}>Langs</th>
                  <th style={{width:90}} />
                </tr>
              </thead>
              <tbody>
                {entries.map(e => (
                  <tr key={e.id}>
                    <td className="cell-text">
                      {editId === e.id
                        ? <input className="input" style={{fontSize:12}} value={editData.source_term || ''} onChange={ev => setEditData(d => ({ ...d, source_term: ev.target.value }))} />
                        : <strong style={{color:'var(--text-primary)'}}>{e.source_term}</strong>}
                    </td>
                    <td className="cell-text">
                      {editId === e.id
                        ? <input className="input" style={{fontSize:12}} value={editData.target_term || ''} onChange={ev => setEditData(d => ({ ...d, target_term: ev.target.value }))} />
                        : e.target_term}
                    </td>
                    <td>
                      {editId === e.id
                        ? <input className="input" style={{fontSize:12}} value={editData.domain || ''} onChange={ev => setEditData(d => ({ ...d, domain: ev.target.value }))} />
                        : (e.domain ? <span className="badge badge-translated">{e.domain}</span> : '—')}
                    </td>
                    <td className="cell-text" style={{fontSize:11, color:'var(--text-muted)'}}>
                      {editId === e.id
                        ? <input className="input" style={{fontSize:12}} value={editData.definition || ''} onChange={ev => setEditData(d => ({ ...d, definition: ev.target.value }))} />
                        : (e.definition || '—')}
                    </td>
                    <td>
                      <span style={{fontSize:10, color:'var(--text-muted)', fontFamily:'var(--font-mono)'}}>
                        {e.source_lang}→{e.target_lang}
                      </span>
                    </td>
                    <td>
                      {editId === e.id ? (
                        <div style={{display:'flex', gap:4}}>
                          <button className="btn btn-primary btn-sm" onClick={() => handleSaveEdit(e.id)}>✓</button>
                          <button className="btn btn-secondary btn-sm" onClick={() => setEditId(null)}>✕</button>
                        </div>
                      ) : (
                        <div style={{display:'flex', gap:4, justifyContent:'flex-end'}}>
                          <button className="btn btn-ghost btn-sm" onClick={() => { setEditId(e.id); setEditData({ source_term: e.source_term, target_term: e.target_term, domain: e.domain || '', definition: e.definition || '' }); }} title="Edit">✎</button>
                          <button className="btn btn-ghost btn-sm" onClick={() => handleDelete(e.id)} style={{color:'var(--error)'}} title="Delete">✕</button>
                        </div>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>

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
