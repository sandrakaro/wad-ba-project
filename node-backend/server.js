// beforehand, required modules must be installed and
// a .env file set up with the same format as .env.example
console.log("Starting server...")

// ------------------- Step 1: Requirements -------------------

// Required modules (npm install ...)
const express = require('express');
const cors = require('cors');
require('dotenv').config();
const { Pool } = require('pg');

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


// ------------------- Step 4: Routes -------------------

// routes go here with a slash (signup, login, posts CRUD)
// example with health:
app.get('/health', (req, res) => res.json({ ok: true }));
//  Handling HTTP requests code will go here  


//------------------- Step 5: Starting the database and server -------------------

initializeDatabase()
  .then(() => seedDatabase())
  .then(() => app.listen(port, () => console.log('Server running on port ' + port)))
  .catch((err) => {
    console.error('DB init failed:', err);
    process.exit(1);
  });