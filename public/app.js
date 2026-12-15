const socket = io();

const screens = {
  register: document.getElementById('screen-register'),
  waiting: document.getElementById('screen-waiting'),
  call: document.getElementById('screen-call'),
  live: document.getElementById('screen-live')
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

const btnOpenLiveModal = document.getElementById('btn-open-live-modal');
const liveCodeModal = document.getElementById('live-code-modal');
const liveCodeForm = document.getElementById('live-code-form');
const liveCodeInput = document.getElementById('live-code-input');
const liveCodeError = document.getElementById('live-code-error');
const btnCloseLiveModal = document.getElementById('btn-close-live-modal');

const liveVideoGrid = document.getElementById('live-video-grid');
const liveParticipantsCount = document.getElementById('live-participants-count');
const liveChatMessages = document.getElementById('live-chat-messages');
const liveChatForm = document.getElementById('live-chat-form');
const liveChatInput = document.getElementById('live-chat-input');
const btnLiveMic = document.getElementById('btn-live-mic');
const btnLiveCam = document.getElementById('btn-live-cam');
const btnLiveQuit = document.getElementById('btn-live-quit');

const reportModal = document.getElementById('report-modal');
const btnCloseReport = document.getElementById('btn-close-report');
const reasonBtns = document.querySelectorAll('.reason-btn');
const toastEl = document.getElementById('toast');

let localStream = null;
let peerConnection = null;
let currentPartner = null;
let isInitiator = false;
let micEnabled = true;
let camEnabled = true;
let activeMode = null;
const livePeers = new Map();

let rtcConfig = {
  iceServers: [
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:stun1.l.google.com:19302' }
  ]
};

fetch('/ice-config')
  .then((r) => r.json())
  .then((cfg) => {
    if (cfg && Array.isArray(cfg.iceServers) && cfg.iceServers.length > 0) {
      rtcConfig = cfg;
    }
  })
  .catch(() => {});

let toastTimeout = null;
function showToast(message) {
  toastEl.textContent = message;
  toastEl.classList.remove('hidden');
  clearTimeout(toastTimeout);
  toastTimeout = setTimeout(() => toastEl.classList.add('hidden'), 3200);
}

function showScreen(screenName) {
  Object.values(screens).forEach((el) => el.classList.remove('active'));
  if (screens[screenName]) screens[screenName].classList.add('active');
}

function checkLocalRestrictions() {
  if (localStorage.getItem('vibecam_banned') === 'true') {
    accessDeniedText.textContent = 'Votre accès a été suspendu (signalements ou tentative de capture).';
    accessDeniedBox.classList.remove('hidden');
    registerForm.classList.add('hidden');
    return true;
  }
  if (localStorage.getItem('vibecam_minor_blocked') === 'true') {
    accessDeniedText.textContent = 'Accès refusé. Cette plateforme est strictement réservée aux majeurs (18+).';
    accessDeniedBox.classList.remove('hidden');
    registerForm.classList.add('hidden');
    return true;
  }
  return false;
}

checkLocalRestrictions();

function validateFormInputs() {
  formErrorEl.classList.add('hidden');
  if (checkLocalRestrictions()) return null;

  const pseudo = pseudoInput.value.trim();
  const age = parseInt(ageInput.value, 10);
  const confirmed = confirmAgeInput.checked;

  if (pseudo.length < 3 || pseudo.length > 15) {
    formErrorEl.textContent = 'Le pseudo doit contenir entre 3 et 15 caractères.';
    formErrorEl.classList.remove('hidden');
    return null;
  }
  if (Number.isNaN(age) || age < 1 || age > 120) {
    formErrorEl.textContent = 'Veuillez saisir un âge valide.';
    formErrorEl.classList.remove('hidden');
    return null;
  }
  if (age < 18) {
    localStorage.setItem('vibecam_minor_blocked', 'true');
    checkLocalRestrictions();
    return null;
  }
  if (!confirmed) {
    formErrorEl.textContent = 'Vous devez confirmer avoir 18 ans ou plus.';
    formErrorEl.classList.remove('hidden');
    return null;
  }
  return { pseudo, age, confirmed };
}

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
    throw new Error("Impossible d'accéder à la caméra ou au micro.");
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
  btnLiveMic.classList.toggle('muted-state', !micEnabled);

  iconCamOn.classList.toggle('hidden', !camEnabled);
  iconCamOff.classList.toggle('hidden', camEnabled);
  btnToggleCam.classList.toggle('muted-state', !camEnabled);
  btnLiveCam.classList.toggle('muted-state', !camEnabled);
  camOffBadge.classList.toggle('hidden', camEnabled);
}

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

function createPeerConnection(partnerId) {
  closePeerConnection();
  currentPartner = { socketId: partnerId, pseudo: partnerPseudoEl.textContent || 'Partenaire' };
  const pc = new RTCPeerConnection(rtcConfig);
  peerConnection = pc;

  if (localStream) {
    localStream.getTracks().forEach((track) => pc.addTrack(track, localStream));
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

registerForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  const valid = validateFormInputs();
  if (!valid) return;

  try {
    await initMedia();
    activeMode = '1v1';
    socket.emit('register', {
      pseudo: valid.pseudo,
      age: valid.age,
      confirmed18Plus: valid.confirmed
    });
  } catch (err) {
    formErrorEl.textContent = err.message;
    formErrorEl.classList.remove('hidden');
  }
});

// SALON LIVE ADULTE
btnOpenLiveModal.addEventListener('click', () => {
  const valid = validateFormInputs();
  if (!valid) return;
  liveCodeError.classList.add('hidden');
  liveCodeInput.value = '';
  liveCodeModal.classList.remove('hidden');
  liveCodeInput.focus();
});

btnCloseLiveModal.addEventListener('click', () => {
  liveCodeModal.classList.add('hidden');
});

liveCodeForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  const valid = validateFormInputs();
  if (!valid) return;

  const accessCode = liveCodeInput.value.trim();
  if (!accessCode) return;

  try {
    await initMedia();
    activeMode = 'live';
    socket.emit('join-live-adult', {
      pseudo: valid.pseudo,
      age: valid.age,
      confirmed18Plus: valid.confirmed,
      accessCode
    });
  } catch (err) {
    liveCodeError.textContent = err.message;
    liveCodeError.classList.remove('hidden');
  }
});

function updateLiveGridLayout() {
  const total = liveVideoGrid.children.length;
  liveVideoGrid.className = `live-grid count-${Math.min(total, 6)}`;
  liveParticipantsCount.textContent = `${total} connecté${total > 1 ? 's' : ''}`;
}

function addLiveTile(id, label, stream, isSelf = false) {
  let existing = document.getElementById(`live-tile-${id}`);
  if (existing) {
    const vid = existing.querySelector('video');
    if (vid && stream) vid.srcObject = stream;
    return existing;
  }

  const tile = document.createElement('div');
  tile.id = `live-tile-${id}`;
  tile.className = `live-tile ${isSelf ? 'self-tile' : ''}`;

  const video = document.createElement('video');
  video.autoplay = true;
  video.playsInline = true;
  if (isSelf) video.muted = true;
  if (stream) video.srcObject = stream;

  const tag = document.createElement('span');
  tag.className = 'live-tile-label';
  tag.textContent = label;

  tile.appendChild(video);
  tile.appendChild(tag);
  liveVideoGrid.appendChild(tile);
  updateLiveGridLayout();
  return tile;
}

function removeLivePeer(peerId) {
  const peer = livePeers.get(peerId);
  if (peer) {
    if (peer.pc) peer.pc.close();
    livePeers.delete(peerId);
  }
  const tile = document.getElementById(`live-tile-${peerId}`);
  if (tile) tile.remove();
  updateLiveGridLayout();
}

function closeAllLivePeers() {
  for (const [peerId] of livePeers) {
    removeLivePeer(peerId);
  }
  liveVideoGrid.innerHTML = '';
  liveChatMessages.innerHTML = '';
}

function createLivePeerConnection(peerId, pseudo) {
  if (livePeers.has(peerId)) return livePeers.get(peerId).pc;

  const pc = new RTCPeerConnection(rtcConfig);
  const tileEl = addLiveTile(peerId, pseudo || 'Participant', null, false);
  livePeers.set(peerId, { pc, pseudo, tileEl });

  if (localStream) {
    localStream.getTracks().forEach((track) => pc.addTrack(track, localStream));
  }

  pc.ontrack = (event) => {
    if (event.streams && event.streams[0]) {
      const vid = tileEl.querySelector('video');
      if (vid) vid.srcObject = event.streams[0];
    }
  };

  pc.onicecandidate = (event) => {
    if (event.candidate) {
      socket.emit('webrtc-ice-candidate', {
        to: peerId,
        candidate: event.candidate
      });
    }
  };

  return pc;
}

socket.on('live-error', (msg) => {
  liveCodeError.textContent = msg;
  liveCodeError.classList.remove('hidden');
});

socket.on('live-joined', ({ peers }) => {
  liveCodeModal.classList.add('hidden');
  closePeerConnection();
  closeAllLivePeers();
  showScreen('live');

  addLiveTile('self', `${pseudoInput.value.trim()} (Moi)`, localStream, true);

  peers.forEach(({ peerId, pseudo }) => {
    createLivePeerConnection(peerId, pseudo);
  });
});

socket.on('live-peer-joined', async ({ peerId, pseudo }) => {
  if (activeMode !== 'live') return;
  showToast(`${pseudo} a rejoint le Live Adulte`);
  const pc = createLivePeerConnection(peerId, pseudo);
  try {
    const offer = await pc.createOffer();
    await pc.setLocalDescription(offer);
    socket.emit('webrtc-offer', { to: peerId, offer });
  } catch (err) {
    console.error('Erreur offer live:', err);
  }
});

socket.on('live-peer-left', ({ peerId }) => {
  removeLivePeer(peerId);
});

liveChatForm.addEventListener('submit', (e) => {
  e.preventDefault();
  const text = liveChatInput.value.trim();
  if (!text || activeMode !== 'live') return;
  socket.emit('live-chat-message', { text });
  appendMessageTo(liveChatMessages, 'Moi', text, true);
  liveChatInput.value = '';
});

socket.on('live-chat-message', ({ senderPseudo, text }) => {
  if (activeMode !== 'live') return;
  appendMessageTo(liveChatMessages, senderPseudo || 'Participant', text, false);
});

function toggleMic() {
  if (!localStream) return;
  micEnabled = !micEnabled;
  localStream.getAudioTracks().forEach((t) => (t.enabled = micEnabled));
  updateMediaButtons();
}

function toggleCam() {
  if (!localStream) return;
  camEnabled = !camEnabled;
  localStream.getVideoTracks().forEach((t) => (t.enabled = camEnabled));
  updateMediaButtons();
}

btnToggleMic.addEventListener('click', toggleMic);
btnLiveMic.addEventListener('click', toggleMic);
btnToggleCam.addEventListener('click', toggleCam);
btnLiveCam.addEventListener('click', toggleCam);

btnCancelWait.addEventListener('click', () => {
  socket.emit('cancel-search');
  closePeerConnection();
  stopMedia();
  activeMode = null;
  showScreen('register');
});

btnNext.addEventListener('click', () => {
  closePeerConnection();
  connectingBadge.classList.remove('hidden');
  showScreen('waiting');
  socket.emit('next-partner');
});

function quitAllSessions() {
  socket.emit('leave-session');
  closePeerConnection();
  closeAllLivePeers();
  stopMedia();
  activeMode = null;
  showScreen('register');
}

btnQuit.addEventListener('click', quitAllSessions);
btnLiveQuit.addEventListener('click', quitAllSessions);

btnBlock.addEventListener('click', () => {
  if (!currentPartner) return;
  socket.emit('block-user', { targetId: currentPartner.socketId });
  showToast(`${currentPartner.pseudo} a été bloqué.`);
  closePeerConnection();
  connectingBadge.classList.remove('hidden');
  showScreen('waiting');
  socket.emit('next-partner');
});

btnOpenReport.addEventListener('click', () => {
  if (!currentPartner) return;
  reportModal.classList.remove('hidden');
});

btnCloseReport.addEventListener('click', () => {
  reportModal.classList.add('hidden');
});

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

chatForm.addEventListener('submit', (e) => {
  e.preventDefault();
  const text = chatInput.value.trim();
  if (!text || !currentPartner) return;
  socket.emit('chat-message', { to: currentPartner.socketId, text });
  appendMessageTo(chatMessagesEl, 'Moi', text, true);
  chatInput.value = '';
});

function appendMessageTo(container, sender, text, isSelf) {
  const bubble = document.createElement('div');
  bubble.className = `msg-bubble ${isSelf ? 'self' : ''}`;

  const senderSpan = document.createElement('span');
  senderSpan.className = 'msg-sender';
  senderSpan.textContent = sender;

  const textNode = document.createElement('span');
  textNode.textContent = text;

  bubble.appendChild(senderSpan);
  bubble.appendChild(textNode);
  container.appendChild(bubble);
  container.scrollTop = container.scrollHeight;
}

socket.on('online-count', (count) => {
  onlineCountEl.textContent = count;
});

socket.on('registration-error', (message) => {
  formErrorEl.textContent = message;
  formErrorEl.classList.remove('hidden');
});

socket.on('minor-blocked', () => {
  localStorage.setItem('vibecam_minor_blocked', 'true');
  quitAllSessions();
  checkLocalRestrictions();
});

socket.on('banned', (message) => {
  localStorage.setItem('vibecam_banned', 'true');
  quitAllSessions();
  checkLocalRestrictions();
  accessDeniedText.textContent = message || 'Votre compte a été banni suite à des signalements.';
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
      console.error('Erreur offer 1v1:', err);
    }
  }
});

socket.on('webrtc-offer', async ({ from, pseudo, offer }) => {
  if (activeMode === 'live') {
    const pc = createLivePeerConnection(from, pseudo);
    try {
      await pc.setRemoteDescription(new RTCSessionDescription(offer));
      const answer = await pc.createAnswer();
      await pc.setLocalDescription(answer);
      socket.emit('webrtc-answer', { to: from, answer });
    } catch (err) {
      console.error('Erreur traitement offer live:', err);
    }
    return;
  }

  if (!peerConnection || !currentPartner || currentPartner.socketId !== from) {
    createPeerConnection(from);
  }
  try {
    await peerConnection.setRemoteDescription(new RTCSessionDescription(offer));
    const answer = await peerConnection.createAnswer();
    await peerConnection.setLocalDescription(answer);
    socket.emit('webrtc-answer', { to: from, answer });
  } catch (err) {
    console.error('Erreur traitement offer 1v1:', err);
  }
});

socket.on('webrtc-answer', async ({ from, answer }) => {
  if (activeMode === 'live') {
    const peer = livePeers.get(from);
    if (peer && peer.pc) {
      await peer.pc.setRemoteDescription(new RTCSessionDescription(answer));
    }
    return;
  }

  if (!peerConnection || !currentPartner || currentPartner.socketId !== from) return;
  try {
    await peerConnection.setRemoteDescription(new RTCSessionDescription(answer));
  } catch (err) {
    console.error('Erreur traitement answer 1v1:', err);
  }
});

socket.on('webrtc-ice-candidate', async ({ from, candidate }) => {
  if (!candidate) return;
  if (activeMode === 'live') {
    const peer = livePeers.get(from);
    if (peer && peer.pc) {
      await peer.pc.addIceCandidate(new RTCIceCandidate(candidate)).catch(() => {});
    }
    return;
  }

  if (!peerConnection || !currentPartner || currentPartner.socketId !== from) return;
  try {
    await peerConnection.addIceCandidate(new RTCIceCandidate(candidate));
  } catch (err) {
    console.error('Erreur ICE 1v1:', err);
  }
});

socket.on('chat-message', ({ from, senderPseudo, text }) => {
  if (!currentPartner || currentPartner.socketId !== from) return;
  appendMessageTo(chatMessagesEl, senderPseudo || 'Partenaire', text, false);
});

socket.on('partner-left', () => {
  showToast('Votre partenaire a quitté la discussion.');
  closePeerConnection();
  connectingBadge.classList.remove('hidden');
  showScreen('waiting');
  socket.emit('next-partner');
});

// ==========================================
// PROTECTION ANTI-CAPTURE & ANTI-ENREGISTREMENT RENFORCÉE
// ==========================================
(function initScreenProtection() {
  const stages = [
    document.querySelector('.video-stage'),
    document.querySelector('.live-stage')
  ].filter(Boolean);

  let captureWarnings = 0;

  stages.forEach((stage) => {
    const wm1 = document.createElement('div');
    wm1.className = 'dynamic-watermark';
    wm1.style.top = '26%';
    wm1.style.left = '18%';
    stage.appendChild(wm1);

    const wm2 = document.createElement('div');
    wm2.className = 'dynamic-watermark';
    wm2.style.top = '62%';
    wm2.style.left = '48%';
    stage.appendChild(wm2);

    const shieldBanner = document.createElement('div');
    shieldBanner.className = 'privacy-shield-banner hidden';
    shieldBanner.innerHTML =
      '<span>⛔ Vidéo masquée par sécurité</span><small>Capture d’écran, enregistrement et arrière-plan interdits</small>';
    stage.appendChild(shieldBanner);

    function updateWatermarks() {
      const pseudo = (pseudoInput && pseudoInput.value.trim()) || 'VibeCam';
      const now = new Date().toLocaleTimeString('fr-FR', {
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit'
      });
      const text = `VibeCam • ${pseudo} • ${now}`;
      wm1.textContent = text;
      wm2.textContent = text;

      wm1.style.top = `${16 + Math.floor(Math.random() * 35)}%`;
      wm1.style.left = `${8 + Math.floor(Math.random() * 45)}%`;

      wm2.style.top = `${52 + Math.floor(Math.random() * 28)}%`;
      wm2.style.left = `${15 + Math.floor(Math.random() * 45)}%`;
    }

    updateWatermarks();
    setInterval(updateWatermarks, 3000);
  });

  function registerViolationAndLock(reason) {
    if (!activeMode) return;
    stages.forEach((s) => {
      s.classList.add('video-protected');
      s.querySelector('.privacy-shield-banner')?.classList.remove('hidden');
    });

    captureWarnings += 1;
    if (captureWarnings >= 3) {
      localStorage.setItem('vibecam_banned', 'true');
      quitAllSessions();
      checkLocalRestrictions();
    } else {
      showToast(`⚠️ ${reason} (${captureWarnings}/3 avant blocage)`);
    }
  }

  function unlockAll() {
    stages.forEach((s) => {
      s.classList.remove('video-protected');
      s.querySelector('.privacy-shield-banner')?.classList.add('hidden');
    });
  }

  // Détection ouverture centre de contrôle / changement d'application / capture
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      registerViolationAndLock('Sortie d’écran ou enregistrement détecté');
    } else {
      unlockAll();
    }
  });

  window.addEventListener('blur', () => {
    registerViolationAndLock('Perte de focus ou menu système détecté');
  });

  window.addEventListener('focus', unlockAll);

  // Bloquer le défilement tactile parasite de la page
  document.addEventListener(
    'touchmove',
    (e) => {
      if (!e.target.closest('.chat-messages')) {
        e.preventDefault();
      }
    },
    { passive: false }
  );

  // Bloquer clic droit et raccourcis capture clavier
  document.addEventListener('contextmenu', (e) => e.preventDefault());
  document.addEventListener('keydown', (e) => {
    if (
      e.key === 'PrintScreen' ||
      (e.metaKey && e.shiftKey && ['3', '4', '5'].includes(e.key)) ||
      (e.ctrlKey && e.shiftKey && ['I', 'S'].includes(e.key.toUpperCase()))
    ) {
      e.preventDefault();
      registerViolationAndLock('Tentative de capture d’écran');
      setTimeout(unlockAll, 2500);
    }
  });
})();
