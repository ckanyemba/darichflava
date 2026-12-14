# darichflava
My name is da rich flava, I own a moveable food truck, and cook where the functions are.

But that not enough, I want to also get online orders, food deliveries and related events. The problem is I am a small business, seeking growth, being based in Johannesburg taught me to expand.

Lets build a web application
client -> nextjs and vercel

server -> mongodb, vercel, google auth, expressjs, nodejs

---

## What is in here

| Folder | What it is |
| --- | --- |
| `client/` | Next.js site: menu, cart, checkout, order tracking, event quotes, truck stops, kitchen dashboard |
| `server/` | Express API with MongoDB and Google sign-in |

Customers pay by card through Yoco when they order. The kitchen only sees paid orders, and cancelling a paid order refunds it. Delivery is limited to the Johannesburg CBD (`DELIVERY_AREA` in `server/src/models.js`); customers confirm this themselves, so check the address before you start cooking.

## Run it on your computer

You need Node.js 22 or newer. Use two terminals:

```
cd server
npm install
npm run dev
```

```
cd client
npm install
npm run dev
```

Open http://localhost:3100. With no settings at all, the server uses a temporary database with a **sample** menu and sample stops, payments are simulated, and the sign-in box shows two "Dev" buttons (customer and kitchen). Everything is wiped when the server stops.

Run the API tests with `npm test` inside `server`.

## Put it online

1. **MongoDB Atlas**: create a cluster and copy its connection string. Vercel has no fixed IP addresses, so Atlas network access must allow `0.0.0.0/0`; use a strong database password.
2. **Google Cloud Console**: create an OAuth client of type "Web application". Under "Authorised JavaScript origins" add the client's web address (and `http://localhost` plus `http://localhost:3100` to test locally).
3. **Vercel, server project**: import this repo with root directory `server`, and set `MONGODB_URI`, `GOOGLE_CLIENT_ID`, `JWT_SECRET`, `ADMIN_EMAILS`, `SITE_URL` (the client's address), `YOCO_SECRET_KEY` and `YOCO_WEBHOOK_SECRET` (see `server/.env.example`). The server will not start if one of the required values is missing. Step 5 gives you the webhook secret; use any placeholder until then.
4. **Vercel, client project**: import the repo again with root directory `client`, and set `API_URL` to the server project's address. Redeploy the client if that address changes.
5. **Yoco**: get your keys in the Yoco App under Checkout API. Put `YOCO_SECRET_KEY` in `server/.env`, then run `npm run yoco:webhook -- https://your-server.vercel.app` inside `server`. Save the secret it prints as `YOCO_WEBHOOK_SECRET` in Vercel and redeploy. Start with the `sk_test_` key, then repeat this step with the `sk_live_` key to launch. Yoco must verify your domain before live keys work, and it does not support refunds on test payments.
6. Sign in with an email listed in `ADMIN_EMAILS`, open **Kitchen**, and add your real menu, prices, delivery fee and stops.
