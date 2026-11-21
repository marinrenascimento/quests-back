require('dotenv').config({ quiet: true });

if (!process.env.JWT_SECRET) {
  throw new Error('JWT_SECRET não definido. Copie o .env.example para .env e preencha.');
}

module.exports = {
  port: Number(process.env.PORT) || 3000,
  jwtSecret: process.env.JWT_SECRET,
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '1h',
  jwtRememberExpiresIn: process.env.JWT_REMEMBER_EXPIRES_IN || '30d',
};
