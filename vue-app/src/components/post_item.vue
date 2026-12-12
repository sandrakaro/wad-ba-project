<script setup>
/**
 * post_item.vue renders ONE post card.
 *
 * This is Task 4.1. The important detail is that the component receives only an
 * id, not the post object. It then asks the global store for the post with that
 * id. The task says a post "has to be a component that relies on the Vuex global
 * store to acquire/fetch its content information", and passing an id makes that
 * literally true: the component fetches its own content from the store instead of
 * being handed it by its parent.
 *
 * The markup below is the same structure Homework 2 generated with
 * document.createElement, because main.css still targets those exact elements and
 * relationships (article.post, article > header, .post-image + p, and
 * article > header ~ footer).
 */

import { computed } from 'vue'
import { useStore } from 'vuex'

/**
 * defineProps declares what the parent is allowed to pass in. postId is required
 * and has to be a Number, so if HomeView forgets to pass it Vue warns us in the
 * console instead of quietly rendering a broken card.
 *
 * We keep the result in "props" so we can read props.postId later. Props are
 * read-only on purpose: a child must never change data that belongs to its
 * parent, or two components would end up disagreeing about the same value.
 */

const props = defineProps({

  postId: { type: Number, required: true }

})

// useStore() finds the store that main.js installed with app.use(store).
const store = useStore()

/**
 * ### Getting this post's data out of the store ###
 * computed, not a method, because computed caches its result and only recomputes
 * when a dependency changes. A method would re-run on every single render of the
 * component.
 *
 * The dependency here is state.posts, reached through the postById getter. So when
 * a like changes post.likes, this computed recalculates and the template updates.
 * No querySelector, no manual dom work.
 */

const post = computed(() => store.getters.postById(props.postId))

/**
 * The date is stored in posts.json as an ISO 8601 string, because json has no date
 * type. new Date() turns it back into a real Date object and toLocaleDateString()
 * formats it for display.
 *
 * timeZone: "UTC" is not optional. The timestamps are stored in UTC, so without it
 * a post created late in the UTC day would be shown as the NEXT day for a viewer
 * in Estonia, which is UTC+2 or UTC+3.
 *
 * Formatting stays in the component because it is a presentation concern. The
 * store keeps the raw timestamp, which is what lets us format it differently later
 * or sort by date.
 */

const formattedDate = computed(() =>
  new Date(post.value.createdAt).toLocaleDateString('en-US', {

    month: 'short',
    day: 'numeric',
    year: 'numeric',
    timeZone: 'UTC'

  })
)

</script>

<template>
  <!--
    TODO: this should link to the "a post" "page". It is a plain path and not a
    named route on purpose. RouterLink THROWS when a named route is missing, and
    because that happens during render, the feed renders empty with only a console
    error. A plain path only logs a warning.

    RouterLink wraps the whole card, so the entire post is the click target. It
    renders an <a>, which also makes it keyboard-focusable and right-clickable for
    free, an @click on the <article> would not be reachable by keyboard at all.
  -->
  <RouterLink :to="'/posts/' + post.id" class="post-link">
    <article class="post">
      <header class="post-header">
        <!-- created_ts comes from postgres as an ISO string. formattedDate below
        turns it into "Dec 2, 2026". -->
        <span class="post-date">{{ formattedDate }}</span>
      </header>
      <div class="post-content">
        <!-- {{ }} escapes its content, so this is as safe as textContent was in
          Homework 2. Post text comes from the database, so it is untrusted
        input; innerHTML would execute any markup someone stored. -->
        <p class="post-text">{{ post.text }}</p>
      </div>
    </article>
  </RouterLink>
</template>

