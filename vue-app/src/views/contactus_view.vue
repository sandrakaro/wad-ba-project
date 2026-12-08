<script>
export default {
  name: 'ContactUs',
  data() {
    return {
      name: 'IT support', 
      email: 'not.it@ut.ee', 
      address: 'Narva mnt 18, 51009 Tartu' 
    }
  }
}
</script>

<template>
  <div class="contactus-page">
    <h1>Contact us</h1>
    <ul>
      
      <li>
        {{ name }}
      </li>

      <li>
        {{ email }}
      </li>

      <li>
        {{ address }}
      </li>

    </ul>
  </div>
</template>