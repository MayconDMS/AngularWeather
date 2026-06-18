import { createHmac, pbkdf2Sync, randomBytes, randomUUID, timingSafeEqual } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const dataDir = join(__dirname, '..', 'data');
const dbPath = join(dataDir, 'db.json');
const port = Number(process.env.PORT || 3000);
const jwtSecret = process.env.JWT_SECRET || 'dev-secret-change-me';

function ensureDb() {
  if (!existsSync(dataDir)) {
    mkdirSync(dataDir, { recursive: true });
  }

  if (!existsSync(dbPath)) {
    writeFileSync(dbPath, JSON.stringify({ users: [], favorites: {}, history: {} }, null, 2));
  }
}

function readDb() {
  ensureDb();
  return JSON.parse(readFileSync(dbPath, 'utf8'));
}

function writeDb(db) {
  writeFileSync(dbPath, JSON.stringify(db, null, 2));
}

function send(res, status, payload) {
  res.writeHead(status, {
    'Access-Control-Allow-Origin': 'http://localhost:4200',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization',
    'Access-Control-Allow-Methods': 'GET, POST, DELETE, OPTIONS',
    'Content-Type': 'application/json'
  });
  res.end(JSON.stringify(payload));
}

function base64Url(input) {
  return Buffer.from(input).toString('base64url');
}

function signToken(user) {
  const header = base64Url(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
  const payload = base64Url(JSON.stringify({
    sub: user.id,
    name: user.name,
    email: user.email,
    exp: Math.floor(Date.now() / 1000) + 60 * 60 * 24
  }));
  const signature = createHmac('sha256', jwtSecret).update(`${header}.${payload}`).digest('base64url');
  return `${header}.${payload}.${signature}`;
}

function verifyToken(token) {
  const [header, payload, signature] = token.split('.');
  if (!header || !payload || !signature) {
    return null;
  }

  const expected = createHmac('sha256', jwtSecret).update(`${header}.${payload}`).digest('base64url');
  if (!timingSafeEqual(Buffer.from(signature), Buffer.from(expected))) {
    return null;
  }

  const data = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'));
  return data.exp > Math.floor(Date.now() / 1000) ? data : null;
}

function hashPassword(password, salt = randomBytes(16).toString('hex')) {
  const hash = pbkdf2Sync(password, salt, 120000, 32, 'sha256').toString('hex');
  return `${salt}:${hash}`;
}

function passwordMatches(password, stored) {
  const [salt, hash] = stored.split(':');
  return hashPassword(password, salt) === `${salt}:${hash}`;
}

async function parseBody(req) {
  const chunks = [];
  for await (const chunk of req) {
    chunks.push(chunk);
  }

  const raw = Buffer.concat(chunks).toString('utf8');
  return raw ? JSON.parse(raw) : {};
}

function requireUser(req, res) {
  const auth = req.headers.authorization || '';
  const token = auth.startsWith('Bearer ') ? auth.slice(7) : '';
  const payload = token ? verifyToken(token) : null;

  if (!payload) {
    send(res, 401, { message: 'Sessao expirada. Faca login novamente.' });
    return null;
  }

  const db = readDb();
  const user = db.users.find((item) => item.id === payload.sub);
  if (!user) {
    send(res, 401, { message: 'Usuario nao encontrado.' });
    return null;
  }

  return { db, user };
}

function normalizeCity(city) {
  return String(city || '').trim().replace(/\s+/g, ' ');
}

function weatherFor(city) {
  const seed = [...city.toLowerCase()].reduce((sum, char) => sum + char.charCodeAt(0), 0);
  const conditions = ['Ensolarado', 'Parcialmente nublado', 'Nublado', 'Chuva leve', 'Vento fresco'];
  const temperature = 16 + (seed % 18);

  return {
    city,
    condition: conditions[seed % conditions.length],
    temperature,
    feelsLike: temperature + ((seed % 5) - 2),
    humidity: 45 + (seed % 45),
    wind: 6 + (seed % 24),
    hourly: hourlyForecastFor(city, seed, conditions),
    daily: dailyForecastFor(city, seed, conditions)
  };
}

function hourlyForecastFor(city, seed, conditions) {
  const now = new Date();

  return Array.from({ length: 24 }, (_, index) => {
    const time = new Date(now);
    time.setHours(now.getHours() + index + 1, 0, 0, 0);

    const wave = Math.round(Math.sin((index / 24) * Math.PI * 2) * 4);
    const hourlySeed = seed + index + city.length;

    return {
      time: time.toISOString(),
      temperature: 16 + (seed % 15) + wave,
      condition: conditions[hourlySeed % conditions.length],
      rainChance: (hourlySeed * 13) % 95
    };
  });
}

function dailyForecastFor(city, seed, conditions) {
  const today = new Date();

  return Array.from({ length: 7 }, (_, index) => {
    const date = new Date(today);
    date.setDate(today.getDate() + index + 1);
    date.setHours(12, 0, 0, 0);

    const daySeed = seed + index * 17 + city.length;
    const min = 12 + (daySeed % 11);
    const max = min + 5 + (daySeed % 8);

    return {
      date: date.toISOString(),
      min,
      max,
      condition: conditions[daySeed % conditions.length],
      rainChance: (daySeed * 9) % 90
    };
  });
}

function cityFromLocation(latitude, longitude) {
  const lat = Number(latitude);
  const lon = Number(longitude);

  if (!Number.isFinite(lat) || !Number.isFinite(lon)) {
    return '';
  }

  return `Minha localizacao (${lat.toFixed(2)}, ${lon.toFixed(2)})`;
}

function alertsFor(city) {
  const hourBucket = Math.floor(Date.now() / (1000 * 60 * 60));
  const seed = [...city.toLowerCase()].reduce((sum, char) => sum + char.charCodeAt(0), hourBucket);
  const alerts = [];

  if (seed % 5 === 0) {
    alerts.push({
      id: `${city.toLowerCase()}-rain-${hourBucket}`,
      city,
      type: 'rain',
      title: `Chuva forte em ${city}`,
      message: 'Possibilidade de chuva intensa nas proximas horas. Evite deslocamentos desnecessarios.',
      severity: 'high',
      issuedAt: new Date().toISOString()
    });
  }

  if (seed % 7 === 0) {
    alerts.push({
      id: `${city.toLowerCase()}-heat-${hourBucket}`,
      city,
      type: 'heat',
      title: `Onda de calor em ${city}`,
      message: 'Temperaturas acima do normal. Hidrate-se e evite exposicao prolongada ao sol.',
      severity: 'high',
      issuedAt: new Date().toISOString()
    });
  }

  if (seed % 11 === 0) {
    alerts.push({
      id: `${city.toLowerCase()}-cold-${hourBucket}`,
      city,
      type: 'cold',
      title: `Alerta de frio extremo em ${city}`,
      message: 'Queda acentuada de temperatura prevista. Mantenha-se aquecido.',
      severity: 'moderate',
      issuedAt: new Date().toISOString()
    });
  }

  return alerts;
}

function publicUser(user) {
  return { id: user.id, name: user.name, email: user.email };
}

const server = createServer(async (req, res) => {
  const url = new URL(req.url || '/', `http://${req.headers.host}`);

  if (req.method === 'OPTIONS') {
    send(res, 204, {});
    return;
  }

  try {
    if (req.method === 'POST' && url.pathname === '/api/auth/register') {
      const { name, email, password } = await parseBody(req);
      const cleanName = String(name || '').trim();
      const cleanEmail = String(email || '').trim().toLowerCase();

      if (!cleanName || !cleanEmail || String(password || '').length < 6) {
        send(res, 400, { message: 'Informe nome, e-mail e senha com pelo menos 6 caracteres.' });
        return;
      }

      const db = readDb();
      if (db.users.some((user) => user.email === cleanEmail)) {
        send(res, 409, { message: 'Este e-mail ja esta cadastrado.' });
        return;
      }

      const user = {
        id: randomUUID(),
        name: cleanName,
        email: cleanEmail,
        passwordHash: hashPassword(password)
      };

      db.users.push(user);
      db.favorites[user.id] = [];
      db.history[user.id] = [];
      writeDb(db);
      send(res, 201, { token: signToken(user), user: publicUser(user) });
      return;
    }

    if (req.method === 'POST' && url.pathname === '/api/auth/login') {
      const { email, password } = await parseBody(req);
      const db = readDb();
      const user = db.users.find((item) => item.email === String(email || '').trim().toLowerCase());

      if (!user || !passwordMatches(String(password || ''), user.passwordHash)) {
        send(res, 401, { message: 'E-mail ou senha invalidos.' });
        return;
      }

      send(res, 200, { token: signToken(user), user: publicUser(user) });
      return;
    }

    if (req.method === 'POST' && url.pathname === '/api/weather/search') {
      const session = requireUser(req, res);
      if (!session) return;

      const { city } = await parseBody(req);
      const cleanCity = normalizeCity(city);
      if (!cleanCity) {
        send(res, 400, { message: 'Informe uma cidade para pesquisar.' });
        return;
      }

      const result = weatherFor(cleanCity);
      const entry = { id: randomUUID(), ...result, searchedAt: new Date().toISOString() };
      const userHistory = session.db.history[session.user.id] || [];
      session.db.history[session.user.id] = [entry, ...userHistory].slice(0, 12);
      writeDb(session.db);
      send(res, 200, result);
      return;
    }

    if (req.method === 'POST' && url.pathname === '/api/weather/location') {
      const session = requireUser(req, res);
      if (!session) return;

      const { latitude, longitude } = await parseBody(req);
      const city = cityFromLocation(latitude, longitude);
      if (!city) {
        send(res, 400, { message: 'Coordenadas invalidas para localizacao.' });
        return;
      }

      const result = weatherFor(city);
      const entry = { id: randomUUID(), ...result, searchedAt: new Date().toISOString() };
      const userHistory = session.db.history[session.user.id] || [];
      session.db.history[session.user.id] = [entry, ...userHistory].slice(0, 12);
      writeDb(session.db);
      send(res, 200, result);
      return;
    }

    if (req.method === 'GET' && url.pathname === '/api/favorites') {
      const session = requireUser(req, res);
      if (!session) return;

      send(res, 200, session.db.favorites[session.user.id] || []);
      return;
    }

    if (req.method === 'POST' && url.pathname === '/api/favorites') {
      const session = requireUser(req, res);
      if (!session) return;

      const { city } = await parseBody(req);
      const cleanCity = normalizeCity(city);
      if (!cleanCity) {
        send(res, 400, { message: 'Informe uma cidade para favoritar.' });
        return;
      }

      const favorites = session.db.favorites[session.user.id] || [];
      if (!favorites.some((item) => item.toLowerCase() === cleanCity.toLowerCase())) {
        favorites.push(cleanCity);
      }

      session.db.favorites[session.user.id] = favorites;
      writeDb(session.db);
      send(res, 200, favorites);
      return;
    }

    if (req.method === 'DELETE' && url.pathname.startsWith('/api/favorites/')) {
      const session = requireUser(req, res);
      if (!session) return;

      const city = decodeURIComponent(url.pathname.replace('/api/favorites/', '')).toLowerCase();
      const favorites = (session.db.favorites[session.user.id] || []).filter((item) => item.toLowerCase() !== city);
      session.db.favorites[session.user.id] = favorites;
      writeDb(session.db);
      send(res, 200, favorites);
      return;
    }

    if (req.method === 'GET' && url.pathname === '/api/history') {
      const session = requireUser(req, res);
      if (!session) return;

      send(res, 200, session.db.history[session.user.id] || []);
      return;
    }

    if (req.method === 'GET' && url.pathname === '/api/alerts') {
      const session = requireUser(req, res);
      if (!session) return;

      const favorites = session.db.favorites[session.user.id] || [];
      const recentCities = (session.db.history[session.user.id] || []).map((item) => item.city);
      const cities = [...new Set([...favorites, ...recentCities])].slice(0, 10);
      const alerts = cities.flatMap((city) => alertsFor(city));
      send(res, 200, alerts);
      return;
    }

    send(res, 404, { message: 'Rota nao encontrada.' });
  } catch (error) {
    send(res, 500, { message: 'Erro interno da API.', detail: error.message });
  }
});

server.listen(port, () => {
  console.log(`API de clima rodando em http://localhost:${port}`);
});
