import express from 'express';
import http from 'http';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import { WebSocketServer, WebSocket } from 'ws';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = 3000;

interface RoomPlayer {
  uid: string;
  displayName: string;
  elo: number;
  tier: string;
  cueId: string;
  tableId: string;
  voiceMuted: boolean;
  ws: WebSocket;
}

interface BallSnapshot {
  id: number;
  x: number;
  z: number;
  potted: boolean;
}

interface RoomState {
  roomId: string;
  mode: 'online_ranked' | 'online_casual' | 'tournament';
  isPrivate: boolean;
  tableId: string;
  status: 'waiting' | 'playing' | 'finished';
  players: RoomPlayer[];
  currentTurnUid: string | null;
  ballInHandUid: string | null;
  playerGroups: Record<string, 'solid' | 'stripe' | null>;
  winnerUid: string | null;
  turnNumber: number;
  balls: BallSnapshot[] | null;
  createdAt: number;
}

interface QueueEntry {
  uid: string;
  displayName: string;
  elo: number;
  tier: string;
  cueId: string;
  tableId: string;
  mode: 'online_ranked' | 'online_casual' | 'tournament';
  ws: WebSocket;
  joinedAt: number;
}

const rooms = new Map<string, RoomState>();
const socketToRoom = new Map<WebSocket, string>();
const socketToUid = new Map<WebSocket, string>();
const matchmakingQueue: QueueEntry[] = [];

function generateRoomCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = '';
  for (let i = 0; i < 6; i++) {
    code += chars[Math.floor(Math.random() * chars.length)];
  }
  return rooms.has(code) ? generateRoomCode() : code;
}

function serializeRoom(room: RoomState) {
  return {
    roomId: room.roomId,
    mode: room.mode,
    isPrivate: room.isPrivate,
    tableId: room.tableId,
    status: room.status,
    players: room.players.map((p) => ({
      uid: p.uid,
      displayName: p.displayName,
      elo: p.elo,
      tier: p.tier,
      cueId: p.cueId,
      tableId: p.tableId,
      voiceMuted: p.voiceMuted,
    })),
    currentTurnUid: room.currentTurnUid,
    ballInHandUid: room.ballInHandUid,
    playerGroups: room.playerGroups,
    winnerUid: room.winnerUid,
    turnNumber: room.turnNumber,
    balls: room.balls,
  };
}

function sendJson(ws: WebSocket, type: string, payload: unknown) {
  if (ws.readyState === WebSocket.OPEN) {
    ws.send(JSON.stringify({ type, payload }));
  }
}

function broadcastRoom(room: RoomState, type: string, payload: unknown, excludeWs?: WebSocket) {
  for (const player of room.players) {
    if (player.ws !== excludeWs && player.ws.readyState === WebSocket.OPEN) {
      player.ws.send(JSON.stringify({ type, payload }));
    }
  }
}

function removeFromQueue(ws: WebSocket) {
  for (let i = matchmakingQueue.length - 1; i >= 0; i--) {
    if (matchmakingQueue[i].ws === ws) {
      matchmakingQueue.splice(i, 1);
    }
  }
}

function leaveCurrentRoom(ws: WebSocket) {
  removeFromQueue(ws);
  const roomId = socketToRoom.get(ws);
  const uid = socketToUid.get(ws);
  if (!roomId) return;

  const room = rooms.get(roomId);
  socketToRoom.delete(ws);
  if (!room) return;

  const leavingPlayer = room.players.find((p) => p.ws === ws);
  room.players = room.players.filter((p) => p.ws !== ws);

  if (room.players.length === 0) {
    rooms.delete(roomId);
    return;
  }

  if (room.status === 'playing' && leavingPlayer && !room.winnerUid) {
    const remaining = room.players[0];
    room.status = 'finished';
    room.winnerUid = remaining.uid;
    broadcastRoom(room, 'room:opponent_left', {
      leftUid: uid || leavingPlayer.uid,
      winnerUid: remaining.uid,
      room: serializeRoom(room),
    });
  } else {
    broadcastRoom(room, 'room:state', serializeRoom(room));
  }
}

function startApp() {
  const app = express();
  app.use(express.json());

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, rooms: rooms.size, queued: matchmakingQueue.length });
  });

  app.get('/api/rooms', (_req, res) => {
    const publicRooms = Array.from(rooms.values())
      .filter((r) => !r.isPrivate && r.status === 'waiting' && r.players.length === 1)
      .map((r) => ({
        roomId: r.roomId,
        mode: r.mode,
        tableId: r.tableId,
        hostName: r.players[0].displayName,
        hostElo: r.players[0].elo,
        hostTier: r.players[0].tier,
      }));
    res.json({ rooms: publicRooms });
  });

  const server = http.createServer(app);
  const wss = new WebSocketServer({ server, path: '/ws' });

  wss.on('connection', (ws) => {
    ws.on('message', (raw) => {
      let msg: { type: string; payload?: Record<string, unknown> };
      try {
        msg = JSON.parse(String(raw));
      } catch {
        return;
      }

      const type = msg.type;
      const payload = (msg.payload || {}) as Record<string, unknown>;

      if (type === 'auth:identify') {
        const uid = String(payload.uid || '');
        if (uid) socketToUid.set(ws, uid);
        sendJson(ws, 'auth:ok', { uid });
        return;
      }

      if (type === 'room:create') {
        leaveCurrentRoom(ws);
        const uid = String(payload.uid || `guest_${Date.now()}`);
        socketToUid.set(ws, uid);
        const roomId = generateRoomCode();
        const mode = (payload.mode as RoomState['mode']) || 'online_casual';
        const isPrivate = Boolean(payload.isPrivate);
        const tableId = String(payload.tableId || 'table_emerald_club');

        const player: RoomPlayer = {
          uid,
          displayName: String(payload.displayName || 'Jogador').slice(0, 40),
          elo: Number(payload.elo || 1000),
          tier: String(payload.tier || 'Prata'),
          cueId: String(payload.cueId || 'cue_classic_maple'),
          tableId,
          voiceMuted: false,
          ws,
        };

        const room: RoomState = {
          roomId,
          mode,
          isPrivate,
          tableId,
          status: 'waiting',
          players: [player],
          currentTurnUid: uid,
          ballInHandUid: null,
          playerGroups: {},
          winnerUid: null,
          turnNumber: 1,
          balls: null,
          createdAt: Date.now(),
        };

        rooms.set(roomId, room);
        socketToRoom.set(ws, roomId);
        sendJson(ws, 'room:state', serializeRoom(room));
        return;
      }

      if (type === 'room:join') {
        leaveCurrentRoom(ws);
        const roomId = String(payload.roomId || '').toUpperCase().trim();
        const room = rooms.get(roomId);
        if (!room) {
          sendJson(ws, 'room:error', { message: 'Sala não encontrada ou já encerrada.' });
          return;
        }
        if (room.players.length >= 2 || room.status !== 'waiting') {
          sendJson(ws, 'room:error', { message: 'Esta sala já está cheia ou em andamento.' });
          return;
        }

        const uid = String(payload.uid || `guest_${Date.now()}`);
        if (room.players.some((p) => p.uid === uid)) {
          sendJson(ws, 'room:error', { message: 'Você já está conectado nesta sala.' });
          return;
        }

        socketToUid.set(ws, uid);
        const joiner: RoomPlayer = {
          uid,
          displayName: String(payload.displayName || 'Desafiante').slice(0, 40),
          elo: Number(payload.elo || 1000),
          tier: String(payload.tier || 'Prata'),
          cueId: String(payload.cueId || 'cue_classic_maple'),
          tableId: String(payload.tableId || room.tableId),
          voiceMuted: false,
          ws,
        };

        room.players.push(joiner);
        room.status = 'playing';
        room.currentTurnUid = room.players[0].uid;
        room.playerGroups = {
          [room.players[0].uid]: null,
          [joiner.uid]: null,
        };
        socketToRoom.set(ws, roomId);
        broadcastRoom(room, 'room:state', serializeRoom(room));
        broadcastRoom(room, 'room:started', serializeRoom(room));
        return;
      }

      if (type === 'queue:join') {
        leaveCurrentRoom(ws);
        const uid = String(payload.uid || `guest_${Date.now()}`);
        socketToUid.set(ws, uid);
        const mode = (payload.mode as QueueEntry['mode']) || 'online_casual';

        const opponentIdx = matchmakingQueue.findIndex(
          (q) => q.mode === mode && q.uid !== uid && q.ws.readyState === WebSocket.OPEN,
        );

        if (opponentIdx !== -1) {
          const opponent = matchmakingQueue.splice(opponentIdx, 1)[0];
          const roomId = generateRoomCode();
          const p1: RoomPlayer = {
            uid: opponent.uid,
            displayName: opponent.displayName,
            elo: opponent.elo,
            tier: opponent.tier,
            cueId: opponent.cueId,
            tableId: opponent.tableId,
            voiceMuted: false,
            ws: opponent.ws,
          };
          const p2: RoomPlayer = {
            uid,
            displayName: String(payload.displayName || 'Jogador').slice(0, 40),
            elo: Number(payload.elo || 1000),
            tier: String(payload.tier || 'Prata'),
            cueId: String(payload.cueId || 'cue_classic_maple'),
            tableId: String(payload.tableId || opponent.tableId),
            voiceMuted: false,
            ws,
          };

          const room: RoomState = {
            roomId,
            mode,
            isPrivate: false,
            tableId: p1.tableId,
            status: 'playing',
            players: [p1, p2],
            currentTurnUid: p1.uid,
            ballInHandUid: null,
            playerGroups: { [p1.uid]: null, [p2.uid]: null },
            winnerUid: null,
            turnNumber: 1,
            balls: null,
            createdAt: Date.now(),
          };

          rooms.set(roomId, room);
          socketToRoom.set(p1.ws, roomId);
          socketToRoom.set(p2.ws, roomId);
          broadcastRoom(room, 'room:state', serializeRoom(room));
          broadcastRoom(room, 'room:started', serializeRoom(room));
        } else {
          matchmakingQueue.push({
            uid,
            displayName: String(payload.displayName || 'Jogador').slice(0, 40),
            elo: Number(payload.elo || 1000),
            tier: String(payload.tier || 'Prata'),
            cueId: String(payload.cueId || 'cue_classic_maple'),
            tableId: String(payload.tableId || 'table_emerald_club'),
            mode,
            ws,
            joinedAt: Date.now(),
          });
          sendJson(ws, 'queue:waiting', { mode });
        }
        return;
      }

      if (type === 'queue:leave') {
        removeFromQueue(ws);
        sendJson(ws, 'queue:left', {});
        return;
      }

      if (type === 'room:leave') {
        leaveCurrentRoom(ws);
        return;
      }

      const roomId = socketToRoom.get(ws);
      if (!roomId) return;
      const room = rooms.get(roomId);
      if (!room) return;
      const senderUid = socketToUid.get(ws) || '';

      if (type === 'game:aim') {
        if (room.currentTurnUid !== senderUid) return;
        broadcastRoom(room, 'game:aim', payload, ws);
        return;
      }

      if (type === 'game:ball_place') {
        if (room.ballInHandUid !== senderUid) return;
        broadcastRoom(room, 'game:ball_place', payload, ws);
        return;
      }

      if (type === 'game:shot') {
        if (room.status !== 'playing' || room.currentTurnUid !== senderUid) return;
        room.ballInHandUid = null;
        broadcastRoom(room, 'game:shot', { ...payload, shooterUid: senderUid }, ws);
        return;
      }

      if (type === 'game:turn_settled') {
        if (room.status !== 'playing' || room.currentTurnUid !== senderUid) return;
        room.balls = (payload.balls as BallSnapshot[]) || room.balls;
        room.currentTurnUid = (payload.nextTurnUid as string) || room.currentTurnUid;
        room.ballInHandUid = (payload.ballInHandUid as string | null) ?? null;
        room.playerGroups =
          (payload.playerGroups as RoomState['playerGroups']) || room.playerGroups;
        room.turnNumber += 1;

        if (payload.winnerUid) {
          room.status = 'finished';
          room.winnerUid = String(payload.winnerUid);
        }

        broadcastRoom(room, 'game:turn_settled', {
          room: serializeRoom(room),
          summary: payload.summary || null,
        });
        return;
      }

      if (type === 'game:chat') {
        const text = String(payload.text || '').trim().slice(0, 180);
        if (!text) return;
        const sender = room.players.find((p) => p.ws === ws);
        broadcastRoom(room, 'game:chat', {
          id: `${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
          senderUid: sender?.uid || senderUid,
          senderName: sender?.displayName || 'Jogador',
          text,
          timestamp: Date.now(),
        });
        return;
      }

      // WebRTC Voice Chat Signaling
      if (type === 'rtc:offer' || type === 'rtc:answer' || type === 'rtc:ice') {
        broadcastRoom(room, type, { ...payload, fromUid: senderUid }, ws);
        return;
      }

      if (type === 'rtc:voice_state') {
        const player = room.players.find((p) => p.ws === ws);
        if (player) {
          player.voiceMuted = Boolean(payload.muted);
          broadcastRoom(room, 'room:state', serializeRoom(room));
        }
      }
    });

    ws.on('close', () => {
      leaveCurrentRoom(ws);
      socketToUid.delete(ws);
    });
  });

  if (process.env.NODE_ENV !== 'production') {
    import('vite')
      .then(async ({ createServer }) => {
        const vite = await createServer({
          server: { middlewareMode: true },
          appType: 'spa',
        });
        app.use(vite.middlewares);
        server.listen(PORT, '0.0.0.0', () => {
          console.log(`Sinuca Royale 3D dev server running on http://0.0.0.0:${PORT}`);
        });
      })
      .catch((err) => {
        console.error('Failed to start Vite dev middleware:', err);
      });
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    if (fs.existsSync(distDir)) {
      app.use(express.static(distDir));
      app.get('*', (_req, res) => {
        res.sendFile(path.join(distDir, 'index.html'));
      });
    }
    server.listen(PORT, '0.0.0.0', () => {
      console.log(`Sinuca Royale 3D production server running on http://0.0.0.0:${PORT}`);
    });
  }
}

startApp();
