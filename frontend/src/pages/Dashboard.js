import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { projectsApi } from '../utils/api';
import './Dashboard.css';

const LANG_NAMES = {
  en: 'English', pl: 'Polish', de: 'German', fr: 'French',
  es: 'Spanish', it: 'Italian', nl: 'Dutch', ru: 'Russian',
  cs: 'Czech', sk: 'Slovak', uk: 'Ukrainian', pt: 'Portuguese',
};

function langName(code) {
  return LANG_NAMES[code] || code?.toUpperCase();
}

function progressPct(project) {
  if (!project.total_segments) return 0;
  return Math.round((project.translated_segments + project.reviewed_segments) / project.total_segments * 100);
}

function statusColor(pct) {
  if (pct >= 100) return 'var(--success)';
  if (pct > 0) return 'var(--accent)';
  return 'var(--text-muted)';
}

export default function Dashboard() {
  const [projects, setProjects] = useState([]);
  const [loading, setLoading] = useState(true);
  const navigate = useNavigate();

  useEffect(() => {
    projectsApi.list()
      .then(setProjects)
      .finally(() => setLoading(false));
  }, []);

  async function handleDelete(e, id) {
    e.stopPropagation();
    if (!window.confirm('Delete this project?')) return;
    await projectsApi.delete(id);
    setProjects(p => p.filter(x => x.id !== id));
  }

  return (
    <div>
      <div className="page-header">
        <div>
          <div className="page-title">Projects</div>
          <div className="page-sub">All translation projects</div>
        </div>
        <button className="btn btn-primary" onClick={() => navigate('/projects/new')}>
          + New Project
        </button>
      </div>

      <div className="page-body">
        {loading ? (
          <div className="empty-state"><div className="spinner" /></div>
        ) : projects.length === 0 ? (
          <div className="empty-state">
            <div className="empty-state-icon">◫</div>
            <div className="empty-state-title">No projects yet</div>
            <div>Create your first project to get started</div>
            <button className="btn btn-primary" style={{marginTop:12}} onClick={() => navigate('/projects/new')}>
              + New Project
            </button>
          </div>
        ) : (
          <div className="project-grid">
            {projects.map(project => {
              const pct = progressPct(project);
              return (
                <div key={project.id} className="project-card" onClick={() => navigate(`/projects/${project.id}`)}>
                  <div className="project-card-header">
                    <div className="project-name">{project.name}</div>
                    <button className="btn btn-ghost btn-sm delete-btn" onClick={(e) => handleDelete(e, project.id)} title="Delete">✕</button>
                  </div>

                  {project.description && (
                    <div className="project-desc">{project.description}</div>
                  )}

                  <div className="project-langs">
                    <span className="tag">{langName(project.source_lang)}</span>
                    <span className="lang-arrow">→</span>
                    <span className="tag">{langName(project.target_lang)}</span>
                  </div>

                  <div className="project-progress">
                    <div className="progress-bar">
                      <div className="progress-bar-fill" style={{width:`${pct}%`, background: statusColor(pct)}} />
                    </div>
                    <div className="progress-label">
                      <span style={{color: statusColor(pct)}}>{pct}% complete</span>
                      <span className="progress-count">{project.translated_segments + project.reviewed_segments}/{project.total_segments} segments</span>
                    </div>
                  </div>

                  <div className="project-date">
                    {new Date(project.updated_at).toLocaleDateString()}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
