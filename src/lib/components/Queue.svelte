<script lang="ts">
    import type KaraokeItem from "../../../backend/src/types/KaraokeItem.ts";
    import QueueItem from "$lib/components/QueueItem.svelte";
    import {Badge} from "@sveltestrap/sveltestrap";

    let { queue, queueLengths }: { queue: KaraokeItem[], queueLengths: { primary: number, secondary: number } } = $props();
</script>

<div class="d-flex text-center flex-direction-column justify-content-center">
    <h5>Queue</h5>
    <span class="position-relative text-muted">Upcoming karaoke items, ready to sing!</span>
    <div class="d-block position-relative">
        <Badge color="primary" pill>
            Primary: {queueLengths.primary}
        </Badge>
        <Badge color="secondary" pill>
            Secondary: {queueLengths.secondary}
        </Badge>
    </div>
    {#each queue as item (item.uuid)}
        <QueueItem {item} position={queue.indexOf(item)} />
    {/each}
</div>

<style lang="scss">
  div {
    flex-direction: column;
  }

  span {
    top: -7px;
  }
  div.d-block {
    top: -7px;
  }
</style>