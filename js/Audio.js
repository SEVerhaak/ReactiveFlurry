Flurry.Audio = {
    ctx: null,
    analyser: null,
    source: null,
    gain: null,
    data: null,

    bass: 0,
    ready: false,
    playing: false,

    init(file) {
        console.log('[Audio] Loading file:', file.name);

        if (!this.ctx)
            this.ctx = new (window.AudioContext || window.webkitAudioContext)();

        if (this.source)
            this.stop();

        const reader = new FileReader();

        reader.onload = e => {
            this.ctx.decodeAudioData(e.target.result, buffer => {
                this.source = this.ctx.createBufferSource();
                this.analyser = this.ctx.createAnalyser();
                this.gain = this.ctx.createGain();

                this.analyser.fftSize = 1024;
                this.data = new Uint8Array(this.analyser.frequencyBinCount);

                this.source.buffer = buffer;
                this.source.loop = true;

                this.source
                    .connect(this.analyser)
                    .connect(this.gain)
                    .connect(this.ctx.destination);

                console.log('[Audio] Decoded. Ready to play.');
                this.ready = true;
            });
        };

        reader.readAsArrayBuffer(file);
    },

    play() {
        if (!this.ready || this.playing) return;

        this.source.start(0);
        this.playing = true;
        console.log('[Audio] Playback started');
    },

    pause() {
        if (!this.playing) return;

        this.ctx.suspend();
        console.log('[Audio] Paused');
    },

    resume() {
        if (!this.playing) return;

        this.ctx.resume();
        console.log('[Audio] Resumed');
    },

    stop() {
        if (this.source) {
            this.source.stop();
            this.source.disconnect();
        }

        this.playing = false;
        this.ready = false;
        this.bass = 0;

        console.log('[Audio] Stopped');
    },

    setVolume(v) {
        if (this.gain) {
            this.gain.gain.value = v;
            console.log('[Audio] Volume:', v.toFixed(2));
        }
    },

    update() {
        if (!this.ready || !this.playing) return;

        this.analyser.getByteFrequencyData(this.data);

        const binCount = this.data.length;

        /* ======================
           FREQUENCY BANDS
        ====================== */

        // --- BASS ---
        let bassSum = 0;
        for (let i = 1; i < 6; i++) bassSum += this.data[i];
        this.bass = bassSum / (5 * 255);

        // --- MID ---
        let midSum = 0;
        const midEnd = Math.floor(binCount / 4);
        for (let i = 6; i < midEnd; i++) midSum += this.data[i];
        this.mid = midSum / ((midEnd - 6) * 255);

        // --- HIGH ---
        let highSum = 0;
        for (let i = midEnd; i < binCount; i++) highSum += this.data[i];
        this.high = highSum / ((binCount - midEnd) * 255);

        /* ======================
           PERCEPTUAL LOUDNESS
        ====================== */

        let energy = 0;
        let weightSum = 0;

        for (let i = 0; i < binCount; i++) {
            const v = this.data[i] / 255;

            // perceptual weighting
            let weight;
            if (i < 6) weight = 0.6;                // sub bass
            else if (i < midEnd) weight = 1.2;      // mids (human hearing)
            else weight = 0.8;                      // highs

            energy += weight * v * v;
            weightSum += weight;
        }

        const rawVolume = Math.sqrt(energy / weightSum);

        /* ======================
           ADAPTIVE NORMALIZATION
        ====================== */

        if (this.minVolume === undefined) {
            this.minVolume = rawVolume;
            this.maxVolume = rawVolume;
            this.volume = 0;
        }

        // track range
        this.maxVolume = Math.max(this.maxVolume, rawVolume);
        this.minVolume = Math.min(this.minVolume, rawVolume);

        // slow decay so scale adapts
        this.maxVolume *= 0.999;
        this.minVolume += (rawVolume - this.minVolume) * 0.001;

        // normalize to 0–1
        let normalized = 0;
        if (this.maxVolume > this.minVolume) {
            normalized =
                (rawVolume - this.minVolume) /
                (this.maxVolume - this.minVolume);
        }

        /* ======================
           SMOOTHING
        ====================== */

        this.volume += (normalized - this.volume) * 0.8;
        this.volume = Math.min(Math.max(this.volume, 0), 1);

        /* ======================
           DEBUG (throttled)
        ====================== */

        if ((performance.now() | 0) % 500 < 16) {
            console.log(
                // '[Audio]',
                // 'bass:', this.bass.toFixed(3),
                // 'mid:', this.mid.toFixed(3),
                // 'high:', this.high.toFixed(3),
                // 'volume:', this.volume.toFixed(3)
            );
        }
    }
};
