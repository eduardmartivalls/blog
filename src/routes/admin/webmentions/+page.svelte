<script lang="ts">
  let { data, form } = $props();
  const states = { pending: 'Pendent', approved: 'Aprovada', spam: 'Spam', rejected: 'Rebutjada' };
</script>

<form method="POST" action="/admin/logout"><button type="submit">Tancar sessió</button></form>
<h1>Gestió de Webmentions</h1>
{#if form?.error}<p role="alert">{form.error}</p>{/if}

{#each data.webmentions as wm (wm.id)}
  <article>
    <p>
      {wm.authorName} · {wm.mentionType} · {wm.status} (rev. {wm.revision}) ·
      <a href={wm.source} target="_blank" rel="noopener noreferrer">origen</a>
    </p>
    <form method="POST" action="?/updateContent">
      <input type="hidden" name="id" value={wm.id} />
      <input type="hidden" name="revision" value={wm.revision} />
      <textarea name="content" rows="3">{wm.editedContent ?? wm.content}</textarea>
      <button type="submit">Actualitzar text</button>
    </form>
    <form method="POST" action="?/updateStatus">
      <input type="hidden" name="id" value={wm.id} />
      <input type="hidden" name="revision" value={wm.revision} />
      <select name="status">
        {#each Object.entries(states) as [value, label]}
          <option {value} selected={wm.status === value}>{label}</option>
        {/each}
      </select>
      <button type="submit">Desar estat</button>
    </form>
    <form method="POST" action="?/delete">
      <input type="hidden" name="id" value={wm.id} />
      <input type="hidden" name="revision" value={wm.revision} />
      <button type="submit">Eliminar</button>
    </form>
  </article>
{/each}

