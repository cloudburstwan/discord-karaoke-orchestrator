export default class KaraokeItem {
    public uuid: string;
    public user: User;
    public content: string;
    public messageID?: string;

    constructor(user: User, content: string, messageID?: string) {
        this.uuid = Bun.randomUUIDv7();
        this.user = user;
        this.content = content;
        this.messageID = messageID;
    }
}

export interface User {
    id: string;
    username: string;
    displayName: string;
    avatarURL: string;
}