<script setup>
/**
 * post_view.vue is the "a post" page. These are rows 11, 12 and 13 of the task
 * table, and it should look close enough to Figure 4.
 *
 * It is a view, not a component, because the router shows it for "/posts/:id".
 *
 * The three things this page does, one per row:
 *   row 11  fetches ONE post from the database and presents it
 *   row 12  updates that post in the database
 *   row 13  deletes that post from the database
 *
 * Both buttons hit the backend, so the change is permanent. This is not local Vuex
 * state like the like button in Homework 3, where a reload threw the change away.
 */
import { computed, onMounted, ref } from 'vue'
import { useStore } from 'vuex'
import { useRouter, useRoute } from 'vue-router'

const store = useStore()
const router = useRouter()
const route = useRoute()

/**
 * ### Reading the id out of the url ###
 * route.params.id is ALWAYS a string, because it comes from the url. The database id
 * is an integer, and the store's postById getter compares with ===, so a string would
 * never match and the page would always look empty.
 *
 * Converting once here is why every later comparison can stay a plain ===.
 */
const postId = Number(route.params.id)

/**
 * ### The form state ###
 * text is a plain ref and not reactive(), because there is only one field.
 *
 * It is a COPY of the post body and not v-model on the store object on purpose. The
 * user must be able to type without changing state until they press Update, otherwise
 * there would be no way to abandon an edit. State only changes through a mutation.
 */
const text = ref('')

// The other three are flags, so the template can show the right state of the page.
// isLoading covers the first request, and the other two disable the buttons so a
// double click cannot send two requests.
const errorMessage = ref('')
const isLoading = ref(true)
const isSaving = ref(false)
const isDeleting = ref(false)

/**
 * ### The post from the store ###
 * computed and not a local copy, so this page and the feed cannot disagree about the
 * same post. It reads through the postById getter, the same pattern post_item.vue used
 * in Homework 3, which is why that getter was kept even though the data now comes
 * from the database.
 */
const post = computed(() => store.getters.postById(postId))


/**
 * Runs once, after the component is inserted into the DOM.
 *
 * The post is always fetched from the server, even when the feed already has it in the
 * store. Two reasons:
 *   the feed's copy could be stale, because another user may have edited the post
 *   a direct visit or a refresh has an empty store, so postById returns undefined
 *
 * One request is cheap and removes both cases, which is why there is a fetchPost action
 * and not just a read from the store.
 */
onMounted(async () => {
  try {
    const fetched = await store.dispatch('fetchPost', postId)
    // Copy the body into the input after the request finishes, because the ref starts
    // empty and the input would otherwise stay blank.
    text.value = fetched.text
  } catch (err) {
    // A 404 here means the id in the url does not exist, for example a deleted post
    // that someone still has open in a tab.
    errorMessage.value = err.message
  } finally {
    // finally, so the page stops showing "Loading..." even when the request failed.
    isLoading.value = false
  }
})


/**
 * Row 12: update the post in the database.
 *
 * The form uses @submit.prevent and this is the submit handler, so pressing Enter in
 * the field and pressing the Update button do the same thing.
 */
async function onUpdate() {
  // The button is disabled while the body is empty, but Enter can still submit, so
  // check again here.
  if (!text.value.trim()) return

  errorMessage.value = ''
  isSaving.value = true
  try {
    await store.dispatch('updatePost', { id: postId, text: text.value })
    // Back to the feed, where the updated body is now visible. The feed refetches on
    // mount, so it cannot show a stale copy of what we just changed.
    await router.push({ name: 'home' })
  } catch (err) {
    errorMessage.value = err.message
  } finally {
    isSaving.value = false
  }
}


/**
 * Row 13: delete the post from the database.
 *
 * No confirmation dialog, because the homework does not ask for one. Worth knowing that
 * a real app would ask first, since this cannot be undone.
 */
async function onDelete() {
  errorMessage.value = ''
  isDeleting.value = true
  try {
    await store.dispatch('deletePost', postId)
    // The post no longer exists, so staying on its page would show a 404 on the next
    // refresh. Going back to the feed avoids that.
    await router.push({ name: 'home' })
  } catch (err) {
    errorMessage.value = err.message
  } finally {
    isDeleting.value = false
  }
}
</script>


<template>
  <!-- The same card as Figure 4, so it reuses signup-page and signup-card and
       only .form-title was added for the heading. -->
  <main class="signup-page">
    <form class="signup-card" @submit.prevent="onUpdate">
      <!-- Figure 4 has a title inside the card, above the row. -->
      <h2 class="form-title">A Post</h2>
      <!-- The three states of this page: loading, error, loaded.
           v-if/v-else-if/v-else keeps them mutually exclusive, so the form is never
           rendered with an empty input while the request is still running.
           The error branch also covers a 404, which is why it is checked before the
           form rather than shown next to it. -->
      <p v-if="isLoading">Loading...</p>
      <p class="password-error" v-else-if="errorMessage">{{ errorMessage }}</p>
      <template v-else>
        <div class="form-row">
          <label for="post-body">Body</label>
          <!-- v-model on the local ref, not on post.text. See the comment on the
               ref above for why. -->
          <input id="post-body" v-model="text" type="text" placeholder="body" required />
        </div>
        <!-- Figure 4: Update and Delete side by side, so this reuses the
             .auth-actions row that the login page also uses. -->
        <div class="auth-actions">
          <button type="submit" class="signup-btn" :disabled="!text.trim() || isSaving || isDeleting">
            {{ isSaving ? 'Updating...' : 'Update' }}
          </button>
          <!-- type="button" matters here. Inside a <form> a bare <button>
               defaults to type="submit", so pressing Delete would fire onUpdate as
               well and the post would be saved before it was deleted. -->
          <button type="button" class="signup-btn" :disabled="isDeleting || isSaving" @click="onDelete">
            {{ isDeleting ? 'Deleting...' : 'Delete' }}
          </button>
        </div>
      </template>
    </form>
  </main>
</template>