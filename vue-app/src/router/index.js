/**
 * router/index.js maps urls to views.
 *
 * We only need two routes, because Homework 3 asks for two "pages":
 *   "/"        -> HomeView    the feed with the posts
 *   "/signup"  -> SignupView  the signup form
 *
 * The note at the end of the homework pdf says the word "page" might mean a view
 * or a single page component and that we should know which one is better. We went
 * with views, because the header and the footer have to appear on both pages. With
 * one app shell and a router they are defined once and never re-rendered. With two
 * separate single page components we would have copy-pasted the header twice.
 */

import { createRouter, createWebHashHistory } from 'vue-router'
import HomeView from '../views/home_view.vue'
import SignupView from '../views/signup_view.vue'
import ContactUsView from '../views/contactus_view.vue'
import LoginView from '../views/login_view.vue'
import AddPostView from '../views/addpost_view.vue'
import PostView from '../views/post_view.vue'
import store from '../store'

const router = createRouter({
  /**
   * ### Why hash mode and not history mode ###
   * Hash mode gives us urls like /#/ and /#/signup. Everything after the # is
   * never sent to the server, so refreshing /#/signup still returns index.html.
   *
   * GitHub Pages is a static host and cannot rewrite unknown paths back to
   * index.html. With createWebHistory() a refresh on /signup would be a plain 404,
   * which is exactly why hash mode is the safe choice for us.
   *
   * import.meta.env.BASE_URL is the same "/wad-ba-project/" prefix that is in
   * vite.config.js, so the routes keep working when the app is served from a
   * subpath instead of the domain root.
  */
  
  history: createWebHashHistory(import.meta.env.BASE_URL),
  routes: [

    // meta.requiresAuth marks the pages the guard must protect (Task 1a).
    { path: '/', name: 'home', component: HomeView, meta: { requiresAuth: true } },

    // meta.guestOnly marks the pages that make no sense once you are logged in.
    { path: '/login', name: 'login', component: LoginView, meta: { guestOnly: true } },
    { path: '/signup', name: 'signup', component: SignupView, meta: { guestOnly: true } },
    { path: '/contactus', name: 'contactus', component: ContactUsView },
    { path: '/addpost', name: 'addpost', component: AddPostView, meta: { requiresAuth: true } }, // the route for the add post "page". It has to carry requiresAuth, so a logged out user cannot reach it.
    // The "a post" "page" route goes here. That page has to fetch one
    // post from the database, and it has to carry an update button and a deletes
    // button. RequiresAuth means that it needs a logged in user.
    { path: '/posts/:id', name: 'post', component: PostView, meta: { requiresAuth: true }}
  ]
})

/**
 * ### The guard ###
 *
 * beforeEach runs before EVERY navigation. Returning an object means "do not go
 * there, go here instead". Returning undefined means "go ahead".
 *
 * This is Task 1a and the note on row 14 (a logged-out user must not reach the
 * home page). It is a UX guard, not security: the token is only checked for
 * existence here, never verified. The backend re-checks it for real, because a
 * guard is bypassed by calling the API directly with curl.
 *
 * useStore() cannot be used here: it relies on inject(), which only works inside
 * a component's setup(). beforeEach is a plain function, so we import the same
 * store instance directly. There is no circular import: router -> store -> api,
 * and nothing imports router from store.
 */
router.beforeEach((to) => {

  if (to.meta.requiresAuth && !store.getters.isLoggedIn) {
    // Remember where they wanted to go, so we can bounce them back after login.
    return { name: 'login', query: { redirect: to.fullPath } }
  }

  if (to.meta.guestOnly && store.getters.isLoggedIn) {
    // Already logged in: login and signup have nothing to offer.
    return { name: 'home' }
  }

})

export default router
