// functions/stripe-checkout.js
// Netlify Function: crea una sesión de Stripe Checkout (suscripción mensual).
// Devuelve la URL de Checkout; el frontend solo tiene que redirigir a ella.

exports.handler = async function (event) {
    if (event.httpMethod !== 'POST') {
        return json(405, { error: 'Method not allowed' });
    }

    try {
        const { userId, userName, email } = JSON.parse(event.body || '{}');

        if (!userId || !email) {
            return json(400, { error: 'userId y email requeridos' });
        }

        const { STRIPE_SECRET_KEY, STRIPE_PRICE_ID } = process.env;
        if (!STRIPE_SECRET_KEY || !STRIPE_PRICE_ID) {
            return json(500, { error: 'Stripe no configurado (falta STRIPE_SECRET_KEY o STRIPE_PRICE_ID)' });
        }

        const stripe = require('stripe')(STRIPE_SECRET_KEY);
        const SITE_URL = (process.env.SITE_URL || 'https://moonsforest.netlify.app').replace(/\/$/, '');

        const session = await stripe.checkout.sessions.create({
            mode: 'subscription',
            payment_method_types: ['card'],
            customer_email: email,
            line_items: [{ price: STRIPE_PRICE_ID, quantity: 1 }],
            client_reference_id: userId,
            metadata: { userId, userName: userName || 'Estudiante' },
            // La suscripción también lleva el userId para que los webhooks de suscripción sepan a quién pertenecen
            subscription_data: { metadata: { userId } },
            success_url: `${SITE_URL}/mapa.html?payment=success`,
            cancel_url: `${SITE_URL}/mapa.html?payment=cancelled`,
        });

        return json(200, { url: session.url });

    } catch (error) {
        console.error('Error creando sesión Stripe:', error.message);
        return json(500, { error: error.message });
    }
};

function json(statusCode, body) {
    return {
        statusCode,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
    };
}
