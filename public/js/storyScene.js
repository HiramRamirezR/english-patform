// public/js/storyScene.js
// Historia entre módulos: escenas con texto y un fondo 3D (Three.js) que cambia de ánimo.
// Se muestra la primera vez que el alumno entra a un módulo, y el cierre al terminar el último.
// Si Three.js no carga, la historia se muestra igual, solo con texto y fondo de color.

const THREE_URL = 'https://unpkg.com/three@0.160.0/build/three.module.js';
const STORY_URL = '/data/story.json';

const MOODS = {
    camino:   { sky: 0x1e293b, light: 0xfef3c7, particles: null },
    niebla:   { sky: 0x334155, light: 0xcbd5e1, particles: 'mist' },
    bosque:   { sky: 0x14532d, light: 0xbbf7d0, particles: null },
    rio:      { sky: 0x0c4a6e, light: 0x7dd3fc, particles: null },
    tormenta: { sky: 0x1e1b4b, light: 0xa5b4fc, particles: 'rain' },
    fogata:   { sky: 0x3b1d0b, light: 0xfb923c, particles: 'sparks' },
    cumbre:   { sky: 0x0c4a6e, light: 0xfef08a, particles: 'snow' },
    luz:      { sky: 0x1e3a8a, light: 0xfef9c3, particles: 'sparks' }
};
const DEFAULT_MOOD = MOODS.camino;

// Escena 3D de fondo: montaña, luna y partículas según el ánimo de la escena
async function createStageScene(stage) {
    const THREE = await import(THREE_URL);
    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.domElement.style.cssText = 'position:absolute; inset:0; width:100%; height:100%; display:block;';
    stage.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(DEFAULT_MOOD.sky);
    scene.fog = new THREE.Fog(DEFAULT_MOOD.sky, 8, 22);

    const camera = new THREE.PerspectiveCamera(50, 1, 0.1, 100);
    camera.position.set(0, 1.2, 9);
    camera.lookAt(0, 1.4, 0);

    const ambient = new THREE.AmbientLight(0xffffff, 0.7);
    scene.add(ambient);
    const sun = new THREE.DirectionalLight(DEFAULT_MOOD.light, 1.1);
    sun.position.set(-3, 5, 4);
    scene.add(sun);

    // Montaña en capas
    const mountainMat = new THREE.MeshStandardMaterial({ color: 0x475569, flatShading: true, roughness: 0.9 });
    const snowMat = new THREE.MeshStandardMaterial({ color: 0xf1f5f9, flatShading: true });
    const big = new THREE.Mesh(new THREE.ConeGeometry(4.5, 7, 6), mountainMat);
    big.position.set(0, 0.2, -4);
    const peak = new THREE.Mesh(new THREE.ConeGeometry(1.4, 1.6, 6), snowMat);
    peak.position.set(0, 3.9, -4);
    const small = new THREE.Mesh(new THREE.ConeGeometry(3, 4, 6), mountainMat);
    small.position.set(-4, -0.8, -6);
    scene.add(big, peak, small);

    // Luna guía (Moon)
    const moon = new THREE.Mesh(
        new THREE.SphereGeometry(0.6, 24, 16),
        new THREE.MeshStandardMaterial({ color: 0xfef9c3, emissive: 0xfef9c3, emissiveIntensity: 1.2 })
    );
    moon.position.set(2.8, 3.2, -2);
    scene.add(moon);

    // Partículas: lluvia, nieve, chispas o niebla
    const COUNT = 140;
    const pos = new Float32Array(COUNT * 3);
    for (let i = 0; i < COUNT; i++) {
        pos[i * 3] = (Math.random() - 0.5) * 16;
        pos[i * 3 + 1] = Math.random() * 9 - 1;
        pos[i * 3 + 2] = (Math.random() - 0.5) * 10;
    }
    const pGeo = new THREE.BufferGeometry();
    pGeo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    const pMat = new THREE.PointsMaterial({ color: 0xffffff, size: 0.08, transparent: true, opacity: 0 });
    const points = new THREE.Points(pGeo, pMat);
    scene.add(points);

    let particleType = null;
    const setParticles = (type) => {
        particleType = type;
        pMat.opacity = type ? 0.8 : 0;
        const colors = { rain: 0x93c5fd, snow: 0xffffff, sparks: 0xfb923c, mist: 0xcbd5e1 };
        pMat.color.setHex(colors[type] || 0xffffff);
        pMat.size = type === 'rain' ? 0.05 : type === 'mist' ? 0.4 : 0.08;
        pMat.opacity = type === 'mist' ? 0.18 : type ? 0.8 : 0;
    };

    const target = { sky: new THREE.Color(DEFAULT_MOOD.sky), light: new THREE.Color(DEFAULT_MOOD.light) };
    const setMood = (name) => {
        const m = MOODS[name] || DEFAULT_MOOD;
        target.sky.setHex(m.sky);
        target.light.setHex(m.light);
        setParticles(m.particles);
    };

    const resize = () => {
        const w = stage.clientWidth || 320;
        const h = stage.clientHeight || 320;
        renderer.setSize(w, h, false);
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
    };
    resize();
    window.addEventListener('resize', resize);

    let raf = null;
    let last = performance.now();
    let elapsed = 0;
    const tick = () => {
        if (!stage.isConnected) { cleanup(); return; }
        raf = requestAnimationFrame(tick);
        const now = performance.now();
        const dt = Math.min((now - last) / 1000, 0.05);
        last = now;
        elapsed += dt;

        // Transición suave de color
        scene.background.lerp(target.sky, dt * 2);
        scene.fog.color.lerp(target.sky, dt * 2);
        sun.color.lerp(target.light, dt * 2);

        moon.position.y = 3.2 + Math.sin(elapsed * 0.6) * 0.15;
        camera.position.x = Math.sin(elapsed * 0.2) * 0.4;
        camera.lookAt(0, 1.4, 0);

        if (particleType) {
            const p = pGeo.attributes.position;
            const speed = particleType === 'rain' ? 6 : particleType === 'snow' ? 1 : particleType === 'sparks' ? -1.5 : 0.2;
            for (let i = 0; i < COUNT; i++) {
                p.array[i * 3 + 1] -= speed * dt;
                if (p.array[i * 3 + 1] < -1) p.array[i * 3 + 1] = 8;
                if (p.array[i * 3 + 1] > 8.5) p.array[i * 3 + 1] = -1;
            }
            p.needsUpdate = true;
        }

        renderer.render(scene, camera);
    };

    const cleanup = () => {
        if (raf) cancelAnimationFrame(raf);
        window.removeEventListener('resize', resize);
        renderer.dispose();
        renderer.forceContextLoss();
    };

    raf = requestAnimationFrame(tick);
    return { setMood, dispose: cleanup };
}

// Muestra una sección de la historia. Llama onDone al terminar o al saltar.
export async function playStory(section, { title = '', onDone = () => {} } = {}) {
    if (!section?.scenes?.length) { onDone(); return; }

    const overlay = document.createElement('div');
    overlay.style.cssText = 'position:fixed; inset:0; z-index:100000; background:#020617; font-family:"Outfit", sans-serif; overflow:hidden;';

    const stage = document.createElement('div');
    stage.style.cssText = 'position:absolute; inset:0; background:linear-gradient(#0f172a,#1e293b);';

    const card = document.createElement('div');
    card.style.cssText = 'position:absolute; left:50%; bottom:6vh; transform:translateX(-50%); width:min(560px,92%); background:rgba(15,23,42,0.88); border:1px solid rgba(255,255,255,0.12); border-radius:20px; padding:1.4rem 1.5rem; color:#e2e8f0; text-align:center; box-shadow:0 20px 60px rgba(0,0,0,0.5);';

    const heading = document.createElement('div');
    heading.textContent = title;
    heading.style.cssText = 'font-size:0.8rem; letter-spacing:0.12em; text-transform:uppercase; color:#7dd3fc; margin-bottom:0.6rem;';

    const en = document.createElement('p');
    en.style.cssText = 'font-size:1.15rem; font-weight:700; margin:0 0 0.4rem; color:#f8fafc;';

    const es = document.createElement('p');
    es.style.cssText = 'font-size:0.95rem; color:#94a3b8; margin:0 0 1.2rem; line-height:1.5;';

    const row = document.createElement('div');
    row.style.cssText = 'display:flex; gap:0.6rem; justify-content:center;';

    const skip = document.createElement('button');
    skip.textContent = 'Saltar';
    skip.style.cssText = 'padding:0.6rem 1.1rem; border-radius:99px; border:1px solid rgba(255,255,255,0.2); background:transparent; color:#cbd5e1; cursor:pointer; font-family:inherit;';

    const next = document.createElement('button');
    next.style.cssText = 'padding:0.6rem 1.6rem; border-radius:99px; border:none; background:linear-gradient(135deg,#22c55e,#16a34a); color:#fff; font-weight:700; cursor:pointer; font-family:inherit;';

    row.append(skip, next);
    card.append(heading, en, es, row);
    overlay.append(stage, card);
    document.body.appendChild(overlay);

    let sceneFx = null;
    createStageScene(stage).then(fx => {
        sceneFx = fx;
        if (current) fx.setMood(current.mood);
    }).catch(err => {
        console.warn('Sin escena 3D para la historia (texto solamente):', err);
    });

    let idx = 0;
    let current = null;
    const last = section.scenes.length - 1;

    const show = () => {
        current = section.scenes[idx];
        en.textContent = current.en;
        es.textContent = current.es;
        next.textContent = idx === last ? 'Continuar →' : 'Siguiente →';
        if (sceneFx) sceneFx.setMood(current.mood);
    };

    const close = () => {
        sceneFx?.dispose();
        overlay.remove();
        onDone();
    };

    next.onclick = () => {
        if (idx < last) { idx++; show(); } else { close(); }
    };
    skip.onclick = close;

    show();
}

// Decide qué historia mostrar al entrar a un módulo.
// - m1: la introducción (story.intro) antes del primer módulo.
// - mN (N>1): el interludio de entrada (story.interludes.mN).
// - m20 completado: el cierre (story.ending).
// Cada historia se muestra una sola vez por alumno (se guarda en localStorage).
export async function maybePlayStory({ uid, moduleId, moduleCompleted = false, onDone = () => {} } = {}) {
    if (!uid || !moduleId) { onDone(); return; }

    let story;
    try {
        const res = await fetch(STORY_URL);
        if (!res.ok) throw new Error('story.json no disponible');
        story = await res.json();
    } catch (err) {
        console.warn('No se pudo cargar la historia:', err);
        onDone();
        return;
    }

    const queue = [];
    if (moduleId === 'm1') queue.push({ key: 'intro', section: story.intro });
    if (story.interludes?.[moduleId]) queue.push({ key: `interlude_${moduleId}`, section: story.interludes[moduleId] });
    if (moduleId === 'm20' && moduleCompleted) queue.push({ key: 'ending', section: story.ending });

    const pending = queue.filter(item => item.section && localStorage.getItem(`moonsforest_story_${uid}_${item.key}`) !== 'true');
    if (!pending.length) { onDone(); return; }

    const playNext = (i) => {
        if (i >= pending.length) { onDone(); return; }
        const { key, section } = pending[i];
        localStorage.setItem(`moonsforest_story_${uid}_${key}`, 'true');
        playStory(section, { title: section.title || '', onDone: () => playNext(i + 1) });
    };
    playNext(0);
}
