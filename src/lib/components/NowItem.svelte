<script lang="ts">
    import type KaraokeItem from "../../../backend/src/types/KaraokeItem.ts";
    import User from "$lib/components/User.svelte";
    import {Button, ButtonGroup, Form, Input, InputGroup, Tooltip} from "@sveltestrap/sveltestrap";

    import { dev } from "$app/environment";

    let { now }: { now: KaraokeItem | undefined } = $props();
    let countValue: number = $state(1);
    let inviteDisabled = $state(true);

    function checkInvite() {
        return new Promise((resolve) => {
        fetch(`${ dev ? 'http://localhost' : '/api'}/stage/?user=${now?.user.id}`)
            .then(async res => Object.assign({ httpResponseCode: res.status }, await res.json()))
            .then(data => {
                if (data.httpResponseCode == 400) {
                    // Whoops, our bad.
                    console.error(data);
                }
                if (data.httpResponseCode == 200) {
                    resolve(data.inStage);
                }
            })
            .catch(console.error);
        })
    }

    async function progress(skip: boolean) {
        await fetch(`${ dev ? 'http://localhost' : '/api'}/progress?skip=${skip}`, {
            method: 'POST',
        });
    }

    async function invite() {
        await fetch(`${ dev ? 'http://localhost' : '/api'}/stage/?user=${now?.user.id}`, {
            method: 'POST',
        });
    }

    async function delay() {
        await fetch(`${ dev ? 'http://localhost' : '/api'}/${now?.uuid}?count=${countValue}`, {
            method: 'POST',
        });
    }
</script>

<div class="rounded-3 bg-primary-subtle p-2 text-black text-center" data-bs-theme="light">
    <h5>Current Karaoke Item</h5>
    <span class="position-relative text-muted">The current karaoke item, should be singing now!</span>
    {#if now === undefined}
        <h3>Nothing</h3>
        <Button color="primary" onclick={progress.bind(null, true)}>Go to next</Button>
    {:else}
        <User user={now.user} small={false} />
        <div class="bg-secondary-subtle p-2 m-2 rounded-3">

            <!-- We want to replace all newlines with <br /> tags, so bypass html tag prevention -->
            <!-- eslint-disable-next-line svelte/no-at-html-tags -->
            {@html now.content.replaceAll("\n", "<br />")}
        </div>
        <ButtonGroup size="md" class="m-2">
            <Button color="success" onclick={progress.bind(null, false)}>Progress to next item</Button>
            {#if !checkInvite() || true}
                <Button color="primary" disabled>Invite to stage</Button>
            {:else}
                <Button color="primary" onclick={invite.bind(null)}>Invite to stage</Button>
            {/if}
            <Button color="danger" onclick={progress.bind(null, true)}>Skip to next item</Button>
        </ButtonGroup>
        <div class="container">
            <Form on:submit={(e) => e.preventDefault()} class="m-2">
                <InputGroup size="sm">
                    <Input placeholder="Count" min={1} max={100} type="number" step="1" bind:value={countValue}/>
                    <Button color="primary" onclick={delay}>Delay</Button>
                </InputGroup>
            </Form>
        </div>
    {/if}
</div>

<style lang="scss">
    .container {
      width: 200px;
    }

    span {
      top: -7px;
    }
</style>