<script lang="ts">
	import favicon from '$lib/assets/favicon.svg';
	import '$lib/assets/style.scss';

	let { children } = $props();
</script>

<svelte:head>
	<link rel="icon" href={favicon} />
</svelte:head>

{@render children()}