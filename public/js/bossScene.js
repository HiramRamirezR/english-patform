// public/js/bossScene.js
// Escena 3D del jefe final (Three.js). Se carga solo cuando aparece un jefe.
// Si Three.js no carga o el navegador no tiene WebGL, devuelve controles vacíos
// y el jefe sigue funcionando solo con texto y corazones.

const THREE_URL = 'https://unpkg.com/three@0.160.0/build/three.module.js';
const SCENE_HEIGHT = 220;
const BASE_COLOR = 0x4d7c0f;

export async function createBossScene(parent, { name = 'Guardián de la Cumbre' } = {}) {
    const noop = { hit() {}, miss() {}, defeat() {}, lose() {} };
    if (!parent || typeof window === 'undefined') return noop;

    let THREE;
    try {
        THREE = await import(THREE_URL);
    } catch (err) {
        console.warn('No se pudo cargar Three.js. El jefe seguirá sin escena 3D.', err);
        return noop;
    }

    const wrap = document.createElement('div');
    wrap.className = 'boss-scene';
    wrap.style.cssText = `position:relative; width:100%; height:${SCENE_HEIGHT}px; margin-bottom:1rem; border-radius:16px; overflow:hidden; background:linear-gradient(#0f172a,#1e293b);`;

    const label = document.createElement('div');
    label.textContent = name;
    label.style.cssText = 'position:absolute; top:8px; left:12px; color:#e2e8f0; font-weight:700; font-size:0.9rem; z-index:1;';
    wrap.appendChild(label);
    parent.prepend(wrap);

    let renderer;
    try {
        renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    } catch (err) {
        console.warn('WebGL no disponible. El jefe seguirá sin escena 3D.', err);
        wrap.remove();
        return noop;
    }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.domElement.style.cssText = `display:block; width:100%; height:${SCENE_HEIGHT}px;`;
    wrap.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.fog = new THREE.Fog(0x0f172a, 6, 14);

    const camera = new THREE.PerspectiveCamera(45, 1, 0.1, 50);
    camera.position.set(0, 0.6, 6);
    camera.lookAt(0, 0.2, 0);

    scene.add(new THREE.AmbientLight(0x94a3b8, 0.8));
    const key = new THREE.DirectionalLight(0xffffff, 1.2);
    key.position.set(2, 4, 5);
    scene.add(key);

    // Cuerpo: una roca facetada con ojos brillantes y cuernos
    const boss = new THREE.Group();
    const bodyMat = new THREE.MeshStandardMaterial({ color: BASE_COLOR, roughness: 0.8, flatShading: true });
    boss.add(new THREE.Mesh(new THREE.DodecahedronGeometry(1.1, 0), bodyMat));

    const eyeMat = new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x38bdf8, emissiveIntensity: 1.5 });
    [-0.35, 0.35].forEach(x => {
        const eye = new THREE.Mesh(new THREE.SphereGeometry(0.14, 16, 12), eyeMat);
        eye.position.set(x, 0.2, 0.95);
        boss.add(eye);
    });

    const hornMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, flatShading: true });
    [-0.6, 0.6].forEach(x => {
        const horn = new THREE.Mesh(new THREE.ConeGeometry(0.2, 0.7, 6), hornMat);
        horn.position.set(x, 1.1, 0);
        horn.rotation.z = -x * 0.6;
        boss.add(horn);
    });
    scene.add(boss);

    // Partículas para aciertos y errores
    const N = 60;
    const pos = new Float32Array(N * 3);
    const vel = new Float32Array(N * 3);
    const pGeo = new THREE.BufferGeometry();
    pGeo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    const pMat = new THREE.PointsMaterial({ color: 0x4ade80, size: 0.12, transparent: true, opacity: 0 });
    scene.add(new THREE.Points(pGeo, pMat));

    let burstT = 1;
    const burst = (color) => {
        pMat.color.setHex(color);
        for (let i = 0; i < N; i++) {
            pos[i * 3] = 0; pos[i * 3 + 1] = 0.2; pos[i * 3 + 2] = 0.5;
            vel[i * 3] = (Math.random() - 0.5) * 3;
            vel[i * 3 + 1] = Math.random() * 2.5;
            vel[i * 3 + 2] = (Math.random() - 0.5) * 1.5;
        }
        burstT = 0;
    };

    // Estado de animación
    let state = 'idle';       // idle | defeated | lost
    let shake = 0;            // temblor tras un acierto o error
    let lunge = 0;            // empuje hacia la cámara tras un error
    let flashT = 0;           // destello de color
    let flashColor = BASE_COLOR;
    let last = performance.now();
    let elapsed = 0;

    const resize = () => {
        const w = wrap.clientWidth || 320;
        renderer.setSize(w, SCENE_HEIGHT, false);
        camera.aspect = w / SCENE_HEIGHT;
        camera.updateProjectionMatrix();
    };
    resize();
    window.addEventListener('resize', resize);

    const cleanup = () => {
        window.removeEventListener('resize', resize);
        renderer.dispose();
        renderer.forceContextLoss();
    };

    const tick = () => {
        // Si la lección cambió y la escena ya no está en pantalla, se libera
        if (!wrap.isConnected) { cleanup(); return; }
        requestAnimationFrame(tick);

        const now = performance.now();
        const dt = Math.min((now - last) / 1000, 0.05);
        last = now;
        elapsed += dt;

        if (state === 'idle') {
            boss.position.y = Math.sin(elapsed * 2) * 0.08;
            boss.rotation.y = Math.sin(elapsed * 0.8) * 0.25;
        } else if (state === 'defeated') {
            boss.rotation.y += dt * 4;
            boss.scale.multiplyScalar(1 - dt * 0.8);
        } else if (state === 'lost') {
            boss.rotation.x = Math.min(boss.rotation.x + dt * 2, 1.4);
        }

        shake = Math.max(0, shake - dt * 3);
        boss.position.x = (Math.random() - 0.5) * shake * 0.3;

        lunge = Math.max(0, lunge - dt * 2.5);
        boss.position.z = lunge;

        flashT = Math.max(0, flashT - dt * 2);
        bodyMat.color.setHex(BASE_COLOR).lerp(new THREE.Color(flashColor), flashT);

        if (burstT < 1) {
            burstT = Math.min(1, burstT + dt * 1.4);
            for (let i = 0; i < N; i++) {
                pos[i * 3] += vel[i * 3] * dt;
                pos[i * 3 + 1] += vel[i * 3 + 1] * dt - 2 * dt * burstT;
                pos[i * 3 + 2] += vel[i * 3 + 2] * dt;
            }
            pGeo.attributes.position.needsUpdate = true;
            pMat.opacity = 1 - burstT;
        }

        renderer.render(scene, camera);
    };
    requestAnimationFrame(tick);

    return {
        hit() {
            if (state !== 'idle') return;
            shake = 0.8;
            flashColor = 0x4ade80;
            flashT = 1;
            burst(0x4ade80);
        },
        miss() {
            if (state !== 'idle') return;
            lunge = 0.9;
            shake = 1;
            flashColor = 0xef4444;
            flashT = 1;
            burst(0xef4444);
        },
        defeat() {
            state = 'defeated';
            burst(0xfacc15);
        },
        lose() {
            state = 'lost';
        }
    };
}
