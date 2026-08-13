import type KaraokeItem from "../types/KaraokeItem.ts";
import {EventEmitter} from "node:events";

export default class KaraokeController extends EventEmitter {
    // Internally, queue is seperated between primary and secondary queues.
    // The primary queue is the queue that is filled initially and has a limit of 1 per user.
    // Secondary queue is the queue filled as users who have already requested 1 song request songs.
    private queues: KaraokeQueue = {
        primary: [],
        secondary: []
    };
    // When the queuePointer iterates above the length of the primary queue, the primary queue becomes locked.
    // The secondary queue can be locked via the UI. This is useful for e.g. preventing time from going over.
    // This value is `true` if the queue is locked, not when it's unlocked.
    public queueLockStatus = {
        primary: true,
        secondary: true
    }
    // The queuePointer is used to keep track of the current position in the queue.
    // The unique thing about this pointer is that it covers BOTH primary and secondary queues.
    // This technically is a pointer to `get queue()`, but we do sometimes check the pointer position
    // relative to the individual primary and secondary queues (e.g. to determine when to lock primary)
    private queuePointer = -1;

    constructor() {
        super();
    }

    /**
     * Get the full queue of karaoke items.
     */
    private get fullQueue(): KaraokeItem[] {
        return [...this.queues.primary, {
            uuid: "00000000-0000-0000-0000-000000000000",
            user: {
                id: "0",
                username: "system",
                displayName: "Karaoke System",
                avatarURL: "/system_avatar.png"
            },
            content: "Primary queue end. Thank everyone for attending, move onto secondary queue."
        }, ...this.queues.secondary];
    }

    /**
     * Get the queue of karaoke items.
     */
    public get queue(): KaraokeItem[] {
        return this.fullQueue.slice(this.queuePointer + 1, this.fullQueue.length);
    }

    /**
     * Get the length of the queue.
     */
    public get lengths(): { primary: number, secondary: number } {
        let normalizedPointer = this.queuePointer + 1;
        let normalizedPointerForSecondary = 0;
        if (this.queues.primary.length - normalizedPointer < 0) {
            normalizedPointerForSecondary = normalizedPointer - (this.queues.primary.length + 1);
        }
        return {
            primary: this.queues.primary.length - normalizedPointer < 0 ? 0 : this.queues.primary.length - normalizedPointer,
            secondary: this.queues.secondary.length - normalizedPointerForSecondary < 0 ? 0 : this.queues.secondary.length - normalizedPointerForSecondary,
        };
    }

    /**
     * Get the current karaoke item.
     */
    public get now(): KaraokeItem | undefined {
        if (this.queuePointer < 0) return undefined;
        return this.fullQueue[this.queuePointer];
    }

    /**
     * Find a karaoke item in the queue.
     * @param predicate The predicate to use for finding the item.
     * @returns The item if found, otherwise undefined.
     */
    public find(predicate: (item: KaraokeItem) => boolean): KaraokeItem | undefined {
        return this.fullQueue.find(predicate);
    }

    /**
     * Find all karaoke items in the queue.
     * @param predicate The predicate to use for finding the items.
     * @returns The items if found, otherwise an empty array.
     */
    public findAll(predicate: (item: KaraokeItem) => boolean): KaraokeItem[] {
        return this.fullQueue.filter(predicate);
    }

    /**
     * Check if a karaoke item has passed.
     * @param uuid The UUID of the item to check.
     * @returns Whether the item has passed.
     */
    public hasPassed(uuid: string): boolean {
        // If the item with this uuid is not present in queue, but is present in fullQueue, it has passed.
        return !this.queue.some(i => i.uuid === uuid) &&
                this.fullQueue.some(i => i.uuid === uuid);
    }

    /**
     * Add a karaoke item to the queue.
     * @param item The karaoke item to add.
     * @returns Whether the item was added to the queue.
     */
    public add(item: KaraokeItem): KaraokeQueueAddResult {
        // If the user is already in the primary queue or the primary queue is locked, add to the secondary queue.
        if (this.queues.primary.some(i => i.user.id === item.user.id) || this.queueLockStatus.primary) {
            if (!this.queueLockStatus.secondary) {
                this.queues.secondary.push(item);
                this.emit("queue", this.queue);
                return KaraokeQueueAddResult.ADDED_TO_SECONDARY;
            }
            return KaraokeQueueAddResult.FAILED_TO_ADD;
        }

        this.queues.primary.push(item);
        this.emit("queue", this.queue);
        return KaraokeQueueAddResult.ADDED_TO_PRIMARY;
    }

    /**
     * Remove a karaoke item from the queue.
     * @param uuid The UUID of the item to remove.
     */
    public remove(uuid: string) {
        this.queues.primary = this.queues.primary.filter(i => i.uuid !== uuid);
        this.queues.secondary = this.queues.secondary.filter(i => i.uuid !== uuid);
        this.emit("now", this.now);
        this.emit("queue", this.queue);
    }

    /**
     * Delay a karaoke item by a certain number of items.
     * @param uuid The UUID of the item to delay.
     * @param count The number of items to delay this item by.
     */
    public delay(uuid: string, count: number) {
        const primaryIndex = this.queues.primary.findIndex(i => i.uuid === uuid);
        if (primaryIndex !== -1) {
            const [item] = this.queues.primary.splice(primaryIndex, 1) as [KaraokeItem];
            const newIndex = Math.min(primaryIndex + count, this.queues.primary.length);
            this.queues.primary = [
                ...this.queues.primary.slice(0, newIndex),
                item,
                ...this.queues.primary.slice(newIndex)
            ];
            this.emit("delay", item);
            this.emit("now", this.now);
            this.emit("queue", this.queue);
            return;
        }

        const secondaryIndex = this.queues.secondary.findIndex(i => i.uuid === uuid);
        if (secondaryIndex !== -1) {
            const [item] = this.queues.secondary.splice(secondaryIndex, 1) as [KaraokeItem];
            const newIndex = Math.min(secondaryIndex + count, this.queues.secondary.length);
            this.queues.secondary = [
                ...this.queues.secondary.slice(0, newIndex),
                item,
                ...this.queues.secondary.slice(newIndex)
            ];
            this.emit("delay", item);
            this.emit("now", this.now);
            this.emit("queue", this.queue);
        }
    }

    /**
     * Lock a queue.
     * @param queue The queue to lock.
     */
    public lockQueue(queue: "primary" | "secondary") {
        this.queueLockStatus[queue] = true;
        this.emit("queueLock", this.queueLockStatus);
    }

    /**
     * Unlock a queue.
     * @param queue The queue to unlock.
     */
    public unlockQueue(queue: "primary" | "secondary") {
        this.queueLockStatus[queue] = false;
        this.emit("queueLock", this.queueLockStatus);
    }

    /**
     * Increase the queue pointer by 1.
     * @returns Whether the queue pointer increase has caused the primary queue to become locked.
     */
    public increaseQueuePointer(wasSkipped: boolean = false): boolean {
        this.queuePointer++;
        this.emit("now", this.now, this.fullQueue[this.queuePointer-1], wasSkipped);
        this.emit("queue", this.queue);
        if (this.queuePointer >= this.queues.primary.length) {
            this.queueLockStatus.primary = true;
            this.emit("queueLock", this.queueLockStatus);
            return true;
        }
        return false;
    }
}

export enum KaraokeQueueAddResult {
    ADDED_TO_PRIMARY,
    ADDED_TO_SECONDARY,
    FAILED_TO_ADD
}

interface KaraokeQueue {
    primary: KaraokeItem[];
    secondary: KaraokeItem[];
}