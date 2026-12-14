<script setup>
/**
 * home_view.vue is the main page, the feed with the posts (rows 5, 6, 7).
 *
 * It is a view, not a component, because the router shows it for the "/" route.
 * Its job is small on purpose: ask the store for the list of posts and render one
 * PostItem per post. All the post markup lives in post_item.vue and all the data
 * lives in the store.
*/
import { computed, onMounted } from 'vue'
import { useStore } from 'vuex'
import { useRouter } from 'vue-router'
import PostItem from '../components/post_item.vue'

const store = useStore()
const router = useRouter()
/**
 * A reference to the array inside the store, not a copy of it.
 *
 * computed, so it is cached and only recalculates when state.posts changes. A view
 * must never push into or edit this array, because that would change state without
 * going through a mutation.
*/
const posts = computed(() => store.getters.allPosts)

/**
 * Task 5a: fetch the posts automatically when the page opens.
 *
 * onMounted runs once, after the component is inserted into the DOM. The router
 * guard has already made sure there is a token, so the request should succeed.
*/
onMounted(() => {
  store.dispatch('fetchPosts').catch((err) => {
    // A 401 here means the stored token expired while the tab was closed. Log out
    // so the next navigation hits the guard instead of showing an empty feed.
    if (err.message.includes('token')) store.dispatch('logout')
  })
})

/**
 * Task 5c: logout. Clearing the store is not enough, the token also lives in
 * localStorage, and the logout action clears both.
 */
function onLogout() {
  store.dispatch('logout')
  router.push({ name: 'login' })
}

// TODO: the add post "page" button. It needs the route and the page before it can
// navigate anywhere.
function onAddPost() {
  router.push({ name: 'addpost' })
}

// TODO: the delete all button. It needs the action before it can empty the feed.
function onDeleteAll() {
 store.dispatch('deleteAllPosts')
}

function onReseedPosts() {
  store.dispatch('reseedPosts') 
}
</script>

<template>
  <!-- The same three column layout as Homework 2: two empty sidebars and the feed
       in the middle. main.css gives the sidebars flex 1 and the feed flex 2, so the
       feed ends up twice as wide. -->
  <div class="container">
    <aside class="sidebar left-sidebar"></aside>

      <main class="feed">
      <!-- Figure 2 puts Logout above the feed, centered. -->
      <button type="button" class="reset-likes-btn" @click="onLogout">Logout</button>
      <!-- :key is required in a v-for. Vue reuses dom nodes by position, so
        without a stable key, adding or removing a post makes Vue patch the
        wrong card and the text ends up in the wrong place. post.id is unique
        and stable, which is exactly what a key has to be.
        :post-id is how a camelCase prop is written in a template. Vue converts
      post-id to postId for us. -->
      <PostItem
        v-for="post in posts"
        :key="post.id"
        :post-id="post.id"
      />
      <!-- Figure 2 puts these two at the bottom, one left and one right. -->
      <div class="feed-actions">
        <button type="button" class="reset-likes-btn" @click="onAddPost">Add post</button>
        <button v-if="posts.length>0" type="button" class="reset-likes-btn" @click="onDeleteAll">Delete all</button>
        <button v-else type="button" class="reset-likes-btn" @click="onReseedPosts">Reset default posts</button>
      </div>
    </main>

    <aside class="sidebar right-sidebar"></aside>
  </div>
</template>
