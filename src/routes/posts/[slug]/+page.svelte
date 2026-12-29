<script lang="ts">
  let { data } = $props();
  const groups = [
    ['like', "M'agrada"], ['repost', 'Republicacions'],
    ['comment', 'Comentaris'], ['mention', 'Mencions']
  ];
</script>

<article class="h-entry">
  <h1 class="p-name">{data.post.title}</h1>
  <a class="u-url" href={`/posts/${data.post.slug}`}>Enllaç permanent</a>
  {#if data.post.date}
    <time class="dt-published" datetime={data.post.date}>{data.post.date.slice(0, 10)}</time>
  {/if}
  <div class="e-content">{@html data.post.html}</div>
</article>

<section>
  {#each groups as [type, title]}
    {const list = $derived(data.mentions.filter((m) => m.mentionType === type))}
    {#if list.length}
      <h3>{title} ({list.length})</h3>
      <ul>
        {#each list as m (m.id)}
          <li>
            {#if m.authorPhoto}
              <img src={m.authorPhoto} alt="" width="32" referrerpolicy="no-referrer" />
            {/if}
            {#if m.authorUrl}
              <a href={m.authorUrl} target="_blank" rel="noopener noreferrer">{m.authorName}</a>
            {:else}{m.authorName}{/if}
            {#if type === 'comment'}<p>{m.editedContent ?? m.content}</p>{/if}
            <a href={m.source} target="_blank" rel="noopener noreferrer">Veure original</a>
          </li>
        {/each}
      </ul>
    {/if}
  {/each}
</section>

