// functions/create-evaluation.js
// Netlify Function: valida y registra la evaluación semanal de un alumno premium.
// Solo esta función puede crear documentos en "evaluations" (las reglas de Firestore lo bloquean al navegador).
//
// POST /.netlify/functions/create-evaluation
// Header: Authorization: Bearer <Firebase ID token>
// Body: { action: 'check' }  -> valida premium y cupo semanal
//       { action: 'create', moduleId, lessonId, fileName, audioUrl, transcript } -> crea el documento

const WEEK_MS = 7 * 24 * 60 * 60 * 1000;

let db = null;
let adminAuth = null;
function init() {
    if (db) return;
    const { initializeApp, cert, getApps } = require('firebase-admin/app');
    if (!getApps().length) {
        const serviceAccount = JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT);
        initializeApp({ credential: cert(serviceAccount) });
    }
    db = require('firebase-admin/firestore').getFirestore();
    adminAuth = require('firebase-admin/auth').getAuth();
}

function json(statusCode, body) {
    return { statusCode, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) };
}

exports.handler = async function (event) {
    if (event.httpMethod !== 'POST') {
        return json(405, { error: 'Method not allowed' });
    }

    try {
        init();

        // 1. Identificar al alumno con su token de Firebase
        const authHeader = event.headers.authorization || event.headers.Authorization || '';
        const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7) : null;
        if (!token) return json(401, { error: 'Sesión no válida. Inicia sesión de nuevo.' });

        const decoded = await adminAuth.verifyIdToken(token);
        const uid = decoded.uid;

        // 2. Verificar que sea premium y su acceso no haya vencido
        const userSnap = await db.collection('users').doc(uid).get();
        const user = userSnap.exists ? userSnap.data() : {};
        const premiumUntil = user.premiumUntil ? new Date(user.premiumUntil) : null;
        const isPremium = user.isPremium === true && premiumUntil && premiumUntil > new Date();
        if (!isPremium) {
            return json(403, { error: 'Necesitas Moonsforest Premium para enviar evaluaciones.' });
        }

        // 3. Cupo: 1 audio cada 7 días
        // Se filtra en memoria para no requerir un índice compuesto en Firestore (son pocos documentos por alumno)
        const since = Date.now() - WEEK_MS;
        const evalsSnap = await db.collection('evaluations').where('userId', '==', uid).get();
        const lastSent = evalsSnap.docs
            .map(d => d.data().createdAt?.toMillis?.() || 0)
            .filter(t => t > since)
            .sort((a, b) => b - a)[0];

        const nextAllowed = lastSent ? new Date(lastSent + WEEK_MS) : null;
        const quotaFull = Boolean(nextAllowed);

        const body = JSON.parse(event.body || '{}');

        if (body.action === 'check') {
            if (quotaFull) {
                return json(429, {
                    error: `Ya enviaste tu audio de esta semana. Podrás enviar otro a partir del ${nextAllowed.toLocaleDateString('es-MX')}.`,
                });
            }
            return json(200, { ok: true });
        }

        if (body.action === 'create') {
            if (quotaFull) {
                return json(429, { error: 'Ya enviaste tu audio de esta semana.' });
            }

            const { moduleId, lessonId, fileName, audioUrl, transcript } = body;
            if (!moduleId || !lessonId || !fileName || !audioUrl) {
                return json(400, { error: 'Faltan datos de la evaluación.' });
            }
            // El archivo debe estar en la carpeta del propio alumno
            if (!String(fileName).startsWith(`evaluations/${uid}/`)) {
                return json(403, { error: 'Archivo no válido.' });
            }

            const { FieldValue } = require('firebase-admin/firestore');
            const created = await db.collection('evaluations').add({
                userId: uid,
                moduleId: String(moduleId),
                lessonId: String(lessonId),
                status: 'pending',
                audioUrl: String(audioUrl),
                fileName: String(fileName),
                transcript: Array.isArray(transcript) ? transcript.slice(0, 100) : [],
                createdAt: FieldValue.serverTimestamp(),
                premium: true,
            });

            return json(200, { ok: true, id: created.id });
        }

        return json(400, { error: 'Acción no válida.' });

    } catch (error) {
        console.error('Error en create-evaluation:', error.message);
        return json(500, { error: 'No pudimos registrar tu evaluación. Intenta de nuevo.' });
    }
};
