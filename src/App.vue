<template>
  <main>
    <ProductTable />
  </main>
</template>

<script setup lang="ts">
import ProductTable from './components/ProductTable.vue';
</script>

<style>
:root {
  --primary-red: #c81e1e;
  --bg-gray: #f4f6f9;
}

body {
  margin: 0;
  padding: 0;
  font-family: 'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Oxygen, Ubuntu, Cantarell, 'Open Sans', 'Helvetica Neue', sans-serif;
  background-color: var(--bg-gray);
  color: #333;
}

#app {
  width: 100%;
}
</style>
