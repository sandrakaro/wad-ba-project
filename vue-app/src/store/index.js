/**
 * store/index.js is the Vuex global store.
 *
 * This is where the posts actually live now. No template contains post text or a
 * like count. HomeView asks the store for the list of posts, and every PostItem
 * asks the store for its own post by id. That is Task 4.1.
 *
 * Vuex is a global store because main.js installs it with app.use(store), which
 * provides it to every component in the tree. So any component can call useStore()
 * and get the same instance with the same data. That is why pressing like in one
 * post will update the count that another component reads.
 *
 * The four parts of a store and the rule for each:
 *   state     the data itself
 *   getters   read-only, cached access to the data
 *   mutations the ONLY place the data may be changed, and they must be synchronous
 *   actions   the layer components call, may be async, they commit mutations
 *
 * The flow is always component -> action -> mutation -> state. The extra action
 * layer looks pointless today because nothing is async, but it is what lets us
 * swap the local json for a real api call later without touching a component.
*/
import { createStore } from 'vuex'
import { request } from '../api'

export default createStore({

  /**
   * ### state ###
   * state has to be a FUNCTION, not a plain object.
   *
   * Vuex calls this function once per store instance, so each instance gets its
   * own fresh object. A plain object literal would be shared module state, which
   * causes bugs in tests and in server side rendering where two apps would end up
   * editing the same array.
  */
  state: () => ({
    /**
     * The posts are no longer imported from a json file: they come from the
     * database through the API. The array starts empty and fetchPosts fills it.
     *
     * This is the one place where Homework 4 changes the data flow. In Homework 3
     * the data was baked into the bundle at build time, now it arrives at runtime,
     * so there is a loading state and a possible network error to handle.
    */
    posts: [],
    /**
     * The token is read back from localStorage so a page refresh does not log you
     * out. A JWT is stateless, the server keeps no session, so the client must
     * keep the token itself.
     *
     * localStorage.getItem returns null when the key is missing, which is exactly
     * the "not logged in" value. JSON.parse of a missing key would throw, so we
     * fall back to the string 'null' first.
    */
    token: localStorage.getItem('token') || null,
    user: JSON.parse(localStorage.getItem('user') || 'null')
  }),

  /**
   * ### getters ###
   * Getters are like computed properties for the store. They are cached and only
   * recomputed when their dependency changes, so templates can use them freely
   * without worrying about performance.
   */
  getters: {

    // Plain getter: returns the whole array. Cached, so reading it from ten
    // PostItem components is cheap.
    allPosts: state => state.posts,

    /**
     * This getter RETURNS A FUNCTION, which is a different thing from the one
     * above. A normal getter cannot take an argument, so to look something up by a
     * value we only know at runtime (the id of the post we want) the getter has to
     * return a function that takes that id.
     *
     * The catch: a getter that returns a function is NOT cached, because Vuex
     * cannot know which argument it will be called with next. That is fine here,
     * find() over ten objects is nothing.
     *
     * It is basically "SELECT * FROM posts WHERE id = ?".
    */
    postById: state => id => state.posts.find(post => post.id === id),

     /**
     * isLoggedIn is what the router guard and the templates check. !! turns null
     * into false and a token string into true.
     *
     * It deliberately does NOT verify the token. That is the backend's job: the
     * guard only decides which page to show. A tampered token passes this getter
     * and then gets a 401 from every protected endpoint, which is the correct
     * outcome, no data leaks.
     */
    isLoggedIn: state => !!state.token,
    // The logged in user's { id, email }, from the login/signup response.
    authUser: state => state.user

  },

  /**
   * ### mutations ###
   * Mutations are the only place state may be changed. They MUST be synchronous.
   * That is a hard Vuex rule, not a style preference: the devtools take a snapshot
   * after every mutation, and it can only do that reliably if the mutation has
   * finished by the time it returns.
   */
  mutations: {

    /**
     * (Task 4.2 - like button): The mutation
     * that increases one post's like count.
     * 
    */
    toggleLike(state, postId) {
      const post = state.posts.find(p => p.id === postId);
      if (post) {
        // If the post isn't yet liked, let's set it to true and add a like 
        if (!post.isLiked) {
          post.likes++;
          post.isLiked = true;
        } else {
          // If it was already liked, let's take the like away and set it to false
          post.likes--;
          post.isLiked = false;
        }
      }
    },

    /**
     * (Task 4.3 - reset likes button): the mutation that sets every post's
     * like count back to zero goes here.
    */
    resetAllLikes(state) {
      state.posts.forEach(post => {
        post.likes = 0;
        post.isLiked = false;
      });
    },

    DELETE_ALL_POSTS(state) {
        state.posts = [];
    },

    /**
     * ### Homework 4: auth mutations ###
     * Same rules as above: synchronous, and the only place these fields change.
     * These are Arnold's, rows 1 and 5.
    */
    SET_AUTH(state, { token, user }) {
      state.token = token
      state.user = user
    },

    CLEAR_AUTH(state) {
      state.token = null
      state.user = null
    },

    /**
     * SET_POSTS is row 5a, the home page filling the feed.
     * It REPLACES the whole array, which is right for a full refetch of the feed.
    */
    SET_POSTS(state, posts) {
      state.posts = posts
    },

    // The mutations for the add post "page" and the "a post" "page" are
    // here. The add post "page" has to add one post. The "a post" "page" has to
    // fetch one post, update it and delete it.
    ADD_POST(state,post) {
        state.posts.unshift(post) // push adds to the end, we want new posts at the top so we use unshift
    },

    /**
     * Inserts a post into state.posts or updates it in place if a post with
     * the same id already exists. Normalizes field names so components always
     * see consistent `text` and `createdAt` properties regardless of whether the
     * payload uses camelCase or database snake_case (`post_text`, `created_ts`).
     */
    UPSERT_POST(state, post) {
      const normalized = {
        ...post, // Copies all existing properties from post into normalized
        text: post.text ?? post.post_text ?? '', // Uses post.text if present, otherwise falls back to post.post_text (SQL column name), or an empty string '' if both are null or undefined.
        createdAt: post.createdAt ?? post.created_ts // Uses post.createdAt if present, otherwise falls back to post.created_ts (SQL column name).
      }
      // Look up by id so updating an existing post replaces that entry rather than creating a duplicate card in the feed.
      const index = state.posts.findIndex(p => p.id === normalized.id) // Searches state.posts for an item with the same id and returns its array index (or -1 if not found).
      if (index !== -1) {
        state.posts[index] = normalized // Replaces the existing post at index with the updated normalized post.
      } else {
        state.posts.push(normalized) // Appends the new normalized post to the end of state.posts.
      }
    },

    /**
     * Removes a single post from state.posts by id after the backend confirms
     * deletion. Using filter returns a new array without mutating in place.
     */
    DELETE_POST(state, postId) {
      // Replaces state.posts with a new array containing every post whose id does not equal postId.
      state.posts = state.posts.filter(p => p.id !== postId) 
    }

  },

  /**
   * ### actions ###
   * Actions are the layer a component actually calls. They cannot change state
   * themselves, they commit a mutation. That sounds like a pointless extra step,
   * but it is where an api call would go: the action awaits the response and then
   * commits the result. The component never has to know the difference.
   */
  actions: {

    /**
     * (Task 4.2 / 4.3): each action only needs to commit its mutation.
     * 
    */
    likePost({ commit }, postId) {
      commit('toggleLike', postId);
    },
    resetLikes({ commit }) {
      commit('resetAllLikes');
    },
    

    /**
     * ### Homework 4: actions that actually do async work ###
     *
     * This is where the action layer finally earns its keep. In Homework 3 each
     * action only committed a mutation, which looked like a pointless extra step.
     * Now fetch() lives here, and the components still call dispatch() with the
     * same style of name and never learn that HTTP exists.
    */

    // Signup and login do the same thing to the store: save the token and user.
    // They are separate actions only because they call different endpoints.
    async signup({ commit }, credentials) {
      const data = await request('/auth/signup', { method: 'POST', body: credentials })
      commit('SET_AUTH', data)
      localStorage.setItem('token', data.token)
      localStorage.setItem('user', JSON.stringify(data.user))
    },

    async login({ commit }, credentials) {
      const data = await request('/auth/login', { method: 'POST', body: credentials })
      commit('SET_AUTH', data)
      localStorage.setItem('token', data.token)
      localStorage.setItem('user', JSON.stringify(data.user))
    },

    logout({ commit }) {
      commit('CLEAR_AUTH')
      // localStorage must be cleared by hand: it is not part of Vuex state, so
      // CLEAR_AUTH cannot reach it. Forget this and a refresh logs you back in.
      localStorage.removeItem('token')
      localStorage.removeItem('user')
    },

    /**
     * Fetches every post, row 5a. The home page calls this on mount.
     */
    async fetchPosts({ commit, state }) {
      const posts = await request('/posts', { token: state.token })
      commit('SET_POSTS', posts)
    },

    async deleteAllPosts({ commit, state }) {
        await request('/posts', { method: 'DELETE', token: state.token })
        commit('DELETE_ALL_POSTS')
    },

    async reseedPosts({ commit, state }) {
        await request('/posts/reseed', { method: 'POST', token: state.token })
        const posts = await request('/posts', { token: state.token })
        commit('SET_POSTS', posts)
    },

    // The actions for the add post "page" and the "a post" "page" are
    // here. The add post "page" has to create one post. The "a post" "page" has
    // to fetch one post, update it and delete it.

    // { text } is what makes the text valid json
    // if we remove the body: ... here, it will be rejected (400 bad request)
    async addPost({ commit, state }, text) {
        const post = await request('/posts', { method: 'POST', body: { text }, token: state.token })
        // requesting to add a post returns the json of the post with all details (id, date etc)
        commit('ADD_POST', post)
    },

    /**
     * Fetches a single post by id from the backend API (row 11).
     * Normalizes the response fields, stores the post in Vuex via UPSERT_POST,
     * and returns it so post_view.vue can populate its edit input.
     */
    async fetchPost({ commit, state }, postId) {
      // Sends a GET /posts/:id request with the user's JWT token and waits for the parsed response.
      const data = await request(`/posts/${postId}`, { token: state.token })
      const normalized = {
        ...data, // Copies all fields from data.
        text: data.text ?? data.post_text ?? '', // Ensures text is populated from text, post_text, or ''.
        createdAt: data.createdAt ?? data.created_ts // Ensures createdAt is populated from createdAt or created_ts.
      }
      commit('UPSERT_POST', normalized) // Commits UPSERT_POST so the fetched post is stored/updated in state.posts.
      return normalized
    },

    /**
     * Updates an existing post's text on the backend via PUT /posts/:id (row 12).
     * Falls back to the submitted `text` if the response omits it, commits the
     * updated post to the store, and returns the normalized post object.
     */
    async updatePost({ commit, state }, { id, text }) {
      const data = await request(`/posts/${id}`, { // Sends an API request to /posts/:id.
        method: 'PUT',
        body: { text }, // Sends { text } as the JSON request body.
        token: state.token // Attaches the JWT Authorization header via request().
      })
      // Starts normalizing the updated post response.
      const normalized = {
        ...data, // Copies all properties returned by the server.
        text: data.text ?? data.post_text ?? text, // Uses data.text, then data.post_text, or falls back to the text argument that was just sent.
        createdAt: data.createdAt ?? data.created_ts // Ensures createdAt is set from createdAt or created_ts.
      }
      commit('UPSERT_POST', normalized) // Updates the post in Vuex state.posts.
      return normalized
    },

    /**
     * Permanently deletes a post on the backend via DELETE /posts/:id (row 13)
     * and then removes it from state.posts so the feed stays in sync.
     */
    async deletePost({ commit, state }, postId) {
      await request(`/posts/${postId}`, { // Sends a request to /posts/:id and waits for it to finish.
        method: 'DELETE',
        token: state.token // Passes the JWT token for authentication.
      })
      commit('DELETE_POST', postId) // Removes the deleted post from Vuex state.posts.
    },

  }
})
