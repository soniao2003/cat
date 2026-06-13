require('dotenv').config();
const express = require('express');
const cors = require('cors');
const path = require('path');

const db = require('./config/database');
const tmRoutes = require('./routes/translationMemory');
const glossaryRoutes = require('./routes/glossary');
const spellcheckRoutes = require('./routes/spellcheck');
const projectRoutes = require('./routes/projects');

const app = express();
const PORT = process.env.PORT || 3001;

app.use(cors({
  origin: process.env.FRONTEND_URL || 'http://localhost:3000',
  credentials: true
}));
app.use(express.json());

// Initialize database
db.initialize();

// Routes
app.use('/api/tm', tmRoutes);
app.use('/api/glossary', glossaryRoutes);
app.use('/api/spellcheck', spellcheckRoutes);
app.use('/api/projects', projectRoutes);

app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', version: '1.0.0' });
});

app.listen(PORT, () => {
  console.log(`CAT Tool backend running on http://localhost:${PORT}`);
});

module.exports = app;
