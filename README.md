# Eazypg

Find a paying guest room by city, rent and sharing, see what moving in costs, and book a visit with the owner. Owners list their PG, answer visit requests and pause the listing when they're full.

## Run it

You need Node 22.13 or newer. There is nothing else to install: the database is a file in `data/`.

```bash
npm install
npm run dev
```

Open http://localhost:3000.

## Put it online

It is one Node server that serves both the site and its API.

```bash
npm run build
npm start
```

There is also a `Dockerfile`. Any host that runs Node or Docker will do, as long as it has a **persistent disk**: accounts, listings, visits and uploaded photos all live in `DATA_DIR`. Hosts that only serve static files won't work.

| Variable | Default | Use |
| --- | --- | --- |
| `PORT` | `3000` | Port to listen on |
| `DATA_DIR` | `data` | Folder for the database and uploads. Point it at the persistent disk and back it up. |
| `TRUST_PROXY` | not set | Set to `1` when the host puts one HTTPS proxy in front, so sign-in cookies are marked secure and rate limits see real addresses |

## Sample listings

A new install starts with 12 sample PGs. Nobody can sign in to the account that owns them.

```bash
npm run samples -- give you@example.com
```

```bash
npm run samples -- remove
```

The first hands them to your account so you can try answering requests. The second deletes them before you launch.

## Where things are

- `src/`: the site (React). Colours and type are at the top of `src/styles.css`.
- `server/`: the API and database.
- `shared/options.js`: cities, room types and amenities. Add a city here and it appears everywhere.
- `test/`: run with `npm test`.

Photos in `public/photos` are from Unsplash.
