<script setup>
/**
 * app_header.vue is the header with the navigation links. This is Task 2.
 *
 * Like the footer it is used once, in App.vue, outside the router, so it appears
 * on both pages and never unmounts when we navigate. That is why the header is not
 * repeated inside HomeView and SignupView. onMounted when page loads, onUnmounted when clicking on other page so menu disappears.
 */

import { ref, onMounted, onUnmounted } from 'vue'
import { asset } from '../utils/assets'
import { useStore } from 'vuex'
import { useRouter } from 'vue-router'

/**
 * ### The dropdown menu ###
 * In Homework 2 this was a classList.toggle plus a window click listener that
 * closed the menu again. Here a single boolean is the state and Vue does the dom
 * work: the template adds or removes the "show" class whenever this changes.
 *
 * ref() wraps the value so Vue can watch it. That is why it is read and written as
 * isMenuOpen.value and not just isMenuOpen. In the template the .value is not
 * needed, Vue unwraps it for us there. Null is just a safe option until the page loads fully.
 */
const isMenuOpen = ref(false)
const profileContainer = ref(null)

function toggleMenu() {
  isMenuOpen.value = !isMenuOpen.value
}

/**
 * Function that closes the dropdown menu when clicking elsewhere. Added listeners below.
 */
function handleClickOutside(event) {
  if (profileContainer.value && !profileContainer.value.contains(event.target)) {
    isMenuOpen.value = false
  }
}

onMounted(() => {
  window.addEventListener('click', handleClickOutside)
})

onUnmounted(() => {
  window.removeEventListener('click', handleClickOutside)
})

/**
 * The avatar lives in public/res/images/, so it is served from the site root.
 * asset() puts the deployment prefix in front of it, which is what makes the path
 * work on GitHub Pages where the app is served from a subpath instead of "/".
 */
const profileIcon = asset('res/images/profile.png')

/**
 * Task 5c: logout from the header dropdown.
 *
 * The header is outside <RouterView>, so it is mounted once and survives every
 * navigation, which is exactly why it needs the router here. Without the push,
 * logging out would clear the token but leave the user staring at the home page
 * until they click something.
 */
const store = useStore()
const router = useRouter()

function onLogout() {
store.dispatch('logout')
router.push({ name: 'login' })
}

</script>

<template>
  <header>
    <nav class="nav-bar">
      <div class="nav-links">

        <!-- RouterLink and NOT <a href>. A plain <a href> would make the browser
        request a new document, which reloads the whole app. RouterLink
        intercepts the click and asks the router to swap the view instead, so
        the page never reloads and state like the like counts survives.

        It also adds the classes router-link-active and
        router-link-exact-active by itself, which we can style to show which
        page we are on. No javascript needed for that. -->
        <RouterLink to="/" class="nav-link">Home</RouterLink>

        <!-- Just a vertical line to separate the two links. -->
        <span class="divider">|</span>
        <!-- v-if, not CSS: when logged in the login page is unreachable anyway
        (the guard redirects), so showing the link would be a dead end. -->
        <RouterLink v-if="!store.getters.isLoggedIn" to="/login" class="nav-link">Login</RouterLink>
        <RouterLink v-else to="/signup" class="nav-link">Sign up</RouterLink>
        
        <span class="divider">|</span>
        <RouterLink to="/contactus" class="nav-link">Contact us</RouterLink>

      </div>

      <div class="user-profile" ref="profileContainer">

        <!-- .prevent is a modifier, it calls event.preventDefault() for us. It
             stops the href="#" from jumping to the top of the page. -->
        <a href="#" id="profileBtn" title="User Profile" @click.prevent="toggleMenu">

          <img :src="profileIcon" alt="User Profile Icon" class="profile-icon" />
        
        </a>
        
        <!-- :class="{ show: isMenuOpen }" uses the object syntax: the key is the
             class name, the value decides whether it is added. This is the whole
             replacement for the classList.toggle() from Homework 2. -->
        <div class="dropdown-content" :class="{ show: isMenuOpen }">

          <a href="#">John Doe</a>

          <a href="#">john.doe@ut.ee</a>

          <!-- A real handler now, not a link to the signup page. .prevent stops
          the href="#" from jumping to the top of the page. -->
          <a href="#" @click.prevent="onLogout">logout</a>

        </div>
      </div>
    </nav>
  </header>
</template>
