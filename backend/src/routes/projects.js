const express = require('express');
const router = express.Router();
const { v4: uuidv4 } = require('uuid');
const { getDb } = require('../config/database');

// GET /api/projects
router.get('/', (req, res) => {
  const db = getDb();
  const projects = db.prepare(`
    SELECT p.*, 
      COUNT(s.id) as total_segments,
      SUM(CASE WHEN s.status = 'translated' THEN 1 ELSE 0 END) as translated_segments,
      SUM(CASE WHEN s.status = 'reviewed' THEN 1 ELSE 0 END) as reviewed_segments
    FROM projects p
    LEFT JOIN segments s ON s.project_id = p.id
    GROUP BY p.id
    ORDER BY p.updated_at DESC
  `).all();
  res.json(projects);
});

// GET /api/projects/:id
router.get('/:id', (req, res) => {
  const db = getDb();
  const project = db.prepare('SELECT * FROM projects WHERE id = ?').get(req.params.id);
  if (!project) return res.status(404).json({ error: 'Project not found' });
  res.json(project);
});

// GET /api/projects/:id/segments
router.get('/:id/segments', (req, res) => {
  const db = getDb();
  const segments = db.prepare(
    'SELECT * FROM segments WHERE project_id = ? ORDER BY segment_index ASC'
  ).all(req.params.id);
  res.json(segments);
});

// POST /api/projects - create project
router.post('/', (req, res) => {
  const { name, sourceLang, targetLang, description, sourceText } = req.body;
  if (!name || !sourceLang || !targetLang) {
    return res.status(400).json({ error: 'name, sourceLang, targetLang are required' });
  }

  const db = getDb();
  const id = uuidv4();

  db.prepare(
    'INSERT INTO projects (id, name, source_lang, target_lang, description) VALUES (?, ?, ?, ?, ?)'
  ).run(id, name, sourceLang, targetLang, description || null);

  // If source text provided, split into segments
  if (sourceText) {
    const sentences = segmentText(sourceText);
    const insertSegment = db.prepare(
      'INSERT INTO segments (id, project_id, segment_index, source_text) VALUES (?, ?, ?, ?)'
    );
    const insertAll = db.transaction((segs) => {
      segs.forEach((text, idx) => {
        insertSegment.run(uuidv4(), id, idx, text.trim());
      });
    });
    insertAll(sentences.filter(s => s.trim().length > 0));
  }

  const project = db.prepare('SELECT * FROM projects WHERE id = ?').get(id);
  res.status(201).json(project);
});

// PUT /api/projects/:id/segments/:segId - update segment translation
router.put('/:id/segments/:segId', (req, res) => {
  const { targetText, status } = req.body;
  const db = getDb();

  db.prepare(
    'UPDATE segments SET target_text = COALESCE(?, target_text), status = COALESCE(?, status), updated_at = CURRENT_TIMESTAMP WHERE id = ? AND project_id = ?'
  ).run(targetText !== undefined ? targetText : null, status || null, req.params.segId, req.params.id);

  // Auto-save to TM if status = translated/reviewed
  if (targetText && (status === 'translated' || status === 'reviewed')) {
    const segment = db.prepare('SELECT * FROM segments WHERE id = ?').get(req.params.segId);
    const project = db.prepare('SELECT * FROM projects WHERE id = ?').get(req.params.id);
    if (segment && project) {
      const existing = db.prepare(
        'SELECT id FROM translation_memory WHERE source_lang = ? AND target_lang = ? AND source_text = ?'
      ).get(project.source_lang, project.target_lang, segment.source_text);

      if (existing) {
        db.prepare(
          'UPDATE translation_memory SET target_text = ?, usage_count = usage_count + 1, updated_at = CURRENT_TIMESTAMP WHERE id = ?'
        ).run(targetText, existing.id);
      } else {
        db.prepare(
          'INSERT INTO translation_memory (id, source_lang, target_lang, source_text, target_text, project_name) VALUES (?, ?, ?, ?, ?, ?)'
        ).run(uuidv4(), project.source_lang, project.target_lang, segment.source_text, targetText, project.name);
      }
    }
  }

  res.json({ success: true });
});

// DELETE /api/projects/:id
router.delete('/:id', (req, res) => {
  const db = getDb();
  db.prepare('DELETE FROM projects WHERE id = ?').run(req.params.id);
  res.json({ success: true });
});

// GET /api/projects/:id/export - export XLIFF
router.get('/:id/export', (req, res) => {
  const db = getDb();
  const project = db.prepare('SELECT * FROM projects WHERE id = ?').get(req.params.id);
  if (!project) return res.status(404).json({ error: 'Not found' });

  const segments = db.prepare(
    'SELECT * FROM segments WHERE project_id = ? ORDER BY segment_index'
  ).all(req.params.id);

  const xliff = generateXLIFF(project, segments);
  res.setHeader('Content-Type', 'application/xml');
  res.setHeader('Content-Disposition', `attachment; filename="${project.name}.xliff"`);
  res.send(xliff);
});

function segmentText(text) {
  // Simple sentence segmentation
  return text
    .replace(/([.!?])\s+(?=[A-ZŁÓŚĄŻŹĆĘ])/g, '$1\n')
    .replace(/\n{2,}/g, '\n')
    .split('\n')
    .filter(s => s.trim().length > 0);
}

function generateXLIFF(project, segments) {
  const units = segments.map(s => `
    <trans-unit id="${s.id}">
      <source xml:lang="${project.source_lang}">${escapeXml(s.source_text)}</source>
      <target xml:lang="${project.target_lang}" state="${s.status}">${escapeXml(s.target_text || '')}</target>
    </trans-unit>`).join('');

  return `<?xml version="1.0" encoding="UTF-8"?>
<xliff version="1.2" xmlns="urn:oasis:names:tc:xliff:document:1.2">
  <file original="${escapeXml(project.name)}"
        source-language="${project.source_lang}"
        target-language="${project.target_lang}"
        datatype="plaintext"
        date="${new Date().toISOString()}">
    <body>${units}
    </body>
  </file>
</xliff>`;
}

function escapeXml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

module.exports = router;
