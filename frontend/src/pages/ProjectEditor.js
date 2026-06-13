import React, { useEffect, useState, useCallback, useRef } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { projectsApi, tmApi, glossaryApi, spellcheckApi } from '../utils/api';
import './ProjectEditor.css';

const STATUS_LABELS = { untranslated: 'Untranslated', translated: 'Translated', reviewed: 'Reviewed' };

export default function ProjectEditor() {
  const { id } = useParams();
  const navigate = useNavigate();

  const [project, setProject] = useState(null);
  const [segments, setSegments] = useState([]);
  const [activeIdx, setActiveIdx] = useState(0);
  const [loading, setLoading] = useState(true);

  // TM / Glossary / Spellcheck state
  const [tmMatches, setTmMatches] = useState([]);
  const [glossaryHits, setGlossaryHits] = useState([]);
  const [spellErrors, setSpellErrors] = useState([]);
  const [panelLoading, setPanelLoading] = useState(false);

  // Per-segment draft edits
  const [drafts, setDrafts] = useState({});

  const spellTimeout = useRef(null);

  useEffect(() => {
    Promise.all([projectsApi.get(id), projectsApi.getSegments(id)])
      .then(([proj, segs]) => {
        setProject(proj);
        setSegments(segs);
        const d = {};
        segs.forEach(s => { d[s.id] = s.target_text || ''; });
        setDrafts(d);
      })
      .finally(() => setLoading(false));
  }, [id]);

  const activeSeg = segments[activeIdx];

  useEffect(() => {
    if (!activeSeg || !project) return;
    setPanelLoading(true);
    setTmMatches([]);
    setGlossaryHits([]);
    setSpellErrors([]);

    Promise.all([
      tmApi.search(activeSeg.source_text, project.source_lang, project.target_lang, 0.4),
      glossaryApi.lookup(activeSeg.source_text, project.source_lang, project.target_lang),
    ]).then(([matches, hits]) => {
      setTmMatches(matches);
      setGlossaryHits(hits);
    }).finally(() => setPanelLoading(false));
  }, [activeIdx, activeSeg?.id]);

  function handleDraftChange(segId, value) {
    setDrafts(d => ({ ...d, [segId]: value }));
    // Trigger spellcheck after 600ms of inactivity
    clearTimeout(spellTimeout.current);
    spellTimeout.current = setTimeout(() => {
      if (project && value.trim()) {
        spellcheckApi.check(value, project.target_lang).then(result => {
          if (result && !result.unsupported) setSpellErrors(result.errors || []);
          else setSpellErrors([]);
        }).catch(() => setSpellErrors([]));
      } else {
        setSpellErrors([]);
      }
    }, 600);
  }

  async function saveSegment(seg, status = null) {
    const targetText = drafts[seg.id] || '';
    const newStatus = status || (targetText.trim() ? 'translated' : 'untranslated');
    await projectsApi.updateSegment(id, seg.id, { targetText, status: newStatus });
    setSegments(segs => segs.map(s =>
      s.id === seg.id ? { ...s, target_text: targetText, status: newStatus } : s
    ));
  }

  function applyTM(match) {
    if (!activeSeg) return;
    setDrafts(d => ({ ...d, [activeSeg.id]: match.target_text }));
  }

  function goNext() {
    if (activeSeg) saveSegment(activeSeg);
    if (activeIdx < segments.length - 1) setActiveIdx(i => i + 1);
  }

  function goPrev() {
    if (activeSeg) saveSegment(activeSeg);
    if (activeIdx > 0) setActiveIdx(i => i - 1);
  }

  function handleKeyDown(e) {
    if (e.ctrlKey && e.key === 'Enter') { e.preventDefault(); goNext(); }
    if (e.ctrlKey && e.key === 'ArrowUp') { e.preventDefault(); goPrev(); }
    if (e.ctrlKey && e.shiftKey && e.key === 'Enter') {
      e.preventDefault();
      if (activeSeg) saveSegment(activeSeg, 'reviewed');
    }
  }

  function pct() {
    if (!segments.length) return 0;
    const done = segments.filter(s => s.status === 'translated' || s.status === 'reviewed').length;
    return Math.round(done / segments.length * 100);
  }

  if (loading) return <div className="empty-state"><div className="spinner" /></div>;
  if (!project) return <div className="empty-state">Project not found</div>;

  const progress = pct();

  return (
    <div className="editor-layout">
      {/* Top bar */}
      <div className="editor-topbar">
        <button className="btn btn-ghost btn-sm" onClick={() => navigate('/')}>← Projects</button>
        <div className="editor-project-name">{project.name}</div>
        <div className="editor-progress-area">
          <div className="editor-pct">{progress}%</div>
          <div className="progress-bar" style={{width:140}}>
            <div className="progress-bar-fill" style={{width:`${progress}%`}} />
          </div>
          <div className="editor-seg-count">{activeIdx + 1} / {segments.length}</div>
        </div>
        <a
          href={projectsApi.exportXliff(id)}
          className="btn btn-secondary btn-sm"
          download
        >
          ↓ Export XLIFF
        </a>
      </div>

      <div className="editor-body">
        {/* Segment list */}
        <div className="segment-list">
          <div className="segment-list-header">Segments</div>
          <div className="segment-list-scroll">
            {segments.map((seg, idx) => (
              <div
                key={seg.id}
                className={`segment-row ${idx === activeIdx ? 'active' : ''} seg-${seg.status}`}
                onClick={() => { if (activeSeg) saveSegment(activeSeg); setActiveIdx(idx); }}
              >
                <div className="seg-num">{idx + 1}</div>
                <div className="seg-content">
                  <div className="seg-source-preview">{seg.source_text.slice(0, 60)}{seg.source_text.length > 60 ? '…' : ''}</div>
                  <div className="seg-target-preview">{(drafts[seg.id] || seg.target_text || '').slice(0, 60) || <span className="empty-target">—</span>}</div>
                </div>
                <div className={`seg-status-dot dot-${seg.status}`} />
              </div>
            ))}
          </div>
        </div>

        {/* Main edit area */}
        <div className="editor-main">
          {activeSeg ? (
            <>
              <div className="edit-panel">
                <div className="edit-source">
                  <div className="edit-panel-label">
                    Source <span className="tag" style={{fontSize:10}}>{project.source_lang.toUpperCase()}</span>
                  </div>
                  <div className="source-text">{activeSeg.source_text}</div>
                </div>

                <div className="edit-target">
                  <div className="edit-panel-label">
                    Translation <span className="tag" style={{fontSize:10}}>{project.target_lang.toUpperCase()}</span>
                    {spellErrors.length > 0 && (
                      <span className="spell-badge">{spellErrors.length} spelling {spellErrors.length === 1 ? 'issue' : 'issues'}</span>
                    )}
                  </div>
                  <SpellcheckTextarea
                    value={drafts[activeSeg.id] || ''}
                    onChange={v => handleDraftChange(activeSeg.id, v)}
                    onKeyDown={handleKeyDown}
                    errors={spellErrors}
                  />
                </div>

                <div className="edit-actions">
                  <div className="edit-shortcuts">
                    <kbd>Ctrl+↵</kbd> Next &nbsp;
                    <kbd>Ctrl+↑</kbd> Previous &nbsp;
                    <kbd>Ctrl+⇧+↵</kbd> Mark Reviewed
                  </div>
                  <div className="edit-btns">
                    <button className="btn btn-secondary btn-sm" onClick={goPrev} disabled={activeIdx === 0}>← Prev</button>
                    <button
                      className="btn btn-secondary btn-sm"
                      onClick={() => saveSegment(activeSeg, 'reviewed')}
                    >
                      ✓ Reviewed
                    </button>
                    <button className="btn btn-primary btn-sm" onClick={goNext}>Save & Next →</button>
                  </div>
                </div>
              </div>

              {/* Spell error list */}
              {spellErrors.length > 0 && (
                <div className="spell-panel">
                  <div className="panel-label">Spelling Issues</div>
                  {spellErrors.map((err, i) => (
                    <div key={i} className="spell-error">
                      <span className="spell-word">"{err.word}"</span>
                      <span className="spell-suggestions">
                        {err.suggestions.slice(0, 3).map(s => (
                          <button key={s} className="spell-suggestion" onClick={() => {
                            const draft = drafts[activeSeg.id] || '';
                            const fixed = draft.replace(new RegExp(`\\b${err.word}\\b`), s);
                            handleDraftChange(activeSeg.id, fixed);
                          }}>{s}</button>
                        ))}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </>
          ) : (
            <div className="empty-state">Select a segment to translate</div>
          )}
        </div>

        {/* Right panel: TM + Glossary */}
        <div className="assist-panel">
          {/* TM Matches */}
          <div className="assist-section">
            <div className="assist-section-title">
              Translation Memory
              {panelLoading && <span className="spinner" style={{marginLeft:8}} />}
            </div>
            {tmMatches.length === 0 && !panelLoading ? (
              <div style={{fontSize:12, color:'var(--text-muted)', padding:'8px 0'}}>No matches found</div>
            ) : (
              tmMatches.map(m => (
                <div key={m.id} className="tm-match" onClick={() => applyTM(m)}>
                  <div className="tm-score">
                    <span style={{color: m.score >= 0.9 ? 'var(--success)' : m.score >= 0.7 ? 'var(--warning)' : 'var(--text-muted)'}}>
                      {Math.round(m.score * 100)}%
                    </span>
                  </div>
                  <div className="tm-texts">
                    <div className="tm-source">{m.source_text}</div>
                    <div className="tm-target">{m.target_text}</div>
                  </div>
                </div>
              ))
            )}
          </div>

          <div className="divider" />

          {/* Glossary */}
          <div className="assist-section">
            <div className="assist-section-title">Glossary Terms</div>
            {glossaryHits.length === 0 ? (
              <div style={{fontSize:12, color:'var(--text-muted)', padding:'8px 0'}}>No terms found</div>
            ) : (
              glossaryHits.map(g => (
                <div key={g.id} className="glossary-hit">
                  <div className="gl-source">{g.source_term}</div>
                  <div className="gl-arrow">→</div>
                  <div className="gl-target">{g.target_term}</div>
                  {g.domain && <span className="gl-domain">{g.domain}</span>}
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

// Textarea with underline on misspelled words (rendered via a highlight div)
function SpellcheckTextarea({ value, onChange, onKeyDown, errors }) {
  const ref = useRef();

  const highlighted = React.useMemo(() => {
    if (!errors.length) return null;
    let text = value;
    let result = '';
    let cursor = 0;
    const sorted = [...errors].sort((a, b) => a.offset - b.offset);

    for (const err of sorted) {
      if (err.offset >= cursor) {
        result += escapeHtml(text.slice(cursor, err.offset));
        result += `<mark class="spell-highlight">${escapeHtml(text.slice(err.offset, err.offset + err.length))}</mark>`;
        cursor = err.offset + err.length;
      }
    }
    result += escapeHtml(text.slice(cursor));
    return result;
  }, [value, errors]);

  return (
    <div className="spellcheck-wrap">
      {highlighted && (
        <div className="spellcheck-highlight" dangerouslySetInnerHTML={{ __html: highlighted + '<br>' }} aria-hidden />
      )}
      <textarea
        ref={ref}
        className="input target-textarea"
        value={value}
        onChange={e => onChange(e.target.value)}
        onKeyDown={onKeyDown}
        placeholder="Enter translation…"
        spellCheck={false}
      />
    </div>
  );
}

function escapeHtml(str) {
  return str.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/\n/g,'<br>');
}
