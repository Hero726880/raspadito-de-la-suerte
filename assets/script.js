/* ======================================================
    RASPADITO GAME — SCRIPT
   ====================================================== */

// ---- CONFIGURATION ----
const PRIZES = [
    { img: 'images/premio1.jpg', name: 'Limpieza Facial Nutritiva' },
    { img: 'images/premio2.jpg', name: 'Spa de Manos' },
    { img: 'images/premio3.jpg', name: 'Tratamiento Capilar Orgánico' },
];
const STROKES_TO_REVEAL = 40; // number of scratch strokes to reveal a card
const SCRATCH_RADIUS = 28;
const WA_NUMBER = '529222040658';

// ---- STATE ----
let cards = []; // { prizeIndex, revealed, canvas, ctx, imgEl }
let gameFinished = false;
let audioCtx = null;
let bgmNode = null;
let bgmGain = null;
let isMuted = false;
let scratchOscillator = null;
let isTouching = [false, false, false];

// ---- AUDIO SYSTEM (Web Audio API) ----
function getAudioCtx() {
    if (!audioCtx) {
        audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    }
    if (audioCtx.state === 'suspended') audioCtx.resume();
    return audioCtx;
}

// Background music: simple cheerful loop
function startBGM() {
    const ctx = getAudioCtx();
    bgmGain = ctx.createGain();
    bgmGain.gain.value = 0.12;
    bgmGain.connect(ctx.destination);

    function playLoop() {
        if (isMuted) return;
        const now = ctx.currentTime;

        // Cheerful arpeggio loop
        const notes = [523.25, 659.25, 783.99, 659.25, 523.25, 783.99, 880, 783.99,
                        698.46, 783.99, 880, 1046.5, 880, 783.99, 698.46, 523.25];
        const noteDuration = 0.22;

        notes.forEach((freq, i) => {
            const osc = ctx.createOscillator();
            const gain = ctx.createGain();
            osc.type = 'sine';
            osc.frequency.value = freq;
            gain.gain.setValueAtTime(0.4, now + i * noteDuration);
            gain.gain.exponentialRampToValueAtTime(0.001, now + (i + 1) * noteDuration);
            osc.connect(gain);
            gain.connect(bgmGain);
            osc.start(now + i * noteDuration);
            osc.stop(now + (i + 1) * noteDuration);
        });

        const loopDuration = notes.length * noteDuration * 1000;
        bgmNode = setTimeout(playLoop, loopDuration);
    }

    playLoop();
}

function stopBGM() {
    if (bgmNode) {
        clearTimeout(bgmNode);
        bgmNode = null;
    }
}

// Scratch sound effect
function playScratchSound() {
    if (isMuted) return;
    const ctx = getAudioCtx();
    const bufferSize = ctx.sampleRate * 0.08;
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
        data[i] = (Math.random() * 2 - 1) * 0.15;
    }
    const noise = ctx.createBufferSource();
    noise.buffer = buffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 3000 + Math.random() * 2000;
    filter.Q.value = 1.5;

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.2, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.08);

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    noise.start();
    noise.stop(ctx.currentTime + 0.08);
}

// Win sound: fanfare
function playWinSound() {
    if (isMuted) return;
    const ctx = getAudioCtx();
    const now = ctx.currentTime;

    // Fanfare notes
    const fanfare = [
        { f: 523.25, t: 0, d: 0.2 },
        { f: 659.25, t: 0.15, d: 0.2 },
        { f: 783.99, t: 0.3, d: 0.2 },
        { f: 1046.5, t: 0.5, d: 0.6 },
        { f: 880,    t: 0.6, d: 0.5 },
        { f: 1046.5, t: 0.8, d: 0.8 },
    ];

    fanfare.forEach(n => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.value = n.f;
        gain.gain.setValueAtTime(0.25, now + n.t);
        gain.gain.exponentialRampToValueAtTime(0.001, now + n.t + n.d);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now + n.t);
        osc.stop(now + n.t + n.d);
    });

    // Applause: filtered noise burst
    const apDuration = 2.5;
    const apBuf = ctx.createBuffer(1, ctx.sampleRate * apDuration, ctx.sampleRate);
    const apData = apBuf.getChannelData(0);
    for (let i = 0; i < apData.length; i++) {
        const env = Math.min(1, (apData.length - i) / (ctx.sampleRate * 1.5));
        apData[i] = (Math.random() * 2 - 1) * 0.12 * env;
    }
    const apSource = ctx.createBufferSource();
    apSource.buffer = apBuf;
    const lpf = ctx.createBiquadFilter();
    lpf.type = 'lowpass';
    lpf.frequency.value = 5000;
    const apGain = ctx.createGain();
    apGain.gain.setValueAtTime(0.18, now + 0.5);
    apGain.gain.linearRampToValueAtTime(0, now + 0.5 + apDuration);
    apSource.connect(lpf);
    lpf.connect(apGain);
    apGain.connect(ctx.destination);
    apSource.start(now + 0.5);
}

// Lose sound: descending tones
function playLoseSound() {
    if (isMuted) return;
    const ctx = getAudioCtx();
    const now = ctx.currentTime;
    const notes = [
        { f: 400, t: 0, d: 0.3 },
        { f: 350, t: 0.25, d: 0.3 },
        { f: 280, t: 0.5, d: 0.5 },
        { f: 200, t: 0.8, d: 0.6 },
    ];
    notes.forEach(n => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sawtooth';
        osc.frequency.value = n.f;
        gain.gain.setValueAtTime(0.12, now + n.t);
        gain.gain.exponentialRampToValueAtTime(0.001, now + n.t + n.d);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now + n.t);
        osc.stop(now + n.t + n.d);
    });
}

// ---- FLOATING BUBBLES ----
/*function createBubbles() {
    const container = document.getElementById('bubblesContainer');
    const count = 25;
    for (let i = 0; i < count; i++) {
        const bubble = document.createElement('div');
        bubble.classList.add('bubble');
        const size = 10 + Math.random() * 50;
        bubble.style.width = size + 'px';
        bubble.style.height = size + 'px';
        bubble.style.left = Math.random() * 100 + '%';
        bubble.style.bottom = -(size + 20) + 'px';
        bubble.style.animationDuration = (6 + Math.random() * 12) + 's';
        bubble.style.animationDelay = Math.random() * 10 + 's';
        container.appendChild(bubble);
    }
}*/

// ---- CONFETTI ----
const confettiCanvas = document.getElementById('confettiCanvas');
const confettiCtx = confettiCanvas.getContext('2d');
let confettiPieces = [];
let confettiAnimId = null;

function resizeConfettiCanvas() {
    confettiCanvas.width = window.innerWidth;
    confettiCanvas.height = window.innerHeight;
}

function launchConfetti() {
    resizeConfettiCanvas();
    confettiPieces = [];
    const colors = ['#ff0', '#f0f', '#0ff', '#0f0', '#f60', '#06f', '#f06', '#ffd700'];
    for (let i = 0; i < 200; i++) {
        confettiPieces.push({
            x: Math.random() * confettiCanvas.width,
            y: Math.random() * confettiCanvas.height - confettiCanvas.height,
            w: 6 + Math.random() * 8,
            h: 4 + Math.random() * 4,
            color: colors[Math.floor(Math.random() * colors.length)],
            vx: (Math.random() - 0.5) * 4,
            vy: 2 + Math.random() * 4,
            angle: Math.random() * Math.PI * 2,
            spin: (Math.random() - 0.5) * 0.2,
            opacity: 1,
        });
    }
    animateConfetti();
}

function animateConfetti() {
    confettiCtx.clearRect(0, 0, confettiCanvas.width, confettiCanvas.height);
    let active = false;
    confettiPieces.forEach(p => {
        if (p.opacity <= 0) return;
        active = true;
        p.x += p.vx;
        p.y += p.vy;
        p.vy += 0.05;
        p.angle += p.spin;
        if (p.y > confettiCanvas.height + 20) {
            p.opacity -= 0.02;
        }
        confettiCtx.save();
        confettiCtx.translate(p.x, p.y);
        confettiCtx.rotate(p.angle);
        confettiCtx.globalAlpha = Math.max(0, p.opacity);
        confettiCtx.fillStyle = p.color;
        confettiCtx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
        confettiCtx.restore();
    });
    if (active) {
        confettiAnimId = requestAnimationFrame(animateConfetti);
    }
}

// ---- GAME INIT ----
function initGame() {
    gameFinished = false;
    //document.getElementById('playAgainBtn').style.display = 'none';

    // Decide prizes: ~40% chance of winning (3 same), rest random
    let prizeAssignment;
    if (Math.random() < 0.40) {
        // Winner: all three same
        const winner = Math.floor(Math.random() * PRIZES.length);
        prizeAssignment = [winner, winner, winner];
    } else {
        // Loser: ensure not all three are the same
        do {
            prizeAssignment = [
                Math.floor(Math.random() * PRIZES.length),
                Math.floor(Math.random() * PRIZES.length),
                Math.floor(Math.random() * PRIZES.length),
            ];
        } while (prizeAssignment[0] === prizeAssignment[1] && prizeAssignment[1] === prizeAssignment[2]);
    }

    cards = [];
    for (let i = 0; i < 3; i++) {
        const canvas = document.getElementById('canvas' + i);
        const imgEl = document.getElementById('prizeImg' + i);
        const prize = PRIZES[prizeAssignment[i]];
        imgEl.src = prize.img;

        // Use offsetWidth/Height for proper sizing (not affected by clip-path)
        const w = canvas.parentElement.offsetWidth;
        const h = canvas.parentElement.offsetHeight;
        canvas.width = w;
        canvas.height = h;

        const ctx = canvas.getContext('2d');

        // Draw scratch overlay (silver gradient)
        const grad = ctx.createLinearGradient(0, 0, w, h);
        grad.addColorStop(0, '#c0c0c0');
        grad.addColorStop(0.5, '#d8d8d8');
        grad.addColorStop(1, '#a0a0a0');
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, w, h);

        // Draw sparkle pattern
        ctx.fillStyle = 'rgba(255,255,255,0.25)';
        for (let s = 0; s < 15; s++) {
            const sx = Math.random() * w;
            const sy = Math.random() * h;
            ctx.beginPath();
            ctx.arc(sx, sy, 2 + Math.random() * 4, 0, Math.PI * 2);
            ctx.fill();
        }

        // Draw "★" symbol in center
        ctx.save();
        ctx.translate(w / 2, h / 2);
        ctx.fillStyle = 'rgba(255,255,255,0.35)';
        ctx.font = `bold ${Math.min(w, h) * 0.45}px Bangers`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('★', 0, 0);
        ctx.restore();

        // Draw "Raspa" text in center
        ctx.save();
        ctx.translate(w / 2, h / 2);
        ctx.fillStyle = 'rgba(88, 86, 86, 0.35)';
        ctx.font = `bold ${Math.min(w, h) * 0.15}px Bangers`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('Raspa', 0, 0);
        ctx.restore();

        cards.push({
            prizeIndex: prizeAssignment[i],
            revealed: false,
            scratchCount: 0,
            canvas,
            ctx,
            imgEl,
        });
    }
}

// ---- SCRATCH LOGIC ----
function scratch(cardIndex, x, y) {
    if (gameFinished || cards[cardIndex].revealed) return;

    const card = cards[cardIndex];
    const ctx = card.ctx;
    ctx.globalCompositeOperation = 'destination-out';
    ctx.beginPath();
    ctx.arc(x, y, SCRATCH_RADIUS, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalCompositeOperation = 'source-over';

    playScratchSound();

    // Count strokes and check if revealed
    card.scratchCount++;
    if (card.scratchCount >= STROKES_TO_REVEAL && !card.revealed) {
        revealCard(cardIndex);
    }
}

function getCanvasPos(canvas, e) {
    const rect = canvas.getBoundingClientRect();
    let clientX, clientY;
    if (e.touches && e.touches.length > 0) {
        clientX = e.touches[0].clientX;
        clientY = e.touches[0].clientY;
    } else {
        clientX = e.clientX;
        clientY = e.clientY;
    }
    // Scale from CSS size to canvas pixel size
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;
    return {
        x: (clientX - rect.left) * scaleX,
        y: (clientY - rect.top) * scaleY,
    };
}

function revealCard(cardIndex) {
    const card = cards[cardIndex];
    if (card.revealed) return;

    card.revealed = true;
    // Clear remaining overlay
    card.ctx.clearRect(0, 0, card.canvas.width, card.canvas.height);
    // Add a glow effect to the diamond
    card.canvas.parentElement.style.filter =
        'drop-shadow(0 0 20px rgba(255,215,0,0.7)) drop-shadow(0 0 40px rgba(255,215,0,0.4))';

    // Check if all three are revealed
    if (cards.every(c => c.revealed)) {
        setTimeout(evaluateResult, 600);
    }
}

function evaluateResult() {
    gameFinished = true;
    stopBGM();

    const allSame = cards[0].prizeIndex === cards[1].prizeIndex && cards[1].prizeIndex === cards[2].prizeIndex;
    const modalOverlay = document.getElementById('modalOverlay');
    const modalIcon = document.getElementById('modalIcon');
    const modalTitle = document.getElementById('modalTitle');
    const modalMessage = document.getElementById('modalMessage');
    const modalPrize = document.getElementById('modalPrize');
    const modalPrizeName = document.getElementById('modalPrizeName');
    const claimBtn = document.getElementById('claimBtn');
    const againBtn = document.getElementById('againBtn');

    if (allSame) {
        // WIN!
        const prize = PRIZES[cards[0].prizeIndex];
        playWinSound();
        launchConfetti();

        modalIcon.textContent = '🏆';
        modalTitle.textContent = '¡FELICIDADES!';
        modalTitle.className = 'modal-title win';
        modalMessage.textContent = '¡Has ganado un increíble premio!';
        modalPrizeName.textContent = `★ ${prize.name} ★`;
        modalPrizeName.style.display = 'inline-block';
        modalPrize.innerHTML = `<img src="${prize.img}" alt="${prize.name}">`;
        claimBtn.style.display = 'block';
        againBtn.style.display = 'none';

        // WhatsApp Link
        claimBtn.onclick = () => {
            const msg = encodeURIComponent(
                `¡Hola! ★ He ganado en el juego Ráspadito de la suerte.\nMi nombre es: [escribe tu nombre]\nPremio obtenido: ${prize.name}\n¡Quiero mi premio!`
            );
            window.open(`https://wa.me/${WA_NUMBER}?text=${msg}`, '_blank');
        };
    } else {
        // LOSE
        playLoseSound();

        modalIcon.textContent = '😔';
        modalTitle.textContent = '¡Sigue intentando!';
        modalTitle.className = 'modal-title lose';
        modalMessage.textContent = 'No conseguiste tres imágenes iguales esta vez.';
        modalPrize.innerHTML = '';
        modalPrizeName.style.display = 'none';
        claimBtn.style.display = 'none';
        againBtn.style.display = 'block';

        againBtn.onclick = ()=> {
            document.getElementById("modalOverlay").classList.remove("active");
            if (confettiAnimId) {
                cancelAnimationFrame(confettiAnimId);
                confettiCtx.clearRect(
                0,
                0,
                confettiCanvas.width,
                confettiCanvas.height,
                );
            }
            document.getElementById("modalOverlay").classList.remove("active");
            // Reset diamond styles
            for (let i = 0; i < 3; i++) {
                const diamond = document.getElementById("diamond" + i);
                diamond.style.filter = "";
            }
            initGame();
            attachCanvasEvents();
            startBGM();
        };
    }

    modalOverlay.classList.add('active');
    initGame();
    /*document.getElementById('playAgainBtn').style.display = 'block';*/
}

// ---- EVENT LISTENERS ----
function attachCanvasEvents() {
    for (let i = 0; i < 3; i++) {
        const canvas = cards[i].canvas;

        // Mouse
        canvas.addEventListener('mousedown', (e) => {
            e.preventDefault();
            getAudioCtx(); // Unlock audio
            isTouching[i] = true;
            const pos = getCanvasPos(canvas, e);
            scratch(i, pos.x, pos.y);
        });
        canvas.addEventListener('mousemove', (e) => {
            if (!isTouching[i]) return;
            const pos = getCanvasPos(canvas, e);
            scratch(i, pos.x, pos.y);
        });
        canvas.addEventListener('mouseup', () => {
            isTouching[i] = false;
        });
        canvas.addEventListener('mouseleave', () => {
            isTouching[i] = false;
        });

        // Touch
        canvas.addEventListener('touchstart', (e) => {
            e.preventDefault();
            getAudioCtx();
            isTouching[i] = true;
            const pos = getCanvasPos(canvas, e);
            scratch(i, pos.x, pos.y);
        }, { passive: false });
        canvas.addEventListener('touchmove', (e) => {
            e.preventDefault();
            if (!isTouching[i]) return;
            const pos = getCanvasPos(canvas, e);
            scratch(i, pos.x, pos.y);
        }, { passive: false });
        canvas.addEventListener('touchend', (e) => {
            e.preventDefault();
            isTouching[i] = false;
        });
    }
}

// Close modal
document.getElementById('closeModalBtn').addEventListener('click', () => {
    document.getElementById('modalOverlay').classList.remove('active');
});

// Play again
/*document.getElementById('playAgainBtn').addEventListener('click', () => {
    if (confettiAnimId) {
        cancelAnimationFrame(confettiAnimId);
        confettiCtx.clearRect(0, 0, confettiCanvas.width, confettiCanvas.height);
    }
    document.getElementById('modalOverlay').classList.remove('active');
    // Reset diamond styles
    for (let i = 0; i < 3; i++) {
        const diamond = document.getElementById('diamond' + i);
        diamond.style.filter = '';
    }
    /*initGame();*/
    /*attachCanvasEvents();
    startBGM();
});*/

// Audio toggle
document.getElementById('audioToggle').addEventListener('click', () => {
    isMuted = !isMuted;
    const btn = document.getElementById('audioToggle');
    if (isMuted) {
        btn.textContent = '🔇';
        btn.classList.add('muted');
        stopBGM();
    } else {
        btn.textContent = '🔊';
        btn.classList.remove('muted');
        startBGM();
    }
});

// Handle window resize for canvas
window.addEventListener('resize', () => {
    resizeConfettiCanvas();
    if (!gameFinished) {
        // Re-init canvases to fit new size
        initGame();
        attachCanvasEvents();
    }
});

// ---- FIRST INTERACTION HANDLER (for audio) ----
let audioUnlocked = false;
function unlockAudio() {
    if (audioUnlocked) return;
    audioUnlocked = true;
    getAudioCtx();
    startBGM();
    document.removeEventListener('click', unlockAudio);
    document.removeEventListener('touchstart', unlockAudio);
}
document.addEventListener('click', unlockAudio);
document.addEventListener('touchstart', unlockAudio);

// ---- INIT ON LOAD ----
window.addEventListener('DOMContentLoaded', () => {
    /*createBubbles();*/
    resizeConfettiCanvas();

    // Wait for images to load before init
    const imgPromises = PRIZES.map(p => {
        return new Promise(resolve => {
            const img = new Image();
            img.onload = resolve;
            img.onerror = resolve;
            img.src = p.img;
        });
    });

    Promise.all(imgPromises).then(() => {
        initGame();
        attachCanvasEvents();
    });
});
