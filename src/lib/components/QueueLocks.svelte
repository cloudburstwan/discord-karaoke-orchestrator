<script lang="ts">
    import {Button} from "@sveltestrap/sveltestrap";
    import {dev} from "$app/environment";

    let { queueLocks }: { queueLocks: { primary: boolean, secondary: boolean } } = $props();
    let primary = $derived(queueLocks.primary ? "danger" : "success");
    let secondary = $derived(queueLocks.secondary ? "danger" : "success");

    async function toggleLock(queue: "primary" | "secondary") {
        if (queueLocks[queue]) {
            // Locked
            await fetch(`${ dev ? 'http://localhost' : '/api'}/unlock?queue=` + queue, { method: 'POST' });
        } else {
            // Unlocked
            await fetch(`${ dev ? 'http://localhost' : '/api'}/lock?queue=` + queue, { method: 'POST' });
        }
    }
</script>

<div class="m-2 ms-5 me-5 rounded-3 bg-secondary-subtle p-2 text-black text-center" data-bs-theme="light">
    <h5>Queue Locks</h5>
    <span class="position-relative text-muted">Individual lock controls for the two queues.</span>
    <br />
    <Button color="{primary}" onclick={toggleLock.bind(null, 'primary')}>Primary Queue</Button>
    <Button color="{secondary}" onclick={toggleLock.bind(null, 'secondary')}>Secondary Queue</Button>
</div>

<style lang="scss">
  span {
    top: -7px;
  }
</style>