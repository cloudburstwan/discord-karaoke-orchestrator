import express from 'express';
import KaraokeController from "./controllers/Karaoke.ts";
import DiscordController from "./controllers/Discord.ts";
import {WebSocketServer} from "ws";
import type KaraokeItem from "./types/KaraokeItem.ts";

const karaokeController = new KaraokeController();
const discordController = new DiscordController(karaokeController);

const app = express();
const wss = new WebSocketServer({ noServer: true });

app.use(express.urlencoded({ extended: true }));

app.use((req, res, next) => {
    res.header("Access-Control-Allow-Origin", "*");
    next();
});

// Progress karaoke queue
app.post('/progress', (req, res) => {
    let skipping = false;
    if (req.query.skip === 'true')
        skipping = true;

    karaokeController.increaseQueuePointer(skipping);

    res.sendStatus(204);
});

app.post('/lock', (req, res) => {
    karaokeController.lockQueue(req.query.queue as "primary" | "secondary");
    res.sendStatus(204);
});

app.post('/unlock', (req, res) => {
    karaokeController.unlockQueue(req.query.queue as "primary" | "secondary");
    res.sendStatus(204);
});

app.post('/queueReminder', (req, res) => {
    if (req.query.state == "stop") {
        discordController.stopQueueReminderInterval();
        res.sendStatus(204);
    } else {
        const durationStr = req.query.duration as string;
        let duration = 5;
        if (!isNaN(parseInt(durationStr)))
            duration = parseInt(durationStr);

        discordController.startQueueReminderInterval(duration);
        res.sendStatus(204);
    }
});

app.get('/stage', async (req, res) => {
    const userId = req.query.user as string;
    if (!userId) {
        res.status(400).json({
            code: "USER_MISSING",
            message: "User ID is required."
        });
        return;
    }
    const inStage = await discordController.isUserInStage(userId);
    res.status(200).json({ inStage });
});

app.post('/stage', async (req, res) => {
    const userId = req.query.user as string;
    if (!userId) {
        res.status(400).json({
            code: "USER_MISSING",
            message: "User ID is required."
        });
        return;
    }
    try {
        await discordController.inviteUserToSpeak(userId);
        res.status(204).send();
    } catch (err) {
        console.error('Encountered error while inviting user to stage:', err);
        res.status(500).json({
            code: "INVITE_FAILED",
            message: "Failed to invite user to stage. Check backend console for more details."
        });
    }
});

// Delay item
app.post('/:uuid', (req, res) => {
    const count = parseInt(req.query.count as string);
    if (isNaN(count)) {
        res.status(400).json({
            code: "COUNT_INVALID",
            message: "Count must be a number."
        });
        return;
    }

    karaokeController.delay(req.params.uuid as string, count);

    res.sendStatus(204);
});

// Delete karaoke entry
app.delete('/:uuid', (req, res) => {
    karaokeController.remove(req.params.uuid as string);
    res.header("Access-Control-Allow-Origin", "*").sendStatus(204);
});

wss.on('connection', (ws) => {
    setImmediate(() => {
        ws.send(JSON.stringify({
            type: 'welcome',
            welcome: {
                keepAlive: 15,
                queue: karaokeController.queue,
                queueLengths: karaokeController.lengths,
                queueLockStatus: karaokeController.queueLockStatus,
                now: karaokeController.now
            }
        }));
    });

    setInterval(() => {
        ws.send(JSON.stringify({
            type: 'keepAlive',
            keepAlive: {
                timestamp: Date.now(),
            }
        }));
    }, 10000);
});

karaokeController.on('queue', (queue: KaraokeItem[]) => {
    wss.clients.forEach(ws => {
        ws.send(JSON.stringify({
            type: 'queue',
            queue: {
                queue: queue,
                queueLengths: karaokeController.lengths
            }
        }));
    });
});

karaokeController.on('queueLock', (queueLock) => {
    wss.clients.forEach(ws => {
        ws.send(JSON.stringify({
            type: 'queueLock',
            queueLock: queueLock
        }));
    });
});

karaokeController.on('now', (current: KaraokeItem) => {
    wss.clients.forEach(ws => {
        ws.send(JSON.stringify({
            type: 'now',
            now: current
        }));
    });
});

const httpServer = app.listen(80);
httpServer.on('upgrade', (request, socket, head) => {
    wss.handleUpgrade(request, socket, head, (ws) => {
        wss.emit('connection', ws, request);
    });
})