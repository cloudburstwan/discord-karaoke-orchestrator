<script lang="ts">
    import type KaraokeItem from "../../../backend/src/types/KaraokeItem.ts";
    import User from "$lib/components/User.svelte";
    import {dev} from "$app/environment";

    let { item, position }: { item: KaraokeItem, position: number } = $props();
    let bgColor = $derived(position % 2 === 0 ? "bg-primary-subtle" : "bg-secondary-subtle");
    let colSize = $derived(item.user.id == "0" && item.user.username == "system" ? "col-12 rounded-end-3" : "col-11");

    async function deleteItem() {
        await fetch(`${ dev ? 'http://localhost' : '/api'}/${item.uuid}`, {
            method: "DELETE"
        });
    }
</script>

<div class="d-flex row m-0 mt-1 mb-1">
    <div class="d-inline-flex {colSize} rounded-start-3 {bgColor} p-1 text-black text-center align-items-center" data-bs-theme="light">
        <span class="text-muted small m-3">#{position + 1}</span>
        <User user={item.user} small={true} />
        <span class="text-muted m-3 overflow-hidden">{item.content}</span>
    </div>
    {#if colSize === "col-11"}
        <button class="btn btn-danger rounded-0 d-flex col-lg-1 justify-content-center align-items-center bg-danger p-1 rounded-end-3 text-center align-items-center" onclick={deleteItem} data-bs-theme="light">
            Delete
        </button>
    {/if}
</div>

<style lang="scss">
    .d-flex.row {
      flex-direction: row;
    }

    span.overflow-hidden {
      text-overflow: ellipsis;
    }
</style>