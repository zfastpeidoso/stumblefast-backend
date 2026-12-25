// Criar torneios Tournament X pelo painel
const express = require("express");
const { database, TournamentXController: TX } = require("./BackendUtils");
const router = express.Router();
const col = () => database.db.collection("TournamentsXCustom");
let loaded = false;

async function load() {
  if (loaded || !database.db) return;
  for (const t of await col().find({}, { projection: { _id: 0 } }).toArray())
    if (!TX.tournaments.some(x => x.id === t.id)) TX.tournaments.push({ ...t, startTime: new Date(t.startTime), endTime: new Date(t.endTime) });
  loaded = true;
}

router.use("/tournamentx", (req, res, next) => load().then(() => next(), next));

router.use("/admin/tx", (req, res, next) => {
  res.set({ "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "Content-Type, x-admin-token", "Access-Control-Allow-Methods": "POST" });
  if (req.method === "OPTIONS") return res.sendStatus(204);
  const key = process.env.TX_ADMIN_TOKEN;
  if (!key || req.get("x-admin-token") !== key) return res.status(401).json({ message: "senha errada" });
  next();
});

router.post("/admin/tx/create", async (req, res) => {
  try {
    await load();
    const b = req.body || {};
    const name = String(b.name || "").trim().slice(0, 40);
    const players = [2, 4, 6].includes(+b.players) ? +b.players : 2;
    if (!name) return res.status(400).json({ message: "escreva o nome" });
    const t = structuredClone(TX.tournaments.find(x => x.id === 61));
    Object.assign(t, { id: Math.max(...TX.tournaments.map(x => x.id)) + 1, nameKey: name, descriptionKey: name,
      startTime: new Date("2024-03-06T10:00:00Z"), minPlayers: players, maxPlayers: players });
    Object.assign(t.rounds[0], { minPlayersPerMatch: players, maxPlayersPerMatch: players });
    t.awards[0].amount = Math.max(0, parseInt(b.gems) || 0);
    t.awards[1].amount = Math.max(0, parseInt(b.trophies) || 0);
    await col().insertOne({ ...t });
    TX.tournaments.push(t);
    res.json({ id: t.id });
  } catch (e) {
    console.error(e);
    res.status(500).json({ message: "erro no servidor" });
  }
});

module.exports = router;
