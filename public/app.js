const socket = io();

// --- ÉLÉMENTS DU DOM ---
const screens = {
  register: document.getElementById('screen-register'),
  waiting: document.getElementById('screen-waiting'),
  call: document.getElementById('screen-call')
};

const onlineCountEl = document.getElementById('online-count');
const registerForm = document.getElementById('register-form');
const pseudoInput = document.getElementById('pseudo');
const ageInput = document.getElementById('age');
const confirmAgeCheckbox = document.getElementById('confirm-age');
const formErrorEl = document.getElementById('form-error');
const accessDeniedBox = document.getElementById('access-denied-box');
const accessDeniedText = document.getElementById('access-denied-text');

const waitingVideo = document.getElementById('waiting-video');
const waitingSubtext = document.getElementById('waiting-subtext');
const btnCancelWait = document.getElementById('btn-cancel-wait');

const remoteVideo = document.getElementById('remote-video');
const localVideo = document.getElementById('local-video');
const connectingBadge = document.getElementById('connecting-badge');
const partnerPseudoEl = document.getElementById('partner-pseudo');
const camOffBadge = document.getElementById('cam-off-badge');

const chatMessagesEl = document.getElementById('chat-messages');
const chatForm = document.getElementById('chat-form');
const chatInput = document.getElementById('chat-input');

const btnToggleMic = document.getElementById('btn-toggle-mic');
const btnToggleCam = document.getElementById('btn-toggle-cam');
const btnNext = document.getElementById('btn-next');
const btnOpenReport = document.getElementById('btn-open-report');
const btnBlock = document.getElementById('btn-block');
const btnQuit = document.getElementById('btn-quit');

const reportModal = document.getElementById('report-modal');
const btnCloseReport = document.getElementById('btn-close-report');
const toastEl = document.getElementById('toast');

// --- VARIABLES D'ÉTAT ---
let localStream = null;
let peerConnection = null;
let iceConfig = {
  iceServers: [{ urls: 'stun:stun.l.google.com:19302' }]
};
let isMicEnabled = true;
let isCamEnabled = true;
let pendingCandidates = [];

const UNDERAGE_STORAGE_KEY = 'vibecam_underage_blocked';

// --- INITIALISATION ---
(async function init() {
  // Vérifier si l'utilisateur a déjà été bloqué pour minorité (< 18 ans)
  if (localStorage.getItem(UNDERAGE_STORAGE_KEY) === 'true') {
    lockUnderageAccess();
  }

  // Charger la configuration STUN/TURN depuis le serveur
  try {
    const res = await fetch('/api/ice-config');
    if (res.ok) {
      iceConfig = await res.json();
    }
  } catch (err) {
    console.warn('Utilisation de la configuration STUN par défaut.');
  }
})();

// Bloquer l'interface si l'utilisateur est mineur
function lockUnderageAccess(customMsg) {
  registerForm.classList.add('hidden');
  accessDeniedBox.classList.remove('hidden');
  if (customMsg) {
    accessDeniedText.textContent = customMsg;
  }
}

// Changer d'écran avec transition fluide
function showScreen(screenName) {
  Object.values(screens).forEach(s => s.classList.remove('active'));
  screens[screenName].classList.add('active');
}

// Afficher une notification temporaire
let toastTimeout;
function showToast(message) {
  toastEl.textContent = message;
  toastEl.classList.remove('hidden');
  clearTimeout(toastTimeout);
  toastTimeout = setTimeout(() => {
    toastEl.classList.add('hidden');
  }, 3200);
}

// Demander l'accès à la caméra et au micro avec gestion claire des erreurs
async function startLocalMedia() {
  if (localStream) return true;

  if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
    showFormError('Votre navigateur ne supporte pas la vidéo WebRTC ou la connexion n’est pas sécurisée (HTTPS requis).');
    return false;
  }

  try {
    localStream = await navigator.mediaDevices.getUserMedia({
      video: { facingMode: 'user', width: { ideal: 1280 }, height: { ideal: 720 } },
      audio: { echoCancellation: true, noiseSuppression: true }
    });

    waitingVideo.srcObject = localStream;
    localVideo.srcObject = localStream;
    return true;
  } catch (err) {
    let errorMessage = 'Impossible d’accéder à la caméra ou au microphone.';
    if (err.name === 'NotAllowedError' || err.name === 'PermissionDeniedError') {
      errorMessage = 'Accès caméra/micro refusé. Veuillez autoriser les permissions dans les réglages de votre navigateur.';
    } else if (err.name === 'NotFoundError' || err.name === 'DevicesNotFoundError') {
      errorMessage = 'Aucune caméra ou microphone détecté sur cet appareil.';
    } else if (err.name === 'NotReadableError') {
      errorMessage = 'Votre caméra est déjà utilisée par une autre application.';
    }
    showFormError(errorMessage);
    return false;
  }
}

function stopLocalMedia() {
  if (localStream) {
    localStream.getTracks().forEach(track => track.stop());
    localStream = null;
  }
  waitingVideo.srcObject = null;
  localVideo.srcObject = null;
}

function showFormError(msg) {
  formErrorEl.textContent = msg;
  formErrorEl.classList.remove('hidden');
}

// --- GESTION DE L'INSCRIPTION ---
registerForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  formErrorEl.classList.add('hidden');

  if (localStorage.getItem(UNDERAGE_STORAGE_KEY) === 'true') {
    lockUnderageAccess();
    return;
  }

  const pseudo = pseudoInput.value.trim();
  const age = parseInt(ageInput.value, 10);
  const confirmed = confirmAgeCheckbox.checked;

  if (pseudo.length < 3 || pseudo.length > 15) {
    showFormError('Le pseudo doit contenir entre 3 et 15 caractères.');
    return;
  }

  if (isNaN(age) || age < 1) {
    showFormError('Veuillez entrer un âge valide.');
    return;
  }

  // Blocage définitif en localStorage si l'âge est inférieur à 18 ans
  if (age < 18) {
    localStorage.setItem(UNDERAGE_STORAGE_KEY, 'true');
    lockUnderageAccess();
    return;
  }

  if (!confirmed) {
    showFormError('Vous devez cocher la case confirmant que vous avez 18 ans ou plus.');
    return;
  }

  // Activer la caméra avant d'entrer dans la file d'attente
  const mediaReady = await startLocalMedia();
  if (!mediaReady) return;

  socket.emit('register', { pseudo, age });
});

// --- LOGIQUE WEBRTC ---
function cleanupPeerConnection() {
  if (peerConnection) {
    peerConnection.ontrack = null;
    peerConnection.onicecandidate = null;
    peerConnection.oniceconnectionstatechange = null;
    peerConnection.close();
    peerConnection = null;
  }
  remoteVideo.srcObject = null;
  pendingCandidates = [];
  connectingBadge.classList.remove('hidden');
}

function createPeerConnection() {
  cleanupPeerConnection();
  peerConnection = new RTCPeerConnection(iceConfig);

  // Ajouter nos pistes audio/vidéo locales
  if (localStream) {
    localStream.getTracks().forEach(track => {
      peerConnection.addTrack(track, localStream);
    });
  }

  // Recevoir le flux vidéo/audio du partenaire
  peerConnection.ontrack = (event) => {
    if (event.streams && event.streams[0]) {
      remoteVideo.srcObject = event.streams[0];
      connectingBadge.classList.add('hidden');
    }
  };

  // Envoyer nos candidats ICE au partenaire via Socket.io
  peerConnection.onicecandidate = (event) => {
    if (event.candidate) {
      socket.emit('webrtc-ice-candidate', { candidate: event.candidate });
    }
  };

  peerConnection.oniceconnectionstatechange = () => {
    if (!peerConnection) return;
    const state = peerConnection.iceConnectionState;
    if (state === 'connected' || state === 'completed') {
      connectingBadge.classList.add('hidden');
    } else if (state === 'disconnected' || state === 'failed') {
      showToast('Connexion vidéo instable...');
    }
  };
}

async function flushPendingCandidates() {
  while (pendingCandidates.length > 0 && peerConnection) {
    const candidate = pendingCandidates.shift();
    try {
      await peerConnection.addIceCandidate(new RTCIceCandidate(candidate));
    } catch (e) {
      console.error('Erreur ajout ICE candidate:', e);
    }
  }
}

// --- ÉVÉNEMENTS SOCKET.IO ---
socket.on('online-count', (count) => {
  onlineCountEl.textContent = count;
});

socket.on('waiting', () => {
  cleanupPeerConnection();
  waitingSubtext.textContent = 'Connexion en cours avec une personne disponible';
  showScreen('waiting');
});

socket.on('matched', async ({ partnerPseudo, initiator }) => {
  partnerPseudoEl.textContent = partnerPseudo;
  chatMessagesEl.innerHTML = '';
  showScreen('call');
  createPeerConnection();

  if (initiator) {
    try {
      const offer = await peerConnection.createOffer();
      await peerConnection.setLocalDescription(offer);
      socket.emit('webrtc-offer', { offer });
    } catch (err) {
      console.error('Erreur création offre WebRTC:', err);
    }
  }
});

socket.on('webrtc-offer', async ({ offer }) => {
  if (!peerConnection) createPeerConnection();
  try {
    await peerConnection.setRemoteDescription(new RTCSessionDescription(offer));
    await flushPendingCandidates();
    const answer = await peerConnection.createAnswer();
    await peerConnection.setLocalDescription(answer);
    socket.emit('webrtc-answer', { answer });
  } catch (err) {
    console.error('Erreur traitement offre WebRTC:', err);
  }
});

socket.on('webrtc-answer', async ({ answer }) => {
  if (!peerConnection) return;
  try {
    await peerConnection.setRemoteDescription(new RTCSessionDescription(answer));
    await flushPendingCandidates();
  } catch (err) {
    console.error('Erreur traitement réponse WebRTC:', err);
  }
});

socket.on('webrtc-ice-candidate', async ({ candidate }) => {
  if (!peerConnection || !peerConnection.remoteDescription) {
    pendingCandidates.push(candidate);
    return;
  }
  try {
    await peerConnection.addIceCandidate(new RTCIceCandidate(candidate));
  } catch (err) {
    console.error('Erreur ICE candidate:', err);
  }
});

socket.on('partner-disconnected', ({ reason }) => {
  cleanupPeerConnection();
  const messages = {
    skipped: 'Votre partenaire est passé au suivant. Recherche...',
    disconnected: 'Votre partenaire s’est déconnecté. Recherche...',
    left: 'Votre partenaire a quitté la conversation. Recherche...',
    blocked: 'Conversation terminée. Recherche...',
    reported: 'Conversation terminée. Recherche...'
  };
  showToast(messages[reason] || 'Partenaire déconnecté. Recherche...');
  socket.emit('next');
});

socket.on('chat-message', ({ sender, text, isSelf }) => {
  const bubble = document.createElement('div');
  bubble.className = `msg-bubble ${isSelf ? 'self' : ''}`;

  // Utilisation de textContent pour garantir zéro injection HTML côté client
  const senderSpan = document.createElement('span');
  senderSpan.className = 'msg-sender';
  senderSpan.textContent = sender;

  const textNode = document.createTextNode(text);

  bubble.appendChild(senderSpan);
  bubble.appendChild(textNode);
  chatMessagesEl.appendChild(bubble);

  // Garder uniquement les 25 derniers messages en mémoire DOM et scroller en bas
  while (chatMessagesEl.children.length > 25) {
    chatMessagesEl.removeChild(chatMessagesEl.firstChild);
  }
  chatMessagesEl.scrollTop = chatMessagesEl.scrollHeight;
});

socket.on('error-msg', (msg) => {
  showToast(msg);
});

socket.on('banned', ({ message }) => {
  cleanupPeerConnection();
  stopLocalMedia();
  showScreen('register');
  lockUnderageAccess(message);
});

// --- CONTRÔLES UTILISATEUR ---
chatForm.addEventListener('submit', (e) => {
  e.preventDefault();
  const text = chatInput.value.trim();
  if (!text) return;
  socket.emit('chat-message', text);
  chatInput.value = '';
});

btnToggleMic.addEventListener('click', () => {
  if (!localStream) return;
  isMicEnabled = !isMicEnabled;
  localStream.getAudioTracks().forEach(track => (track.enabled = isMicEnabled));

  btnToggleMic.classList.toggle('muted-state', !isMicEnabled);
  document.getElementById('icon-mic-on').classList.toggle('hidden', !isMicEnabled);
  document.getElementById('icon-mic-off').classList.toggle('hidden', isMicEnabled);
});

btnToggleCam.addEventListener('click', () => {
  if (!localStream) return;
  isCamEnabled = !isCamEnabled;
  localStream.getVideoTracks().forEach(track => (track.enabled = isCamEnabled));

  btnToggleCam.classList.toggle('muted-state', !isCamEnabled);
  document.getElementById('icon-cam-on').classList.toggle('hidden', !isCamEnabled);
  document.getElementById('icon-cam-off').classList.toggle('hidden', isCamEnabled);
  camOffBadge.classList.toggle('hidden', isCamEnabled);
});

btnNext.addEventListener('click', () => {
  cleanupPeerConnection();
  socket.emit('next');
});

btnBlock.addEventListener('click', () => {
  cleanupPeerConnection();
  showToast('Utilisateur bloqué.');
  socket.emit('block-partner');
});

btnOpenReport.addEventListener('click', () => {
  reportModal.classList.remove('hidden');
});

btnCloseReport.addEventListener('click', () => {
  reportModal.classList.add('hidden');
});

document.querySelectorAll('.reason-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    const reason = btn.getAttribute('data-reason');
    reportModal.classList.add('hidden');
    cleanupPeerConnection();
    showToast('Signalement envoyé et utilisateur bloqué.');
    socket.emit('report-partner', { reason });
  });
});

function quitToHome() {
  cleanupPeerConnection();
  stopLocalMedia();
  socket.emit('leave-queue');
  showScreen('register');
}

btnCancelWait.addEventListener('click', quitToHome);
btnQuit.addEventListener('click', quitToHome);
