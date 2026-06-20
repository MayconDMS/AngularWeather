import { createHmac, pbkdf2Sync, randomBytes, randomUUID, timingSafeEqual } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
loadEnvFile(join(__dirname, '..', '.env'));

const dataDir = join(__dirname, '..', 'data');
const dbPath = join(dataDir, 'db.json');
const port = Number(process.env.PORT || 3000);
const jwtSecret = process.env.JWT_SECRET || 'dev-secret-change-me';
const openMeteoForecastBaseUrl = 'https://api.open-meteo.com';
const openMeteoGeocodingBaseUrl = 'https://geocoding-api.open-meteo.com';

class ApiError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

function loadEnvFile(path) {
  if (!existsSync(path)) {
    return;
  }

  const lines = readFileSync(path, 'utf8').split(/\r?\n/);
  for (const line of lines) {
    const match = line.match(/^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)\s*$/);
    if (!match || process.env[match[1]]) {
      continue;
    }

    process.env[match[1]] = match[2].replace(/^["']|["']$/g, '');
  }
}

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

async function openMeteoGet(baseUrl, pathname, params) {
  const url = new URL(pathname, baseUrl);
  for (const [key, value] of Object.entries(params)) {
    url.searchParams.set(key, String(value));
  }

  const response = await fetch(url);
  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    const message = data.reason || data.message || 'Nao foi possivel consultar a Open-Meteo.';
    throw new ApiError(502, `Open-Meteo respondeu com erro: ${message}`);
  }

  return data;
}

async function coordinatesForCity(city) {
  const data = await openMeteoGet(openMeteoGeocodingBaseUrl, '/v1/search', {
    name: city,
    count: 1,
    language: 'pt',
    format: 'json'
  });

  if (!Array.isArray(data.results) || !data.results.length) {
    throw new ApiError(404, 'Cidade nao encontrada na Open-Meteo.');
  }

  return data.results[0];
}

async function cityForCoordinates(latitude, longitude) {
  const lat = Number(latitude);
  const lon = Number(longitude);

  if (!Number.isFinite(lat) || !Number.isFinite(lon)) {
    throw new ApiError(400, 'Coordenadas invalidas para localizacao.');
  }

  return { latitude: lat, longitude: lon, name: 'Localizacao atual' };
}

async function weatherForCity(city) {
  const location = await coordinatesForCity(city);
  return weatherForCoordinates(location);
}

async function weatherForCoordinates(location) {
  const lat = Number(location.latitude);
  const lon = Number(location.longitude);

  if (!Number.isFinite(lat) || !Number.isFinite(lon)) {
    throw new ApiError(400, 'Coordenadas invalidas para localizacao.');
  }

  const forecast = await openMeteoGet(openMeteoForecastBaseUrl, '/v1/forecast', {
    latitude: lat,
    longitude: lon,
    current: 'temperature_2m,relative_humidity_2m,apparent_temperature,wind_speed_10m,weather_code',
    hourly: 'temperature_2m,weather_code,precipitation_probability',
    daily: 'temperature_2m_max,temperature_2m_min,weather_code,precipitation_probability_max',
    timezone: 'auto'
  });

  return mapOpenMeteoResponse(forecast, location);
}

function mapWmoCodeToCondition(code) {
  const mapping = {
    0: 'Céu limpo',
    1: 'Principalmente limpo',
    2: 'Parcialmente nublado',
    3: 'Encoberto',
    45: 'Nevoeiro',
    48: 'Nevoeiro com geada',
    51: 'Chuvisco leve',
    53: 'Chuvisco moderado',
    55: 'Chuvisco denso',
    56: 'Chuvisco congelante leve',
    57: 'Chuvisco congelante denso',
    61: 'Chuva leve',
    63: 'Chuva moderada',
    65: 'Chuva forte',
    66: 'Chuva congelante leve',
    67: 'Chuva congelante forte',
    71: 'Neve leve',
    73: 'Neve moderada',
    75: 'Neve forte',
    77: 'Granizo',
    80: 'Pancadas de chuva leves',
    81: 'Pancadas de chuva moderadas',
    82: 'Pancadas de chuva violentas',
    85: 'Pancadas de neve leves',
    86: 'Pancadas de neve fortes',
    95: 'Trovoada',
    96: 'Trovoada com granizo leve',
    99: 'Trovoada com granizo forte'
  };
  return mapping[code] || 'Temperatura';
}

function mapOpenMeteoResponse(forecast, location) {
  const city = formatCityName(location);
  const current = forecast.current || {};

  return {
    city,
    condition: mapWmoCodeToCondition(current.weather_code),
    temperature: rounded(current.temperature_2m),
    feelsLike: rounded(current.apparent_temperature),
    humidity: rounded(current.relative_humidity_2m),
    wind: rounded(current.wind_speed_10m),
    hourly: mapHourlyForecast(forecast.hourly || {}),
    daily: mapDailyForecast(forecast.daily || {})
  };
}

function mapHourlyForecast(hourly) {
  const times = hourly.time || [];
  const temperatures = hourly.temperature_2m || [];
  const weatherCodes = hourly.weather_code || [];
  const rainChances = hourly.precipitation_probability || [];

  return times.slice(0, 24).map((time, index) => ({
    time: dateFromOpenMeteo(time),
    temperature: rounded(temperatures[index]),
    condition: mapWmoCodeToCondition(weatherCodes[index]),
    rainChance: rounded(rainChances[index])
  }));
}

function mapDailyForecast(daily) {
  const dates = daily.time || [];
  const mins = daily.temperature_2m_min || [];
  const maxes = daily.temperature_2m_max || [];
  const weatherCodes = daily.weather_code || [];
  const rainChances = daily.precipitation_probability_max || [];

  return dates.slice(0, 7).map((date, index) => ({
    date: dateFromOpenMeteo(date),
    min: rounded(mins[index]),
    max: rounded(maxes[index]),
    condition: mapWmoCodeToCondition(weatherCodes[index]),
    rainChance: rounded(rainChances[index])
  }));
}

function formatCityName(location) {
  const name = location.name || 'Localizacao atual';
  const region = location.admin1 || location.country_code || location.country;
  return region ? `${name}, ${region}` : name;
}

function formatCondition(condition) {
  return String(condition)
    .trim()
    .replace(/^\p{Ll}/u, (letter) => letter.toLocaleUpperCase('pt-BR'));
}

function dateFromOpenMeteo(value) {
  return new Date(String(value).replace(' ', 'T')).toISOString();
}

function rounded(value) {
  return Math.round(Number(value) || 0);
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
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    cep: user.cep,
    state: user.state,
    neighborhood: user.neighborhood
  };
}

const server = createServer(async (req, res) => {
  const url = new URL(req.url || '/', `http://${req.headers.host}`);

  if (req.method === 'OPTIONS') {
    send(res, 204, {});
    return;
  }

  try {
    if (req.method === 'POST' && url.pathname === '/api/auth/register') {
      const { name, email, password, cep, state, neighborhood } = await parseBody(req);
      const cleanName = String(name || '').trim();
      const cleanEmail = String(email || '').trim().toLowerCase();
      const cleanCep = String(cep || '').trim();
      const cleanState = String(state || '').trim();
      const cleanNeighborhood = String(neighborhood || '').trim();

      if (!cleanName) {
        send(res, 400, { message: 'O nome é obrigatório.' });
        return;
      }

      const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
      if (!cleanEmail || !emailRegex.test(cleanEmail)) {
        send(res, 400, { message: 'Por favor, insira um e-mail válido.' });
        return;
      }

      if (String(password || '').length < 8) {
        send(res, 400, { message: 'A senha deve conter no mínimo 8 dígitos.' });
        return;
      }

      if (!cleanCep || !cleanState || !cleanNeighborhood) {
        send(res, 400, { message: 'CEP, estado e bairro são obrigatórios.' });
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
        cep: cleanCep,
        state: cleanState,
        neighborhood: cleanNeighborhood,
        passwordHash: hashPassword(password)
      };

      db.users.push(user);
      db.favorites[user.id] = [];
      db.history[user.id] = [];
      writeDb(db);
      send(res, 201, { token: signToken(user), user: publicUser(user) });
      return;
    }

    if (req.method === 'POST' && url.pathname === '/api/auth/profile') {
      const session = requireUser(req, res);
      if (!session) return;

      const { name, email, cep, state, neighborhood } = await parseBody(req);
      const cleanName = String(name || '').trim();
      const cleanEmail = String(email || '').trim().toLowerCase();
      const cleanCep = String(cep || '').trim();
      const cleanState = String(state || '').trim();
      const cleanNeighborhood = String(neighborhood || '').trim();

      if (!cleanName) {
        send(res, 400, { message: 'O nome é obrigatório.' });
        return;
      }

      const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
      if (!cleanEmail || !emailRegex.test(cleanEmail)) {
        send(res, 400, { message: 'Por favor, insira um e-mail válido.' });
        return;
      }

      if (cleanEmail !== session.user.email) {
        if (session.db.users.some((u) => u.email === cleanEmail)) {
          send(res, 409, { message: 'Este e-mail ja esta em uso por outro usuario.' });
          return;
        }
      }

      if (!cleanCep || !cleanState || !cleanNeighborhood) {
        send(res, 400, { message: 'CEP, estado e bairro são obrigatórios.' });
        return;
      }

      const userIndex = session.db.users.findIndex((u) => u.id === session.user.id);
      if (userIndex !== -1) {
        session.db.users[userIndex].name = cleanName;
        session.db.users[userIndex].email = cleanEmail;
        session.db.users[userIndex].cep = cleanCep;
        session.db.users[userIndex].state = cleanState;
        session.db.users[userIndex].neighborhood = cleanNeighborhood;

        writeDb(session.db);
        send(res, 200, { user: publicUser(session.db.users[userIndex]) });
        return;
      } else {
        send(res, 404, { message: 'Usuario nao encontrado.' });
        return;
      }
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

      const result = await weatherForCity(cleanCity);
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
      const location = await cityForCoordinates(latitude, longitude);
      const result = await weatherForCoordinates(location);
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
    const status = error instanceof ApiError ? error.status : 500;
    const message = error instanceof Error ? error.message : 'Erro interno da API.';
    send(res, status, { message });
  }
});

server.listen(port, () => {
  console.log(`API de clima rodando em http://localhost:${port}`);
});
