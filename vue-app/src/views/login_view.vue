<script setup>
/**
 * login_view.vue is the login page. This is row 4 of the Homework 4 task table.
 *
 * It is a view, not a component, because the router shows it for the "/login" route.
 * The header and the footer are not here, they come from App.vue, so this file only
 * contains the form, exactly like signup_view.vue.
 *
 * The flow of a login:
 *   the user types an email and a password
 *   onSubmit() dispatches the store action 'login'
 *   the action POSTs to /auth/login and stores the returned JWT
 *   the router then pushes to the page the guard remembered, or to the home page
 */
import { reactive, ref } from 'vue'
import { useStore } from 'vuex'
import { useRouter, useRoute } from 'vue-router'

/**
 * ### The form state ###
 * reactive() and not two separate refs, for the same reason as in signup_view.vue:
 * the two fields are one thing, the form. reactive lets us write form.email and
 * form.password directly, without .value everywhere, and Vue still tracks both.
 *
 * The empty strings are the starting values. v-model in the template keeps these two
 * in sync with what the user types, in both directions.
 */
const form = reactive({ email: '', password: '' })

/**
 * errorMessage holds whatever the server answered with, for example
 * "Invalid email or password". It is a ref and not plain state because the template
 * has to re-render when it changes.
 */
const errorMessage = ref('')

/**
 * isSubmitting exists only to disable the button while the request is in flight.
 * Without it a double click would send two login requests.
 */
const isSubmitting = ref(false)

const store = useStore()
const router = useRouter()
const route = useRoute()

/**
 * Runs when the form is submitted.
 *
 * The form uses @submit.prevent, so the browser does NOT do its normal submit and the
 * page does not reload. In a single page app a normal submit would throw away all the
 * Vue state, so we stop it and handle everything here.
 *
 * try/catch/finally, not a bare await:
 *   try     the happy path, dispatch then redirect
 *   catch   the server said no, so show its message inside the form
 *   finally always runs, so the button re-enables even after a failure
 */
async function onSubmit() {
  errorMessage.value = ''
  isSubmitting.value = true

  try {
    // { ...form } spreads the reactive object into a plain one. The action only needs
    // the two values, and a plain object is what JSON.stringify can send.
    await store.dispatch('login', { ...form })

    // route.query.redirect is the path the guard remembered, for example "/posts/1".
    // It is a string and not a route object, which is why it is used as a bare value
    // and not as { name: ... }.
    //
    // || is the fallback: someone who opened /login directly has no redirect in the
    // url, so they go to the home page instead.
    await router.push(route.query.redirect || { name: 'home' })
  } catch (err) {
    // err.message is what request() threw: either the server's { error } text or
    // "Cannot reach the server...".
    errorMessage.value = err.message
  } finally {
    // finally, so the button re-enables even when the login failed.
    isSubmitting.value = false
  }
}
</script>

<template>
  <!-- The same card as Figure 1a and Figure 1b. Reusing signup-page and signup-card
       means no new layout CSS, because the login card IS the signup card with a
       different row of buttons at the bottom. -->
  <main class="signup-page">
    <form class="signup-card" @submit.prevent="onSubmit">
      <div class="form-row">
        <!-- The for attribute matches the id of the input, so clicking the label puts
             the cursor in the field. That also helps screen readers. -->
        <label for="login-email">Email</label>
        <!-- v-model is two way binding. It is shorthand for setting :value from
             form.email and updating form.email on every input event, so we never write
             an event handler for typing.

             type="email" and required are the browser's own checks. They are useful but
             they are not validation, because they only look at this one field. -->
        <input id="login-email" v-model="form.email" type="email" placeholder="Email" required />
      </div>

      <div class="form-row">
        <label for="login-password">Password</label>
        <input id="login-password" v-model="form.password" type="password" placeholder="Password" required />
      </div>

      <!-- The server's error, for example "Invalid email or password". Same
           .password-error class as the signup validation, so it needs no new CSS. -->
      <p class="password-error" v-if="errorMessage">{{ errorMessage }}</p>

      <!-- Figure 1b: Login, then "Or", then Signup.
           RouterLink renders an <a>, so it needs the .signup-btn look to match the
           button next to it, and .signup-btn--link removes the underline that a link
           would otherwise have. -->
      <div class="auth-actions">
        <button type="submit" class="signup-btn" :disabled="isSubmitting">
          {{ isSubmitting ? 'Logging in...' : 'Login' }}
        </button>
        <span class="or-text">Or</span>
        <RouterLink to="/signup" class="signup-btn signup-btn--link">Signup</RouterLink>
      </div>
    </form>
  </main>
</template>
