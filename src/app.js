const cors = require('cors');
const express = require('express');
const { errorHandler, notFoundHandler } = require('./middlewares/errorHandler');

const app = express();

// O app nativo não passa por CORS: isto vale para o Expo web. A API usa token no cabeçalho, não cookie.
app.use(cors());
app.use(express.json());

app.get('/health', (req, res) => res.json({ status: 'ok' }));

app.use('/auth', require('./routes/authRoutes'));
app.use('/me', require('./routes/meRoutes'));
app.use('/users', require('./routes/userRoutes'));
app.use('/subjects', require('./routes/subjectRoutes'));
app.use('/decks', require('./routes/deckRoutes'));
app.use('/study', require('./routes/studyRoutes'));
app.use('/review-sessions', require('./routes/reviewSessionRoutes'));
app.use('/exams', require('./routes/examRoutes'));
app.use('/attempts', require('./routes/attemptRoutes'));
app.use('/ranking', require('./routes/rankingRoutes'));
app.use('/reports', require('./routes/reportRoutes'));
app.use('/games', require('./routes/gameRoutes'));
app.use('/game-matches', require('./routes/gameMatchRoutes'));

app.use(notFoundHandler);
app.use(errorHandler);

module.exports = app;
