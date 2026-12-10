// Persistencia en archivo JSON (escritura atómica: archivo temporal + rename)
const fs = require('fs');
const path = require('path');

const FILE = process.env.DATA_FILE || path.join(__dirname, 'data', 'meetings.json');
fs.mkdirSync(path.dirname(FILE), { recursive: true });

let meetings = [];
try { meetings = JSON.parse(fs.readFileSync(FILE, 'utf8')); } catch { meetings = []; }

function save() {
  const tmp = FILE + '.tmp';
  fs.writeFileSync(tmp, JSON.stringify(meetings, null, 2));
  fs.renameSync(tmp, FILE);
}

module.exports = {
  all: () => meetings.slice(),
  add(m) { meetings.push(m); save(); return m; },
  remove(id) {
    const n = meetings.length;
    meetings = meetings.filter(m => m.id !== id);
    if (meetings.length !== n) save();
    return meetings.length !== n;
  },
};
