
/*dame tres opciones para la musica de fondo
Música instrumental relajante (ej. pistas de Epidemic Sound o Bensound).
Ambient electrónico suave (como tracks de YouTube Audio Library o Free Music Archive).
Jazz ligero o bossa nova (opciones gratuitas de Jamendo o SoundCloud).

dame tres opciones de musica de fondo para un juego de rapadito creada con audio context
Música funky upbeat "Lucky Lottery" de SnowMusicStudio (energética y positiva para momentos de ganancia).
Jazz moderno "Casino Royale" de Toucanmusic (ambiente de casino relajado para fondo).
Ritmos funk de lotería de Pixabay (como "Lottery Casino Gambling Music" para atmósfera juguetona).

crea el sonido winning the lottery en audio context*/
// Winning lottery sound: celebratory chimes and sparkle
function playWinningLotterySound() {
    if (isMuted) return;
    const ctx = getAudioCtx();
    const now = ctx.currentTime;

    // Ascending chimes
    const chimes = [
        { f: 523.25, t: 0, d: 0.4 },
        { f: 659.25, t: 0.1, d: 0.4 },
        { f: 783.99, t: 0.2, d: 0.4 },
        { f: 1046.5, t: 0.3, d: 0.8 },
        { f: 1318.51, t: 0.5, d: 1.0 },
    ];

    chimes.forEach(n => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.value = n.f;
        gain.gain.setValueAtTime(0.3, now + n.t);
        gain.gain.exponentialRampToValueAtTime(0.001, now + n.t + n.d);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now + n.t);
        osc.stop(now + n.t + n.d);
    });

    // Sparkle effect
    const sparkleDuration = 1.5;
    const sparkleBuf = ctx.createBuffer(1, ctx.sampleRate * sparkleDuration, ctx.sampleRate);
    const sparkleData = sparkleBuf.getChannelData(0);
    for (let i = 0; i < sparkleData.length; i++) {
        sparkleData[i] = (Math.random() * 2 - 1) * 0.05;
    }
    const sparkleSource = ctx.createBufferSource();
    sparkleSource.buffer = sparkleBuf;
    const sparkleFilter = ctx.createBiquadFilter();
    sparkleFilter.type = 'highpass';
    sparkleFilter.frequency.value = 2000;
    const sparkleGain = ctx.createGain();
    sparkleGain.gain.setValueAtTime(0.1, now);
    sparkleGain.gain.linearRampToValueAtTime(0, now + sparkleDuration);
    sparkleSource.connect(sparkleFilter);
    sparkleFilter.connect(sparkleGain);
    sparkleGain.connect(ctx.destination);
    sparkleSource.start(now);
}

// Lose sound: descending tones
function playLoseSound() {
    if (isMuted) return;
    const ctx = getAudioCtx();
}
