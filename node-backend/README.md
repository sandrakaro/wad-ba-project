# Info about backend and db

The Express server for Homework 4. It owns the database, the password hashing and the JWT, and it answers
only JSON. The front-end README covers the Vue side.

## Setting up the db and .env

Use DBeaver or pgAdmin to interact with postgres.

If running the server (npm run dev) has errors, check that you installed/updated all required dependencies listed in server.js / package.json.

Database should be created by hand, server.js only creates tables (users and posts) in the designated db according to schema.sql. Preferably name the db wad-ba-db so everyone has the same db name.

Create a .env file and copy-paste the .env.example format, replace [username] (usually postgres) and the [password] with the ones for your local postgres. If you named the db something else, you also have to change the db name (wad-ba-db) at the end of the connection string.

The JWT secret is now used, so it has to be set. Generate one with:

```bash
node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
```

If you have issues with port 3000, just add PORT=xxxx (your chosen port) to your .env file. Using it is already implemented in the code. Postgres still runs on it's regular port, PORT is the node server port.

The .env file is in .gitignore and must never be committed. .env.example is the committed template and
must keep placeholders only.

### Creating the database

Postgres is installed with apt. On Ubuntu the postgres role has no password at first, and it only accepts
connections from the local postgres linux user, so the password has to be set once before the node server can
connect over TCP:

```bash
sudo -u postgres psql -c "ALTER USER postgres WITH PASSWORD 'your_password';"
sudo -u postgres createdb wad-ba-db
```

Avoid `@ : / ? #` in the password, because those have a meaning inside the connection string url and would
have to be percent encoded.

Check the connection before starting the server:

```bash
psql "postgres://postgres:your_password@localhost:5432/wad-ba-db" -c "select current_user;"
```

## Tables

Both tables are created automatically every time the server starts, from schema.sql, which uses
`CREATE TABLE IF NOT EXISTS`. That is what the homework means by "any table required for your App should be
created automatically when you run your back-end App". Only the database itself is made by hand.

| Table | Columns |
|---|---|
| `users` | `id`, `full_name`, `email` (unique), `password_hash` |
| `posts` | `id`, `author_id` (foreign key to users), `created_ts`, `post_text`, `likes` |

`posts.author_id` references `users.id`, so a post cannot exist without its author. Deleting a user who still has
posts is refused by the database:

```
ERROR: update or delete on table "users" violates foreign key constraint "author_fk"
```

`created_ts` has `DEFAULT now()`, which is why the add post page only sends the body and never a date.

## Routes

Every route answers JSON. The ones marked protected sit behind `authenticateToken`.

| Method | Path | Protected | What it does |
|---|---|---|---|
| `GET` | `/health` | no | `{"ok":true}`, to check the server is up |
| `POST` | `/auth/signup` | no | 400 when a field is missing, 409 when the email exists, 201 with a token |
| `POST` | `/auth/login` | no | 401 when the password is wrong, 200 with a token |
| `GET` | `/posts` | yes | every post, newest first |
| `GET` | `/posts/:id` | yes | 404 when the id does not exist |
| `POST` | `/posts` | yes | 201 with the created row |
| `PUT` | `/posts/:id` | yes | 404 when the id does not exist |
| `DELETE` | `/posts/:id` | yes | 204, or 404 when the id does not exist |
| `DELETE` | `/posts` | yes | 204, deletes every post |

## Security

Only JWT is used, which is what the homework requires.

The password is never stored. `hashPassword()` in server.js makes a random salt and runs `crypto.scrypt`, and stores
`salt:hash`. `verifyPassword()` splits it again and compares with `crypto.timingSafeEqual`, so the comparison does
not leak how much of the hash matched.

The token is signed with `JWT_SECRET` and expires after one hour. The payload is `{ id, email }` and nothing else,
because a JWT payload is only base64 and anyone holding the token can read it. The password and the hash never go
inside it.

`authenticateToken` reads `Authorization: Bearer <token>`, calls `jwt.verify` and puts the payload on `req.user`.
A missing, tampered or expired token gets 401 and the handler never runs. That is the real security boundary. The Vue
router guard only decides which page to show and is skipped entirely by curl.

The author of a new post is taken from `req.user.id` and never from the request body, so a user cannot post as
somebody else.

## Example data

Example users are in ./db/data/users.json. Example posts are in posts.json in the same folder (the posts' content is taken from figures in the hw document). This corresponds to the fact that we have a users table and a posts table in our db. Check schema.sql to see which attributes an entity has in each table.

Example users have the password Parool_123 (as seen in users.json). Actual data (e.g. users and their passwords) will not be saved as json, they will be added directly to db (where we only keep the password hash).

The seed only runs when both tables are empty, so restarting the server does not add the example data a second time.
