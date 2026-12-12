# PostIt - Homework 4 (Vue + Node.js + PostgreSQL + JWT)

This is the **Homework 4** version of our project. Homework 1 and 2 were plain HTML/CSS/JavaScript
pages. Homework 3 rebuilt the frontend as a Vue + Vuex single-page application (SPA). Homework 4 kept
that frontend and added a **Node.js back-end** and a **PostgreSQL database**, so the posts are no longer
baked into the bundle but fetched at runtime by an authenticated user.

## 1. What this app is, in one paragraph

The app is a **single page** (`index.html`) that contains **one** Vue application. What the homework
calls "pages" are implemented as **views**: `HomeView`, `LoginView`, `SignupView` and
`ContactUsView`. A router (`vue-router`) decides which view is shown based on the URL. The **header and the
footer are outside the router**, so they are mounted once and stay on screen while only the middle part
changes. The posts live in **PostgreSQL** and reach the browser over HTTP from an Express server, and the
client holds a **JWT** to prove who it is.

The homework stated that a "page" *"might mean a view or a single page component (SPC); you should know
which one is better to use."*

We chose **views**, because the header and footer must appear on every page. If we had made independent
single page components, we would have copy-pasted the header for each one and they would have been separate
applications. With one app shell and a router, the header and footer are defined once and never re-rendered
when we navigate. We felt that this was cleaner, neater and also would be conserving load times aswell as
resource usage.

The front-end does not talk to the database at all. It talks to the back-end, which talks to the database.

```
browser (Vue, :5173)   ->   Express (Node, :3000)   ->   PostgreSQL (:5432)
```

---

## 2. How to run it

This app has **two** processes and a database. All three have to be up.

Requirements: **Node.js** (LTS), **npm** and **PostgreSQL**.

### 2.1 The database, once

Create the database by hand. The back-end creates the tables itself on every start, so only the
database itself has to exist. The back-end README has the full steps.

```bash
sudo -u postgres psql -c "ALTER USER postgres WITH PASSWORD 'your_password';"
sudo -u postgres createdb wad-ba-db
```

### 2.2 The back-end

```bash
cd node-backend
npm install            # only needed the first time, or after package.json changes
npm run dev            # nodemon, restarts on save
```

It prints `Server running on port 3000`. Check it with:

```bash
curl localhost:3000/health      # {"ok":true}
```

### 2.3 The front-end

```bash
cd vue-app
npm install            # only needed the first time, or after package.json changes
npm run dev
```

Then open the URL that the terminal prints. It is **not** `http://localhost:5173/`, it is:

```
http://localhost:5173/wad-ba-project/
```

The `/wad-ba-project/` part is not a typo. It comes from `base` in `vite.config.js` (explained in
section 9).

Other commands:

| Command | What it does |
|---|---|
| `npm run dev` | Starts the development server with hot reload. Use this while coding. |
| `npm run build` | Builds the production version into `dist/`. |
| `npm run preview` | Serves the built `dist/` locally, to check the production build. |

Useful URLs while developing:

- `http://localhost:5173/wad-ba-project/` is the home page (the feed, protected)
- `http://localhost:5173/wad-ba-project/#/login` is the login page
- `http://localhost:5173/wad-ba-project/#/signup` is the signup page
- `http://localhost:5173/wad-ba-project/#/contactus` is the contact us page

The example users are `sandra@example.com` and `arnold@example.com`, both with the password
`Parool_123`. Those come from `node-backend/db/data/users.json` and are seeded into the database the
first time the back-end runs.

---

## 3. Where everything is

```
vue-app/
|-- index.html                  The ONLY html file. Holds <div id="app">.
|-- vite.config.js              Build config. Contains `base: '/wad-ba-project/'`.
|-- package.json                Dependencies and the npm scripts.
|-- README.md                   This file. How the front-end fits together.
|
|-- public/                     Files copied as-is into the build. Served from the site root.
|   `-- res/images/             All the pictures (avatars and post photos).
|
`-- src/
    |-- main.js                 Entry point. Creates the app, installs store + router, mounts.
    |-- App.vue                 The shell: <AppHeader /> + <RouterView /> + <AppFooter />.
    |
    |-- api/
    |   `-- index.js            request() helper. Knows the back-end url, attaches the JWT.
    |
    |-- assets/
    |   `-- main.css            ALL the styling. Ported from Homework 2's res/css/index.css.
    |
    |-- data/
    |   `-- posts.json          UNUSED since Homework 4. Kept as a record of the old shape.
    |
    |-- utils/
    |   `-- assets.js           asset() helper. Fixes image paths for GitHub Pages.
    |
    |-- router/
    |   `-- index.js            URL to view mapping + the auth guard.
    |
    |-- store/
    |   `-- index.js            The Vuex global store. Holds the token and the posts.
    |
    |-- components/             Reusable pieces, used by more than one view.
    |   |-- app_header.vue      Header + navigation links (Task 2).
    |   |-- app_footer.vue      Page footer with copyright (Task 3).
    |   `-- post_item.vue       One post card, wrapped in a RouterLink.
    |
    `-- views/                  Route-level components, one per "page".
        |-- home_view.vue       The feed (rows 1, 5).
        |-- login_view.vue      The login page (row 4).
        |-- signup_view.vue     The signup page (row 3).
        `-- contactus_view.vue   The contact us page (row 2).
```

### Which file to open for what

| I want to... | Open |
|---|---|
| change what a post looks like | `src/components/post_item.vue` |
| add or change a page | `src/router/index.js` plus a new file in `src/views/` |
| change the header or the nav links | `src/components/app_header.vue` |
| change the footer | `src/components/app_footer.vue` |
| change any styling | `src/assets/main.css` |
| change what the store holds | `src/store/index.js` |
| change the back-end url or the JWT header | `src/api/index.js` |
| change a page the user can reach | `src/router/index.js` (`meta` on the routes) |

### The difference between `components/` and `views/`

- A **view** is a component that the **router** shows. It owns a whole page. `home_view`, `login_view`,
  `signup_view` and `contactus_view` are views.
- A **component** is a reusable piece that a view (or another component) puts on screen.
  `app_header`, `app_footer` and `post_item` are components.

This naming is a convention from the official Vue style guide. It lets anyone open the folder and
immediately see which files are pages and which are building blocks.

---

## 4. How a page is put together

```
index.html
`-- <div id="app">                     <- the mount point, from index.html
    `-- App.vue                        <- the shell
        |-- <AppHeader />              <- always visible (Task 2)
        |-- <RouterView />             <- ONLY this part changes with the URL
        |   |-- HomeView     when URL is #/           (row 1, 5)
        |   |-- LoginView    when URL is #/login      (row 4)
        |   |-- SignupView   when URL is #/signup     (row 3)
        |   `-- ContactUsView when URL is #/contactus (row 2)
        `-- <AppFooter />              <- always visible (Task 3)
```

`HomeView` then renders one `<PostItem>` per post, inside `<main class="feed">`.

**Why the header and footer are in `App.vue` and not in the views:** `App.vue` is mounted once. The
router only replaces what is inside `<RouterView />`. So navigating between pages destroys and recreates only
the middle, and the header/footer never unmount. That is the entire answer to Tasks 2 and 3 ("the header
should be a component that appears on both pages").

---

## 5. Which routes are protected

The homework requires two things: the home page must only be reachable by a logged in user (row 1), and the
a post and add post pages must not be reachable either (row 14). The router does that with `meta` and one
`beforeEach` guard in `src/router/index.js`.

| Route | Name | `meta` | Why |
|---|---|---|---|
| `/` | `home` | `requiresAuth` | row 1, the feed is private |
| `/login` | `login` | `guestOnly` | a logged in user has no use for it |
| `/signup` | `signup` | `guestOnly` | a logged in user has no use for it |
| `/contactus` | `contactus` | none | row 2, the homework says it is NOT protected |

The guard runs before every navigation and returns a redirect object when the check fails:

```js
if (to.meta.requiresAuth && !store.getters.isLoggedIn) {
  return { name: 'login', query: { redirect: to.fullPath } }
}
```

Remembering `redirect` is why the login page can send the user back to the page they actually asked for,
instead of always dropping them on the feed.

**This guard is not the security.** It only checks that a token exists, and it runs in the user's browser, so
anyone can skip it with `curl`. The real check is the `authenticateToken` middleware in the back-end, which
verifies the signature on every protected request. Delete the guard and the app still works but looks broken for a
moment. Delete the middleware and the data is public.

---

## 6. The data flow

The posts are **not** hard-coded in the templates and they are **not** in the store at build time any more.
They come from PostgreSQL, through the back-end, at runtime.

```
PostgreSQL          posts and users tables
        |  SQL, run by the Express route
        v
node-backend/server.js      GET /posts returns JSON
        |  HTTP, with the JWT in the Authorization header
        v
src/api/index.js            request('/posts') unwraps the JSON
        |
        |  called from a store action
        v
src/store/index.js          state.posts = [ ...posts ]
        |
        |  read through a getter
        v
HomeView                    posts = store.getters.allPosts
        |  v-for, passing only an id
        v
PostItem (prop: postId)     post = store.getters.postById(postId)
        |
        v
the template                {{ post.text }}, {{ formattedDate }}
```

Why `PostItem` still receives only an **id** and not the whole post object: Homework 3 asked for a post
that "relies on the Vuex global store to acquire/fetch its content information". Passing an id and looking the
post up in the store keeps that literally true even though the data now comes from a database. The component
fetches its own content from the global store instead of being handed it by its parent.

### The four layers of Vuex

| Layer | Lives in | Purpose | Rule |
|---|---|---|---|
| **state** | `state: () => ({ ... })` | The actual data, plus the token. | Must be a **function**, so each store instance gets its own object. |
| **getters** | `getters: { ... }` | Read-only, cached access to state. | Use a getter that returns a function for lookups by id. |
| **mutations** | `mutations: { ... }` | The **only** place state may be changed. | Must be **synchronous**. |
| **actions** | `actions: { ... }` | The layer components call. May be async. | Commits mutations, and is where `fetch` lives. |

Components always go **component -> action -> mutation -> state**.

In Homework 3 the action layer looked like a pointless extra step, because every action only committed a
mutation. In Homework 4 it is where the HTTP request lives, and not one component had to learn that HTTP
exists. That is the whole reason the layer was there from the start.

### Where the token lives

The JWT is kept in `localStorage` and read back into the store's `state` when the app starts, so a refresh does
not log the user out. A JWT is stateless, the server keeps no session, so the client is the only place the token
can be.

The trade-off is XSS. Any script running on the page can read `localStorage`. The safer option is an httpOnly cookie,
which JavaScript cannot read, but then the browser attaches it automatically and you need CSRF protection instead. For a
course project `localStorage` is the pragmatic choice, and being able to say that is a better answer than pretending it
is perfect.

---

## 7. What the back-end has to do

The front-end calls eight endpoints. Every one of them answers with JSON, never HTML, which is what the homework means
by "we will be dealing only with JSON data format".

| Method | Path | Protected | What it does |
|---|---|---|---|
| `POST` | `/auth/signup` | no | check the email is new, insert the user with a hashed password, return a JWT |
| `POST` | `/auth/login` | no | check the password, return a JWT |
| `GET` | `/posts` | yes | every post, newest first |
| `GET` | `/posts/:id` | yes | one post, for the a post page |
| `POST` | `/posts` | yes | create a post, the author comes from the token |
| `PUT` | `/posts/:id` | yes | update the body of one post |
| `DELETE` | `/posts/:id` | yes | delete one post |
| `DELETE` | `/posts` | yes | delete every post, for the delete all button |

"Protected" means the route sits behind `authenticateToken`, which reads `Authorization: Bearer <token>`,
verifies the signature and calls `next()`. Without a valid token every one of those returns **401** and the handler
never runs.

The full back-end is documented in `node-backend/README.md`.

---

## 8. Conventions used in this code

- **Comments are in English** and explain *why* a line exists, not just what it does.

- **`snake_case` filenames** for components and views (`app_header.vue`, `home_view.vue`). The import path
  must match the filename **character for character**, because Linux is case-sensitive, so `AppHeader.vue` and
  `app_header.vue` are different files. If you add a file, keep this convention.

- **`<script setup>` only**, no Options API. Everything a template needs is declared at the top level of
  `<script setup>`.

- **One `<script>` block per file.** A plain `<script>` block's top-level variables are **not** visible to the
  template, which is a common source of "undefined" bugs. If you need something in the template, it goes in
  `<script setup>`.

- **All styling in one file** (`src/assets/main.css`), not `<style scoped>` blocks. This keeps the Homework 1
  CSS selectors (descendant, child, adjacent sibling, general sibling) working across components.

- **Every request goes through `src/api/index.js`.** No component and no action calls `fetch` directly, and no file
  outside `api/index.js` mentions the back-end url or the `Authorization` header.

---

## 9. Adding a new post

The add post "page" is not built yet, so there is no page to do this from. The back-end route
already exists and works, `POST /posts`, so only the front-end is missing.

The old way, editing `src/data/posts.json`, **no longer works**. The file is not imported by anything since
Homework 4, it is only kept as a record of what the data used to look like.

The form only asks for the body. The date is not sent, because `posts.created_ts` has `DEFAULT now()` and the
database stamps it. That is the note under Figure 3 in the homework.

---

## 10. Deployment (GitHub Pages)

```bash
npm run build          # produces dist/
npm install -D gh-pages
npx gh-pages -d dist   # publishes dist/ to the gh-pages branch
```

Then in GitHub: **Settings > Pages > Source > `gh-pages` branch**.

The site is served from `https://<user>.github.io/wad-ba-project/`, which is exactly what
`base: '/wad-ba-project/'` in `vite.config.js` matches. If the repository is ever renamed, `base` must be
updated to match, or the deployed site will be blank.

Two warnings for Homework 4, because the app is no longer static:

- **`API_URL` in `src/api/index.js` points at `localhost:3000`.** A deployed GitHub Pages site is served over
  **https**, and a browser refuses to call an `http` back-end from an `https` page. So the deployed front-end will load
  but every request will fail. Homework 4 is discussed locally, so we left it as `localhost` on purpose.
- **The old Homework 1/2 static pages at the repository root are not deployed any more.** A GitHub Pages site serves
  exactly one thing, so the Vue build replaces the old site at that URL.
