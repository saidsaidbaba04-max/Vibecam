const socket = io();

// Éléments du DOM
const screens = {
  register: document.getElementById('screen-register'),
  waiting: document.getElementById('screen-waiting'),
  call: document.getElementById('screen-call')
};

const onlineCountEl = document.getElementById('online-count');
const registerForm = document.getElementById('register-form');
const pseudoInput = document.getElementById('pseudo');
const ageInput = document.getElementById('age');
const confirmAgeInput = document.getElementById('confirm-age');
const formErrorEl = document.getElementById('form-error');
const accessDeniedBox = document.getElementById('access-denied-box');
const accessDeniedText = document.getElementById('access-denied-text');

const waitingVideo = document.getElementById('waiting-video');
const localVideo = document.getElementById('local-video');
const remoteVideo = document.getElementById('remote-video');
const connectingBadge = document.getElementById('connecting-badge');
const camOffBadge = document.getElementById('cam-off-badge');
const partnerPseudoEl = document.getElementById('partner-pseudo');

const btnCancelWait = document.getElementById('btn-cancel-wait');
const btnToggleMic = document.getElementById('btn-toggle-mic');
const btnToggleCam = document.getElementById('btn-toggle-cam');
const btnNext = document.getElementById('btn-next');
const btnOpenReport = document.getElementById('btn-open-report');
const btnBlock = document.getElementById('btn-block');
const btnQuit = document.getElementById('btn-quit');

const iconMicOn = document.getElementById('icon-mic-on');
const iconMicOff = document.getElementById('icon-mic-off');
const iconCamOn = document.getElementById('icon-cam-on');
const iconCamOff = document.getElementById('icon-cam-off');

const chatMessagesEl = document.getElementById('chat-messages');
const chatForm = document.getElementById('chat-form');
const chatInput = document.getElementById('chat-input');

const reportModal = document.getElementById('report-modal');
const btnCloseReport = document.getElementById('btn-close-report');
const reasonBtns = document.querySelectorAll('.reason-btn');
const toastEl = document.getElementById('toast');

// État local
let localStream = null;
let peerConnection = null;
let currentPartner = null; // { socketId, pseudo }
let isInitiator = false;
let micEnabled = true;
let camEnabled = true;
let rtcConfig = {
  iceServers: [
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:stun1.l.google.com:19302' }
  ]
};

// Récupérer la config ICE (STUN + éventuel TURN) depuis le serveur
fetch('/ice-config')
  .then((r) => r.json())
  .then((cfg) => {
    if (cfg && Array.isArray(cfg.iceServers) && cfg.iceServers.length > 0) {
      rtcConfig = cfg;
    }
  })
  .catch(() => {});

// Notification temporaire
let toastTimeout = null;
function showToast(message) {
  toastEl.textContent = message;
  toastEl.classList.remove('hidden');
  clearTimeout(toastTimeout);
  toastTimeout = setTimeout(() => {
    toastEl.classList.add('hidden');
  }, 3200);
}

// Changement d'écran fluide
function showScreen(screenName) {
  Object.values(screens).forEach((el) => el.classList.remove('active'));
  if (screens[screenName]) {
    screens[screenName].classList.add('active');
  }
}

// Vérification blocage localStorage (mineur ou banni)
function checkLocalRestrictions() {
  if (localStorage.getItem('vibecam_banned') === 'true') {
    accessDeniedText.textContent = "Votre accès a été suspendu suite à plusieurs signalements.";
    accessDeniedBox.classList.remove('hidden');
    registerForm.classList.add('hidden');
    return true;
  }
  if (localStorage.getItem('vibecam_minor_blocked') === 'true') {
    accessDeniedText.textContent = "Accès refusé. Cette plateforme est strictement réservée aux personnes majeures (18 ans et plus).";
    accessDeniedBox.classList.remove('hidden');
    registerForm.classList.add('hidden');
    return true;
  }
  return false;
}

checkLocalRestrictions();

// Demande d'accès caméra + micro
async function initMedia() {
  if (localStream) return localStream;
  try {
    localStream = await navigator.mediaDevices.getUserMedia({
      video: { facingMode: 'user', width: { ideal: 1280 }, height: { ideal: 720 } },
      audio: { echoCancellation: true, noiseSuppression: true }
    });
    waitingVideo.srcObject = localStream;
    localVideo.srcObject = localStream;
    micEnabled = true;
    camEnabled = true;
    updateMediaButtons();
    return localStream;
  } catch (err) {
    console.error('Erreur média:', err);
    throw new Error("Impossible d'accéder à la caméra ou au micro. Vérifiez les autorisations du navigateur.");
  }
}

function stopMedia() {
  if (localStream) {
    localStream.getTracks().forEach((track) => track.stop());
    localStream = null;
  }
  waitingVideo.srcObject = null;
  localVideo.srcObject = null;
}

function updateMediaButtons() {
  iconMicOn.classList.toggle('hidden', !micEnabled);
  iconMicOff.classList.toggle('hidden', micEnabled);
  btnToggleMic.classList.toggle('muted-state', !micEnabled);

  iconCamOn.classList.toggle('hidden', !camEnabled);
  iconCamOff.classList.toggle('hidden', camEnabled);
  btnToggleCam.classList.toggle('muted-state', !camEnabled);
  camOffBadge.classList.toggle('hidden', camEnabled);
}

// Fermeture propre de la connexion WebRTC
function closePeerConnection() {
  if (peerConnection) {
    peerConnection.ontrack = null;
    peerConnection.onicecandidate = null;
    peerConnection.onconnectionstatechange = null;
    peerConnection.close();
    peerConnection = null;
  }
  remoteVideo.srcObject = null;
  currentPartner = null;
  isInitiator = false;
  chatMessagesEl.innerHTML = '';
  reportModal.classList.add('hidden');
}

// Création d'une PeerConnection WebRTC
function createPeerConnection(partnerId) {
  closePeerConnection();
  currentPartner = { socketId: partnerId, pseudo: partnerPseudoEl.textContent || 'Partenaire' };

  const pc = new RTCPeerConnection(rtcConfig);
  peerConnection = pc;

  if (localStream) {
    localStream.getTracks().forEach((track) => {
      pc.addTrack(track, localStream);
    });
  }

  pc.ontrack = (event) => {
    if (event.streams && event.streams[0]) {
      remoteVideo.srcObject = event.streams[0];
      connectingBadge.classList.add('hidden');
    }
  };

  pc.onicecandidate = (event) => {
    if (event.candidate && currentPartner) {
      socket.emit('webrtc-ice-candidate', {
        to: currentPartner.socketId,
        candidate: event.candidate
      });
    }
  };

  pc.onconnectionstatechange = () => {
    if (!peerConnection) return;
    if (peerConnection.connectionState === 'connected') {
      connectingBadge.classList.add('hidden');
    } else if (['failed', 'disconnected', 'closed'].includes(peerConnection.connectionState)) {
      connectingBadge.classList.remove('hidden');
    }
  };

  return pc;
}

// Soumission du formulaire d'inscription
registerForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  formErrorEl.classList.add('hidden');

  if (checkLocalRestrictions()) return;

  const pseudo = pseudoInput.value.trim();
  const age = parseInt(ageInput.value, 10);
  const confirmed = confirmAgeInput.checked;

  if (pseudo.length < 3 || pseudo.length > 15) {
    formErrorEl.textContent = 'Le pseudo doit contenir entre 3 et 15 caractères.';
    formErrorEl.classList.remove('hidden');
    return;
  }

  if (Number.isNaN(age) || age < 1 || age > 120) {
    formErrorEl.textContent = 'Veuillez saisir un âge valide.';
    formErrorEl.classList.remove('hidden');
    return;
  }

  if (age < 18) {
    localStorage.setItem('vibecam_minor_blocked', 'true');
    checkLocalRestrictions();
    return;
  }

  if (!confirmed) {
    formErrorEl.textContent = 'Vous devez confirmer avoir 18 ans ou plus.';
    formErrorEl.classList.remove('hidden');
    return;
  }

  try {
    await initMedia();
    socket.emit('register', { pseudo, age, confirmed18Plus: confirmed });
  } catch (err) {
    formErrorEl.textContent = err.message;
    formErrorEl.classList.remove('hidden');
  }
});

// Annuler la recherche
btnCancelWait.addEventListener('click', () => {
  socket.emit('cancel-search');
  closePeerConnection();
  stopMedia();
  showScreen('register');
});

// Micro On/Off
btnToggleMic.addEventListener('click', () => {
  if (!localStream) return;
  micEnabled = !micEnabled;
  localStream.getAudioTracks().forEach((t) => (t.enabled = micEnabled));
  updateMediaButtons();
});

// Caméra On/Off
btnToggleCam.addEventListener('click', () => {
  if (!localStream) return;
  camEnabled = !camEnabled;
  localStream.getVideoTracks().forEach((t) => (t.enabled = camEnabled));
  updateMediaButtons();
});

// Partenaire suivant
btnNext.addEventListener('click', () => {
  closePeerConnection();
  connectingBadge.classList.remove('hidden');
  showScreen('waiting');
  socket.emit('next-partner');
});

// Quitter vers l'accueil
btnQuit.addEventListener('click', () => {
  socket.emit('leave-session');
  closePeerConnection();
  stopMedia();
  showScreen('register');
});

// Bloquer le partenaire actuel
btnBlock.addEventListener('click', () => {
  if (!currentPartner) return;
  socket.emit('block-user', { targetId: currentPartner.socketId });
  showToast(`${currentPartner.pseudo} a été bloqué.`);
  closePeerConnection();
  connectingBadge.classList.remove('hidden');
  showScreen('waiting');
  socket.emit('next-partner');
});

// Ouvrir / fermer modale de signalement
btnOpenReport.addEventListener('click', () => {
  if (!currentPartner) return;
  reportModal.classList.remove('hidden');
});

btnCloseReport.addEventListener('click', () => {
  reportModal.classList.add('hidden');
});

// Envoyer un signalement
reasonBtns.forEach((btn) => {
  btn.addEventListener('click', () => {
    if (!currentPartner) return;
    const reason = btn.getAttribute('data-reason');
    socket.emit('report-user', { targetId: currentPartner.socketId, reason });
    reportModal.classList.add('hidden');
    showToast('Signalement envoyé et utilisateur bloqué.');
    closePeerConnection();
    connectingBadge.classList.remove('hidden');
    showScreen('waiting');
    socket.emit('next-partner');
  });
});

// Envoi message chat
chatForm.addEventListener('submit', (e) => {
  e.preventDefault();
  const text = chatInput.value.trim();
  if (!text || !currentPartner) return;

  socket.emit('chat-message', { to: currentPartner.socketId, text });
  appendMessage('Moi', text, true);
  chatInput.value = '';
});

function appendMessage(sender, text, isSelf) {
  const bubble = document.createElement('div');
  bubble.className = `msg-bubble ${isSelf ? 'self' : ''}`;

  const senderSpan = document.createElement('span');
  senderSpan.className = 'msg-sender';
  senderSpan.textContent = sender;

  const textNode = document.createElement('span');
  textNode.textContent = text;

  bubble.appendChild(senderSpan);
  bubble.appendChild(textNode);
  chatMessagesEl.appendChild(bubble);
  chatMessagesEl.scrollTop = chatMessagesEl.scrollHeight;
}

// Événements Socket.io
socket.on('online-count', (count) => {
  onlineCountEl.textContent = count;
});

socket.on('registration-error', (message) => {
  formErrorEl.textContent = message;
  formErrorEl.classList.remove('hidden');
});

socket.on('minor-blocked', () => {
  localStorage.setItem('vibecam_minor_blocked', 'true');
  stopMedia();
  checkLocalRestrictions();
  showScreen('register');
});

socket.on('banned', (message) => {
  localStorage.setItem('vibecam_banned', 'true');
  closePeerConnection();
  stopMedia();
  checkLocalRestrictions();
  accessDeniedText.textContent = message || 'Votre compte a été banni suite à des signalements.';
  showScreen('register');
});

socket.on('waiting', () => {
  connectingBadge.classList.remove('hidden');
  showScreen('waiting');
});

socket.on('matched', async ({ partnerId, partnerPseudo, initiator }) => {
  closePeerConnection();
  isInitiator = initiator;
  partnerPseudoEl.textContent = partnerPseudo || 'Partenaire';
  currentPartner = { socketId: partnerId, pseudo: partnerPseudo || 'Partenaire' };
  connectingBadge.classList.remove('hidden');
  showScreen('call');

  const pc = createPeerConnection(partnerId);

  if (isInitiator) {
    try {
      const offer = await pc.createOffer();
      await pc.setLocalDescription(offer);
      socket.emit('webrtc-offer', { to: partnerId, offer });
    } catch (err) {
      console.error('Erreur création offer:', err);
    }
  }
});

socket.on('webrtc-offer', async ({ from, offer }) => {
  if (!peerConnection || !currentPartner || currentPartner.socketId !== from) {
    createPeerConnection(from);
  }
  try {
    await peerConnection.setRemoteDescription(new RTCSessionDescription(offer));
    const answer = await peerConnection.createAnswer();
    await peerConnection.setLocalDescription(answer);
    socket.emit('webrtc-answer', { to: from, answer });
  } catch (err) {
    console.error('Erreur traitement offer:', err);
  }
});

socket.on('webrtc-answer', async ({ from, answer }) => {
  if (!peerConnection || !currentPartner || currentPartner.socketId !== from) return;
  try {
    await peerConnection.setRemoteDescription(new RTCSessionDescription(answer));
  } catch (err) {
    console.error('Erreur traitement answer:', err);
  }
});

socket.on('webrtc-ice-candidate', async ({ from, candidate }) => {
  if (!peerConnection || !currentPartner || currentPartner.socketId !== from) return;
  try {
    if (candidate) {
      await peerConnection.addIceCandidate(new RTCIceCandidate(candidate));
    }
  } catch (err) {
    console.error('Erreur ajout ICE candidate:', err);
  }
});

socket.on('chat-message', ({ from, senderPseudo, text }) => {
  if (!currentPartner || currentPartner.socketId !== from) return;
  appendMessage(senderPseudo || 'Partenaire', text, false);
});

socket.on('partner-left', () => {
  showToast('Votre partenaire a quitté la discussion.');
  closePeerConnection();
  connectingBadge.classList.remove('hidden');
  showScreen('waiting');
  socket.emit('next-partner');
});

// ==========================================
// PROTECTION DISSUASIVE ANTI-CAPTURE D'ÉCRAN
// ==========================================
(function initScreenProtection() {
  const videoStage = document.querySelector('.video-stage');
  if (!videoStage) return;

  const watermark = document.createElement('div');
  watermark.className = 'dynamic-watermark';
  watermark.style.top = '28%';
  watermark.style.left = '20%';
  videoStage.appendChild(watermark);

  const shieldBanner = document.createElement('div');
  shieldBanner.className = 'privacy-shield-banner hidden';
  shieldBanner.textContent = 'Vidéo masquée — Enregistrement et arrière-plan non autorisés';
  videoStage.appendChild(shieldBanner);

  function updateWatermark() {
    const pseudo = (pseudoInput && pseudoInput.value.trim()) || 'VibeCam';
    const now = new Date().toLocaleTimeString('fr-FR', {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit'
    });
    watermark.textContent = `VibeCam • ${pseudo} • ${now}`;
    const top = 18 + Math.floor(Math.random() * 52);
    const left = 10 + Math.floor(Math.random() * 55);
    watermark.style.top = `${top}%`;
    watermark.style.left = `${left}%`;
  }

  updateWatermark();
  setInterval(updateWatermark, 4000);

  function lockVideo() {
    videoStage.classList.add('video-protected');
    shieldBanner.classList.remove('hidden');
  }

  function unlockVideo() {
    videoStage.classList.remove('video-protected');
    shieldBanner.classList.add('hidden');
  }

  document.addEventListener('visibilitychange', () => {
    if (document.hidden) lockVideo();
    else unlockVideo();
  });

  window.addEventListener('blur', lockVideo);
  window.addEventListener('focus', unlockVideo);

  document.addEventListener('contextmenu', (e) => e.preventDefault());
  document.addEventListener('keydown', (e) => {
    if (
      e.key === 'PrintScreen' ||
      (e.metaKey && e.shiftKey && ['3', '4', '5'].includes(e.key)) ||
      (e.ctrlKey && e.shiftKey && ['I', 'S'].includes(e.key.toUpperCase()))
    ) {
      e.preventDefault();
      lockVideo();
      setTimeout(unlockVideo, 2500);
    }
  });
})();
