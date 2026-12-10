const express = require('express');
const path = require('path');
const crypto = require('crypto');
const db = require('./db');

const app = express();
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

// Fecha+hora "de pared" -> minutos absolutos (sin depender de la zona del servidor)
const toMs = (date, time) => {
  const [y, m, d] = date.split('-').map(Number);
  const [h, mi] = time.split(':').map(Number);
  return Date.UTC(y, m - 1, d, h, mi);
};
const isRealDate = (s) => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
  const [y, m, d] = s.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d;
};
const isTime = (s) => /^([01]\d|2[0-3]):[0-5]\d$/.test(s);
const isEmail = (s) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s);

// "Ahora" en hora local del cliente: tz = new Date().getTimezoneOffset()
const nowLocal = (tz) => Date.now() - (Number(tz) || 0) * 60000;

app.get('/api/meetings', (req, res) => {
  const now = nowLocal(req.query.tz);
  let list = db.all();
  if (req.query.upcoming === '1') list = list.filter(m => toMs(m.date, m.time) + m.duration * 60000 > now);
  list.sort((a, b) => toMs(a.date, a.time) - toMs(b.date, b.time));
  res.json(list);
});

app.post('/api/meetings', (req, res) => {
  const { title, guest, date, time, duration, tz } = req.body || {};
  const t = String(title || '').trim();
  const g = String(guest || '').trim();
  const dur = Number(duration);
  const errors = [];

  if (t.length < 2 || t.length > 100) errors.push('El título debe tener entre 2 y 100 caracteres.');
  if (g.length < 2 || g.length > 120) errors.push('Indica el nombre o correo del invitado.');
  else if (g.includes('@') && !isEmail(g)) errors.push('El correo del invitado no es válido.');
  if (!isRealDate(date)) errors.push('La fecha no es válida.');
  if (!isTime(time)) errors.push('La hora no es válida (HH:MM).');
  if (![30, 60].includes(dur)) errors.push('La duración debe ser de 30 o 60 minutos.');
  if (errors.length) return res.status(400).json({ error: errors.join(' ') });

  const start = toMs(date, time);
  const end = start + dur * 60000;
  if (start < nowLocal(tz)) return res.status(400).json({ error: 'No puedes agendar una reunión en el pasado.' });

  // Choque de horario: dos intervalos se solapan si inicio_A < fin_B y inicio_B < fin_A
  const clash = db.all().find(m => {
    const s = toMs(m.date, m.time);
    return start < s + m.duration * 60000 && s < end;
  });
  if (clash) {
    return res.status(409).json({
      error: `Choca con "${clash.title}" (${clash.date} ${clash.time}, ${clash.duration} min).`,
    });
  }

  const meeting = { id: crypto.randomUUID(), title: t, guest: g, date, time, duration: dur, createdAt: new Date().toISOString() };
  db.add(meeting);
  res.status(201).json(meeting);
});

app.delete('/api/meetings/:id', (req, res) => {
  db.remove(req.params.id) ? res.status(204).end() : res.status(404).json({ error: 'Reunión no encontrada.' });
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log(`Agenda lista en http://localhost:${PORT}`));
