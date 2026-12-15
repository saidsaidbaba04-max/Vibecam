:root {
  --bg-black: #060608;
  --bg-elevated: #0e0f13;
  --surface-glass: rgba(14, 15, 20, 0.82);
  --surface-card: rgba(17, 18, 24, 0.9);
  --border-subtle: rgba(255, 255, 255, 0.09);
  --border-orange: rgba(255, 107, 0, 0.45);
  --orange-primary: #ff6b00;
  --orange-bright: #ff8c1a;
  --orange-glow: rgba(255, 107, 0, 0.35);
  --orange-grad: linear-gradient(135deg, #ff5500 0%, #ff7b00 55%, #ffa200 100%);
  --text-main: #ffffff;
  --text-muted: #9ca3af;
  --danger: #ef4444;
  --warning: #f59e0b;
  --success: #22c55e;
  --radius-xl: 24px;
  --radius-lg: 18px;
  --radius-md: 13px;
  --radius-pill: 999px;
}

* {
  box-sizing: border-box;
  margin: 0;
  padding: 0;
  font-family: 'Poppins', sans-serif;
  -webkit-tap-highlight-color: transparent;
  scrollbar-width: none;
  -ms-overflow-style: none;
}

*::-webkit-scrollbar {
  display: none;
  width: 0;
  height: 0;
}

html,
body {
  background-color: var(--bg-black);
  color: var(--text-main);
  height: 100dvh;
  max-height: 100dvh;
  width: 100vw;
  max-width: 100vw;
  overflow: hidden !important;
  overscroll-behavior: none;
  position: fixed;
  inset: 0;
  user-select: none;
  -webkit-user-select: none;
}

input,
textarea {
  user-select: text;
  -webkit-user-select: text;
}

.bg-orbs {
  position: fixed;
  inset: 0;
  z-index: 0;
  overflow: hidden;
  pointer-events: none;
  background-image:
    linear-gradient(to right, rgba(255, 107, 0, 0.04) 1px, transparent 1px),
    linear-gradient(to bottom, rgba(255, 107, 0, 0.04) 1px, transparent 1px);
  background-size: 36px 36px;
}

.orb {
  position: absolute;
  border-radius: 50%;
  filter: blur(105px);
  pointer-events: none;
}

.orb-1 {
  width: 300px;
  height: 300px;
  background: rgba(255, 107, 0, 0.26);
  top: -100px;
  right: -80px;
}

.orb-2 {
  width: 260px;
  height: 260px;
  background: rgba(255, 140, 0, 0.15);
  bottom: -80px;
  left: -70px;
}

.orb-3 {
  width: 180px;
  height: 180px;
  background: rgba(255, 85, 0, 0.12);
  top: 42%;
  left: 20%;
}

.glass {
  background: var(--surface-glass);
  backdrop-filter: blur(22px);
  -webkit-backdrop-filter: blur(22px);
  border: 1px solid var(--border-subtle);
  box-shadow: 0 20px 50px rgba(0, 0, 0, 0.75);
}

.top-status {
  position: fixed;
  top: max(12px, env(safe-area-inset-top));
  right: 14px;
  z-index: 50;
}

.online-pill {
  display: flex;
  align-items: center;
  gap: 7px;
  padding: 6px 14px;
  border-radius: var(--radius-pill);
  border-color: var(--border-orange);
  font-size: 0.78rem;
  font-weight: 600;
}

.pulse-dot {
  width: 8px;
  height: 8px;
  background: var(--orange-bright);
  border-radius: 50%;
  box-shadow: 0 0 12px var(--orange-primary);
  animation: pulseDot 1.6s infinite;
}

@keyframes pulseDot {
  0%, 100% { transform: scale(1); opacity: 1; }
  50% { transform: scale(1.4); opacity: 0.55; }
}

/* ÉCRANS VERROUILLÉS À LA TAILLE EXACTE DE L'ÉCRAN */
.screen {
  position: fixed;
  inset: 0;
  width: 100vw;
  height: 100dvh;
  z-index: 10;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 14px;
  overflow: hidden !important;
  opacity: 0;
  pointer-events: none;
  transform: scale(0.98);
  transition: opacity 0.25s ease, transform 0.25s ease;
}

.screen.active {
  opacity: 1;
  pointer-events: auto;
  transform: scale(1);
}

.hidden {
  display: none !important;
}

/* ÉCRAN 1 : INSCRIPTION COMPACTE ADAPTÉE AU MOBILE */
.card {
  width: 100%;
  max-width: 400px;
  max-height: calc(100dvh - 28px);
  padding: 20px 18px;
  border-radius: var(--radius-xl);
  background: var(--surface-card);
  border: 1px solid rgba(255, 107, 0, 0.24);
  display: flex;
  flex-direction: column;
  justify-content: center;
  overflow: hidden;
  box-shadow: 0 24px 60px rgba(0, 0, 0, 0.85);
}

.brand-header {
  text-align: center;
  margin-bottom: 14px;
}

.logo-icon {
  width: 46px;
  height: 46px;
  margin: 0 auto 8px;
  border-radius: 14px;
  background: var(--orange-grad);
  display: flex;
  align-items: center;
  justify-content: center;
  color: #08080a;
  box-shadow: 0 8px 22px var(--orange-glow);
}

.logo-icon svg {
  width: 22px;
  height: 22px;
  stroke-width: 2.3;
}

.brand-header h1 {
  font-size: 1.5rem;
  font-weight: 700;
  letter-spacing: -0.5px;
  line-height: 1.15;
}

.subtitle {
  font-size: 0.78rem;
  color: var(--text-muted);
  margin-top: 2px;
}

.input-group {
  margin-bottom: 11px;
}

.input-group label {
  display: block;
  font-size: 0.72rem;
  font-weight: 600;
  text-transform: uppercase;
  letter-spacing: 0.5px;
  margin-bottom: 4px;
  color: #e5e7eb;
}

.input-group input {
  width: 100%;
  padding: 11px 14px;
  border-radius: var(--radius-md);
  border: 1px solid rgba(255, 255, 255, 0.12);
  background: #090a0d;
  color: var(--text-main);
  font-size: 0.92rem;
  outline: none;
}

.input-group input:focus {
  border-color: var(--orange-primary);
  box-shadow: 0 0 0 2px rgba(255, 107, 0, 0.2);
}

.hint {
  display: block;
  font-size: 0.68rem;
  color: var(--text-muted);
  margin-top: 3px;
}

.checkbox-container {
  display: flex;
  align-items: center;
  gap: 10px;
  cursor: pointer;
  margin-bottom: 14px;
}

.checkbox-container input {
  display: none;
}

.checkmark {
  width: 20px;
  height: 20px;
  min-width: 20px;
  border-radius: 6px;
  border: 1.5px solid rgba(255, 255, 255, 0.25);
  background: #090a0d;
  display: flex;
  align-items: center;
  justify-content: center;
}

.checkbox-container input:checked + .checkmark {
  background: var(--orange-grad);
  border-color: var(--orange-bright);
}

.checkbox-container input:checked + .checkmark::after {
  content: '';
  width: 5px;
  height: 10px;
  border: solid #08080a;
  border-width: 0 2.4px 2.4px 0;
  transform: rotate(45deg);
  margin-bottom: 2px;
}

.checkbox-label {
  font-size: 0.8rem;
  color: #f3f4f6;
}

.alert-box {
  background: rgba(239, 68, 68, 0.14);
  border: 1px solid rgba(239, 68, 68, 0.45);
  border-radius: var(--radius-md);
  padding: 12px;
  display: flex;
  align-items: flex-start;
  gap: 10px;
  color: #fecaca;
  font-size: 0.8rem;
  margin-bottom: 12px;
}

.alert-box svg {
  width: 20px;
  height: 20px;
  min-width: 20px;
  color: var(--danger);
}

.error-text {
  color: #fca5a5;
  background: rgba(239, 68, 68, 0.14);
  border: 1px solid rgba(239, 68, 68, 0.35);
  border-radius: var(--radius-md);
  padding: 8px 12px;
  font-size: 0.78rem;
  margin-bottom: 10px;
  text-align: center;
}

.btn {
  border: none;
  border-radius: var(--radius-pill);
  padding: 12px 18px;
  font-size: 0.9rem;
  font-weight: 700;
  cursor: pointer;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  transition: transform 0.12s ease;
}

.btn:active {
  transform: scale(0.96);
}

.btn svg {
  width: 18px;
  height: 18px;
}

.btn-primary {
  background: var(--orange-grad);
  color: #08080a;
  box-shadow: 0 8px 22px var(--orange-glow);
}

.btn-live-adult {
  margin-top: 9px;
  background: #0b0c10;
  color: var(--orange-bright);
  border: 1.5px solid var(--border-orange);
  justify-content: space-between;
  padding: 11px 16px;
}

.lock-badge {
  font-size: 0.68rem;
  font-weight: 600;
  padding: 2px 9px;
  border-radius: var(--radius-pill);
  background: rgba(255, 107, 0, 0.18);
  color: #ffae52;
}

.btn-secondary {
  background: rgba(255, 255, 255, 0.08);
  color: var(--text-main);
  border: 1px solid var(--border-subtle);
}

.btn-full {
  width: 100%;
}

/* ÉCRAN 2 : ATTENTE */
.waiting-container {
  width: 100%;
  max-width: 390px;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 16px;
}

.local-preview-wrapper {
  position: relative;
  width: 210px;
  height: 270px;
  border-radius: var(--radius-xl);
  border: 1.5px solid var(--border-orange);
  overflow: hidden;
}

#waiting-video {
  width: 100%;
  height: 100%;
  object-fit: cover;
  transform: scaleX(-1);
}

.radar-overlay {
  position: absolute;
  inset: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  pointer-events: none;
}

.radar-ring {
  position: absolute;
  width: 82px;
  height: 82px;
  border-radius: 50%;
  border: 2px solid var(--orange-bright);
  animation: radarWave 2.2s infinite ease-out;
}

.delay-1 { animation-delay: 0.7s; }
.delay-2 { animation-delay: 1.4s; }

@keyframes radarWave {
  0% { transform: scale(0.55); opacity: 1; }
  100% { transform: scale(2.6); opacity: 0; }
}

.waiting-status {
  width: 100%;
  padding: 18px;
  border-radius: var(--radius-xl);
  border-color: rgba(255, 107, 0, 0.25);
  text-align: center;
}

.waiting-status h2 {
  font-size: 1.08rem;
  font-weight: 700;
  margin-bottom: 4px;
}

.waiting-status p {
  font-size: 0.8rem;
  color: var(--text-muted);
  margin-bottom: 14px;
}

/* ÉCRAN 3 & 4 : APPEL 1-À-1 & LIVE ADULTE */
#screen-call,
#screen-live {
  padding: 0;
}

.video-stage,
.live-stage {
  position: relative;
  width: 100vw;
  height: 100dvh;
  overflow: hidden;
  background: #040406;
}

#remote-video {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.live-header-bar {
  position: absolute;
  top: max(12px, env(safe-area-inset-top));
  left: 14px;
  z-index: 25;
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 6px 13px;
  border-radius: var(--radius-pill);
  border-color: var(--border-orange);
  font-size: 0.78rem;
}

.live-badge {
  font-weight: 700;
  color: var(--orange-bright);
}

.live-grid {
  width: 100%;
  height: 100%;
  display: grid;
  gap: 6px;
  padding: 56px 8px 156px 8px;
  background: #040406;
  overflow: hidden;
}

.live-grid.count-1 {
  grid-template-columns: 1fr;
  grid-template-rows: 1fr;
}

.live-grid.count-2 {
  grid-template-columns: 1fr;
  grid-template-rows: 1fr 1fr;
}

@media (min-width: 768px) {
  .live-grid.count-2 {
    grid-template-columns: 1fr 1fr;
    grid-template-rows: 1fr;
  }
}

.live-grid.count-3,
.live-grid.count-4 {
  grid-template-columns: 1fr 1fr;
  grid-template-rows: 1fr 1fr;
}

.live-grid.count-5,
.live-grid.count-6 {
  grid-template-columns: 1fr 1fr;
  grid-template-rows: repeat(3, 1fr);
}

.live-tile {
  position: relative;
  width: 100%;
  height: 100%;
  border-radius: 14px;
  overflow: hidden;
  background: #0e1015;
  border: 1.5px solid rgba(255, 107, 0, 0.35);
}

.live-tile video {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.live-tile.self-tile video {
  transform: scaleX(-1);
}

.live-tile-label {
  position: absolute;
  bottom: 8px;
  left: 8px;
  padding: 3px 10px;
  border-radius: var(--radius-pill);
  background: rgba(6, 6, 8, 0.75);
  border: 1px solid rgba(255, 107, 0, 0.4);
  font-size: 0.72rem;
  font-weight: 600;
  color: #ffffff;
}

.connecting-overlay {
  position: absolute;
  inset: 0;
  background: rgba(6, 6, 8, 0.85);
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 12px;
  font-size: 0.88rem;
  color: #e5e7eb;
  z-index: 5;
}

.spinner {
  width: 38px;
  height: 38px;
  border: 3px solid rgba(255, 255, 255, 0.12);
  border-top-color: var(--orange-primary);
  border-radius: 50%;
  animation: spin 0.85s linear infinite;
}

@keyframes spin {
  to { transform: rotate(360deg); }
}

.partner-bar {
  position: absolute;
  top: max(12px, env(safe-area-inset-top));
  left: 14px;
  z-index: 20;
  display: flex;
  align-items: center;
  gap: 9px;
  padding: 6px 14px 6px 8px;
  border-radius: var(--radius-pill);
  border-color: var(--border-orange);
}

.partner-avatar {
  width: 32px;
  height: 32px;
  border-radius: 50%;
  background: var(--orange-grad);
  color: #08080a;
  display: flex;
  align-items: center;
  justify-content: center;
}

.partner-avatar svg {
  width: 17px;
  height: 17px;
}

.partner-meta {
  display: flex;
  flex-direction: column;
  line-height: 1.1;
}

.partner-tag {
  font-size: 0.62rem;
  text-transform: uppercase;
  color: var(--orange-bright);
}

.partner-meta strong {
  font-size: 0.88rem;
  font-weight: 600;
}

.pip-container {
  position: absolute;
  top: 64px;
  right: 14px;
  width: 98px;
  height: 138px;
  border-radius: var(--radius-lg);
  border: 1.5px solid var(--border-orange);
  overflow: hidden;
  z-index: 20;
}

#local-video {
  width: 100%;
  height: 100%;
  object-fit: cover;
  transform: scaleX(-1);
}

.cam-off-label {
  position: absolute;
  inset: 0;
  background: rgba(9, 10, 14, 0.92);
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 0.7rem;
  text-align: center;
  padding: 6px;
  color: var(--text-muted);
}

.chat-overlay {
  position: absolute;
  left: 14px;
  right: 14px;
  bottom: 78px;
  max-width: 480px;
  margin: 0 auto;
  z-index: 20;
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.chat-messages {
  max-height: 110px;
  overflow-y: auto;
  display: flex;
  flex-direction: column;
  gap: 5px;
}

.msg-bubble {
  align-self: flex-start;
  max-width: 82%;
  padding: 7px 12px;
  border-radius: 16px;
  font-size: 0.82rem;
  line-height: 1.3;
  background: rgba(12, 13, 18, 0.84);
  border: 1px solid rgba(255, 255, 255, 0.12);
  color: var(--text-main);
  word-wrap: break-word;
}

.msg-bubble.self {
  align-self: flex-end;
  background: linear-gradient(135deg, rgba(255, 107, 0, 0.92), rgba(234, 88, 12, 0.92));
  color: #08080a;
  font-weight: 500;
}

.msg-sender {
  display: block;
  font-size: 0.62rem;
  font-weight: 700;
  opacity: 0.8;
}

.chat-input-bar {
  display: flex;
  align-items: center;
  padding: 4px 6px 4px 14px;
  border-radius: var(--radius-pill);
  border-color: rgba(255, 255, 255, 0.14);
}

.chat-input-bar input {
  flex: 1;
  background: transparent;
  border: none;
  color: var(--text-main);
  font-size: 0.86rem;
  outline: none;
}

.btn-icon-send {
  width: 34px;
  height: 34px;
  border-radius: 50%;
  border: none;
  background: var(--orange-grad);
  color: #08080a;
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
}

.btn-icon-send svg {
  width: 15px;
  height: 15px;
}

.controls-dock {
  position: absolute;
  bottom: max(12px, env(safe-area-inset-bottom));
  left: 50%;
  transform: translateX(-50%);
  z-index: 25;
  display: flex;
  align-items: center;
  gap: 7px;
  padding: 6px 10px;
  border-radius: var(--radius-pill);
  border-color: rgba(255, 107, 0, 0.28);
  max-width: calc(100vw - 20px);
}

.control-btn {
  width: 40px;
  height: 40px;
  border-radius: 50%;
  border: 1px solid rgba(255, 255, 255, 0.12);
  background: rgba(255, 255, 255, 0.08);
  color: var(--text-main);
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  flex-shrink: 0;
}

.control-btn svg {
  width: 18px;
  height: 18px;
}

.control-btn.muted-state {
  background: var(--danger);
  color: #ffffff;
}

.control-btn.btn-next {
  width: auto;
  padding: 0 15px;
  border-radius: var(--radius-pill);
  background: var(--orange-grad);
  color: #08080a;
  border: none;
  font-weight: 700;
  font-size: 0.84rem;
  gap: 5px;
}

.control-btn.btn-warn {
  color: #fbbf24;
}

.control-btn.btn-danger {
  color: #f87171;
}

.control-btn.btn-quit {
  background: rgba(239, 68, 68, 0.2);
  color: #fca5a5;
}

.modal-backdrop {
  position: fixed;
  inset: 0;
  background: rgba(0, 0, 0, 0.85);
  z-index: 60;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 16px;
}

.modal-card {
  width: 100%;
  max-width: 370px;
  padding: 22px 18px;
  border-radius: var(--radius-xl);
  border-color: var(--border-orange);
  text-align: center;
}

.modal-card h3 {
  font-size: 1.12rem;
  font-weight: 700;
  margin-bottom: 6px;
}

.modal-card p {
  font-size: 0.82rem;
  color: var(--text-muted);
  margin-bottom: 14px;
}

.report-reasons {
  display: flex;
  flex-direction: column;
  gap: 8px;
  margin-bottom: 14px;
}

.reason-btn {
  padding: 11px 14px;
  border-radius: var(--radius-md);
  border: 1px solid rgba(255, 255, 255, 0.12);
  background: #090a0d;
  color: var(--text-main);
  font-size: 0.84rem;
  cursor: pointer;
}

.toast {
  position: fixed;
  top: 62px;
  left: 50%;
  transform: translateX(-50%);
  z-index: 70;
  padding: 8px 18px;
  border-radius: var(--radius-pill);
  border-color: var(--border-orange);
  font-size: 0.8rem;
  font-weight: 500;
  text-align: center;
  max-width: 90vw;
}

/* BOUCLIER ANTI-CAPTURE & ANTI-ENREGISTREMENT RENFORCÉ */
.video-protected #remote-video,
.video-protected #live-video-grid,
.video-protected #local-video {
  opacity: 0 !important;
  filter: blur(40px) brightness(0) !important;
}

.privacy-shield-banner {
  position: absolute;
  inset: 0;
  z-index: 45;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  text-align: center;
  gap: 8px;
  padding: 24px;
  background: #040406;
  color: var(--orange-bright);
  font-weight: 700;
  font-size: 0.95rem;
}

.privacy-shield-banner small {
  color: var(--text-muted);
  font-weight: 400;
  font-size: 0.78rem;
}

.dynamic-watermark {
  position: absolute;
  z-index: 16;
  pointer-events: none;
  user-select: none;
  font-size: 0.72rem;
  font-weight: 700;
  letter-spacing: 0.6px;
  color: rgba(255, 255, 255, 0.28);
  text-shadow: 0 1px 4px rgba(0, 0, 0, 0.9);
  padding: 4px 10px;
  border-radius: 999px;
  background: rgba(0, 0, 0, 0.22);
  transition: top 2s ease-in-out, left 2s ease-in-out;
}
