const express = require('express');
const router = express.Router();
const { v4: uuidv4 } = require('uuid');
const { getDb } = require('../config/database');

// Compute simple string similarity (Levenshtein-based)
function similarity(a, b) {
  if (!a || !b) return 0;
  a = a.toLowerCase().trim();
  b = b.toLowerCase().trim();
  if (a === b) return 1.0;

  const la = a.length, lb = b.length;
  if (la === 0 || lb === 0) return 0;

  const matrix = Array.from({ length: lb + 1 }, (_, i) => [i]);
  for (let j = 0; j <= la; j++) matrix[0][j] = j;

  for (let i = 1; i <= lb; i++) {
    for (let j = 1; j <= la; j++) {
      if (b[i - 1] === a[j - 1]) {
        matrix[i][j] = matrix[i - 1][j - 1];
      } else {
        matrix[i][j] = 1 + Math.min(
          matrix[i - 1][j],
          matrix[i][j - 1],
          matrix[i - 1][j - 1]
        );
      }
    }
  }

  const maxLen = Math.max(la, lb);
  return 1 - matrix[lb][la] / maxLen;
}

// GET /api/tm/search - search for matches
router.get('/search', (req, res) => {
  const { q, sourceLang, targetLang, threshold = 0.5 } = req.query;
  if (!q || !sourceLang || !targetLang) {
    return res.status(400).json({ error: 'q, sourceLang, targetLang are required' });
  }

  const db = getDb();
  const entries = db.prepare(
    'SELECT * FROM translation_memory WHERE source_lang = ? AND target_lang = ? ORDER BY usage_count DESC'
  ).all(sourceLang, targetLang);

  const results = entries
    .map(entry => ({
      ...entry,
      score: similarity(q, entry.source_text)
    }))
    .filter(e => e.score >= parseFloat(threshold))
    .sort((a, b) => b.score - a.score)
    .slice(0, 10);

  res.json(results);
});

// GET /api/tm - list all entries
router.get('/', (req, res) => {
  const { sourceLang, targetLang, page = 1, limit = 50 } = req.query;
  const db = getDb();
  const offset = (page - 1) * limit;

  let query = 'SELECT * FROM translation_memory';
  let countQuery = 'SELECT COUNT(*) as total FROM translation_memory';
  const params = [];

  if (sourceLang && targetLang) {
    query += ' WHERE source_lang = ? AND target_lang = ?';
    countQuery += ' WHERE source_lang = ? AND target_lang = ?';
    params.push(sourceLang, targetLang);
  }

  query += ' ORDER BY updated_at DESC LIMIT ? OFFSET ?';

  const entries = db.prepare(query).all(...params, parseInt(limit), offset);
  const { total } = db.prepare(countQuery).get(...params);

  res.json({ entries, total, page: parseInt(page), limit: parseInt(limit) });
});

// POST /api/tm - add entry
router.post('/', (req, res) => {
  const { sourceLang, targetLang, sourceText, targetText, projectName } = req.body;
  if (!sourceLang || !targetLang || !sourceText || !targetText) {
    return res.status(400).json({ error: 'sourceLang, targetLang, sourceText, targetText are required' });
  }

  const db = getDb();

  // Check for exact duplicate
  const existing = db.prepare(
    'SELECT * FROM translation_memory WHERE source_lang = ? AND target_lang = ? AND source_text = ?'
  ).get(sourceLang, targetLang, sourceText);

  if (existing) {
    const updated = db.prepare(
      'UPDATE translation_memory SET target_text = ?, usage_count = usage_count + 1, updated_at = CURRENT_TIMESTAMP WHERE id = ?'
    ).run(targetText, existing.id);
    return res.json({ ...existing, target_text: targetText, updated: true });
  }

  const id = uuidv4();
  db.prepare(
    'INSERT INTO translation_memory (id, source_lang, target_lang, source_text, target_text, project_name) VALUES (?, ?, ?, ?, ?, ?)'
  ).run(id, sourceLang, targetLang, sourceText, targetText, projectName || null);

  res.status(201).json({ id, sourceLang, targetLang, sourceText, targetText });
});

// PUT /api/tm/:id - update entry
router.put('/:id', (req, res) => {
  const { sourceText, targetText } = req.body;
  const db = getDb();
  db.prepare(
    'UPDATE translation_memory SET source_text = COALESCE(?, source_text), target_text = COALESCE(?, target_text), updated_at = CURRENT_TIMESTAMP WHERE id = ?'
  ).run(sourceText || null, targetText || null, req.params.id);
  res.json({ success: true });
});

// DELETE /api/tm/:id - delete entry
router.delete('/:id', (req, res) => {
  const db = getDb();
  db.prepare('DELETE FROM translation_memory WHERE id = ?').run(req.params.id);
  res.json({ success: true });
});

module.exports = router;
