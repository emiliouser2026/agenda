const form = document.getElementById('form');
const list = document.getElementById('meetings');
const empty = document.getElementById('empty');
const msg = document.getElementById('msg');
const tz = new Date().getTimezoneOffset();

const fmtDate = (d) => new Date(d + 'T00:00:00').toLocaleDateString('es', { weekday: 'long', day: 'numeric', month: 'long' });

function show(text, ok = false) { msg.textContent = text; msg.className = ok ? 'ok' : ''; msg.hidden = !text; }

async function load() {
  const res = await fetch(`/api/meetings?upcoming=1&tz=${tz}`);
  const data = await res.json();
  list.replaceChildren();
  empty.hidden = data.length > 0;
  for (const m of data) {
    const li = document.createElement('li');
    const info = document.createElement('div');
    const t = document.createElement('strong'); t.textContent = m.title;
    const d = document.createElement('span'); d.textContent = `${fmtDate(m.date)}, ${m.time} · ${m.duration} min · ${m.guest}`;
    info.append(t, d);
    const del = document.createElement('button');
    del.className = 'del'; del.type = 'button'; del.textContent = 'Cancelar';
    del.onclick = async () => {
      if (!confirm(`¿Cancelar "${m.title}"?`)) return;
      await fetch(`/api/meetings/${m.id}`, { method: 'DELETE' });
      load();
    };
    li.append(info, del);
    list.append(li);
  }
}

form.addEventListener('submit', async (e) => {
  e.preventDefault();
  show('');
  const f = new FormData(form);
  const body = Object.fromEntries(f.entries());
  body.tz = tz;
  const res = await fetch('/api/meetings', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) return show(data.error || 'No se pudo agendar la reunión.');
  show('Reunión agendada.', true);
  form.reset();
  load();
});

load();
