// functions/stripe-webhook.js
// Netlify Function: recibe eventos de Stripe y activa/desactiva el premium en Firestore.

let db = null;
function getDB() {
    if (db) return db;
    const { initializeApp, cert, getApps } = require('firebase-admin/app');
    if (!getApps().length) {
        const serviceAccount = JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT);
        initializeApp({ credential: cert(serviceAccount) });
    }
    db = require('firebase-admin/firestore').getFirestore();
    return db;
}

exports.handler = async function (event) {
    if (event.httpMethod !== 'POST') {
        return { statusCode: 405, body: 'Method not allowed' };
    }

    const sig = event.headers['stripe-signature'] || event.headers['Stripe-Signature'];
    const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET;

    if (!sig || !webhookSecret) {
        console.warn('Webhook sin firma o STRIPE_WEBHOOK_SECRET no configurado');
        return { statusCode: 400, body: 'Missing signature or webhook secret' };
    }

    // La firma se valida sobre el body crudo (Netlify puede mandarlo en base64)
    const rawBody = event.isBase64Encoded
        ? Buffer.from(event.body, 'base64').toString('utf8')
        : event.body;

    const stripe = require('stripe')(process.env.STRIPE_SECRET_KEY);
    let stripeEvent;
    try {
        stripeEvent = stripe.webhooks.constructEvent(rawBody, sig, webhookSecret);
    } catch (err) {
        console.error('Firma de webhook inválida:', err.message);
        return { statusCode: 400, body: `Webhook Error: ${err.message}` };
    }

    console.log(`Webhook Stripe: ${stripeEvent.type}`);

    try {
        const firestore = getDB();
        const now = () => new Date().toISOString();

        switch (stripeEvent.type) {
            // Primer pago completado: activar premium
            case 'checkout.session.completed': {
                const session = stripeEvent.data.object;
                if (session.mode !== 'subscription') break;

                const userId = session.client_reference_id || session.metadata?.userId;
                if (!userId) {
                    console.warn('checkout.session.completed sin userId');
                    break;
                }

                await grantPremium(firestore, userId, {
                    stripeCustomerId: session.customer,
                    stripeSubscriptionId: session.subscription,
                });
                console.log(`Premium activado (checkout) para ${userId}`);
                break;
            }

            // Cada cobro exitoso (primero y renovaciones): extender hasta el fin del periodo pagado
            case 'invoice.paid': {
                const invoice = stripeEvent.data.object;
                const subscriptionId = getInvoiceSubscriptionId(invoice);
                const periodEnd = invoice.lines?.data?.[0]?.period?.end;
                if (!subscriptionId || !periodEnd) break;

                const ref = await findUserRef(firestore, subscriptionId, invoice.subscription_details?.metadata?.userId);
                if (!ref) {
                    console.warn(`invoice.paid: no encontré usuario para ${subscriptionId}`);
                    break;
                }

                await ref.set({
                    isPremium: true,
                    premiumUntil: new Date(periodEnd * 1000).toISOString(),
                    stripeSubscriptionId: subscriptionId,
                    updatedAt: now(),
                }, { merge: true });
                console.log(`Premium renovado hasta ${new Date(periodEnd * 1000).toISOString()} (${ref.id})`);
                break;
            }

            case 'customer.subscription.updated': {
                const subscription = stripeEvent.data.object;
                if (subscription.status === 'past_due' || subscription.status === 'unpaid' || subscription.status === 'canceled') {
                    const ref = await findUserRef(firestore, subscription.id, subscription.metadata?.userId);
                    if (ref) {
                        await ref.set({ isPremium: false, updatedAt: now() }, { merge: true });
                        console.log(`Suscripción ${subscription.status} para ${ref.id}`);
                    }
                }
                break;
            }

            case 'customer.subscription.deleted': {
                const subscription = stripeEvent.data.object;
                const ref = await findUserRef(firestore, subscription.id, subscription.metadata?.userId);
                if (ref) {
                    await ref.set({ isPremium: false, updatedAt: now() }, { merge: true });
                    console.log(`Suscripción cancelada para ${ref.id}`);
                }
                break;
            }

            default:
                console.log(`Evento no manejado: ${stripeEvent.type}`);
        }

        return { statusCode: 200, body: 'OK' };

    } catch (error) {
        // 500 hace que Stripe reintente el evento más tarde
        console.error('Error procesando webhook:', error.message);
        return { statusCode: 500, body: 'Processing error' };
    }
};

function getInvoiceSubscriptionId(invoice) {
    return invoice.subscription || invoice.parent?.subscription_details?.subscription || null;
}

async function findUserRef(firestore, subscriptionId, userIdHint) {
    if (userIdHint) return firestore.collection('users').doc(userIdHint);
    const snap = await firestore.collection('users')
        .where('stripeSubscriptionId', '==', subscriptionId)
        .limit(1)
        .get();
    return snap.empty ? null : snap.docs[0].ref;
}

// Activa premium sin acortar un premiumUntil que ya esté en el futuro
async function grantPremium(firestore, userId, extra) {
    const ref = firestore.collection('users').doc(userId);
    const snap = await ref.get();
    const current = snap.exists && snap.data().premiumUntil ? new Date(snap.data().premiumUntil) : null;

    const fallback = new Date();
    fallback.setMonth(fallback.getMonth() + 1);
    const until = current && current > fallback ? current : fallback;

    await ref.set({
        isPremium: true,
        premiumUntil: until.toISOString(),
        ...extra,
        updatedAt: new Date().toISOString(),
    }, { merge: true });
}
