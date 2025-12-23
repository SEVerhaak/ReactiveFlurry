// By Roy Curtis
// Based off original code from https://github.com/calumr/flurry


/**
 * Namespace for the main screensaver/GL logic
 */
Flurry.GLSaver = {};

/**
 * @private
 * @static
 * @type {number}
 */
Flurry.GLSaver.timeCounter = 0;

Flurry.GLSaver.State = {};
/** @type {Flurry.Spark[]} */
Flurry.GLSaver.State.spark = ArrayOf(Flurry.Spark, 32);
/** @type {Flurry.Smoke} */
Flurry.GLSaver.State.smoke = new Flurry.Smoke();
/** @type {Flurry.Star} */
Flurry.GLSaver.State.star = new Flurry.Star();
/** @type {number} */
Flurry.GLSaver.State.time = 0; // fTime
/** @type {number} */
Flurry.GLSaver.State.randSeed = Math.randFlt(0, 300);
/** @type {number} */
Flurry.GLSaver.State.oldTime = 0; // fOldTime
/** @type {number} */
Flurry.GLSaver.State.deltaTime = 0; // fDeltaTime
/** @type {number} */
Flurry.GLSaver.State.frame = 0; // dframe
/** @type {number} */
Flurry.GLSaver.State.drag = 0;

/**
 * @static
 * @function
 */
Flurry.GLSaver.timeSinceStart = function () {
    return (Date.now() - Flurry.GLSaver.timeCounter) / 1000;
};

/**
 * @static
 * @function
 */
Flurry.GLSaver.setup = function () {
    var glSaver = Flurry.GLSaver,
        state = glSaver.State;

    if (Flurry.GLSaver.timeCounter == 0)
        Flurry.GLSaver.timeCounter = Date.now();

    console.log("[GLSaver] Creating Flurry texture...");
    Flurry.Texture.create();

    console.log("[GLSaver] Creating objects...");
    state.smoke.init();
    state.star.init();

    for (var i = 0; i < 32; i++)
        state.spark[i].init(i);

    for (i = 0; i < MAX_SMOKE / 4; i++)
        for (var k = 0; k < 4; k++)
            state.smoke.particles[i].dead[k] = 1;

    for (i = 0; i < 12; i++)
        state.spark[i].update();

    console.log("[GLSaver] Setting up scene...");
    state.oldTimer = glSaver.timeSinceStart() + state.randSeed;
};

/**
 * @static
 * @function
 */
Flurry.GLSaver.render = function () {
    window.requestAnimationFrame(Flurry.GLSaver.render);

    var state = Flurry.GLSaver.State,
        config = Flurry.Config;

    state.frame++;
    state.oldTime = state.time;
    state.time = Flurry.GLSaver.timeSinceStart() + state.randSeed;
    state.deltaTime = state.time - state.oldTime;
    state.drag = Math.pow(0.9965, state.deltaTime * 85);

    // --- AUDIO REACTIVE STREAM SIZE ---
    if (Flurry.Audio && Flurry.Audio.ready && Flurry.Audio.playing) {
        Flurry.Audio.update();

        // === STREAM SIZE ← BASS (fast) ===
        const baseSize = 25;
        const bassAmt = 50;

        const streamTarget = baseSize + Flurry.Audio.bass * bassAmt;
        config.streamSize += (streamTarget - config.streamSize) * 0.25;

        // === FOCUS ← VOLUME (slow) ===
        const baseNumStreams = 5;
        const numStreamsAmount = 25;

        const focusTarget =
            baseNumStreams + Flurry.Audio.volume * numStreamsAmount;
        config.numStreams += (focusTarget - config.numStreams) * 0.08;

        // === FIELD SPEED ← HIGH (fast) ===
        const baseSpeed = 11;
        const speedAmount = 100;

        const speedTarget = baseSpeed + Flurry.Audio.high * speedAmount;config.streamSpeed += (speedTarget - config.streamSpeed) * 0.08;

        // === BRIGHTNESS ← VOLUME (PRO QUALITY) ===
        (() => {
            const MIN_BRIGHTNESS = 0.1;
            const MAX_BRIGHTNESS = 0.7;

            const GAMMA = 1.6;
            const BRIGHTEN_SPEED = 0.35;
            const DIM_SPEED = 0.08;

            const BASS_SPARKLE = 0.15;
            const TRANSIENT_BOOST = 2.0;

            if (config._brightnessState === undefined) {
                config._brightnessState = {
                    value: config.brightness || MIN_BRIGHTNESS,
                    prevVolume: Flurry.Audio.volume || 0
                };
            }

            const state = config._brightnessState;
            const volume = Flurry.Audio.volume;

            const shapedVolume = Math.pow(volume, GAMMA);

            let target = MIN_BRIGHTNESS + shapedVolume * (MAX_BRIGHTNESS - MIN_BRIGHTNESS);

            target += Flurry.Audio.bass * BASS_SPARKLE;

            const transient = Math.max(0, volume - state.prevVolume);
            target += transient * TRANSIENT_BOOST;
            state.prevVolume = volume;

            target = Math.min(Math.max(target, MIN_BRIGHTNESS), MAX_BRIGHTNESS);

            const lerpSpeed = target > state.value ? BRIGHTEN_SPEED : DIM_SPEED;

            state.value += (target - state.value) * lerpSpeed;
            config.brightness = state.value;
        })();
    }

    state.star.update();

    for (var i = 0; i < config.numStreams; i++)
        state.spark[i].update();

    state.smoke.update();
    state.smoke.draw();

    Flurry.renderer.render();

    if (config.debugFps)
        Flurry.stats.update();
};