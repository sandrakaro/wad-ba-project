<script setup>
import { ref, reactive } from 'vue'
import { useRouter } from 'vue-router'
import { useStore } from 'vuex'

const router = useRouter()
const store = useStore()

/**
 * ### The form state ###
 * reactive() and not two separate refs, for the same reason as in signup_view.vue:
 * the two fields are one thing, the form. reactive lets us write form.email and
 * form.password directly, without .value everywhere, and Vue still tracks both.
 *
 * The empty strings are the starting values. v-model in the template keeps these two
 * in sync with what the user types, in both directions.
 */
const form = reactive({ text: ''})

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

async function onSubmit() {
  errorMessage.value = ''
  isSubmitting.value = true

  try {
    await store.dispatch('addPost', form.text)

    await router.push({ name: 'home' })

  } catch (err) {
    // err.message is what request() threw: either the server's { error } text or
    // "Cannot reach the server...".
    errorMessage.value = err.message
  } finally {
    // finally, so the button re-enables
    isSubmitting.value = false
  }
}
</script>

<template>
    <main class="signup-page">
        <form class="signup-card" @submit.prevent="onSubmit">
            <h1>Add post</h1>
            
            <div class="form-row">
                <label for="textarea" class="form-row-label">Body</label>
                <textarea id="textarea" v-model="form.text" placeholder="body" required></textarea><!--required because we don't want users to post empty posts-->
            </div>

            <p v-if="errorMessage" class="error">{{ errorMessage }}</p>

            <button type="submit" class="signup-btn" :disabled="isSubmitting">   
                {{ isSubmitting ? 'Adding post...' : 'Add' }}
            </button>
        </form>
    </main>
</template>