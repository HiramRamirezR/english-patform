# Integración Stripe - Moonsforest Premium

El flujo es: botón en `mapa.html` → `functions/stripe-checkout.js` crea una sesión de Stripe Checkout y devuelve su URL → el alumno paga en la página de Stripe → Stripe avisa a `functions/stripe-webhook.js` → el webhook pone `isPremium: true` en Firestore.

## Seguridad: no pegues las claves en el chat

Las claves secretas (`sk_...`) y el secret del webhook (`whsec_...`) van **solo** en las variables de entorno de Netlify. No las pegues en chats ni en archivos del repositorio.

## 1. Cuenta y claves

1. Entra a https://dashboard.stripe.com (activa la cuenta: para cobrar en México necesitas completar los datos del negocio y una cuenta bancaria).
2. Modo **Test** mientras pruebas (interruptor "Test mode").
3. **Developers → API keys** → copia la **Secret key** (`sk_test_...`).

## 2. Producto y precio

1. **Product catalog → + Add product**
2. Nombre: `Moonsforest Premium`
3. Precio: `100` · Moneda: `MXN` · Recurrente: **Monthly**
4. Guarda y copia el **Price ID** (`price_...`).

## 3. Webhook

1. **Developers → Webhooks → + Add endpoint**
2. Endpoint URL: `https://TU-DOMINIO/.netlify/functions/stripe-webhook` (usa el dominio real donde está desplegado el sitio)
3. Eventos a seleccionar:
   - `checkout.session.completed`
   - `invoice.paid`
   - `customer.subscription.updated`
   - `customer.subscription.deleted`
4. Guarda y copia el **Signing secret** (`whsec_...`).

## 4. Variables de entorno en Netlify

Netlify → tu sitio → **Site configuration → Environment variables**:

| Variable | Valor |
|----------|-------|
| `STRIPE_SECRET_KEY` | `sk_test_...` (o `sk_live_...` al pasar a producción) |
| `STRIPE_PRICE_ID` | `price_...` |
| `STRIPE_WEBHOOK_SECRET` | `whsec_...` del endpoint de Stripe |
| `SITE_URL` | URL pública del sitio, sin `/` al final |
| `FIREBASE_SERVICE_ACCOUNT` | JSON completo de la cuenta de servicio de Firebase |

Después de cambiar variables, vuelve a desplegar el sitio.

## 5. Reglas de Firestore

Las reglas de `firestore.rules` impiden que el alumno cambie `isPremium`, `premiumUntil` y los IDs de cobro. Hay que publicarlas:

```powershell
firebase deploy --only firestore:rules
```

## 6. Probar (modo test)

1. Entra a `mapa.html` con una cuenta de alumno y haz clic en "Quiero acceso completo".
2. Te lleva a Stripe Checkout. Usa un email real tuyo.
3. Tarjeta de prueba: `4242 4242 4242 4242` · CVC `123` · Fecha `12/34` (cualquier fecha futura).
4. Al terminar, vuelves a `mapa.html?payment=success`.
5. En Firestore, el documento `users/{uid}` debe tener `isPremium: true` y `premiumUntil` (puede tardar unos segundos: es lo que hace el webhook; recarga si no aparece).
6. En Stripe → Developers → Webhooks verifica que los envíos salgan con código `200`. Si ves `500`, revisa los logs de la función en Netlify.

## Notas

- Si cambias la URL del webhook o las claves, el webhook de Stripe debe apuntar al mismo sitio que `SITE_URL`.
- Cuando todo funcione en test, repite los pasos 1–4 en modo **Live** (claves `sk_live_...`, nuevo producto y nuevo webhook en live).
- `functions/mercadopago.js` ya no tiene su dependencia instalada; si no vas a usar Mercado Pago, puedes borrarlo junto con `MERCADOPAGO.md`.
