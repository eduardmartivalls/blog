<script lang="ts">
  let { form } = $props();
</script>

<h1>Accés d'administració</h1>
{#if form?.error}<p role="alert">{form.error}</p>{/if}
<form method="POST">
  <label>Token: <input type="password" name="token" required /></label>
  <button type="submit">Entrar</button>
</form>

