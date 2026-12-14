const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const path = require('path');

const app = express();
const server = http.createServer(app);
const io = new Server(server, {
  cors: { origin: '*' }
});

// Servir les fichiers statiques du dossier /public
app.use(express.static(path.join(__dirname, 'public')));

// Route pour fournir la configuration ICE (STUN/TURN) au client de manière sécurisée
app.get('/api/ice-config', (req, res) => {
  const iceServers = [
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:stun1.l.google.com:19302' }
  ];

  // Ajout du serveur TURN si les variables d'environnement sont définies
  if (process.env.TURN_URL) {
    iceServers.push({
      urls: process.env.TURN_URL,
      username: process.env.TURN_USER || '',
      credential: process.env.TURN_PASS || ''
    });
  }

  res.json({ iceServers });
});

// --- ÉTAT EN MÉMOIRE ---
const users = new Map(); // socket.id -> { id, pseudo, age, ip, partnerId, blockedUsers: Set }
const waitingQueue = []; // Liste des socket.id en attente
const reportsCount = new Map(); // ip -> nombre de signalements reçus
const bannedIPs = new Map(); // ip -> timestamp de fin de bannissement

const BAN_DURATION_MS = 30 * 60 * 1000; // 30 minutes de bannissement
const MAX_REPORTS = 3;
const SPAM_COOLDOWN_MS = 800; // Minimum 800ms entre deux messages

// Fonction utilitaire : récupérer l'IP réelle (compatible proxy Render)
function getClientIP(socket) {
  const forwarded = socket.handshake.headers['x-forwarded-for'];
  if (forwarded) {
    return forwarded.split(',')[0].trim();
  }
  return socket.handshake.address;
}

// Fonction utilitaire : nettoyer le texte contre l'injection HTML
function sanitizeText(str) {
  if (typeof str !== 'string') return '';
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;')
    .trim();
}

// Diffuser le nombre d'utilisateurs connectés
function broadcastOnlineCount() {
  io.emit('online-count', users.size);
}

// Retirer un utilisateur de la file d'attente
function removeFromQueue(socketId) {
  const index = waitingQueue.indexOf(socketId);
  if (index !== -1) {
    waitingQueue.splice(index, 1);
  }
}

// Algorithme de mise en relation
function matchUsers(socketId) {
  const user = users.get(socketId);
  if (!user || user.partnerId) return;

  // Vérifier si l'utilisateur est banni
  const banExpiry = bannedIPs.get(user.ip);
  if (banExpiry && Date.now() < banExpiry) {
    io.to(socketId).emit('banned', {
      message: 'Votre accès est temporairement suspendu suite à plusieurs signalements.'
    });
    return;
  }

  // Chercher un partenaire compatible dans la file
  let partnerIndex = -1;
  for (let i = 0; i < waitingQueue.length; i++) {
    const candidateId = waitingQueue[i];
    if (candidateId === socketId) continue;

    const candidate = users.get(candidateId);
    if (!candidate || candidate.partnerId) continue;

    // Vérifier les blocages mutuels (par socketId ou IP)
    const userBlockedCandidate = user.blockedUsers.has(candidate.ip);
    const candidateBlockedUser = candidate.blockedUsers.has(user.ip);

    if (!userBlockedCandidate && !candidateBlockedUser) {
      partnerIndex = i;
      break;
    }
  }

  if (partnerIndex !== -1) {
    // Partenaire trouvé !
    const partnerId = waitingQueue.splice(partnerIndex, 1)[0];
    removeFromQueue(socketId);

    const partner = users.get(partnerId);
    user.partnerId = partnerId;
    partner.partnerId = socketId;

    // Le premier utilisateur (initiator: true) créera l'offre WebRTC
    io.to(socketId).emit('matched', {
      partnerId: partner.id,
      partnerPseudo: partner.pseudo,
      initiator: true
    });

    io.to(partnerId).emit('matched', {
      partnerId: user.id,
      partnerPseudo: user.pseudo,
      initiator: false
    });
  } else {
    // Aucun partenaire disponible, ajouter à la file si pas déjà présent
    if (!waitingQueue.includes(socketId)) {
      waitingQueue.push(socketId);
    }
    io.to(socketId).emit('waiting');
  }
}

// Rompre une connexion active proprement
function disconnectPair(socketId, reason = 'left') {
  const user = users.get(socketId);
  if (!user || !user.partnerId) return;

  const partnerId = user.partnerId;
  const partner = users.get(partnerId);

  user.partnerId = null;

  if (partner) {
    partner.partnerId = null;
    io.to(partnerId).emit('partner-disconnected', { reason });
  }
}

io.on('connection', (socket) => {
  const clientIP = getClientIP(socket);

  // Vérifier immédiatement si l'IP est bannie
  const banExpiry = bannedIPs.get(clientIP);
  if (banExpiry && Date.now() < banExpiry) {
    socket.emit('banned', {
      message: 'Vous êtes temporairement banni suite à plusieurs signalements.'
    });
  }

  broadcastOnlineCount();

  // 1. Inscription de l'utilisateur
  socket.on('register', ({ pseudo, age }) => {
    const cleanPseudo = sanitizeText(pseudo);
    const numAge = parseInt(age, 10);

    if (cleanPseudo.length < 3 || cleanPseudo.length > 15 || isNaN(numAge) || numAge < 18) {
      socket.emit('error-msg', 'Données invalides ou âge inférieur à 18 ans.');
      return;
    }

    // Conserver l'historique des blocages de cette IP pour la session serveur
    const existingUser = Array.from(users.values()).find(u => u.ip === clientIP);
    const blockedSet = existingUser ? existingUser.blockedUsers : new Set();

    users.set(socket.id, {
      id: socket.id,
      pseudo: cleanPseudo,
      age: numAge,
      ip: clientIP,
      partnerId: null,
      blockedUsers: blockedSet,
      lastMessageTime: 0
    });

    broadcastOnlineCount();
    matchUsers(socket.id);
  });

  // 2. Relancer une recherche (bouton Suivant ou après déconnexion partenaire)
  socket.on('next', () => {
    const user = users.get(socket.id);
    if (!user) return;

    removeFromQueue(socket.id);
    if (user.partnerId) {
      disconnectPair(socket.id, 'skipped');
    }
    matchUsers(socket.id);
  });

  // 3. Quitter la recherche / l'appel et revenir à l'accueil
  socket.on('leave-queue', () => {
    removeFromQueue(socket.id);
    disconnectPair(socket.id, 'left');
  });

  // 4. Signalisation WebRTC (Offre, Réponse, Candidats ICE)
  socket.on('webrtc-offer', ({ offer }) => {
    const user = users.get(socket.id);
    if (user && user.partnerId) {
      io.to(user.partnerId).emit('webrtc-offer', { offer });
    }
  });

  socket.on('webrtc-answer', ({ answer }) => {
    const user = users.get(socket.id);
    if (user && user.partnerId) {
      io.to(user.partnerId).emit('webrtc-answer', { answer });
    }
  });

  socket.on('webrtc-ice-candidate', ({ candidate }) => {
    const user = users.get(socket.id);
    if (user && user.partnerId) {
      io.to(user.partnerId).emit('webrtc-ice-candidate', { candidate });
    }
  });

  // 5. Chat texte en temps réel avec anti-spam et sanitisation
  socket.on('chat-message', (rawText) => {
    const user = users.get(socket.id);
    if (!user || !user.partnerId) return;

    const now = Date.now();
    if (now - user.lastMessageTime < SPAM_COOLDOWN_MS) {
      socket.emit('error-msg', 'Vous envoyez des messages trop rapidement.');
      return;
    }

    const cleanText = sanitizeText(rawText);
    if (!cleanText || cleanText.length > 300) return;

    user.lastMessageTime = now;

    // Envoyer au partenaire et confirmer à l'expéditeur
    io.to(user.partnerId).emit('chat-message', {
      sender: user.pseudo,
      text: cleanText,
      isSelf: false
    });

    socket.emit('chat-message', {
      sender: 'Moi',
      text: cleanText,
      isSelf: true
    });
  });

  // 6. Bloquer le partenaire actuel
  socket.on('block-partner', () => {
    const user = users.get(socket.id);
    if (!user || !user.partnerId) return;

    const partner = users.get(user.partnerId);
    if (partner) {
      user.blockedUsers.add(partner.ip);
    }

    disconnectPair(socket.id, 'blocked');
    matchUsers(socket.id);
  });

  // 7. Signaler le partenaire actuel
  socket.on('report-partner', ({ reason }) => {
    const user = users.get(socket.id);
    if (!user || !user.partnerId) return;

    const partner = users.get(user.partnerId);
    if (partner) {
      // Bloquer automatiquement la personne signalée
      user.blockedUsers.add(partner.ip);

      // Incrémenter le compteur de signalements
      const currentReports = (reportsCount.get(partner.ip) || 0) + 1;
      reportsCount.set(partner.ip, currentReports);

      if (currentReports >= MAX_REPORTS) {
        bannedIPs.set(partner.ip, Date.now() + BAN_DURATION_MS);
        reportsCount.delete(partner.ip);

        // Déconnecter et notifier l'utilisateur banni
        const partnerSocketId = partner.id;
        removeFromQueue(partnerSocketId);
        disconnectPair(partnerSocketId, 'banned');
        io.to(partnerSocketId).emit('banned', {
          message: 'Vous avez été temporairement banni suite à plusieurs signalements.'
        });
        return;
      }
    }

    disconnectPair(socket.id, 'reported');
    matchUsers(socket.id);
  });

  // 8. Gestion des déconnexions brusques (fermeture d'onglet, perte réseau)
  socket.on('disconnect', () => {
    removeFromQueue(socket.id);
    disconnectPair(socket.id, 'disconnected');
    users.delete(socket.id);
    broadcastOnlineCount();
  });
});

const PORT = process.env.PORT || 3000;
server.listen(PORT, () => {
  console.log(`Serveur démarré sur le port ${PORT}`);
});