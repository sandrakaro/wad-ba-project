// beforehand, required modules must be installed and
// a .env file set up with the same format as .env.example
console.log("Starting server...")

// ------------------- Step 1: Requirements -------------------

// Required modules (npm install ...)
const express = require('express');
const cors = require('cors');
require('dotenv').config();
const { Pool } = require('pg');

// Required modules for JWT authentication (npm install jsonwebtoken)
const jwt = require('jsonwebtoken');

// Required modules for password hashing (no install needed)
const crypto = require('crypto');
const { promisify } = require('util');
const scrypt = promisify(crypto.scrypt);

// Modules for reading files/filepaths (no install needed)
const fs = require('fs');
const path = require('path');


// ------------------- Step 2: Pool (connecting to database) -------------------

// Starting the server
const port = process.env.PORT || 3000; // uses the port defined in .env, or 3000 if not defined

const app = express();
app.use(cors());
// The express.json() function is a built-in middleware function in Express. 
// It parses incoming requests with JSON payloads and is based on body-parser.
app.use(express.json());
const pool = new Pool({ connectionString: process.env.DATABASE_URL });

// Fail fast if the JWT secret is missing. Without it jwt.sign() throws a confusing
// error on the first signup, long after startup.
if (!process.env.JWT_SECRET) {
  console.error('JWT_SECRET is missing from .env');
  process.exit(1);
}


//------------------- Step 3: Functions -------------------

// Function to initialize the database from schema.sql; must be called last
async function initializeDatabase() {
  const sql = fs.readFileSync(path.join(__dirname, 'db', 'schema.sql'), 'utf8');
  await pool.query(sql);
}

// Functions for processing passwords
async function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString('hex');
  const key = await scrypt(password, salt, 64);
  return `${salt}:${key.toString('hex')}`;
}

async function verifyPassword(password, stored) {
  const [salt, hash] = stored.split(':');
  const key = await scrypt(password, salt, 64);
  return crypto.timingSafeEqual(Buffer.from(hash, 'hex'), key);
}

// authenticateToken is Express middleware: it runs BEFORE the handler of every
// protected route. It either calls next() (request continues) or answers 401 itself.
// This is the real security layer. The Vue route guard only hides pages in the
// browser. Anyone can call this API with curl, so the check must live here too.
function authenticateToken(req, res, next) {
  // Standard format: "Authorization: Bearer <token>".
  const header = req.headers.authorization || '';
  const [scheme, token] = header.split(' ');
  if (scheme !== 'Bearer' || !token) {
    return res.status(401).json({ error: 'Missing or malformed Authorization header' });
  }
  try {
    // verify() checks the signature AND the exp claim.
    // The payload we signed at login comes back as req.user = { id, email, iat, exp }.
    req.user = jwt.verify(token, process.env.JWT_SECRET);
    next();
  } catch (err) {
    return res.status(401).json({ error: 'Invalid or expired token' });
  }
}

// Function to seed the database with example data (from ./db/data) if the db is empty
async function seedDatabase() {
  const { rows } = await pool.query(
    'SELECT (SELECT count(*) FROM users) AS u, (SELECT count(*) FROM posts) AS p'
  );
  if (Number(rows[0].u) > 0 || Number(rows[0].p) > 0) return; // make sure row count is 0 for both
  // NB count(*) returns a string in postgres so we convert to number before checks

  // Requirements here, because we don't need them if we already have data in the db
  const users = require('./db/data/users.json');
  const posts = require('./db/data/posts.json');

  const ids = {};
  for (const u of users) {
    const r = await pool.query(
      'INSERT INTO users (full_name, email, password_hash) VALUES ($1, $2, $3) RETURNING id',
      [u.fullName, u.email, await hashPassword(u.password)]
    );
    ids[u.email] = r.rows[0].id;
  }

  for (const p of posts) {
    if (!ids[p.authorEmail]) throw new Error('Unknown author email: ' + p.authorEmail);
    await pool.query(
      'INSERT INTO posts (author_id, post_text, likes, created_ts) VALUES ($1, $2, $3, $4)',
      [ids[p.authorEmail], p.text, p.likes ?? 0, p.createdAt]
    );
  }
  console.log('Database seeded with example data');
}

async function reseedPosts() {
    const { rows } = await pool.query(
    'SELECT (SELECT count(*) FROM users) AS u, (SELECT count(*) FROM posts) AS p'
  );
  if (Number(rows[0].u) === 0 || Number(rows[0].p) > 0) return false; // make sure users already exist, but posts are empty, otherwise return false
  // NB count(*) returns a string in postgres so we convert to number before checks

  // Requirements here, because we don't need them if we already have data in the db
  const posts = require('./db/data/posts.json');

  // find all users in the db and create a map with email as the key and id as the value
  const { rows: users } = await pool.query('SELECT id, email FROM users AS u');
  const ids = Object.fromEntries(users.map(u => [u.email, u.id]));


  for (const p of posts) {
    if (!ids[p.authorEmail]) throw new Error('Unknown author email: ' + p.authorEmail); // in case a user was deleted (although we don't have an endpoint for that)
    await pool.query(
      'INSERT INTO posts (author_id, post_text, likes, created_ts) VALUES ($1, $2, $3, $4)',
      [ids[p.authorEmail], p.text, p.likes ?? 0, p.createdAt]
    );
  }

  console.log('Database posts table reseeded with example data');
  return true; // if reseeding was successful
}


// ------------------- Step 4: Routes -------------------

// routes go here with a slash (signup, login, posts CRUD)
// example with health:
app.get('/health', (req, res) => res.json({ ok: true }));

// POST /auth/signup, register a new user and return a JWT.
// The homework: check whether the user exists, if not insert, create a JWT, return it.
app.post('/auth/signup', async (req, res) => {
  
  const { email, password } = req.body || {};
  
  if (!email || !password) {
    return res.status(400).json({ error: 'Email and password are required' });
  }

  // UNIQUE on users.email already blocks duplicates, but we check first so we can
  // answer with a readable 409 instead of a raw postgres constraint error.
  const existing = await pool.query('SELECT id FROM users WHERE email = $1', [email]);

  if (existing.rowCount > 0) {
    return res.status(409).json({ error: 'A user with this email already exists' });
  }

  // The schema requires full_name NOT NULL, but the signup form only asks for email
  // and password. We derive a display name from the email local part.
  const fullName = email.split('@')[0];
  
  const inserted = await pool.query(
    'INSERT INTO users (full_name, email, password_hash) VALUES ($1, $2, $3) RETURNING id, email',
    [fullName, email, await hashPassword(password)]
  );

  const user = inserted.rows[0];

  // A JWT payload is only base64. Due to this everyone can read it. Never put the password
  // or the hash in here!
  const token = jwt.sign({ id: user.id, email: user.email }, process.env.JWT_SECRET, {
    expiresIn: '1h'
  });

  res.status(201).json({ token, user });

});

// POST /auth/login, check the credentials and return a JWT.
app.post('/auth/login', async (req, res) => {

  const { email, password } = req.body || {};

  if (!email || !password) {
    return res.status(400).json({ error: 'Email and password are required' });
  }

  const { rows } = await pool.query(
    'SELECT id, email, password_hash FROM users WHERE email = $1',
    [email]
  );

  // Same message for "no such user" and "wrong password" on purpose: telling them
  // apart would let an attacker discover which emails are registered!
  
  if (rows.length === 0) {
    return res.status(401).json({ error: 'Invalid email or password' });
  }

  let ok = false;

  try {
    ok = await verifyPassword(password, rows[0].password_hash);
  } catch (err) {
    // timingSafeEqual throws when the buffers differ in length, which happens if
    // the stored hash is malformed. Treat that as "wrong password", not a crash.
    ok = false;
  }

  if (!ok) {
    return res.status(401).json({ error: 'Invalid email or password' });
  }

  const token = jwt.sign({ id: rows[0].id, email: rows[0].email }, process.env.JWT_SECRET, {
    expiresIn: '1h'
  });

  res.json({ token, user: { id: rows[0].id, email: rows[0].email } });

});

// Registers an HTTP GET route at /auth/me, runs the authenticateToken middleware first to verify the JWT and set req.user, 
// and defines an async handler receiving req (request) and res (response).
app.get('/auth/me', authenticateToken, async (req, res) => {
  try {
    const { rows } = await pool.query( // Runs a parameterized SQL query against PostgreSQL via pool and destructures the returned rows array.
      'SELECT id, full_name, email FROM users WHERE id = $1',
      [req.user.id] // Supplies the authenticated user's id (from the verified JWT payload) as parameter $1.
    );

    if (rows.length === 0) { // Checks whether no matching user record was found in the database.
      return res.status(404).json({ error: 'User not found' });
    }

    // Sends HTTP 200 OK with the first (and only) user row as a JSON object.
    res.json(rows[0]);
  } catch (err) {
    console.error('Fetching current user failed:', err);
    res.status(500).json({ error: 'Failed to fetch current user' });
  }
});

// ------------------- Posts CRUD -------------------
// Every route below is protected: without a valid Bearer token the middleware
// answers 401 and the handler never runs.
// GET /posts, all posts, newest first.
// The aliases matter: the Vue side reads post.text and post.createdAt, so aliasing
// here keeps the database columns snake_case and the browser camelCase, with no
// renaming logic in between.
app.get('/posts', authenticateToken, async (req, res) => {

  const { rows } = await pool.query(
    `SELECT p.id,
            p.post_text  AS text,
            p.created_ts AS "createdAt",
            p.likes,
            p.author_id  AS "authorId",
            u.email      AS "authorEmail"
       FROM posts p
       JOIN users u ON u.id = p.author_id
      ORDER BY p.created_ts DESC`
  );

  res.json(rows);

});

// GET /posts/:id, one post, needed by the "a post" page.
app.get('/posts/:id', authenticateToken, async (req, res) => {

  const id = Number(req.params.id);

  if (!Number.isInteger(id)) {
    return res.status(400).json({ error: 'Post id must be an integer' });
  }

  const { rows } = await pool.query(
    `SELECT p.id, p.post_text AS text, p.created_ts AS "createdAt", p.likes,
            p.author_id AS "authorId", u.email AS "authorEmail"
       FROM posts p JOIN users u ON u.id = p.author_id
      WHERE p.id = $1`,
    [id]
  );

  if (rows.length === 0) return res.status(404).json({ error: 'Post not found' });

  res.json(rows[0]);

});

// POST /posts, create a post. The author comes from the token, never from the
// body, otherwise anyone could post as somebody else.
app.post('/posts', authenticateToken, async (req, res) => {

  const { text } = req.body || {};

  if (typeof text !== 'string' || !text.trim()) {
    return res.status(400).json({ error: 'Post body is required' });
  }

  // created_ts is NOT passed: the column has DEFAULT now(), so the database stamps
  // the date itself. That is why the add post page only sends the body.
  try {
    const { rows } = await pool.query(
      `INSERT INTO posts (author_id, post_text)
      VALUES ($1, $2)
      RETURNING id, post_text AS text, created_ts AS "createdAt", likes,
                author_id AS "authorId"`,
      [req.user.id, text.trim()]
    );

    res.status(201).json(rows[0]);

  } catch (err) {
    console.error('Adding post failed:',err);

    res.status(500).json({ error: 'Failed to add post' });
  }

});

// PUT /posts/:id, update the body of one post.
app.put('/posts/:id', authenticateToken, async (req, res) => {

  const id = Number(req.params.id);
  const { text } = req.body || {};

  if (!Number.isInteger(id)) {
    return res.status(400).json({ error: 'Post id must be an integer' });
  }

  if (typeof text !== 'string' || !text.trim()) {
    return res.status(400).json({ error: 'Post body is required' });
  }

  const { rows } = await pool.query(
    `UPDATE posts SET post_text = $1
      WHERE id = $2
      RETURNING id, post_text AS text, created_ts AS "createdAt", likes,
                author_id AS "authorId"`,
    [text.trim(), id]
  );

  if (rows.length === 0) return res.status(404).json({ error: 'Post not found' });

  res.json(rows[0]);

});

// DELETE /posts/:id, delete one post.
app.delete('/posts/:id', authenticateToken, async (req, res) => {

  const id = Number(req.params.id);

  if (!Number.isInteger(id)) {
    return res.status(400).json({ error: 'Post id must be an integer' });
  }

  const { rowCount } = await pool.query('DELETE FROM posts WHERE id = $1', [id]);
  if (rowCount === 0) return res.status(404).json({ error: 'Post not found' });

  res.status(204).end(); // 204 = success, no body

});

// DELETE /posts, delete ALL posts (home page "delete all" button).
app.delete('/posts', authenticateToken, async (req, res) => {

  await pool.query('TRUNCATE posts RESTART IDENTITY CASCADE'); // we don't need delete all, since we don't need to rollback, and truncate is faster
  // cascade means if we create any dependent tables (e.g. comments), we delete those too
  // restarts identity starts posting from index 1 again
  
  res.status(204).json({ message: 'All posts deleted' });
});

// POST /posts/reseed, restore default posts (home page "restore default posts" button).
app.post('/posts/reseed', authenticateToken, async (req, res) => {
  try {
    const seeded = await reseedPosts();
    if (!seeded) {
      return res.status(409).json({ error: 'Posts table is not empty or author user not found' }); // posts already exist (or user was deleted)
    }
    res.status(201).json({ message: 'Default posts restored' });
  } catch (err) {
    console.error('Reseed failed:', err);
    res.status(500).json({ error: 'Failed to restore default posts' });
  }
});


//------------------- Step 5: Starting the database and server -------------------

initializeDatabase()
  .then(() => seedDatabase())
  .then(() => app.listen(port, () => console.log('Server running on port ' + port)))
  .catch((err) => {
    console.error('DB init failed:', err);
    process.exit(1);
  });