const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const path = require('path');

const app = express();
const server = http.createServer(app);
const io = new Server(server, {
  cors: { origin: '*' }
});

app.use(express.static(path.join(__dirname, 'public')));

const LIVE_ROOM_NAME = 'live-adult-room';
const LIVE_ROOM_CODE = process.env.LIVE_ROOM_CODE || 'sexylove04';

const users = new Map(); // socketId -> { pseudo, age, reports, roomMode }
let waitingQueue = []; // file d'attente 1-à-1

function broadcastOnlineCount() {
  io.emit('online-count', users.size);
}

function removeFromQueue(socketId) {
  waitingQueue = waitingQueue.filter((id) => id !== socketId);
}

function tryMatchmaking() {
  while (waitingQueue.length >= 2) {
    const id1 = waitingQueue.shift();
    const id2 = waitingQueue.shift();
    const user1 = users.get(id1);
    const user2 = users.get(id2);

    if (!user1 || !user2) {
      if (user1) waitingQueue.unshift(id1);
      if (user2) waitingQueue.unshift(id2);
      continue;
    }

    if (user1.blocked.has(id2) || user2.blocked.has(id1)) {
      waitingQueue.push(id1, id2);
      if (waitingQueue.length === 2) break;
      continue;
    }

    user1.partnerId = id2;
    user2.partnerId = id1;

    io.to(id1).emit('matched', {
      partnerId: id2,
      partnerPseudo: user2.pseudo,
      initiator: true
    });
    io.to(id2).emit('matched', {
      partnerId: id1,
      partnerPseudo: user1.pseudo,
      initiator: false
    });
  }
}

function leaveLiveRoom(socket) {
  const user = users.get(socket.id);
  if (user && user.roomMode === 'live') {
    socket.leave(LIVE_ROOM_NAME);
    socket.to(LIVE_ROOM_NAME).emit('live-peer-left', { peerId: socket.id });
    user.roomMode = null;
  }
}

app.get('/ice-config', (req, res) => {
  res.json({
    iceServers: [
      { urls: 'stun:stun.l.google.com:19302' },
      { urls: 'stun:stun1.l.google.com:19302' }
    ]
  });
});

io.on('connection', (socket) => {
  users.set(socket.id, {
    pseudo: 'Invité',
    age: 18,
    reports: 0,
    blocked: new Set(),
    partnerId: null,
    roomMode: null
  });
  broadcastOnlineCount();

  // Inscription classique (1-à-1)
  socket.on('register', ({ pseudo, age, confirmed18Plus }) => {
    const cleanPseudo = String(pseudo || '').trim();
    const numAge = parseInt(age, 10);

    if (cleanPseudo.length < 3 || cleanPseudo.length > 15) {
      return socket.emit('registration-error', 'Le pseudo doit contenir entre 3 et 15 caractères.');
    }
    if (Number.isNaN(numAge) || numAge < 18 || !confirmed18Plus) {
      return socket.emit('minor-blocked');
    }

    const user = users.get(socket.id);
    if (!user) return;
    user.pseudo = cleanPseudo;
    user.age = numAge;
    user.roomMode = '1v1';

    removeFromQueue(socket.id);
    waitingQueue.push(socket.id);
    socket.emit('waiting');
    tryMatchmaking();
  });

  // Inscription / accès au salon Live Adulte avec code
  socket.on('join-live-adult', ({ pseudo, age, confirmed18Plus, accessCode }) => {
    const cleanPseudo = String(pseudo || '').trim();
    const numAge = parseInt(age, 10);
    const code = String(accessCode || '').trim();

    if (cleanPseudo.length < 3 || cleanPseudo.length > 15) {
      return socket.emit('live-error', 'Le pseudo doit contenir entre 3 et 15 caractères.');
    }
    if (Number.isNaN(numAge) || numAge < 18 || !confirmed18Plus) {
      return socket.emit('minor-blocked');
    }
    if (code !== LIVE_ROOM_CODE) {
      return socket.emit('live-error', 'Code d’accès invalide.');
    }

    const user = users.get(socket.id);
    if (!user) return;

    removeFromQueue(socket.id);
    user.pseudo = cleanPseudo;
    user.age = numAge;
    user.roomMode = 'live';

    const roomSockets = io.sockets.adapter.rooms.get(LIVE_ROOM_NAME) || new Set();
    const existingPeers = [];
    for (const peerId of roomSockets) {
      if (peerId !== socket.id && users.has(peerId)) {
        existingPeers.push({
          peerId,
          pseudo: users.get(peerId).pseudo
        });
      }
    }

    socket.join(LIVE_ROOM_NAME);
    socket.emit('live-joined', { peers: existingPeers });
    socket.to(LIVE_ROOM_NAME).emit('live-peer-joined', {
      peerId: socket.id,
      pseudo: cleanPseudo
    });
  });

  // Signalisation WebRTC universelle (1-à-1 et Live Adulte)
  socket.on('webrtc-offer', ({ to, offer }) => {
    const sender = users.get(socket.id);
    io.to(to).emit('webrtc-offer', {
      from: socket.id,
      pseudo: sender ? sender.pseudo : 'Participant',
      offer
    });
  });

  socket.on('webrtc-answer', ({ to, answer }) => {
    io.to(to).emit('webrtc-answer', {
      from: socket.id,
      answer
    });
  });

  socket.on('webrtc-ice-candidate', ({ to, candidate }) => {
    io.to(to).emit('webrtc-ice-candidate', {
      from: socket.id,
      candidate
    });
  });

  // Chat 1-à-1
  socket.on('chat-message', ({ to, text }) => {
    const sender = users.get(socket.id);
    if (!sender || !to) return;
    io.to(to).emit('chat-message', {
      from: socket.id,
      senderPseudo: sender.pseudo,
      text: String(text || '').slice(0, 400)
    });
  });

  // Chat de groupe Live Adulte
  socket.on('live-chat-message', ({ text }) => {
    const sender = users.get(socket.id);
    if (!sender || sender.roomMode !== 'live') return;
    socket.to(LIVE_ROOM_NAME).emit('live-chat-message', {
      from: socket.id,
      senderPseudo: sender.pseudo,
      text: String(text || '').slice(0, 400)
    });
  });

  socket.on('next-partner', () => {
    const user = users.get(socket.id);
    if (!user) return;
    if (user.partnerId) {
      const oldPartner = users.get(user.partnerId);
      if (oldPartner) oldPartner.partnerId = null;
      io.to(user.partnerId).emit('partner-left');
      user.partnerId = null;
    }
    removeFromQueue(socket.id);
    waitingQueue.push(socket.id);
    socket.emit('waiting');
    tryMatchmaking();
  });

  socket.on('cancel-search', () => {
    removeFromQueue(socket.id);
  });

  socket.on('leave-session', () => {
    const user = users.get(socket.id);
    if (!user) return;
    removeFromQueue(socket.id);
    leaveLiveRoom(socket);
    if (user.partnerId) {
      const oldPartner = users.get(user.partnerId);
      if (oldPartner) oldPartner.partnerId = null;
      io.to(user.partnerId).emit('partner-left');
      user.partnerId = null;
    }
  });

  socket.on('block-user', ({ targetId }) => {
    const user = users.get(socket.id);
    if (user && targetId) user.blocked.add(targetId);
  });

  socket.on('report-user', ({ targetId }) => {
    const reporter = users.get(socket.id);
    const target = users.get(targetId);
    if (reporter && targetId) reporter.blocked.add(targetId);
    if (target) {
      target.reports += 1;
      if (target.reports >= 3) {
        io.to(targetId).emit('banned', 'Votre compte a été suspendu suite à plusieurs signalements.');
      }
    }
  });

  socket.on('disconnect', () => {
    const user = users.get(socket.id);
    removeFromQueue(socket.id);
    leaveLiveRoom(socket);
    if (user && user.partnerId) {
      const oldPartner = users.get(user.partnerId);
      if (oldPartner) oldPartner.partnerId = null;
      io.to(user.partnerId).emit('partner-left');
    }
    users.delete(socket.id);
    broadcastOnlineCount();
  });
});

const PORT = process.env.PORT || 3000;
server.listen(PORT, () => {
  console.log(`VibeCam actif sur le port ${PORT}`);
});
