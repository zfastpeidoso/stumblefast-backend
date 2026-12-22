const express = require('express');
const { MongoClient, ObjectId } = require('mongodb');
const crypto = require('crypto');
const jwt = require('jsonwebtoken');
const Console = require("./ConsoleUtils");
const dotenv = require('dotenv');
dotenv.config();
const CryptoUtils = require("./CryptoUtils");
const axios = require('axios');
const zlib = require('zlib');
const AntiCheat = require("./AntiCheatUtils");

const SharedUtils = require("./SharedUtils.js");
const SharedData = require("./shared.json");

const uuidv4 = () => crypto.randomUUID();
const escapeRegex = (v) => String(v).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

class Database {
  constructor() {
    this.mongoUri = process.env.mongoUri;
    this.dbName = "StumbleStar"; // nome do banco no MongoDB: não trocar, senão as contas somem
    this.client = null;
    this.db = null;
    this.collections = {
      Users: null,
      Analytics: null,
      News: null,
      Events: null,
      BattlePasses: null,
      Skins: null,
      Missions: null,
      PurchasableItems: null,
      Animations: null,
      Emotes: null,
      Footsteps: null,
      TournamentsX: null,
      Anticheat: null,
      Parties: null,
      CreatorCodes: null,
      Tournaments: null,
      TournamentParticipants: null
    };
  }

  async connect() {
    this.client = new MongoClient(this.mongoUri);
    await this.client.connect();
    this.db = this.client.db(this.dbName);

    this.collections.Users = this.db.collection("Users");
    this.collections.Analytics = this.db.collection("Analytics");
    this.collections.News = this.db.collection("News");
    this.collections.Events = this.db.collection("Events");
    this.collections.BattlePasses = this.db.collection("BattlePasses");
    this.collections.Skins = this.db.collection("Skins");
    this.collections.Missions = this.db.collection("Missions");
    this.collections.PurchasableItems = this.db.collection("PurchasableItems");
    this.collections.Animations = this.db.collection("Animations");
    this.collections.Emotes = this.db.collection("Emotes");
    this.collections.Footsteps = this.db.collection("Footsteps");
    this.collections.TournamentsX = this.db.collection("TournamentsX");
    this.collections.Anticheat = this.db.collection("Anticheat");
    this.collections.Parties = this.db.collection("Parties");
    this.collections.CreatorCodes = this.db.collection("CreatorCodes");
    this.collections.Tournaments = this.db.collection("Tournaments");
    this.collections.TournamentParticipants = this.db.collection("TournamentParticipants");
    
    await this.checkOnlineUsers()
    await this.createIndexes();
    await this.autoPopulateSharedData();


    

    Console.log("Database", "Connected to database");
  }

  async createIndexes() {
    await this.collections.Users.createIndexes([
      { key: { deviceId: 1 }, unique: true, sparse: true },
      { key: { stumbleId: 1 }, unique: true, sparse: true },
      { key: { username: 1 }, unique: true, sparse: true },
      { key: { usernameLower: 1 }, unique: true, sparse: true },
      { key: { friends: 1 } },
      { key: { sentFriendRequests: 1 } },
      { key: { receivedFriendRequests: 1 } },
      { key: { "balances.name": 1 } }
    ]);

    await this.collections.Events.createIndex({ StartDateTime: 1, EndDateTime: 1 });
    await this.collections.BattlePasses.createIndex({ PassID: 1 });
    await this.collections.Skins.createIndex({ SkinID: 1 });
  }

  async autoPopulateSharedData() {
    try {
      if (SharedData.Skins_v4?.length > 0) {
        await this.collections.Skins.deleteMany({});
        for (const skin of SharedData.Skins_v4) {
          await this.collections.Skins.insertOne({ ...skin });
        }
      }

      if (SharedData.Animations_v2?.length > 0) {
        await this.collections.Animations.deleteMany({});
        for (const anim of SharedData.Animations_v2) {
          await this.collections.Animations.insertOne({ ...anim });
        }
      }

      if (SharedData.Emotes_v2?.length > 0) {
        await this.collections.Emotes.deleteMany({});
        for (const emote of SharedData.Emotes_v2) {
          await this.collections.Emotes.insertOne({ ...emote });
        }
      }

      if (SharedData.Footsteps_v2?.length > 0) {
        await this.collections.Footsteps.deleteMany({});
        for (const footstep of SharedData.Footsteps_v2) {
          await this.collections.Footsteps.insertOne({ ...footstep });
        }
      }
    } catch (error) {
      Console.error("Populate", "Erro ao popular coleções:", error);
    }
  }

  async autoPopulateTournaments() {
    try {
      const exists = await this.collections.TournamentsX.findOne({ id: 400 });
      if (!exists) {
        await this.collections.TournamentsX.insertOne({
          id: 1,
          type: 1,
          isEnabled: true,
          minVersion: "0.50",
          startTime: new Date("2025-07-24T10:00:00Z"),
          endTime: new Date("2025-08-07T10:00:00Z"),
          nameKey: "Ranked 1x1",
          descriptionKey: "RANKED_TOURNAMENT_DESC",
          listItemBackgroundImage: "Ranked_Background_Image_Tournaments_Card",
          detailsPanelBackgroundImage: "Ranked_Background_Image_Tournaments",
          prizeBannerColour: "#00FFCC",
          headerColour: "#00FFCC",
          mapListGradientColourTop: "#00FFCC",
          mapListGradientColourBottom: "#006666",
          listPriority: 0,
          minPlayers: 2,
          maxPlayers: 2,
          maxRounds: 1,
          minMatchmakingSeconds: 0,
          entryCurrencyType: "gems",
          entryCurrencyCost: 30,
          entryCurrencyType2: "tournament_ticket_rare",
          entryCurrencyCost2: 0,
          areEmotesRestricted: false,
          prohibitedEmotes: [],
          detailsPanelBorderColourTop: "#00FFCC",
          detailsPanelBorderColourBottom: "#006666",
          colourData: {
            detailsPanelMainColour: "#00CC99",
            detailsPanelBorderColour: "#00FFCC",
            headerGradientRight: "#00CC99",
            headerGradientLeft: "#00FFCC",
            infoWidgetsGradientRight: "#00CC99",
            infoWidgetsGradientLeft: "#009977",
            infoWidgetsBorderColour: "#00FFCC"
          },
          rounds: [
            {
              roundOrder: 1,
              maxPlayersToProgress: 1,
              minPlayersPerMatch: 2,
              maxPlayersPerMatch: 2,
              areLevelsRestricted: true,
              permittedLevels: ["level19_block"]
            }
          ],
          awards: [
            { placementRangeLowest: 1, placementRangeHighest: 1, awardId: 1, type: "XP", amount: 200 },
            { placementRangeLowest: 1, placementRangeHighest: 1, awardId: 2, type: "TROPHIES", amount: 15 },
            { placementRangeLowest: 1, placementRangeHighest: 1, awardId: 3, type: "TOURNAMENTXP", amount: 50 },
            { placementRangeLowest: 1, placementRangeHighest: 1, awardId: 4, type: "CROWNS", amount: 1 }
          ],
          players: []
        });
      }
    } catch (err) {
      Console.error("TournamentX", "Erro ao criar torneio padrão:", err);
    }
  }

  async checkOnlineUsers() {
  const minuto = 15 * 60 * 1000
  const now = new Date()

  try {
    const onlineUsers = await this.collections.Users.find({
      lastLogin: { $gte: new Date(now - minuto) }
    }).toArray()

    if (!onlineUsers.length) return

    const userCount = onlineUsers.length

    const webhookUrl = process.env.WebhookUrl
    if (!webhookUrl) return

    const embed = {
      title: "🟢 Usuários Online",
      description: `Há **${userCount}** usuarios online nos últimos 15 minutos.`,
      color: 0x00ff00,
      footer: { text: "Star - Status Online" },
      timestamp: new Date().toISOString()
    }

    await axios.post(webhookUrl, {
      embeds: [embed]
    })

  } catch (err) {
    console.error("Erro ao enviar webhook de usuários online:", err)
  }
}


  async getUserByQuery(query) {
    return await this.collections.Users.findOne(query);
  }

  

  async updateUser(query, updates) {
    await this.collections.Users.updateOne(query, { $set: updates });
    return await this.getUserByQuery(query);
  }

  async addToUserArray(query, arrayField, value) {
    return await this.collections.Users.updateOne(query, { $addToSet: { [arrayField]: value } });
  }

  async incrementUserBalance(query, currency, amount) {
    const user = await this.getUserByQuery(query);
    if (!user) {
        throw new Error("User not found");
    }

    const currentBalance = user.balances.find(b => b.name === currency);
    const currentAmount = currentBalance ? currentBalance.amount : 0;
    
    const newAmount = currentAmount + amount;
    const finalAmount = Math.max(0, newAmount);

    if (currentBalance) {
        const result = await this.collections.Users.updateOne(
            { ...query, "balances.name": currency },
            { $set: { "balances.$.amount": finalAmount } }
        );

        return result;
    } else if (amount > 0) {
        await this.collections.Users.updateOne(query, {
            $push: { balances: { name: currency, amount: finalAmount } }
        });
        
        return { matchedCount: 1, modifiedCount: 1 };
    } else {
        return { matchedCount: 0, modifiedCount: 0 };
    }
}

  async createUser(userData) {
    const result = await this.collections.Users.insertOne(userData);
    return { ...userData, _id: result.insertedId };
  }

  async getActiveEvents() {
    const now = new Date();
    return await this.collections.Events.find({
      StartDateTime: { $lte: now },
      EndDateTime: { $gte: now }
    }).toArray();
  }

  async getBattlePass(passId) {
    return await this.collections.BattlePasses.findOne({ PassID: passId });
  }

  async getSkinInfo(skinId) {
    return await this.collections.Skins.findOne({ SkinID: skinId });
  }

  async getMissionInfo(missionId) {
    return await this.collections.Missions.findOne({ Id: missionId });
  }

  async getPurchasableItem(itemId) {
    return await this.collections.PurchasableItems.findOne({ Name: itemId });
  }
}


const database = new Database();
database.connect().catch(err => {
  console.error('Database connection error:', err);
  process.exit(1);
});

// Limite de caracteres do nome digitado (antes era 12)
const MAX_USERNAME_LENGTH = 30000;

// ===== TUDO LIBERADO: skins, animações, pegadas e emotes =====
const ALL_SKINS = [...new Set((SharedData.Skins_v4 || []).map(x => x.SkinID).filter(Boolean))];
// Só entra o que o APK conhece: item de versão mais nova que Versions.Max quebra a tela Personalizar
const CLIENT_VERSION = (SharedData.Versions && SharedData.Versions.Max) || "0.64";
const fitsClient = (item) => skinVersionLte(item.Version || "0", CLIENT_VERSION);
const idsFor = (list) => [...new Set((list || []).filter(x => x && x.ID && fitsClient(x)).map(x => x.ID))];
const tooNew = (list) => new Set((list || []).filter(x => x && x.ID && !fitsClient(x)).map(x => x.ID));
const ALL_ANIMATIONS = idsFor(SharedData.Animations_v2);
const ALL_EMOTES = idsFor(SharedData.Emotes_v2);
const ALL_FOOTSTEPS = idsFor(SharedData.Footsteps_v2);
const NEW_ANIMATIONS = tooNew(SharedData.Animations_v2);
const NEW_EMOTES = tooNew(SharedData.Emotes_v2);
const NEW_FOOTSTEPS = tooNew(SharedData.Footsteps_v2);
NEW_EMOTES.add("emote_cry"); // não existe no catálogo

// Junta o que a conta já tem com tudo do catálogo; devolve null se já tem tudo
function mergeAllCosmetics(current, all) {
  const cur = Array.isArray(current) ? current : [];
  const set = new Set([...cur, ...all]);
  return set.size !== cur.length ? [...set] : null;
}

// ===== SKINS BLOQUEADAS: só SKIN1 e SKIN2 vêm de graça =====
const FREE_SKINS = ["SKIN1", "SKIN2"];

// ===== EPIC WHEEL (roleta paga com FICHAS = moeda "dust") =====
// Lista FIXA: 10 épicas + 5 lendárias + 4 especiais + 1 mítica = 20 fatias
// Chances (somam 100%):
//   4 especiais ...... 1,5% cada  (6%)
//   1 mítica ......... 0,5%
//   5 lendárias ...... 3% cada    (15%)
//   10 épicas ........ 7,85% cada (78,5%)
const EPIC_WHEEL_PRICE_FICHAS = 67;
const EPIC_WHEEL_SPECIALS = [
  "SKIN212", // Capt. Goldheart
  "SKIN214", // Dynamitron
  "SKIN213", // Inferno Dragon
  "SKIN215"  // Sei Taishogun
];
const EPIC_WHEEL_SPECIAL_CHANCE = 1.5;
const EPIC_WHEEL_MYTHIC = "SKIN587"; // Toxic Boxer
const EPIC_WHEEL_MYTHIC_CHANCE = 0.5;
const EPIC_WHEEL_LEGENDARY_CHANCE = 3;   // cada uma das 5
const EPIC_WHEEL_EPIC_COUNT = 10;
const EPIC_WHEEL_LEGENDARY_COUNT = 5;
const EPIC_WHEEL_DUPLICATE_FICHAS = 20;  // reembolso em fichas se cair skin repetida

// O jogo (cliente) só conhece skins até a versão dele (SharedData.Versions.Max, hoje 0.64).
// Skin mais nova que isso aparece como "Boxer Bone" na roleta, então fica fora.
function skinVersionTuple(v) {
  return String(v || "0").split(".").map(n => parseInt(n, 10) || 0);
}
function skinVersionLte(v, max) {
  const a = skinVersionTuple(v), b = skinVersionTuple(max);
  for (let i = 0; i < Math.max(a.length, b.length); i++) {
    const x = a[i] || 0, y = b[i] || 0;
    if (x !== y) return x < y;
  }
  return true;
}
const CLIENT_MAX_VERSION = (SharedData.Versions && SharedData.Versions.Max) || "0.64";

function skinClientVersion(skin) {
  return skin.Version || skin.MinVersion || skin.ClientVersion || skin.AddedVersion || "0";
}

// Número do SkinID (SKIN123 → 123). Número alto = skin nova que o APK não tem → Boxer Bone.
function skinIdNumber(id) {
  const m = /^SKIN(\d+)$/i.exec(String(id || ""));
  return m ? parseInt(m[1], 10) : 99999;
}
// Ajuste no .env se o APK for mais novo/antigo. 350 cobre bem builds ~0.50–0.64.
const CLIENT_MAX_SKIN_NUM = parseInt(process.env.CLIENT_MAX_SKIN_NUM || "350", 10);

// Skins que o CLIENTE conhece (evita Boxer Bone) SEM ficar só com Red Racer:
// 1) listas oficiais da loja/roleta
// 2) catálogo com SkinID <= CLIENT_MAX_SKIN_NUM (skins antigas do APK)
function getClientSafeSkinIds() {
  const safe = new Set(FREE_SKINS);
  const add = (id) => {
    if (typeof id === "string" && id.startsWith("SKIN")) safe.add(id);
  };

  for (const g of (SharedData.ShopDef?.Gachas || [])) {
    for (const id of (g.RotationItemList || [])) add(id);
    for (const id of (g.SpinVisualDropsList || [])) add(id);
    if (g.SkinReferenceID) add(g.SkinReferenceID);
  }
  for (const w of (SharedData.LuckySpinWheels || [])) {
    for (const id of (w.SpinVisualDropsList || [])) add(id);
  }
  for (const item of (SharedData.PurchasableItems || [])) {
    if (item && item.Name === "custom_epic_wheel") continue;
    for (const r of (item.rewards || item.Rewards || [])) {
      const t = String(r.type || r.Type || "").toUpperCase();
      if (t === "SKIN" || t === "COSMETIC") add(r.typeInfo || r.TypeInfo || r.CosmeticId);
    }
  }
  for (const id of EPIC_WHEEL_SPECIALS) add(id);

  // Skins "velhas" o suficiente pro APK — dá variedade na comum/rara
  for (const s of (SharedData.Skins_v4 || [])) {
    if (!s || !s.SkinID || s.Hidden) continue;
    if (skinIdNumber(s.SkinID) <= CLIENT_MAX_SKIN_NUM) add(s.SkinID);
  }
  return safe;
}

function pickSkinsByRarity(rarity, limit, reserved) {
  const safe = getClientSafeSkinIds();
  return [...new Set((SharedData.Skins_v4 || [])
    .filter(x => x && x.SkinID
      && String(x.Rarity).toUpperCase() === String(rarity).toUpperCase()
      && !reserved.has(x.SkinID)
      && !x.Hidden
      && safe.has(x.SkinID)
      && skinVersionLte(skinClientVersion(x), CLIENT_MAX_VERSION))
    .map(x => x.SkinID))]
    .slice(0, limit);
}

function buildEpicWheelRewards() {
  const reserved = new Set([...EPIC_WHEEL_SPECIALS, EPIC_WHEEL_MYTHIC, ...FREE_SKINS]);
  const epics = pickSkinsByRarity("EPIC", EPIC_WHEEL_EPIC_COUNT, reserved);
  const legendaries = pickSkinsByRarity("LEGENDARY", EPIC_WHEEL_LEGENDARY_COUNT, reserved);

  const used =
    EPIC_WHEEL_SPECIALS.length * EPIC_WHEEL_SPECIAL_CHANCE +
    EPIC_WHEEL_MYTHIC_CHANCE +
    legendaries.length * EPIC_WHEEL_LEGENDARY_CHANCE;
  const epicTotal = Math.max(0, 100 - used);
  const epicEach = epics.length ? epicTotal / epics.length : 0;

  const mk = (id, chance) => ({ min: 1, type: "SKIN", typeInfo: id, chance });
  const rewards = [
    ...EPIC_WHEEL_SPECIALS.map(id => mk(id, EPIC_WHEEL_SPECIAL_CHANCE)),
    mk(EPIC_WHEEL_MYTHIC, EPIC_WHEEL_MYTHIC_CHANCE),
    ...legendaries.map(id => mk(id, EPIC_WHEEL_LEGENDARY_CHANCE)),
    ...epics.map(id => mk(id, epicEach))
  ];
  console.log(`[EpicWheel] build: specials=${EPIC_WHEEL_SPECIALS.length} mythic=1 legs=${legendaries.length} epics=${epics.length} total=${rewards.length}`);
  return rewards;
}

// Cria a "Epic Wheel" do zero (remove qualquer versão antiga e recria):
//   1) item em PurchasableItems (Source "gacha") com preço e prêmios
//   2) vitrine em ShopDef.Gachas — RotationItemList = todas as skins da roleta (animação)
(function applyEpicWheel() {
  const ID = "custom_epic_wheel";
  const rewards = buildEpicWheelRewards();
  if (!rewards.length) {
    console.error("[EpicWheel] nenhum prêmio gerado — roleta NÃO foi registrada");
    return;
  }

  const items = SharedData.PurchasableItems || (SharedData.PurchasableItems = []);
  // remove qualquer item antigo da epic wheel
  for (let i = items.length - 1; i >= 0; i--) {
    if (items[i] && (items[i].Name === ID || items[i].Name === "EpicSpinWheel")) items.splice(i, 1);
  }
  items.push({
    Name: ID,
    Source: "gacha",
    analyticsPrices: [],
    prices: [{ currency: "dust", amount: EPIC_WHEEL_PRICE_FICHAS }],
    rewards
  });

  const shop = SharedData.ShopDef || (SharedData.ShopDef = {});
  const gachas = shop.Gachas || (shop.Gachas = []);
  for (let i = gachas.length - 1; i >= 0; i--) {
    if (gachas[i] && (gachas[i].Id === ID || gachas[i].PurchasableItem === ID)) gachas.splice(i, 1);
  }
  const base = gachas.find(g => g && g.Id === "custom_legendary_wheel") || {};
  // TODAS as skins da roleta na vitrine — cliente precisa delas pra animar
  const featured = rewards.map(r => r.typeInfo).filter(id => id && id !== "SKIN1");
  gachas.push({
    ...base,
    Id: ID,
    PurchasableItem: ID,
    StartDateTime: "2024-01-01T00:00:00Z",
    EndDateTime: "2099-12-31T23:59:59Z",
    Popup: false,
    BackgroundImage: "charBG_epic",
    Header: "EPIC_WHEEL_NAME",
    Description: "10 épicas, 5 lendárias, 4 especiais e 1 mítica. Custa 67 Fichas!",
    SkinReferenceID: EPIC_WHEEL_SPECIALS[0],
    RotationItemList: featured,
    Category: "SKINS",
    Priority: (Number(base.Priority) || 13) - 1
  });
  console.log(`[EpicWheel] registrada: ${rewards.length} fatias, ${EPIC_WHEEL_PRICE_FICHAS} fichas, featured=${featured.length}`);
})();

// ===== EMOTES ESPECIAIS BLOQUEADOS (raridade SPECIAL; animações/danças continuam liberadas) =====
const SPECIAL_EMOTE_IDS = new Set((SharedData.Emotes_v2 || [])
  .filter(e => e && e.ID && String(e.Rarity).toUpperCase() === "SPECIAL").map(e => e.ID));
const UNLOCKED_EMOTES = ALL_EMOTES.filter(id => !SPECIAL_EMOTE_IDS.has(id));

// ===== LISTA DE NOMES COLORIDOS (VIP) =====
// A lista vem do vip.json (editado pelo site vip_editor.html, que faz commit no GitHub).
// Se VIP_JSON_URL estiver no .env, o backend também recarrega a lista do GitHub a cada 60s,
// sem precisar reiniciar. Repo privado: coloque VIP_GITHUB_TOKEN e use a URL da API.
// Os nomes VIP saem sempre no formato cru do jogo: <#RGB>texto, sem </sup> e sem <color=white> no fim.
const vipFs = require("fs");
const vipPath = require("path");
const VIP_HEX = /^#[0-9a-f]{6}$/i;

function vipHexLerp(from, to, t) {
  const f = parseInt(from.slice(1), 16), o = parseInt(to.slice(1), 16);
  const ch = (shift) => {
    const a = (f >> shift) & 255, b = (o >> shift) & 255;
    return Math.round(a + (b - a) * t).toString(16).padStart(2, "0");
  };
  return ("#" + ch(16) + ch(8) + ch(0)).toUpperCase();
}

function vipStripTags(name) {
  return String(name || "")
    .replace(/<[^>]+>/g, "")
    .replace(/\[[^\]]+\]/g, "")
    .trim();
}

// #RRGGBB -> #RGB quando dá (ex.: #0000FF -> #00F), igual ao formato que o jogo já usa
function vipShortHex(c) {
  const m = /^#(.)\1(.)\2(.)\3$/.exec(c);
  return m ? "#" + m[1] + m[2] + m[3] : c;
}

// Monta o nome com as tags a partir de uma entrada do vip.json.
// Formato do jogo: <#RGB>texto, sem fechar </sup> e sem <color=white> no final.
function vipBuildName(entry) {
  let out = "";
  let supOn = false, itOn = false; // como não fecha, só abre <sup>/<i> uma vez
  for (const p of entry.parts || []) {
    const text = String(p.text == null ? "" : p.text).replace(/[<>]/g, "");
    if (!text) continue;
    const color = VIP_HEX.test(p.color || "") ? p.color.toUpperCase() : "#FFFFFF";
    const open = (p.italic && !itOn ? "<i>" : "") + (p.sup && !supOn ? "<sup>" : "");
    if (p.italic) itOn = true;
    if (p.sup) supOn = true;
    if (p.animated && process.env.VIP_ANIMATED !== "0" && VIP_HEX.test(p.gradientTo || "")) {
      // gradiente animado: <fast:RGB,RGB>texto (anima só em quem tem o APK com libfastgrad.so).
      // Para voltar ao degradê parado sem mexer no vip.json: VIP_ANIMATED=0 no .env
      out += `<fast:${vipShortHex(color).slice(1)},${vipShortHex(p.gradientTo.toUpperCase()).slice(1)}>` + open + text;
    } else if (VIP_HEX.test(p.gradientTo || "")) {
      const chars = Array.from(text);
      const last = Math.max(chars.length - 1, 1);
      let seg = "";
      chars.forEach((c, i) => { seg += `<${vipShortHex(vipHexLerp(color, p.gradientTo, i / last))}>${c}`; });
      out += open + seg;
    } else {
      out += `<${vipShortHex(color)}>` + open + text;
    }
  }
  return out;
}

let VIP_NAMES = new Map();
// texto visível do nome já montado -> entrada (reconhece contas que já estão coloridas)
let VIP_BY_CLEAN = new Map();
// Nomes VIP que NÃO recebem </sup> nem <color=white> automaticamente no final
let VIP_NO_SUFFIX = new Set();

function vipLoadData(data) {
  const map = new Map();
  const byClean = new Map();
  const noSuffix = new Set();
  for (const entry of (data && data.vips) || []) {
    for (const n of entry.names || []) {
      const key = vipStripTags(n).toLowerCase();
      if (!key) continue;
      map.set(key, () => vipBuildName(entry));
      byClean.set(vipStripTags(vipBuildName(entry)).toLowerCase(), () => vipBuildName(entry));
      noSuffix.add(key); // nunca acrescenta </sup> nem <color=white> no fim
    }
  }
  VIP_NAMES = map;
  VIP_BY_CLEAN = byClean;
  VIP_NO_SUFFIX = noSuffix;
  return map.size;
}

function vipLoadLocal() {
  try {
    const raw = vipFs.readFileSync(vipPath.join(__dirname, "vip.json"), "utf8");
    return vipLoadData(JSON.parse(raw));
  } catch (e) {
    console.error("[VIP] não consegui ler o vip.json local:", e.message);
    return 0;
  }
}

async function vipRefreshRemote() {
  const url = process.env.VIP_JSON_URL;
  if (!url) return;
  try {
    const headers = { Accept: "application/vnd.github.raw+json", "Cache-Control": "no-cache" };
    if (process.env.VIP_GITHUB_TOKEN) headers.Authorization = "Bearer " + process.env.VIP_GITHUB_TOKEN;
    const r = await axios.get(url, { headers, timeout: 8000, responseType: "json", transformResponse: (d) => (typeof d === "string" ? JSON.parse(d) : d) });
    if (r.data && Array.isArray(r.data.vips)) vipLoadData(r.data);
  } catch (e) {
    console.error("[VIP] falha ao atualizar do GitHub:", e.message);
  }
}

vipLoadLocal();
if (process.env.VIP_JSON_URL) {
  vipRefreshRemote();
  setInterval(vipRefreshRemote, 60 * 1000).unref();
}

function applyVipStyle(name) {
  const build = VIP_NAMES.get(vipStripTags(name).toLowerCase());
  return build ? build() : null;
}

// Usado no login: reconhece também o nome que já está colorido na conta (ex.: "Mts_tsola[W]PRO"),
// assim uma mudança de cor no vip.json chega nas contas que já estavam coloridas.
function applyVipStyleLogin(name) {
  const k = vipStripTags(name).toLowerCase();
  const build = VIP_NAMES.get(k) || VIP_BY_CLEAN.get(k);
  return build ? build() : null;
}

// Usado no login quando o nome NÃO está mais na lista: se a conta ficou com cor/itálico de um VIP
// removido, devolve o nome simples (texto + <color=white>). Nomes normais (só <color=white>) não mudam.
// Para desligar: VIP_CLEAN_REMOVED=0 no .env.
function vipPlainNameIfStale(username) {
  if (process.env.VIP_CLEAN_REMOVED === "0") return null;
  const s = String(username || "");
  const colored = /<#(?!f{3}>|f{6}>)[0-9a-f]{3,8}>|<color=#(?!f{3}>|f{6}>)[0-9a-f]{3,8}>|<i>|<fast:/i.test(s);
  if (!colored) return null;
  const clean = (t) => t.replace(/<[^>]+>/g, "").replace(/\[[^\]]*\]/g, "").trim();
  let base = clean(s.split(/<sup>/i)[0]);
  if (!base) base = clean(s);
  return base ? base + "<color=white>" : null;
}

class UserModel {
  static async create(ip, deviceId, platformData = {}) {
  const now = new Date();
  let userId;
  do { userId = crypto.randomInt(1, 2000000000); }
  while (await database.getUserByQuery({ id: userId }));
  // Nome padrão: faster_player (branco) + # e 3 números aleatórios (000 a 999)
  let randomTag, username;
  let tries = 0;
  do {
    // depois de muitas colisões passa a usar mais dígitos
    randomTag = String(crypto.randomInt(0, tries < 20 ? 1000 : 1000000)).padStart(3, "0");
    username = `<color=white>faster_player#${randomTag}`;
    tries++;
  } while (await database.getUserByQuery({ username }));
  
  let ipCountry = 'US';
  let ipRegion = 'NA';
  
  try {
    const response = await axios.get(`https://ipapi.co/${ip}/json/`);
    if (response.data && response.data.country_code) {
      ipCountry = response.data.country_code;
      ipRegion = response.data.continent_code || 'NA';
    }
  } catch (error) {
    console.error('Erro ao detectar localização do IP:', error);
    ipCountry = 'US';
    ipRegion = 'NA';
  }

  const user = {
    id: userId,
    deviceId,
    stumbleId: CryptoUtils.GenerateId().toUpperCase(),
    username,
    country: ipCountry,
    region: ipRegion,
    token: CryptoUtils.SessionToken(),
    version: platformData.Version || "0.1",
    ip,
    creationDate: now,
    last: now,
    lastLogin: now,
    newsVersion: 0,
    skillRating: 0,
    experience: 0,
    crowns: 0,
    hiddenRating: 0,
    isBanned: false,
    inventory: [{
      userId,
      itemId: 803,
      itemType: "DUPLICATE_BANK",
      item: "CONFIG_VERSION",
      amount: 3
    }],
    skins: [...FREE_SKINS],
    emotes: [...new Set(["emote_hi", "emote_gg", "emote_haha", "emote_happy", ...UNLOCKED_EMOTES])],
    animations: [...new Set(["animation1", ...ALL_ANIMATIONS])],
    footsteps: [...new Set(["footsteps_smoke", ...ALL_FOOTSTEPS])],
    friends: [],
    sentFriendRequests: [],
    receivedFriendRequests: [],
    hasBattlePass: false,
    passTokens: 0,
    freePassRewards: [],
    premiumPassRewards: [],
    balances: [
      { name: "coins", amount: 101, secondsSince: 0, secondsPerUnit: 0, maxAmount: 0, lastGiven: now },
      { name: "remove_ads", amount: 0, secondsSince: 0, secondsPerUnit: 0, maxAmount: 2, lastGiven: now },
      { name: "video", amount: 50, secondsSince: 0, secondsPerUnit: 0, maxAmount: 5000, lastGiven: now },
      { name: "gems", amount: 100000, secondsSince: 0, secondsPerUnit: 0, maxAmount: 0, lastGiven: now },
      { name: "video_gems", amount: 10, secondsSince: 0, secondsPerUnit: 5400, maxAmount: 10, lastGiven: now },
      { name: "video_coins", amount: 8, secondsSince: 0, secondsPerUnit: 10800, maxAmount: 8, lastGiven: now },
      { name: "special_video", amount: 3, secondsSince: 0, secondsPerUnit: 28800, maxAmount: 3, lastGiven: now },
      { name: "skin_charge", amount: 0, secondsSince: 0, secondsPerUnit: 0, maxAmount: 5, lastGiven: now },
      { name: "skin_purchase", amount: 7, secondsSince: 0, secondsPerUnit: 86400, maxAmount: 7, lastGiven: now },
      { name: "gem_charge", amount: 0, secondsSince: 0, secondsPerUnit: 0, maxAmount: 3, lastGiven: now },
      { name: "gem_purchase", amount: 1, secondsSince: 0, secondsPerUnit: 86400, maxAmount: 1, lastGiven: now },
      { name: "dust", amount: 0, secondsSince: 0, secondsPerUnit: 0, maxAmount: 0, lastGiven: now },
      { name: "default_free_spins", amount: 1, secondsSince: 0, secondsPerUnit: 0, maxAmount: 1, lastGiven: new Date(Date.now() - 86400000) },
      { name: "default_free_ad_spins", amount: 16, secondsSince: 0, secondsPerUnit: 0, maxAmount: 16, lastGiven: new Date(Date.now() - 86400000) },
      { name: "remove_interstitial_ads", amount: 0, secondsSince: 0, secondsPerUnit: 0, maxAmount: 2, lastGiven: now },
      { name: "end_of_match", amount: 0, secondsSince: 0, secondsPerUnit: 0, maxAmount: 1, lastGiven: now },
      { name: "end_of_match_event", amount: 0, secondsSince: 0, secondsPerUnit: 0, maxAmount: 1, lastGiven: now },
      { name: "tournament_ticket_rare", amount: 0, secondsSince: 0, secondsPerUnit: 0, maxAmount: 0, lastGiven: now },
      { name: "tournament_ticket_legendary", amount: 0, secondsSince: 0, secondsPerUnit: 0, maxAmount: 0, lastGiven: now },
      { name: "video_coins_02", amount: 5, secondsSince: 0, secondsPerUnit: 28800, maxAmount: 5, lastGiven: now },
      { name: "aes", amount: 0, secondsSince: 0, secondsPerUnit: 0, maxAmount: 0, lastGiven: now },
      { name: "aec", amount: 0, secondsSince: 0, secondsPerUnit: 0, maxAmount: 0, lastGiven: now },
      { name: "ranked_friend_boost", amount: 3, secondsSince: 0, secondsPerUnit: 86400, maxAmount: 3, lastGiven: now },
      { name: "stumble_coins", amount: 0, secondsSince: 0, secondsPerUnit: 0, maxAmount: 0, lastGiven: now },
      { name: "dust_backup", amount: 0, secondsSince: 0, secondsPerUnit: 0, maxAmount: 0, lastGiven: now }
    ],
    Rewards: [],
    availableNewsVersion: 0,
    latestNewsIdBackend: 11698,
    battlePass: {
      freePassRewards: [],
      premiumPassRewards: [],
      passTokens: 0,
      hasPurchased: false,
      passID: 72,
      secondsToEnd: 904064,
      experience: 0,
      slotsClaimed: [],
      hasUsedDiscount: false,
      xpBooster: 0,
      coins: 0,
      hasUsedBonusDiscount: false,
      passDateId: 0
    },
    secondsSinceCreated: 0,
    age: 0,
    kidFriendlyMode: 0,
    termsOfServiceVersion: 0,
    xpRoad: {
      userId,
      xpRoadId: 0,
      lastClaimedLevel: 1,
      isVeteran: true,
      claimedRewardsIds: [],
      hasBeenEnabled: true,
      currentLevelCap: 70,
      isOnboarding: false,
      onboardingFeaturesUnlocked: []
    },
    userFlags: {
      hasUsedFreeNameChange: false,
      hasCoinConversionPopupShown: false,
      hasCoinConversionCompleted: false
    },
    offerSequenceState: [],
    userProfile: {
      userId,
      userName: username,
      country: ipCountry,
      trophies: 0,
      crowns: 0,
      experience: 0,
      hiddenRating: 0,
      isOnline: true,
      lastSeenDate: now.toISOString(),
      skin: "SKIN1",
      nativePlatformName: "android",
      ranked: {
        currentSeasonId: "LIVE_RANKED_SEASON_12",
        currentRankId: 0,
        currentTierIndex: 0
      },
      flags: 0
    },
    featureFlags: [
      'ActionEmotes',
      'ActionEmotesCustomPartyVisibility',
      'AssignInitialPhotonRegionBasedOnPing',
      'AutomatedShardSources',
      'AvailableCosmetics',
      'BattlePassActivationButton',
      'BattlePassOffer',
      'BattlePassPremiumPopupImprovement',
      'BattlePassSkipButtonOnSections',
      'BattlePassTheme',
      'BattlePassV2',
      'Consensus',
      'ConsoleFreeSpin',
      'CreatorCodes',
      'CreatorsQR',
      'CustomizeEmotesOnCustomPartyLobby',
      'CustomParty',
      'DeltaSharedConfig',
      'DiscoverabilityEvents',
      'DynamicContainer',
      'EndOfMatchRewardedVideo',
      'Events',
      'FriendsList',
      'GameplayAds',
      'GamePlayInGameNotifications',
      'GlobalLTCMetaEvent',
      'GraphicsQualitySettings',
      'HelpshiftConversation',
      'InAppMessageGifting',
      'LateJoinResyncSystem',
      'Leaderboards',
      'LocalNotifications',
      'LootBoxes',
      'MainMenuRevamp',
      'MatchmakingFilter',
      'MemoryFixesSections',
      'MergeParties',
      'NewMatchmaking',
      'Offerwall',
      'OldPurchaserImplementation',
      'OneStopShop',
      'OneStopShop3dAnimations',
      'OneStopShop3dSkins',
      'OneStopShop3dTaunts',
      'PluginFactory',
      'ProjectVerano',
      'Pusher',
      'QuantumSystemManagement',
      'Ranked',
      'RankedPlayWithFriends',
      'RemoteLocalizations',
      'RoomManagement',
      'RoomManagementConsole',
      'ScopelyAccount',
      'ScopelyAccountApple',
      'SequentialOffers',
      'Shards',
      'ShardsDuplicateBank',
      'ShopOfferCentering',
      'ShopOfferPurchaseLimitIndicator',
      'SimulationGamePayload',
      'SpecialEmoteFilter',
      'StartupNewFlow',
      'StaticBundles',
      'SteamInventory',
      'TransferAppleIdAuthorization',
      'TournamentsX',
      'TournamentsXMeta',
      'UsePhotonTicketsEvents',
      'UsePhotonTicketsTournamentsX',
      'UserConfiguration',
      'UserTimeRecords',
      'WebGLRealMoneyOffers',
      'XpRoad'
    ],
    googleId: platformData.googleId || '',
    facebookId: platformData.facebookId || '',
    appleId: platformData.appleId || '',
    scopelyId: platformData.scopelyId || '',
    steamTicket: platformData.steamTicket || '',
    equippedCosmetics: {
      skin: 'SKIN1',
      color: 'COLOR1',
      animation: 'animation1',
      footsteps: 'footsteps_smoke',
      emote1: 'emote_happy',
      emote2: 'emote_hi',
      emote3: 'emote_gg',
      emote4: 'emote_haha',
      actionEmote1: 1,
      actionEmote2: 2,
      actionEmote3: 3,
      actionEmote4: 4
    },
    tournamentSeasons: [
      {
        seasonId: 67,
        xp: 0,
        claimedAwards: []
      }
    ]
  };

  return await database.createUser(user);
}
 

  static async findByDeviceId(deviceId) {
    return await database.getUserByQuery({ deviceId });
  }

  static async findByStumbleId(stumbleId) {
    return await database.getUserByQuery({ stumbleId });
  }

  static async findById(id) {
    return await database.getUserByQuery({ id: parseInt(id) });
  }

  static async update(stumbleId, updates) {
    return await database.updateUser({ stumbleId }, updates);
  }

  static async addBalance(deviceId, currency, amount) {
    return await database.incrementUserBalance({ deviceId }, currency, amount);
  }

  static async removeBalance(deviceId, currency, amount) {
    return await database.incrementUserBalance({ deviceId }, currency, -amount);
  }

  static async addSkin(stumbleId, skinId) {
    return await database.addToUserArray({ stumbleId }, 'skins', skinId);
  }

  static async addActionEmote(stumbleId, emoteId) {
    return await database.addToUserArray({ stumbleId }, 'actionEmotes', emoteId);
  }

  static async setEquippedCosmetic(stumbleId, cosmeticType, cosmeticId) {
    const user = await this.findByStumbleId(stumbleId);
    if (!user) throw new Error("User not found");

    const updatedCosmetics = { ...user.equippedCosmetics, [cosmeticType]: cosmeticId };
    return await this.update(stumbleId, { equippedCosmetics: updatedCosmetics });
  }

  static async claimBattlePassSlot(deviceId, slotKey) {
    const user = await this.findByDeviceId(deviceId);
    if (user.battlePass.slotsClaimed.includes(slotKey)) {
      throw new Error("Slot already claimed");
    }

    await database.collections.Users.updateOne(
      { deviceId },
      { $push: { 'battlePass.slotsClaimed': slotKey } }
    );
    return await this.findByDeviceId(deviceId);
  }

  static async addBattlePassExperience(deviceId, xpToAdd) {
    const user = await this.findByDeviceId(deviceId);
    const newXP = (user.battlePass.experience || 0) + xpToAdd;

    await database.collections.Users.updateOne(
      { deviceId },
      { $set: { 'battlePass.experience': newXP } }
    );

    return await this.findByDeviceId(deviceId);
  }

  static async GetHighscore(type, country, start = 0, count = 50) {
    const filter = {};
    const projection = { username: 1, country: 1, _id: 0 };
    let sortField;
    let valueField;

    if (type === "crowns") {
      filter.crowns = { $gt: 0 };
      projection.crowns = 1;
      sortField = "crowns";
      valueField = "Crowns";
    } else if (type === "rank") {
      filter.skillRating = { $gt: 0 };
      projection.skillRating = 1;
      sortField = "skillRating";
      valueField = "SkillRating";
    }

    if (country && !["", "global"].includes(String(country).toLowerCase())) {
      filter.country = country;
    }

    const users = await database.collections.Users
      .find(filter)
      .sort({ [sortField]: -1 })
      .project(projection)
      .skip(parseInt(start))
      .limit(parseInt(count))
      .toArray();


    const scores = users.map(user => {
      const value = type === "crowns" ? user.crowns : user.skillRating;
      return {
        User: {
          Username: user.username,
          Country: user.country || "Unknown",
          [valueField]: value
        }
      };
    });

    return { scores };
  }

  static async getBalanceAmount(user, currency) {
    const balance = user.balances.find(b => b.name === currency);
    return balance ? balance.amount : 0;
  }

  static async getLevel(xp) {
    return Math.floor((xp + 1032700) / 30000) - 9;
  }
}



  async function authenticate(req, res, next) {
  try {
    const authHeader = req.headers.authorization;
    req.user = null;

    if (req.path == "/user/login" || req.path == "/onlinecheck" || req.path.startsWith("/shared/") || req.path == "/user/config" || req.path == "/photon/get" || req.path == "/photon/auth") {
      return next();
    }
   
     if (!authHeader)
    {
      return res.status(401).json("naocara");
    } 
 
    let authData = {};
    try {
      authData = JSON.parse(authHeader);
      if (authData && authData.Encrypted) {
        const decrypted = CryptoUtils.Decrypt(authData.Encrypted);
        authData = JSON.parse(decrypted);
      }
    } catch (e) { 
      try {
        const decrypted = CryptoUtils.Decrypt(authHeader);
        authData = JSON.parse(decrypted);
      } catch (err) {
        Console.error("Auth", "Error parsing authorization header:", e);
        return res.status(401).json("UNAUTHORIZED");
      }
    }

    const deviceId = String(authData?.DeviceId || "");
    const stumbleId = String(authData?.StumbleId || "");
    if (!deviceId && !stumbleId) return res.status(401).json("UNAUTHORIZED");
    const token = authData.Token || "";
    const hash = authData.Hash || "";
    const username = authData.Username || "";
    const id = authData.Id || "";


    const expectedHash = CryptoUtils.CreateRegularHash(
      username,
      id,
      deviceId,
      token,
      stumbleId,
      req.path,
      JSON.stringify(req.body)
    );

     /* if (hash !== expectedHash) {
      console.log("hash errada hahaha q otaro " + expectedHash);
      return res.status(401).json("UNAUTHORIZED");
     } */

    let user = stumbleId 
      ? await UserModel.findByStumbleId(stumbleId)
      : await UserModel.findByDeviceId(deviceId);

     if (!user) {
      Console.log("Auth", `User not found: DeviceId=${deviceId}, StumbleId=${stumbleId}`);
      return res.status(404).json("usuario nao encontrado");
    }

    if (user.isBanned)
    {
        return res.status(403).json("BANNED");
    }

    req.user = user;

    Console.log("Auth", `Authenticated user: ${user.username}`);
    next();
  } catch (err) {
    Console.error("Auth", "Error:", err);
    res.status(401).json("UNAUTHORIZED");
  }
}



async function generatePhotonJwt(user) {
  const payload = {
    stumbleId: user.stumbleId,
    deviceId: user.deviceId,
    username: user.username
  };

  const secret = process.env.Salt;
  const options = { expiresIn: '30d', issuer: 'JWTPhoton' };

  return new Promise((resolve, reject) => {
    jwt.sign(payload, secret, options, (err, token) => {
      if (err) reject(err);
      else resolve(token);
    });
  });
}



async function VerifyPhoton(req, res) {
  try {
    const jwtRegex = /^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/;
    const candidates = [];
    const add = (v) => {
      if (typeof v !== "string") return;
      let t = v.trim();
      if (/^bearer\s+/i.test(t)) t = t.replace(/^bearer\s+/i, "");
      if (jwtRegex.test(t)) candidates.push(t);
    };
    const scan = (obj) => {
      if (!obj) return;
      if (typeof obj === "string") { add(obj); return; }
      if (typeof obj === "object") for (const k of Object.keys(obj)) scan(obj[k]);
    };

    add(req.headers.authorization);
    scan(req.query);
    scan(req.body);

    if (candidates.length === 0) {
      Console.log("VerifyPhoton", "Nenhum token JWT recebido do Photon. query=" + JSON.stringify(req.query));
      return res.json({ ResultCode: 3, Message: "Token missing" });
    }

    const secret = process.env.Salt;
    let decoded = null;
    for (const t of candidates) {
      try {
        decoded = jwt.verify(t, secret);
        break;
      } catch (e) { }
    }

    if (!decoded) {
      Console.log("VerifyPhoton", "Token JWT invalido");
      return res.json({ ResultCode: 3, Message: "Invalid token" });
    }

    const user = decoded.stumbleId
      ? await UserModel.findByStumbleId(decoded.stumbleId)
      : await UserModel.findByDeviceId(decoded.deviceId);

    if (!user) {
      return res.json({ ResultCode: 2, Message: "User not found" });
    }
    if (user.isBanned) {
      return res.json({ ResultCode: 2, Message: "Banned" });
    }

    return res.json({ ResultCode: 1, UserId: String(user.stumbleId) });
  } catch (err) {
    Console.error("VerifyPhoton", "Error:", err);
    return res.json({ ResultCode: 0, Message: "Internal server error" });
  }
}



class UserController {
  static loginAttempts = new Map();
  static bannedIPs = new Map();
  static bannedDevices = new Map();


static async login(req, res) {
    try {
      const { DeviceId, StumbleId, Version } = req.body;
      // só texto: objeto tipo {"$ne":null} logava na conta de outra pessoa
      if (typeof DeviceId !== 'string' || (StumbleId && typeof StumbleId !== 'string')) return res.status(400).json({ error: 'invalid id' });
      if (!DeviceId) return res.status(400).json({ error: 'deviceid required' });

      const clientIp = req.headers["x-forwarded-for"]?.split(",")[0]?.trim()
        || req.headers["x-real-ip"]
        || req.socket?.remoteAddress
        || req.ip
        || "unknown";
      
      if (UserController.bannedIPs.has(clientIp)) {
        const banInfo = UserController.bannedIPs.get(clientIp);
        if (Date.now() < banInfo.until) {
          return res.status(429).json({ error: 'a' });
        }
        UserController.bannedIPs.delete(clientIp);
      }

      if (UserController.bannedDevices.has(DeviceId)) {
        const banInfo = UserController.bannedDevices.get(DeviceId);
        if (Date.now() < banInfo.until) {
          return res.status(429).json({ error: 'a' });
        }
        UserController.bannedDevices.delete(DeviceId);
      }

      let user = StumbleId ? await UserModel.findByStumbleId(StumbleId) : null;
      if (!user) user = await UserModel.findByDeviceId(DeviceId);

      if (!user) {
        const now = Date.now();
        const attempts = UserController.loginAttempts.get(clientIp) || { count: 0, lastAttempt: now, deviceAttempts: {} };
        
        if (now - attempts.lastAttempt > 60000) {
          attempts.count = 0;
          attempts.deviceAttempts = {};
        }
        
        attempts.count++;
        attempts.lastAttempt = now;
        
        if (!attempts.deviceAttempts[DeviceId]) {
          attempts.deviceAttempts[DeviceId] = 1;
        } else {
          attempts.deviceAttempts[DeviceId]++;
        }
        
        UserController.loginAttempts.set(clientIp, attempts);
        
        if (attempts.count > 5 || attempts.deviceAttempts[DeviceId] > 3) {
          UserController.bannedIPs.set(clientIp, {
            until: now + 15 * 60 * 1000,
            bannedAt: now
          });
          
          UserController.bannedDevices.set(DeviceId, {
            until: now + 15 * 60 * 1000,
            bannedAt: now
          });
          
          return res.status(429).json({ error: 'a' });
        }
        
        user = await UserModel.create(clientIp, DeviceId, { Version });
      } else {
        if (user.isBanned) return res.status(403).json("BANNED");
        
        UserController.loginAttempts.delete(clientIp);
        
        user = await UserModel.update(user.stumbleId, {
          lastLogin: new Date(),
          version: Version
        });

        // Nome colorido (lista VIP): aplica no login se o nome da conta estiver na lista
        try {
          const vipName = applyVipStyleLogin(user.username);
          if (vipName && vipName !== user.username) {
            user = await UserModel.update(user.stumbleId, {
              username: vipName,
              "userProfile.userName": vipName,
              usernameLower: vipStripTags(vipName).toLowerCase()
            });
          } else if (!vipName) {
            // saiu da lista VIP: tira a cor da conta
            const plain = vipPlainNameIfStale(user.username);
            if (plain && plain !== user.username) {
              const before = user.username;
              user = await UserModel.update(user.stumbleId, {
                username: plain,
                "userProfile.userName": plain,
                usernameLower: vipStripTags(plain).toLowerCase()
              });
              console.log(`[VIP] ${before} saiu da lista, nome voltou para ${plain}`);
            }
          }
        } catch (vipErr) {
          // nome já em uso por outra conta: mantém o nome atual
        }

        // Tudo liberado: skins, animações, pegadas e emotes para contas existentes
        try {
          const grant = {};
          // Skins bloqueadas: uma única vez por conta, volta só para SKIN1 e SKIN2
          if (!user.skinsLockedV1) {
            grant.skins = [...FREE_SKINS];
            grant.skinsLockedV1 = true;
            const eq = user.equippedCosmetics && user.equippedCosmetics.skin;
            if (eq && !FREE_SKINS.includes(eq)) {
              grant["equippedCosmetics.skin"] = "SKIN1";
              grant["userProfile.skin"] = "SKIN1";
            }
          }
          const an = mergeAllCosmetics(user.animations, ALL_ANIMATIONS); if (an) grant.animations = an;
          // Emotes especiais bloqueados: uma única vez por conta, tira os SPECIAL que foram liberados antes
          let emotesNow = user.emotes;
          if (!user.specialEmotesLockedV1) {
            emotesNow = (user.emotes || []).filter(id => !SPECIAL_EMOTE_IDS.has(id));
            grant.emotes = emotesNow;
            grant.specialEmotesLockedV1 = true;
          }
          const em = mergeAllCosmetics(emotesNow, UNLOCKED_EMOTES); if (em) grant.emotes = em;
          const fs = mergeAllCosmetics(user.footsteps, ALL_FOOTSTEPS); if (fs) grant.footsteps = fs;
          // tira das contas o que o APK não tem (já foi distribuído antes)
          for (const [field, bad] of [["animations", NEW_ANIMATIONS], ["emotes", NEW_EMOTES], ["footsteps", NEW_FOOTSTEPS]]) {
            const current = grant[field] || user[field] || [];
            const clean = current.filter(id => !bad.has(id));
            if (clean.length !== current.length) grant[field] = clean;
          }
          const equipped = user.equippedCosmetics || {};
          for (const [slot, bad, fallback] of [
            ["animation", NEW_ANIMATIONS, "animation1"],
            ["footsteps", NEW_FOOTSTEPS, "footsteps_smoke"],
            ["emote1", NEW_EMOTES, "emote_happy"],
            ["emote2", NEW_EMOTES, "emote_hi"],
            ["emote3", NEW_EMOTES, "emote_gg"],
            ["emote4", NEW_EMOTES, "emote_haha"]
          ]) {
            if (bad.has(equipped[slot])) grant[`equippedCosmetics.${slot}`] = fallback;
          }
          if (Object.keys(grant).length) user = await UserModel.update(user.stumbleId, grant);
        } catch (cosErr) {
          console.error("Erro ao liberar cosmeticos:", cosErr);
        }

        // 100000 gemas para contas existentes (uma vez só por conta)
        try {
          if (!user.gems100kGranted) {
            const balances = Array.isArray(user.balances) ? user.balances.map(b => ({ ...b })) : [];
            const gemsBalance = balances.find(b => b.name === "gems");
            if (gemsBalance) {
              if ((gemsBalance.amount || 0) < 100000) gemsBalance.amount = 100000;
            } else {
              balances.push({ name: "gems", amount: 100000, secondsSince: 0, secondsPerUnit: 0, maxAmount: 0, lastGiven: new Date() });
            }
            user = await UserModel.update(user.stumbleId, { balances, gems100kGranted: true });
          }
        } catch (gemErr) {
          console.error("Erro ao dar gemas:", gemErr);
        }
      }

      const token = CryptoUtils.SessionToken();
      const photonJwt = await generatePhotonJwt(user);

      user = await UserModel.update(user.stumbleId, { token, photonJwt });

      const featureFlags = [
        'ActionEmotes',
        'ActionEmotesCustomPartyVisibility',
        'AssignInitialPhotonRegionBasedOnPing',
        'AutomatedShardSources',
        'AvailableCosmetics',
        'BattlePassActivationButton',
        'BattlePassOffer',
        'BattlePassPremiumPopupImprovement',
        'BattlePassSkipButtonOnSections',
        'BattlePassTheme',
        'BattlePassV2',
        'Consensus',
        'ConsoleFreeSpin',
        'CreatorCodes',
        'CreatorsQR',
        'CustomizeEmotesOnCustomPartyLobby',
        'CustomParty',
        'DeltaSharedConfig',
        'DiscoverabilityEvents',
        'DynamicContainer',
        'EndOfMatchRewardedVideo',
        'Events',
        'FriendsList',
        'GameplayAds',
        'GamePlayInGameNotifications',
        'GlobalLTCMetaEvent',
        'GraphicsQualitySettings',
        'HelpshiftConversation',
        'InAppMessageGifting',
        'LateJoinResyncSystem',
        'Leaderboards',
        'LocalNotifications',
        'LootBoxes',
        'MainMenuRevamp',
        'MatchmakingFilter',
        'MemoryFixesSections',
        'MergeParties',
        'NewMatchmaking',
        'Offerwall',
        'OldPurchaserImplementation',
        'OneStopShop',
        'OneStopShop3dAnimations',
        'OneStopShop3dSkins',
        'OneStopShop3dTaunts',
        'PluginFactory',
        'ProjectVerano',
        'Pusher',
        'QuantumSystemManagement',
        'Ranked',
        'RankedPlayWithFriends',
        'RemoteLocalizations',
        'RoomManagement',
        'RoomManagementConsole',
        'ScopelyAccount',
        'ScopelyAccountApple',
        'SequentialOffers',
        'Shards',
        'ShardsDuplicateBank',
        'ShopOfferCentering',
        'ShopOfferPurchaseLimitIndicator',
        'SimulationGamePayload',
        'SpecialEmoteFilter',
        'StartupNewFlow',
        'StaticBundles',
        'SteamInventory',
        'TransferAppleIdAuthorization',
        'TournamentsX',
        'TournamentsXMeta',
        'UsePhotonTicketsEvents',
        'UsePhotonTicketsTournamentsX',
        'UserConfiguration',
        'UserTimeRecords',
        'WebGLRealMoneyOffers',
        'XpRoad'
      ]
      Console.log("Login", "User Logged: " + user.username);
      return res.status(200).json({
        User: user,
        PhotonJwt: photonJwt,
        featureFlags: featureFlags
      });

    } catch (err) {
      Console.error('Login', 'Error:', err);
      return res.status(500).json({ error: 'internal server error' });
    }
  }

  static async getConfig(req, res) {
    try {
      const config = {
        _SharedVersion: 2,
        Versions: {
          AndroidLastVersionAvailable: Number(CLIENT_MAX_VERSION)
        },
        BattlePassRotation: SharedData.BattlePassRotation || [],
        BattlePassesV3: SharedData.BattlePasses || [],
        RoundLevels_v2: SharedData.RoundLevels_v2 || [],
        Skins_v4: SharedData.Skins_v4 || [],
        MissionObjectives: SharedData.MissionObjectives || [],
        PurchasableItems: SharedData.PurchasableItems || [],
        GameEvents: SharedData.GameEvents || [],
        Animations: SharedData.Animations || [],
        Animations_v2: SharedData.Animations_v2 || [],
        Emotes_v2: SharedData.Emotes_v2 || [],
        Footsteps_v2: SharedData.Footsteps_v2 || [],
        AdSettings: SharedData.AdSettings || {},
        AnalyticsSettings: SharedData.AnalyticsSettings || {},
        BackendUrl: SharedData.BackendUrl || "",
        BattlePass: SharedData.BattlePass || {},
        ActionEmotes: SharedData.ActionEmotes || {},
        RankedPlaySettings: SharedData.RankedPlaySettings || {}
      };

      res.json(config);
    } catch (err) {
      Console.error('Config', 'Error:', err);
      res.status(500).json({ message: 'Internal server error' });
    }
  }
   
    static async updateUsername(req, res) {
    try {
      const { Username } = req.body;
      const { user } = req;

      if (!user) return res.status(401).json({ message: "unauthorized" });

      const rawInput = (Username || "").toString();
      if (!rawInput || rawInput.trim().length === 0) {
        return res.status(409).json({ message: "nome non disponibile" });
      }

      let newNameRaw = rawInput.trim().replace(/\s{2,}/g, " ");
      if (newNameRaw.length < 3 || newNameRaw.length > MAX_USERNAME_LENGTH) {
        return res.status(401).json({ message: `so pode ter de 3 a ${MAX_USERNAME_LENGTH} carater` });
      }

      if (/[<>{}\[\]()"'\`~#$%^&*=+\\\/|:;,?!]/.test(newNameRaw)) {
        return res.status(403).json({ message: "caracteres invalidos" });
      }

      const oldName = (user.username || "").toString();

      // Se o nome atual é o padrão gerado (faster_player#000), usa o nome limpo
      const isDefaultName = /^(?:<color=white>)?faster_player#\d{3}(?:<color=white>)?$/.test(oldName)
        || /^\.gg\/stumblefast<sup>#\d+<\/sup>$/.test(oldName);
      if (isDefaultName) {
        const vipName = applyVipStyle(newNameRaw);
        const finalUsername = vipName || newNameRaw;
        const usernameLower = vipName ? vipStripTags(vipName).toLowerCase() : finalUsername.toLowerCase();
        const existingUser = await database.getUserByQuery({
          usernameLower,
          stumbleId: { $ne: user.stumbleId }
        });
        if (existingUser) {
          return res.status(409).json({ message: "ja existe um usuario com este nome ai pae" });
        }
        try {
          const updatedUser = await UserModel.update(user.stumbleId, {
            username: finalUsername,
            "userProfile.userName": finalUsername,
            usernameLower
          });
          console.log(`${oldName} mudou o nome para ${finalUsername}`);
          return res.status(200).json({ User: updatedUser });
        } catch (updateError) {
          if (updateError.code === 11000) {
            return res.status(409).json({ message: "nome ja esta em uso" });
          }
          throw updateError;
        }
      }

      // Ao trocar de nome o estilo antigo (cores, tags, sufixos) é descartado.
      // Só os nomes da lista VIP ficam coloridos.
      const vipStyled = applyVipStyle(newNameRaw);
      let finalUsername = vipStyled || newNameRaw;

      const keepRawEnd = !!vipStyled && VIP_NO_SUFFIX.has(vipStripTags(newNameRaw).toLowerCase());
      if (!keepRawEnd) {
        const hasSupOpen = finalUsername.includes("<sup>");
        const hasSupClose = finalUsername.includes("</sup>");
        if (hasSupOpen && !hasSupClose) finalUsername += "</sup>";

        if (!/<color=white>\s*$/.test(finalUsername)) finalUsername += "<color=white>";
      }

      // Extrair texto visível para comparação
      const finalUsernameClean = finalUsername
        .replace(/<[^>]+>/g, '')
        .replace(/\[[^\]]+\]/g, '')
        .trim();
      const usernameLower = finalUsernameClean.toLowerCase();

      const existingUser = await database.getUserByQuery({
        usernameLower,
        stumbleId: { $ne: user.stumbleId }
      });
      if (existingUser) {
        return res.status(409).json({ message: "ja existe um usuario com este nome ai pae" });
      }

      const updates = {
        username: finalUsername,
        "userProfile.userName": finalUsername,
        usernameLower
      };

      try {
        const updatedUser = await UserModel.update(user.stumbleId, updates);
        console.log(`${oldName} mudou o nome para ${finalUsername}`);
        return res.status(200).json({ User: updatedUser });
      } catch (updateError) {
        if (updateError.code === 11000) {
          return res.status(409).json({ message: "nome ja esta em uso" });
        }
        throw updateError;
      }
    } catch (err) {
      console.error("Username Update error:", err);
      return res.status(500).json({ message: "Internal server error" });
    }
  }




  static async getSettings(req, res) {
    try {
        const settings = {
            friendIsOnlinePush: true,
            invitedToPartyPush: true,
            partyInviteToastNotification: true,
            partyInviteInGameToastNotification: true
        };
        
        res.json(settings);
    } catch (err) {
        Console.error('Settings', 'Error:', err);
        res.status(500).json({ message: 'Internal server error' });
    }
}

  static async getProfile(req, res) {
    try {
      const { userID } = req.body;
      let user = null;

      if (userID) {
        user = await UserModel.findById(userID);
      }

      if (!user) {
        return res.status(404).json({ message: 'User not found' });
      }

      res.json({ 
        User: user.userProfile
      });
    } catch (err) {
      Console.error('Profile', 'Get error:', err);
      res.status(500).json({ message: 'Internal server error' });
    }
  }

  static async addSkin(req, res) {
    try {
      const { user } = req;
      const { skinId } = req.body;

     console.log("skin", req.body);

      if (!skinId) {
        return res.status(400).json({ message: 'skinId is required' });
      }
      // sem isso qualquer jogador desbloqueava qualquer skin
      if (process.env.ALLOW_ADD_SKIN !== '1') {
        return res.status(403).json({ message: 'skin bloqueada' });
      }

      await UserModel.addSkin(user.stumbleId, skinId);
      const updatedUser = await UserModel.findByStumbleId(user.stumbleId);
      res.json({ User: updatedUser });
    } catch (err) {
      Console.error('Cosmetics', 'Add skin error:', err);
      res.status(500).json({ message: 'Internal server error' });
    }
  }

  static async setEquippedCosmetic(req, res) {
    try {
        const { user } = req;
        const { Category: rawCategory, ItemId } = req.body;
        const Category = Object.keys(user.equippedCosmetics || {})
          .find(k => k.toLowerCase() === String(rawCategory || '').toLowerCase());

        if (!Category || !ItemId) {
            return res.status(400).json({ message: 'falta algo' });
        }

        const updates = {
            equippedCosmetics: {
                ...user.equippedCosmetics,
                [Category]: ItemId
            }
        };

        if (SPECIAL_EMOTE_IDS.has(ItemId) && !(user.emotes || []).includes(ItemId)) {
            return res.status(403).json({ message: 'emote bloqueado' });
        }

        if (Category === 'skin' && !(user.skins || []).includes(ItemId)) {
            return res.status(403).json({ message: 'skin bloqueada' });
        }

        if (Category === 'skin') {
            updates['userProfile.skin'] = ItemId;
        }

        const updatedUser = await database.updateUser({ stumbleId: user.stumbleId }, updates);
        res.json({ User: updatedUser });
    } catch (err) {
        Console.error('Cosmetics', 'erro ao setar cosméticos:', err);
        res.status(500).json({ message: 'erro' });
    }
}
   
   
 static async getHighscore(req, res, next) {
  try {
    const { type } = req.params;
    const { start = 0, count = 100, country = 'global' } = req.query;

    const startNum = Math.max(0, parseInt(start, 10));
    const countNum = Math.min(200, Math.max(1, parseInt(count, 10)));

    if (type !== "crowns" && type !== "rank") {
      return res.status(400).json({ error: "Tipo invalido" });
    }

    if (isNaN(startNum) || isNaN(countNum)) {
      return res.status(400).json({ error: "Os parâmetros start e count devem ser números" });
    }

    const result = await UserModel.GetHighscore(type, country, startNum, countNum);

    res.json(result);
  } catch (err) {
    next(err);
  }
   }

  static async updateCosmetics(req, res) {
    try {
      const { user } = req;
      const { 
        skin, color, animation, footsteps, 
        emote1, emote2, emote3, emote4,
        actionEmote1, actionEmote2, actionEmote3, actionEmote4 
      } = req.body;

      if (skin && !(user.skins || []).includes(skin)) {
        return res.status(403).json({ message: 'skin bloqueada' });
      }
      for (const em of [emote1, emote2, emote3, emote4]) {
        if (em && SPECIAL_EMOTE_IDS.has(em) && !(user.emotes || []).includes(em)) {
          return res.status(403).json({ message: 'emote bloqueado' });
        }
      }

      const updates = {
        equippedCosmetics: {
          skin: skin || user.equippedCosmetics.skin,
          color: color || user.equippedCosmetics.color,
          animation: animation || user.equippedCosmetics.animation,
          footsteps: footsteps || user.equippedCosmetics.footsteps,
          emote1: emote1 || user.equippedCosmetics.emote1,
          emote2: emote2 || user.equippedCosmetics.emote2,
          emote3: emote3 || user.equippedCosmetics.emote3,
          emote4: emote4 || user.equippedCosmetics.emote4,
          actionEmote1: actionEmote1 || user.equippedCosmetics.actionEmote1,
          actionEmote2: actionEmote2 || user.equippedCosmetics.actionEmote2,
          actionEmote3: actionEmote3 || user.equippedCosmetics.actionEmote3,
          actionEmote4: actionEmote4 || user.equippedCosmetics.actionEmote4
        }
      };

      const updatedUser = await UserModel.update(user.stumbleId, updates);
      res.json({ User: updatedUser });
    } catch (err) {
      Console.error('Cosmetics', 'Update error:', err);
      res.status(500).json({ message: 'Internal server error' });
    }
  }

  static async deleteAccount(req, res) {
    try {
      const { user } = req;
      const newUsername = `#${CryptoUtils.GenCaracters(11)}`;
      
      await UserModel.update(user.stumbleId, { username: newUsername });
      await database.collections.Users.updateMany({}, {
        $pull: { friends: user.stumbleId, sentFriendRequests: user.stumbleId, receivedFriendRequests: user.stumbleId }
      });
      await database.collections.Users.deleteOne({ deviceId: user.deviceId });
      
      res.json({ message: 'tchauuuuuuu brigado' });
    } catch (err) {
      Console.error('Account', 'Delete error:', err);
      res.status(500).json({ message: 'Internal server error' });
    }
  }

  static async linkPlatform(req, res) {
    try {
      const { platform, platformId } = req.body;
      const { user } = req;
      
      const validPlatforms = ['google', 'apple', 'facebook', 'scopely'];
      if (!validPlatforms.includes(platform)) {
        return res.status(400).json({ message: 'Invalid platform' });
      }

      const platformIdMD5 = CryptoUtils.Hash('md5', platformId || `${platform}-${user.username}-${process.env.Salt}`);
      const updateField = `${platform}Id`;

      const updatedUser = await UserModel.update(user.stumbleId, { [updateField]: platformIdMD5 });
      res.json({ User: updatedUser, message: `Successfully linked ${platform} account` });
    } catch (err) {
      Console.error('Platform', 'Link error:', err);
      res.status(500).json({ message: 'Internal server error' });
    }
  }

  static async unlinkPlatform(req, res) {
    try {
      const { platform } = req.body;
      const { user } = req;
      
      const validPlatforms = ['google', 'apple', 'facebook', 'scopely'];
      if (!validPlatforms.includes(platform)) {
        return res.status(400).json({ message: 'Invalid platform' });
      }

      const updateField = `${platform}Id`;
      const updatedUser = await UserModel.update(user.stumbleId, { [updateField]: '' });
      
      res.json({ User: updatedUser, message: `Successfully unlinked ${platform} account` });
    } catch (err) {
      Console.error('Platform', 'Unlink error:', err);
      res.status(500).json({ message: 'Internal server error' });
    }
  }
}

class RoundController {
  static async finishRound(req, res) {
    try {
      const { user } = req;
      const Round = String(req.body.Round);

      const rewards = {
        crowns: Round === '3' ? 1 : Round === '2' ? 0 : 0,
        skillRating: Round === '3' ? 20 : Round === '2' ? 10 : 0,
        experience: 100
      };

      const updatedUser = await UserModel.update(user.stumbleId, {
        crowns: user.crowns + rewards.crowns,
        skillRating: user.skillRating + rewards.skillRating,
        experience: user.experience + rewards.experience,
        "userProfile.crowns": user.crowns + rewards.crowns,
        "userProfile.experience": user.experience + rewards.experience
      });

      res.status(200).json({
        Rewards: rewards
      });
    } catch (err) {
      Console.error('Round', 'Finish error:', err);
      res.status(500).json({ message: 'Internal server error' });
    }
  }

  static async finishCustomRound(req, res) {
    try {
      const { user } = req;
      const { round } = req.params;
Console.log('Round', `Finishing custom round: ${round} for user: ${user.username}`);
      res.json({
        User: user,
        message: 'Custom round finished successfully'
      });
    } catch (err) {
      Console.error('Round', 'Custom finish error:', err);
      res.status(500).json({ message: 'Internal server error' });
    }
  }

  static async finishRoundV4(req, res) {
    try {
      const { user } = req;
      const { round } = req.params;
      const { gameType, variantId } = req.body;

      const gameId = CryptoUtils.CreateGameId(gameType === 'event' ? 'event' : 'regular');
      const levelIds = SharedData.RoundLevels_v2.map(level => level.LevelID).slice(0, 3);

      const roundPayloads = {};
      const placements = {};
      const eliminatedPlayers = [];
      const usersLastRound = {};

      if (round === '1') {
        placements[user.id] = 16;
        usersLastRound[user.id] = 1;
        roundPayloads[1] = {
          EliminatedPlayers: [user.id, ...Array(15).fill(0).map((_, i) => 1000 + i)],
          LevelId: levelIds[0],
          Placements: placements,
          RoundMissionProgression: null,
          Type: "SoloRound"
        };
      } else if (round === '2') {
        placements[user.id] = 8;
        usersLastRound[user.id] = 2;
        roundPayloads[1] = {
          EliminatedPlayers: [],
          LevelId: levelIds[0],
          Placements: placements,
          RoundMissionProgression: null,
          Type: "SoloRound"
        };
        roundPayloads[2] = {
          EliminatedPlayers: [user.id, ...Array(7).fill(0).map((_, i) => 1000 + i)],
          LevelId: levelIds[1],
          Placements: placements,
          RoundMissionProgression: null,
          Type: "SoloRound"
        };
      } else if (round === '3') {
        placements[user.id] = 1;
        usersLastRound[user.id] = 3;
        roundPayloads[1] = {
          EliminatedPlayers: [],
          LevelId: levelIds[0],
          Placements: placements,
          RoundMissionProgression: null,
          Type: "SoloRound"
        };
        roundPayloads[2] = {
          EliminatedPlayers: [],
          LevelId: levelIds[1],
          Placements: placements,
          RoundMissionProgression: null,
          Type: "SoloRound"
        };
        roundPayloads[3] = {
          EliminatedPlayers: [],
          LevelId: levelIds[2],
          Placements: placements,
          RoundMissionProgression: null,
          Type: "SoloRound"
        };
      }

      const clientViewPayload = {
        AverageMmr: null,
        CurrentRound: parseInt(round),
        ExpectedRounds: 3,
        FrameNumber: 7814,
        GameId: gameId,
        GameType: gameType === 'event' ? "Event" : "Regular",
        Placements: null,
        RoundPayloads: roundPayloads,
        StartingUsers: 32,
        UsersLastRound: usersLastRound,
        VariantId: variantId || null
      };

      const rewards = {
        crowns: round === '3' ? 1 : round === '2' ? 0 : 0,
        skillRating: round === '3' ? 20 : round === '2' ? 10 : 0,
        experience: 100
      };

      // AntiCheat: verifica anomalias antes de aplicar rewards
      await CheatController.checkRound(user, {
        xpGained: rewards.experience,
        crownsGained: rewards.crowns,
        skillRatingGained: rewards.skillRating
      });

      // Se foi banido durante a checagem, bloqueia
      const freshUser = await UserModel.findByStumbleId(user.stumbleId);
      if (freshUser?.isBanned) {
        return res.status(403).json("BANNED");
      }

      const updatedUser = await UserModel.update(user.stumbleId, {
        crowns: user.crowns + rewards.crowns,
        skillRating: user.skillRating + rewards.skillRating,
        experience: user.experience + rewards.experience,
        "userProfile.crowns": user.crowns + rewards.crowns,
        "userProfile.experience": user.experience + rewards.experience
      });

      res.status(200).json({
        ClientViewPayload: clientViewPayload,
        ClientViewPlacements: null,
        FriendsCount: 0,
        LevelIds: levelIds,
        MissionsProgression: {},
        SignedPayload: "",
        User: updatedUser,
        Rewards: rewards
      });
    } catch (err) {
      Console.error('Round', 'FinishV4 error:', err);
      res.status(500).json({ message: 'Internal server error' });
    }
  }

  static async finishEventRoundV3(req, res) {
    try {
      const { user } = req;
      const { region, appid, jwt, eventId } = req.params;
      const finishReq = req.body || {};

      if (!eventId) {
        return res.status(400).json({ message: "eventId requerido" });
      }

      const events = SharedData.GameEvents || [];
      const event = events.find(e => e.Id === eventId);
      if (!event) {
        return res.status(404).json({ message: "evento nao encontrado" });
      }

      const now = new Date();
      const start = new Date(event.StartDateTime);
      const end = new Date(event.EndDateTime);
      if (!(start <= now && now <= end)) {
        return res.status(400).json({ message: "evento nao esta ativo" });
      }

      const roundNumber = parseInt(finishReq.Round ?? finishReq.round);
      if (isNaN(roundNumber)) {
        return res.status(400).json({ message: "round invalido" });
      }

      const roundDef = Array.isArray(event.EventRounds)
        ? event.EventRounds.find(r => r.RoundNumber === roundNumber) || event.EventRounds[0]
        : null;

      if (!roundDef) {
        return res.status(400).json({ message: "round nao configurado para evento" });
      }

      let xp = 0;
      let passTokens = 0;
      let trophies = 0;
      let crowns = 0;
      let hiddenRatingDelta = 0;

      const rewardsList = Array.isArray(roundDef.RoundRewards) ? roundDef.RoundRewards : [];
      for (const r of rewardsList) {
        const amount = typeof r.max === "number" ? r.max : (typeof r.min === "number" ? r.min : 0);
        if (r.type === "XP") xp += amount;
        else if (r.type === "PASSTOKENS") passTokens += amount;
        else if (r.type === "TROPHIES") trophies += amount;
        else if (r.type === "CROWNS") crowns += amount;
      }

      const winnerRewardsList = Array.isArray(event.WinnerRewards?.Rewards) ? event.WinnerRewards.Rewards : [];
      for (const r of winnerRewardsList) {
        const amount = typeof r.max === "number" ? r.max : (typeof r.min === "number" ? r.min : 0);
        if (r.type === "XP") xp += amount;
        else if (r.type === "PASSTOKENS") passTokens += amount;
        else if (r.type === "TROPHIES") trophies += amount;
        else if (r.type === "CROWNS") crowns += amount;
      }
      if (typeof event.WinnerHiddenRating === "number") {
        hiddenRatingDelta += event.WinnerHiddenRating;
      }

      const currentCrowns = parseInt(user.userProfile?.crowns ?? user.crowns ?? 0) || 0;
      const currentExperience = parseInt(user.userProfile?.experience ?? user.experience ?? 0) || 0;
      const currentTrophies = parseInt(user.userProfile?.trophies ?? 0) || 0;
      const currentSkill = parseInt(user.skillRating ?? 0) || 0;
      const currentPassTokens = parseInt(user.battlePass?.passTokens ?? user.passTokens ?? 0) || 0;

      const updatedUserProfile = {
        ...(user.userProfile || {}),
        crowns: Math.max(0, currentCrowns + crowns),
        experience: Math.max(0, currentExperience + xp),
        trophies: Math.max(0, currentTrophies + trophies)
      };

      const updatedBattlePass = {
        ...(user.battlePass || {}),
        passTokens: Math.max(0, currentPassTokens + passTokens)
      };

      const updatedUser = await UserModel.update(user.stumbleId, {
        crowns: Math.max(0, (user.crowns || 0) + crowns),
        experience: Math.max(0, (user.experience || 0) + xp),
        skillRating: Math.max(0, currentSkill + trophies + hiddenRatingDelta),
        passTokens: Math.max(0, (user.passTokens || 0) + passTokens),
        battlePass: updatedBattlePass,
        userProfile: updatedUserProfile
      });

      return res.status(200).json({
        EventId: eventId,
        Region: region,
        Rewards: {
          XP: xp,
          PASSTOKENS: passTokens,
          TROPHIES: trophies,
          CROWNS: crowns
        },
        UpdatedUser: updatedUser,
        SignedPayload: finishReq.SignedPayload || ""
      });
    } catch (err) {
      Console.error("GameEvents", "FinishV3 error:", err);
      return res.status(500).json({ message: "erro interno" });
    }
  }
}

class BattlePassController {
  static async getBattlePass(req, res) {
    try {
      const now = new Date();
      const activePass = SharedData.BattlePassRotation.find(pass => {
        const startDate = new Date(pass.StartDate);
        const endDate = new Date(pass.EndDate);
        return startDate <= now && now <= endDate;
      });

      if (!activePass) {
        Console.log("BattlePass", `No active battle pass found`);
        return res.status(404).json({ message: 'No active battle pass found' });
      }

      const battlePass = SharedData.BattlePasses.find(bp => bp.PassID === activePass.PassID);
      if (!battlePass) {
        Console.log("BattlePass", `Battle pass data not found for PassID: ${activePass.PassID}`);
        return res.status(404).json({ message: 'Battle pass data not found' });
      }

      res.json([battlePass]);
    } catch (err) {
      Console.error('BattlePass', 'Get error:', err);
      res.status(500).json({ message: 'Internal server error' });
    }
  }

  static async claimReward(req, res) {
    try {
      const { user } = req;
      const { Page, Section, Slot, IsPremium } = req.body;
      
      if (Page === undefined || Section === undefined || Slot === undefined) {
        Console.log("BattlePass", `Invalid claim request: ${JSON.stringify(req.body)}`);
        return res.status(400).json({ message: 'Page, Section and Slot are required' });
      }

      const slotKey = `${Page},${Section},${Slot}`;
      if (user.battlePass.slotsClaimed.includes(slotKey)) {
        Console.log("BattlePass", `Slot already claimed: ${slotKey}`);
        return res.status(400).json({ message: 'Slot already claimed' });
      }

      await database.collections.Users.updateOne(
        { deviceId: user.deviceId },
        { $push: { 'battlePass.slotsClaimed': slotKey } }  
      );

      const updatedUser = await UserModel.findByDeviceId(user.deviceId);
      res.json({ User: updatedUser });
    } catch (err) {
      Console.error('BattlePass', 'Claim error:', err);
      res.status(500).json({ message: 'Internal server error' });
    }
  }

  static async purchaseBattlePass(req, res) {
    try {
      const { user } = req;

      if (user.battlePass.hasPurchased) {
        Console.log("BattlePass", `User already purchased battle pass: ${user.deviceId}`);
        return res.status(400).json({ message: 'Battle pass already purchased' });
      }

      const gemsBalance = UserModel.getBalanceAmount(user, 'gems');
      if (gemsBalance < 1200) {
        Console.log("BattlePass", `Not enough gems to purchase battle pass: ${user.deviceId}`);
        return res.status(400).json({ message: 'Not enough gems' });
      }

      await UserModel.removeBalance(user.deviceId, 'gems', 1200);
      await UserModel.update(user.stumbleId, { 'battlePass.hasPurchased': true });

      const updatedUser = await UserModel.findByDeviceId(user.deviceId);
      res.json({ User: updatedUser });
    } catch (err) {
      Console.error('BattlePass', 'Purchase error:', err);
      res.status(500).json({ message: 'Internal server error' });
    }
  }

  static async completeBattlePass(req, res) {
    try {
      const { user } = req;
      const battlePass = SharedData.BattlePasses[0];

      if (!battlePass) {
        Console.log("BattlePass", `No battle pass data available`);
        return res.status(404).json({ message: 'No battle pass data available' });
      }

      const claimedSlots = user.battlePass.slotsClaimed || [];
      const userCoins = user.battlePass.coins || 0;
      const userExperience = user.battlePass.experience || 0;
      const xpToLevelUp = battlePass.XPToLevelUp || 1000;

      const calculateLevel = (experience) => {
        return Math.floor(experience / xpToLevelUp);
      };

      const playerLevel = calculateLevel(userExperience);

      for (const [pageIndex, page] of battlePass.Content.Pages.entries()) {
        for (const [sectionIndex, section] of page.Sections.entries()) {
          const sectionUnlockLevel = section.UnlockLevel || 0;
          if (playerLevel >= sectionUnlockLevel) {
            for (const [slotIndex, slot] of section.Slots.entries()) {
              const slotKey = `${pageIndex},${sectionIndex},${slotIndex}`;
              if (!claimedSlots.includes(slotKey)) {
                if (userCoins >= slot.UnlockCost && (!slot.IsPremium || user.battlePass.hasPurchased)) {
                  await database.collections.Users.updateOne(
                    { deviceId: user.deviceId },
                    { $push: { 'battlePass.slotsClaimed': slotKey } }
                  );
                }
              }
            }
          }
        }
      }

      const updatedUser = await UserModel.findByDeviceId(user.deviceId);
      res.json({ User: updatedUser });
    } catch (err) {
      Console.error('BattlePass', 'Complete error:', err);
      res.status(500).json({ message: 'Internal server error' });
    }
  }
}

class EconomyController {
  static async purchase(req, res) {
    try {
      const { user } = req;
      const itemId = req.params.item;

      Console.log('Economy', `purchase start: user=${user.stumbleId} item=${itemId}`);

      const item = SharedData.PurchasableItems.find(i => i.Name === itemId);
      if (!item) {
        Console.error('Economy', `purchase item not found: ${itemId}`);
        return res.status(404).json({ error: 'ITEM_NOT_FOUND' });
      }

      // Roletas (Gacha) nunca devem cair aqui: este fluxo entregaria TODOS os rewards da roda.
      if (String(item.Source || '').toLowerCase() === 'gacha') {
        req.params.itemId = itemId;
        // preserva count do path/body/query para multi-giro (x2–x10)
        req.params.count = req.params.count ?? req.body?.count ?? req.body?.Count ?? req.query?.count ?? '1';
        return EconomyController.purchaseGasha(req, res);
      }

      const price = (item.prices && item.prices[0]) || (item.Prices && item.Prices[0]) || null;
      if (!price) {
        Console.error('Economy', `purchase invalid price for item=${itemId}`);
        return res.status(400).json({ error: 'INVALID_PRICE' });
      }

      const currency = price.currency || price.Currency;
      const amount = price.amount || price.Amount || 0;

      if (currency && currency !== 'iap') {
        const balance = UserModel.getBalanceAmount(user, currency);
        Console.log('Economy', `purchase price: currency=${currency} amount=${amount} balance=${balance}`);
        if (balance < amount) return res.status(402).json({ error: 'INSUFFICIENT_FUNDS' });
        await UserModel.removeBalance(user.deviceId, currency, amount);
      } else {
        Console.log('Economy', `purchase via IAP or free: currency=${currency} amount=${amount}`);
      }

      const rewards = [];
      const itemRewards = item.rewards || item.Rewards || [];
      for (const reward of itemRewards) {
        const type = (reward.type || reward.Type || '').toUpperCase();
        const typeInfo = reward.typeInfo || reward.CosmeticId || reward.CurrencyType || reward.CosmeticType || '';
        const rewardAmount = reward.amount || reward.Amount || reward.min || 1;

        if (type === 'CURRENCY') {
          await UserModel.addBalance(user.deviceId, typeInfo, rewardAmount);
          rewards.push({ type: 'CURRENCY', typeInfo, amount: rewardAmount });
        } else if (type === 'SKIN') {
          await UserModel.addSkin(user.stumbleId, typeInfo);
          rewards.push({ type: 'SKIN', typeInfo });
        } else if (type === 'ACTION_EMOTE') {
          await database.addToUserArray({ stumbleId: user.stumbleId }, 'actionEmotes', typeInfo);
          rewards.push({ type: 'ACTION_EMOTE', typeInfo });
        } else if (type === 'EMOTE') {
          await database.addToUserArray({ stumbleId: user.stumbleId }, 'emotes', typeInfo);
          rewards.push({ type: 'EMOTE', typeInfo });
        } else if (type === 'COSMETIC') {
          await UserModel.addSkin(user.stumbleId, typeInfo);
          rewards.push({ type: 'COSMETIC', typeInfo });
        }
      }
    
      const updatedUser = await UserModel.findByStumbleId(user.stumbleId);

      
      const featureFlagsWorking = [
        'age-request',
        'Consensus',
        'CustomParty',
        'EndOfMatchRewardedVideo',
        'GamePlayInGameNotifications',
        'HelpshiftConversation',
        'LocalNotifications',
        'MatchmakingFilter',
        'NewMatchmaking',
        'Pusher',
        'TournamentsX',
        'TournamentsXMeta',
        'QuantumSystemManagement',
        'RemoteLocalizations',
        'RoomManagementConsole',
        'TransferAppleIdAuthorization'
      ];

      const response = {
        FeatureFlags: featureFlagsWorking,
        PhotonJwt: "",
        TermsOfServiceAccepted: true,
        Timestamp: new Date().toISOString(),
        User: updatedUser
      }
     
      Console.log('Economy', `purchase done: user=${user.stumbleId} rewards=${JSON.stringify(rewards)}`);
      res.json({ User: updatedUser });
    } catch (err) {
      Console.error('Economy', 'Purchase error:', err);
      res.status(500).json({ error: 'INTERNAL_SERVER_ERROR' });
    }
  }

  static async purchaseGasha(req, res) {
    try {
      const { user } = req;
      // itemId pode vir de /purchasegasha/:itemId/:count OU de /purchase/:item (redirecionado)
      const itemId = req.params.itemId || req.params.item;
      // count: path, body ou query (cliente manda de formas diferentes no multi-giro)
      const countRaw = req.params.count ?? req.body?.count ?? req.body?.Count ?? req.query?.count ?? '1';
      const countParam = parseInt(countRaw, 10);
      const drawCount = isNaN(countParam) ? 1 : Math.min(100, Math.max(1, countParam));
      Console.log('Economy', `purchaseGasha start: user=${user.stumbleId} itemId=${itemId} count=${drawCount}`);
      // ---- Roletas (Gacha): preço, sorteio e entrega vêm do shared (PurchasableItems + ShopDef.Gachas) ----
      const rewards = [];
      const gachaDef = (SharedData.ShopDef?.Gachas || []).find(g => g.PurchasableItem === itemId || g.Id === itemId);
      const wheelName = gachaDef?.PurchasableItem || itemId;
      const wheel = (SharedData.PurchasableItems || []).find(p =>
        String(p?.Source || '').toLowerCase() === 'gacha' && String(p?.Name) === String(wheelName));
      const SUPPORTED_TYPES = new Set(['SKIN', 'EMOTE', 'CURRENCY', 'FOOTSTEPS', 'ANIMATION']);
      const safeSkinIds = getClientSafeSkinIds();
      // custom_epic_wheel já monta lista segura; nas outras, corta SKIN desconhecida (Boxer Bone)
      const isCustomEpic = String(wheelName) === 'custom_epic_wheel';
      const pool = (wheel?.rewards || []).filter(r => {
        if (!r || !r.typeInfo || !SUPPORTED_TYPES.has(String(r.type).toUpperCase()) || !(Number(r.chance) > 0)) return false;
        if (String(r.type).toUpperCase() === 'SKIN' && !isCustomEpic && !safeSkinIds.has(r.typeInfo)) return false;
        return true;
      });
      if (!wheel || pool.length === 0) {
        Console.warn('Economy', `purchaseGasha wheel not found or empty: itemId=${itemId}`);
        return res.status(404).json({ error: 'WHEEL_NOT_FOUND' });
      }

      // Preço vem da própria roleta (ex.: 1100 gems / 67 dust), multiplicado pela quantidade de giros.
      const price = (wheel.prices || [])[0] || { currency: 'gems', amount: 50 };
      const priceCurrency = price.currency || 'gems';
      const totalCost = (Number(price.amount) || 0) * drawCount;
      const balance = await UserModel.getBalanceAmount(user, priceCurrency);
      if (balance < totalCost) {
        return res.status(402).json({ error: `NOT_ENOUGH_${String(priceCurrency).toUpperCase()}` });
      }
      await UserModel.removeBalance(user.deviceId, priceCurrency, totalCost);

      // O prêmio SEMPRE sai da lista de rewards da roleta: o cliente desenha a roda com ela.
      const totalWeight = pool.reduce((sum, r) => sum + Number(r.chance), 0);
      const pickReward = () => {
        let roll = Math.random() * totalWeight;
        for (const r of pool) {
          roll -= Number(r.chance);
          if (roll < 0) return r;
        }
        return pool[pool.length - 1];
      };

      // Valor de duplicata: na Epic Wheel usa EPIC_WHEEL_DUPLICATE_FICHAS; nas outras, DropSettings.
      const isEpicWheel = String(wheelName) === 'custom_epic_wheel';
      const dropCfg = SharedData.GeneralSettings?.DropSettings || {};
      const skinRarity = new Map((SharedData.Skins_v4 || []).map(s => [s.SkinID, s.Rarity]));
      const emoteRarity = new Map((SharedData.Emotes_v2 || []).map(e => [e.ID, e.Rarity]));
      const dupSkinValue = (rarity) =>
        isEpicWheel
          ? EPIC_WHEEL_DUPLICATE_FICHAS
          : ((dropCfg.DuplicateSkinRewards || []).find(x => x.Rarity === rarity)?.Value ?? 5);
      const dupEmoteValue = (rarity) =>
        (dropCfg.DuplicateNonCosmeticRewards || []).find(x => x.Kind === 'Emote' && x.Rarity === rarity)?.Value ?? 1;

      const owned = {
        SKIN: new Set(user.skins || []),
        EMOTE: new Set(user.emotes || []),
        FOOTSTEPS: new Set(user.footsteps || []),
        ANIMATION: new Set(user.animations || [])
      };

      // Multi-giro: monta todos os prêmios em memória e grava 1x no banco (evita erro Pur002 em x2–x10).
      const rewardDocs = [];
      const skinsToAdd = [];
      const emotesToAdd = [];
      const footstepsToAdd = [];
      const animationsToAdd = [];
      let dustFromDup = 0;
      const currencyGains = {}; // typeInfo -> amount

      for (let i = 0; i < drawCount; i++) {
        const reward = pickReward();
        const type = String(reward.type).toUpperCase();
        const typeInfo = reward.typeInfo;
        let amount = 1;
        let duplicateCurrency = null;
        let duplicateCurrencyAmount = 0;

        if (type === 'CURRENCY') {
          amount = Number(reward.min) || 1;
          currencyGains[typeInfo] = (currencyGains[typeInfo] || 0) + amount;
        } else if (owned[type] && owned[type].has(typeInfo)) {
          duplicateCurrency = 'dust';
          if (type === 'SKIN') duplicateCurrencyAmount = dupSkinValue(skinRarity.get(typeInfo));
          else if (type === 'EMOTE') duplicateCurrencyAmount = dupEmoteValue(emoteRarity.get(typeInfo));
          else duplicateCurrencyAmount = 1;
          dustFromDup += duplicateCurrencyAmount;
        } else if (type === 'SKIN') {
          skinsToAdd.push(typeInfo);
          owned.SKIN.add(typeInfo);
        } else if (type === 'EMOTE') {
          emotesToAdd.push(typeInfo);
          owned.EMOTE.add(typeInfo);
        } else if (type === 'FOOTSTEPS') {
          footstepsToAdd.push(typeInfo);
          owned.FOOTSTEPS.add(typeInfo);
        } else if (type === 'ANIMATION') {
          animationsToAdd.push(typeInfo);
          owned.ANIMATION.add(typeInfo);
        }

        rewardDocs.push({
          Amount: amount,
          DuplicateCurrency: duplicateCurrency,
          DuplicateCurrencyAmount: duplicateCurrencyAmount,
          NestedRewards: [],
          SourceType: 'GACHA',
          Type: type,
          TypeInfo: typeInfo
        });
        rewards.push({ type, cosmeticId: typeInfo });
      }

      // Aplica inventário + fichas de duplicata em batch
      for (const [cur, amt] of Object.entries(currencyGains)) {
        if (amt > 0) await UserModel.addBalance(user.deviceId, cur, amt);
      }
      if (dustFromDup > 0) await UserModel.addBalance(user.deviceId, 'dust', dustFromDup);
      for (const id of skinsToAdd) await UserModel.addSkin(user.stumbleId, id);
      for (const id of emotesToAdd) await database.addToUserArray({ stumbleId: user.stumbleId }, 'emotes', id);
      for (const id of footstepsToAdd) await database.addToUserArray({ stumbleId: user.stumbleId }, 'footsteps', id);
      for (const id of animationsToAdd) await database.addToUserArray({ stumbleId: user.stumbleId }, 'animations', id);

      // Fila Rewards = só os prêmios deste giro (1 update) — cliente anima com isso
      await database.collections.Users.updateOne(
        { stumbleId: user.stumbleId },
        { $set: { Rewards: rewardDocs } }
      );

      const updatedUser = await UserModel.findByStumbleId(user.stumbleId);
      const battlePassEnd = updatedUser.battlePass?.secondsToEnd
        ? new Date(Date.now() + (updatedUser.battlePass.secondsToEnd * 1000))
        : new Date();

      const mapBalances = (balances = []) => balances.map(b => ({
        Amount: b.amount || 0,
        LastGiven: (b.lastGiven instanceof Date ? b.lastGiven.toISOString() : new Date(b.lastGiven || Date.now()).toISOString()),
        MaxAmount: b.maxAmount || 0,
        Name: b.name,
        SecondsPerUnit: b.secondsPerUnit || 0,
        SecondsSince: b.secondsSince || 0
      }));

      const settings = {
        FriendIsOnlinePush: true,
        InvitedToPartyPush: true,
        PartyInviteInGameToastNotification: true,
        PartyInviteToastNotification: true
      };

      const userPayload = {
        Age: updatedUser.age || 0,
        Animations: updatedUser.animations || [],
        AvailableNewsVersion: updatedUser.availableNewsVersion || 0,
        Balances: mapBalances(updatedUser.balances || []),
        BanReason: '',
        BattlePass: {
          FreePassRewards: updatedUser.battlePass?.freePassRewards || [],
          HasPurchased: !!updatedUser.battlePass?.hasPurchased,
          PassID: updatedUser.battlePass?.passID || 0,
          PassTokens: updatedUser.battlePass?.passTokens || 0,
          PremiumPassRewards: updatedUser.battlePass?.premiumPassRewards || [],
          SecondsToEnd: updatedUser.battlePass?.secondsToEnd || 0,
          endTime: battlePassEnd.toISOString()
        },
        Country: updatedUser.country || 'BR',
        Created: updatedUser.creationDate ? updatedUser.creationDate.toISOString() : new Date().toISOString(),
        Crowns: updatedUser.crowns || 0,
        DeviceId: updatedUser.deviceId,
        Emotes: updatedUser.emotes || [],
        Experience: updatedUser.experience || 0,
        Footsteps: updatedUser.footsteps || [],
        FreePassRewards: updatedUser.freePassRewards || [],
        HasBattlePass: !!updatedUser.hasBattlePass,
        HiddenRating: updatedUser.hiddenRating || 0,
        Id: updatedUser.id || 0,
        Inventory: (updatedUser.inventory || []).map(i => ({ Amount: i.amount || 0, Item: i.item, ItemType: i.itemType })),
        IsBanned: !!updatedUser.isBanned,
        KidFriendlyMode: updatedUser.kidFriendlyMode || 0,
        LastLogin: updatedUser.lastLogin ? updatedUser.lastLogin.toISOString() : new Date().toISOString(),
        LastLuckySpin: updatedUser.lastLuckySpin ? updatedUser.lastLuckySpin.toISOString() : new Date(Date.now() - 86400000).toISOString(),
        LatestNewsIdBackend: updatedUser.latestNewsIdBackend || 0,
        MyOwnCode: updatedUser.MyOwnCode || '',
        NewsVersion: updatedUser.newsVersion || 0,
        PassTokens: updatedUser.passTokens || 0,
        PremiumPassRewards: updatedUser.premiumPassRewards || [],
        Region: updatedUser.region || 'SA',
        RewardID: 'deprecated',
        Rewards: updatedUser.Rewards || [],
        SecondsSinceCreated: updatedUser.secondsSinceCreated || 0,
        SelectedSkin: updatedUser.equippedCosmetics?.skin || 'SKIN1',
        Settings: settings,
        SkillRating: updatedUser.skillRating || 0,
        Skins: updatedUser.skins || [],
        StumbleId: updatedUser.stumbleId,
        Token: updatedUser.token,
        Username: updatedUser.username,
        Version: updatedUser.version || '0'
      };

      const featureFlagsWorking = [
        'age-request',
        'Consensus',
        'CustomParty',
        'EndOfMatchRewardedVideo',
        'GamePlayInGameNotifications',
        'HelpshiftConversation',
        'LocalNotifications',
        'MatchmakingFilter',
        'NewMatchmaking',
        'Pusher',
        'TournamentsX',
        'TournamentsXMeta',
        'QuantumSystemManagement',
        'RemoteLocalizations',
        'RoomManagementConsole',
        'TransferAppleIdAuthorization'
      ];

      // Garante Rewards do giro atual no payload (cliente usa isso pra animar a roleta)
      userPayload.Rewards = rewardDocs;

      Console.log('Economy', `purchaseGasha done: user=${user.stumbleId} wheel=${wheelName} rewardsCount=${rewardDocs.length}`);
      // Cliente da roleta lê User.Rewards E, em algumas builds, Rewards no root
      return res.status(200).json({
        User: userPayload,
        Rewards: rewardDocs,
        FeatureFlags: featureFlagsWorking,
        PhotonJwt: "",
        TermsOfServiceAccepted: true,
        Timestamp: new Date().toISOString()
      });
    } catch (err) {
      Console.error('Economy', 'Gasha error:', err);
      res.status(500).json({ error: 'INTERNAL_SERVER_ERROR' });
    }
  }

  static async purchaseLuckySpin(req, res) {
    try {
      const { user } = req;
      Console.log('Economy', `purchaseLuckySpin start: user=${user.stumbleId}`);

      const gems = await UserModel.getBalanceAmount(user, 'gems');
      if (gems < 50) return res.status(402).json({ error: 'NOT_ENOUGH_GEMS' });

      await UserModel.removeBalance(user.deviceId, 'gems', 50);

      // Só skins que o cliente conhece (listas oficiais — evita Boxer Bone)
      const safeIds = getClientSafeSkinIds();
      const knownSkins = (SharedData.Skins_v4 || []).filter(s =>
        s && s.SkinID && s.SkinID !== 'SKIN1' && !s.Hidden && safeIds.has(s.SkinID)
      );
      const poolIds = knownSkins.length > 0
        ? knownSkins.map(s => s.SkinID)
        : [...safeIds].filter(id => id !== 'SKIN1');
      if (poolIds.length === 0) return res.status(500).json({ error: 'NO_SKINS_AVAILABLE' });

      // Prioriza skins que o jogador ainda não tem
      const hadSkins = new Set(user.skins || []);
      const notOwned = poolIds.filter(id => !hadSkins.has(id));
      const pool = notOwned.length > 0 ? notOwned : poolIds;
      const skinId = pool[Math.floor(Math.random() * pool.length)];

      let duplicateCurrency = null;
      let duplicateCurrencyAmount = 0;
      if (hadSkins.has(skinId)) {
        duplicateCurrency = 'dust';
        duplicateCurrencyAmount = 5;
        await UserModel.addBalance(user.deviceId, 'dust', 5);
      } else {
        await UserModel.addSkin(user.stumbleId, skinId);
      }

      // Limpa fila e coloca só o prêmio deste giro
      const rewardEntry = {
        Amount: 1,
        DuplicateCurrency: duplicateCurrency,
        DuplicateCurrencyAmount: duplicateCurrencyAmount,
        NestedRewards: [],
        Type: 'SKIN',
        TypeInfo: skinId
      };
      await database.collections.Users.updateOne(
        { stumbleId: user.stumbleId },
        { $set: { Rewards: [rewardEntry] } }
      );

      const updatedUser = await UserModel.findByStumbleId(user.stumbleId);

      const battlePassEnd = updatedUser.battlePass?.secondsToEnd
        ? new Date(Date.now() + (updatedUser.battlePass.secondsToEnd * 1000))
        : new Date();

      const mapBalances = (balances = []) => balances.map(b => ({
        Amount: b.amount || 0,
        LastGiven: (b.lastGiven instanceof Date ? b.lastGiven.toISOString() : new Date(b.lastGiven || Date.now()).toISOString()),
        MaxAmount: b.maxAmount || 0,
        Name: b.name,
        SecondsPerUnit: b.secondsPerUnit || 0,
        SecondsSince: b.secondsSince || 0
      }));

      const settings = {
        FriendIsOnlinePush: true,
        InvitedToPartyPush: true,
        PartyInviteInGameToastNotification: true,
        PartyInviteToastNotification: true
      };

      const userPayload = {
        Age: updatedUser.age || 0,
        Animations: updatedUser.animations || [],
        AvailableNewsVersion: updatedUser.availableNewsVersion || 0,
        Balances: mapBalances(updatedUser.balances || []),
        BanReason: '',
        BattlePass: {
          FreePassRewards: updatedUser.battlePass?.freePassRewards || [],
          HasPurchased: !!updatedUser.battlePass?.hasPurchased,
          PassID: updatedUser.battlePass?.passID || 0,
          PassTokens: updatedUser.battlePass?.passTokens || 0,
          PremiumPassRewards: updatedUser.battlePass?.premiumPassRewards || [],
          SecondsToEnd: updatedUser.battlePass?.secondsToEnd || 0,
          endTime: battlePassEnd.toISOString()
        },
        Country: updatedUser.country || 'BR',
        Created: updatedUser.creationDate ? updatedUser.creationDate.toISOString() : new Date().toISOString(),
        Crowns: updatedUser.crowns || 0,
        DeviceId: updatedUser.deviceId,
        Emotes: updatedUser.emotes || [],
        Experience: updatedUser.experience || 0,
        Footsteps: updatedUser.footsteps || [],
        FreePassRewards: updatedUser.freePassRewards || [],
        HasBattlePass: !!updatedUser.hasBattlePass,
        HiddenRating: updatedUser.hiddenRating || 0,
        Id: updatedUser.id || 0,
        Inventory: (updatedUser.inventory || []).map(i => ({ Amount: i.amount || 0, Item: i.item, ItemType: i.itemType })),
        IsBanned: !!updatedUser.isBanned,
        KidFriendlyMode: updatedUser.kidFriendlyMode || 0,
        LastLogin: updatedUser.lastLogin ? updatedUser.lastLogin.toISOString() : new Date().toISOString(),
        LastLuckySpin: updatedUser.lastLuckySpin ? updatedUser.lastLuckySpin.toISOString() : new Date().toISOString(),
        LatestNewsIdBackend: updatedUser.latestNewsIdBackend || 0,
        MyOwnCode: updatedUser.MyOwnCode || '',
        NewsVersion: updatedUser.newsVersion || 0,
        PassTokens: updatedUser.passTokens || 0,
        PremiumPassRewards: updatedUser.premiumPassRewards || [],
        Region: updatedUser.region || 'SA',
        RewardID: 'deprecated',
        Rewards: updatedUser.Rewards || [],
        SecondsSinceCreated: updatedUser.secondsSinceCreated || 0,
        SelectedSkin: updatedUser.equippedCosmetics?.skin || 'SKIN1',
        Settings: settings,
        SkillRating: updatedUser.skillRating || 0,
        Skins: updatedUser.skins || [],
        StumbleId: updatedUser.stumbleId,
        Token: updatedUser.token,
        Username: updatedUser.username,
        Version: updatedUser.version || '0'
      };

      const response = {
        FeatureFlags: updatedUser.featureFlags || [],
        PhotonJwt: "",
        TermsOfServiceAccepted: true,
        Timestamp: new Date().toISOString(),
        User: userPayload
      };

      userPayload.Rewards = [rewardEntry];
      Console.log('Economy', `purchaseLuckySpin done: user=${user.stumbleId} skin=${skinId}`);
      return res.status(200).json({ User: userPayload, Rewards: [rewardEntry] });
    } catch (err) {
      Console.error('Economy', 'LuckySpin error:', err);
      res.status(500).json({ error: 'INTERNAL_SERVER_ERROR' });
    }
  }

  static async purchaseEpicSpinWheel(req, res) {
    // o item antigo 'EpicSpinWheel' é apagado no boot, então usa a roleta nova
    req.params.itemId = 'custom_epic_wheel';
    req.params.count = '1';
    return EconomyController.purchaseGasha(req, res);
  }

  static async purchaseLuckySpinWheel(req, res) {
    try {
      const { user } = req;
      Console.log('Economy', `purchaseLuckySpinWheel start: user=${user.stumbleId}`);

      const now = new Date();
      const cooldownMs = Number(process.env.LUCKY_SPIN_COOLDOWN_HOURS ?? 24) * 3600000;
      if (user.lastLuckySpin && now - new Date(user.lastLuckySpin) < cooldownMs) {
        return res.status(429).json({ error: 'SPIN_ON_COOLDOWN' });
      }

      // Pool da sortuda: prefere SpinVisualDropsList (cliente anima só o que está na lista)
      const skinById = new Map((SharedData.Skins_v4 || []).map(s => [s.SkinID, s]));
      let visualIds = [];
      const luckyWheels = SharedData.LuckySpinWheels || [];
      for (const w of luckyWheels) {
        const list = w && w.SpinVisualDropsList;
        if (Array.isArray(list)) {
          for (const x of list) {
            if (typeof x === 'string' && x.startsWith('SKIN')) visualIds.push(x);
          }
        }
      }
      // também procura em ShopDef.Gachas de sortuda / default
      for (const g of (SharedData.ShopDef?.Gachas || [])) {
        const list = g && (g.RotationItemList || g.SpinVisualDropsList);
        if (Array.isArray(list) && /lucky|sortuda|free.?spin|default/i.test(String(g.Id || g.Header || ''))) {
          for (const x of list) {
            if (typeof x === 'string' && x.startsWith('SKIN')) visualIds.push(x);
          }
        }
      }
      visualIds = [...new Set(visualIds)].filter(id => {
        const s = skinById.get(id);
        return s && !s.Hidden && skinVersionLte(skinClientVersion(s), CLIENT_MAX_VERSION);
      });

      // fallback: skins conhecidas do cliente
      let poolIds = visualIds;
      if (poolIds.length < 3) {
        poolIds = (SharedData.Skins_v4 || [])
          .filter(s => s && s.SkinID && s.SkinID !== 'SKIN1' && !s.Hidden
            && skinVersionLte(skinClientVersion(s), CLIENT_MAX_VERSION))
          .map(s => s.SkinID);
      }
      if (poolIds.length === 0) return res.status(500).json({ error: 'NO_SKINS_AVAILABLE' });

      const hadSkins = new Set(user.skins || []);
      const notOwned = poolIds.filter(id => !hadSkins.has(id));
      const pickFrom = notOwned.length > 0 ? notOwned : poolIds;
      const skinId = pickFrom[Math.floor(Math.random() * pickFrom.length)];

      let duplicateCurrency = null;
      let duplicateCurrencyAmount = 0;
      if (hadSkins.has(skinId)) {
        duplicateCurrency = 'dust';
        duplicateCurrencyAmount = 5;
        await UserModel.addBalance(user.deviceId, 'dust', 5);
      } else {
        await UserModel.addSkin(user.stumbleId, skinId);
      }

      const rewardEntry = {
        Amount: 1,
        DuplicateCurrency: duplicateCurrency,
        DuplicateCurrencyAmount: duplicateCurrencyAmount,
        NestedRewards: [],
        SourceType: 'LUCKY_SPIN',
        Type: 'SKIN',
        TypeInfo: skinId
      };

      await database.collections.Users.updateOne(
        { stumbleId: user.stumbleId },
        { $set: { lastLuckySpin: now, Rewards: [rewardEntry] } }
      );

      const updatedUser = await UserModel.findByStumbleId(user.stumbleId);

      const mapBalances = (balances = []) => balances.map(b => ({
        Amount: b.amount || 0,
        LastGiven: (b.lastGiven instanceof Date ? b.lastGiven.toISOString() : new Date(b.lastGiven || Date.now()).toISOString()),
        MaxAmount: b.maxAmount || 0,
        Name: b.name,
        SecondsPerUnit: b.secondsPerUnit || 0,
        SecondsSince: b.secondsSince || 0
      }));

      const settings = {
        FriendIsOnlinePush: true,
        InvitedToPartyPush: true,
        PartyInviteInGameToastNotification: true,
        PartyInviteToastNotification: true
      };

      const battlePassEnd = updatedUser.battlePass?.secondsToEnd
        ? new Date(Date.now() + (updatedUser.battlePass.secondsToEnd * 1000))
        : new Date();

      const userPayload = {
        Age: updatedUser.age || 0,
        Animations: updatedUser.animations || [],
        AvailableNewsVersion: updatedUser.availableNewsVersion || 0,
        Balances: mapBalances(updatedUser.balances || []),
        BanReason: '',
        BattlePass: {
          FreePassRewards: updatedUser.battlePass?.freePassRewards || [],
          HasPurchased: !!updatedUser.battlePass?.hasPurchased,
          PassID: updatedUser.battlePass?.passID || 0,
          PassTokens: updatedUser.battlePass?.passTokens || 0,
          PremiumPassRewards: updatedUser.battlePass?.premiumPassRewards || [],
          SecondsToEnd: updatedUser.battlePass?.secondsToEnd || 0,
          endTime: battlePassEnd.toISOString()
        },
        Country: updatedUser.country || 'BR',
        Created: updatedUser.creationDate ? updatedUser.creationDate.toISOString() : new Date().toISOString(),
        Crowns: updatedUser.crowns || 0,
        DeviceId: updatedUser.deviceId,
        Emotes: updatedUser.emotes || [],
        Experience: updatedUser.experience || 0,
        Footsteps: updatedUser.footsteps || [],
        FreePassRewards: updatedUser.freePassRewards || [],
        HasBattlePass: !!updatedUser.hasBattlePass,
        HiddenRating: updatedUser.hiddenRating || 0,
        Id: updatedUser.id || 0,
        Inventory: (updatedUser.inventory || []).map(i => ({ Amount: i.amount || 0, Item: i.item, ItemType: i.itemType })),
        IsBanned: !!updatedUser.isBanned,
        KidFriendlyMode: updatedUser.kidFriendlyMode || 0,
        LastLogin: updatedUser.lastLogin ? updatedUser.lastLogin.toISOString() : new Date().toISOString(),
        LastLuckySpin: now.toISOString(),
        LatestNewsIdBackend: updatedUser.latestNewsIdBackend || 0,
        MyOwnCode: updatedUser.MyOwnCode || '',
        NewsVersion: updatedUser.newsVersion || 0,
        PassTokens: updatedUser.passTokens || 0,
        PremiumPassRewards: updatedUser.premiumPassRewards || [],
        Region: updatedUser.region || 'SA',
        RewardID: 'deprecated',
        Rewards: [rewardEntry],
        SecondsSinceCreated: updatedUser.secondsSinceCreated || 0,
        SelectedSkin: updatedUser.equippedCosmetics?.skin || 'SKIN1',
        Settings: settings,
        SkillRating: updatedUser.skillRating || 0,
        Skins: updatedUser.skins || [],
        StumbleId: updatedUser.stumbleId,
        Token: updatedUser.token,
        Username: updatedUser.username,
        Version: updatedUser.version || '0'
      };

      userPayload.Rewards = [rewardEntry];
      Console.log('Economy', `purchaseLuckySpinWheel done: user=${user.stumbleId} skin=${skinId}`);
      return res.status(200).json({ User: userPayload, Rewards: [rewardEntry] });
    } catch (err) {
      Console.error('Economy', 'LuckySpinWheel error:', err);
      res.status(500).json({ error: 'INTERNAL_SERVER_ERROR' });
    }
  }

  static async purchaseDrop(req, res) {
    try {
      const { user } = req;
      const { itemId, count } = req.params;
      Console.log('Economy', `purchaseDrop start: user=${user.stumbleId} rarity=${itemId} count=${count}`);

      const photonJwt = "";

      const rarity = String(itemId || '').toUpperCase();
      const totalCount = Math.min(10, Math.max(1, parseInt(count || '1', 10) || 1));

      // Pool SEGURO: só skins que o cliente conhece (listas oficiais da loja/roleta).
      // Pegar "todas as COMMON do Skins_v4" gera Boxer Bone — o APK não tem o asset.
      const allSkins = Array.isArray(SharedData.Skins_v4) ? SharedData.Skins_v4 : [];
      const skinById = new Map(allSkins.map(s => [s.SkinID, s]));
      const safeIds = getClientSafeSkinIds();

      function findMobileLuckySpinOffer(shared) {
        if (Array.isArray(shared.LuckySpinWheels)) {
          for (const wheel of shared.LuckySpinWheels) {
            const platforms = Array.isArray(wheel.Platforms) ? wheel.Platforms : [];
            if (Array.isArray(wheel.SpinVisualDropsList) && (platforms.includes('android') || platforms.includes('ios'))) {
              return wheel;
            }
          }
        }
        for (const key of Object.keys(shared)) {
          const val = shared[key];
          if (Array.isArray(val)) {
            for (const el of val) {
              if (el && typeof el === 'object') {
                const platforms = Array.isArray(el.Platforms) ? el.Platforms : [];
                if (Array.isArray(el.SpinVisualDropsList) && (platforms.includes('android') || platforms.includes('ios'))) {
                  return el;
                }
              }
            }
          } else if (val && typeof val === 'object') {
            const platforms = Array.isArray(val.Platforms) ? val.Platforms : [];
            if (Array.isArray(val.SpinVisualDropsList) && (platforms.includes('android') || platforms.includes('ios'))) {
              return val;
            }
          }
        }
        return null;
      }

      const spinOffer = findMobileLuckySpinOffer(SharedData);
      const visualSkinIdsRaw = spinOffer
        ? (spinOffer.SpinVisualDropsList || []).filter(x => typeof x === 'string' && x.startsWith('SKIN'))
        : [];

      // 1) visual da roleta (da raridade), que o cliente conhece
      let visualSkinIds = visualSkinIdsRaw.filter(id => {
        if (!safeIds.has(id) || FREE_SKINS.includes(id)) return false;
        const s = skinById.get(id);
        if (!s || s.Hidden) return false;
        if ((s.Rarity || '').toUpperCase() !== rarity) return false;
        return true;
      });

      // 2) todas as skins SEGURAS da raridade (listas + SkinID <= CLIENT_MAX_SKIN_NUM)
      const byRaritySafe = [...safeIds].filter(id => {
        if (FREE_SKINS.includes(id)) return false;
        const s = skinById.get(id);
        return s && !s.Hidden && String(s.Rarity || '').toUpperCase() === rarity;
      });

      // Pool = união (variedade). byRaritySafe agora tem dezenas de comuns/raras antigas.
      let fullPool = [...new Set([...byRaritySafe, ...visualSkinIds])];
      if (fullPool.length === 0) {
        fullPool = [...safeIds].filter(id => !FREE_SKINS.includes(id));
      }
      Console.log('Economy', `purchaseDrop rarity=${rarity} visual=${visualSkinIds.length} safeRarity=${byRaritySafe.length} pool=${fullPool.length} maxSkinNum=${CLIENT_MAX_SKIN_NUM}`);

      const existingSkins = new Set(user.skins || []);
      const notOwned = fullPool.filter(id => !existingSkins.has(id));

      const picks = [];
      // 1) prioriza skins que o player ainda não tem
      const uniqueSource = notOwned.length > 0 ? [...notOwned] : [...fullPool];
      for (let i = 0; i < totalCount && uniqueSource.length > 0; i++) {
        const idx = Math.floor(Math.random() * uniqueSource.length);
        picks.push(uniqueSource.splice(idx, 1)[0]);
      }
      // 2) completa com aleatório do pool completo (com reposição)
      while (picks.length < totalCount && fullPool.length > 0) {
        picks.push(fullPool[Math.floor(Math.random() * fullPool.length)]);
      }

      const hadSkins = new Set(user.skins || []);
      const rewardDocs = [];
      let dustFromDup = 0;
      const skinsToAdd = [];

      for (const skinId of picks) {
        let duplicateCurrency = null;
        let duplicateCurrencyAmount = 0;
        if (hadSkins.has(skinId)) {
          duplicateCurrency = 'dust';
          duplicateCurrencyAmount = 5;
          dustFromDup += 5;
        } else {
          skinsToAdd.push(skinId);
          hadSkins.add(skinId);
        }
        // Type SKIN + TypeInfo real → cliente anima a fatia correspondente
        rewardDocs.push({
          Amount: 1,
          DuplicateCurrency: duplicateCurrency,
          DuplicateCurrencyAmount: duplicateCurrencyAmount,
          NestedRewards: [],
          SourceType: 'GACHA',
          Type: 'SKIN',
          TypeInfo: skinId
        });
      }

      for (const id of skinsToAdd) await UserModel.addSkin(user.stumbleId, id);
      if (dustFromDup > 0) await UserModel.addBalance(user.deviceId, 'dust', dustFromDup);

      await database.collections.Users.updateOne(
        { stumbleId: user.stumbleId },
        { $set: { Rewards: rewardDocs } }
      );
      Console.log('Economy', `purchaseDrop picks=${picks.join(',')} new=${skinsToAdd.length} dups=${picks.length - skinsToAdd.length}`);

      const updatedUser = await UserModel.findByStumbleId(user.stumbleId);

      const battlePassEnd = updatedUser.battlePass?.secondsToEnd
        ? new Date(Date.now() + (updatedUser.battlePass.secondsToEnd * 1000))
        : new Date();

      const mapBalances = (balances = []) => balances.map(b => ({
        Amount: b.amount || 0,
        LastGiven: (b.lastGiven instanceof Date ? b.lastGiven.toISOString() : new Date(b.lastGiven || Date.now()).toISOString()),
        MaxAmount: b.maxAmount || 0,
        Name: b.name,
        SecondsPerUnit: b.secondsPerUnit || 0,
        SecondsSince: b.secondsSince || 0
      }));

      const settings = {
        FriendIsOnlinePush: true,
        InvitedToPartyPush: true,
        PartyInviteInGameToastNotification: true,
        PartyInviteToastNotification: true
      };

      const userPayload = {
        Age: updatedUser.age || 0,
        Animations: updatedUser.animations || [],
        AvailableNewsVersion: updatedUser.availableNewsVersion || 0,
        Balances: mapBalances(updatedUser.balances || []),
        BanReason: '',
        BattlePass: {
          FreePassRewards: updatedUser.battlePass?.freePassRewards || [],
          HasPurchased: !!updatedUser.battlePass?.hasPurchased,
          PassID: updatedUser.battlePass?.passID || 0,
          PassTokens: updatedUser.battlePass?.passTokens || 0,
          PremiumPassRewards: updatedUser.battlePass?.premiumPassRewards || [],
          SecondsToEnd: updatedUser.battlePass?.secondsToEnd || 0,
          endTime: battlePassEnd.toISOString()
        },
        Country: updatedUser.country || 'BR',
        Created: updatedUser.creationDate ? updatedUser.creationDate.toISOString() : new Date().toISOString(),
        Crowns: updatedUser.crowns || 0,
        DeviceId: updatedUser.deviceId,
        Emotes: updatedUser.emotes || [],
        Experience: updatedUser.experience || 0,
        Footsteps: updatedUser.footsteps || [],
        FreePassRewards: updatedUser.freePassRewards || [],
        HasBattlePass: !!updatedUser.hasBattlePass,
        HiddenRating: updatedUser.hiddenRating || 0,
        Id: updatedUser.id || 0,
        Inventory: (updatedUser.inventory || []).map(i => ({ Amount: i.amount || 0, Item: i.item, ItemType: i.itemType })),
        IsBanned: !!updatedUser.isBanned,
        KidFriendlyMode: updatedUser.kidFriendlyMode || 0,
        LastLogin: updatedUser.lastLogin ? updatedUser.lastLogin.toISOString() : new Date().toISOString(),
        LastLuckySpin: updatedUser.lastLuckySpin ? updatedUser.lastLuckySpin.toISOString() : new Date(Date.now() - 86400000).toISOString(),
        LatestNewsIdBackend: updatedUser.latestNewsIdBackend || 0,
        MyOwnCode: updatedUser.MyOwnCode || '',
        NewsVersion: updatedUser.newsVersion || 0,
        PassTokens: updatedUser.passTokens || 0,
        PremiumPassRewards: updatedUser.premiumPassRewards || [],
        Region: updatedUser.region || 'SA',
        RewardID: 'deprecated',
        Rewards: updatedUser.Rewards || [],
        SecondsSinceCreated: updatedUser.secondsSinceCreated || 0,
        SelectedSkin: updatedUser.equippedCosmetics?.skin || 'SKIN1',
        Settings: settings,
        SkillRating: updatedUser.skillRating || 0,
        Skins: updatedUser.skins || [],
        StumbleId: updatedUser.stumbleId,
        Token: updatedUser.token,
        Username: updatedUser.username,
        Version: updatedUser.version || '0'
      };

      const featureFlagsWorking = [
        'age-request',
        'Consensus',
        'CustomParty',
        'EndOfMatchRewardedVideo',
        'GamePlayInGameNotifications',
        'HelpshiftConversation',
        'LocalNotifications',
        'MatchmakingFilter',
        'NewMatchmaking',
        'Pusher',
        'TournamentsX',
        'TournamentsXMeta',
        'QuantumSystemManagement',
        'RemoteLocalizations',
        'RoomManagementConsole',
        'TransferAppleIdAuthorization'
      ];

      userPayload.Rewards = rewardDocs;
      const response = {
        FeatureFlags: featureFlagsWorking,
        PhotonJwt: photonJwt,
        TermsOfServiceAccepted: true,
        Timestamp: new Date().toISOString(),
        User: userPayload,
        Rewards: rewardDocs
      };

      Console.log('Economy', `purchaseDrop done: user=${user.stumbleId} picks=${picks.length}`);
      const wantsCompression = String(req.headers['use_response_compression'] || '').toLowerCase() === 'true' && String(req.headers['accept-encoding'] || '').includes('gzip');
      if (wantsCompression) {
        const buf = zlib.gzipSync(Buffer.from(JSON.stringify(response)));
        res.set('Content-Encoding', 'gzip');
        res.set('Content-Type', 'application/json');
        return res.status(200).send(buf);
      }
      return res.status(200).json(response);
    } catch (err) {
      Console.error('Economy', 'PurchaseDrop error:', err);
      res.status(500).json({ error: 'INTERNAL_SERVER_ERROR' });
    }
  }

  static async giveCurrency(req, res) {
    try {
      const { currencyType, amount } = req.params;
      const { user } = req;
      Console.log('Economy', `giveCurrency start: user=${user.stumbleId} type=${currencyType} amount=${amount}`);

      const currencyMap = {
        Gems: 'gems',
        Gold: 'coins',
        Dust: 'dust',
        FreeSpins: 'default_free_spins',
        AdSpins: 'default_free_ad_spins'
      };

      const resolvedCurrency = currencyMap[currencyType] || currencyType;
      const userBalanceNames = (user.balances || []).map(b => b.name);
      const isKnownCurrency = userBalanceNames.includes(resolvedCurrency);
      if (!isKnownCurrency) {
        return res.status(400).json({ error: 'INVALID_CURRENCY' });
      }

      const parsedAmount = parseInt(amount);
      if (isNaN(parsedAmount) || Math.abs(parsedAmount) > 1000) {
        return res.status(400).json({ error: 'INVALID_AMOUNT' });
      }

      await UserModel.addBalance(user.deviceId, resolvedCurrency, parsedAmount);
      const updatedUser = await UserModel.findByStumbleId(user.stumbleId);

      Console.log('Economy', `giveCurrency done: user=${user.stumbleId} type=${resolvedCurrency} amount=${parsedAmount}`);
      res.json({
        success: true,
        user: updatedUser,
        currencyAdded: { type: resolvedCurrency, amount: parsedAmount }
      });
    } catch (err) {
      Console.error('Economy', 'GiveCurrency error:', err);
      res.status(500).json({ error: 'INTERNAL_SERVER_ERROR' });
    }
  }
}


class AnalyticsController {
  static async analytic(req, res) {
    try {
      const { user } = req;
      const { type, message } = req.body;

      if (!type || !message) {
        return res.status(400).json({ message: 'Type and message are required' });
      }

      await database.collections.Analytics.insertOne({
        DeviceId: user.deviceId,
        type,
        message,
        timestamp: new Date()
      });
      Console.log("Analytics", `Received analytic from user ${user.username}: [${type}] ${message}`);
      res.status(200).json("OK");
    } catch (err) {
      Console.error("Analytics", "Error:", err);
      res.status(500).json("Error");
    }
  }
}

class FriendsController {
  static async add(req, res) {
    try {
      const { UserId } = req.body;
      const { user } = req;

      if (!UserId) return res.status(400).json({ message: 'UserId is required' });

      const friend = await UserModel.findById(UserId);
      if (!friend) return res.status(404).json({ message: 'User not found' });
      if (friend.stumbleId === user.stumbleId) return res.status(400).json({ message: 'Invalid user' });

      if ((user.friends || []).includes(friend.stumbleId)) {
        return res.status(409).json({ message: 'Already friends' });
      }

      await database.collections.Users.updateOne(
        { stumbleId: user.stumbleId },
        { $addToSet: { friends: friend.stumbleId } }
      );

      await database.collections.Users.updateOne(
        { stumbleId: friend.stumbleId },
        { $addToSet: { friends: user.stumbleId } }
      );

      const updatedUser = await UserModel.findByStumbleId(user.stumbleId);
      return res.status(200).json(updatedUser.userProfile);
    } catch (err) {
      console.error('Friends Add error:', err);
      return res.status(500).json({ message: 'Internal server error' });
    }
  }

  static async request(req, res) {
    try {
      const { UserId } = req.body;
      const { user } = req;

      if (!UserId) return res.status(400).json({ message: 'UserId is required' });

      const toUser = await UserModel.findById(UserId);
      if (!toUser) return res.status(404).json({ message: 'User not found' });
      if (toUser.stumbleId === user.stumbleId) return res.status(400).json({ message: 'Invalid user' });

      if ((user.sentFriendRequests || []).includes(toUser.stumbleId)) {
        return res.status(409).json({ message: 'Request already sent' });
      }

      await database.collections.Users.updateOne(
        { stumbleId: user.stumbleId },
        { $addToSet: { sentFriendRequests: toUser.stumbleId } }
      );

      await database.collections.Users.updateOne(
        { stumbleId: toUser.stumbleId },
        { $addToSet: { receivedFriendRequests: user.stumbleId } }
      );

      const updatedUser = await UserModel.findByStumbleId(user.stumbleId);
      return res.status(200).json(updatedUser.userProfile);
    } catch (err) {
      console.error('Friends Request error:', err);
      return res.status(500).json({ message: 'Internal server error' });
    }
  }

  static async accept(req, res) {
    try {
      const { UserId } = req.body;
      const { user } = req;

      if (!UserId) return res.status(400).json({ message: 'UserId is required' });

      const fromUser = await UserModel.findById(UserId);
      if (!fromUser) return res.status(404).json({ message: 'User not found' });

      if (!(user.receivedFriendRequests || []).includes(fromUser.stumbleId)) {
        return res.status(404).json({ message: 'No friend request found' });
      }

      await database.collections.Users.updateOne(
        { stumbleId: user.stumbleId },
        {
          $pull: { receivedFriendRequests: fromUser.stumbleId },
          $addToSet: { friends: fromUser.stumbleId }
        }
      );

      await database.collections.Users.updateOne(
        { stumbleId: fromUser.stumbleId },
        {
          $pull: { sentFriendRequests: user.stumbleId },
          $addToSet: { friends: user.stumbleId }
        }
      );

      const updatedUser = await UserModel.findByStumbleId(user.stumbleId);
      return res.status(200).json(updatedUser.userProfile);
    } catch (err) {
      console.error('Friends Accept error:', err);
      return res.status(500).json({ message: 'Internal server error' });
    }
  }

  static async reject(req, res) {
    try {
      const { UserId } = req.body;
      const { user } = req;

      if (!UserId) return res.status(400).json({ message: 'UserId is required' });

      const fromUser = await UserModel.findById(UserId);
      if (!fromUser) return res.status(404).json({ message: 'User not found' });

      if (!(user.receivedFriendRequests || []).includes(fromUser.stumbleId)) {
        return res.status(404).json({ message: 'No friend request found' });
      }

      await database.collections.Users.updateOne(
        { stumbleId: user.stumbleId },
        { $pull: { receivedFriendRequests: fromUser.stumbleId } }
      );

      await database.collections.Users.updateOne(
        { stumbleId: fromUser.stumbleId },
        { $pull: { sentFriendRequests: user.stumbleId } }
      );

      const updatedUser = await UserModel.findByStumbleId(user.stumbleId);
      return res.status(200).json(updatedUser.userProfile);
    } catch (err) {
      console.error('Friends Reject error:', err);
      return res.status(500).json({ message: 'Internal server error' });
    }
  }

  static async cancel(req, res) {
    try {
      const { UserId } = req.body;
      const { user } = req;

      if (!UserId) return res.status(400).json({ message: 'UserId is required' });

      const toUser = await UserModel.findById(UserId);
      if (!toUser) return res.status(404).json({ message: 'User not found' });

      if (!(user.sentFriendRequests || []).includes(toUser.stumbleId)) {
        return res.status(404).json({ message: 'No friend request found' });
      }

      await database.collections.Users.updateOne(
        { stumbleId: user.stumbleId },
        { $pull: { sentFriendRequests: toUser.stumbleId } }
      );

      await database.collections.Users.updateOne(
        { stumbleId: toUser.stumbleId },
        { $pull: { receivedFriendRequests: user.stumbleId } }
      );

      const updatedUser = await UserModel.findByStumbleId(user.stumbleId);
      return res.status(200).json(updatedUser.userProfile);
    } catch (err) {
      console.error('Friends Cancel error:', err);
      return res.status(500).json({ message: 'Internal server error' });
    }
  }

  static async list(req, res) {
    try {
      const { user } = req;

      const friends = await database.collections.Users.find({
        stumbleId: { $in: user.friends || [] }
      }).project({
        userProfile: 1,
        lastLogin: 1
      }).toArray();

      const onlineThreshold = 5 * 60 * 1000; // 5 minutos
      const now = Date.now();

      return res.status(200).json({
        friends: friends.map(f => ({
          ...f.userProfile,
          isOnline: f.lastLogin ? (now - new Date(f.lastLogin).getTime()) < onlineThreshold : false
        }))
      });
    } catch (err) {
      console.error('Friends List error:', err);
      return res.status(500).json({ message: 'Internal server error' });
    }
  }

  static async pending(req, res) {
    try {
      const { user } = req;

      const pendingUsers = await database.collections.Users.find({
        stumbleId: { $in: user.receivedFriendRequests || [] }
      }).project({
        userProfile: 1
      }).toArray();

      return res.status(200).json(pendingUsers.map(u => u.userProfile));
    } catch (err) {
      Console.error('Friends', 'Friends Pending error:', err);
      return res.status(500).json({ message: 'Internal server error' });
    }
  }

  static async remove(req, res) {
    try {
      const { UserId } = req.params;
      const { user } = req;

      if (!UserId) return res.status(400).json({ message: 'UserId is required' });

      const friend = await UserModel.findById(UserId);
      if (!friend) return res.status(404).json({ message: 'User not found' });

      if (!(user.friends || []).includes(friend.stumbleId)) {
        return res.status(404).json({ message: 'Not friends' });
      }

      await database.collections.Users.updateOne(
        { stumbleId: user.stumbleId },
        { $pull: { friends: friend.stumbleId } }
      );

      await database.collections.Users.updateOne(
        { stumbleId: friend.stumbleId },
        { $pull: { friends: user.stumbleId } }
      );

      const updatedUser = await UserModel.findByStumbleId(user.stumbleId);
      return res.status(200).json(updatedUser.userProfile);
    } catch (err) {
      Console.error('Friends', 'Friends Remove error:', err);
      return res.status(500).json({ message: 'Internal server error' });
    }
  }

  static async search(req, res) {
    try {
      const { UserName } = req.body;

      if (!UserName || UserName.length < 3) {
        Console.log("Friends", `Invalid UserName: ${UserName}`);
        return res.status(400).json({ message: 'UserName must be at least 3 characters' });
      }

      const user = await database.collections.Users.findOne(
        { username: { $regex: escapeRegex(UserName), $options: 'i' } },
        { projection: { userProfile: 1 } }
      );

      if (!user) {
        Console.log("Friends", `User not found: ${UserName}`);
        return res.status(404).json({ message: 'User not found' });
      }

      return res.status(200).json(user.userProfile);
    } catch (err) {
      Console.error('Friends', 'Friends Search error:', err);
      return res.status(500).json({ message: 'Internal server error' });
    }
  }
}


class NewsController {
  static async GetNews(req, res) {
    try {
      const newsList = await database.collections.News
        .find()
        .sort({ timestamp: -1 })
        .toArray();

      const news = newsList.map(news => {
        const ts = news.timestamp;
        const isMs = ts > 9999999999;
        const date = new Date(isMs ? ts : ts * 1000);

        return {
          Header: news.header,
          Message: news.message,
          Date: date.toLocaleString('en-US', {
            timeZone: 'UTC',
            year: 'numeric',
            month: '2-digit',
            day: '2-digit',
            hour: '2-digit',
            minute: '2-digit'
          })
        };
      });

      res.json(news);
    } catch (err) {
      Console.error('News', 'Get error:', err);
      res.status(500).json({ message: 'Error fetching news' });
    }
  }
}

class MissionsController {
  static async getMissions(req, res) {
    try {
      const { user } = req;

      const now = new Date();
      const activeMission = (SharedData.MissionObjectives || []).find(m =>
        new Date(m.StartDate) <= now && new Date(m.EndDate) >= now
      ) || (SharedData.MissionObjectives || [])[0];

      const missions = (SharedData.MissionObjectives || []).map(mission => ({
        missionId: mission.Id,
        missionActive: new Date(mission.StartDate) <= now && new Date(mission.EndDate) >= now,
        rewardsClaimed: false,
        requirementProgressions: []
      }));

      res.json({
        missionObjectiveProgressionUpdated: {
          missionObjectiveId: activeMission?.Id || "",
          currentPoints: 0,
          milestoneProgressions: (activeMission?.Milestones || []).map(milestone => ({
            milestoneId: milestone.MilestoneId,
            claimed: (user.claimedMilestones || []).includes(`${activeMission.Id}:${milestone.MilestoneId}`)
          }))
        },
        missionsProgressionsUpdated: missions
      });
    } catch (err) {
      Console.error('Missions', 'Get error:', err);
      res.status(500).json({ message: 'Internal server error' });
    }
  }

  static async claimMissionReward(req, res) {
    try {
      const { user } = req;
      const { missionId } = req.params;

      const mission = SharedData.MissionObjectives
        .flatMap(m => m.Requirements.map(r => ({ ...r, missionId: m.Id })))
        .find(m => m.missionId === missionId);

      if (!mission) {
        return res.status(404).json({ message: 'Mission not found' });
      }

      const claim = await database.collections.Users.updateOne(
        { stumbleId: user.stumbleId, claimedMissions: { $ne: missionId } },
        { $addToSet: { claimedMissions: missionId } }
      );
      if (!claim.modifiedCount) return res.status(400).json({ message: 'Already claimed' });

      const rewards = mission.Rewards || [];
      for (const reward of rewards) {
        if (reward.type === 'CURRENCY') {
          await UserModel.addBalance(user.deviceId, reward.typeInfo, reward.amount);
        }
      }

      const updatedUser = await UserModel.findByDeviceId(user.deviceId);
      res.json({
        User: updatedUser,
        Rewards: rewards,
        message: 'Rewards claimed successfully'
      });
    } catch (err) {
      Console.error('Missions', 'Claim error:', err);
      res.status(500).json({ message: 'Internal server error' });
    }
  }

  static async claimMilestoneReward(req, res) {
    try {
      const { user } = req;
      const { objectiveId, milestoneId } = req.params;

      const objective = SharedData.MissionObjectives.find(m => m.Id === objectiveId);
      if (!objective) {
        return res.status(404).json({ message: 'Objective not found' });
      }

      const milestone = objective.Milestones.find(m => m.MilestoneId === milestoneId);
      if (!milestone) {
        return res.status(404).json({ message: 'Milestone not found' });
      }

      const key = `${objectiveId}:${milestoneId}`;
      const claim = await database.collections.Users.updateOne(
        { stumbleId: user.stumbleId, claimedMilestones: { $ne: key } },
        { $addToSet: { claimedMilestones: key } }
      );
      if (!claim.modifiedCount) return res.status(400).json({ message: 'Already claimed' });

      const rewards = milestone.Rewards || [];
      for (const reward of rewards) {
        if (reward.type === 'CURRENCY') {
          await UserModel.addBalance(user.deviceId, reward.typeInfo, reward.amount);
        }
      }

      const updatedUser = await UserModel.findByDeviceId(user.deviceId);
      res.json({
        User: updatedUser,
        Rewards: rewards,
        message: 'Milestone rewards claimed successfully'
      });
    } catch (err) {
      Console.error('Missions', 'Claim milestone error:', err);
      res.status(500).json({ message: 'Internal server error' });
    }
  }
}

// ===== Mini Ranked: x1 / x2 / x3 / solo (torneios) =====
const MINI_RANKED_LEVELS = ["level19_block", "eventlevel13_block_legendary"];
function createMiniRankedTournament(id, nameKey, descriptionKey, players, priority) {
  const color = "#328bffff";
  return {
    id,
    type: 1,
    isEnabled: true,
    minVersion: "0.64",
    startTime: new Date(),
    endTime: new Date(Date.now() + 5 * 365 * 24 * 60 * 60 * 1000),
    nameKey,
    descriptionKey,
    listItemBackgroundImage: "STPBlockDash_Background_Image_Tournaments_Card",
    detailsPanelBackgroundImage: "STPBlockDash_Background_Image_Tournaments",
    prizeBannerColour: color,
    headerColour: color,
    mapListGradientColourTop: color,
    mapListGradientColourBottom: color,
    listPriority: priority,
    minPlayers: players,
    maxPlayers: players,
    maxRounds: 1,
    minMatchmakingSeconds: 5,
    entryCurrencyType: "gems",
    entryCurrencyCost: 0,
    entryCurrencyType2: "tournament_ticket_legendary",
    entryCurrencyCost2: 0,
    areEmotesRestricted: false,
    prohibitedEmotes: [],
    detailsPanelBorderColourTop: color,
    detailsPanelBorderColourBottom: color,
    colourData: {
      detailsPanelMainColour: color,
      detailsPanelBorderColour: color,
      headerGradientRight: color,
      headerGradientLeft: color,
      infoWidgetsGradientRight: color,
      infoWidgetsGradientLeft: color,
      infoWidgetsBorderColour: color
    },
    rounds: [
      {
        roundOrder: 1,
        maxPlayersToProgress: 1,
        minPlayersPerMatch: players,
        maxPlayersPerMatch: players,
        areLevelsRestricted: true,
        permittedLevels: MINI_RANKED_LEVELS
      }
    ],
    awards: [
      { placementRangeLowest: 1, placementRangeHighest: 1, awardId: 4, type: "CURRENCY", amount: 100, awardJson: { name: "gems" } },
      { placementRangeLowest: 1, placementRangeHighest: 1, awardId: 2, type: "CURRENCY", amount: 15, awardJson: { name: "trophies" } }
    ]
  };
}

class TournamentXController {
  static tournaments = [
    {
      id: 1,
      type: 1,
      isEnabled: true,
      minVersion: "0.64",
      startTime: new Date(),
      endTime: new Date(Date.now() + 5 * 365 * 24 * 60 * 60 * 1000),
      nameKey: "BD 1v1 Duel",
      descriptionKey: "Prove your skills in 1v1 matches, win games, win prizes!",
      listItemBackgroundImage: "Punchapalooza_Background_Image_Tournaments_Card",
      detailsPanelBackgroundImage: "Punchapalooza_Background_Image_Tournaments",
prizeBannerColour: "#4FC3FF",
headerColour: "#6FD0FF",
mapListGradientColourTop: "#8BDFFF",
mapListGradientColourBottom: "#3BA8FF",
      listPriority: 1,
      minPlayers: 2,
      maxPlayers: 2,
      maxRounds: 1,
      minMatchmakingSeconds: 5,
      entryCurrencyType: "gems",
      entryCurrencyCost: 50,
      entryCurrencyType2: "dust",
      entryCurrencyCost2: 1,
      areEmotesRestricted: true,
      prohibitedEmotes: [2, 4, 5, 6],
detailsPanelBorderColourTop: "#6FD0FF",
detailsPanelBorderColourBottom: "#3BA8FF",
colourData: {
  detailsPanelMainColour: "#4FC3FF",
  detailsPanelBorderColour: "#6FD0FF",
  headerGradientRight: "#4FC3FF",
  headerGradientLeft: "#6FD0FF",
  infoWidgetsGradientRight: "#4FC3FF",
  infoWidgetsGradientLeft: "#3BA8FF",
  infoWidgetsBorderColour: "#6FD0FF"
},

      rounds: [
        {
          roundOrder: 1,
          maxPlayersToProgress: 1,
          minPlayersPerMatch: 2,
          maxPlayersPerMatch: 5,
          areLevelsRestricted: true,
          permittedLevels: ["level19_block"]
        }
      ],
      awards: [
        {
          placementRangeLowest: 1,
          placementRangeHighest: 1,
          awardId: 4,
          type: "CURRENCY",
          amount: 100,
          awardJson: { name: "gems" }
        },
        {
          placementRangeLowest: 1,
          placementRangeHighest: 1,
          awardId: 2,
          type: "CURRENCY", 
          amount: 15,
          awardJson: { name: "trophies" }
        }
      ]
    },
    {
      id: 2,
      type: 1,
      isEnabled: true,
      minVersion: "0.64",
      startTime: new Date(),
      endTime: new Date(Date.now() + 5 * 365 * 24 * 60 * 60 * 1000),
      nameKey: "LBD 1v1 Duel",
      descriptionKey: "Compete in free-for-all matches, be the last one standing to win!",
      listItemBackgroundImage: "STPBlockDash_Background_Image_Tournaments_Card",
      detailsPanelBackgroundImage: "STPBlockDash_Background_Image_Tournaments",
prizeBannerColour: "#328bffff",
headerColour: "#328bffff",
mapListGradientColourTop: "#328bffff",
mapListGradientColourBottom: "#328bffff",
      listPriority: 2,
      minPlayers: 2,
      maxPlayers: 4,
      maxRounds: 1,
      minMatchmakingSeconds: 10,
      entryCurrencyType: "gems",
      entryCurrencyCost: 50,
      entryCurrencyType2: "tournament_ticket_legendary",
      entryCurrencyCost2: 1,
      areEmotesRestricted: true,
      prohibitedEmotes: [2, 4, 5, 6],
detailsPanelBorderColourTop: "#328bffff",
detailsPanelBorderColourBottom: "#328bffff",
colourData: {
  detailsPanelMainColour: "#328bffff",
  detailsPanelBorderColour: "#328bffff",
  headerGradientRight: "#328bffff",
  headerGradientLeft: "#328bffff",
  infoWidgetsGradientRight: "#328bffff",
  infoWidgetsGradientLeft: "#328bffff",
  infoWidgetsBorderColour: "#328bffff"
},

      rounds: [
        {
          roundOrder: 1,
          maxPlayersToProgress: 1,
          minPlayersPerMatch: 2,
          maxPlayersPerMatch: 5,
          areLevelsRestricted: true,
          permittedLevels: ["eventlevel13_block_legendary"]
        }
      ],
      awards: [
        {
          placementRangeLowest: 1,
          placementRangeHighest: 1,
          awardId: 4,
          type: "CURRENCY",
          amount: 500,
          awardJson: { name: "gems" }
        },
        {
          placementRangeLowest: 1,
          placementRangeHighest: 1,
          awardId: 2,
          type: "CURRENCY",
          amount: 50,
          awardJson: { name: "trophies" }
        },
        {
          placementRangeLowest: 1,
          placementRangeHighest: 1,
          awardId: 3,
          type: "CURRENCY",
          amount: 5,
          awardJson: { name: "crowns" }
        }
      ]
    },
    {
      id: 54,
      type: 1,
      isEnabled: true,
      minVersion: "0.64",
      startTime: new Date(),
      endTime: new Date(Date.now() + 5 * 365 * 24 * 60 * 60 * 1000),
      nameKey: "1v1 RC MAPS",
      descriptionKey: "Race through challenging RC maps, be the first to cross the finish line!",
      listItemBackgroundImage: "Race_Background_Image_Tournaments_Card",
      detailsPanelBackgroundImage: "Race_Background_Image_Tournaments",
prizeBannerColour: "#29ffdb3b",
headerColour: "#32ffd3ff",
mapListGradientColourTop: "#5bffb2ff",
mapListGradientColourBottom: "#3cffffff",
      listPriority: 2,
      minPlayers: 2,
      maxPlayers: 2,
      maxRounds: 1,
      minMatchmakingSeconds: 10,
      entryCurrencyType: "gems",
      entryCurrencyCost: 50,
      entryCurrencyType2: "tournament_ticket_legendary",
      entryCurrencyCost2: 1,
      areEmotesRestricted: true,
      prohibitedEmotes: [1, 2, 4, 5, 6, 7, 8, 9, 10],
detailsPanelBorderColourTop: "#6EC9FF",
detailsPanelBorderColourBottom: "#3DA6FF",
colourData: {
  detailsPanelMainColour: "#55BFFF",
  detailsPanelBorderColour: "#66CCFF",
  headerGradientRight: "#3DA6FF",
  headerGradientLeft: "#8ED8FF",
  infoWidgetsGradientRight: "#4BB7FF",
  infoWidgetsGradientLeft: "#9BE1FF",
  infoWidgetsBorderColour: "#8ED8FF"
},
      rounds: [
        {
          roundOrder: 1,
          maxPlayersToProgress: 1,
          minPlayersPerMatch: 2,
          maxPlayersPerMatch: 2,
          areLevelsRestricted: true,
          permittedLevels: ["level3_ice", "level5_pivot", "level14_slide", "level16_temple"]
        }
      ],
      awards: [
        {
          placementRangeLowest: 1,
          placementRangeHighest: 1,
          awardId: 4,
          type: "CURRENCY",
          amount: 500,
          awardJson: { name: "gems" }
        },
        {
          placementRangeLowest: 1,
          placementRangeHighest: 1,
          awardId: 2,
          type: "CURRENCY",
          amount: 50,
          awardJson: { name: "trophies" }
        },
        {
          placementRangeLowest: 1,
          placementRangeHighest: 1,
          awardId: 3,
          type: "CURRENCY",
          amount: 5,
          awardJson: { name: "crowns" }
        }
      ]
    },
    createMiniRankedTournament(61, "Mini Ranked x1", "Duelo 1 contra 1 nos mapas Block Dash e Block Dash Legendary.", 2, 3),
    createMiniRankedTournament(62, "Mini Ranked x2", "Partida 2 contra 2 (4 jogadores) nos mapas Block Dash e Block Dash Legendary.", 4, 4),
    createMiniRankedTournament(63, "Mini Ranked x3", "Partida 3 contra 3 (6 jogadores) nos mapas Block Dash e Block Dash Legendary.", 6, 5),
    createMiniRankedTournament(64, "Mini Ranked Solo", "Todos contra todos com 4 jogadores nos mapas Block Dash e Block Dash Legendary.", 4, 6)
  ];

  static seasons = [
    {
      awards: [
        { amount: 1, awardId: 1, awardJson: { id: "SKIN217" }, type: "SKIN", xp: 5 },
        { amount: 100, awardId: 2, awardJson: { name: "gems" }, type: "CURRENCY", xp: 10 },
        { amount: 1, awardId: 3, awardJson: { id: "SKIN438" }, type: "SKIN", xp: 15 },
        { amount: 1, awardId: 4, awardJson: { id: "Emote047_XmasSkull" }, type: "EMOTE", xp: 20 },
        { amount: 50, awardId: 5, awardJson: { name: "dust" }, type: "CURRENCY", xp: 25 },
        { amount: 1, awardId: 6, awardJson: { id: "emote_thumb" }, type: "EMOTE", xp: 30 },
        { amount: 50, awardId: 7, awardJson: { name: "dust" }, type: "CURRENCY", xp: 35 },
        { amount: 1, awardId: 8, awardJson: { id: "SKIN210" }, type: "SKIN", xp: 40 },
        { amount: 1, awardId: 9, awardJson: { id: "Emote060_HoldingTears" }, type: "EMOTE", xp: 45 },
        { amount: 1, awardId: 10, awardJson: { id: "SKIN123" }, type: "SKIN", xp: 50 },
        { amount: 20, awardId: 11, awardJson: { name: "gems" }, type: "CURRENCY", xp: 55 },
        { amount: 1, awardId: 12, awardJson: { id: "Emote032_RedCard" }, type: "EMOTE", xp: 60 },
        { amount: 50, awardId: 13, awardJson: { name: "dust" }, type: "CURRENCY", xp: 65 },
        { amount: 1, awardId: 14, awardJson: { id: "SKIN148" }, type: "SKIN", xp: 70 },
        { amount: 1, awardId: 15, awardJson: { id: "emote_dab" }, type: "EMOTE", xp: 75 },
        { amount: 75, awardId: 16, awardJson: { name: "dust" }, type: "CURRENCY", xp: 80 },
        { amount: 20, awardId: 17, awardJson: { name: "gems" }, type: "CURRENCY", xp: 85 },
        { amount: 1, awardId: 18, awardJson: { id: "emote_go" }, type: "EMOTE", xp: 90 },
        { amount: 50, awardId: 19, awardJson: { name: "dust" }, type: "CURRENCY", xp: 95 },
        { amount: 1, awardId: 20, awardJson: { id: "SKIN365" }, type: "SKIN", xp: 100 },
        { amount: 10, awardId: 21, awardJson: { name: "gems" }, type: "CURRENCY", xp: 105 },
        { amount: 50, awardId: 22, awardJson: { name: "gems" }, type: "CURRENCY", xp: 110 },
        { amount: 1, awardId: 23, awardJson: { id: "emote_skull" }, type: "EMOTE", xp: 115 },
        { amount: 1, awardId: 24, awardJson: { id: "SKIN195" }, type: "SKIN", xp: 120 },
        { amount: 50, awardId: 25, awardJson: { name: "dust" }, type: "CURRENCY", xp: 125 },
        { amount: 20, awardId: 26, awardJson: { name: "gems" }, type: "CURRENCY", xp: 130 },
        { amount: 1, awardId: 27, awardJson: { id: "SKIN51" }, type: "SKIN", xp: 135 },
        { amount: 1, awardId: 28, awardJson: { id: "Emote057_PartyPop" }, type: "EMOTE", xp: 140 },
        { amount: 50, awardId: 29, awardJson: { name: "dust" }, type: "CURRENCY", xp: 145 },
        { amount: 1, awardId: 30, awardJson: { id: "SKIN444" }, type: "SKIN", xp: 150 },
        { amount: 1, awardId: 999, awardJson: { id: "SKIN375" }, type: "SKIN", xp: 999 }
      ],
      backgroundImageKey: "",
      descriptionKey: "",
      endTime: new Date(Date.now() + 5 * 365 * 24 * 60 * 60 * 1000).toISOString().slice(0, 19),
      id: 1,
      isEnabled: true,
      nameKey: "TOURNAMENTS",
      startTime: "2024-03-06T10:00:00"
    }
  ];

  static getSeasons(req, res) {
    try {
      res.status(200).json(TournamentXController.seasons);
    } catch (err) {
      res.status(500).json({ message: "erro interno" });
    }
  }

  static generateEncryptedEntry(partyData, userData) {
    const dataToEncrypt = {
      partyId: partyData.partyId,
      tournamentId: partyData.tournamentId,
      userId: userData.id,
      stumbleId: userData.stumbleId,
      username: userData.username,
      timestamp: Date.now(),
      players: partyData.players.map(p => ({
        stumbleId: p.stumbleId,
        username: p.username
      }))
    };

    const jsonString = JSON.stringify(dataToEncrypt);
    return CryptoUtils.Encrypt(jsonString);
  }

  // ===== DIAGNOSTICO temporario: /debug/torneio/N troca a lista enviada ao jogo =====
  static debugVariant = 0;

  static getDebugList() {
    const all = TournamentXController.tournaments;
    const v = TournamentXController.debugVariant || 0;
    if (v === 0) return all;
    if (v === 4) return [JSON.parse(JSON.stringify(all.find(t => t.id === 1)))];
    const t = JSON.parse(JSON.stringify(all.find(t => t.id === 61)));
    if (v === 1) { t.awards = []; t.entryCurrencyType2 = ""; t.entryCurrencyCost2 = 0; }
    if (v === 2) { t.entryCurrencyType2 = ""; t.entryCurrencyCost2 = 0; }
    if (v === 3) { t.awards = []; }
    if (v === 6) { t.entryCurrencyType2 = ""; t.entryCurrencyCost2 = 0; t.awards = [t.awards[0]]; }
    if (v === 5) { t.awards = []; t.entryCurrencyType2 = ""; t.entryCurrencyCost2 = 0; t.rounds[0].permittedLevels = ["level19_block"]; }
    return [t];
  }

  static  getActive(req, res) {
    try {
      const now = new Date();
      res.status(200).json({ AreAdditionalTournamentsVersionRestricted: false, UserActiveTournaments: TournamentXController.getDebugList() });
    } catch (err) {
      console.error("erro:", err);
      res.status(500).json({ message: "erro interno" });
    }
  }

  static async join(req, res) {
    try {
      const { user } = req;
      const tournamentId = parseInt(req.params.tournamentId);
      const tournament = TournamentXController.tournaments.find(t => t.id === tournamentId);

      if (!tournament) {
        Console.log("FastArena", `Tournament not found: ${tournamentId}`);
        return res.status(404).json({ message: "torneio nao encontrado" });
      }
      if (!tournament.isEnabled) {
        Console.log("FastArena", `Tournament disabled: ${tournamentId}`);
        return res.status(400).json({ message: "torneio desativado" });
      }

      const now = new Date();
      if (now < tournament.startTime || now > tournament.endTime) {
        Console.log("FastArena", `Tournament not active: ${tournamentId}`);
        return res.status(400).json({ message: "torneio nao esta ativo no momento" });
      }

      if (tournament.entryCurrencyCost > 0) {
        const userBalance = UserModel.getBalanceAmount(user, tournament.entryCurrencyType);
        if (userBalance < tournament.entryCurrencyCost) {
          Console.log("FastArena", `Insufficient balance for user ${user.username} to join tournament ${tournamentId}`);
          return res.status(400).json({
            message: `saldo insuficiente de ${tournament.entryCurrencyType}`
          });
        }
        await UserModel.removeBalance(user.deviceId, tournament.entryCurrencyType, tournament.entryCurrencyCost);
      }

      const existingParty = await database.collections.Parties.findOne({
        tournamentId: tournament.id,
        "players.stumbleId": user.stumbleId
      });

      if (existingParty) {
        // reentrando: devolve a entrada anterior pra não cobrar duas vezes
        const before = existingParty.players.find(p => p.stumbleId === user.stumbleId);
        if (tournament.entryCurrencyCost > 0 && before && before.result === undefined) {
          await UserModel.addBalance(user.deviceId, tournament.entryCurrencyType, tournament.entryCurrencyCost);
        }
        await database.collections.Parties.updateOne(
          { partyId: existingParty.partyId },
          { $pull: { players: { stumbleId: user.stumbleId } } }
        );
        await database.collections.Parties.deleteOne({ partyId: existingParty.partyId, players: { $size: 0 } });
      }

      const partyCapacity = Math.max(2, parseInt(tournament.maxPlayers) || 2);

      let availableParty = await database.collections.Parties.findOne({
        tournamentId: tournament.id,
        $expr: { $lt: [{ $size: "$players" }, partyCapacity] },
        status: "waiting"
      });

      if (!availableParty) {
        availableParty = {
          partyId: Math.floor(Math.random() * 2000000000) + 1,
          tournamentId: tournament.id,
          tournamentName: tournament.nameKey,
          players: [],
          status: "waiting",
          createdAt: new Date(),
          maxPlayers: partyCapacity
        };
        await database.collections.Parties.insertOne(availableParty);
      }

      const playerData = {
        stumbleId: user.stumbleId,
        userId: user.id,
        username: user.username,
        joinedAt: new Date()
      };

      await database.collections.Parties.updateOne(
        { partyId: availableParty.partyId },
        { $push: { players: playerData } }
      );

      const updatedParty = await database.collections.Parties.findOne({ partyId: availableParty.partyId });

      if (updatedParty.players.length >= partyCapacity) {
        await database.collections.Parties.updateOne(
          { partyId: availableParty.partyId },
          { $set: { status: "full" } }
        );
      }

      const encryptedEntry = TournamentXController.generateEncryptedEntry(updatedParty, user);

      Console.log("FastArena", `User ${user.username} is joining tournament ${tournamentId} in party ${availableParty.partyId}`);
      const response = {
        entryToken: tournamentId + Date.now().toString() + crypto.randomInt(1000, 10000).toString(),
        MatchmakerTag: availableParty.partyId,
        requestId: user.stumbleId
      };
     Console.log("FastArena", `User ${user.username} joined tournament ${tournamentId} in party ${availableParty.partyId}`);
      res.status(200).json(response);
    } catch (err) {
      console.error(err);
      res.status(500).json({ message: "erro interno do servidor" });
    }
  }

  static async leave(req, res) {
    try {
      const { user } = req;
      const tournamentId = parseInt(req.params.tournamentId);

      const party = await database.collections.Parties.findOne({
        tournamentId: tournamentId,
        "players.stumbleId": user.stumbleId
      });

      // só reembolsa quem realmente está na sala e ainda não jogou
      const me = party?.players.find(p => p.stumbleId === user.stumbleId);
      const canRefund = !!me && me.result === undefined;
      if (party) {
        await database.collections.Parties.updateOne(
          { partyId: party.partyId },
          { $pull: { players: { stumbleId: user.stumbleId } }, $set: { status: "waiting" } }
        );
        await database.collections.Parties.deleteOne({ partyId: party.partyId, players: { $size: 0 } });
      }

      const tournament = TournamentXController.tournaments.find(t => t.id === tournamentId);
      if (canRefund && tournament && tournament.entryCurrencyCost > 0) {
        await UserModel.addBalance(user.deviceId, tournament.entryCurrencyType, tournament.entryCurrencyCost);
      }
      Console.log("FastArena", `User ${user.username} left tournament ${tournamentId}`);
      res.status(200).json({ message: "left" });
    } catch (err) {
      Console.error(err);
      res.status(500).json({ message: "internal server error" });
    }
  }

  static async finish(req, res) {
    try {
      const { Round, TournamentId, EntryToken, SignedPayload } = req.body;
      const { user } = req;

      if (typeof Round === 'undefined') {
        Console.log("FastArena", `Missing Round parameter from user ${user.username}`);
        return res.status(400).json({ mensagem: "precisa do round" });
      }

      const roundResult = parseInt(Round);
      if (isNaN(roundResult)) {
        Console.log("FastArena", `Invalid round result from user ${user.username}: ${Round}`);
        return res.status(400).json({ mensagem: "round invalido" });
      }

      // cada entrada vale um resultado só (antes dava pra repetir e farmar gema)
      const claimed = await database.collections.Parties.findOneAndUpdate(
        { tournamentId: parseInt(TournamentId), players: { $elemMatch: { stumbleId: user.stumbleId, result: { $exists: false } } } },
        { $set: { "players.$.result": roundResult, "players.$.finishedAt": new Date(), status: "finished" } }
      );
      if (!claimed) return res.status(409).json({ mensagem: "partida ja finalizada ou inexistente" });

      let gemsChange = 0;
      let crownsChange = 0;
      let pointsChange = 0;

      if (roundResult === 1) {
        gemsChange = 65;
        crownsChange = 1;
        pointsChange = 10;
      } else if (roundResult === 0) {
        crownsChange = -1;
        pointsChange = -10;
      }

      const currentCrowns = parseInt(user.userProfile.crowns) || 0;
      const currentTrophies = parseInt(user.userProfile.trophies) || 0;
      const currentSkill = parseInt(user.skillRating) || 0;

      const updatedUserProfile = {
        ...user.userProfile,
        crowns: Math.max(0, currentCrowns + crownsChange),
        trophies: Math.max(0, currentTrophies + pointsChange)
      };

      await UserModel.update(user.stumbleId, {
        crowns: Math.max(0, currentCrowns + crownsChange),
        skillRating: Math.max(0, currentSkill + pointsChange),
        userProfile: updatedUserProfile
      });

      const xpInc = await database.collections.Users.updateOne(
        { stumbleId: user.stumbleId, "tournamentSeasons.seasonId": 1 },
        { $inc: { "tournamentSeasons.$.xp": 1 } }
      );
      if (!xpInc.matchedCount) {
        await database.collections.Users.updateOne(
          { stumbleId: user.stumbleId },
          { $push: { tournamentSeasons: { seasonId: 1, xp: 1, claimedAwards: [] } } }
        );
      }



      if (gemsChange > 0) {
        await UserModel.addBalance(user.deviceId, "gems", gemsChange);
      }

      const updatedUser = await UserModel.findByStumbleId(user.stumbleId);

      Console.log("FastArena", `Finished round for user ${user.username}`);

      res.status(200).json({
        TournamentId,
        Round: roundResult,
        EntryToken,
        SignedPayload,
        CollectedCurrencies: gemsChange > 0 ? [{ name: "gems", amount: gemsChange }] : [],
        Rewards: updatedUser.Rewards || [],
        User: updatedUser
      });

    } catch (err) {
      Console.error("FastArena", "Error finishing tournament round:", err);
      res.status(500).json({ mensagem: "erro interno do servidor" });
    }
  }

static async getSeasonProgress(req, res) {
    try {
      const { seasonId } = req.params;
      const { user } = req;

      const foundUser = await UserModel.findByStumbleId(user.stumbleId);

      if (!foundUser) {
        return res.status(404).json("putz vc n existe");
      }

      let userSeasonData = foundUser.tournamentSeasons?.find(season =>
        season.seasonId === parseInt(seasonId)
      );

      if (!userSeasonData) {
        userSeasonData = {
          seasonId: parseInt(seasonId),
          xp: 0,
          claimedAwards: []
        };

        if (!foundUser.tournamentSeasons) {
          foundUser.tournamentSeasons = [userSeasonData];
        } else {
          foundUser.tournamentSeasons.push(userSeasonData);
        }

        await UserModel.update(user.stumbleId, {
          tournamentSeasons: foundUser.tournamentSeasons
        });
      }

      const seasonProgress = {
        seasonId: parseInt(seasonId),
        userId: foundUser.id,
        xp: userSeasonData.xp,
        claimedAwards: userSeasonData.claimedAwards
      };

      res.status(200).json(seasonProgress);

    } catch (err) {
      Console.error('Tournament', 'Get season progress error:', err);
      res.status(500).json({ message: 'Internal server error' });
    }
  }

  static async claimSeasonReward(req, res) {
    try {
      const { seasonId, awardId } = req.params;
      const { user } = req;

      const foundUser = await UserModel.findByStumbleId(user.stumbleId);
      if (!foundUser) {
        return res.status(404).json({ message: "User not found" });
      }

      const season = TournamentXController.seasons.find(s => s.id === parseInt(seasonId));
      if (!season) {
        return res.status(404).json({ message: "Season not found" });
      }

      const award = season.awards.find(a => a.awardId === parseInt(awardId));
      if (!award) {
        return res.status(404).json({ message: "Award not found" });
      }

      let userSeasonData = foundUser.tournamentSeasons?.find(s => s.seasonId === parseInt(seasonId));

      if (!userSeasonData) {
        userSeasonData = {
          seasonId: parseInt(seasonId),
          xp: 0,
          claimedAwards: []
        };

        if (!foundUser.tournamentSeasons) {
          foundUser.tournamentSeasons = [userSeasonData];
        } else {
          foundUser.tournamentSeasons.push(userSeasonData);
        }

        await UserModel.update(user.stumbleId, {
          tournamentSeasons: foundUser.tournamentSeasons
        });
      }

      if (userSeasonData.xp < award.xp) {
        return res.status(400).json({ message: "Insufficient XP to claim this award" });
      }

      if (userSeasonData.claimedAwards.includes(parseInt(awardId))) {
        return res.status(400).json({ message: "Award already claimed" });
      }

      let rewards = [];

      if (award.type === "CURRENCY") {
        const currencyName = award.awardJson.name;
        const currencyReward = {
          amount: award.amount,
          duplicateCurrencyAmount: 0,
          nestedRewards: [],
          sourceType: "TOURNAMENT_SEASON",
          type: "CURRENCY",
          typeInfo: currencyName
        };
        rewards.push(currencyReward);
        await UserModel.addBalance(user.deviceId, currencyName, award.amount);
      } else if (award.type === "SKIN") {
        const skinId = award.awardJson.id;
        const wheelReward = {
          amount: 1,
          duplicateCurrencyAmount: 0,
          nestedRewards: [
            {
              amount: 1,
              duplicateCurrencyAmount: 0,
              nestedRewards: [],
              sourceType: "UNKNOWN",
              type: "SKIN",
              typeInfo: skinId
            }
          ],
          sourceType: "TOURNAMENT_SEASON",
          type: "WHEEL",
          typeInfo: "TOURNAMENT_SEASON_WHEEL"
        };
        rewards.push(wheelReward);
        await UserModel.addSkin(user.stumbleId, skinId);
      } else if (award.type === "EMOTE") {
        const emoteId = award.awardJson.id;
        const wheelReward = {
          amount: 1,
          duplicateCurrencyAmount: 0,
          nestedRewards: [
            {
              amount: 1,
              duplicateCurrencyAmount: 0,
              nestedRewards: [],
              sourceType: "UNKNOWN",
              type: "EMOTE",
              typeInfo: emoteId
            }
          ],
          sourceType: "TOURNAMENT_SEASON",
          type: "WHEEL",
          typeInfo: "TOURNAMENT_SEASON_WHEEL"
        };
        rewards.push(wheelReward);
        await database.addToUserArray({ stumbleId: user.stumbleId }, 'emotes', emoteId);
      } else if (award.type === "FOOTSTEPS") {
        const footstepId = award.awardJson.id;
        const wheelReward = {
          amount: 1,
          duplicateCurrencyAmount: 0,
          nestedRewards: [
            {
              amount: 1,
              duplicateCurrencyAmount: 0,
              nestedRewards: [],
              sourceType: "UNKNOWN",
              type: "FOOTSTEPS",
              typeInfo: footstepId
            }
          ],
          sourceType: "TOURNAMENT_SEASON",
          type: "WHEEL",
          typeInfo: "TOURNAMENT_SEASON_WHEEL"
        };
        rewards.push(wheelReward);
        await database.addToUserArray({ stumbleId: user.stumbleId }, 'footsteps', footstepId);
      }

      userSeasonData.claimedAwards.push(parseInt(awardId));
      await UserModel.update(user.stumbleId, {
        tournamentSeasons: foundUser.tournamentSeasons.map(s =>
          s.seasonId === parseInt(seasonId) ? userSeasonData : s
        )
      });

      const updatedUser = await UserModel.findByStumbleId(user.stumbleId);
      res.status(200).json({
        User: updatedUser,
        Rewards: rewards
      });

    } catch (err) {
      Console.error("TournamentX", "Error claiming season reward:", err);
      res.status(500).json({ message: "Internal server error" });
    }
  }
  

  static async getPartyInfo(req, res) {
    try {
      const { user } = req;
      const tournamentId = parseInt(req.params.tournamentId);

      const party = await database.collections.Parties.findOne({
        tournamentId: tournamentId,
        "players.stumbleId": user.stumbleId
      });

      if (!party) {
        Console.log("FastArena", `User ${user.username} is not in any party for tournament ${tournamentId}`);
        return res.status(404).json({ message: "nao esta em nenhuma partida" });
      }

      res.status(200).json({
        partyId: party.partyId,
        tournamentId: party.tournamentId,
        players: party.players,
        status: party.status,
        createdAt: party.createdAt
      });
    } catch (err) {
      Console.error("FastArena", "Error fetching party info:", err);
      res.status(500).json({ message: "erro interno do servidor" });
    }
  }

  static async cleanupParties() {
    try {
      const oneHourAgo = new Date(Date.now() - 60 * 60 * 1000);
      
      await database.collections.Parties.deleteMany({
        createdAt: { $lt: oneHourAgo },
        status: { $in: ["waiting", "finished"] }
      });
Console.log("FastArena", "Cleaning up old parties");
    } catch (err) {
      Console.error("FastArena", "Error cleaning up parties:", err);
    }
  }
}

setInterval(() => {
  TournamentXController.cleanupParties();
}, 30 * 60 * 1000);

class MatchmakingController {
  static async getMatchmakingFilter(req, res) {
    try {
      const { deviceId } = req.query;
      
      if (!deviceId) {
        Console.error('Matchmaking', 'Missing deviceId in request');
        return res.status(400).json({ 
          error: "Bad Request",
          message: "deviceId query parameter is required" 
        });
      }

      const user = await UserModel.findByDeviceId(deviceId);
      
      if (!user) {
        Console.error('Matchmaking', `User not found for deviceId: ${deviceId}`);
        return res.status(404).json({ 
          error: "Not Found",
          message: "User not found" 
        });
      }

      const sharedType = process.env.sharedType || 'NULL';
      const version = user.version;

      const matchmakingFilter = `$StumbleFast_${version}_${sharedType}`;

      return res.status(200).json({ matchmakingFilter });
      
    } catch (err) {
      Console.error('Matchmaking', 'Filter error:', err);
      return res.status(500).json({ 
        error: "Internal Server Error",
        message: "An error occurred while generating matchmaking filter" 
      });
    }
  }
}


class SocialController {
  static async getInteractions(req, res) {
    try {
      const { user } = req;

      const friendIds = Array.isArray(user.friends) ? user.friends : [];
      const receivedRequests = Array.isArray(user.receivedFriendRequests) ? user.receivedFriendRequests : [];
      const receivedPartyInvites = (Array.isArray(user.receivedPartyInvites) ? user.receivedPartyInvites : [])
        .filter((i) => !i.expiresAt || i.expiresAt > Date.now());

      const friends = await database.collections.Users.find({ 
        stumbleId: { $in: friendIds } 
      }).project({ 
        id: 1,
        username: 1, 
        stumbleId: 1, 
        country: 1, 
        skillRating: 1,
        crowns: 1,
        experience: 1,
        equippedCosmetics: 1,
        lastLogin: 1
      }).toArray();

      const friendProfiles = friends.map(friend => ({
        userId: friend.id || 0,
        userName: friend.username || 'Unknown',
        title: "",
        country: friend.country || 'Unknown',
        trophies: friend.skillRating || 0,
        crowns: friend.crowns || 0,
        experience: friend.experience || 0,
        hiddenRating: Math.floor((friend.skillRating || 0) / 10),
        isOnline: !!friend.lastLogin && Date.now() - friend.lastLogin.getTime() < 300000,
        lastSeenDate: friend.lastLogin ? friend.lastLogin.toISOString() : new Date().toISOString(),
        skin: friend.equippedCosmetics?.skin || 'SKIN1',
        nativePlatformName: "android",
        ranked: {
          currentSeasonId: "LIVE_RANKED_SEASON_12",
          currentRankId: 0,
          currentTierIndex: 0
        },
        flags: 0
      }));

      const pendingUsers = await database.collections.Users.find({
        stumbleId: { $in: receivedRequests }
      }).project({
        id: 1,
        username: 1,
        country: 1,
        skillRating: 1,
        crowns: 1,
        experience: 1,
        equippedCosmetics: 1,
        lastLogin: 1
      }).toArray();

      const friendRequestProfiles = pendingUsers.map(u => ({
        userId: u.id || 0,
        userName: u.username || 'Unknown',
        title: "",
        country: u.country || 'Unknown',
        trophies: u.skillRating || 0,
        crowns: u.crowns || 0,
        experience: u.experience || 0,
        hiddenRating: Math.floor((u.skillRating || 0) / 10),
        isOnline: true,
        lastSeenDate: u.lastLogin ? u.lastLogin.toISOString() : new Date().toISOString(),
        skin: u.equippedCosmetics?.skin || 'SKIN1',
        nativePlatformName: "android",
        ranked: {
          currentSeasonId: "LIVE_RANKED_SEASON_12",
          currentRankId: 0,
          currentTierIndex: 0
        },
        flags: 0
      }));

      const excludeIds = [...friendIds, ...receivedRequests, user.stumbleId].filter(id => id);

      const recommendedUsers = await database.collections.Users.aggregate([
        { 
          $match: { 
            stumbleId: { 
              $exists: true,
              $nin: excludeIds.length > 0 ? excludeIds : ['non-existent-id'] 
            },
            country: { $exists: true }
          }
        },
        { $sample: { size: 5 } },
        { $project: {
          id: 1,
          username: 1,
          country: 1,
          skillRating: 1,
          crowns: 1,
          experience: 1,
          equippedCosmetics: 1,
          lastLogin: 1
        }}
      ]).toArray();

      const recommendedProfiles = recommendedUsers.map(u => {
        const tags = [];
        if (u.country === user.country) tags.push("SAME_COUNTRY");
        if (Math.abs((u.skillRating || 0) - (user.skillRating || 0)) < 200) {
          tags.push("SIMILAR_SKILL");
        }

        return {
          tags: tags.length > 0 ? tags : ["SIMILAR_SKILL"],
          userProfile: {
            userId: u.id || 0,
            userName: u.username || 'Unknown',
            title: "",
            country: u.country || 'Unknown',
            trophies: u.skillRating || 0,
            crowns: u.crowns || 0,
            experience: u.experience || 0,
            hiddenRating: Math.floor((u.skillRating || 0) / 10),
            isOnline: true,
            lastSeenDate: u.lastLogin ? u.lastLogin.toISOString() : new Date().toISOString(),
            skin: u.equippedCosmetics?.skin || 'SKIN1',
            nativePlatformName: "android",
            ranked: {
              currentSeasonId: "LIVE_RANKED_SEASON_12",
              currentRankId: 0,
              currentTierIndex: 0
            },
            flags: 0
          }
        };
      });

      const partyInviteDetails = await Promise.all(
        receivedPartyInvites.map(async (invite) => {
          const fromUser = await database.collections.Users.findOne({ stumbleId: invite.fromStumbleId });
          return {
            fromUserId: invite.fromUserId,
            fromUsername: invite.fromUsername,
            fromStumbleId: invite.fromStumbleId,
            sentAt: invite.sentAt,
            photonRoomCode: invite.photonRoomCode || "",
            photonRegion: invite.photonRegion || "",
            photonAppId: invite.photonAppId || "",
            expiresAt: new Date(invite.expiresAt || (Date.now() + 60000)).toISOString(),
            slot: invite.slot || null,
            fromUserProfile: fromUser ? {
              userId: fromUser.id || 0,
              userName: fromUser.username || 'Unknown',
              title: "",
              country: fromUser.country || 'Unknown',
              trophies: fromUser.skillRating || 0,
              crowns: fromUser.crowns || 0,
              experience: fromUser.experience || 0,
              hiddenRating: Math.floor((fromUser.skillRating || 0) / 10),
              isOnline: true,
              lastSeenDate: fromUser.lastLogin ? fromUser.lastLogin.toISOString() : new Date().toISOString(),
              skin: fromUser.equippedCosmetics?.skin || 'SKIN1',
              nativePlatformName: "android",
              ranked: {
                currentSeasonId: "LIVE_RANKED_SEASON_12",
                currentRankId: 0,
                currentTierIndex: 0
              },
              flags: 0
            } : null
          };
        })
      );

      res.status(200).json({
        friends: friendProfiles,
        friendRequests: friendRequestProfiles,
        partyInvites: partyInviteDetails,
        recommendedFriends: recommendedProfiles
      });

    } catch (err) {
      Console.error('Social', 'Get interactions error:', err);
      Console.log('Social', 'Error details:', err);
      res.status(500).json({
        message: 'erro interno',
        error: err.message 
      });
    }
  }
}

class TournamentController {
    static async login(req, res) {
        try {
            const user = await UserModel.findByDeviceId(req.user.deviceId);
            
            return res.status(200).json({
                userId: user.id,
                clientToken: user.token,
                photonJwt: user.photonJwt
            });

        } catch (error) {
            Console.error('TournamentLogin', error);
            return res.status(500).json({ message: 'Internal server error' });
        }
    }

    static async createTournament(req, res) {
        try {
            const { name, description, startTime, endTime, entryFee, maxPlayers, rewards } = req.body;
            
            if (!name || !startTime || !endTime) {
                return res.status(400).json({ message: 'Name, startTime and endTime are required' });
            }

            const tournament = {
                id: uuidv4(),
                name,
                description: description || "",
                startTime: new Date(startTime),
                endTime: new Date(endTime),
                entryFee: entryFee || 0,
                maxPlayers: maxPlayers || 1000,
                currentPlayers: 0,
                rewards: rewards || [],
                createdAt: new Date(),
                updatedAt: new Date(),
                isActive: true
            };

            const result = await database.collections.Tournaments.insertOne(tournament);
            
            if (result.acknowledged) {
                res.status(201).json({
                    message: 'Tournament created successfully',
                    tournament
                });
            } else {
                throw new Error('Failed to create tournament');
            }
        } catch (err) {
            Console.error('Tournament', 'Create error:', err);
            res.status(500).json({ message: 'Internal server error' });
        }
    }

    static async getActive(req, res) {
        try {
            const now = new Date();
            const activeTournaments = await database.collections.Tournaments.find({
                startTime: { $lte: now },
                endTime: { $gte: now },
                isActive: true
            }).sort({ startTime: 1 }).toArray();

            res.json(activeTournaments);
        } catch (err) {
            Console.error('Tournament', 'Get active error:', err);
            res.status(500).json({ message: 'Internal server error' });
        }
    }

    static async getTournamentById(req, res) {
        try {
            const { id } = req.params;
            
            if (!id) {
                return res.status(400).json({ message: 'Tournament ID is required' });
            }

            const tournament = await database.collections.Tournaments.findOne({ id });
            
            if (!tournament) {
                return res.status(404).json({ message: 'Tournament not found' });
            }

            res.json(tournament);
        } catch (err) {
            Console.error('Tournament', 'Get by ID error:', err);
            res.status(500).json({ message: 'Internal server error' });
        }
    }

    static async joinTournament(req, res) {
        try {
            const { user } = req;
            const { tournamentId } = req.params;

            if (!tournamentId) {
                return res.status(400).json({ message: 'Tournament ID is required' });
            }

            const tournament = await database.collections.Tournaments.findOne({ 
                id: tournamentId,
                isActive: true
            });

            if (!tournament) {
                return res.status(404).json({ message: 'Tournament not found or inactive' });
            }

            const now = new Date();
            if (now < tournament.startTime) {
                return res.status(400).json({ message: 'Tournament has not started yet' });
            }

            if (tournament.currentPlayers >= tournament.maxPlayers) {
                return res.status(400).json({ message: 'Tournament is full' });
            }

            const existingParticipation = await database.collections.TournamentParticipants.findOne({
                tournamentId,
                userId: user.id
            });

            if (existingParticipation) {
                return res.status(400).json({ message: 'You have already joined this tournament' });
            }

            if (tournament.entryFee > 0) {
                const userBalance = UserModel.getBalanceAmount(user, 'gems');
                if (userBalance < tournament.entryFee) {
                    return res.status(400).json({ message: 'Not enough gems to join tournament' });
                }
                
                await UserModel.removeBalance(user.deviceId, 'gems', tournament.entryFee);
            }

            await database.collections.TournamentParticipants.insertOne({
                id: uuidv4(),
                tournamentId,
                userId: user.id,
                username: user.username,
                joinTime: new Date(),
                score: 0,
                position: 0,
                rewardsClaimed: false
            });

            await database.collections.Tournaments.updateOne(
                { id: tournamentId },
                { $inc: { currentPlayers: 1 } }
            );

            res.json({
                message: 'Successfully joined tournament',
                tournamentId,
                entryFeePaid: tournament.entryFee
            });

        } catch (err) {
            Console.error('Tournament', 'Join error:', err);
            res.status(500).json({ message: 'Internal server error' });
        }
    }

    static async submitTournamentScore(req, res) {
        try {
            const { user } = req;
            const { tournamentId } = req.params;
            const { score } = req.body;

            if (!tournamentId) {
                return res.status(400).json({ message: 'Tournament ID is required' });
            }

            if (typeof score !== 'number' || score < 0) {
                return res.status(400).json({ message: 'Invalid score' });
            }

            const tournament = await database.collections.Tournaments.findOne({ 
                id: tournamentId,
                isActive: true
            });

            if (!tournament) {
                return res.status(404).json({ message: 'Tournament not found or inactive' });
            }

            const participation = await database.collections.TournamentParticipants.findOne({
                tournamentId,
                userId: user.id
            });

            if (!participation) {
                return res.status(400).json({ message: 'You have not joined this tournament' });
            }

            await database.collections.TournamentParticipants.updateOne(
                { id: participation.id },
                { $set: { score: Math.max(participation.score, score) } }
            );

            res.json({
                message: 'Score submitted successfully',
                tournamentId,
                newScore: score,
                previousScore: participation.score
            });

        } catch (err) {
            Console.error('Tournament', 'Submit score error:', err);
            res.status(500).json({ message: 'Internal server error' });
        }
    }

    static async getTournamentLeaderboard(req, res) {
        try {
            const { tournamentId } = req.params;
            const { limit = 50 } = req.query;

            if (!tournamentId) {
                return res.status(400).json({ message: 'Tournament ID is required' });
            }

            const tournament = await database.collections.Tournaments.findOne({ 
                id: tournamentId
            });

            if (!tournament) {
                return res.status(404).json({ message: 'Tournament not found' });
            }

            const leaderboard = await database.collections.TournamentParticipants
                .find({ tournamentId })
                .sort({ score: -1 })
                .limit(parseInt(limit))
                .project({
                    id: 1,
                    userId: 1,
                    username: 1,
                    score: 1,
                    position: 1
                })
                .toArray();

            if (leaderboard.length > 0) {
                let currentPosition = 1;
                let previousScore = leaderboard[0].score;

                for (let i = 0; i < leaderboard.length; i++) {
                    if (leaderboard[i].score < previousScore) {
                        currentPosition = i + 1;
                        previousScore = leaderboard[i].score;
                    }
                    leaderboard[i].position = currentPosition;
                }

                await Promise.all(leaderboard.map(async (entry, index) => {
                    await database.collections.TournamentParticipants.updateOne(
                        { 
                            tournamentId,
                            userId: entry.userId
                        },
                        { $set: { position: entry.position } }
                    );
                }));
            }

            res.json({
                tournamentId,
                tournamentName: tournament.name,
                leaderboard
            });

        } catch (err) {
            Console.error('Tournament', 'Leaderboard error:', err);
            res.status(500).json({ message: 'Internal server error' });
        }
    }

    static async claimTournamentRewards(req, res) {
        try {
            const { user } = req;
            const { tournamentId } = req.params;

            if (!tournamentId) {
                return res.status(400).json({ message: 'Tournament ID is required' });
            }

            const tournament = await database.collections.Tournaments.findOne({ 
                id: tournamentId
            });

            if (!tournament) {
                return res.status(404).json({ message: 'Tournament not found' });
            }

            const now = new Date();
            if (now < tournament.endTime) {
                return res.status(400).json({ message: 'Tournament has not ended yet' });
            }

            const participation = await database.collections.TournamentParticipants.findOne({
                tournamentId,
                userId: user.id
            });

            if (!participation) {
                return res.status(400).json({ message: 'You did not participate in this tournament' });
            }

            if (participation.rewardsClaimed) {
                return res.status(400).json({ message: 'You have already claimed your rewards' });
            }

            const reward = tournament.rewards.find(r => 
                participation.position >= r.positionRangeLowest && 
                participation.position <= r.positionRangeHighest
            );

            if (!reward) {
                return res.status(400).json({ message: 'No rewards available for your position' });
            }

            switch (reward.type) {
                case 'crowns':
                    await UserModel.addBalance(user.deviceId, 'crowns', reward.amount);
                    break;
                case 'gems':
                    await UserModel.addBalance(user.deviceId, 'gems', reward.amount);
                    break;
                case 'skins':
                    await UserModel.addSkin(user.stumbleId, reward.skinId);
                    break;
            }

            await database.collections.TournamentParticipants.updateOne(
                { id: participation.id },
                { $set: { rewardsClaimed: true } }
            );

            res.json({
                message: 'Rewards claimed successfully',
                rewards: reward
            });

        } catch (err) {
            Console.error('Tournament', 'Claim rewards error:', err);
            res.status(500).json({ message: 'Internal server error' });
        }
    }

    static async updateTournament(req, res) {
        try {
            const { id } = req.params;
            const updates = req.body;

            if (!id) {
                Console.error('Tournament', 'Tournament ID is required');
                return res.status(400).json({ message: 'Tournament ID is required' });
            }

            if (Object.keys(updates).length === 0) {
                Console.error('Tournament', 'No updates provided');
                return res.status(400).json({ message: 'No updates provided' });
            }

            updates.updatedAt = new Date();

            const result = await database.collections.Tournaments.updateOne(
                { id },
                { $set: updates }
            );

            if (result.matchedCount === 0) {
                return res.status(404).json({ message: 'Tournament not found' });
            }

            const updatedTournament = await database.collections.Tournaments.findOne({ id });

            res.json({
                message: 'Tournament updated successfully',
                tournament: updatedTournament
            });

        } catch (err) {
            Console.error('Tournament', 'Update error:', err);
            res.status(500).json({ message: 'Internal server error' });
        }
    }

    static async endTournament(req, res) {
        try {
            const { id } = req.params;

            if (!id) {
                Console.error('Tournament', 'Tournament ID is required');
                return res.status(400).json({ message: 'Tournament ID is required' });
            }

            const result = await database.collections.Tournaments.updateOne(
                { id },
                { 
                    $set: { 
                        isActive: false,
                        endTime: new Date(),
                        updatedAt: new Date()
                    } 
                }
            );

            if (result.matchedCount === 0) {
                Console.error('Tournament', 'Tournament not found:', id);
                return res.status(404).json({ message: 'Tournament not found' });
            }

            res.json({ message: 'Tournament ended successfully' });

        } catch (err) {
            Console.error('Tournament', 'End error:', err);
            res.status(500).json({ message: 'Internal server error' });
        }
    }
}

class EventsController {
  static async getActive(req, res) {
    try {
      const now = new Date();
      const events = (SharedData.GameEvents || []).filter(e => {
        const start = new Date(e.StartDateTime);
        const end = new Date(e.EndDateTime);
        return start <= now && now <= end;
      });
      res.json({ gameEvents: events });
      Console.log("GameEvents", `Returned ${events.length} active events`);
    } catch (err) {
      Console.error("GameEvents", "Error:", err);
      res.status(500).json([]);
    }
  }
  static async join(req, res) {
    try {
      const { user } = req;
      const { EventId } = req.body || {};
      if (!EventId) {
        Console.log("GameEvents", `User ${user?.username || "Unknown"} missing EventId in request`);
        return res.status(400).json({ message: "eventid requeried" });
      }
      const events = SharedData.GameEvents || [];
      const event = events.find(e => e.Id === EventId);
      if (!event) {
         Console.log("GameEvents", `User ${user?.username || "Unknown"} tried to join non-existent event ${EventId}`);
        return res.status(404).json({ message: "evento nao encontrado" });
      }
      const now = new Date();
      const start = new Date(event.StartDateTime);
      const end = new Date(event.EndDateTime);
      if (!(start <= now && now <= end)) {
         Console.log("GameEvents", `User ${user?.username || "Unknown"} tried to join inactive event ${EventId}`);
        return res.status(400).json({ message: "evento nao esta ativo" });
      }
      const response = {
        EventId,
        status: "joined"
      };
      Console.log("GameEvents", `User ${user?.username || "Unknown"} joined event ${EventId}`);
      return res.status(200).json(response);
    } catch (err) {
      Console.error("GameEvents", "Error:", err);
      return res.status(500).json({ message: "internal error" });
    }
  }
}
class CheatController {

  // Jogador reporta outro jogador
  static async reportCheat(req, res) {
    try {
      const { user } = req;
      const { reportedStumbleId, reason } = req.body;

      if (!reason) {
        return res.status(400).json({ success: false, message: 'Reason is required' });
      }

      const reported = reportedStumbleId
        ? await UserModel.findByStumbleId(reportedStumbleId)
        : null;

      const cheatReport = {
        id: CryptoUtils.GenerateId(),
        reporterDeviceId: user.deviceId,
        reporterUsername: user.username,
        reportedStumbleId: reportedStumbleId || null,
        reportedUsername: reported?.username || null,
        reason: String(reason).trim(),
        timestamp: new Date(),
        reviewed: false
      };

      // um jogador só conta uma vez contra o mesmo alvo
      const repeated = reportedStumbleId && await database.collections.Anticheat.findOne({
        reporterDeviceId: user.deviceId, reportedStumbleId
      });
      if (repeated) return res.status(200).json({ success: true, reportId: repeated.id });

      await database.collections.Anticheat.insertOne(cheatReport);
      Console.warn('AntiCheat', `Report de ${user.username} contra ${reported?.username || reportedStumbleId}: ${reason}`);

      // Acumula flag no suspeito
      if (reported) {
        const flags = AntiCheat.addFlag(reported.deviceId, `report: ${reason}`);

        if (AntiCheat.shouldAutoBan(reported.deviceId)) {
          await UserModel.update(reported.stumbleId, { isBanned: true, banReason: 'Auto-ban: múltiplos reports' });
          AntiCheat.clearFlags(reported.deviceId);
          Console.warn('AntiCheat', `Auto-ban aplicado em ${reported.username} por múltiplos reports`);
          await CheatController._sendWebhook(reported, 'Auto-ban por reports', flags);
        }
      }

      return res.status(200).json({ success: true, reportId: cheatReport.id });
    } catch (err) {
      Console.error('AntiCheat', 'Report error:', err);
      return res.status(500).json({ success: false, message: 'Internal server error' });
    }
  }

  // Chamado internamente após cada round pra checar anomalias
  static async checkRound(user, { xpGained = 0, crownsGained = 0, skillRatingGained = 0 }) {
    const { flagged, reasons } = AntiCheat.checkRoundRewards({
      xpGained, crownsGained, skillRatingGained,
      deviceId: user.deviceId
    });

    if (!flagged) return;

    Console.warn('AntiCheat', `Anomalia detectada em ${user.username}: ${reasons.join(' | ')}`);

    await database.collections.Anticheat.insertOne({
      id: CryptoUtils.GenerateId(),
      type: 'auto_detection',
      deviceId: user.deviceId,
      username: user.username,
      reasons,
      timestamp: new Date(),
      reviewed: false
    });

    if (AntiCheat.shouldAutoBan(user.deviceId)) {
      await UserModel.update(user.stumbleId, { isBanned: true, banReason: reasons.join(' | ') });
      const flagCount = AntiCheat.getFlagCount(user.deviceId);
      AntiCheat.clearFlags(user.deviceId);
      Console.warn('AntiCheat', `Auto-ban aplicado em ${user.username}`);
      await CheatController._sendWebhook(user, reasons.join(' | '), flagCount);
    }
  }

  // Admin: listar reports não revisados
  static async listReports(req, res) {
    try {
      const reports = await database.collections.Anticheat
        .find({ reviewed: false })
        .sort({ timestamp: -1 })
        .limit(50)
        .toArray();
      return res.status(200).json({ reports });
    } catch (err) {
      Console.error('AntiCheat', 'List error:', err);
      return res.status(500).json({ message: 'Internal server error' });
    }
  }

  // Admin: banir manualmente por stumbleId
  static async banUser(req, res) {
    try {
      const { stumbleId, reason } = req.body;
      if (!stumbleId) return res.status(400).json({ message: 'stumbleId required' });

      const target = await UserModel.findByStumbleId(stumbleId);
      if (!target) return res.status(404).json({ message: 'User not found' });

      await UserModel.update(stumbleId, { isBanned: true, banReason: reason || 'Ban manual' });
      AntiCheat.clearFlags(target.deviceId);

      Console.warn('AntiCheat', `Ban manual aplicado em ${target.username}: ${reason}`);
      await CheatController._sendWebhook(target, reason || 'Ban manual', 0);

      return res.status(200).json({ success: true, message: `${target.username} banido` });
    } catch (err) {
      Console.error('AntiCheat', 'Ban error:', err);
      return res.status(500).json({ message: 'Internal server error' });
    }
  }

  // Admin: desbanir por stumbleId
  static async unbanUser(req, res) {
    try {
      const { stumbleId } = req.body;
      if (!stumbleId) return res.status(400).json({ message: 'stumbleId required' });

      const target = await UserModel.findByStumbleId(stumbleId);
      if (!target) return res.status(404).json({ message: 'User not found' });

      await UserModel.update(stumbleId, { isBanned: false, banReason: '' });
      AntiCheat.clearFlags(target.deviceId);

      Console.log('AntiCheat', `Unban aplicado em ${target.username}`);
      return res.status(200).json({ success: true, message: `${target.username} desbanido` });
    } catch (err) {
      Console.error('AntiCheat', 'Unban error:', err);
      return res.status(500).json({ message: 'Internal server error' });
    }
  }

  // Admin: marcar report como revisado
  static async reviewReport(req, res) {
    try {
      const { reportId } = req.body;
      if (!reportId) return res.status(400).json({ message: 'reportId required' });

      await database.collections.Anticheat.updateOne(
        { id: reportId },
        { $set: { reviewed: true, reviewedAt: new Date() } }
      );
      return res.status(200).json({ success: true });
    } catch (err) {
      Console.error('AntiCheat', 'Review error:', err);
      return res.status(500).json({ message: 'Internal server error' });
    }
  }

  static async _sendWebhook(user, reason, flagCount) {
    const webhookUrl = process.env.WebhookUrl;
    if (!webhookUrl) return;
    try {
      await axios.post(webhookUrl, {
        embeds: [{
          title: "🔨 AntiCheat — Usuário Banido",
          color: 0xff0000,
          fields: [
            { name: "Usuário", value: user.username, inline: true },
            { name: "StumbleId", value: user.stumbleId, inline: true },
            { name: "Motivo", value: reason },
            { name: "Flags", value: String(flagCount), inline: true }
          ],
          timestamp: new Date().toISOString()
        }]
      });
    } catch { /* webhook opcional */ }
  }
}

class InventoryController {
  static async addTag(req, res) {
    try {
      const { identifier, tagName } = req.body;
      
      if (!identifier || !tagName) {
        Console.error('Inventory', 'Missing identifier or tagName in request body');
        return res.status(400).json({ message: 'Identifier and tagName are required' });
      }

      const finalTag = tagName;

      let user;
      if (!isNaN(identifier)) {
        user = await UserModel.findById(parseInt(identifier));
      } else {
        user = await database.getUserByQuery({ 
          username: { $regex: new RegExp(`^${escapeRegex(identifier)}$`, 'i') } 
        });
      }

      if (!user) {
        Console.error('Inventory', 'User not found:', identifier);
        return res.status(404).json({ message: 'User not found' });
      }

      const existingTag = user.inventory.find(item => 
        item.itemType === "TAG" && item.item === finalTag
      );

      if (existingTag) {
        Console.error('Inventory', 'User already has this tag:', user.id);
        return res.status(409).json({ message: 'User already has this tag' });
      }

      const newTagItem = {
        userId: user.id,
        itemId: Math.floor(Math.random() * 10000) + 8000,
        itemType: "TAG",
        item: finalTag,
        amount: 1,
        acquiredDate: new Date()
      };

      await database.collections.Users.updateOne(
        { id: user.id },
        { $push: { inventory: newTagItem } }
      );

      const updatedUser = await UserModel.findById(user.id);
      
      res.status(200).json({ 
        message: 'Tag added successfully',
        tag: finalTag,
        user: {
          id: updatedUser.id,
          username: updatedUser.username,
          stumbleId: updatedUser.stumbleId
        }
      });

    } catch (err) {
      Console.error('Inventory', 'Error adding tag:', err);
      res.status(500).json({ message: 'Internal server error' });
    }
  }

  static async removeTag(req, res) {
    try {
      const { identifier, tagName } = req.body;
      
      if (!identifier || !tagName) {
        return res.status(400).json({ message: 'Identificador e nome da tag sao obrigatorios' });
      }

      const tagToFind = tagName;

      let user;
      if (!isNaN(identifier)) {
        user = await UserModel.findById(parseInt(identifier));
      } else {
        user = await database.getUserByQuery({ 
          username: { $regex: new RegExp(`^${escapeRegex(identifier)}$`, 'i') } 
        });
      }

      if (!user) {
        Console.error('Inventory', 'User not found:', identifier);
        return res.status(404).json({ message: 'User not found' });
      }

      const tagToRemove = user.inventory.find(item => 
        item.itemType === "TAG" && item.item === tagToFind
      );

      if (!tagToRemove) {
        Console.error('Inventory', 'User does not have this tag:', user.id);
        return res.status(404).json({ message: 'Este usuario nao possui esta tag' });
      }

      await database.collections.Users.updateOne(
        { id: user.id },
        { $pull: { inventory: { itemId: tagToRemove.itemId } } }
      );

      const updatedUser = await UserModel.findById(user.id);
      
      res.status(200).json({ 
        message: 'Tag removed successfully',
        removedTag: tagToRemove.item,
        user: {
          id: updatedUser.id,
          username: updatedUser.username,
          stumbleId: updatedUser.stumbleId
        }
      });

    } catch (err) {
      Console.error('Inventory', 'Error removing tag:', err);
      res.status(500).json({ message: 'Internal server error' });
    }
  }

  static async listTags(req, res) {
    try {
      const { identifier } = req.body;
      
      if (!identifier) {
        Console.error('Inventory', 'Missing identifier in request body');
        return res.status(400).json({ message: 'Identificador do usuaril e obrigatorio' });
      }

      let user;
      if (!isNaN(identifier)) {
        user = await UserModel.findById(parseInt(identifier));
      } else {
        user = await database.getUserByQuery({ 
          username: { $regex: new RegExp(`^${escapeRegex(identifier)}$`, 'i') } 
        });
      }

      if (!user) {
        Console.error('Inventory', `User not found: ${identifier}`);
        return res.status(404).json({ message: 'User not found' });
      }

      const tags = user.inventory.filter(item => item.itemType === "TAG");
      
      res.status(200).json({ 
        userId: user.id,
        userName: user.username,
        tags: tags.map(tag => ({
          itemId: tag.itemId,
          tag: tag.item,
          amount: tag.amount,
          acquiredDate: tag.acquiredDate
        }))
      });

    } catch (err) {
      Console.error('Inventory', 'Error listing tags:', err);
      res.status(500).json({ message: 'Erro interno do servidor' });
    }
  }
}



class CreatorCodeController {
  static async support(req, res) {
    try {
      const { Code } = req.body;
      const { user } = req;

      if (!Code) {
        Console.error('CreatorCode', 'Missing Code in request body');
        return res.status(400).json({ message: 'code e obrigatorio' });
      }

      const creator = await database.collections.CreatorCodes.findOne({ creatorCode: Code });
      if (!creator) {
        Console.error('CreatorCode', 'Invalid creator code:', Code);
        return res.status(404).json({ message: 'creator code invalido' });
      }

      const expirationDate = new Date();
      expirationDate.setDate(expirationDate.getDate() + 15);

      const foundUser = await UserModel.findByStumbleId(user.stumbleId);
      if (!foundUser) {
        Console.error('CreatorCode', 'User not found for stumbleId:', user.stumbleId);
        return res.status(404).json({ message: 'usuario nao encontrado' });
      }

      await UserModel.update(user.stumbleId, {
        "userProfile.creatorCode.code": Code,
        "userProfile.creatorCode.expirationDate": expirationDate,
      });

      res.json({ code: Code, expirationDate });
    } catch {
      res.status(500).json({ message: 'erro interno' });
    }
  }

  static async stopSupport(req, res) {
    try {
      const { user } = req;

      const foundUser = await UserModel.findByStumbleId(user.stumbleId);
      if (!foundUser) {
        Console.error('CreatorCode', 'User not found for stumbleId:', user.stumbleId);
        return res.status(404).json({ message: 'usuario nao encontrado' });
      }

      await UserModel.update(user.stumbleId, {
        "userProfile.creatorCode.code": "NOSUPORT"
      });

      res.json({ code: "" });
    } catch {
      res.status(500).json({ message: 'erro interno' });
    }
  }

  static async getCreator(req, res) {
    try {
      const { user } = req;

      const foundUser = await UserModel.findByStumbleId(user.stumbleId);
      if (!foundUser || !foundUser.userProfile || !foundUser.userProfile.creatorCode || foundUser.userProfile.creatorCode.code === "NOSUPORT") {
        Console.error('CreatorCode', 'No creator code found for user:', user.stumbleId);
        return res.status(404).json({ message: 'nenhum creator code encontrado' });
      }

      const { code, expirationDate } = foundUser.userProfile.creatorCode;
      res.json({ code, expirationDate });
    } catch {
      res.status(500).json({ message: 'erro interno' });
    }
  }
}










function errorControll(err, req, res, next) {
  Console.error('Unhandled', 'Error:', err);
  res.status(500).json({ message: 'Internal server error' });
}

async function sendShared(req, res) {
  try {
    Console.log("Shared", "Sending shared to someone player");
    return res.json(SharedData);
  } catch (error) {
    Console.error("Shared", "Error sending shared:", error);
    return res.status(500).json({ error: "Error generating payload" });
  }
}

async function sendADM(req, res) {
  const admins = [1];
  const id = parseInt(req.query.id);

  if (!id) {
    return res.status(400).json("ERROR");
  }

  if (admins.includes(id)) {
    return res.status(200).json("OK");
  } else {
    return res.status(403).json("FORBIDDEN");
  }
}


async function OnlineCheck(req, res) {
  res.status(200).send("OK");
}
async function getAppId(req, res) {
  const appId = "0f56de0f-87de-4f1a-bf84-6c9d92dcacff";
  const encryptionKey = crypto.createHash('sha256').update("Qz8gC5xK1nVZpb3AeTf6wDqMb2JLhY9R").digest();
  const iv = crypto.randomBytes(16);
  const cipher = crypto.createCipheriv('aes-256-cbc', encryptionKey, iv);
  let encrypted = cipher.update(appId, 'utf8', 'base64');
  encrypted += cipher.final('base64');

  res.status(200).json({
    iv: iv.toString('base64'),
    content: encrypted
  });
}


module.exports = {
  Database,
  database,
  UserModel,
  UserController,
  RoundController,
  BattlePassController,
  EconomyController,
  AnalyticsController,
  FriendsController,
  NewsController,
  MissionsController,
  TournamentXController,
  MatchmakingController,
  TournamentController,
  SocialController,
  EventsController,
  CheatController,
  CreatorCodeController,
  authenticate,
  errorControll,
  sendShared,
  OnlineCheck,
  VerifyPhoton,
  generatePhotonJwt,
  getAppId,
  sendADM
};


