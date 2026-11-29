// Convites de grupo (party) + autenticação do Pusher para o Stumble Fast.
// Rotas usadas pelo jogo: POST /party/invite, POST /party/cancel,
// POST /pusher/authorize, POST /pusher/authenticate.
// Os convites pendentes continuam saindo em GET /social/interactions (BackendUtils.js).
const Pusher = require("pusher");
const { MongoClient } = require("mongodb");
const Console = require("./ConsoleUtils");

// O jogo IGNORA convites cujo photonAppId seja diferente do AppIdRealtime dele (valor embutido no APK).
const DEFAULT_PHOTON_APP_ID = process.env.PHOTON_APP_ID || "0f56de0f-87de-4f1a-bf84-6c9d92dcacff";
const DEFAULT_PHOTON_REGION = process.env.PHOTON_REGION || "sa";
const INVITE_TTL_MS = 2 * 60 * 1000; // convite vale 2 minutos
const EVENT_INVITE = "stumble:v0:party_invite";
const EVENT_CANCEL = "stumble:v0:party_invite_cancel";
const CHANNEL_PREFIX = "private-user-";

const log = (...a) => Console.log("Party", ...a);
// Credenciais do Pusher. Se o .env tiver PUSHER_* ele usa o .env; se não tiver, usa os valores abaixo.
const PUSHER_APP_ID = process.env.PUSHER_APP_ID || "2216041";
const PUSHER_KEY = process.env.PUSHER_KEY || "1ba20a0da6e8ee37dbd9";
const PUSHER_SECRET = process.env.PUSHER_SECRET || "b7feca0464b7cbba5761";
const PUSHER_CLUSTER = process.env.PUSHER_CLUSTER || "sa1";

let pusher = null;
function getPusher() {
  if (pusher) return pusher;
  pusher = new Pusher({
    appId: PUSHER_APP_ID,
    key: PUSHER_KEY,
    secret: PUSHER_SECRET,
    cluster: PUSHER_CLUSTER,
    useTLS: true,
  });
  return pusher;
}

let usersCol = null;
async function Users() {
  if (usersCol) return usersCol;
  const client = new MongoClient(process.env.mongoUri);
  await client.connect();
  usersCol = client.db("StumbleStar").collection("Users");
  return usersCol;
}

// aceita PascalCase ou camelCase
function pick(obj, ...names) {
  if (!obj || typeof obj !== "object") return undefined;
  for (const n of names) if (obj[n] !== undefined) return obj[n];
  const lower = Object.keys(obj).reduce((m, k) => ((m[k.toLowerCase()] = obj[k]), m), {});
  for (const n of names) if (lower[n.toLowerCase()] !== undefined) return lower[n.toLowerCase()];
  return undefined;
}
function bodyObject(req) {
  const b = req.body;
  if (b && typeof b === "object") return b;
  if (typeof b === "string" && b.length) {
    try { return JSON.parse(b); } catch {}
    return Object.fromEntries(new URLSearchParams(b));
  }
  return {};
}

async function trigger(userId, event, data) {
  const p = getPusher();
  if (!p) { Console.error("Party", "Pusher indisponível"); return; }
  try {
    await p.trigger(CHANNEL_PREFIX + userId, event, data);
    log("Pusher enviou", event, "para", CHANNEL_PREFIX + userId);
  } catch (err) {
    // o convite continua salvo e aparece pelo /social/interactions
    Console.error("Party", "Falha ao enviar evento Pusher:", err.message || err);
  }
}

async function invite(req, res) {
  try {
    const me = req.user;
    if (!me) return res.status(401).json("naocara");
    const body = bodyObject(req);
    let roomCode = String(pick(body, "PhotonRoomCode") || "");
    let region = String(pick(body, "PhotonRegion") || "");
    let appId = String(pick(body, "PhotonAppId") || "");
    const eventId = pick(body, "EventId");
    const rawIds = pick(body, "UserIds");
    log("/party/invite de", me.username, "(id " + me.id + ") userIds=" + JSON.stringify(rawIds), "sala=" + (roomCode || "(vazia)"), "regiao=" + region);
    if (!Array.isArray(rawIds)) return res.status(400).json({ message: "invalid request" });
    if (!roomCode) {
      // sem grupo criado: ainda envia (serve pra testar o banner), mas o convidado não vai conseguir entrar em uma sala real
      roomCode = "0000";
      log("AVISO: convite sem código de sala (o host não criou o grupo). Enviando com sala de teste 0000.");
    }

    if (!appId) { appId = DEFAULT_PHOTON_APP_ID; log("AVISO: PhotonAppId veio vazio, usando o padrão do jogo."); }
    if (!region) region = DEFAULT_PHOTON_REGION;
    const ids = [...new Set(rawIds.map(Number).filter(Number.isInteger))].slice(0, 8); // permite convidar a si mesmo (útil pra testar com uma conta só)
    const users = await Users();
    const now = Date.now();
    let sent = 0;

    for (const targetId of ids) {
      const target = await users.findOne({ id: targetId }, { projection: { id: 1 } });
      if (!target) { log("usuário alvo não existe: id", targetId); continue; }
      const entry = {
        fromUserId: me.id,
        fromUsername: me.username,
        fromStumbleId: me.stumbleId,
        photonRoomCode: roomCode,
        photonRegion: region,
        photonAppId: appId,
        eventId: eventId || null,
        sentAt: new Date(now).toISOString(),
        expiresAt: new Date(now + INVITE_TTL_MS).toISOString(),
      };
      // um convite ativo por pessoa que convida; remove também os vencidos
      await users.updateOne({ id: targetId }, {
        $pull: { receivedPartyInvites: { $or: [{ fromUserId: me.id }, { expiresAt: { $lt: new Date(now).toISOString() } }] } },
      });
      await users.updateOne({ id: targetId }, { $push: { receivedPartyInvites: entry } });
      await trigger(targetId, EVENT_INVITE, {
        userId: me.id,
        roomCode,
        photonRegion: region,
        photonAppId: appId,
        partyContext: eventId ? { "game-event-id": String(eventId) } : {},
      });
      sent++;
    }
    log("convites enviados:", sent);
    return res.status(200).json({ sent });
  } catch (err) {
    Console.error("Party", "invite error:", err);
    return res.status(500).json({ message: "erro interno" });
  }
}

async function cancel(req, res) {
  try {
    const me = req.user;
    if (!me) return res.status(401).json("naocara");
    const body = bodyObject(req);
    const targetId = Number(pick(body, "UserId"));
    const roomCode = String(pick(body, "PhotonRoomCode") || "");
    const region = String(pick(body, "PhotonRegion") || "");
    const appId = String(pick(body, "PhotonAppId") || "");
    log("/party/cancel de", me.username, "alvo=" + targetId, "sala=" + roomCode);
    if (!Number.isInteger(targetId)) return res.status(400).json({ message: "invalid request" });

    const users = await Users();
    const filter = { fromUserId: me.id };
    if (roomCode) filter.photonRoomCode = roomCode;
    await users.updateOne({ id: targetId }, { $pull: { receivedPartyInvites: filter } });
    await trigger(targetId, EVENT_CANCEL, {
      userId: me.id,
      roomCode,
      photonRegion: region,
      photonAppId: appId,
      partyContext: {},
    });
    return res.status(200).json({});
  } catch (err) {
    Console.error("Party", "cancel error:", err);
    return res.status(500).json({ message: "erro interno" });
  }
}

// canal privado: só o próprio jogador pode assinar private-user-<seu id>
function authorize(req, res) {
  try {
    const me = req.user;
    if (!me) return res.status(401).json("naocara");
    const p = getPusher();
    if (!p) return res.status(503).json({ message: "pusher not configured" });
    const body = bodyObject(req);
    const socketId = String(pick(body, "socket_id", "SocketId") || "");
    const channel = String(pick(body, "channel_name", "ChannelName") || "");
    log("/pusher/authorize de", me.username, "canal=" + channel, "socket=" + socketId);
    if (!socketId || channel !== CHANNEL_PREFIX + me.id) {
      log("authorize recusado: canal esperado " + CHANNEL_PREFIX + me.id);
      return res.status(403).json({ message: "forbidden" });
    }
    return res.status(200).json(p.authorizeChannel(socketId, channel));
  } catch (err) {
    Console.error("Party", "authorize error:", err);
    return res.status(500).json({ message: "erro interno" });
  }
}

// autenticação do usuário (user authentication do Pusher)
function authenticate(req, res) {
  try {
    const me = req.user;
    if (!me) return res.status(401).json("naocara");
    const p = getPusher();
    if (!p) return res.status(503).json({ message: "pusher not configured" });
    const body = bodyObject(req);
    const socketId = String(pick(body, "socket_id", "SocketId") || "");
    log("/pusher/authenticate de", me.username, "socket=" + socketId);
    if (!socketId) return res.status(400).json({ message: "invalid request" });
    return res.status(200).json(p.authenticateUser(socketId, { id: String(me.id) }));
  } catch (err) {
    Console.error("Party", "authenticate error:", err);
    return res.status(500).json({ message: "erro interno" });
  }
}

log("Pusher configurado (app " + PUSHER_APP_ID + ", cluster " + PUSHER_CLUSTER + ")");

module.exports = {
  invite, cancel, authorize, authenticate,
  _test: { setPusher: (p) => (pusher = p), setUsers: (c) => (usersCol = c) },
};
