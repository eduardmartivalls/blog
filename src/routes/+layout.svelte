<script lang="ts">
  import { page } from '$app/state';
  let { children } = $props();
</script>

<svelte:head><link rel="webmention" href="/webmention" /></svelte:head>

<div class="h-card" style="display: none;">
  <a class="p-name u-url" href={page.url.origin} rel="me">El Teu Nom</a>
  <img class="u-photo" src="/avatar.jpg" alt="Foto de perfil" />
  <p class="p-note">Una breu biografia teva.</p>
  <a class="u-url" href="https://EL-TEU-USUARI.github.io" rel="me">El meu perfil</a>
</div>

{@render children()}
