// MiniRankedUtils.js - fila do Mini Ranked (x1, x2, x3, solo)
// Em memoria (1 instancia do servidor). Os clientes fazem polling em /miniranked/status.
const crypto = require("crypto");

const MAPS = ["level19_block", "eventlevel13_block_legendary"];
const STALE_MS = 30 * 1000; // ticket some se o cliente parar de consultar

// modo -> { players: total na partida, teams: nº de times (0 = todos contra todos), size: jogadores por time }
const MODES = {
  x1:   { players: 2, teams: 0, size: 1 },
  x2:   { players: 4, teams: 2, size: 2 },
  x3:   { players: 6, teams: 2, size: 3 },
  solo: { players: 4, teams: 0, size: 1 },
};
const TEAM_NAMES = ["vermelho", "azul"];

const queues = { x1: [], x2: [], x3: [], solo: [] };
const tickets = new Map(); // playerId -> { mode, joinedAt, lastSeen, match }
const matches = new Map(); // matchId -> match

function shuffle(a) {
  a = a.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = crypto.randomInt(i + 1);
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

function pid(user) {
  return String(user.stumbleId || user.id || user._id);
}

function cleanStale(now = Date.now()) {
  for (const mode of Object.keys(queues)) {
    queues[mode] = queues[mode].filter((id) => {
      const t = tickets.get(id);
      if (!t || now - t.lastSeen > STALE_MS) {
        tickets.delete(id);
        return false;
      }
      return true;
    });
  }
}

function buildMatch(mode, players) {
  const cfg = MODES[mode];
  const map = MAPS[crypto.randomInt(MAPS.length)];
  const matchId = crypto.randomBytes(8).toString("hex");
  let list;
  if (cfg.teams === 0) {
    list = players.map((p) => ({ id: p.id, username: p.username, team: null, matchName: p.username }));
  } else {
    const shuffled = shuffle(players);
    const flip = crypto.randomInt(2); // sorteia qual time e vermelho/azul
    list = shuffled.map((p, i) => {
      const teamIdx = Math.floor(i / cfg.size);
      const team = TEAM_NAMES[(teamIdx + flip) % 2];
      return { id: p.id, username: p.username, team, matchName: team };
    });
  }
  return { matchId, roomName: `mr_${mode}_${matchId}`, mode, map, createdAt: Date.now(), players: list };
}

function tryMatch(mode) {
  const cfg = MODES[mode];
  const q = queues[mode];
  while (q.length >= cfg.players) {
    const ids = q.splice(0, cfg.players);
    const players = ids.map((id) => ({ id, username: tickets.get(id).username }));
    const match = buildMatch(mode, players);
    matches.set(match.matchId, match);
    for (const id of ids) tickets.get(id).match = match.matchId;
  }
}

function view(id) {
  const t = tickets.get(id);
  if (!t) return { status: "idle" };
  t.lastSeen = Date.now();
  if (!t.match) {
    const cfg = MODES[t.mode];
    return { status: "searching", mode: t.mode, inQueue: queues[t.mode].length, needed: cfg.players };
  }
  const m = matches.get(t.match);
  const me = m.players.find((p) => p.id === id);
  return {
    status: "matched",
    matchId: m.matchId,
    roomName: m.roomName,
    mode: m.mode,
    map: m.map,
    team: me.team,
    matchName: me.matchName,
    players: m.players.map((p) => ({ id: p.id, username: p.username, team: p.team, matchName: p.matchName })),
  };
}

class MiniRanked {
  // Identifica o jogador pelo ID do aparelho (o app manda "ids"); o nickname vem do proprio cadastro do jogo.
  // Usar ANTES do authenticate.
  static async resolve(req, res, next) {
    try {
      const src = (req.body && req.body.ids) || (req.query && req.query.ids) || [];
      let ids = Array.isArray(src) ? src : String(src).split(",");
      ids = ids.map((x) => String(x).trim()).filter((x) => x.length >= 8 && x.length <= 64).slice(0, 80);
      if (!ids.length) return res.status(400).json({ error: "identificacao ausente" });
      const { database } = require("./BackendUtils");
      const user = await database.getUserByQuery({ $or: [{ deviceId: { $in: ids } }, { stumbleId: { $in: ids } }] });
      if (!user) return res.status(404).json({ error: "jogador nao encontrado" });
      if (user.isBanned) return res.status(403).json("BANNED");
      req.user = user;
      next();
    } catch (e) {
      res.status(500).json({ error: "erro interno" });
    }
  }

  // POST /miniranked/join  body: { mode: "x1" | "x2" | "x3" | "solo" }
  static join(req, res) {
    const mode = String((req.body && req.body.mode) || "").toLowerCase();
    if (!MODES[mode]) return res.status(400).json({ error: "mode invalido" });
    if (!req.user) return res.status(401).json("UNAUTHORIZED");
    cleanStale();
    const id = pid(req.user);
    const old = tickets.get(id);
    if (old && !old.match) queues[old.mode] = queues[old.mode].filter((x) => x !== id);
    tickets.set(id, { mode, joinedAt: Date.now(), lastSeen: Date.now(), match: null, username: req.user.username || id });
    queues[mode].push(id);
    tryMatch(mode);
    return res.json(view(id));
  }

  // GET /miniranked/status
  static status(req, res) {
    if (!req.user) return res.status(401).json("UNAUTHORIZED");
    cleanStale();
    return res.json(view(pid(req.user)));
  }

  // POST /miniranked/leave  (sair da fila ou fechar a partida)
  static leave(req, res) {
    if (!req.user) return res.status(401).json("UNAUTHORIZED");
    const id = pid(req.user);
    const t = tickets.get(id);
    if (t && !t.match) queues[t.mode] = queues[t.mode].filter((x) => x !== id);
    tickets.delete(id);
    return res.json({ status: "idle" });
  }
}

// limpa partidas antigas
setInterval(() => {
  const now = Date.now();
  for (const [id, m] of matches) if (now - m.createdAt > 30 * 60 * 1000) matches.delete(id);
  cleanStale(now);
}, 60 * 1000).unref();

module.exports = MiniRanked;
module.exports._internals = { MODES, queues, tickets, matches, tryMatch };
