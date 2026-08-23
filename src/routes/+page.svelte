<!-- TODO: Simple webpage for now, funky design can come later -->
<script lang="ts">
    import KaraokeItem from "../../backend/src/types/KaraokeItem.ts";
    import { Alert } from "@sveltestrap/sveltestrap";
    import NowItem from "$lib/components/NowItem.svelte";
    import Queue from "$lib/components/Queue.svelte";
    import QueueLocks from "$lib/components/QueueLocks.svelte";
    import {dev} from "$app/environment";

    const ws = new WebSocket(dev ? 'ws://localhost' : `${location.protocol == "https" ? "wss" : "ws"}://${location.hostname}/api/`);
    let connected = $state(false);
    let now = $state<KaraokeItem | undefined>(undefined);
    let queue = $state<KaraokeItem[]>([]);
    let queueLengths = $state<{ primary: number, secondary: number }>({ primary: 0, secondary: 0 });
    let queueLocks = $state<{ primary: boolean, secondary: boolean }>({ primary: false, secondary: false });

    $inspect(now, queue, queueLocks);

    ws.onopen = () => {
        connected = true;
    }

    ws.onmessage = (event: MessageEvent<string>) => {
        const data = JSON.parse(event.data);

        if (data.type === 'welcome') {
            console.log(data.welcome);
            now = data.welcome.now;
            queue = data.welcome.queue;
            queueLengths = data.welcome.queueLengths;
            queueLocks = data.welcome.queueLockStatus;
        } else if (data.type === 'queue') {
            queue = data.queue.queue;
            queueLengths = data.queue.queueLengths;
        } else if (data.type === 'queueLock') {
            queueLocks = data.queueLock;
        } else if (data.type === 'now') {
            now = data.now;
        }
    }

    ws.onclose = () => {
        connected = false;
    }
</script>

<div class="m-3">
    {#if !connected}
        <Alert theme="dark" color="danger" heading="WebSocket server disconnected">The WebSocket server is not connected, data here will not be real-time. Refresh to resolve.</Alert>
    {/if}

    <NowItem {now} />
    <QueueLocks {queueLocks} />
    <hr>
    <Queue {queue} {queueLengths} />
</div>