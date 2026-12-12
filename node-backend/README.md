# Info about backend and db

## Setting up the db and .env
Use DBeaver or pgAdmin to interact with postgres.

If running the server (npm run dev) has errors, check that you installed/updated all required dependencies listed in server.js / package.json.

Database should be created by hand, server.js only creates tables (users and posts) in the designated db according to schema.sql. Preferably name the db wad-ba-db so everyone has the same db name.

Create a .env file and copy-paste the .env.example format, replace [username] (usually postgres) and the [password] with the ones for your local postgres. If you named the db something else, you also have to change the db name (wad-ba-db) at the end of the connection string.

Also add the JWT secret to .env once we add support for it.

If you have issues with port 3000, just add PORT=xxxx (your chosen port) to your .env file. Using it is already implemented in the code. Postgres still runs on it's regular port, PORT is the node server port.

## Example data
Example users are in ./db/data/users.json. Example posts are in posts.json in the same folder (the posts' content is taken from figures in the hw document). This corresponds to the fact that we have a users table and a posts table in our db. Check schema.sql to see which attributes an entity has in each table.

Example users have the password Password_123 (as seen in users.json). Actual data (e.g. users and their passwords) will not be saved as json, they will be added directly to db (where we only keep the password hash).
