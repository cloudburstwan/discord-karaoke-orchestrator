<script lang="ts">
    import type KaraokeItem from "../../../backend/src/types/KaraokeItem.ts";

    let { user, small }: { user: KaraokeItem['user'], small: boolean } = $props();
    let imageWidth = $derived(small ? 36 : 48);
</script>

<div class="d-flex align-items-center justify-content-center gap-2">
    <img src="{user.avatarURL}" width="{imageWidth}" class="rounded-circle"/>
    {#if small}
        <div class="d-flex flex-column text-start">
            <h6 class="m-0">{user.displayName}</h6>
            <span class="text-muted small">{user.username}</span>
        </div>
    {:else}
        <div class="d-flex flex-column text-start">
            <h4 class="m-0">{user.displayName}</h4>
            <span class="text-muted">{user.username}</span>
        </div>
    {/if}
</div>

<style lang="scss">
</style>