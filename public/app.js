let pendingRemoteCandidates = [];
let makingOffer = false;

async function flushPendingCandidates(pc) {
  if (!pc || !pc.remoteDescription || !pc.remoteDescription.type) return;
  while (pendingRemoteCandidates.length > 0) {
    const cand = pendingRemoteCandidates.shift();
    try {
      await pc.addIceCandidate(new RTCIceCandidate(cand));
    } catch (err) {
      console.error('ICE en attente ignoré:', err);
    }
  }
}

function attachRemoteStream(stream) {
  if (!stream) return;
  if (remoteVideo.srcObject !== stream) {
    remoteVideo.srcObject = stream;
  }
  remoteVideo.muted = false;
  const playPromise = remoteVideo.play();
  if (playPromise && typeof playPromise.catch === 'function') {
    playPromise.catch(() => {
      remoteVideo.muted = true;
      remoteVideo.play().catch(() => {});
    });
  }
  connectingBadge.classList.add('hidden');
}

function closePeerConnection() {
  if (peerConnection) {
    peerConnection.ontrack = null;
    peerConnection.onicecandidate = null;
    peerConnection.onconnectionstatechange = null;
    peerConnection.oniceconnectionstatechange = null;
    peerConnection.close();
    peerConnection = null;
  }
  pendingRemoteCandidates = [];
  makingOffer = false;
  remoteVideo.srcObject = null;
  currentPartner = null;
  isInitiator = false;
  chatMessagesEl.innerHTML = '';
  reportModal.classList.add('hidden');
}

function createPeerConnection(partnerId, partnerPseudo = 'Partenaire') {
  closePeerConnection();
  currentPartner = { socketId: partnerId, pseudo: partnerPseudo };

  const pc = new RTCPeerConnection(rtcConfig);
  peerConnection = pc;

  if (localStream) {
    localStream.getTracks().forEach((track) => {
      pc.addTrack(track, localStream);
    });
  }

  pc.ontrack = (event) => {
    const stream = (event.streams && event.streams[0]) || new MediaStream([event.track]);
    attachRemoteStream(stream);
  };

  pc.onicecandidate = (event) => {
    if (event.candidate && currentPartner) {
      socket.emit('webrtc-ice-candidate', {
        to: currentPartner.socketId,
        candidate: event.candidate
      });
    }
  };

  const checkConnectionState = () => {
    if (!peerConnection) return;
    const ice = peerConnection.iceConnectionState;
    const conn = peerConnection.connectionState;

    if (ice === 'connected' || ice === 'completed' || conn === 'connected') {
      connectingBadge.classList.add('hidden');
    } else if (ice === 'failed' || conn === 'failed') {
      connectingBadge.classList.remove('hidden');
      showToast('Échec réseau WebRTC (ajout d’un serveur TURN requis entre ces 2 réseaux).');
    }
  };

  pc.oniceconnectionstatechange = checkConnectionState;
  pc.onconnectionstatechange = checkConnectionState;

  return pc;
}

socket.on('matched', async ({ partnerId, partnerPseudo, initiator }) => {
  const pseudoClean = partnerPseudo || 'Partenaire';
  partnerPseudoEl.textContent = pseudoClean;
  connectingBadge.classList.remove('hidden');
  showScreen('call');

  const pc = createPeerConnection(partnerId, pseudoClean);
  isInitiator = Boolean(initiator);

  if (isInitiator) {
    try {
      makingOffer = true;
      const offer = await pc.createOffer({
        offerToReceiveAudio: true,
        offerToReceiveVideo: true
      });
      await pc.setLocalDescription(offer);
      socket.emit('webrtc-offer', {
        to: partnerId,
        offer: pc.localDescription
      });
    } catch (err) {
      console.error('Erreur création offre:', err);
    } finally {
      makingOffer = false;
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
      socket.emit('webrtc-answer', { to: from, answer: pc.localDescription });
    } catch (err) {
      console.error('Erreur offre Live:', err);
    }
    return;
  }

  let pc = peerConnection;
  if (!pc || !currentPartner || currentPartner.socketId !== from) {
    pc = createPeerConnection(from, pseudo || partnerPseudoEl.textContent || 'Partenaire');
  }

  try {
    const offerCollision = makingOffer || pc.signalingState !== 'stable';
    if (offerCollision && isInitiator) {
      return;
    }

    await pc.setRemoteDescription(new RTCSessionDescription(offer));
    await flushPendingCandidates(pc);

    const answer = await pc.createAnswer();
    await pc.setLocalDescription(answer);
    socket.emit('webrtc-answer', {
      to: from,
      answer: pc.localDescription
    });
  } catch (err) {
    console.error('Erreur traitement offre:', err);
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
    await flushPendingCandidates(peerConnection);
  } catch (err) {
    console.error('Erreur traitement réponse:', err);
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
  if (!peerConnection.remoteDescription || !peerConnection.remoteDescription.type) {
    pendingRemoteCandidates.push(candidate);
    return;
  }
  try {
    await peerConnection.addIceCandidate(new RTCIceCandidate(candidate));
  } catch (err) {
    console.error('Erreur ajout ICE:', err);
  }
});
