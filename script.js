/* ============================================================
   SANDIRI SAI TEJA — HOMEPAGE (EXACT NEXORA LAYOUT & 3D SCENE)
   - Custom GLSL Iridescent Crystal Shader (glossy reflections,
     blue/violet/pinkish-white facets, crisp specular bevels)
   - Exact 9-vertex sculpted central crystal + surrounding shards
   - Blurred foreground depth rocks + upper-right floating rocks
   - Dense pinkish-white & warm-rose stardust particle streams
   ============================================================ */

'use strict';

// ========== PERSISTENT PEACEFUL SONG: TUNE 03 "AURORAL CLOUD BREATH" ==========
const safeStorage = {
    get(key) {
        try { return sessionStorage.getItem(key); } catch { return null; }
    },
    set(key, val) {
        try { sessionStorage.setItem(key, val); } catch {}
    }
};

const MUTE_KEY = 'portfolio_bgm_muted';

const portfolioBGM = (() => {
    let ctx = null;
    let master = null;
    let delaySend = null;
    let padNodes = [];
    let loopTimer = 0;
    let stepIdx = 0;
    let wantsToPlay = true;
    const isFreshHome = Boolean(document.getElementById('preloader')) && new URLSearchParams(window.location.search).get('skipIntro') !== '1';
    if (isFreshHome) {
        safeStorage.set(MUTE_KEY, '0');
    }
    let isMuted = safeStorage.get(MUTE_KEY) === '1';

    // Exact Tune 03: "Auroral Cloud Breath" (very, very light ethereal weightless level)
    const PAD_FREQS = [146.83, 220.00, 329.63]; // D3, A3, E4
    const SHIMMER_NOTES = [293.66, 440.00, 329.63, 587.33]; // D4, A4, E4, D5
    const TARGET_GAIN = 0.24;

    const listeners = new Set();
    function notify() {
        const state = { muted: isMuted, playing: Boolean(ctx && ctx.state === 'running' && !isMuted) };
        listeners.forEach(fn => fn(state));
    }

    function ensureAudio() {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return null;
        if (!ctx) {
            ctx = new AC();
            master = ctx.createGain();
            master.gain.value = 0.0001;

            const lp = ctx.createBiquadFilter();
            lp.type = 'lowpass';
            lp.frequency.value = 1650;

            const delay = ctx.createDelay(1.0);
            delay.delayTime.value = 0.36;
            const echoLp = ctx.createBiquadFilter();
            echoLp.type = 'lowpass';
            echoLp.frequency.value = 1100;
            const fb = ctx.createGain();
            fb.gain.value = 0.38;
            const wet = ctx.createGain();
            wet.gain.value = 0.45;

            delaySend = ctx.createGain();
            delaySend.connect(delay);
            delay.connect(echoLp);
            echoLp.connect(fb);
            fb.connect(delay);
            echoLp.connect(wet);
            wet.connect(master);

            master.connect(lp);
            lp.connect(ctx.destination);

            ctx.addEventListener('statechange', () => {
                if (ctx.state === 'running' && wantsToPlay && !isMuted) {
                    beginStream();
                }
                notify();
            });
        }
        return ctx;
    }

    function startPadVoices() {
        if (padNodes.length || !ctx || ctx.state !== 'running' || !master) return;
        const now = ctx.currentTime;
        const padBus = ctx.createGain();
        padBus.gain.setValueAtTime(0.0001, now);
        padBus.gain.linearRampToValueAtTime(0.07, now + 1.4);
        padBus.connect(master);

        PAD_FREQS.forEach((freq, i) => {
            const osc = ctx.createOscillator();
            osc.type = 'sine';
            osc.frequency.value = freq;
            const g = ctx.createGain();
            g.gain.value = i === 0 ? 0.52 : 0.28;
            osc.connect(g);
            g.connect(padBus);
            osc.start(now);
            padNodes.push({ osc, padBus });
        });
    }

    function triggerBreathNote(freq) {
        if (!ctx || ctx.state !== 'running' || !master || isMuted) return;
        const now = ctx.currentTime;
        const osc = ctx.createOscillator();
        const over = ctx.createOscillator();
        const g = ctx.createGain();
        const og = ctx.createGain();

        const attack = 0.55;
        const dur = 2.6;
        const peak = 0.11;

        osc.type = 'sine';
        over.type = 'sine';
        osc.frequency.setValueAtTime(freq, now);
        over.frequency.setValueAtTime(freq * 2, now);

        g.gain.setValueAtTime(0.0001, now);
        g.gain.linearRampToValueAtTime(peak, now + attack);
        g.gain.exponentialRampToValueAtTime(0.0001, now + dur);

        og.gain.setValueAtTime(0.0001, now);
        og.gain.linearRampToValueAtTime(peak * 0.14, now + attack);
        og.gain.exponentialRampToValueAtTime(0.0001, now + dur * 0.55);

        osc.connect(g);
        over.connect(og);
        g.connect(master);
        og.connect(master);
        if (delaySend) g.connect(delaySend);

        osc.start(now);
        over.start(now);
        osc.stop(now + dur + 0.06);
        over.stop(now + dur + 0.06);
    }

    function beginStream() {
        if (!ctx || ctx.state !== 'running' || !master || isMuted) return;
        startPadVoices();
        master.gain.setTargetAtTime(TARGET_GAIN, ctx.currentTime, 0.45);
        if (!loopTimer) {
            triggerBreathNote(SHIMMER_NOTES[stepIdx++ % SHIMMER_NOTES.length]);
            loopTimer = setInterval(() => {
                if (!isMuted && wantsToPlay) {
                    triggerBreathNote(SHIMMER_NOTES[stepIdx++ % SHIMMER_NOTES.length]);
                }
            }, 2400);
        }
        notify();
    }

    async function ensurePlaying() {
        wantsToPlay = true;
        if (isMuted) {
            notify();
            return;
        }
        const c = ensureAudio();
        if (!c) return;
        if (c.state === 'suspended') {
            try { await c.resume(); } catch {}
        }
        if (c.state === 'running') {
            beginStream();
        } else {
            notify();
        }
    }

    async function toggleMute() {
        isMuted = !isMuted;
        safeStorage.set(MUTE_KEY, isMuted ? '1' : '0');

        if (isMuted) {
            clearInterval(loopTimer);
            loopTimer = 0;
            if (ctx && master) {
                master.gain.setTargetAtTime(0.0001, ctx.currentTime, 0.1);
                setTimeout(() => {
                    if (isMuted && ctx && ctx.state === 'running') {
                        ctx.suspend().catch(() => {});
                    }
                }, 260);
            }
            notify();
        } else {
            wantsToPlay = true;
            const c = ensureAudio();
            if (c) {
                try {
                    if (c.state === 'suspended') await c.resume();
                } catch {}
                if (c.state === 'running') beginStream();
            }
            notify();
        }
    }

    // Silent background auto-unlock if browser gated initial autoplay (never mutes; only unmutes once!)
    const gestureEvents = ['pointerdown', 'mousedown', 'click', 'touchstart', 'keydown'];
    const handleUnlockGesture = e => {
        if (e.target && e.target.closest && e.target.closest('#sound-toggle')) return;
        if (!wantsToPlay || isMuted) return;
        const c = ensureAudio();
        if (!c) return;
        if (c.state === 'suspended') {
            c.resume().then(() => {
                if (c.state === 'running' && wantsToPlay && !isMuted) {
                    beginStream();
                }
            }).catch(() => {});
        }
    };
    gestureEvents.forEach(ev => window.addEventListener(ev, handleUnlockGesture, { passive: true, capture: true }));

    return {
        ensurePlaying,
        toggleMute,
        subscribe(fn) {
            listeners.add(fn);
            fn({ muted: isMuted, playing: Boolean(ctx && ctx.state === 'running' && !isMuted) });
            return () => listeners.delete(fn);
        }
    };
})();

// ========== PAGE LIFECYCLE CONTROLLER (FOR ZERO-BREAK NAVIGATION) ==========
let activePageAbort = new AbortController();
const activeDisposers = [];

function registerCleanup(fn) {
    activeDisposers.push(fn);
}

function disposeCurrentPage() {
    activePageAbort.abort();
    while (activeDisposers.length) {
        try { activeDisposers.pop()(); } catch {}
    }
    activePageAbort = new AbortController();
}

// ========== 1-100% FIERY PARTICLE WAVE-ORB PRELOADER (ABOUT ME ENTRY) ==========
function initPreloader(skipIntro = false) {
    const preloader = document.getElementById('preloader');
    const orbCanvas = document.getElementById('preloader-orb-canvas');
    const countEl = document.getElementById('preloader-count');
    const fillEl = document.getElementById('preloader-fill');
    const auraEl = document.querySelector('.preloader-aura');
    if (!preloader || !countEl || !fillEl) {
        // Subpage or non-preloader page: make sure About Me / Page song stays playing if not muted
        portfolioBGM.ensurePlaying();
        return;
    }

    // Skip preloader if returning via navbar link (?skipIntro=1) or PJAX jump
    if (skipIntro || new URLSearchParams(window.location.search).get('skipIntro') === '1') {
        preloader.style.display = 'none';
        document.body.classList.add('loaded');
        portfolioBGM.ensurePlaying();
        setTimeout(() => window.dispatchEvent(new CustomEvent('portfolio-hero-enter')), 40);
        return;
    }

    let active = true;
    let beatEnvelope = 0;
    // Start unmuted ambient music immediately from the beginning load of homepage
    portfolioBGM.ensurePlaying();

    function triggerOrbPulse() {
        if (!active) return;
        beatEnvelope = 1.0;
        setTimeout(() => {
            if (!active) return;
            beatEnvelope = Math.max(beatEnvelope, 0.72);
        }, 220);
    }

    let beatTimer = setInterval(triggerOrbPulse, 880);
    triggerOrbPulse();

    // --- Three.js Fiery Particle Wave-Mesh Sphere (Matches Uploaded Fire Orb) ---
    let orbRenderer = null;
    let orbRaf = 0;

    let onOrbResize = null;
    if (orbCanvas && typeof THREE !== 'undefined') {
        const scene = new THREE.Scene();
        const camera = new THREE.PerspectiveCamera(45, window.innerWidth / window.innerHeight, 0.1, 50);
        camera.position.z = 5.0;

        const orbDpr = Math.min(window.devicePixelRatio, 1.35);
        orbRenderer = new THREE.WebGLRenderer({ canvas: orbCanvas, alpha: true, antialias: false });
        orbRenderer.setSize(window.innerWidth, window.innerHeight);
        orbRenderer.setPixelRatio(orbDpr);

        // Dotted sphere grid for silky folded flame wave ribbons (76x76 balances detail & low GPU load)
        const sphereGeo = new THREE.SphereGeometry(1.42, 76, 76);
        const orbUniforms = {
            uTime: { value: 0 },
            uBeat: { value: 0 },
            uCompress: { value: 0 },
            uBurst: { value: 0 },
            uPixelRatio: { value: orbDpr }
        };

        const orbVert = /* glsl */ `
            uniform float uTime;
            uniform float uBeat;
            uniform float uCompress;
            uniform float uBurst;
            uniform float uPixelRatio;
            varying float vCrest;
            varying float vDepth;

            void main() {
                vec3 p = position;
                vec3 n = normalize(p);

                // Multi-frequency 3D flame wave folding (creates the fluid ribbon crests)
                float w1 = sin(p.x * 2.5 + uTime * 1.45) * cos(p.y * 2.3 - uTime * 1.15) * sin(p.z * 2.1 + uTime * 0.9);
                float w2 = sin(p.y * 4.2 - uTime * 2.1 + p.z * 3.1) * 0.45;
                float w3 = cos(p.x * 5.8 + p.z * 4.6 + uTime * 2.6) * 0.2;
                float wave = w1 + w2 + w3;

                // Swelling cardiac "lub-dub" fire displacement + implosion/burst transition
                float disp = wave * (0.24 + uBeat * 0.16 + uBurst * 0.65) + uBeat * 0.14;
                float scaleMult = 1.0 - uCompress * 0.24 + uBurst * 2.9;
                vec3 displaced = (p + n * disp) * scaleMult;

                // Gentle rotational curl amplified during burst
                float twist = wave * 0.14 + uBurst * 1.35;
                displaced.xz = mat2(cos(twist), -sin(twist), sin(twist), cos(twist)) * displaced.xz;

                vCrest = clamp(wave * 0.55 + 0.5 + uBeat * 0.35 + uBurst * 0.4, 0.0, 1.0);
                vec4 mvPos = modelViewMatrix * vec4(displaced, 1.0);
                vDepth = clamp((-mvPos.z - 2.8) / 3.4, 0.0, 1.0);

                gl_PointSize = (1.8 + vCrest * 2.0 + uBeat * 1.3 + uBurst * 1.5) * uPixelRatio * (4.0 / max(1.0, -mvPos.z));
                gl_Position = projectionMatrix * mvPos;
            }
        `;

        const orbFrag = /* glsl */ `
            uniform float uBeat;
            uniform float uBurst;
            varying float vCrest;
            varying float vDepth;

            void main() {
                float d = length(gl_PointCoord - vec2(0.5));
                if (d > 0.5) discard;
                float soft = smoothstep(0.5, 0.05, d);

                // Dimmer moody fire palette matching uploaded orb without blowing out
                vec3 deepCrimson = vec3(0.45, 0.03, 0.22);
                vec3 fireOrange  = vec3(0.88, 0.22, 0.02);
                vec3 moltenGold  = vec3(0.95, 0.62, 0.14);
                vec3 whiteFlame  = vec3(1.00, 0.86, 0.58);

                vec3 col = mix(deepCrimson, fireOrange, smoothstep(0.18, 0.66, vCrest));
                col = mix(col, moltenGold, smoothstep(0.65, 0.93, vCrest));
                col = mix(col, whiteFlame, smoothstep(0.88, 1.0, vCrest) * (0.35 + uBeat * 0.35 + uBurst * 0.45));

                float alpha = soft * (0.14 + vCrest * 0.28 + uBeat * 0.08) * (1.0 - vDepth * 0.45);
                alpha *= (1.0 - uBurst * 0.94);
                gl_FragColor = vec4(col, alpha);
            }
        `;

        const orbMat = new THREE.ShaderMaterial({
            uniforms: orbUniforms,
            vertexShader: orbVert,
            fragmentShader: orbFrag,
            transparent: true,
            blending: THREE.AdditiveBlending,
            depthWrite: false
        });

        const fireSphere = new THREE.Points(sphereGeo, orbMat);
        scene.add(fireSphere);

        // Rising Fire Ember Sparks around the orb
        const emberCount = 160;
        const emberGeo = new THREE.BufferGeometry();
        const emberPos = new Float32Array(emberCount * 3);
        const emberCol = new Float32Array(emberCount * 3);
        const emberVel = new Float32Array(emberCount * 3);

        for (let i = 0; i < emberCount; i++) {
            const i3 = i * 3;
            const theta = Math.random() * Math.PI * 2;
            const phi = Math.acos(2 * Math.random() - 1);
            const r = 1.38 + Math.random() * 0.75;
            emberPos[i3] = r * Math.sin(phi) * Math.cos(theta);
            emberPos[i3 + 1] = r * Math.sin(phi) * Math.sin(theta);
            emberPos[i3 + 2] = r * Math.cos(phi);

            emberVel[i3] = (Math.random() - 0.5) * 0.008;
            emberVel[i3 + 1] = 0.005 + Math.random() * 0.012;
            emberVel[i3 + 2] = (Math.random() - 0.5) * 0.008;

            emberCol[i3] = 1.0;
            emberCol[i3 + 1] = 0.25 + Math.random() * 0.6;
            emberCol[i3 + 2] = 0.06 + Math.random() * 0.14;
        }
        emberGeo.setAttribute('position', new THREE.BufferAttribute(emberPos, 3));
        emberGeo.setAttribute('color', new THREE.BufferAttribute(emberCol, 3));

        const emberCanvas = document.createElement('canvas');
        emberCanvas.width = 64;
        emberCanvas.height = 64;
        const eCtx = emberCanvas.getContext('2d');
        const eGrad = eCtx.createRadialGradient(32, 32, 0, 32, 32, 32);
        eGrad.addColorStop(0, 'rgba(255, 248, 210, 1)');
        eGrad.addColorStop(0.3, 'rgba(255, 110, 20, 0.7)');
        eGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
        eCtx.fillStyle = eGrad;
        eCtx.fillRect(0, 0, 64, 64);

        const emberMat = new THREE.PointsMaterial({
            size: 0.065,
            map: new THREE.CanvasTexture(emberCanvas),
            vertexColors: true,
            transparent: true,
            opacity: 0.52,
            blending: THREE.AdditiveBlending,
            depthWrite: false
        });
        const embers = new THREE.Points(emberGeo, emberMat);
        scene.add(embers);

        const clock = new THREE.Clock();
        const renderOrb = () => {
            if (!active) return;
            const t = clock.getElapsedTime();

            beatEnvelope *= 0.89;
            orbUniforms.uTime.value = t;
            orbUniforms.uBeat.value = beatEnvelope;

            if (transitionPhase === 'compress') {
                compressVal = Math.min(1, compressVal + 0.09);
                orbUniforms.uCompress.value = compressVal;
            } else if (transitionPhase === 'burst') {
                burstVal = Math.min(1, burstVal + 0.042);
                orbUniforms.uBurst.value = burstVal;
                emberMat.opacity = Math.max(0, 0.52 * (1 - burstVal));
            }

            fireSphere.rotation.y = t * 0.28 + burstVal * 1.1;
            fireSphere.rotation.x = Math.sin(t * 0.4) * 0.18;

            // Animate rising embers boosted by heartbeat & burst
            const arr = emberGeo.attributes.position.array;
            const boost = 1 + beatEnvelope * 2.2 + burstVal * 6.5;
            for (let i = 0; i < emberCount; i++) {
                const i3 = i * 3;
                arr[i3] += emberVel[i3] * boost;
                arr[i3 + 1] += emberVel[i3 + 1] * boost;
                arr[i3 + 2] += emberVel[i3 + 2] * boost;

                const distSq = arr[i3] * arr[i3] + arr[i3 + 1] * arr[i3 + 1] + arr[i3 + 2] * arr[i3 + 2];
                if (distSq > 6.2 && burstVal === 0) {
                    const theta = Math.random() * Math.PI * 2;
                    const phi = Math.acos(2 * Math.random() - 1);
                    const r = 1.38 + Math.random() * 0.25;
                    arr[i3] = r * Math.sin(phi) * Math.cos(theta);
                    arr[i3 + 1] = r * Math.sin(phi) * Math.sin(theta);
                    arr[i3 + 2] = r * Math.cos(phi);
                }
            }
            emberGeo.attributes.position.needsUpdate = true;

            if (auraEl) {
                const s = 1 + beatEnvelope * 0.22 - compressVal * 0.18 + burstVal * 1.4;
                auraEl.style.transform = `scale(${s})`;
                if (burstVal > 0) auraEl.style.opacity = String(Math.max(0, 1 - burstVal));
            }
            countEl.style.transform = `scale(${1 + beatEnvelope * 0.06})`;

            orbRenderer.render(scene, camera);
            orbRaf = requestAnimationFrame(renderOrb);
        };
        orbRaf = requestAnimationFrame(renderOrb);

        onOrbResize = () => {
            if (!active || !orbRenderer) return;
            camera.aspect = window.innerWidth / window.innerHeight;
            camera.updateProjectionMatrix();
            orbRenderer.setSize(window.innerWidth, window.innerHeight);
        };
        window.addEventListener('resize', onOrbResize);
    }

    let transitionPhase = 'idle';
    let compressVal = 0;
    let burstVal = 0;

    function runCinematicTransition() {
        if (transitionPhase !== 'idle') return;
        clearInterval(beatTimer);
        preloader.classList.add('bursting');

        // Phase 1: Brief implosion (180ms)
        transitionPhase = 'compress';

        // Phase 2: Fiery burst + begin Auroral Cloud Breath right as "About Me" starts
        setTimeout(() => {
            transitionPhase = 'burst';
            portfolioBGM.ensurePlaying();
            document.getElementById('transition-portal')?.classList.add('burst');
            window.dispatchEvent(new CustomEvent('portfolio-hero-enter'));
        }, 180);

        // Phase 3: Dissolve preloader & reveal staggered editorial typography
        setTimeout(() => {
            preloader.classList.add('done');
            document.body.classList.add('loaded');
        }, 560);

        // Phase 4: Clean preloader GPU disposal (keep portfolioBGM playing continuously!)
        setTimeout(() => {
            active = false;
            cancelAnimationFrame(orbRaf);
            if (onOrbResize) window.removeEventListener('resize', onOrbResize);
            orbRenderer?.dispose();
        }, 1450);
    }

    // --- 1-100% Automatic Progress Timer (~3.4s seamless flow) ---
    const duration = 3400;
    const startTime = performance.now();

    function step(now) {
        if (transitionPhase !== 'idle' || !active) return;
        const raw = Math.min(1, (now - startTime) / duration);
        const eased = 1 - Math.pow(1 - raw, 1.85);
        const pct = Math.max(1, Math.min(100, Math.round(1 + eased * 99)));

        countEl.textContent = pct + '%';
        fillEl.style.width = pct + '%';

        if (raw < 1) {
            requestAnimationFrame(step);
        } else {
            setTimeout(runCinematicTransition, 180);
        }
    }

    requestAnimationFrame(step);
    registerCleanup(() => {
        active = false;
        clearInterval(beatTimer);
        cancelAnimationFrame(orbRaf);
        if (onOrbResize) window.removeEventListener('resize', onOrbResize);
        orbRenderer?.dispose();
    });
}

// ========== CUSTOM CURSOR ==========
function initCursor(signal) {
    const dot = document.getElementById('cursor-dot');
    const ring = document.getElementById('cursor-ring');
    if (!dot || !ring || window.innerWidth <= 768) return;

    let mx = -100, my = -100, rx = -100, ry = -100;
    let cursorRaf = 0;
    document.addEventListener('mousemove', e => {
        mx = e.clientX;
        my = e.clientY;
        dot.style.left = mx + 'px';
        dot.style.top = my + 'px';
    }, { passive: true, signal });

    (function loop() {
        if (signal.aborted) return;
        rx += (mx - rx) * 0.16;
        ry += (my - ry) * 0.16;
        ring.style.left = rx + 'px';
        ring.style.top = ry + 'px';
        cursorRaf = requestAnimationFrame(loop);
    })();

    document.querySelectorAll('a, button, .proj-holo-card, .qual-card').forEach(el => {
        el.addEventListener('mouseenter', () => {
            dot.classList.add('hover');
            ring.classList.add('hover');
        }, { signal });
        el.addEventListener('mouseleave', () => {
            dot.classList.remove('hover');
            ring.classList.remove('hover');
        }, { signal });
    });

    registerCleanup(() => cancelAnimationFrame(cursorRaf));
}

// ========== THREE.JS 3D CRYSTAL & PARTICLE ENGINE ==========
function initCrystalScene(signal) {
    if (typeof THREE === 'undefined') return;
    const canvas = document.getElementById('crystal-canvas');
    if (!canvas) return;

    const scene = new THREE.Scene();
    scene.fog = new THREE.FogExp2(0x020309, 0.035);

    const camera = new THREE.PerspectiveCamera(38, window.innerWidth / window.innerHeight, 0.1, 100);
    camera.position.set(0, 0, 11.2);

    const isSubpage = document.body.classList.contains('subpage');
    const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: !isSubpage });
    renderer.setSize(window.innerWidth, window.innerHeight);
    renderer.setPixelRatio(isSubpage ? 1 : Math.min(window.devicePixelRatio, 1.35));
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.3;

    // --- Procedural Textures ---
    function createMineralTexture() {
        const c = document.createElement('canvas');
        c.width = 512;
        c.height = 512;
        const ctx = c.getContext('2d');
        ctx.fillStyle = '#555';
        ctx.fillRect(0, 0, 512, 512);

        for (let i = 0; i < 120; i++) {
            ctx.strokeStyle = i % 2 === 0 ? 'rgba(255,255,255,0.22)' : 'rgba(20,20,40,0.28)';
            ctx.lineWidth = Math.random() * 1.8 + 0.3;
            ctx.beginPath();
            const x = Math.random() * 512;
            const y = Math.random() * 512;
            ctx.moveTo(x, y);
            ctx.lineTo(x + (Math.random() - 0.5) * 220, y + (Math.random() - 0.5) * 220);
            ctx.stroke();
        }
        for (let i = 0; i < 2400; i++) {
            const v = Math.floor(Math.random() * 170 + 40);
            ctx.fillStyle = `rgba(${v},${v},${v},0.25)`;
            ctx.fillRect(Math.random() * 512, Math.random() * 512, 2, 2);
        }
        const tex = new THREE.CanvasTexture(c);
        tex.wrapS = THREE.RepeatWrapping;
        tex.wrapT = THREE.RepeatWrapping;
        return tex;
    }

    function createGlowTexture(innerColor, midColor) {
        const c = document.createElement('canvas');
        c.width = 128;
        c.height = 128;
        const ctx = c.getContext('2d');
        const g = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
        g.addColorStop(0, innerColor);
        g.addColorStop(0.24, midColor);
        g.addColorStop(1, 'rgba(0, 0, 0, 0)');
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, 128, 128);
        return new THREE.CanvasTexture(c);
    }

    const mineralTex = createMineralTexture();

    // --- Custom GLSL Iridescent Reflective Crystal Shader ---
    const crystalUniforms = {
        uTime: { value: 0 },
        uLightDir: { value: new THREE.Vector3(0.65, 0.72, 0.55).normalize() },
        uRimDir: { value: new THREE.Vector3(-0.7, 0.35, 0.45).normalize() },
        uPulse: { value: 0 },
        uTex: { value: mineralTex }
    };

    const crystalVertexShader = /* glsl */ `
        attribute vec3 color;
        varying vec3 vNormal;
        varying vec3 vViewPos;
        varying vec3 vColor;
        varying vec2 vUv;
        varying vec3 vLocalPos;

        void main() {
            vColor = color;
            vUv = uv;
            vLocalPos = position;
            vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
            vViewPos = -mvPosition.xyz;
            vNormal = normalize(normalMatrix * normal);
            gl_Position = projectionMatrix * mvPosition;
        }
    `;

    const crystalFragmentShader = /* glsl */ `
        uniform float uTime;
        uniform vec3 uLightDir;
        uniform vec3 uRimDir;
        uniform float uPulse;
        uniform sampler2D uTex;

        varying vec3 vNormal;
        varying vec3 vViewPos;
        varying vec3 vColor;
        varying vec2 vUv;
        varying vec3 vLocalPos;

        void main() {
            vec3 N = normalize(vNormal);
            vec3 V = normalize(vViewPos);
            vec3 L = normalize(uLightDir);
            vec3 R_light = reflect(-L, N);
            vec3 L2 = normalize(uRimDir);

            // Mineral micro-detail from texture
            float texVal = texture2D(uTex, vUv * 1.4).r;
            N = normalize(N + vec3((texVal - 0.5) * 0.14, (texVal - 0.5) * 0.14, 0.0));

            // Fresnel for glossy crystal glass edge reflection
            float fresnel = pow(1.0 - max(dot(N, V), 0.0), 2.4);

            // Diffuse & directional wrap
            float diff1 = max(dot(N, L), 0.0);
            float diff2 = max(dot(N, L2), 0.0);

            // Sharp mirror specular streak + broad glossy sheen
            float specSharp = pow(max(dot(R_light, V), 0.0), 42.0);
            float specBroad = pow(max(dot(R_light, V), 0.0), 7.5);

            // Internal diagonal reflection band
            float band = smoothstep(-0.35, 0.65, sin(vLocalPos.y * 2.3 + vLocalPos.x * 1.6 + dot(N, V) * 2.5));

            // Curated palette: deep obsidian navy -> cobalt blue -> violet -> pinkish-white
            vec3 deepObsidian = vec3(0.02, 0.04, 0.14);
            vec3 cobaltBlue   = vec3(0.14, 0.36, 0.92);
            vec3 violetBlue   = vec3(0.36, 0.20, 0.78);
            vec3 warmRose     = vec3(0.86, 0.54, 0.68);
            vec3 pinkWhite    = vec3(1.00, 0.87, 0.94);

            // Base crystal color driven by vertex tint + directional light
            vec3 col = mix(deepObsidian, vColor, 0.65 + diff1 * 0.35);
            col = mix(col, cobaltBlue, diff2 * 0.55);
            col += warmRose * specBroad * 0.52 * (0.6 + band * 0.6);
            col += pinkWhite * (specSharp * 0.95 + fresnel * (0.68 + uPulse * 0.45));

            // Mineral sparkle along illuminated planes
            float sparkle = smoothstep(0.66, 0.92, texVal) * (diff1 + fresnel * 0.8);
            col += pinkWhite * sparkle * 0.38;

            // Subtle dark edge contrast
            col = mix(col, violetBlue, fresnel * 0.25);

            gl_FragColor = vec4(col, 1.0);
        }
    `;

    function makeCrystalMaterial() {
        return new THREE.ShaderMaterial({
            uniforms: crystalUniforms,
            vertexShader: crystalVertexShader,
            fragmentShader: crystalFragmentShader
        });
    }

    const heroShaderMat = makeCrystalMaterial();

    // --- Helper: Assign Per-Vertex Iridescent Colors to Any Geometry ---
    function applyIridescentColors(geo, mode) {
        const nonIdx = geo.index ? geo.toNonIndexed() : geo;
        const pos = nonIdx.attributes.position;
        const count = pos.count;
        const cols = new Float32Array(count * 3);

        nonIdx.computeVertexNormals();
        const norm = nonIdx.attributes.normal;

        for (let i = 0; i < count; i++) {
            const nx = norm.getX(i);
            const ny = norm.getY(i);
            const nz = norm.getZ(i);
            const px = pos.getX(i);
            const py = pos.getY(i);

            let r, g, b;
            if (mode === 'shard') {
                // Bright pinkish-white / blue mineral shard
                if (nx > 0.2 || ny > 0.4) {
                    r = 0.88; g = 0.72; b = 0.88;
                } else if (nx < -0.2) {
                    r = 0.24; g = 0.46; b = 0.95;
                } else {
                    r = 0.26; g = 0.24; b = 0.62;
                }
            } else {
                // Polyhedron / crystal mix
                if (ny > 0.35 && nx > 0.0) {
                    r = 0.94; g = 0.68; b = 0.80; // Pinkish-rose top-right
                } else if (nx < -0.15) {
                    r = 0.22; g = 0.50; b = 0.98; // Cobalt-sky blue left
                } else if (nz > 0.2 && py < 0.0) {
                    r = 0.22; g = 0.16; b = 0.56; // Deep violet
                } else {
                    r = 0.05; g = 0.08; b = 0.24; // Obsidian shadow
                }
            }
            cols[i * 3] = r;
            cols[i * 3 + 1] = g;
            cols[i * 3 + 2] = b;
        }
        nonIdx.setAttribute('color', new THREE.BufferAttribute(cols, 3));
        if (!nonIdx.attributes.uv) {
            const uvs = new Float32Array(count * 2);
            for (let i = 0; i < count; i += 3) {
                uvs[i * 2] = 0; uvs[i * 2 + 1] = 0;
                uvs[(i + 1) * 2] = 1; uvs[(i + 1) * 2 + 1] = 0.25;
                uvs[(i + 2) * 2] = 0.5; uvs[(i + 2) * 2 + 1] = 1;
            }
            nonIdx.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
        }
        return nonIdx;
    }

    // --- Custom Exact Central Hero Crystal Geometry (Matches Reference Silhouette) ---
    function createExactHeroCrystalGeo() {
        // Carefully tuned 9 vertices matching the exact planes & diagonal crease of the reference crystal
        const V = [
            [ 0.92,  1.65,  0.02],  // 0: Sharp top-right apex
            [-1.15, -0.18,  0.18],  // 1: Left wing point
            [ 0.18,  0.62,  0.72],  // 2: Central-upper bright ridge junction
            [ 0.95, -0.35,  0.32],  // 3: Mid-right outer bevel corner
            [ 0.94, -1.05,  0.18],  // 4: Lower-right vertical bevel corner
            [-0.58, -0.68,  0.55],  // 5: Left diagonal crease vertex
            [ 0.28, -1.28,  0.54],  // 6: Lower-center crease vertex
            [-0.22, -2.25, -0.04],  // 7: Bottom downward tip
            [-0.08,  0.15, -0.92]   // 8: Back spine vertex
        ];

        const C_BLUE_SKY   = [0.22, 0.56, 1.00];
        const C_BLUE_DEEP  = [0.06, 0.14, 0.48];
        const C_VIOLET     = [0.42, 0.22, 0.85];
        const C_ROSE_COPPER = [0.78, 0.46, 0.62];
        const C_PINK_WHITE = [1.00, 0.86, 0.94];

        const faces = [
            // Top-left sweeping electric-blue facet
            { idx: [0, 1, 2], cols: [C_PINK_WHITE, C_BLUE_SKY, C_BLUE_SKY] },
            // Center warm rose-copper reflective facet
            { idx: [2, 1, 5], cols: [C_ROSE_COPPER, C_VIOLET, C_BLUE_DEEP] },
            { idx: [2, 5, 6], cols: [C_ROSE_COPPER, C_VIOLET, C_ROSE_COPPER] },
            { idx: [2, 6, 3], cols: [C_ROSE_COPPER, C_PINK_WHITE, C_PINK_WHITE] },
            // Crisp vertical right bevel catching pinkish-white reflection
            { idx: [0, 2, 3], cols: [C_PINK_WHITE, C_PINK_WHITE, C_ROSE_COPPER] },
            { idx: [3, 6, 4], cols: [C_PINK_WHITE, C_ROSE_COPPER, C_BLUE_DEEP] },
            // Lower deep violet-indigo tapered facets
            { idx: [1, 7, 5], cols: [C_VIOLET, C_BLUE_DEEP, C_BLUE_DEEP] },
            { idx: [5, 7, 6], cols: [C_BLUE_DEEP, C_BLUE_DEEP, C_VIOLET] },
            { idx: [6, 7, 4], cols: [C_ROSE_COPPER, C_BLUE_DEEP, C_BLUE_DEEP] },
            // Back faces (clean closure when rotated)
            { idx: [0, 8, 1], cols: [C_PINK_WHITE, C_BLUE_DEEP, C_BLUE_SKY] },
            { idx: [0, 3, 8], cols: [C_PINK_WHITE, C_ROSE_COPPER, C_BLUE_DEEP] },
            { idx: [3, 4, 8], cols: [C_ROSE_COPPER, C_BLUE_DEEP, C_BLUE_DEEP] },
            { idx: [1, 8, 7], cols: [C_VIOLET, C_BLUE_DEEP, C_BLUE_DEEP] },
            { idx: [4, 7, 8], cols: [C_BLUE_DEEP, C_BLUE_DEEP, C_BLUE_DEEP] }
        ];

        const positions = [];
        const colors = [];
        const uvs = [];
        faces.forEach(f => {
            f.idx.forEach((vi, k) => {
                positions.push(V[vi][0], V[vi][1], V[vi][2]);
                colors.push(f.cols[k][0], f.cols[k][1], f.cols[k][2]);
            });
            uvs.push(0, 0, 1, 0.25, 0.5, 1);
        });

        const geo = new THREE.BufferGeometry();
        geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
        geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
        geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
        geo.computeVertexNormals();
        return geo;
    }

    // Dark Obsidian Rock Material (Standard lit, rough mineral surface)
    scene.add(new THREE.AmbientLight(0x16244f, 1.2));
    const rockKeyLight = new THREE.DirectionalLight(0xfbcfe8, 2.2);
    rockKeyLight.position.set(5, 6, 4);
    scene.add(rockKeyLight);
    const rockBlueLight = new THREE.PointLight(0x3b82f6, 3.5, 18);
    rockBlueLight.position.set(-3, -2, 3);
    scene.add(rockBlueLight);

    const obsidianRockMat = new THREE.MeshStandardMaterial({
        color: 0x0b1024,
        emissive: 0x030512,
        metalness: 0.22,
        roughness: 0.84,
        bumpMap: mineralTex,
        bumpScale: 0.08,
        flatShading: true
    });

    function createRock(radius, seed) {
        const geo = new THREE.IcosahedronGeometry(radius, 1);
        const pos = geo.attributes.position;
        for (let i = 0; i < pos.count; i++) {
            const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
            const f = 0.68 + 0.38 * Math.abs(Math.sin(x * 4.1 + y * 3.3 + seed));
            pos.setXYZ(i, x * f, y * f * 0.84, z * f);
        }
        geo.computeVertexNormals();
        return new THREE.Mesh(geo, obsidianRockMat);
    }

    // --- Assemble Exact Scene Cluster ---
    const cluster = new THREE.Group();
    cluster.position.set(0.32, -0.05, 0);
    scene.add(cluster);

    const floatItems = [];

    // 1. Main Central Sculpted Crystal (Custom 9-vertex asymmetric prism)
    const heroMesh = new THREE.Mesh(createExactHeroCrystalGeo(), heroShaderMat);
    heroMesh.position.set(0.05, -0.25, 0.35);
    cluster.add(heroMesh);
    floatItems.push({ obj: heroMesh, baseY: -0.25, speed: 0.55, amp: 0.09, rotSpeed: 0.065 });

    // 2. Upper-Center Chunky Gem Polyhedron (behind main crystal top-left)
    const upperGeo = applyIridescentColors(new THREE.DodecahedronGeometry(1.02, 0), 'poly');
    const upperGem = new THREE.Mesh(upperGeo, heroShaderMat);
    upperGem.position.set(-0.38, 1.55, -1.25);
    upperGem.rotation.set(0.35, 0.65, 0.2);
    cluster.add(upperGem);
    floatItems.push({ obj: upperGem, baseY: 1.55, speed: 0.45, amp: 0.11, rotSpeed: -0.055 });

    // 3. Top-Right Razor Glass Blade (tall narrow triangle)
    const bladeGeo = applyIridescentColors(new THREE.ConeGeometry(0.46, 2.05, 3), 'shard');
    const bladeMesh = new THREE.Mesh(bladeGeo, heroShaderMat);
    bladeMesh.scale.set(0.68, 1.0, 0.32);
    bladeMesh.position.set(1.42, 1.85, -0.55);
    bladeMesh.rotation.set(0.18, 0.45, 0.15);
    cluster.add(bladeMesh);
    floatItems.push({ obj: bladeMesh, baseY: 1.85, speed: 0.72, amp: 0.12, rotSpeed: 0.095 });

    // 4. Small Luminous Focal Diamond (next to upper-right ridge)
    const glintGeo = applyIridescentColors(new THREE.OctahedronGeometry(0.22, 0), 'shard');
    glintGeo.scale(0.85, 1.55, 0.75);
    const glintMesh = new THREE.Mesh(glintGeo, heroShaderMat);
    glintMesh.position.set(1.38, 0.55, 0.85);
    glintMesh.rotation.set(0.4, 0.3, -0.45);
    cluster.add(glintMesh);
    floatItems.push({ obj: glintMesh, baseY: 0.55, speed: 1.0, amp: 0.1, rotSpeed: 0.22 });

    // 5. Right-Edge Tilted Crystal Wedge
    const wedgeGeo = applyIridescentColors(new THREE.OctahedronGeometry(0.95, 0), 'shard');
    wedgeGeo.scale(1.18, 0.62, 0.65);
    const wedgeMesh = new THREE.Mesh(wedgeGeo, heroShaderMat);
    wedgeMesh.position.set(3.4, -0.35, -0.45);
    wedgeMesh.rotation.set(0.28, -0.52, -0.35);
    cluster.add(wedgeMesh);
    floatItems.push({ obj: wedgeMesh, baseY: -0.35, speed: 0.5, amp: 0.11, rotSpeed: 0.07 });

    // 6. Lower-Right Needle Spire
    const needleGeo = applyIridescentColors(new THREE.ConeGeometry(0.24, 1.5, 4), 'shard');
    const needleMesh = new THREE.Mesh(needleGeo, heroShaderMat);
    needleMesh.position.set(1.65, -1.35, 0.15);
    needleMesh.rotation.set(0.22, 0.4, -0.25);
    cluster.add(needleMesh);
    floatItems.push({ obj: needleMesh, baseY: -1.35, speed: 0.68, amp: 0.1, rotSpeed: -0.09 });

    // 7. Lower-Left Tilted Dark-Blue Cube Monolith
    const cubeGeo = applyIridescentColors(new THREE.BoxGeometry(1.12, 1.12, 1.12), 'poly');
    const leftCube = new THREE.Mesh(cubeGeo, heroShaderMat);
    leftCube.position.set(-1.82, -1.45, 0.75);
    leftCube.rotation.set(0.45, 0.65, -0.22);
    cluster.add(leftCube);
    floatItems.push({ obj: leftCube, baseY: -1.45, speed: 0.4, amp: 0.08, rotSpeed: 0.045 });

    // 8. Small Left-Center Floating Fragment (near hero CTA arrow)
    const smallLeftGeo = applyIridescentColors(new THREE.OctahedronGeometry(0.26, 0), 'poly');
    smallLeftGeo.scale(1.25, 0.7, 0.7);
    const smallLeft = new THREE.Mesh(smallLeftGeo, heroShaderMat);
    smallLeft.position.set(-1.75, -0.25, -0.15);
    smallLeft.rotation.set(0.3, 0.7, 0.55);
    cluster.add(smallLeft);
    floatItems.push({ obj: smallLeft, baseY: -0.25, speed: 0.85, amp: 0.1, rotSpeed: -0.08 });

    // 9. Dark Obsidian Rocks (upper-right background + foreground bottom corners)
    const rockSpecs = [
        { r: 0.62, x:  2.75, y:  1.15, z: -2.25, seed: 5.5 },
        { r: 0.46, x:  2.35, y:  2.55, z: -2.55, seed: 6.7 },
        { r: 0.40, x:  3.45, y:  2.75, z: -2.75, seed: 7.4 },
        { r: 1.25, x: -3.55, y: -2.45, z:  2.75, seed: 1.2 },
        { r: 0.92, x: -2.10, y: -2.58, z:  2.35, seed: 2.8 },
        { r: 1.10, x:  3.25, y: -2.55, z:  2.55, seed: 4.1 }
    ];
    rockSpecs.forEach((spec, idx) => {
        const rock = createRock(spec.r, spec.seed);
        rock.position.set(spec.x, spec.y, spec.z);
        cluster.add(rock);
        floatItems.push({
            obj: rock,
            baseY: spec.y,
            speed: 0.3 + idx * 0.05,
            amp: 0.06,
            rotSpeed: (idx % 2 === 0 ? 1 : -1) * 0.02
        });
    });

    // --- Soft Blurred Foreground Depth Mist & Focal Lens Flare ---
    const mainAura = new THREE.Sprite(new THREE.SpriteMaterial({
        map: createGlowTexture('rgba(255, 224, 242, 0.45)', 'rgba(37, 99, 235, 0.32)'),
        transparent: true,
        opacity: 0.82,
        blending: THREE.AdditiveBlending,
        depthWrite: false
    }));
    mainAura.position.set(0.45, 0.2, -1.4);
    mainAura.scale.set(7.2, 7.2, 1);
    cluster.add(mainAura);

    const glintFlare = new THREE.Sprite(new THREE.SpriteMaterial({
        map: createGlowTexture('rgba(255, 242, 249, 0.98)', 'rgba(244, 172, 222, 0.55)'),
        transparent: true,
        opacity: 0.95,
        blending: THREE.AdditiveBlending,
        depthWrite: false
    }));
    glintFlare.position.set(1.38, 0.55, 0.9);
    glintFlare.scale.set(1.45, 1.45, 1);
    cluster.add(glintFlare);

    // --- Sparkling Particles Around the Crystals (Tuned for low GPU/CPU overhead) ---
    const dustCount = isSubpage ? 240 : 620;
    const dustGeo = new THREE.BufferGeometry();
    const dustPos = new Float32Array(dustCount * 3);
    const dustCol = new Float32Array(dustCount * 3);

    for (let i = 0; i < dustCount; i++) {
        const i3 = i * 3;
        const t = Math.random();
        let x, y, z;
        if (t < 0.72) {
            // Concentrated swirl around right-side facets & focal diamond
            const angle = Math.random() * Math.PI * 2;
            const radius = 0.55 + Math.pow(Math.random(), 0.72) * 3.1;
            x = 1.12 + Math.cos(angle) * radius * 0.85 + (Math.random() - 0.5) * 0.8;
            y = -0.35 + Math.sin(angle) * radius * 0.8 + (Math.random() - 0.5) * 1.3;
            z = (Math.random() - 0.5) * 3.2 + 0.1;
        } else {
            // Diagonal ambient beam particles
            const along = (Math.random() - 0.5) * 13;
            const spread = (Math.random() - 0.5) * 6.5;
            x = along * 0.55 + spread * 0.65 + 0.5;
            y = along * 0.65 - spread * 0.45;
            z = (Math.random() - 0.5) * 7 - 0.5;
        }
        dustPos[i3] = x;
        dustPos[i3 + 1] = y;
        dustPos[i3 + 2] = z;

        const rChoice = Math.random();
        if (rChoice < 0.55) {
            dustCol[i3] = 1.0; dustCol[i3 + 1] = 0.84; dustCol[i3 + 2] = 0.92;
        } else if (rChoice < 0.82) {
            dustCol[i3] = 1.0; dustCol[i3 + 1] = 0.72; dustCol[i3 + 2] = 0.76;
        } else {
            dustCol[i3] = 0.58; dustCol[i3 + 1] = 0.82; dustCol[i3 + 2] = 1.0;
        }
    }
    dustGeo.setAttribute('position', new THREE.BufferAttribute(dustPos, 3));
    dustGeo.setAttribute('color', new THREE.BufferAttribute(dustCol, 3));

    const dustMat = new THREE.PointsMaterial({
        size: 0.068,
        map: createGlowTexture('rgba(255, 240, 248, 1)', 'rgba(244, 180, 224, 0.52)'),
        vertexColors: true,
        transparent: true,
        opacity: 0.95,
        blending: THREE.AdditiveBlending,
        depthWrite: false
    });
    const dustPoints = new THREE.Points(dustGeo, dustMat);
    cluster.add(dustPoints);

    // --- Soft Out-of-Focus Bokeh Motes ---
    const bokehCount = isSubpage ? 35 : 70;
    const bokehGeo = new THREE.BufferGeometry();
    const bokehPos = new Float32Array(bokehCount * 3);
    const bokehCol = new Float32Array(bokehCount * 3);
    for (let i = 0; i < bokehCount; i++) {
        const i3 = i * 3;
        bokehPos[i3] = (Math.random() - 0.5) * 11 + 0.4;
        bokehPos[i3 + 1] = (Math.random() - 0.5) * 7;
        bokehPos[i3 + 2] = (Math.random() - 0.5) * 5.5;
        bokehCol[i3] = 1.0; bokehCol[i3 + 1] = 0.82; bokehCol[i3 + 2] = 0.93;
    }
    bokehGeo.setAttribute('position', new THREE.BufferAttribute(bokehPos, 3));
    bokehGeo.setAttribute('color', new THREE.BufferAttribute(bokehCol, 3));
    const bokehMat = new THREE.PointsMaterial({
        size: 0.16,
        map: createGlowTexture('rgba(255, 232, 245, 0.85)', 'rgba(147, 197, 253, 0.25)'),
        vertexColors: true,
        transparent: true,
        opacity: 0.52,
        blending: THREE.AdditiveBlending,
        depthWrite: false
    });
    const bokehPoints = new THREE.Points(bokehGeo, bokehMat);
    cluster.add(bokehPoints);

    // --- Mouse Parallax, Drag-to-Orbit, Click Pulse & Cinematic Camera Dolly-In ---
    let targetMouseX = 0, targetMouseY = 0;
    let dragActive = false;
    let dragStartX = 0, dragStartY = 0;
    let rotOffsetY = 0, rotOffsetX = 0;
    let pulseEnergy = 0;
    let camZ = 16.4;
    let targetCamZ = 16.4;

    window.addEventListener('portfolio-hero-enter', () => {
        targetCamZ = 11.2;
        rotOffsetY = -0.52;
        rotOffsetX = 0.1;
        pulseEnergy = 1.0;
    });

    if (document.body.classList.contains('subpage')) {
        camZ = 11.8;
        targetCamZ = 11.8;
    }

    document.addEventListener('mousemove', e => {
        targetMouseX = (e.clientX / window.innerWidth - 0.5) * 2;
        targetMouseY = (e.clientY / window.innerHeight - 0.5) * 2;

        if (dragActive) {
            const dx = e.clientX - dragStartX;
            const dy = e.clientY - dragStartY;
            dragStartX = e.clientX;
            dragStartY = e.clientY;
            rotOffsetY += dx * 0.005;
            rotOffsetX += dy * 0.0035;
        }
    }, { passive: true });

    canvas.addEventListener('pointerdown', e => {
        dragActive = true;
        dragStartX = e.clientX;
        dragStartY = e.clientY;
    }, { passive: true });
    window.addEventListener('pointerup', () => {
        dragActive = false;
    }, { passive: true });
    canvas.addEventListener('click', () => {
        pulseEnergy = 1.0;
    });

    // Pause background WebGL while zoomed modal is open or scrolling is active
    let modalPaused = false;
    let scrollBusy = false;
    let scrollTimer = 0;
    let crystalRaf = 0;
    window.addEventListener('portfolio-modal-state', e => {
        modalPaused = Boolean(e.detail);
    }, { signal });
    window.addEventListener('scroll', () => {
        scrollBusy = true;
        clearTimeout(scrollTimer);
        scrollTimer = setTimeout(() => { scrollBusy = false; }, 140);
    }, { passive: true, signal });

    // --- Render Loop (Pauses on Modal/Hidden/Scroll + 30fps cap on subpages) ---
    const clock = new THREE.Clock();
    let lastRender = 0;
    (function animate(now = 0) {
        if (signal.aborted) return;
        crystalRaf = requestAnimationFrame(animate);
        if (document.hidden || modalPaused || scrollBusy) return;
        if (isSubpage && now - lastRender < 32) return;
        lastRender = now;

        const t = clock.getElapsedTime();

        if (!dragActive) {
            rotOffsetY *= 0.965;
            rotOffsetX *= 0.965;
        }

        camZ += (targetCamZ - camZ) * 0.045;
        camera.position.z = camZ;
        camera.position.x += (targetMouseX * 0.42 - camera.position.x) * 0.04;
        camera.position.y += (-targetMouseY * 0.25 - camera.position.y) * 0.04;
        camera.lookAt(0, 0, 0);

        // Update shader light direction interactively with cursor
        crystalUniforms.uTime.value = t;
        crystalUniforms.uLightDir.value.set(
            0.65 + targetMouseX * 0.4,
            0.72 - targetMouseY * 0.35,
            0.55
        ).normalize();
        crystalUniforms.uPulse.value = pulseEnergy;
        pulseEnergy *= 0.92;

        glintFlare.position.y = 0.55 + Math.sin(t * 1.0) * 0.1;

        cluster.rotation.y = rotOffsetY + targetMouseX * 0.08;
        cluster.rotation.x = rotOffsetX + targetMouseY * 0.04;

        floatItems.forEach(item => {
            item.obj.position.y = item.baseY + Math.sin(t * item.speed) * item.amp;
            item.obj.rotation.y += item.rotSpeed * 0.065;
            item.obj.rotation.x += Math.sin(t * item.speed * 0.7) * item.rotSpeed * 0.012;
        });

        dustPoints.rotation.y = t * 0.025;
        dustPoints.position.y = Math.sin(t * 0.55) * 0.12;
        bokehPoints.rotation.y = -t * 0.015;

        renderer.render(scene, camera);
    })();

    const handleResize = () => {
        camera.aspect = window.innerWidth / window.innerHeight;
        camera.updateProjectionMatrix();
        renderer.setSize(window.innerWidth, window.innerHeight);
        cluster.position.x = window.innerWidth < 768 ? -0.25 : 0.32;
    };
    window.addEventListener('resize', handleResize, { signal });
    handleResize();

    registerCleanup(() => {
        cancelAnimationFrame(crystalRaf);
        clearTimeout(scrollTimer);
        renderer.dispose();
    });
}

// ========== NAVIGATION, MOBILE DRAWER & SUBPAGE INTERACTIONS ==========
function initSubpageUI(signal) {
    const menuToggle = document.getElementById('menu-toggle');
    const mobileDrawer = document.getElementById('mobile-drawer');

    menuToggle?.addEventListener('click', () => {
        const isOpen = mobileDrawer?.classList.toggle('open');
        mobileDrawer?.setAttribute('aria-hidden', String(!isOpen));
    }, { signal });

    document.querySelectorAll('.drawer-link').forEach(link => {
        link.addEventListener('click', () => {
            mobileDrawer?.classList.remove('open');
            mobileDrawer?.setAttribute('aria-hidden', 'true');
        }, { signal });
    });

    // Skills filter tabs (skills.html)
    const skillTabs = document.querySelectorAll('#skill-tabs .sub-pill');
    const skillCards = document.querySelectorAll('.sub-skill-card');
    if (skillTabs.length) {
        skillTabs.forEach(tab => {
            tab.addEventListener('click', () => {
                skillTabs.forEach(t => t.classList.remove('active'));
                tab.classList.add('active');
                const cat = tab.dataset.cat;
                skillCards.forEach(card => {
                    card.style.display = (cat === 'all' || card.dataset.cat === cat) ? '' : 'none';
                });
            }, { signal });
        });
    }

    // Device-aware Gmail target: Desktop -> Gmail Compose webpage, Mobile -> mailto app
    const gmailLink = document.querySelector('.sc-gmail');
    if (gmailLink) {
        const isMobileDevice = /Android|iPhone|iPad|iPod|Mobi/i.test(navigator.userAgent);
        if (isMobileDevice) {
            gmailLink.setAttribute('href', 'mailto:sandirisaiteja42007@gmail.com');
            gmailLink.removeAttribute('target');
            gmailLink.removeAttribute('rel');
        } else {
            gmailLink.setAttribute('href', 'https://mail.google.com/mail/?view=cm&fs=1&to=sandirisaiteja42007@gmail.com');
            gmailLink.setAttribute('target', '_blank');
            gmailLink.setAttribute('rel', 'noopener');
        }
    }

    // Contact form delivery via Web3Forms (contact.html)
    const WEB3FORMS_ACCESS_KEY = '1f219b69-eb23-48eb-9114-02b00135c590';
    document.getElementById('sub-contact-form')?.addEventListener('submit', async e => {
        e.preventDefault();
        const form = e.target;
        const btn = document.getElementById('sub-send-btn');
        const statusEl = document.getElementById('sub-form-status');
        if (!btn) return;

        const setStatus = (msg, cls) => {
            if (!statusEl) return;
            statusEl.textContent = msg;
            statusEl.className = `contact-form-status${cls ? ' ' + cls : ''}`;
        };

        if (WEB3FORMS_ACCESS_KEY.startsWith('YOUR_')) {
            setStatus('Add your Web3Forms Access Key in script.js to activate direct email delivery.', 'err');
            return;
        }

        const nameVal = document.getElementById('sc-name')?.value.trim() || '';
        const emailVal = document.getElementById('sc-email')?.value.trim() || '';
        const msgVal = document.getElementById('sc-msg')?.value.trim() || '';
        const orig = btn.textContent;

        btn.disabled = true;
        btn.textContent = 'SENDING...';
        setStatus('', '');

        try {
            const res = await fetch('https://api.web3forms.com/submit', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'Accept': 'application/json'
                },
                body: JSON.stringify({
                    access_key: WEB3FORMS_ACCESS_KEY,
                    subject: `Portfolio Message from ${nameVal || 'Visitor'}`,
                    from_name: 'Sandiri Saiteja Portfolio',
                    name: nameVal,
                    email: emailVal,
                    message: msgVal,
                    botcheck: form.querySelector('[name="botcheck"]')?.checked || false
                })
            });
            const data = await res.json();
            if (res.ok && data.success) {
                btn.textContent = 'MESSAGE SENT ✓';
                setStatus('Your message was delivered directly to Saiteja\'s Gmail.', 'ok');
                form.reset();
            } else {
                btn.textContent = orig;
                setStatus(data.message || 'Could not send right now. Please try Gmail directly.', 'err');
            }
        } catch {
            btn.textContent = orig;
            setStatus('Network error. Please use the Gmail button to message directly.', 'err');
        } finally {
            setTimeout(() => {
                btn.disabled = false;
                btn.textContent = orig;
            }, 2600);
        }
    }, { signal });

    // Unavailable social links popup (contact.html)
    const unavailModal = document.getElementById('unavailable-modal');
    const unavailLabel = document.getElementById('unavail-platform');
    const unavailClose = document.getElementById('unavail-close');
    const unavailOk = document.getElementById('unavail-ok');
    if (unavailModal) {
        const openUnavail = platform => {
            if (unavailLabel) unavailLabel.textContent = (platform || 'PLATFORM').toUpperCase();
            unavailModal.classList.add('open');
            unavailModal.setAttribute('aria-hidden', 'false');
            window.dispatchEvent(new CustomEvent('portfolio-modal-state', { detail: true }));
        };
        const closeUnavail = () => {
            unavailModal.classList.remove('open');
            unavailModal.setAttribute('aria-hidden', 'true');
            window.dispatchEvent(new CustomEvent('portfolio-modal-state', { detail: false }));
        };

        document.querySelectorAll('[data-unavailable]').forEach(el => {
            el.addEventListener('click', () => openUnavail(el.dataset.unavailable), { signal });
        });
        unavailClose?.addEventListener('click', closeUnavail, { signal });
        unavailOk?.addEventListener('click', closeUnavail, { signal });
        unavailModal.addEventListener('click', e => {
            if (e.target === unavailModal) closeUnavail();
        }, { signal });
        document.addEventListener('keydown', e => {
            if (e.key === 'Escape' && unavailModal.classList.contains('open')) closeUnavail();
        }, { signal });
    }
}

// ========== PERSISTENT BOTTOM-LEFT MUTE/UNMUTE BUTTON SYNC ==========
function initSoundToggle(signal) {
    const btn = document.getElementById('sound-toggle');
    if (!btn) return;
    const labelEl = btn.querySelector('.sound-label');

    const applyState = st => {
        const enabled = Boolean(st && !st.muted);
        btn.classList.toggle('active', enabled);
        btn.setAttribute('aria-pressed', String(enabled));
        btn.title = enabled ? 'Mute Background Music' : 'Unmute Background Music';
        if (labelEl) {
            labelEl.textContent = enabled ? 'Mute music' : 'Unmute music';
        }
    };

    const unsub = portfolioBGM.subscribe(applyState);

    btn.addEventListener('click', e => {
        e.stopPropagation();
        portfolioBGM.toggleMute();
    }, { signal });

    registerCleanup(() => {
        unsub();
    });
}

// ========== PORTRAIT LIGHTBOX ==========
function initPortraitModal(signal) {
    const btn = document.getElementById('portrait-btn');
    const modal = document.getElementById('portrait-modal');
    const closeBtn = document.getElementById('portrait-close');
    if (!btn || !modal) return;

    const openModal = () => {
        modal.classList.add('open');
        modal.setAttribute('aria-hidden', 'false');
        window.dispatchEvent(new CustomEvent('portfolio-modal-state', { detail: true }));
    };
    const closeModal = () => {
        modal.classList.remove('open');
        modal.setAttribute('aria-hidden', 'true');
        window.dispatchEvent(new CustomEvent('portfolio-modal-state', { detail: false }));
    };

    btn.addEventListener('click', openModal, { signal });
    closeBtn?.addEventListener('click', closeModal, { signal });
    modal.addEventListener('click', e => {
        if (e.target === modal) closeModal();
    }, { signal });
    document.addEventListener('keydown', e => {
        if (e.key === 'Escape' && modal.classList.contains('open')) closeModal();
    }, { signal });
}

// Shared radial glow dot sprite texture for Three.js point scenes
function createGlowSpriteTexture() {
    const c = document.createElement('canvas');
    c.width = 64; c.height = 64;
    const ctx = c.getContext('2d');
    const g = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
    g.addColorStop(0, 'rgba(255,255,255,1)');
    g.addColorStop(0.3, 'rgba(125,211,252,0.6)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 64, 64);
    return new THREE.CanvasTexture(c);
}

// ========== ACHIEVEMENTS PAGE: TRANSITION + 3D NEURAL/ORBITAL CANVAS + ROTATING CARDS + POPUP ==========
function initAchievementsGallery(signal) {
    const bgCanvas = document.getElementById('ach-bg-canvas');
    const ringEl = document.getElementById('ach-orbit-ring');
    const viewportEl = document.getElementById('ach-orbit-viewport');
    const transEl = document.getElementById('ach-transition');
    if (!ringEl || !viewportEl) return;

    // 1. Page-Open Cinematic Transition
    if (transEl) {
        setTimeout(() => transEl.classList.add('done'), 820);
    }

    // 2. Three.js Neural Constellation (Image 1) + Spiral Orbital Particle Trails (Image 2)
    if (bgCanvas && typeof THREE !== 'undefined') {
        const scene = new THREE.Scene();
        const camera = new THREE.PerspectiveCamera(50, window.innerWidth / window.innerHeight, 0.1, 100);
        camera.position.set(0, 0.5, 9.5);

        const renderer = new THREE.WebGLRenderer({ canvas: bgCanvas, alpha: true, antialias: false });
        renderer.setSize(window.innerWidth, window.innerHeight);
        renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.35));

        const dotTex = createGlowSpriteTexture();

        // Orbital spiral particle trails (Image 2)
        const trailCount = 700;
        const trailGeo = new THREE.BufferGeometry();
        const trailPos = new Float32Array(trailCount * 3);
        const trailCol = new Float32Array(trailCount * 3);
        for (let i = 0; i < trailCount; i++) {
            const i3 = i * 3;
            const angle = Math.random() * Math.PI * 2;
            const band = 2.6 + (Math.random() - 0.5) * 2.4;
            trailPos[i3] = Math.cos(angle) * band;
            trailPos[i3 + 1] = (Math.random() - 0.5) * 0.75 + Math.sin(angle * 2) * 0.15;
            trailPos[i3 + 2] = Math.sin(angle) * band;

            const isCyan = Math.random() > 0.45;
            if (isCyan) {
                trailCol[i3] = 0.22; trailCol[i3 + 1] = 0.82; trailCol[i3 + 2] = 1.0;
            } else {
                trailCol[i3] = 0.92; trailCol[i3 + 1] = 0.35; trailCol[i3 + 2] = 0.96;
            }
        }
        trailGeo.setAttribute('position', new THREE.BufferAttribute(trailPos, 3));
        trailGeo.setAttribute('color', new THREE.BufferAttribute(trailCol, 3));
        const trails = new THREE.Points(trailGeo, new THREE.PointsMaterial({
            size: 0.095,
            map: dotTex,
            vertexColors: true,
            transparent: true,
            opacity: 0.85,
            blending: THREE.AdditiveBlending,
            depthWrite: false
        }));
        trails.rotation.x = 0.25;
        trails.rotation.z = -0.08;
        scene.add(trails);

        // Neural network nodes + constellation lines (Image 1)
        const nodeCount = 34;
        const nodePts = [];
        const nodePos = new Float32Array(nodeCount * 3);
        const nodeCol = new Float32Array(nodeCount * 3);
        for (let i = 0; i < nodeCount; i++) {
            const x = (Math.random() - 0.5) * 14;
            const y = (Math.random() - 0.5) * 7.5;
            const z = (Math.random() - 0.5) * 4 - 2.2;
            nodePts.push(new THREE.Vector3(x, y, z));
            nodePos[i * 3] = x; nodePos[i * 3 + 1] = y; nodePos[i * 3 + 2] = z;
            const c = i % 2 === 0;
            nodeCol[i * 3] = c ? 0.15 : 0.78;
            nodeCol[i * 3 + 1] = c ? 0.85 : 0.32;
            nodeCol[i * 3 + 2] = 1.0;
        }
        const nGeo = new THREE.BufferGeometry();
        nGeo.setAttribute('position', new THREE.BufferAttribute(nodePos, 3));
        nGeo.setAttribute('color', new THREE.BufferAttribute(nodeCol, 3));
        scene.add(new THREE.Points(nGeo, new THREE.PointsMaterial({
            size: 0.22, map: dotTex, vertexColors: true, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false
        })));

        const lineCoords = [];
        for (let i = 0; i < nodeCount; i++) {
            for (let j = i + 1; j < nodeCount; j++) {
                if (nodePts[i].distanceTo(nodePts[j]) < 3.4) {
                    lineCoords.push(
                        nodePts[i].x, nodePts[i].y, nodePts[i].z,
                        nodePts[j].x, nodePts[j].y, nodePts[j].z
                    );
                }
            }
        }
        const lGeo = new THREE.BufferGeometry();
        lGeo.setAttribute('position', new THREE.Float32BufferAttribute(lineCoords, 3));
        scene.add(new THREE.LineSegments(lGeo, new THREE.LineBasicMaterial({
            color: 0x38bdf8, transparent: true, opacity: 0.22, blending: THREE.AdditiveBlending
        })));

        let mx = 0, my = 0;
        document.addEventListener('mousemove', e => {
            mx = (e.clientX / window.innerWidth - 0.5) * 2;
            my = (e.clientY / window.innerHeight - 0.5) * 2;
        }, { passive: true, signal });

        let achModalPaused = false;
        let achScrollBusy = false;
        let achScrollTimer = 0;
        window.addEventListener('portfolio-modal-state', e => {
            achModalPaused = Boolean(e.detail);
        }, { signal });
        window.addEventListener('scroll', () => {
            achScrollBusy = true;
            clearTimeout(achScrollTimer);
            achScrollTimer = setTimeout(() => { achScrollBusy = false; }, 140);
        }, { passive: true, signal });

        const clock = new THREE.Clock();
        let bgRaf = 0;
        (function loopBg() {
            if (signal.aborted) return;
            bgRaf = requestAnimationFrame(loopBg);
            if (document.hidden || achModalPaused || achScrollBusy) return;
            const t = clock.getElapsedTime();
            trails.rotation.y = t * 0.16;
            camera.position.x += (mx * 0.45 - camera.position.x) * 0.04;
            camera.position.y += (0.5 - my * 0.3 - camera.position.y) * 0.04;
            camera.lookAt(0, 0, 0);
            renderer.render(scene, camera);
        })();

        window.addEventListener('resize', () => {
            camera.aspect = window.innerWidth / window.innerHeight;
            camera.updateProjectionMatrix();
            renderer.setSize(window.innerWidth, window.innerHeight);
        }, { signal });

        registerCleanup(() => {
            cancelAnimationFrame(bgRaf);
            clearTimeout(achScrollTimer);
            renderer.dispose();
        });
    }

    // 3. Real Hackathon & Codeathon Achievements Data
    const ACHIEVEMENTS_DATA = [
        {
            code: 'CERT 01',
            header: 'SIH 2026 · TECHNOVANZA',
            theme: 'cyan',
            category: 'NATIONAL HACKATHON QUALIFIER',
            title: 'Smart India Hackathon — Technovanza 6.0',
            subtitle: 'Technovanza 6.0 · CMR Technical Campus · 12th May 2026',
            statL: 'SIH26106',
            statR: 'HEXA VISION',
            desc: 'Represented Team HEXA VISION at Technovanza 6.0, the official Internal Hackathon for Smart India Hackathon (SIH) 2026 under problem statement SIH26106.',
            metrics: [
                { k: 'PROBLEM ID', v: 'SIH26106' },
                { k: 'TEAM NAME', v: 'HEXA VISION' },
                { k: 'CERTIFICATE ID', v: 'TV6-SIH26-0425' }
            ],
            points: [
                'Engineered and pitched an intelligent cybersecurity & AI/ML solution under problem statement SIH26106',
                'Awarded Certificate of Participation organized by the Institution\'s Innovation Council (IIC) at CMR Technical Campus, Hyderabad',
                'Endorsed by Head – IIC & Convenor Dr. A. Mahendar and Director Dr. A. Raji Reddy'
            ],
            tags: ['SIH 2026', 'Technovanza 6.0', 'Hexa Vision', 'Cybersecurity', 'CMR Technical Campus'],
            image: 'assets/cert-sih.png',
            file: 'assets/cert-sih.pdf'
        },
        {
            code: 'CERT 02',
            header: 'ADOBE HACKATHON',
            theme: 'violet',
            category: 'NATIONAL UNIVERSITY HACKATHON',
            title: 'Adobe University Hackathon',
            subtitle: 'Adobe × Unstop · 9th August 2026',
            statL: 'ADOBE × UNSTOP',
            statR: '09 AUG 2026',
            desc: 'Participated in the Adobe University Hackathon hosted on Unstop, competing in high-speed problem solving, ideation, and rapid software prototyping alongside student innovators nationwide.',
            metrics: [
                { k: 'ORGANIZER', v: 'Adobe × Unstop' },
                { k: 'DATE', v: '9th August 2026' },
                { k: 'CREDENTIAL', v: 'Verified Participant' }
            ],
            points: [
                'Represented CMR Technical Campus in a premier industry-backed university engineering challenge',
                'Practiced structured problem decomposition, solution architecture, and rapid product delivery under time constraints',
                'Strengthened collaborative engineering workflows across emerging web and intelligent application concepts'
            ],
            tags: ['Adobe', 'Unstop', 'University Hackathon', 'Rapid Prototyping'],
            image: 'assets/cert-adobe.png',
            file: 'assets/cert-adobe.pdf'
        },
        {
            code: 'CERT 03',
            header: 'NEURAX 3.0 · ROUND 2',
            theme: 'cyan',
            category: '24-HR AI/ML HACKATHON',
            title: 'NeuraX Hackathon 3.0 (Round 2)',
            subtitle: 'Dept. of CSE (AI & ML), CMRTC · 19th–20th September 2026',
            statL: 'ROUND 02',
            statR: '19–20 SEP 2026',
            desc: 'Advanced to Round 2 of NeuraX Hackathon 3.0 2026 hosted by the Department of CSE (AI & ML) at CMR Technical Campus, powered by StepUpMark.AI, Accentric, and Gradious Technologies.',
            metrics: [
                { k: 'STAGE', v: 'Round 2 Qualifier' },
                { k: 'HOST', v: 'Dept. of CSE (AI & ML)' },
                { k: 'DATE', v: '19th–20th Sep 2026' }
            ],
            points: [
                'Cleared initial screening to compete in Round 2 of a rigorous AI & ML-focused campus hackathon',
                'Engineered practical solutions with industry partners Kaiotix Technologies & StayKaro Pvt Ltd',
                'Certified by Faculty Coordinator S. Kiran, HOD CSE (AI&ML) Dr. S Rao Chintalapudi, and Director Dr. A Raji Reddy'
            ],
            tags: ['NeuraX 3.0', 'Round 2', 'CSE-AI/ML', 'StepUpMark.AI', 'Gradious'],
            image: 'assets/cert-neurax.jpg',
            file: 'assets/cert-neurax.jpg'
        },
        {
            code: 'CERT 04',
            header: 'MICROSOFT HYDERABAD',
            theme: 'violet',
            category: 'ON-SITE CODEATHON',
            title: 'Codeathon at Microsoft, Hyderabad',
            subtitle: 'Forge Alumnus × Microsoft · 26th September 2026',
            statL: 'MICROSOFT HYD',
            statR: '26 SEP 2026',
            desc: 'Participated on-site in the Codeathon held at Microsoft, Hyderabad, organized by Forge Alumnus in association with Hackforge.ai, InnoYatra, and CodeAI.',
            metrics: [
                { k: 'VENUE', v: 'Microsoft, Hyderabad' },
                { k: 'ORGANIZER', v: 'Forge Alumnus' },
                { k: 'DATE', v: '26th September 2026' }
            ],
            points: [
                'Competed live inside the Microsoft Hyderabad ecosystem against driven student developers and problem solvers',
                'Applied core coding, logical reasoning, and team collaboration skills across competitive Codeathon rounds',
                'Signed by Innovation & Growth Head Sreelu Edla alongside partners Hackforge.ai, InnoYatra, and CodeAI'
            ],
            tags: ['Microsoft Hyderabad', 'Codeathon', 'Forge Alumnus', 'Hackforge.ai', 'CodeAI'],
            image: 'assets/cert-microsoft.jpg',
            file: 'assets/cert-microsoft.jpg'
        }
    ];

    // 4. Build Rotating 3D Cards in the Ring
    const count = ACHIEVEMENTS_DATA.length;
    const stepDeg = 360 / count;
    const getRadius = () => (window.innerWidth < 768 ? 205 : 295);

    const cardEls = ACHIEVEMENTS_DATA.map((item, idx) => {
        const card = document.createElement('article');
        card.className = `holo-card ${item.theme === 'violet' ? 'theme-violet' : ''}`;
        card.dataset.idx = String(idx);
        card.innerHTML = `
            <div class="hc-top">
                <span>${item.header}</span>
                <span class="hc-dots">•••</span>
            </div>
            <div class="hc-visual"><img src="${item.image}" alt="${item.title} Certificate" loading="eager"></div>
            <div class="hc-stats">
                <span>&#9733; ${item.statL}</span>
                <span>${item.statR}</span>
            </div>
            <div>
                <h2 class="hc-title">${item.title}</h2>
                <p class="hc-desc">${item.desc}</p>
            </div>
            <span class="hc-cta">OPEN CERTIFICATE &rarr;</span>
        `;
        ringEl.appendChild(card);
        return card;
    });

    const layoutRing = () => {
        const r = getRadius();
        cardEls.forEach((card, idx) => {
            card.style.transform = `rotateY(${idx * stepDeg}deg) translateZ(${r}px)`;
        });
    };
    layoutRing();
    window.addEventListener('resize', layoutRing);

    // 5. Continuous Auto-Rotation + Hover Pause + Drag Spin
    let angle = 0;
    let velocity = 0.22;
    let isHovered = false;
    let isDragging = false;
    let didDrag = false;
    let startX = 0;
    let isPaused = false;
    let modalOpen = false;

    const spinToggleBtn = document.getElementById('ach-spin-toggle');
    let ringRaf = 0;

    function rotateLoop() {
        if (signal.aborted) return;
        if (!isDragging && !isPaused && !isHovered && !modalOpen) {
            angle += velocity;
        }
        ringEl.style.transform = `rotateY(${angle}deg)`;
        ringRaf = requestAnimationFrame(rotateLoop);
    }
    ringRaf = requestAnimationFrame(rotateLoop);

    viewportEl.addEventListener('mouseenter', () => { isHovered = true; }, { signal });
    viewportEl.addEventListener('mouseleave', () => { isHovered = false; }, { signal });

    viewportEl.addEventListener('pointerdown', e => {
        isDragging = true;
        didDrag = false;
        startX = e.clientX;
    }, { passive: true, signal });

    window.addEventListener('pointermove', e => {
        if (!isDragging) return;
        const dx = e.clientX - startX;
        if (Math.abs(dx) > 4) didDrag = true;
        startX = e.clientX;
        angle += dx * 0.32;
    }, { passive: true, signal });

    window.addEventListener('pointerup', () => { isDragging = false; }, { passive: true, signal });

    document.getElementById('ach-prev')?.addEventListener('click', () => { angle += stepDeg; }, { signal });
    document.getElementById('ach-next')?.addEventListener('click', () => { angle -= stepDeg; }, { signal });

    spinToggleBtn?.addEventListener('click', () => {
        isPaused = !isPaused;
        spinToggleBtn.textContent = isPaused ? 'RESUME ORBIT' : 'PAUSE ORBIT';
    }, { signal });

    window.addEventListener('resize', layoutRing, { signal });
    registerCleanup(() => cancelAnimationFrame(ringRaf));

    // 6. Card Click -> Holographic Detail Popup Card
    const backdrop = document.getElementById('ach-popup-backdrop');
    const popupCard = document.getElementById('ach-popup-card');
    const apCode = document.getElementById('ap-code');
    const apCat = document.getElementById('ap-category');
    const apTitle = document.getElementById('ap-title');
    const apSub = document.getElementById('ap-subtitle');
    const apImg = document.getElementById('ap-img');
    const apCertLink = document.getElementById('ap-cert-link');
    const apDesc = document.getElementById('ap-desc');
    const apMetrics = document.getElementById('ap-metrics');
    const apPoints = document.getElementById('ap-points');
    const apTags = document.getElementById('ap-tags');

    let activeCardIdx = 0;

    function openCardPopup(idx) {
        activeCardIdx = (idx + count) % count;
        const data = ACHIEVEMENTS_DATA[activeCardIdx];
        if (!data || !backdrop || !popupCard) return;

        popupCard.classList.toggle('theme-violet', data.theme === 'violet');
        apCode.textContent = data.code;
        apCat.textContent = data.category;
        apTitle.textContent = data.title;
        apSub.textContent = data.subtitle;
        if (apImg) {
            apImg.src = data.image;
            apImg.alt = `${data.title} Certificate`;
        }
        if (apCertLink) {
            apCertLink.href = data.file || data.image;
        }
        apDesc.textContent = data.desc;
        apMetrics.innerHTML = data.metrics.map(m => `<div class="ap-metric"><span>${m.k}</span><strong>${m.v}</strong></div>`).join('');
        apPoints.innerHTML = data.points.map(p => `<li>${p}</li>`).join('');
        apTags.innerHTML = data.tags.map(t => `<span>${t}</span>`).join('');

        modalOpen = true;
        backdrop.classList.add('open');
        backdrop.setAttribute('aria-hidden', 'false');
        window.dispatchEvent(new CustomEvent('portfolio-modal-state', { detail: true }));
    }

    function closeCardPopup() {
        if (!backdrop) return;
        modalOpen = false;
        backdrop.classList.remove('open');
        backdrop.setAttribute('aria-hidden', 'true');
        window.dispatchEvent(new CustomEvent('portfolio-modal-state', { detail: false }));
    }

    cardEls.forEach(card => {
        card.addEventListener('click', () => {
            if (didDrag) return;
            openCardPopup(Number(card.dataset.idx));
        });
    });

    document.getElementById('ap-close')?.addEventListener('click', closeCardPopup, { signal });
    document.getElementById('ap-prev-btn')?.addEventListener('click', () => openCardPopup(activeCardIdx - 1), { signal });
    document.getElementById('ap-next-btn')?.addEventListener('click', () => openCardPopup(activeCardIdx + 1), { signal });
    backdrop?.addEventListener('click', e => {
        if (e.target === backdrop) closeCardPopup();
    }, { signal });
    document.addEventListener('keydown', e => {
        if (!modalOpen) return;
        if (e.key === 'Escape') closeCardPopup();
        if (e.key === 'ArrowLeft') openCardPopup(activeCardIdx - 1);
        if (e.key === 'ArrowRight') openCardPopup(activeCardIdx + 1);
    }, { signal });
}

// ========== PROJECTS HOLOGRAPHIC CARDS & DETAIL POPUP (skills.html) ==========
function initProjectsGallery(signal) {
    const gridEl = document.getElementById('projects-grid');
    if (!gridEl) return;

    const PROJECTS_DATA = [
        {
            code: 'PROJECT 01',
            header: 'FLUTTER · PERSONAL SAFETY',
            theme: 'cyan',
            badge: 'MOBILE ENGINE · DART 3.13',
            category: 'CROSS-PLATFORM SAFETY & SOS APP',
            title: 'THE GUARDIAN',
            subtitle: 'Flutter Safety Monitoring · Sensors, Biometrics & Supabase',
            statL: 'FLUTTER / DART',
            statR: 'SUPABASE + GPS',
            modulesLabel: 'GuardianIntelligenceEngine · EmergencySheet · Background Monitor · Auth & Incidents',
            iconSvg: `
                <svg viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg">
                    <path d="M32 6L12 14.5V30.5C12 43.2 20.5 54.4 32 58C43.5 54.4 52 43.2 52 30.5V14.5L32 6Z" stroke="#38BDF8" stroke-width="2.4" fill="rgba(56,189,248,0.12)"/>
                    <path d="M18 32H24L27.5 23L32.5 40L36.5 28L39.5 32H46" stroke="#BAE6FD" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>
                    <circle cx="32" cy="17" r="2.6" fill="#7DD3FC"/>
                </svg>
            `,
            desc: 'Cross-platform Flutter safety application that fuses real-time accelerometer and gyroscope streams to detect suspected accidents, runs a 5-second biometric SOS verification countdown, and maintains background GPS monitoring.',
            metrics: [
                { k: 'STACK', v: 'Flutter & Dart' },
                { k: 'RISK ENGINE', v: '0–100 Motion Score' },
                { k: 'CLOUD SYNC', v: 'Supabase Auth & DB' }
            ],
            points: [
                'Built GuardianIntelligenceEngine fusing userAcceleration, totalAcceleration, and rotationRate in a 1500 ms correlation window to detect suspected accidents (score >= 85)',
                'Implemented EmergencySheet with a 5-second countdown and biometric confirmation via local_auth to verify safety or trigger escalation',
                'Configured Android foreground monitoring (flutter_background_service + local notifications) alongside live GPS mapping via geolocator and flutter_map',
                'Developed full Supabase auth (auth_page.dart / auth_gate.dart), incident & event logging, scheduled safety timers, and trusted contacts screens'
            ],
            tags: ['Flutter', 'Dart', 'Supabase', 'Geolocator', 'Sensors+', 'Flutter Map', 'Local Auth', 'Background Service']
        },
        {
            code: 'PROJECT 02',
            header: 'PYTHON · ENDPOINT AI',
            theme: 'violet',
            badge: 'DUAL-ML THREAT FUSION',
            category: 'AI-POWERED ENDPOINT SECURITY ENGINE',
            title: 'CyberShieldAI',
            subtitle: 'Windows Sysmon Telemetry · Attack Chains, Isolation Forest & XGBoost',
            statL: 'ISOLATION FOREST',
            statR: 'XGBOOST + SYSMON',
            modulesLabel: 'event_collector · risk_engine · attack_chain · anomaly_detector · classifier · decision_engine',
            iconSvg: `
                <svg viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg">
                    <polygon points="32,6 54,19 54,45 32,58 10,45 10,19" stroke="#E879F9" stroke-width="2.4" fill="rgba(217,70,239,0.12)"/>
                    <circle cx="32" cy="32" r="9" stroke="#F5D0FE" stroke-width="2"/>
                    <circle cx="32" cy="18" r="2.5" fill="#E879F9"/>
                    <circle cx="44" cy="39" r="2.5" fill="#38BDF8"/>
                    <circle cx="20" cy="39" r="2.5" fill="#38BDF8"/>
                    <line x1="32" y1="20.5" x2="32" y2="23" stroke="#F5D0FE" stroke-width="1.8"/>
                    <line x1="41.8" y1="37.8" x2="39.5" y2="36.5" stroke="#BAE6FD" stroke-width="1.8"/>
                    <line x1="22.2" y1="37.8" x2="24.5" y2="36.5" stroke="#BAE6FD" stroke-width="1.8"/>
                </svg>
            `,
            desc: 'Explainable Python endpoint threat detection engine that ingests Windows Sysmon operational telemetry, correlates multi-step attack chains over time, and fuses deterministic risk rules with Isolation Forest and XGBoost ML models.',
            metrics: [
                { k: 'TELEMETRY', v: 'Windows Sysmon XML' },
                { k: 'ML MODELS', v: 'XGBoost + IsoForest' },
                { k: 'DECISION FUSION', v: '60% Rule · 40% ML' }
            ],
            points: [
                'Built live Microsoft-Windows-Sysmon/Operational XML collection via wevtutil (agent/event_collector.py) and behavioral feature extraction (feature_engineering.py)',
                'Designed transparent 0–100 rule-based risk scoring (risk_engine.py) and a 300-second AttackChain correlation engine (attack_chain.py)',
                'Integrated dual ML inference combining unsupervised Isolation Forest anomaly scoring (anomaly_detector.py) with supervised XGBoost classification (classifier.py)',
                'Engineered a weighted DecisionEngine (60% rule risk, 30% XGBoost, 10% anomaly + chain bonuses) with graceful fallback when models are unavailable'
            ],
            tags: ['Python', 'XGBoost', 'Isolation Forest', 'Scikit-learn', 'Windows Sysmon', 'Attack Chains', 'Decision Engine']
        }
    ];

    gridEl.innerHTML = '';
    const cardEls = PROJECTS_DATA.map((item, idx) => {
        const card = document.createElement('article');
        card.className = `holo-card proj-holo-card ${item.theme === 'violet' ? 'theme-violet' : ''}`;
        card.dataset.idx = String(idx);
        card.setAttribute('tabindex', '0');
        card.setAttribute('role', 'button');
        card.setAttribute('aria-label', `Inspect project ${item.title}`);
        card.innerHTML = `
            <div class="hc-top">
                <span>${item.header}</span>
                <span class="hc-dots">•••</span>
            </div>
            <div class="hc-visual">
                ${item.iconSvg}
                <span class="hc-visual-badge">${item.badge}</span>
            </div>
            <div class="hc-stats">
                <span>&#9733; ${item.statL}</span>
                <span>${item.statR}</span>
            </div>
            <div>
                <h3 class="hc-title">${item.title}</h3>
                <p class="hc-desc">${item.desc}</p>
            </div>
            <span class="hc-cta">INSPECT PROJECT &rarr;</span>
        `;
        gridEl.appendChild(card);
        return card;
    });

    const backdrop = document.getElementById('proj-popup-backdrop');
    const popupCard = document.getElementById('proj-popup-card');
    const ppCode = document.getElementById('pp-code');
    const ppCat = document.getElementById('pp-category');
    const ppTitle = document.getElementById('pp-title');
    const ppSub = document.getElementById('pp-subtitle');
    const ppBannerIcon = document.getElementById('pp-banner-icon');
    const ppBannerModules = document.getElementById('pp-banner-modules');
    const ppDesc = document.getElementById('pp-desc');
    const ppMetrics = document.getElementById('pp-metrics');
    const ppPoints = document.getElementById('pp-points');
    const ppTags = document.getElementById('pp-tags');

    const count = PROJECTS_DATA.length;
    let activeIdx = 0;
    let modalOpen = false;

    function openProjectPopup(idx) {
        activeIdx = (idx + count) % count;
        const data = PROJECTS_DATA[activeIdx];
        if (!data || !backdrop || !popupCard) return;

        popupCard.classList.toggle('theme-violet', data.theme === 'violet');
        ppCode.textContent = data.code;
        ppCat.textContent = data.category;
        ppTitle.textContent = data.title;
        ppSub.textContent = data.subtitle;
        if (ppBannerIcon) ppBannerIcon.innerHTML = data.iconSvg;
        if (ppBannerModules) ppBannerModules.textContent = data.modulesLabel;
        ppDesc.textContent = data.desc;
        ppMetrics.innerHTML = data.metrics.map(m => `<div class="ap-metric"><span>${m.k}</span><strong>${m.v}</strong></div>`).join('');
        ppPoints.innerHTML = data.points.map(p => `<li>${p}</li>`).join('');
        ppTags.innerHTML = data.tags.map(t => `<span>${t}</span>`).join('');

        modalOpen = true;
        backdrop.classList.add('open');
        backdrop.setAttribute('aria-hidden', 'false');
        window.dispatchEvent(new CustomEvent('portfolio-modal-state', { detail: true }));
    }

    function closeProjectPopup() {
        if (!backdrop) return;
        modalOpen = false;
        backdrop.classList.remove('open');
        backdrop.setAttribute('aria-hidden', 'true');
        window.dispatchEvent(new CustomEvent('portfolio-modal-state', { detail: false }));
    }

    cardEls.forEach(card => {
        card.addEventListener('click', () => openProjectPopup(Number(card.dataset.idx)), { signal });
        card.addEventListener('keydown', e => {
            if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                openProjectPopup(Number(card.dataset.idx));
            }
        }, { signal });
    });

    document.getElementById('pp-close')?.addEventListener('click', closeProjectPopup, { signal });
    document.getElementById('pp-prev-btn')?.addEventListener('click', () => openProjectPopup(activeIdx - 1), { signal });
    document.getElementById('pp-next-btn')?.addEventListener('click', () => openProjectPopup(activeIdx + 1), { signal });
    backdrop?.addEventListener('click', e => {
        if (e.target === backdrop) closeProjectPopup();
    }, { signal });
    document.addEventListener('keydown', e => {
        if (!modalOpen) return;
        if (e.key === 'Escape') closeProjectPopup();
        if (e.key === 'ArrowLeft') openProjectPopup(activeIdx - 1);
        if (e.key === 'ArrowRight') openProjectPopup(activeIdx + 1);
    }, { signal });
}

// ========== SKILLS PAGE: DEDICATED 3D CYBER-MATRIX SCENE & HOLOGRAPHIC TILT ==========
function initSkillsScene(signal) {
    // Inner nav pill switcher (Programming Skills <-> Coding Profiles <-> Projects Developed)
    const innerTabs = document.querySelectorAll('#skills-inner-tabs .sub-pill');
    const innerPanels = document.querySelectorAll('.skills-tab-panel');
    const sectionNote = document.getElementById('skills-section-note');
    const sectionNotes = {
        'skills-stack-panel': 'Core languages, web engineering & security foundations',
        'coding-profiles-panel': 'Competitive programming & DSA practice platforms — click any profile to open',
        'projects-developed': 'Click any holographic card to inspect architecture & engineering highlights'
    };
    const activateSkillsTab = targetId => {
        innerTabs.forEach(b => {
            const isActive = b.dataset.panel === targetId;
            b.classList.toggle('active', isActive);
            b.setAttribute('aria-selected', String(isActive));
        });
        innerPanels.forEach(p => {
            p.classList.toggle('active', p.id === targetId);
        });
        if (sectionNote && sectionNotes[targetId]) {
            sectionNote.textContent = sectionNotes[targetId];
        }
    };
    if (innerTabs.length && innerPanels.length) {
        innerTabs.forEach(tab => {
            tab.addEventListener('click', () => activateSkillsTab(tab.dataset.panel), { signal });
        });
        const hash = window.location.hash.replace('#', '');
        if (hash && sectionNotes[hash]) {
            activateSkillsTab(hash);
        }
    }

    // Optional live Codeforces rank/rating badge when online
    const cfHandleEl = document.getElementById('cf-live-handle');
    if (cfHandleEl && typeof fetch === 'function') {
        fetch('https://codeforces.com/api/user.info?handles=sandiri_saiteja', { signal })
            .then(res => (res.ok ? res.json() : null))
            .then(data => {
                const user = data && data.status === 'OK' && Array.isArray(data.result) ? data.result[0] : null;
                if (!user) return;
                const rank = user.rank ? ` · ${user.rank}` : '';
                const rating = typeof user.rating === 'number' ? ` (${user.rating})` : '';
                cfHandleEl.textContent = `sandiri_saiteja${rank}${rating}`;
            })
            .catch(() => {});
    }

    const transEl = document.getElementById('skills-transition');
    if (transEl) {
        const transTimer = setTimeout(() => transEl.classList.add('done'), 760);
        registerCleanup(() => clearTimeout(transTimer));
    }

    const canvas = document.getElementById('skills-bg-canvas');
    if (!canvas || typeof THREE === 'undefined') return;

    const scene = new THREE.Scene();
    scene.fog = new THREE.FogExp2(0x020309, 0.068);

    const camera = new THREE.PerspectiveCamera(48, window.innerWidth / window.innerHeight, 0.1, 80);
    camera.position.set(0, 1.8, 9.8);

    const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: false });
    renderer.setSize(window.innerWidth, window.innerHeight);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.25));

    // 1. Animated 3D Undulating Cyber Blueprint Terrain
    const planeGeo = new THREE.PlaneGeometry(34, 22, 34, 22);
    const planePos = planeGeo.attributes.position;
    const baseZ = new Float32Array(planePos.count);
    for (let i = 0; i < planePos.count; i++) {
        baseZ[i] = planePos.getZ(i);
    }
    const cyberGrid = new THREE.Mesh(
        planeGeo,
        new THREE.MeshBasicMaterial({
            color: 0x38bdf8,
            wireframe: true,
            transparent: true,
            opacity: 0.17
        })
    );
    cyberGrid.rotation.x = -Math.PI / 2.25;
    cyberGrid.position.set(0, -2.5, -2.5);
    scene.add(cyberGrid);

    // 2. Floating Counter-Rotating Geodesic Shield Core + Dual Gyroscope Rings
    const coreGroup = new THREE.Group();
    coreGroup.position.set(2.9, 1.15, -3.4);

    const coreIco = new THREE.Mesh(
        new THREE.IcosahedronGeometry(1.55, 1),
        new THREE.MeshBasicMaterial({
            color: 0x7dd3fc,
            wireframe: true,
            transparent: true,
            opacity: 0.24
        })
    );
    coreGroup.add(coreIco);

    const ringA = new THREE.Mesh(
        new THREE.TorusGeometry(2.15, 0.014, 8, 64),
        new THREE.MeshBasicMaterial({
            color: 0x38bdf8,
            transparent: true,
            opacity: 0.34
        })
    );
    ringA.rotation.x = Math.PI / 3;
    coreGroup.add(ringA);

    const ringB = new THREE.Mesh(
        new THREE.TorusGeometry(2.55, 0.012, 8, 64),
        new THREE.MeshBasicMaterial({
            color: 0xe879f9,
            transparent: true,
            opacity: 0.28
        })
    );
    ringB.rotation.y = Math.PI / 3.2;
    ringB.rotation.x = -Math.PI / 5;
    coreGroup.add(ringB);
    scene.add(coreGroup);

    // 3. Rising Cyan & Violet Telemetry Particles
    const dotTex = createGlowSpriteTexture();
    const pCount = 210;
    const pGeo = new THREE.BufferGeometry();
    const pPos = new Float32Array(pCount * 3);
    const pCol = new Float32Array(pCount * 3);
    for (let i = 0; i < pCount; i++) {
        const i3 = i * 3;
        pPos[i3] = (Math.random() - 0.5) * 18;
        pPos[i3 + 1] = (Math.random() - 0.5) * 10;
        pPos[i3 + 2] = (Math.random() - 0.5) * 10 - 1.5;
        const isCyan = i % 3 !== 0;
        pCol[i3] = isCyan ? 0.22 : 0.88;
        pCol[i3 + 1] = isCyan ? 0.78 : 0.35;
        pCol[i3 + 2] = 1.0;
    }
    pGeo.setAttribute('position', new THREE.BufferAttribute(pPos, 3));
    pGeo.setAttribute('color', new THREE.BufferAttribute(pCol, 3));
    const telemetryPts = new THREE.Points(
        pGeo,
        new THREE.PointsMaterial({
            size: 0.14,
            map: dotTex,
            vertexColors: true,
            transparent: true,
            opacity: 0.85,
            blending: THREE.AdditiveBlending,
            depthWrite: false
        })
    );
    scene.add(telemetryPts);

    let mx = 0, my = 0;
    document.addEventListener('mousemove', e => {
        mx = (e.clientX / window.innerWidth - 0.5) * 2;
        my = (e.clientY / window.innerHeight - 0.5) * 2;
    }, { passive: true, signal });

    let modalPaused = false;
    let scrollBusy = false;
    let scrollTimer = 0;
    window.addEventListener('portfolio-modal-state', e => {
        modalPaused = Boolean(e.detail);
    }, { signal });
    window.addEventListener('scroll', () => {
        scrollBusy = true;
        clearTimeout(scrollTimer);
        scrollTimer = setTimeout(() => { scrollBusy = false; }, 140);
    }, { passive: true, signal });

    // Initial render immediately so background is visible at load
    renderer.render(scene, camera);

    const clock = new THREE.Clock();
    let skillsRaf = 0;
    (function loopSkills() {
        if (signal.aborted) return;
        skillsRaf = requestAnimationFrame(loopSkills);
        if (document.hidden || modalPaused || scrollBusy) return;

        const t = clock.getElapsedTime();
        for (let i = 0; i < planePos.count; i++) {
            const x = planePos.getX(i);
            const y = planePos.getY(i);
            planePos.setZ(i, baseZ[i] + Math.sin(x * 0.42 + t * 0.9) * 0.36 + Math.cos(y * 0.48 - t * 0.75) * 0.28);
        }
        planePos.needsUpdate = true;

        coreIco.rotation.y = t * 0.18;
        coreIco.rotation.x = t * 0.11;
        ringA.rotation.z = t * 0.25;
        ringB.rotation.z = -t * 0.21;
        coreGroup.position.y = 1.15 + Math.sin(t * 0.85) * 0.18;

        for (let i = 0; i < pCount; i++) {
            const i3 = i * 3;
            pPos[i3 + 1] += 0.0055;
            if (pPos[i3 + 1] > 5) pPos[i3 + 1] = -5;
        }
        pGeo.attributes.position.needsUpdate = true;

        camera.position.x += (mx * 0.55 - camera.position.x) * 0.04;
        camera.position.y += (1.8 - my * 0.35 - camera.position.y) * 0.04;
        camera.lookAt(0, 0.2, -1);
        renderer.render(scene, camera);
    })();

    window.addEventListener('resize', () => {
        camera.aspect = window.innerWidth / window.innerHeight;
        camera.updateProjectionMatrix();
        renderer.setSize(window.innerWidth, window.innerHeight);
    }, { signal });

    registerCleanup(() => {
        cancelAnimationFrame(skillsRaf);
        clearTimeout(scrollTimer);
        dotTex.dispose();
        planeGeo.dispose();
        pGeo.dispose();
        renderer.dispose();
    });
}

function initHoloTiltCards(signal) {
    if (window.innerWidth <= 768) return;
    const cards = document.querySelectorAll('.skill-core-card, .proj-holo-card, .qual-card, .interest-sector-card');
    cards.forEach(card => {
        card.addEventListener('mousemove', e => {
            const rect = card.getBoundingClientRect();
            const px = (e.clientX - rect.left) / rect.width;
            const py = (e.clientY - rect.top) / rect.height;
            const rotY = (px - 0.5) * 7.5;
            const rotX = (0.5 - py) * 7.5;
            card.style.setProperty('--mx', `${(px * 100).toFixed(1)}%`);
            card.style.setProperty('--my', `${(py * 100).toFixed(1)}%`);
            card.style.transform = `perspective(900px) rotateX(${rotX.toFixed(2)}deg) rotateY(${rotY.toFixed(2)}deg) translateY(-4px)`;
        }, { passive: true, signal });

        card.addEventListener('mouseleave', () => {
            card.style.transform = '';
        }, { signal });
    });
}

// ========== QUALIFICATIONS PAGE: 3D ASTRAL ORRERY SCENE & VAULT TRANSITION ==========
function initQualificationsScene(signal) {
    const transEl = document.getElementById('qual-transition');
    if (transEl) {
        const transTimer = setTimeout(() => transEl.classList.add('done'), 780);
        registerCleanup(() => clearTimeout(transTimer));
    }

    const canvas = document.getElementById('qual-bg-canvas');
    if (!canvas || typeof THREE === 'undefined') return;

    const scene = new THREE.Scene();
    scene.fog = new THREE.FogExp2(0x020309, 0.055);

    const camera = new THREE.PerspectiveCamera(48, window.innerWidth / window.innerHeight, 0.1, 80);
    camera.position.set(0, 0.6, 10.2);

    const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: false });
    renderer.setSize(window.innerWidth, window.innerHeight);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.25));

    // 1. 3D Academic Astral Orrery (Concentric Tilted Astrolabe Rings)
    const orreryGroup = new THREE.Group();
    orreryGroup.position.set(0, -0.2, -3.5);

    const ringSpecs = [
        { r: 3.1, tube: 0.015, color: 0xfbbf24, opacity: 0.34, rx: 1.08, ry: 0.25 },
        { r: 4.15, tube: 0.013, color: 0x38bdf8, opacity: 0.3, rx: -0.78, ry: 0.55 },
        { r: 5.15, tube: 0.011, color: 0xc084fc, opacity: 0.25, rx: 0.42, ry: -0.82 }
    ];
    const orreryRings = ringSpecs.map(sp => {
        const mesh = new THREE.Mesh(
            new THREE.TorusGeometry(sp.r, sp.tube, 8, 84),
            new THREE.MeshBasicMaterial({ color: sp.color, transparent: true, opacity: sp.opacity })
        );
        mesh.rotation.x = sp.rx;
        mesh.rotation.y = sp.ry;
        orreryGroup.add(mesh);
        return mesh;
    });

    // Floating Knowledge Prisms (Octahedrons orbiting on the outer ring plane)
    const prismSpecs = [
        { angle: 0.4, rad: 3.1, y: 0.6, size: 0.42, color: 0xfde68a },
        { angle: 2.5, rad: 4.15, y: -0.5, size: 0.48, color: 0x7dd3fc },
        { angle: 4.6, rad: 5.15, y: 0.35, size: 0.38, color: 0xe879f9 }
    ];
    const prisms = prismSpecs.map(ps => {
        const mesh = new THREE.Mesh(
            new THREE.OctahedronGeometry(ps.size, 0),
            new THREE.MeshBasicMaterial({ color: ps.color, wireframe: true, transparent: true, opacity: 0.42 })
        );
        mesh.userData = ps;
        orreryGroup.add(mesh);
        return mesh;
    });
    scene.add(orreryGroup);

    // 2. Golden-Sapphire-Violet Star & Constellation Dust
    const dotTex = createGlowSpriteTexture();
    const starCount = 240;
    const starGeo = new THREE.BufferGeometry();
    const starPos = new Float32Array(starCount * 3);
    const starCol = new Float32Array(starCount * 3);
    for (let i = 0; i < starCount; i++) {
        const i3 = i * 3;
        starPos[i3] = (Math.random() - 0.5) * 20;
        starPos[i3 + 1] = (Math.random() - 0.5) * 12;
        starPos[i3 + 2] = (Math.random() - 0.5) * 11 - 2;
        const mod = i % 3;
        if (mod === 0) {
            starCol[i3] = 0.99; starCol[i3 + 1] = 0.78; starCol[i3 + 2] = 0.25; // Champagne Gold
        } else if (mod === 1) {
            starCol[i3] = 0.22; starCol[i3 + 1] = 0.78; starCol[i3 + 2] = 1.0;  // Cyan
        } else {
            starCol[i3] = 0.78; starCol[i3 + 1] = 0.48; starCol[i3 + 2] = 0.98; // Violet
        }
    }
    starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
    starGeo.setAttribute('color', new THREE.BufferAttribute(starCol, 3));
    const starCloud = new THREE.Points(
        starGeo,
        new THREE.PointsMaterial({
            size: 0.14,
            map: dotTex,
            vertexColors: true,
            transparent: true,
            opacity: 0.85,
            blending: THREE.AdditiveBlending,
            depthWrite: false
        })
    );
    scene.add(starCloud);

    let mx = 0, my = 0;
    document.addEventListener('mousemove', e => {
        mx = (e.clientX / window.innerWidth - 0.5) * 2;
        my = (e.clientY / window.innerHeight - 0.5) * 2;
    }, { passive: true, signal });

    let modalPaused = false;
    let scrollBusy = false;
    let scrollTimer = 0;
    window.addEventListener('portfolio-modal-state', e => {
        modalPaused = Boolean(e.detail);
    }, { signal });
    window.addEventListener('scroll', () => {
        scrollBusy = true;
        clearTimeout(scrollTimer);
        scrollTimer = setTimeout(() => { scrollBusy = false; }, 140);
    }, { passive: true, signal });

    // Render initial frame right away
    renderer.render(scene, camera);

    const clock = new THREE.Clock();
    let qualRaf = 0;
    (function loopQual() {
        if (signal.aborted) return;
        qualRaf = requestAnimationFrame(loopQual);
        if (document.hidden || modalPaused || scrollBusy) return;

        const t = clock.getElapsedTime();
        orreryRings[0].rotation.z = t * 0.14;
        orreryRings[1].rotation.z = -t * 0.11;
        orreryRings[2].rotation.z = t * 0.08;
        orreryGroup.rotation.y = Math.sin(t * 0.18) * 0.12;

        prisms.forEach((p, idx) => {
            const sp = p.userData;
            const a = sp.angle + t * (0.18 - idx * 0.03);
            p.position.set(Math.cos(a) * sp.rad, sp.y + Math.sin(t * 0.9 + idx) * 0.25, Math.sin(a) * sp.rad * 0.55);
            p.rotation.y = t * 0.45;
            p.rotation.x = t * 0.28;
        });

        starCloud.rotation.y = t * 0.025;
        camera.position.x += (mx * 0.55 - camera.position.x) * 0.04;
        camera.position.y += (0.6 - my * 0.35 - camera.position.y) * 0.04;
        camera.lookAt(0, -0.1, -2.5);
        renderer.render(scene, camera);
    })();

    window.addEventListener('resize', () => {
        camera.aspect = window.innerWidth / window.innerHeight;
        camera.updateProjectionMatrix();
        renderer.setSize(window.innerWidth, window.innerHeight);
    }, { signal });

    registerCleanup(() => {
        cancelAnimationFrame(qualRaf);
        clearTimeout(scrollTimer);
        dotTex.dispose();
        starGeo.dispose();
        orreryRings.forEach(r => r.geometry.dispose());
        prisms.forEach(p => p.geometry.dispose());
        renderer.dispose();
    });
}

// ========== INTERESTS PAGE: 3D CHROMATIC TORUS-KNOT CONSTELLATION & HIRING STAGE ==========
function initInterestsScene(signal) {
    const transEl = document.getElementById('int-transition');
    if (transEl) {
        const transTimer = setTimeout(() => transEl.classList.add('done'), 760);
        registerCleanup(() => clearTimeout(transTimer));
    }

    const canvas = document.getElementById('int-bg-canvas');
    if (!canvas || typeof THREE === 'undefined') return;

    const scene = new THREE.Scene();
    scene.fog = new THREE.FogExp2(0x020309, 0.055);

    const camera = new THREE.PerspectiveCamera(48, window.innerWidth / window.innerHeight, 0.1, 80);
    camera.position.set(0, 0.4, 9.6);

    const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: false });
    renderer.setSize(window.innerWidth, window.innerHeight);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.25));

    // 1. Sleek Multi-Color 3D Torus-Knot Swirl Particle Cloud
    const dotTex = createGlowSpriteTexture();
    const knotCount = 460;
    const knotGeo = new THREE.BufferGeometry();
    const knotPos = new Float32Array(knotCount * 3);
    const knotCol = new Float32Array(knotCount * 3);
    const palette = [
        [0.20, 0.83, 0.60], // Emerald Mint
        [0.22, 0.74, 0.97], // Electric Cyan
        [0.98, 0.44, 0.52], // Coral Rose
        [0.75, 0.52, 0.99], // Violet
        [0.98, 0.75, 0.14]  // Solar Gold
    ];
    for (let i = 0; i < knotCount; i++) {
        const u = (i / knotCount) * Math.PI * 2;
        const p = 2, q = 3;
        const r = 2.4 + 0.85 * Math.cos(q * u) + (Math.random() - 0.5) * 0.42;
        const i3 = i * 3;
        knotPos[i3] = r * Math.cos(p * u);
        knotPos[i3 + 1] = 0.95 * Math.sin(q * u) + (Math.random() - 0.5) * 0.35;
        knotPos[i3 + 2] = r * Math.sin(p * u);
        const col = palette[i % palette.length];
        knotCol[i3] = col[0];
        knotCol[i3 + 1] = col[1];
        knotCol[i3 + 2] = col[2];
    }
    knotGeo.setAttribute('position', new THREE.BufferAttribute(knotPos, 3));
    knotGeo.setAttribute('color', new THREE.BufferAttribute(knotCol, 3));
    const knotCloud = new THREE.Points(
        knotGeo,
        new THREE.PointsMaterial({
            size: 0.15,
            map: dotTex,
            vertexColors: true,
            transparent: true,
            opacity: 0.88,
            blending: THREE.AdditiveBlending,
            depthWrite: false
        })
    );
    knotCloud.position.set(0, -0.2, -2.8);
    scene.add(knotCloud);

    // Subtle translucent TorusKnot wireframe core inside the chromatic cloud
    const knotWire = new THREE.Mesh(
        new THREE.TorusKnotGeometry(2.15, 0.32, 96, 12, 2, 3),
        new THREE.MeshBasicMaterial({
            color: 0x38bdf8,
            wireframe: true,
            transparent: true,
            opacity: 0.08
        })
    );
    knotWire.position.copy(knotCloud.position);
    scene.add(knotWire);

    let mx = 0, my = 0;
    document.addEventListener('mousemove', e => {
        mx = (e.clientX / window.innerWidth - 0.5) * 2;
        my = (e.clientY / window.innerHeight - 0.5) * 2;
    }, { passive: true, signal });

    let modalPaused = false;
    let scrollBusy = false;
    let scrollTimer = 0;
    window.addEventListener('portfolio-modal-state', e => {
        modalPaused = Boolean(e.detail);
    }, { signal });
    window.addEventListener('scroll', () => {
        scrollBusy = true;
        clearTimeout(scrollTimer);
        scrollTimer = setTimeout(() => { scrollBusy = false; }, 140);
    }, { passive: true, signal });

    renderer.render(scene, camera);

    const clock = new THREE.Clock();
    let intRaf = 0;
    (function loopInt() {
        if (signal.aborted) return;
        intRaf = requestAnimationFrame(loopInt);
        if (document.hidden || modalPaused || scrollBusy) return;

        const t = clock.getElapsedTime();
        knotCloud.rotation.y = t * 0.11;
        knotCloud.rotation.x = Math.sin(t * 0.25) * 0.18;
        knotWire.rotation.copy(knotCloud.rotation);

        camera.position.x += (mx * 0.55 - camera.position.x) * 0.04;
        camera.position.y += (0.4 - my * 0.35 - camera.position.y) * 0.04;
        camera.lookAt(0, -0.1, -2.5);
        renderer.render(scene, camera);
    })();

    window.addEventListener('resize', () => {
        camera.aspect = window.innerWidth / window.innerHeight;
        camera.updateProjectionMatrix();
        renderer.setSize(window.innerWidth, window.innerHeight);
    }, { signal });

    registerCleanup(() => {
        cancelAnimationFrame(intRaf);
        clearTimeout(scrollTimer);
        dotTex.dispose();
        knotGeo.dispose();
        knotWire.geometry.dispose();
        renderer.dispose();
    });
}

// ========== CONTACT PAGE: 3D SIGNAL GLOBE SCENE & UPLINK TRANSITION ==========
function initContactScene(signal) {
    const transEl = document.getElementById('contact-transition');
    if (transEl) {
        const transTimer = setTimeout(() => transEl.classList.add('done'), 740);
        registerCleanup(() => clearTimeout(transTimer));
    }

    const canvas = document.getElementById('contact-bg-canvas');
    if (!canvas || typeof THREE === 'undefined') return;

    const scene = new THREE.Scene();
    scene.fog = new THREE.FogExp2(0x020309, 0.055);

    const camera = new THREE.PerspectiveCamera(48, window.innerWidth / window.innerHeight, 0.1, 80);
    camera.position.set(0, 0.35, 9.8);

    const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: false });
    renderer.setSize(window.innerWidth, window.innerHeight);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.25));

    // 1. Central Wireframe Communication Globe + Satellite Orbit Rings
    const globeGroup = new THREE.Group();
    globeGroup.position.set(0, -0.15, -3.2);

    const globeSphere = new THREE.Mesh(
        new THREE.SphereGeometry(2.75, 20, 14),
        new THREE.MeshBasicMaterial({
            color: 0x38bdf8,
            wireframe: true,
            transparent: true,
            opacity: 0.16
        })
    );
    globeGroup.add(globeSphere);

    const satRingA = new THREE.Mesh(
        new THREE.TorusGeometry(3.55, 0.014, 8, 72),
        new THREE.MeshBasicMaterial({ color: 0xf472b6, transparent: true, opacity: 0.36 })
    );
    satRingA.rotation.x = 1.12;
    satRingA.rotation.y = 0.35;
    globeGroup.add(satRingA);

    const satRingB = new THREE.Mesh(
        new THREE.TorusGeometry(4.15, 0.012, 8, 72),
        new THREE.MeshBasicMaterial({ color: 0xa78bfa, transparent: true, opacity: 0.28 })
    );
    satRingB.rotation.x = -0.82;
    satRingB.rotation.y = -0.45;
    globeGroup.add(satRingB);
    scene.add(globeGroup);

    // 2. Floating Transmission Signal Nodes
    const dotTex = createGlowSpriteTexture();
    const nodeCount = 240;
    const nodeGeo = new THREE.BufferGeometry();
    const nodePos = new Float32Array(nodeCount * 3);
    const nodeCol = new Float32Array(nodeCount * 3);
    for (let i = 0; i < nodeCount; i++) {
        const i3 = i * 3;
        const theta = Math.random() * Math.PI * 2;
        const phi = Math.acos(2 * Math.random() - 1);
        const rad = 2.8 + Math.random() * 4.2;
        nodePos[i3] = rad * Math.sin(phi) * Math.cos(theta);
        nodePos[i3 + 1] = rad * Math.sin(phi) * Math.sin(theta) * 0.72;
        nodePos[i3 + 2] = rad * Math.cos(phi) - 2.6;
        const m = i % 3;
        nodeCol[i3] = m === 1 ? 0.96 : 0.25;
        nodeCol[i3 + 1] = m === 1 ? 0.45 : (m === 2 ? 0.62 : 0.78);
        nodeCol[i3 + 2] = 1.0;
    }
    nodeGeo.setAttribute('position', new THREE.BufferAttribute(nodePos, 3));
    nodeGeo.setAttribute('color', new THREE.BufferAttribute(nodeCol, 3));
    const signalPts = new THREE.Points(
        nodeGeo,
        new THREE.PointsMaterial({
            size: 0.14,
            map: dotTex,
            vertexColors: true,
            transparent: true,
            opacity: 0.84,
            blending: THREE.AdditiveBlending,
            depthWrite: false
        })
    );
    scene.add(signalPts);

    let mx = 0, my = 0;
    document.addEventListener('mousemove', e => {
        mx = (e.clientX / window.innerWidth - 0.5) * 2;
        my = (e.clientY / window.innerHeight - 0.5) * 2;
    }, { passive: true, signal });

    let modalPaused = false;
    let scrollBusy = false;
    let scrollTimer = 0;
    window.addEventListener('portfolio-modal-state', e => {
        modalPaused = Boolean(e.detail);
    }, { signal });
    window.addEventListener('scroll', () => {
        scrollBusy = true;
        clearTimeout(scrollTimer);
        scrollTimer = setTimeout(() => { scrollBusy = false; }, 140);
    }, { passive: true, signal });

    renderer.render(scene, camera);

    const clock = new THREE.Clock();
    let conRaf = 0;
    (function loopCon() {
        if (signal.aborted) return;
        conRaf = requestAnimationFrame(loopCon);
        if (document.hidden || modalPaused || scrollBusy) return;

        const t = clock.getElapsedTime();
        globeSphere.rotation.y = t * 0.12;
        satRingA.rotation.z = t * 0.18;
        satRingB.rotation.z = -t * 0.14;
        signalPts.rotation.y = t * 0.04;

        camera.position.x += (mx * 0.5 - camera.position.x) * 0.04;
        camera.position.y += (0.35 - my * 0.3 - camera.position.y) * 0.04;
        camera.lookAt(0, -0.1, -2.6);
        renderer.render(scene, camera);
    })();

    window.addEventListener('resize', () => {
        camera.aspect = window.innerWidth / window.innerHeight;
        camera.updateProjectionMatrix();
        renderer.setSize(window.innerWidth, window.innerHeight);
    }, { signal });

    registerCleanup(() => {
        cancelAnimationFrame(conRaf);
        clearTimeout(scrollTimer);
        dotTex.dispose();
        nodeGeo.dispose();
        globeSphere.geometry.dispose();
        satRingA.geometry.dispose();
        satRingB.geometry.dispose();
        renderer.dispose();
    });
}

// ========== QUALIFICATIONS & MARK MEMOS VAULT (journey.html) ==========
function initQualificationsVault(signal) {
    const gridEl = document.getElementById('qualifications-grid');
    if (!gridEl) return;

    const QUALIFICATIONS_DATA = [
        {
            code: 'QUAL 01',
            header: 'ENTRANCE · JEE (MAIN) 2025',
            theme: 'cyan',
            category: 'NATIONAL TESTING AGENCY (NTA)',
            title: 'JEE (Main) 2025 — Paper 1',
            institution: 'B.E. / B.Tech. · Sessions 1 & 2',
            subtitle: 'App No. 250310130558 · JEE (Advanced) Eligible',
            scoreLabel: 'FINAL NTA PERCENTILE',
            scoreValue: '88.75%ile (98.06 Maths)',
            memoStatus: 'SCORECARD ATTACHED',
            hasMemo: true,
            desc: 'Qualified JEE (Main) 2025 Paper 1 (B.E./B.Tech.) with an 88.7498110 NTA score, highlighted by a 98.0607787 percentile in Mathematics and eligibility for JEE (Advanced) 2025.',
            metrics: [
                { k: 'NTA SCORE', v: '88.7498110 %ile' },
                { k: 'MATHS %ILE', v: '98.0607787 %ile' },
                { k: 'ALL INDIA RANK', v: 'CRL 166329 · OBC 55989' }
            ],
            points: [
                'Mathematics Final NTA Score: 98.0607787 percentile (Session 1: 98.0607787 · Session 2: 96.6097036)',
                'Physics: 83.3196731 percentile · Chemistry: 62.7187294 percentile',
                'JEE (Advanced) 2025 Eligibility: ELIGIBLE (surpassed OBC-NCL cutoff of 79.4313582)'
            ],
            tags: ['JEE Main 2025', '88.75%ile', '98.06%ile Maths', 'JEE Adv Eligible', 'NTA'],
            image: 'assets/score-jeemains.jpg',
            file: 'assets/score-jeemains.jpg'
        },
        {
            code: 'QUAL 02',
            header: 'ENTRANCE · TG EAPCET 2025',
            theme: 'violet',
            category: 'JNTU HYDERABAD · TGCHE',
            title: 'TG EAPCET-2025 (Engineering)',
            institution: 'Telangana State Engineering Entrance',
            subtitle: 'Hall Ticket 2523A01870 · Engineering (E) Stream',
            scoreLabel: 'STATE RANK · RESULT',
            scoreValue: 'Rank 55,512 (Qualified)',
            memoStatus: 'RANK CARD ATTACHED',
            hasMemo: true,
            desc: 'Qualified TG EAPCET-2025 (Engineering Stream) conducted by JNTU Hyderabad on behalf of TGCHE.',
            metrics: [
                { k: 'RANK IN FIGURE', v: '55,512 (Qualified)' },
                { k: 'NORMALIZED SCORE', v: '48.368736 / 160' },
                { k: 'HALL TICKET', v: '2523A01870' }
            ],
            points: [
                'Mathematics (Max 80): 15.673798 normalized marks',
                'Physics (Max 40): 16.668681 normalized marks',
                'Chemistry (Max 40): 16.026257 normalized marks · Result: QUALIFIED'
            ],
            tags: ['TG EAPCET 2025', 'Rank 55512', 'Engineering Stream', 'JNTU Hyderabad'],
            image: 'assets/score-eapcet.jpg',
            file: 'assets/score-eapcet.jpg'
        },
        {
            code: 'QUAL 03',
            header: 'CLASS XII · MARCH 2025',
            theme: 'violet',
            category: 'TELANGANA BOARD OF INTERMEDIATE EDUCATION',
            title: 'Intermediate (MPC)',
            institution: 'Sri Chaitanya Junior Kalasala, Narayanaguda, Hyderabad',
            subtitle: 'Regd. No. 2561218942 · Sl. No. K262423 · Passed 22-04-2025',
            scoreLabel: 'GRAND TOTAL · GRADE',
            scoreValue: '916 / 1000 (91.6% · A)',
            memoStatus: 'MEMO ATTACHED',
            hasMemo: true,
            desc: 'Awarded the Intermediate Pass Certificate-cum-Memorandum of Marks (March 2025, MPC) by Telangana Board of Intermediate Education with 916 / 1000 marks (91.6%, A Grade).',
            metrics: [
                { k: 'GRAND TOTAL', v: '916 / 1000 (91.6%)' },
                { k: 'RESULT GRADE', v: 'A Grade (Distinction)' },
                { k: 'PASSING DATE', v: '22 Apr 2025 · CC 61265' }
            ],
            points: [
                'Mathematics A: 147 / 150 (1st Yr 75/75, 2nd Yr 72/75) · Mathematics B: 150 / 150 (75/75, 75/75)',
                'Physics: 147 / 150 (1st Yr 60/60, 2nd Yr 57/60, Practical 30/30)',
                'Chemistry: 148 / 150 (1st Yr 60/60, 2nd Yr 58/60, Practical 30/30)',
                'English (Part I): 161 / 200 (84 & 77) · Sanskrit (Part II): 163 / 200 (86 & 77) · Env. Edu: Qualified'
            ],
            tags: ['TGBIE Hyderabad', '916 / 1000', '91.6%', 'A Grade', 'MPC Stream', 'March 2025'],
            image: 'assets/memo-inter.png',
            file: 'assets/memo-inter.pdf'
        },
        {
            code: 'QUAL 04',
            header: 'CLASS X · APRIL 2023',
            theme: 'cyan',
            category: 'BOARD OF SECONDARY EDUCATION, TELANGANA',
            title: 'SSC (10th Standard)',
            institution: 'Sri Chaitanya High School, Barkatpura, Hyderabad',
            subtitle: 'Roll No. 2322132257 · English Medium · Issued: 10-05-2023',
            scoreLabel: 'CUMULATIVE GPA',
            scoreValue: '9.2 / 10 CGPA',
            memoStatus: 'MEMO ATTACHED',
            hasMemo: true,
            desc: 'Passed the Secondary School Certificate (SSC) Examination in April 2023 under the Board of Secondary Education, Telangana State, securing 9.2 CGPA and A+ across all co-curricular areas.',
            metrics: [
                { k: 'CGPA SCORE', v: '9.2 / 10 CGPA' },
                { k: 'EXAM SESSION', v: 'April 2023 (Regular)' },
                { k: 'CO-CURRICULAR', v: 'A+ Grade (All 4)' }
            ],
            points: [
                'First Language (Hindi): A1 (10 GP) · Third Language (English): A1 (10 GP) · Mathematics: A1 (10 GP)',
                'Second Language (Telugu): A2 (09 GP) · Science: A2 (09 GP) · Social Studies: B2 (07 GP)',
                'Co-Curricular Areas: A+ in Work & Computer Ed., Value Ed., Art & Cultural Ed., and Physical Ed.'
            ],
            tags: ['BSE Telangana', '9.2 CGPA', 'April 2023', 'A1 Maths & English', 'Regular'],
            image: 'assets/memo-ssc.png',
            file: 'assets/memo-ssc.pdf'
        }
    ];

    gridEl.innerHTML = '';
    const cardEls = QUALIFICATIONS_DATA.map((item, idx) => {
        const card = document.createElement('article');
        card.className = `qual-card ${item.theme === 'violet' ? 'theme-violet' : ''}`;
        card.dataset.idx = String(idx);
        card.setAttribute('tabindex', '0');
        card.setAttribute('role', 'button');
        card.setAttribute('aria-label', `View qualification and memo for ${item.title}`);
        card.innerHTML = `
            <div class="hc-top">
                <span>${item.header}</span>
                <span class="hc-dots">•••</span>
            </div>
            ${item.image ? `
            <div class="qual-visual" data-zoom-idx="${idx}" role="button" tabindex="0" aria-label="View ${item.title} document image">
                <img src="${item.image}" alt="${item.title} Memo Preview" loading="eager">
                <span class="qual-zoom-pill">VIEW IMAGE &#8599;</span>
            </div>` : ''}
            <div>
                <h3 class="hc-title">${item.title}</h3>
                <p class="qual-inst">${item.institution}</p>
            </div>
            <div class="qual-score-box">
                <div>
                    <span class="qual-score-k">${item.scoreLabel}</span>
                    <strong class="qual-score-v">${item.scoreValue}</strong>
                </div>
                <span class="qual-memo-badge ${item.hasMemo ? 'ready' : ''}">${item.memoStatus}</span>
            </div>
            <p class="qual-desc">${item.desc}</p>
            <span class="hc-cta">OPEN MARKS &amp; DETAILS &rarr;</span>
        `;
        gridEl.appendChild(card);
        return card;
    });

    const backdrop = document.getElementById('memo-popup-backdrop');
    const popupCard = document.getElementById('memo-popup-card');
    const mpCode = document.getElementById('mp-code');
    const mpCat = document.getElementById('mp-category');
    const mpTitle = document.getElementById('mp-title');
    const mpSub = document.getElementById('mp-subtitle');
    const mpImg = document.getElementById('mp-img');
    const mpZoomHint = document.getElementById('mp-zoom-hint');
    const mpEmpty = document.getElementById('mp-memo-empty');
    const mpLink = document.getElementById('mp-memo-link');
    const mpDesc = document.getElementById('mp-desc');
    const mpMetrics = document.getElementById('mp-metrics');
    const mpPoints = document.getElementById('mp-points');
    const mpTags = document.getElementById('mp-tags');

    const lightbox = document.getElementById('memo-lightbox');
    const mlbCode = document.getElementById('mlb-code');
    const mlbTitle = document.getElementById('mlb-title');
    const mlbImg = document.getElementById('mlb-img');
    const mlbOpenOrig = document.getElementById('mlb-open-orig');

    const count = QUALIFICATIONS_DATA.length;
    let activeIdx = 0;
    let modalOpen = false;
    let lightboxOpen = false;

    function openMemoLightbox(idx) {
        activeIdx = (idx + count) % count;
        const data = QUALIFICATIONS_DATA[activeIdx];
        if (!data || !data.image || !lightbox) return;
        mlbCode.textContent = data.code;
        mlbTitle.textContent = `${data.title} — Document Preview`;
        mlbImg.src = data.image;
        mlbImg.alt = `${data.title} Full Size Preview`;
        if (mlbOpenOrig) {
            mlbOpenOrig.href = data.file || data.image;
        }
        lightboxOpen = true;
        lightbox.classList.add('open');
        lightbox.setAttribute('aria-hidden', 'false');
        window.dispatchEvent(new CustomEvent('portfolio-modal-state', { detail: true }));
    }

    function closeMemoLightbox() {
        if (!lightbox) return;
        lightboxOpen = false;
        lightbox.classList.remove('open');
        lightbox.setAttribute('aria-hidden', 'true');
        if (!modalOpen) {
            window.dispatchEvent(new CustomEvent('portfolio-modal-state', { detail: false }));
        }
    }

    function openMemoPopup(idx) {
        activeIdx = (idx + count) % count;
        const data = QUALIFICATIONS_DATA[activeIdx];
        if (!data || !backdrop || !popupCard) return;

        popupCard.classList.toggle('theme-violet', data.theme === 'violet');
        mpCode.textContent = data.code;
        mpCat.textContent = data.category;
        mpTitle.textContent = data.title;
        mpSub.textContent = `${data.institution} · ${data.subtitle}`;

        const hasFile = Boolean(data.image);
        if (mpImg) {
            mpImg.src = hasFile ? data.image : '';
            mpImg.style.display = hasFile ? 'block' : 'none';
            mpImg.alt = `${data.title} Mark Memo`;
        }
        if (mpZoomHint) {
            mpZoomHint.style.display = hasFile ? 'block' : 'none';
        }
        if (mpEmpty) {
            mpEmpty.classList.toggle('visible', !hasFile);
        }
        if (mpLink) {
            mpLink.style.display = (data.file || data.image) ? 'inline-flex' : 'none';
            mpLink.href = data.file || data.image || '#';
        }

        mpDesc.textContent = data.desc;
        mpMetrics.innerHTML = data.metrics.map(m => `<div class="ap-metric"><span>${m.k}</span><strong>${m.v}</strong></div>`).join('');
        mpPoints.innerHTML = data.points.map(p => `<li>${p}</li>`).join('');
        mpTags.innerHTML = data.tags.map(t => `<span>${t}</span>`).join('');

        modalOpen = true;
        backdrop.classList.add('open');
        backdrop.setAttribute('aria-hidden', 'false');
        window.dispatchEvent(new CustomEvent('portfolio-modal-state', { detail: true }));
    }

    function closeMemoPopup() {
        if (!backdrop) return;
        modalOpen = false;
        backdrop.classList.remove('open');
        backdrop.setAttribute('aria-hidden', 'true');
        if (!lightboxOpen) {
            window.dispatchEvent(new CustomEvent('portfolio-modal-state', { detail: false }));
        }
    }

    cardEls.forEach(card => {
        const thumb = card.querySelector('.qual-visual');
        if (thumb) {
            thumb.addEventListener('click', e => {
                e.stopPropagation();
                openMemoLightbox(Number(thumb.dataset.zoomIdx));
            }, { signal });
            thumb.addEventListener('keydown', e => {
                if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    e.stopPropagation();
                    openMemoLightbox(Number(thumb.dataset.zoomIdx));
                }
            }, { signal });
        }
        card.addEventListener('click', () => openMemoPopup(Number(card.dataset.idx)), { signal });
        card.addEventListener('keydown', e => {
            if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                openMemoPopup(Number(card.dataset.idx));
            }
        }, { signal });
    });

    mpImg?.addEventListener('click', () => openMemoLightbox(activeIdx), { signal });
    document.getElementById('mlb-close')?.addEventListener('click', closeMemoLightbox, { signal });
    document.getElementById('mlb-prev')?.addEventListener('click', () => openMemoLightbox(activeIdx - 1), { signal });
    document.getElementById('mlb-next')?.addEventListener('click', () => openMemoLightbox(activeIdx + 1), { signal });
    lightbox?.addEventListener('click', e => {
        if (e.target === lightbox) closeMemoLightbox();
    }, { signal });

    document.getElementById('mp-close')?.addEventListener('click', closeMemoPopup, { signal });
    document.getElementById('mp-prev-btn')?.addEventListener('click', () => openMemoPopup(activeIdx - 1), { signal });
    document.getElementById('mp-next-btn')?.addEventListener('click', () => openMemoPopup(activeIdx + 1), { signal });
    backdrop?.addEventListener('click', e => {
        if (e.target === backdrop) closeMemoPopup();
    }, { signal });
    document.addEventListener('keydown', e => {
        if (lightboxOpen) {
            if (e.key === 'Escape') closeMemoLightbox();
            if (e.key === 'ArrowLeft') openMemoLightbox(activeIdx - 1);
            if (e.key === 'ArrowRight') openMemoLightbox(activeIdx + 1);
            return;
        }
        if (!modalOpen) return;
        if (e.key === 'Escape') closeMemoPopup();
        if (e.key === 'ArrowLeft') openMemoPopup(activeIdx - 1);
        if (e.key === 'ArrowRight') openMemoPopup(activeIdx + 1);
    }, { signal });
}

// ========== STANDARD PER-PAGE INITIALIZATION ==========
function mountPageModules(opts = {}) {
    disposeCurrentPage();
    const { signal } = activePageAbort;
    initPreloader(Boolean(opts.skipIntro));
    initCrystalScene(signal);
    initSubpageUI(signal);
    initSoundToggle(signal);
    initPortraitModal(signal);
    initAchievementsGallery(signal);
    initSkillsScene(signal);
    initProjectsGallery(signal);
    initQualificationsScene(signal);
    initQualificationsVault(signal);
    initInterestsScene(signal);
    initContactScene(signal);
    initHoloTiltCards(signal);
    initCursor(signal);
}

mountPageModules();
