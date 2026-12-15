const path = require('path');
const express = require('express');
const http = require('http');
const { Server } = require('socket.io');

const app = express();
const server = http.createServer(app);
const io = new Server(server, {
  cors: {
    origin: '*',
    methods: ['GET', 'POST']
  }
});

const PORT = process.env.PORT || 3000;
const LIVE_ADULT_CODE = process.env.LIVE_ADULT_CODE || 'sexylove04';

app.use(express.static(path.join(__dirname, 'public')));

app.get('/ice-config', (req, res) => {
  const iceServers = [
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:stun1.l.google.com:19302' }
  ];

  if (process.env.TURN_URLS && process.env.TURN_USERNAME && process.env.TURN_CREDENTIAL) {
    iceServers.push({
      urls: process.env.TURN_URLS.split(',').map((u) => u.trim()).filter(Boolean),
      username: process.env.TURN_USERNAME,
      credential: process.env.TURN_CREDENTIAL
    });
  }

  res.json({ iceServers });
});

const users = new Map();
const waitingQueue = [];
const activePairs = new Map();
const liveAdultRoom = new Map();
const blockedUsers = new Map();
const reportsCount = new Map();

function broadcastOnlineCount() {
  io.emit('online-count', users.size);
}

function getBlockedSet(socketId) {
  if (!blockedUsers.has(socketId)) {
    blockedUsers.set(socketId, new Set());
  }
  return blockedUsers.get(socketId);
}

function areBlocked(idA, idB) {
  return getBlockedSet(idA).has(idB) || getBlockedSet(idB).has(idA);
}

function removeFromQueue(socketId) {
  const idx = waitingQueue.indexOf(socketId);
  if (idx !== -1) {
    waitingQueue.splice(idx, 1);
  }
}

function pairUsers(idA, idB) {
  removeFromQueue(idA);
  removeFromQueue(idB);

  const userA = users.get(idA);
  const userB = users.get(idB);
  if (!userA || !userB) return false;

  userA.status = 'in-call';
  userB.status = 'in-call';

  activePairs.set(idA, idB);
  activePairs.set(idB, idA);

  io.to(idA).emit('matched', {
    partnerId: idB,
    partnerPseudo: userB.pseudo,
    initiator: true
  });

  io.to(idB).emit('matched', {
    partnerId: idA,
    partnerPseudo: userA.pseudo,
    initiator: false
  });

  return true;
}

function findMatchFor(socketId) {
  const user = users.get(socketId);
  if (!user || user.status !== 'waiting') return;

  for (let i = 0; i < waitingQueue.length; i += 1) {
    const candidateId = waitingQueue[i];
    if (candidateId === socketId) continue;

    const candidate = users.get(candidateId);
    if (!candidate || candidate.status !== 'waiting') continue;
    if (areBlocked(socketId, candidateId)) continue;

    pairUsers(socketId, candidateId);
    return;
  }
}

function leavePair(socketId, notifyPartner = true) {
  const partnerId = activePairs.get(socketId);
  if (!partnerId) return;

  activePairs.delete(partnerId);
  activePairs.delete(socketId);

  const partner = users.get(partnerId);
  if (partner) {
    partner.status = 'idle';
    if (notifyPartner) {
      io.to(partnerId).emit('partner-left');
    }
  }

  const selfUser = users.get(socketId);
  if (selfUser && selfUser.status === 'in-call') {
    selfUser.status = 'idle';
  }
}

function leaveLiveRoom(socketId) {
  if (!liveAdultRoom.has(socketId)) return;
  liveAdultRoom.delete(socketId);
  socket.leave('live-adult-room');
  socket.to('live-adult-room').emit('live-peer-left', { peerId: socketId });

  const user = users.get(socketId);
  if (user && user.status === 'in-live') {
    user.status = 'idle';
  }
}

function cleanupSocket(socketId) {
  removeFromQueue(socketId);
  leavePair(socketId, true);
  leaveLiveRoom(socketId);
  users.delete(socketId);
  broadcastOnlineCount();
}

io.on('connection', (socket) => {
  users.set(socket.id, {
    id: socket.id,
    pseudo: null,
    age: null,
    status: 'idle'
  });
  broadcastOnlineCount();

  socket.on('register', ({ pseudo, age, confirmed18Plus } = {}) => {
    const cleanPseudo = typeof pseudo === 'string' ? pseudo.trim() : '';
    const parsedAge = parseInt(age, 10);

    if (cleanPseudo.length < 3 || cleanPseudo.length > 15) {
      socket.emit('registration-error', 'Le pseudo doit contenir entre 3 et 15 caractères.');
      return;
    }
    if (Number.isNaN(parsedAge) || parsedAge < 18 || parsedAge > 120 || !confirmed18Plus) {
      socket.emit('minor-blocked');
      return;
    }

    leavePair(socket.id, true);
    leaveLiveRoom(socket.id);
    removeFromQueue(socket.id);

    const user = users.get(socket.id) || { id: socket.id };
    user.pseudo = cleanPseudo;
    user.age = parsedAge;
    user.status = 'waiting';
    users.set(socket.id, user);

    if (!waitingQueue.includes(socket.id)) {
      waitingQueue.push(socket.id);
    }

    socket.emit('waiting');
    findMatchFor(socket.id);
  });

  socket.on('join-live-adult', ({ pseudo, age, confirmed18Plus, accessCode } = {}) => {
    const cleanPseudo = typeof pseudo === 'string' ? pseudo.trim() : '';
    const parsedAge = parseInt(age, 10);
    const cleanCode = typeof accessCode === 'string' ? accessCode.trim() : '';

    if (cleanPseudo.length < 3 || cleanPseudo.length > 15) {
      socket.emit('live-error', 'Le pseudo doit contenir entre 3 et 15 caractères.');
      return;
    }
    if (Number.isNaN(parsedAge) || parsedAge < 18 || parsedAge > 120 || !confirmed18Plus) {
      socket.emit('minor-blocked');
      return;
    }
    if (cleanCode !== LIVE_ADULT_CODE) {
      socket.emit('live-error', 'Code d’accès Live Adulte incorrect.');
      return;
    }

    leavePair(socket.id, true);
    removeFromQueue(socket.id);

    const user = users.get(socket.id) || { id: socket.id };
    user.pseudo = cleanPseudo;
    user.age = parsedAge;
    user.status = 'in-live';
    users.set(socket.id, user);

    const existingPeers = [];
    for (const [peerId, peerInfo] of liveAdultRoom.entries()) {
      if (peerId !== socket.id) {
        existingPeers.push({ peerId, pseudo: peerInfo.pseudo });
      }
    }

    liveAdultRoom.set(socket.id, { pseudo: cleanPseudo });
    socket.join('live-adult-room');

    socket.emit('live-joined', { peers: existingPeers });
    socket.to('live-adult-room').emit('live-peer-joined', {
      peerId: socket.id,
      pseudo: cleanPseudo
    });
  });

  socket.on('next-partner', () => {
    leavePair(socket.id, true);
    const user = users.get(socket.id);
    if (!user) return;
    user.status = 'waiting';
    if (!waitingQueue.includes(socket.id)) {
      waitingQueue.push(socket.id);
    }
    socket.emit('waiting');
    findMatchFor(socket.id);
  });

  socket.on('cancel-search', () => {
    removeFromQueue(socket.id);
    const user = users.get(socket.id);
    if (user && user.status === 'waiting') {
      user.status = 'idle';
    }
  });

  socket.on('leave-session', () => {
    removeFromQueue(socket.id);
    leavePair(socket.id, true);
    leaveLiveRoom(socket.id);
    const user = users.get(socket.id);
    if (user) {
      user.status = 'idle';
    }
  });

  socket.on('block-user', ({ targetId } = {}) => {
    if (!targetId) return;
    getBlockedSet(socket.id).add(targetId);
    if (activePairs.get(socket.id) === targetId) {
      leavePair(socket.id, true);
    }
  });

  socket.on('report-user', ({ targetId } = {}) => {
    if (!targetId) return;
    getBlockedSet(socket.id).add(targetId);
    const currentReports = (reportsCount.get(targetId) || 0) + 1;
    reportsCount.set(targetId, currentReports);

    if (activePairs.get(socket.id) === targetId) {
      leavePair(socket.id, true);
    }

    if (currentReports >= 3) {
      io.to(targetId).emit('banned', 'Votre compte a été suspendu suite à plusieurs signalements.');
      const targetSocket = io.sockets.sockets.get(targetId);
      if (targetSocket) {
        cleanupSocket(targetId);
        targetSocket.disconnect(true);
      }
    }
  });

  socket.on('webrtc-offer', ({ to, offer } = {}) => {
    if (!to || !offer) return;
    const sender = users.get(socket.id);
    io.to(to).emit('webrtc-offer', {
      from: socket.id,
      pseudo: sender?.pseudo || 'Partenaire',
      offer
    });
  });

  socket.on('webrtc-answer', ({ to, answer } = {}) => {
    if (!to || !answer) return;
    io.to(to).emit('webrtc-answer', {
      from: socket.id,
      answer
    });
  });

  socket.on('webrtc-ice-candidate', ({ to, candidate } = {}) => {
    if (!to || !candidate) return;
    io.to(to).emit('webrtc-ice-candidate', {
      from: socket.id,
      candidate
    });
  });

  socket.on('chat-message', ({ to, text } = {}) => {
    const cleanText = typeof text === 'string' ? text.trim() : '';
    if (!to || !cleanText) return;
    const sender = users.get(socket.id);
    io.to(to).emit('chat-message', {
      from: socket.id,
      senderPseudo: sender?.pseudo || 'Partenaire',
      text: cleanText
    });
  });

  socket.on('live-chat-message', ({ text } = {}) => {
    const cleanText = typeof text === 'string' ? text.trim() : '';
    if (!cleanText || !liveAdultRoom.has(socket.id)) return;
    const sender = users.get(socket.id);
    socket.to('live-adult-room').emit('live-chat-message', {
      senderPseudo: sender?.pseudo || 'Participant',
      text: cleanText
    });
  });

  socket.on('disconnect', () => {
    cleanupSocket(socket.id);
  });
});

server.listen(PORT, () => {
  console.log(`VibeCam server running on port ${PORT}`);
});
