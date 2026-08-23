import {
    type BaseGuildVoiceChannel,
    Client, type DMChannel, type GuildTextBasedChannel,
    type Message, type MessageCreateOptions, MessageFlagsBitField, type MessagePayload,
    type PartialMessage, type Snowflake, type StageChannel, type TextBasedChannel,
    type User as DiscordUser
} from "discord.js";
import KaraokeItem, {type User} from "../types/KaraokeItem.ts";
import KaraokeController, {KaraokeQueueAddResult} from "./Karaoke.ts";
import {createQueueReminderComponent} from "../components/queueReminder.ts";
import {clearInterval} from "node:timers";

export default class DiscordController {
    private client: Client;
    private karaokeQueueChannelId = process.env.QUEUE_CHANNEL_ID as string;
    private karaokeStageChannelId = process.env.STAGE_CHANNEL_ID as string;
    private karaokeReminderChannelId = process.env.REMINDER_CHANNEL_ID as string;
    private karaokeController: KaraokeController;
    private queueJoinReminderInterval: NodeJS.Timeout | undefined;
    private notifiedKaraokeItemIds: string[] = [];

    constructor(karaokeController: KaraokeController) {
        this.client = new Client({ intents: ["Guilds", "GuildMessages", "MessageContent"] });
        this.karaokeController = karaokeController;
        this.client.login(process.env.DISCORD_TOKEN).catch(console.error);

        this.client.on("clientReady", this._onReady.bind(this));
        this.client.on("messageCreate", this._onMessage.bind(this));
        this.client.on("messageDelete", this._onMessageDelete.bind(this));
        this.karaokeController.on("now", this._onNowUpdate.bind(this));
        this.karaokeController.on("delay", this._onDelayUpdate.bind(this));
        this.karaokeController.on("queue", this._onQueueUpdate.bind(this));

        this.startQueueReminderInterval();
    }

    /**
     * Sends a message to either the Karaoke queue channel or the Karaoke voice channel.
     * @param channel The channel to send the message to. Can be either "queue", "stage", or the ID of a User.
     * @param message The message to send. Behaves identically to the `message` parameter of `GuildTextBasedChannel.send()`.
     * @returns The sent message.
     * @throws ReferenceError If the channel could not be fetched.
     */
    public async send(channel: "queue" | "stage" | "reminder" | Snowflake, message: string | MessagePayload | MessageCreateOptions): Promise<Message> {
        let discordChannel: StageChannel | GuildTextBasedChannel | DMChannel | null;
        switch (channel) {
            case "queue":
                discordChannel = await this.client.channels.fetch(this.karaokeQueueChannelId) as GuildTextBasedChannel;
                break;
            case "stage":
                discordChannel = await this.client.channels.fetch(this.karaokeStageChannelId) as StageChannel;
                break;
            case "reminder":
                discordChannel = await this.client.channels.fetch(this.karaokeReminderChannelId) as GuildTextBasedChannel;
                break;
            default:
                discordChannel = await (await this.client.users.fetch(channel)).createDM(true);
        }

        console.log(discordChannel);

        if (!discordChannel) {
            throw new ReferenceError("Could not fetch channel");
        }

        return discordChannel.send(message);
    }

    /**
     * Starts a recurring interval that sends a message to the Karaoke VC channel every `minutes` minutes.
     * This also sends the message immediately.
     * @param minutes The number of minutes between each message.
     */
    public startQueueReminderInterval(minutes: number = 5) {
        this.stopQueueReminderInterval();
        setImmediate(this._onQueueReminderInterval.bind(this));
        this.queueJoinReminderInterval = setInterval(this._onQueueReminderInterval.bind(this), 1000 * 60 * minutes);
    }

    /**
     * Stops the recurring interval that sends a message to the Karaoke VC channel.
     */
    public stopQueueReminderInterval() {
        if (this.queueJoinReminderInterval)
            clearInterval(this.queueJoinReminderInterval);
    }

    public async isUserInStage(userId: string) {
        const stageChannel = await this.client.channels.fetch(this.karaokeStageChannelId) as StageChannel;
        const member = await stageChannel.guild.members.fetch(userId);

        console.log(member.voice.channelId, stageChannel.id);

        return member.voice.channelId === stageChannel.id;
    }

    public async inviteUserToSpeak(userId: string) {
        const stageChannel = await this.client.channels.fetch(this.karaokeStageChannelId) as StageChannel;
        const member = await stageChannel.guild.members.fetch(userId);

        if (member.voice.channelId === stageChannel.id) {
            await member.voice.setSuppressed(false);
        } else {
            throw new ReferenceError('User is not in the stage channel');
        }
    }

    private async _onReady() {
        console.log(`Logged in as ${this.client.user?.username}!`);
    }

    private async _onMessage(message: Message) {
        if (message.author.bot) return;
        if (message.guildId === null) return;
        if (message.channelId !== this.karaokeQueueChannelId) return;

        // Add the message to the queue
        // If there's more than 1 link present, extract the links and create one entry each.

        const user: User = {
            id: message.author.id,
            username: message.author.username,
            displayName: message.member!.displayName,
            avatarURL: getUserAvatarURL(message.author)
        }

        const linkFinder = /https?:\/\/.+/g;

        const links = message.content.match(linkFinder);
        if (links === null || links.length === 1) {
            // Add only this one
            const karaokeItem = new KaraokeItem(user, message.content, message.id);
            const result = this.karaokeController.add(karaokeItem);
            switch (result) {
                case KaraokeQueueAddResult.ADDED_TO_PRIMARY:
                    await message.react('🇵');
                    break;
                case KaraokeQueueAddResult.ADDED_TO_SECONDARY:
                    await message.react('🇸');
                    break;
                case KaraokeQueueAddResult.FAILED_TO_ADD:
                    await message.react(message.guildId === "574720535888396288" ? '<a:neuroSadA:1173641665056100392>' : '⛔');
                    break;
            }
        } else {
            let hasPrimary = false;
            for (const link of links) {
                const karaokeItem = new KaraokeItem(user, link, message.id);
                const result = this.karaokeController.add(karaokeItem);
                if (result === KaraokeQueueAddResult.ADDED_TO_PRIMARY)
                    hasPrimary = true;
                switch (result) {
                    case KaraokeQueueAddResult.FAILED_TO_ADD:
                        await message.react(message.guildId === "574720535888396288" ? '<a:neuroSadA:1173641665056100392>' : '⛔');
                        break;
                }
            }
            if (hasPrimary)
                await message.react('🇵');
            await message.react('🇸');
        }
    }

    private async _onMessageDelete(message: Message | PartialMessage) {
        if (message.guildId === null) return;
        if (message.channelId !== this.karaokeQueueChannelId) return;

        const karaokeItems = this.karaokeController.findAll(item => item.messageID === message.id);
        if (karaokeItems.length == 0) return; // No karaoke item assigned to this message?
        karaokeItems
            .filter(item => !this.karaokeController.hasPassed(item.uuid))
            .forEach(item => this.karaokeController.remove(item.uuid));
    }
    
    private async _onNowUpdate(current: KaraokeItem, previous: KaraokeItem | undefined, wasSkipped: boolean) {
        const channel = await this.client.channels.fetch(this.karaokeQueueChannelId) as GuildTextBasedChannel;
        if (!channel) {
            console.error("Could not fetch channel");
            return;
        }
        
        if (previous != undefined && previous.messageID != undefined) {
            const message = await channel.messages.fetch(previous.messageID)
            if (message) {
                if (wasSkipped)
                    await message.react('❌');
                else
                    await message.react('✅');
            }
        }
    }

    private async _onDelayUpdate(delayed: KaraokeItem) {
        const channel = await this.client.channels.fetch(this.karaokeQueueChannelId) as GuildTextBasedChannel;
        if (!channel) {
            console.error("Could not fetch channel");
            return;
        }

        if (delayed.messageID != undefined) {
            const message = await channel.messages.fetch(delayed.messageID)
            if (message) {
                await message.react('⏭️');
            }
        }
    }

    private async _onQueueUpdate(queue: KaraokeItem[]) {
        if (queue[0] === undefined) return;
        if (this.notifiedKaraokeItemIds.includes(queue[0].uuid)) return;
        if ([null, "0"].includes(queue[0].user.id)) return;

        // New "next". Try to DM user. Fallback to the stage channel on failure.
        try {
            await this.send(queue[0].user.id, `Hey! You're up next for ${process.env.NAME}! Here's the message you gave us when you queued up:\n> ${queue[0].content.replaceAll('\n', '\n> ')}\n\nPlease ensure you are ready to sing by the time you are called to stage!\nAlso remember to disable Noise Suppression and set your microphone sensitivity in Discord to the lowest possible.\n\nIf you require more time, let the karaoke host know and they'll give you as much time as you need (by letting others sing before you).`);
        } catch {
            await this.send('reminder', `Hey <@${queue[0].user.id}>! You're up next for ${process.env.NAME}! Here's the message you gave us when you queued up:\n> ${queue[0].content.replaceAll('\n', '\n> ')}\n\nPlease ensure you are ready to sing by the time you are called to stage!\nAlso remember to disable Noise Suppression and set your microphone sensitivity in Discord to the lowest possible.\n\nIf you require more time, let the karaoke host know and they'll give you as much time as you need (by letting others sing before you).`);
        } finally {
            this.notifiedKaraokeItemIds.push(queue[0].uuid);
        }
    }

    private async _onQueueReminderInterval() {
        if (this.karaokeController.queueLockStatus.primary && this.karaokeController.queueLockStatus.secondary)
            return; // Both queues are locked. We can't do anything here.

        await this.send("reminder", {
            components: [ createQueueReminderComponent(this.karaokeQueueChannelId, !this.karaokeController.queueLockStatus.primary) ],
            flags: MessageFlagsBitField.Flags.IsComponentsV2
        });
    }
}

function getUserAvatarURL(user: DiscordUser) {
    if (user.avatarURL()) {
        return user.avatarURL()!;
    } else
        return `https://cdn.discordapp.com/embed/avatars/${(parseInt(user.id) >> 22) % 6}.png`
}