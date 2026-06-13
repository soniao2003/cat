const express = require('express');
const router = express.Router();

// Lazy-loaded spell checkers
const checkerCache = {};

async function getChecker(lang) {
  if (checkerCache[lang]) return checkerCache[lang];

  const nspell = require('nspell');
  let dictionary;

  try {
    switch (lang.toLowerCase()) {
      case 'pl': dictionary = require('dictionary-pl'); break;
      case 'de': dictionary = require('dictionary-de'); break;
      case 'fr': dictionary = require('dictionary-fr'); break;
      case 'es': dictionary = require('dictionary-es'); break;
      default:
        return null;
    }
  } catch (e) {
    return null;
  }

  return new Promise((resolve, reject) => {
    dictionary((err, dict) => {
      if (err) return reject(err);
      const checker = nspell(dict);
      checkerCache[lang] = checker;
      resolve(checker);
    });
  });
}

// POST /api/spellcheck - check text
router.post('/', async (req, res) => {
  const { text, lang } = req.body;
  if (!text || !lang) {
    return res.status(400).json({ error: 'text and lang are required' });
  }

  try {
    const checker = await getChecker(lang);
    if (!checker) {
      return res.json({ errors: [], unsupported: true, message: `Language '${lang}' not supported for spellcheck` });
    }

    // Tokenize: split on whitespace and punctuation, preserve positions
    const errors = [];
    const wordRegex = /\b[a-zA-ZąćęłńóśźżĄĆĘŁŃÓŚŹŻäöüÄÖÜßàâçéèêëîïôùûüÿÀÂÇÉÈÊËÎÏÔÙÛÜŸ'-]+\b/g;
    let match;

    while ((match = wordRegex.exec(text)) !== null) {
      const word = match[0];
      // Skip very short words, numbers, all-caps abbreviations
      if (word.length <= 1 || /^\d+$/.test(word) || /^[A-Z]{2,}$/.test(word)) continue;

      if (!checker.correct(word)) {
        const suggestions = checker.suggest(word).slice(0, 5);
        errors.push({
          word,
          offset: match.index,
          length: word.length,
          suggestions
        });
      }
    }

    res.json({ errors, lang });
  } catch (err) {
    console.error('Spellcheck error:', err);
    res.status(500).json({ error: 'Spellcheck failed', details: err.message });
  }
});

// GET /api/spellcheck/languages - supported languages
router.get('/languages', (req, res) => {
  res.json([
    { code: 'pl', name: 'Polish' },
    { code: 'de', name: 'German' },
    { code: 'fr', name: 'French' },
    { code: 'es', name: 'Spanish' }
  ]);
});

module.exports = router;
