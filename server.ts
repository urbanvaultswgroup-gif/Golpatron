import express from "express";
import path from "path";
import dotenv from "dotenv";
import fs from "fs";
import { createServer as createViteServer } from "vite";
import { GoogleGenAI } from "@google/genai";
import { initializeApp } from "firebase/app";
import { getFirestore, collection, doc, setDoc, writeBatch } from "firebase/firestore";

dotenv.config();

// Initialize Firebase for the Server Context Worker
const firebaseConfig = JSON.parse(fs.readFileSync(path.resolve(process.cwd(), "firebase-applet-config.json"), "utf8"));
const firebaseApp = initializeApp(firebaseConfig);
const db = getFirestore(firebaseApp, firebaseConfig.firestoreDatabaseId || "(default)");


const app = express();
const PORT = 3000;

app.use(express.json());

// Lazy-initialize Gemini AI
let aiClient: any = null;
function getAI(): any {
  if (!aiClient) {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      console.warn("Warning: GEMINI_API_KEY not defined in environment variables. AI analysis will run in mock mode.");
      return null;
    }
    aiClient = new GoogleGenAI({ apiKey });
  }
  return aiClient;
}

// REST API for Gemini AI Tactical Match & Scout Breakdown
app.post("/api/tactical-analysis", async (req: express.Request, res: express.Response): Promise<void> => {
  const { matchName, teamA, teamB, lineupA, lineupB, focus, language, stream } = req.body;
  const ai = getAI();

  const activeLanguage = language || "es";
  const langInstruction = `Respond exclusively in ${activeLanguage}. Do not use English or any other language under any circumstances.`;

  if (!ai) {
    if (stream) {
      res.setHeader('Content-Type', 'text/plain; charset=utf-8');
      res.setHeader('Transfer-Encoding', 'chunked');
      const chunks = [
        "### [AI Tactical Hub Mode: Active]\n",
        `**Scouting Analysis for ${teamA} vs ${teamB} (Focus: ${focus || "Balanced Tactical View"})**\n\n`,
        "1. **Strategic Blueprint (xG projections):**\n",
        `   - **${teamA}**: Expected to deploy a fluid 4-1-2-3 high press. Focus on dynamic wing transitions. Estimated xG: **1.84**.\n`,
        `   - **${teamB}**: Expected to block in a disciplined 4-4-2 compact formation, focusing on devastating counter-attacks. Estimated xG: **1.42**.\n\n`,
        "2. **Core Positional Duel:**\n",
        "   - **Midfield Hub**: Controlling the defensive quadrant (Zone 14) will decide the game. The pivots must limit transitions.\n\n",
        "3. **AI Recommended Adjustments:**\n",
        `   - Deploy overlapping fullbacks for **${teamA}** to overstretch the compact narrow low-block defensive lines of **${teamB}**.\n`,
        "   - Utilize direct switches to the left-wing flank to exploit spacing when transition occurs.\n\n",
        "*This premium report was generated in Tactical Sandbox local-fallback mode.*\n"
      ];
      for (const chunk of chunks) {
        await new Promise(r => setTimeout(r, 100));
        res.write(chunk);
      }
      res.end();
      return;
    } else {
      // old fallback
      setTimeout(() => {
        res.json({
          success: true,
          analysis: "Fallback report",
          timestamp: new Date().toISOString()
        });
      }, 1000);
      return;
    }
  }

  try {
    const prompt = `You are the lead tactical analyst at GolPatrón, a highly elite Mexican & international football operating system.
Analyze the upcoming matchup: "${matchName || `${teamA} vs ${teamB}`}".
Tactical details:
- Team A: ${teamA || "Home Club"} (Lineup: ${JSON.stringify(lineupA || "fluid formation")})
- Team B: ${teamB || "Away Club"} (Lineup: ${JSON.stringify(lineupB || "compact formation")})
- Focus area: ${focus || "Full Match Intelligence & Strategic counter-measures"}
- Language: ${langInstruction}

Generate a high-fidelity tactical scout report with:
1. **TACTICAL OVERVIEW**: Describe both teams' systems, transitions, defensive solidity, and estimated xG forecast.
2. **THE BATTLE OF HUBS**: Detail 2 key technical duel zones on the pitch (e.g., Liga MX pivots, overlapping flanks).
3. **AI PREDICTION & MATCHUP xG**: Projected final score, statistical distribution, and momentum flows.
4. **TACTICAL BLUEPRINT ADJUSTMENT / RECOMMENDATIONS**: Suggest 2 elite strategies for each coach to secure victory.

Format with crisp Markdown, using football emojis and terms of Mexican football fans if suitable. Keep it professional, analytic, immersive, and sleek. CRITICAL: You ${langInstruction}`;

    if (stream) {
      res.setHeader('Content-Type', 'text/plain; charset=utf-8');
      res.setHeader('Transfer-Encoding', 'chunked');
      
      const responseStream = await ai.models.generateContentStream({
        model: "gemini-2.5-flash",
        contents: prompt,
      });

      for await (const chunk of responseStream) {
        res.write(chunk.text);
      }
      res.end();
    } else {
      const response = await ai.models.generateContent({
        model: "gemini-2.5-flash",
        contents: prompt,
      });

      const text = response.text || "AI generated tactical breakdown is temporarily empty. Check back shortly.";
      res.json({
        success: true,
        analysis: text,
        timestamp: new Date().toISOString()
      });
    }
  } catch (error: any) {
    if (error?.status !== 429 && !error?.message?.includes("429")) {
      console.error("Gemini API Error:", error);
    }
    if (stream) {
      res.write("\n\n*Error: Failed to stream analysis from Server.*");
      res.end();
    } else {
      res.status(500).json({
        success: false,
        error: "Failed to generate tactical analysis",
        details: error.message || error
      });
    }
  }
});

// --- IN-MEMORY SUPABASE DATABASE REPRESENTATION ---
interface PublicChatRoom {
  id: string;
  name: string;
  category: string;
  icon: string;
  description: string;
  onlineCount: number;
  pinnedMessage?: string | null;
  energy: number;
  type: "global" | "league" | "club" | "live_match" | "tactical" | "predictions";
  matchId?: string;
}

interface RealtimeMessage {
  id: string;
  room_id: string;
  userId: string;
  userName: string;
  userClubId: string;
  userClubName: string;
  text: string;
  timestamp: string;
  badge: string;
  tacticalRank: string;
  avatarId: string;
  isReported?: boolean;
  isPinned?: boolean;
  isModerator?: boolean;
  reactions: { golaso: number; tarjeta: number; tactico: number };
}

interface OnlineUser {
  userId: string;
  nickname: string;
  clubId: string;
  roomId: string;
  joinedAt: string;
  tacticalRank: string;
}

let dbRooms: PublicChatRoom[] = [
  { id: "global", name: "Tribuna Global Foro", category: "Global Football", icon: "Globe", description: "El punto de encuentro para debatir sobre transferencias mundiales, copas y leyendas.", onlineCount: 142, pinnedMessage: "📢 Bienvenido a GolPatrón. Mantengamos la discusión táctica y respetuosa.", energy: 65, type: "global" },
  { id: "ligamx", name: "Liga MX Clausura liguilla", category: "Liga MX", icon: "Tv", description: "Análisis técnico y debate caliente sobre el torneo local méxicano.", onlineCount: 289, pinnedMessage: "🔥 ¡Alerta de Liguilla! América, Cruz Azul y Rayados liderando clasificaciones.", energy: 88, type: "league" },
  { id: "wc2026", name: "Copa del Mundo FIFA 2026", category: "World Cup 2026", icon: "Trophy", description: "Discusión sobre selecciones clasificatorias, cruces y preparativos del Mundial.", onlineCount: 104, pinnedMessage: "🏆 Sede México-EEUU-Canadá activa. ¡El torneo más grande del planeta!", energy: 45, type: "league" },
  { id: "ucl", name: "UEFA Champions League Semis", category: "Champions League", icon: "Star", description: "El Olimpo del fútbol. Debates nocturnos, tácticas de Ancelotti y Guardiola.", onlineCount: 312, pinnedMessage: "⭐ Real Madrid vs Barcelona reventó todos los números ayer. ¡Histórico!", energy: 95, type: "league" },
  { id: "mls", name: "Major League Soccer", category: "MLS", icon: "Compass", description: "Discute partidos, la revolución de Miami y el crecimiento en EEUU.", onlineCount: 78, pinnedMessage: "🇺🇸 Inter de Miami y LAFC marcando la pauta táctica.", energy: 30, type: "league" },
  // Club Specific Rooms
  { id: "america", name: "Nido de Coapa Águila", category: "Club Rooms", icon: "Shield", description: "Solo para hinchas del bicampeón Club América.", onlineCount: 154, pinnedMessage: "🦅 Bicampeonato histórico asegurado. El más grande de México.", energy: 75, type: "club" },
  { id: "chivas", name: "Rebaño Sagrado Chivas", category: "Club Rooms", icon: "Shield", description: "Foro exclusivo para la nación rojiblanca con puro mexicano.", onlineCount: 110, pinnedMessage: "🐐 ¡Puro nacional! La grandeza no se compra, se hereda.", energy: 62, type: "club" },
  { id: "cruzazul", name: "Estación Celeste Cruz Azul", category: "Club Rooms", icon: "Shield", description: "Debate con la fiel afición de La Máquina.", onlineCount: 95, pinnedMessage: "🚂 Pitando fuerte de la mano de Martín Anselmi.", energy: 50, type: "club" },
  { id: "pumas", name: "Cantera Auriazul Pumas", category: "Club Rooms", icon: "Shield", description: "¡Goya! Comunidad universitaria oficial.", onlineCount: 64, pinnedMessage: "🐾 El orgullo azul y oro nunca se apaga. Garra total.", energy: 41, type: "club" },
  { id: "tigres", name: "La Cueva del Volcán Tigres", category: "Club Rooms", icon: "Shield", description: "La barra del UANL. Auriazules unificados.", onlineCount: 88, pinnedMessage: "🐯 Rugiendo fuerte desde Nuevo León. ¡Incomparables!", energy: 58, type: "club" },
  { id: "monterrey", name: "La Pandilla de Monterrey", category: "Club Rooms", icon: "Shield", description: "Soporte Rayado. Azul y blanco apasionado.", onlineCount: 79, pinnedMessage: "🤠 ¡En la vida y en la cancha! Rayados de corazón.", energy: 52, type: "club" },
  // Generic channels
  { id: "transfers", name: "El Humo de Fichajes", category: "Transfer Rumors", icon: "Flame", description: "Rumores calientes, contratos millonarios, Liga MX y Europa.", onlineCount: 165, pinnedMessage: "🔥 ÚLTIMA HORA: Rumores colocan a Santiago Giménez de vuelta en órbita.", energy: 72, type: "tactical" },
  { id: "tactical", name: "Pizarra Táctica Pro", category: "Tactical Analysis", icon: "Activity", description: "Dibujos en Zone 14, transiciones de posesión, presiones y xG.", onlineCount: 85, pinnedMessage: "🧠 Hoy analizamos la presión tras pérdida de Anselmi en el Cruz Azul.", energy: 60, type: "tactical" },
  { id: "predictions", name: "Pronósticos El Quinigo Gol", category: "Fan Predictions", icon: "MessageCircle", description: "Predice resultados, xG proyectado y debate con tus parlay favoritos.", onlineCount: 112, pinnedMessage: "🎯 Sube tu predicción para el Clásico de mañana y gana medallas.", energy: 55, type: "predictions" }
];

let dbMessages: RealtimeMessage[] = [
  { id: "m-init-1", room_id: "global", userId: "u-sim-1", userName: "AguilaMX", userClubId: "america", userClubName: "AME", text: "¡El fútbol se vive en el estadio, pero el análisis es de GolPatrón! 🦅", timestamp: "23:25:01", badge: "De Hueso Colorado", tacticalRank: "Analista Pro", avatarId: "america", reactions: { golaso: 12, tarjeta: 0, tactico: 4 } },
  { id: "m-init-2", room_id: "global", userId: "u-sim-2", userName: "ChivasElite", userClubId: "chivas", userClubName: "CHI", text: "Para el mundial 2026, la cantera de Chivas debe ser el pilar de México. 🐐🇲🇽", timestamp: "23:26:12", badge: "Capitán", tacticalRank: "Director de Cancha", avatarId: "chivas", reactions: { golaso: 8, tarjeta: 1, tactico: 9 } },
  { id: "m-init-3", room_id: "ligamx", userId: "u-sim-3", userName: "AzulPatron", userClubId: "cruzazul", userClubName: "CAZ", text: "La liguilla de este Clausura va a estar durísima. La Máquina se ve muy fuerte con Anselmi.", timestamp: "23:27:03", badge: "Socio GOL", tacticalRank: "Estratega de Grada", avatarId: "cruzazul", reactions: { golaso: 14, tarjeta: 0, tactico: 11 } },
  { id: "m-init-4", room_id: "tactical", userId: "u-sim-4", userName: "PumaScout", userClubId: "pumas", userClubName: "PUM", text: "Si bloqueas el pasillo central, anulas por completo a Fidalgo. El problema es la doble banda por velocidad.", timestamp: "23:28:40", badge: "Scout Pro", tacticalRank: "Caza-Estrategias", avatarId: "pumas", reactions: { golaso: 3, tarjeta: 0, tactico: 15 } }
];

let dbOnlineUsers: OnlineUser[] = [];
let dbMutedUsers = new Set<string>();

// SSE Connected Client Pool
let sseClients: { userId: string; nickname: string; club: string; res: express.Response }[] = [];

// Helper to push Realtime events via SSE
function broadcastRealtime(room_id: string, eventType: string, subEvent: string, table: string | null, payload: any) {
  const dataString = JSON.stringify({ room_id, eventType, subEvent, table, payload });
  
  // Filter clients subscribed to this channel or global
  sseClients.forEach((client) => {
    try {
      client.res.write(`event: realtime_event\ndata: ${dataString}\n\n`);
    } catch (err) {
      console.error("Failed sending event to client", client.userId, err);
    }
  });
}

// Banned words listing for football censorship
const FOOTBALL_PROFANITY_LIST = [
  "árbitro vendido", "pendejo", "pinche", "puto", "culero", "mamer", "estúpido", "cabron", "mierda"
];

function filterProfanity(text: string): string {
  let filtered = text;
  FOOTBALL_PROFANITY_LIST.forEach((word) => {
    const regex = new RegExp(word, "gi");
    let matchEmoji = "⚽✨";
    if (word === "árbitro vendido") matchEmoji = "📣⚠️ [Decisión Bajo Revisión VAR]";
    if (word === "puto") matchEmoji = "[Aficionado Ejemplar]";
    filtered = filtered.replace(regex, matchEmoji);
  });
  return filtered;
}

// Simple spam counter
let spamTracker: { [userId: string]: number[] } = {};

function isUserFlooding(userId: string): boolean {
  const now = Date.now();
  if (!spamTracker[userId]) {
    spamTracker[userId] = [];
  }
  spamTracker[userId] = spamTracker[userId].filter((ts) => now - ts < 5000); // 5s frame
  if (spamTracker[userId].length >= 4) {
    return true; // Over limit
  }
  spamTracker[userId].push(now);
  return false;
}

// Message Usage and Quota Database for Free Users (50 messages / day)
interface MessageUsage {
  count: number;
  date: string;
}
let dbMessageUsage: { [userId: string]: MessageUsage } = {};

function incrementAndCheckMessageUsage(userId: string, isPro: boolean): { ok: boolean; count: number } {
  if (isPro) {
    return { ok: true, count: 0 };
  }
  const todayStr = new Date().toISOString().split("T")[0];
  if (!dbMessageUsage[userId] || dbMessageUsage[userId].date !== todayStr) {
    dbMessageUsage[userId] = { count: 0, date: todayStr };
  }
  
  if (dbMessageUsage[userId].count >= 50) {
    return { ok: false, count: dbMessageUsage[userId].count };
  }
  
  dbMessageUsage[userId].count += 1;
  return { ok: true, count: dbMessageUsage[userId].count };
}

// REST GET Message Quota counter
app.get("/api/realtime/quota", (req, res) => {
  const userId = req.query.userId as string;
  if (!userId) {
    res.status(400).json({ success: false, error: "Missing userId parameter" });
    return;
  }
  const todayStr = new Date().toISOString().split("T")[0];
  const usage = dbMessageUsage[userId];
  const count = (usage && usage.date === todayStr) ? usage.count : 0;
  res.json({ success: true, count, limit: 50 });
});

// REST GET Chat Rooms list
app.get("/api/realtime/rooms", (req, res) => {
  // Re-calculate dynamically active users mapping
  dbRooms.forEach((room) => {
    const activeInRoom = dbOnlineUsers.filter((u) => u.roomId === room.id).length;
    // Add custom simulated noise for high activity feel as requested
    const dynamicOffset = Math.floor((Math.sin(Date.now() / 30000 + room.name.length) + 1) * 8);
    room.onlineCount = activeInRoom + Math.max(2, dynamicOffset + (room.type === "league" ? 150 : 25));
  });
  res.json({ success: true, rooms: dbRooms });
});

// REST GET Messages limit 100 for a room
app.get("/api/realtime/messages", (req, res) => {
  const roomId = req.query.roomId as string || "global";
  const messages = dbMessages
    .filter((m) => m.room_id === roomId)
    .slice(-100);
  res.json({ success: true, messages });
});

// Realtime Stream connection endpoint through SSE
app.get("/api/realtime/stream", (req, res) => {
  const userId = req.query.userId as string || "anon-" + Math.random().toString(36).substring(7);
  const nickname = req.query.nickname as string || "Anónimo";
  const club = req.query.club as string || "";

  // Set SSE Headers
  res.writeHead(200, {
    "Content-Type": "text/event-stream",
    "Cache-Control": "no-cache",
    "Connection": "keep-alive"
  });

  // Keep connection open
  res.write("retry: 3000\n\n");
  res.write("event: init\ndata: Connected to GolPatrón Realtime Service\n\n");

  const newClient = { userId, nickname, club, res };
  sseClients.push(newClient);

  console.log(`SSE Realtime client connected: ${userId} (${nickname}) - Total Pool: ${sseClients.length}`);

  // Auto clean disconnects
  req.on("close", () => {
    sseClients = sseClients.filter((c) => c.res !== res);
    
    // Remove from in-memory presence tracking
    const prevRooms = dbOnlineUsers.filter((u) => u.userId === userId).map((u) => u.roomId);
    dbOnlineUsers = dbOnlineUsers.filter((u) => u.userId !== userId);
    
    prevRooms.forEach((rId) => {
      const roomUsers = dbOnlineUsers.filter((u) => u.roomId === rId);
      broadcastRealtime(rId, "presence", "sync", null, { users: roomUsers });
    });

    console.log(`Realtime client left: ${userId} - Total Pool: ${sseClients.length}`);
  });
});

// Realtime Actions coordinator (POST)
app.get("/api/football-atmosphere", async (req: express.Request, res: express.Response) => {
  const ai = getAI();
  if (!ai) {
    res.json({ quote: "El fútbol es la cosa más importante de las cosas menos importantes.", author: "Arrigo Sacchi", context: "Filosofía Táctica" });
    return;
  }

  try {
    const prompt = `Genera una frase épica, inspiradora, o un momento histórico corto sobre la pasión del fútbol internacional o latinoamericano. 
    Responde ÚNICAMENTE en formato JSON válido con estas claves:
    {
      "quote": "La frase o descripción corta del momento.",
      "author": "El autor de la frase o protagonista.",
      "context": "Contexto muy breve (ej. 'Final Mundial 1986', 'Filosofía Táctica', 'Cultura de Grada')"
    }`;

    const response = await ai.models.generateContent({
      model: "gemini-2.5-flash",
      contents: prompt,
      config: {
        responseMimeType: "application/json",
      }
    });

    const text = response.text;
    if (text) {
      const data = JSON.parse(text);
      res.json(data);
    } else {
      throw new Error("Empty response from Gemini");
    }
  } catch (err: any) {
    if (err?.status !== 429 && !err?.message?.includes("429")) {
      console.error("Error generating football atmosphere:", err);
    }
    res.json({ quote: "La pelota no se mancha.", author: "Diego Maradona", context: "Despedida en La Bombonera" });
  }
});

app.post("/api/realtime/action", (req, res) => {
  const { endpointType, userId, room_id } = req.body;

  if (!room_id) {
    res.status(400).json({ success: false, error: "Missing room_id coordinate" });
    return;
  }

  if (endpointType === "presence") {
    const { event, profile } = req.body;

    if (event === "join") {
      // Remove any lingering presence
      dbOnlineUsers = dbOnlineUsers.filter((u) => u.userId !== userId);
      
      const nickname = profile?.supporterNick || userId;
      const clubId = profile?.favoriteClubId || "america";
      const tacticalRank = profile?.tacticalRank || "DT de Grada";

      dbOnlineUsers.push({
        userId,
        nickname,
        clubId,
        roomId: room_id,
        joinedAt: new Date().toISOString(),
        tacticalRank
      });

      const roomUsers = dbOnlineUsers.filter((u) => u.roomId === room_id);
      broadcastRealtime(room_id, "presence", "sync", null, { users: roomUsers });
      res.json({ success: true, tracking: roomUsers });
      return;
    }

    if (event === "leave") {
      dbOnlineUsers = dbOnlineUsers.filter((u) => !(u.userId === userId && u.roomId === room_id));
      const roomUsers = dbOnlineUsers.filter((u) => u.roomId === room_id);
      broadcastRealtime(room_id, "presence", "sync", null, { users: roomUsers });
      res.json({ success: true, tracking: roomUsers });
      return;
    }

    if (event === "track") {
      const { presenceState } = req.body;
      dbOnlineUsers = dbOnlineUsers.map((u) => {
        if (u.userId === userId && u.roomId === room_id) {
          return {
            ...u,
            nickname: presenceState?.supporterNick || u.nickname,
            clubId: presenceState?.favoriteClubId || u.clubId,
            tacticalRank: presenceState?.tacticalRank || u.tacticalRank
          };
        }
        return u;
      });

      const roomUsers = dbOnlineUsers.filter((u) => u.roomId === room_id);
      broadcastRealtime(room_id, "presence", "sync", null, { users: roomUsers });
      res.json({ success: true });
      return;
    }
  }

  if (endpointType === "broadcast") {
    const { event, payload } = req.body;
    broadcastRealtime(room_id, "broadcast", event, null, { userId, payload });
    res.json({ success: true });
    return;
  }

  if (endpointType === "db_write") {
    const { action } = req.body;

    if (action === "insert_message") {
      const { message } = req.body;
      
      if (dbMutedUsers.has(userId)) {
        res.status(200).json({
          success: false,
          error: "🚫 Cuenta penalizada con expulsión/silencio definitivo por actitud antideportiva."
        });
        return;
      }

      if (!message || !message.text) {
        res.status(400).json({ success: false, error: "Empty comment body" });
        return;
      }

      // Check Quality / Premium Message Quota (Free tier limit 50)
      const isPro = !!message.isPro;
      const quotaCheck = incrementAndCheckMessageUsage(userId, isPro);
      if (!quotaCheck.ok) {
        res.status(200).json({
          success: false,
          quotaExceeded: true,
          error: "Transmission quota reached. Upgrade to Pro to continue broadcasting."
        });
        return;
      }

      // Check Rate Limit / Flooding
      if (isUserFlooding(userId)) {
        res.json({
          success: false,
          rateLimited: true,
          error: "⚠️ ¡Control de Spam! Has enviado mensajes demasiado rápido. Respira y analiza la jugada."
        });
        return;
      }

      // Apply Football Profanity Filter
      const sanitizedText = filterProfanity(message.text);

      const newMessage: RealtimeMessage = {
        id: "msg-" + Date.now() + "-" + Math.random().toString(36).substring(4),
        room_id: room_id,
        userId: userId,
        userName: message.userName || "FutbolistaGOL",
        userClubId: message.userClubId || "america",
        userClubName: message.userClubName || "AME",
        text: sanitizedText,
        timestamp: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit" }),
        badge: message.badge || "Supporter",
        tacticalRank: message.tacticalRank || "DT de Grada",
        avatarId: message.avatarId || "america",
        reactions: { golaso: 0, tarjeta: 0, tactico: 0 },
        isModerator: message.isModerator || false
      };

      dbMessages.push(newMessage);

      // Boost energy of corresponding room
      const targetRoom = dbRooms.find((r) => r.id === room_id);
      if (targetRoom) {
        targetRoom.energy = Math.min(100, targetRoom.energy + 6);
        broadcastRealtime("global_broadcast", "postgres_changes", "UPDATE", "public_chat_rooms", targetRoom);
      }

      broadcastRealtime(room_id, "postgres_changes", "INSERT", "messages", newMessage);
      res.json({ success: true, message: newMessage, quotaCount: quotaCheck.count });
      return;
    }

    if (action === "create_room") {
      const { room, isPro } = req.body;
      if (!isPro) {
        res.status(403).json({ success: false, error: "Membresía PRO Requerida para Desplegar Canales" });
        return;
      }

      if (!room || !room.name) {
        res.status(400).json({ success: false, error: "El canal debe tener un nombre de táctica" });
        return;
      }

      const generatedId = "room-custom-" + Date.now();
      const newRoom: PublicChatRoom = {
        id: generatedId,
        name: room.name,
        category: room.category || "Salas de Aficionados",
        icon: room.icon || "Users",
        description: room.description || "Comunidad táctica creada por la afición.",
        onlineCount: 4,
        energy: 50,
        type: room.type || "tactical",
        pinnedMessage: "📣 Bienvenidos a la nueva sala de análisis táctico."
      };

      dbRooms.push(newRoom);
      broadcastRealtime("global_broadcast", "postgres_changes", "INSERT", "public_chat_rooms", newRoom);
      res.json({ success: true, room: newRoom });
      return;
    }

    if (action === "add_reaction") {
      const { messageId, reactionType } = req.body;
      const targetMsg = dbMessages.find((m) => m.id === messageId);
      
      if (targetMsg) {
        const type = reactionType as "golaso" | "tarjeta" | "tactico";
        targetMsg.reactions[type] = (targetMsg.reactions[type] || 0) + 1;
        
        // Boost room energy slightly too!
        const targetRoom = dbRooms.find((r) => r.id === targetMsg.room_id);
        if (targetRoom) {
          targetRoom.energy = Math.min(100, targetRoom.energy + 2);
          broadcastRealtime("global_broadcast", "postgres_changes", "UPDATE", "public_chat_rooms", targetRoom);
        }

        broadcastRealtime(targetMsg.room_id, "postgres_changes", "UPDATE", "reactions", {
          messageId,
          reactions: targetMsg.reactions
        });
        res.json({ success: true });
        return;
      }
    }

    if (action === "report_message") {
      const { messageId } = req.body;
      const targetMsg = dbMessages.find((m) => m.id === messageId);
      if (targetMsg) {
        targetMsg.isReported = true;
        // Broadcast change so client handles instantly
        broadcastRealtime(targetMsg.room_id, "postgres_changes", "UPDATE", "messages", targetMsg);
        res.json({ success: true });
        return;
      }
    }

    if (action === "pin_message") {
      const { messageId, pinText } = req.body;
      const targetRoom = dbRooms.find((r) => r.id === room_id);
      if (targetRoom) {
        targetRoom.pinnedMessage = pinText || "Mensaje fijado.";
        broadcastRealtime("global_broadcast", "postgres_changes", "UPDATE", "public_chat_rooms", targetRoom);
        res.json({ success: true });
        return;
      }
    }

    if (action === "delete_message") {
      const { messageId } = req.body;
      const targetMsg = dbMessages.find((m) => m.id === messageId);
      if (targetMsg) {
        targetMsg.text = "🚫 Mensaje censurado por el moderador de cancha por violar normas de comunidad.";
        broadcastRealtime(targetMsg.room_id, "postgres_changes", "UPDATE", "messages", targetMsg);
        res.json({ success: true });
        return;
      }
    }

    if (action === "mute_user" || action === "kick_user") {
      const { messageId } = req.body;
      const targetMsg = dbMessages.find((m) => m.id === messageId);
      if (targetMsg) {
        const targetUserId = targetMsg.userId;
        const targetUserName = targetMsg.userName;
        dbMutedUsers.add(targetUserId);

        // Update all current messages written by this user in database
        dbMessages.forEach((msg) => {
          if (msg.userId === targetUserId) {
            msg.text = `🚫 [Usuario ${targetUserName} expulsado de la Tribuna - Comentarios Ocultados]`;
            // Broadcast the modification so it updates on all clients in real-time
            broadcastRealtime(msg.room_id, "postgres_changes", "UPDATE", "messages", msg);
          }
        });

        // Also clean up their from presence tracking
        dbOnlineUsers = dbOnlineUsers.filter((u) => u.userId !== targetUserId);
        broadcastRealtime(targetMsg.room_id, "presence", "sync", null, {
          users: dbOnlineUsers.filter((u) => u.roomId === targetMsg.room_id)
        });

        res.json({ success: true, mutedUserId: targetUserId });
        return;
      }
    }
  }

  res.status(404).json({ success: false, error: "Method not resolved" });
});


// Old HTTP direct fetch endpoints removed in favor of strict Realtime Firestore Architecture


// ==========================================
// FOOTBALL INTELLIGENCE FIREROOT PIPELINE
// ==========================================

const normalizeName = (name: string) => {
  const map: Record<string, string> = {
    "Club America": "Club América",
    "CD Guadalajara": "C.D. Guadalajara",
    "Cruz Azul": "Cruz Azul",
    "Pumas UNAM": "Pumas UNAM",
    "Tigres UANL": "Tigres UANL",
    "Monterrey": "CF Monterrey",
  };
  return map[name] || name;
};

async function syncLiveMatches(): Promise<"RATE_LIMITED" | "SUCCESS" | "ERROR"> {
  console.log("[TELEMETRY] Executing syncLiveMatches pipeline...");
  const apiKey = process.env.API_FOOTBALL_KEY;
  if (!apiKey) {
    console.warn("[TELEMETRY] Missing API_FOOTBALL_KEY - Skipping live matches sync");
    return "ERROR";
  }
  
  try {
    let isRateLimited = false;
    // Get today's date in YYYY-MM-DD for America/Mexico_City
    const today = new Date(new Date().toLocaleString("en-US", { timeZone: "America/Mexico_City" })).toISOString().split('T')[0];
    
    // Fetch all for today to ensure Mexico and upcoming matches are always present
    const url = `https://v3.football.api-sports.io/fixtures?date=${today}&timezone=America/Mexico_City`;
    const response = await fetch(url, { headers: { "x-apisports-key": apiKey } });
    let data: any = {};
    
    if (response.status === 429) {
      console.warn("[TELEMETRY] Rate limit HTTP 429 received.");
      isRateLimited = true;
    } else {
      data = await response.json();
      if (data.errors && Object.keys(data.errors).length > 0) {
        if (data.errors.requests) {
          console.log("[TELEMETRY] API Daily Limit Reached. Will skip update.");
        } else {
          console.warn("[TELEMETRY] API Error detected:", JSON.stringify(data.errors));
        }
        isRateLimited = true;
      }
    }

    let matchesData = data?.response || [];

    // Also try to hit live=all to make sure we don't miss live matches outside today's date boundary
    if (!isRateLimited) {
      const liveUrl = "https://v3.football.api-sports.io/fixtures?live=all&timezone=America/Mexico_City";
      const liveResponse = await fetch(liveUrl, { headers: { "x-apisports-key": apiKey } });
      if (liveResponse.status === 429) {
        isRateLimited = true;
      } else {
        const liveData = await liveResponse.json();
        if (!liveData.errors || Object.keys(liveData.errors).length === 0) {
          const liveFixtures = liveData.response || [];
          // Merge avoiding duplicates
          const existingIds = new Set(matchesData.map((m: any) => m.fixture.id));
          for (const match of liveFixtures) {
            if (!existingIds.has(match.fixture.id)) {
              matchesData.push(match);
            } else {
              // Update status of matching ones to the live one to be sure it's most fresh
              const index = matchesData.findIndex((m: any) => m.fixture.id === match.fixture.id);
              if (index !== -1) matchesData[index] = match;
            }
          }
        }
      }
    }

    if (isRateLimited || matchesData.length === 0) {
       console.log("[TELEMETRY] No matches synced due to rate limit or empty response.");
    }
    
    if (matchesData.length > 0) {
      const batch = writeBatch(db);
      
      // Prioritize live matches, then top leagues (Liga MX = 262, etc)
      matchesData.sort((a: any, b: any) => {
        const aLive = ["1H", "2H", "ET", "P", "HT"].includes(a.fixture.status.short) ? 1 : 0;
        const bLive = ["1H", "2H", "ET", "P", "HT"].includes(b.fixture.status.short) ? 1 : 0;
        if (aLive !== bLive) return bLive - aLive;
        const topLeagues = [262, 16, 39, 140, 135, 78, 253, 228];
        const aTop = topLeagues.includes(a.league.id) ? 1 : 0;
        const bTop = topLeagues.includes(b.league.id) ? 1 : 0;
        return bTop - aTop;
      });

      // Firebase limits 500 writes, safe subset
      const topMatches = matchesData.slice(0, 480);
      
      topMatches.forEach((fixture: any) => {
        const docRef = doc(collection(db, "live_matches"), fixture.fixture.id.toString());
        batch.set(docRef, {
          id: fixture.fixture.id.toString(),
          homeTeam: normalizeName(fixture.teams.home.name),
          awayTeam: normalizeName(fixture.teams.away.name),
          homeEmblem: fixture.teams.home.logo || "⚽",
          awayEmblem: fixture.teams.away.logo || "⚽",
          homeColor: "#888888",
          awayColor: "#888888",
          homeScore: fixture.goals.home || 0,
          awayScore: fixture.goals.away || 0,
          minute: fixture.fixture.status.elapsed || 0,
          status: ["1H", "2H", "ET", "P", "HT"].includes(fixture.fixture.status.short) ? "LIVE" : (["NS", "TBD"].includes(fixture.fixture.status.short) ? "UPCOMING" : "FT"),
          competition: fixture.league.name,
          dateTime: fixture.fixture.date,
          stadium: fixture.fixture.venue.city || "Estadio",
          fixtureStatus: fixture.fixture.status.short,
          updatedAt: new Date().toISOString()
        }, { merge: true });
      });

      await batch.commit();
      console.log("[TELEMETRY] Synchronized live_matches successfully. Count:", topMatches.length);
    }
    return isRateLimited ? "RATE_LIMITED" : "SUCCESS";
  } catch(e: any) {
    console.error("[TELEMETRY Error] syncLiveMatches failed:", e.message);
    return "ERROR";
  }
}

async function syncStandings() {
  console.log("[TELEMETRY] Executing syncStandings pipeline...");
  const apiKey = process.env.API_FOOTBALL_KEY;
  if (!apiKey) return;
  
  try {
    const response = await fetch("https://v3.football.api-sports.io/standings?league=262&season=2023", {
      headers: { "x-apisports-key": apiKey }
    });
    
    let isRateLimited = response.status === 429;
    let data: any = {};
    
    if (!isRateLimited) {
      data = await response.json();
      if (data.errors && Object.keys(data.errors).length > 0) {
        if (data.errors.requests) {
          console.log("[TELEMETRY] API Daily Limit Reached in standings. Using mock data.");
        } else {
          console.warn("[TELEMETRY] API Error detected in standings:", JSON.stringify(data.errors));
        }
        isRateLimited = true;
      }
    }
    
    let standingsData = data.response?.[0]?.league?.standings?.[0];
    
    if (isRateLimited || !standingsData || standingsData.length === 0) {
      console.log("[TELEMETRY] Using mock standings due to rate limit or empty response");
      standingsData = [
        { rank: 1, team: { name: "Club America" }, all: { played: 17, win: 10, draw: 5, lose: 2 }, goalsDiff: 15, points: 35 },
        { rank: 2, team: { name: "Monterrey" }, all: { played: 17, win: 9, draw: 5, lose: 3 }, goalsDiff: 12, points: 32 },
        { rank: 3, team: { name: "Cruz Azul" }, all: { played: 17, win: 10, draw: 3, lose: 4 }, goalsDiff: 10, points: 33 },
        { rank: 4, team: { name: "Tigres UANL" }, all: { played: 17, win: 9, draw: 4, lose: 4 }, goalsDiff: 9, points: 31 },
        { rank: 5, team: { name: "Pumas UNAM" }, all: { played: 17, win: 8, draw: 5, lose: 4 }, goalsDiff: 7, points: 29 },
        { rank: 6, team: { name: "CD Guadalajara" }, all: { played: 17, win: 8, draw: 4, lose: 5 }, goalsDiff: 5, points: 28 },
      ];
    }

    const formattedStandings = standingsData.map((row: any) => ({
      position: row.rank,
      clubName: normalizeName(row.team.name),
      played: row.all.played,
      won: row.all.win,
      drawn: row.all.draw,
      lost: row.all.lose,
      gd: row.goalsDiff,
      points: row.points
    }));

    const tournamentData = {
      id: "ligamx",
      name: "Liga MX",
      status: "LIVE",
      emblem: "🏆",
      season: "Clausura 2024",
      standings: formattedStandings,
      updatedAt: new Date().toISOString()
    };

    const docRef = doc(collection(db, "tournaments"), "ligamx");
    await setDoc(docRef, tournamentData, { merge: true });

    console.log("[TELEMETRY] Synchronized standings/tournaments successfully");
  } catch(e: any) {
    console.error("[TELEMETRY Error] syncStandings failed:", e.message);
  }
}

// Ensure the pipeline is activated when the server boots
function enableTelemetryPipelines() {
  console.log("[TELEMETRY] Booting Core Sync Pipelines...");
  syncStandings();
  
  const BASE_INTERVAL = 30 * 1000;
  const MAX_INTERVAL = 5 * 60 * 1000; // 5 minutes max backoff
  let currentInterval = BASE_INTERVAL;

  const scheduleNextMatchSync = () => {
    setTimeout(async () => {
      const status = await syncLiveMatches();
      
      if (status === "RATE_LIMITED") {
        currentInterval = Math.min(currentInterval * 2, MAX_INTERVAL);
        console.warn(`[TELEMETRY] Rate limited. Backing off syncLiveMatches to ${currentInterval / 1000} seconds.`);
      } else if (status === "SUCCESS") {
        if (currentInterval !== BASE_INTERVAL) {
          console.log(`[TELEMETRY] Sync success. Resetting polling interval to ${BASE_INTERVAL / 1000} seconds.`);
        }
        currentInterval = BASE_INTERVAL;
      }
      // If "ERROR", keep current interval

      scheduleNextMatchSync();
    }, currentInterval);
  };

  // Initial call
  syncLiveMatches().then((status) => {
    if (status === "RATE_LIMITED") {
      currentInterval = Math.min(currentInterval * 2, MAX_INTERVAL);
    }
    scheduleNextMatchSync();
  });
  
  // 30 Minutes Standings Polling
  setInterval(() => {
    syncStandings();
  }, 30 * 60 * 1000);
}

// Configure Vite or Static Files serving
async function bootstrapServer() {
  enableTelemetryPipelines();

  if (process.env.NODE_ENV !== "production") {
    console.log("Configuring Vite dev middleware...");
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    console.log("Serving static assets in production...");
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`GolPatrón server running on http://0.0.0.0:${PORT} in ${process.env.NODE_ENV || "development"} mode`);
  });
}

bootstrapServer().catch((err) => {
  console.error("Failed to bootstrap GolPatrón server:", err);
});
