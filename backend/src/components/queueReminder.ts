import { ContainerBuilder, SeparatorBuilder, SeparatorSpacingSize, TextDisplayBuilder } from "discord.js";

export function createQueueReminderComponent(queueChannelId: string, usingPrimaryQueue: boolean) {
    const components = new ContainerBuilder()
            .setAccentColor(4812543)
            .addTextDisplayComponents(
                new TextDisplayBuilder().setContent("### Want to sing?"),
                new TextDisplayBuilder().setContent(`Send a message in the <#${queueChannelId}> channel! It will automatically be added to the queue. Please only send one message per song you wish to sing!`),
                new TextDisplayBuilder().setContent("Unable to sing even though you've queued? Simply delete your message and it'll be removed from the queue. If you have to leave, please try to make sure you've removed any songs you haven't sung yet!"),
            );

    if (usingPrimaryQueue) {
        components
            .addSeparatorComponents(
                new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small).setDivider(true),
            )
            .addTextDisplayComponents(
                new TextDisplayBuilder().setContent("-# Please note: If you have already queued a song, you will be sent to the back of the queue. This is to give priority to those who have not sung yet."),
            );
    }

    return components;
}