const express = require('express');
const router = express.Router();
const { v4: uuidv4 } = require('uuid');
const { getDb } = require('../config/database');

// GET /api/glossary/lookup - look up terms in a text
router.get('/lookup', (req, res) => {
  const { text, sourceLang, targetLang } = req.query;
  if (!text || !sourceLang || !targetLang) {
    return res.status(400).json({ error: 'text, sourceLang, targetLang are required' });
  }

  const db = getDb();
  const terms = db.prepare(
    'SELECT * FROM glossary WHERE source_lang = ? AND target_lang = ? ORDER BY LENGTH(source_term) DESC'
  ).all(sourceLang, targetLang);

  const lowerText = text.toLowerCase();
  const found = terms.filter(term => {
    const lowerTerm = term.source_term.toLowerCase();
    return lowerText.includes(lowerTerm);
  });

  res.json(found);
});

// GET /api/glossary - list all
router.get('/', (req, res) => {
  const { sourceLang, targetLang, domain, search, page = 1, limit = 50 } = req.query;
  const db = getDb();
  const offset = (page - 1) * limit;

  let conditions = [];
  const params = [];

  if (sourceLang) { conditions.push('source_lang = ?'); params.push(sourceLang); }
  if (targetLang) { conditions.push('target_lang = ?'); params.push(targetLang); }
  if (domain) { conditions.push('domain = ?'); params.push(domain); }
  if (search) {
    conditions.push('(LOWER(source_term) LIKE ? OR LOWER(target_term) LIKE ?)');
    params.push(`%${search.toLowerCase()}%`, `%${search.toLowerCase()}%`);
  }

  const where = conditions.length ? 'WHERE ' + conditions.join(' AND ') : '';
  const entries = db.prepare(`SELECT * FROM glossary ${where} ORDER BY source_term ASC LIMIT ? OFFSET ?`).all(...params, parseInt(limit), offset);
  const { total } = db.prepare(`SELECT COUNT(*) as total FROM glossary ${where}`).get(...params);

  res.json({ entries, total, page: parseInt(page), limit: parseInt(limit) });
});

// GET /api/glossary/domains - list unique domains
router.get('/domains', (req, res) => {
  const db = getDb();
  const domains = db.prepare('SELECT DISTINCT domain FROM glossary WHERE domain IS NOT NULL ORDER BY domain').all();
  res.json(domains.map(d => d.domain));
});

// POST /api/glossary - add term
router.post('/', (req, res) => {
  const { sourceLang, targetLang, sourceTerm, targetTerm, definition, domain, projectId } = req.body;
  if (!sourceLang || !targetLang || !sourceTerm || !targetTerm) {
    return res.status(400).json({ error: 'sourceLang, targetLang, sourceTerm, targetTerm are required' });
  }

  const db = getDb();
  const id = uuidv4();
  db.prepare(
    'INSERT INTO glossary (id, source_lang, target_lang, source_term, target_term, definition, domain, project_id) VALUES (?, ?, ?, ?, ?, ?, ?, ?)'
  ).run(id, sourceLang, targetLang, sourceTerm, targetTerm, definition || null, domain || null, projectId || null);

  res.status(201).json({ id, sourceLang, targetLang, sourceTerm, targetTerm, definition, domain });
});

// PUT /api/glossary/:id
router.put('/:id', (req, res) => {
  const { sourceTerm, targetTerm, definition, domain } = req.body;
  const db = getDb();
  db.prepare(
    'UPDATE glossary SET source_term = COALESCE(?, source_term), target_term = COALESCE(?, target_term), definition = ?, domain = ? WHERE id = ?'
  ).run(sourceTerm || null, targetTerm || null, definition || null, domain || null, req.params.id);
  res.json({ success: true });
});

// DELETE /api/glossary/:id
router.delete('/:id', (req, res) => {
  const db = getDb();
  db.prepare('DELETE FROM glossary WHERE id = ?').run(req.params.id);
  res.json({ success: true });
});

// POST /api/glossary/import - import TMX/TSV
router.post('/import', (req, res) => {
  const { entries, sourceLang, targetLang } = req.body;
  if (!Array.isArray(entries)) return res.status(400).json({ error: 'entries must be an array' });

  const db = getDb();
  const insert = db.prepare(
    'INSERT OR IGNORE INTO glossary (id, source_lang, target_lang, source_term, target_term, definition, domain) VALUES (?, ?, ?, ?, ?, ?, ?)'
  );

  const insertMany = db.transaction((items) => {
    let count = 0;
    for (const item of items) {
      if (item.sourceTerm && item.targetTerm) {
        insert.run(uuidv4(), sourceLang, targetLang, item.sourceTerm, item.targetTerm, item.definition || null, item.domain || null);
        count++;
      }
    }
    return count;
  });

  const count = insertMany(entries);
  res.json({ imported: count });
});

module.exports = router;
