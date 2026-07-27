<script lang="ts">
  let { name }: { name: string } = $props();
</script>

{#if name}<span class="who">{name}</span>{:else}<span class="who none">Unassigned</span>{/if}
