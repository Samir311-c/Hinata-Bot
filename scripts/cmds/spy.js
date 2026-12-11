const fs = require("fs-extra");
const path = require("path");
const { createCanvas, loadImage } = require("canvas");

// ---------- Avatar effect helpers ----------
const avatarEffects = ["avatar_love", "avatar_anger", "avatar_laugh", "avatar_cry"];
const withEffect = (body) => ({
        body,
        effect: avatarEffects[Math.floor(Math.random() * avatarEffects.length)]
});

// ইফেক্টসহ ছবি পাঠায়; ইফেক্ট পাঠাতে fail করলেই শুধু সাধারণ মেসেজ যাবে
const sendFx = async (message, body, filePath) => {
        const att = () => (filePath ? { attachment: fs.createReadStream(filePath) } : {});
        try {
                return await message.reply({ ...withEffect(body), ...att() });
        } catch (e) {
                try {
                        return await message.reply({ body, ...att() });
                } catch (e2) {
                        return null;
                }
        }
};

// ---------- Game list (key = name saved in userData.data.games) ----------
const GAMES = [
        ["quiz", "Quiz"], ["flag", "Flag"],
        ["cartoon", "Cartoon"], ["freefire", "Free Fire"],
        ["waifu", "Waifu"], ["aniquiz", "Aniquiz"],
        ["guess", "Guess"], ["mine", "Mine"],
        ["slot", "Slot"], ["actor", "Actor"],
        ["dice", "Dice"], ["spin", "Spin"]
];
const GAME_COLORS = ["#19d3ff", "#ff6b81", "#c07cff", "#ff9f43", "#ff6bd6", "#f5c542"];
const BAR_GOAL = 50; // plays needed to fill the progress bar

// ---------- Helpers ----------
function formatNumber(num) {
        if (!num) return "0";
        let n = typeof num !== "number" ? parseInt(num) || 0 : num;
        const units = ["", "K", "M", "B", "T"];
        let unit = 0;
        while (n >= 1000 && ++unit < units.length) n /= 1000;
        return n.toFixed(1).replace(/\.0$/, "") + units[unit];
}

// Level 1->2 needs 100 exp, 2->3 needs 270, 3->4 needs 440 ...
function getLevelInfo(exp) {
        let level = 1, start = 0, need = 100;
        while (exp >= start + need) {
                start += need;
                level++;
                need = 100 + 170 * (level - 1);
        }
        return { level, current: exp - start, need };
}

const countOf = (v) => Array.isArray(v) ? v.length : (parseInt(v) || 0);

function getPlays(data, key) {
        const g = data?.games?.[key];
        if (typeof g === "number") return g;
        if (g && typeof g === "object") return parseInt(g.plays) || 0;
        return parseInt(data?.[`${key}Plays`]) || 0;
}

function rr(ctx, x, y, w, h, r) {
        ctx.beginPath();
        ctx.moveTo(x + r, y);
        ctx.arcTo(x + w, y, x + w, y + h, r);
        ctx.arcTo(x + w, y + h, x, y + h, r);
        ctx.arcTo(x, y + h, x, y, r);
        ctx.arcTo(x, y, x + w, y, r);
        ctx.closePath();
}

function text(ctx, str, x, y, font, color, align = "left") {
        ctx.font = font;
        ctx.fillStyle = color;
        ctx.textAlign = align;
        ctx.fillText(str, x, y);
}

function fit(ctx, str, maxW, size, weight = "bold") {
        let s = size;
        do { ctx.font = `${weight} ${s}px sans-serif`; s -= 2; }
        while (ctx.measureText(str).width > maxW && s > 20);
        return ctx.font;
}

async function drawCard(info) {
        const W = 1200, H = 1710;
        const canvas = createCanvas(W, H);
        const ctx = canvas.getContext("2d");

        // gradient border
        const border = ctx.createLinearGradient(0, 0, W, H);
        border.addColorStop(0, "#ff3b4e");
        border.addColorStop(0.5, "#6a7fb5");
        border.addColorStop(1, "#19d3c5");
        ctx.fillStyle = border;
        ctx.fillRect(0, 0, W, H);

        // dark background
        const bg = ctx.createLinearGradient(0, 0, 0, H);
        bg.addColorStop(0, "#0d1128");
        bg.addColorStop(1, "#0a0d20");
        ctx.fillStyle = bg;
        ctx.fillRect(10, 10, W - 20, H - 20);

        // stars
        for (let i = 0; i < 70; i++) {
                ctx.fillStyle = `rgba(255,255,255,${(Math.random() * 0.5 + 0.1).toFixed(2)})`;
                ctx.beginPath();
                ctx.arc(20 + Math.random() * (W - 40), 20 + Math.random() * (H - 40), Math.random() * 1.8 + 0.4, 0, Math.PI * 2);
                ctx.fill();
        }

        // ----- header panel -----
        ctx.fillStyle = "#14172e";
        rr(ctx, 35, 30, 1130, 250, 30); ctx.fill();

        const cx = 170, cy = 155;
        const ring = ctx.createLinearGradient(cx - 112, cy - 112, cx + 112, cy + 112);
        ring.addColorStop(0, "#19e0ff");
        ring.addColorStop(1, "#b36bff");
        ctx.fillStyle = ring;
        ctx.beginPath(); ctx.arc(cx, cy, 113, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = "#0d1128";
        ctx.beginPath(); ctx.arc(cx, cy, 101, 0, Math.PI * 2); ctx.fill();

        ctx.save();
        ctx.beginPath(); ctx.arc(cx, cy, 95, 0, Math.PI * 2); ctx.clip();
        if (info.avatar) {
                ctx.drawImage(info.avatar, cx - 95, cy - 95, 190, 190);
        } else {
                ctx.fillStyle = "#2a2f5a";
                ctx.fillRect(cx - 95, cy - 95, 190, 190);
                text(ctx, (info.name[0] || "?").toUpperCase(), cx, cy + 28, "bold 84px sans-serif", "#ffffff", "center");
        }
        ctx.restore();

        ctx.font = fit(ctx, info.name, 560, 56);
        ctx.fillStyle = "#ffffff"; ctx.textAlign = "left";
        ctx.fillText(info.name, 320, 125);
        text(ctx, `ID: ${info.uid}`, 320, 163, "28px sans-serif", "#9aa0b8");
        text(ctx, info.nickname ? `Nickname: ${info.nickname}` : "No Nickname", 320, 193, "22px sans-serif", "#7d839c");
        text(ctx, info.classText, 320, 226, "bold 28px sans-serif", "#8b90a8");

        text(ctx, `LEVEL ${info.level}`, 1110, 115, "bold 30px sans-serif", "#ffffff", "right");
        text(ctx, `${info.exp} EXP`, 1110, 153, "bold 26px sans-serif", "#c07cff", "right");

        // ----- 3 stat cards -----
        const stats = [
                ["BALANCE", formatNumber(info.money), "#19e68c"],
                ["LEVEL", String(info.level), "#ffffff"],
                ["GAME PLAYS", String(info.totalPlays), "#c07cff"]
        ];
        stats.forEach(([label, val, color], i) => {
                const x = 35 + i * 375;
                ctx.fillStyle = "#14172e";
                rr(ctx, x, 305, 350, 130, 22); ctx.fill();
                text(ctx, label, x + 25, 352, "bold 24px sans-serif", "#8b90a8");
                text(ctx, val, x + 25, 410, "bold 46px sans-serif", color);
        });

        // ----- section title helper -----
        const section = (title, y, lineW) => {
                text(ctx, title, 85, y, "bold 36px sans-serif", "#ffffff");
                const g = ctx.createLinearGradient(35, 0, 35 + lineW, 0);
                g.addColorStop(0, "#b36bff");
                g.addColorStop(1, "#19d3ff");
                ctx.fillStyle = g;
                ctx.fillRect(35, y + 10, lineW, 5);
                // small badge icon
                ctx.fillStyle = "#c07cff";
                rr(ctx, 40, y - 28, 30, 30, 9); ctx.fill();
                ctx.fillStyle = "#14172e";
                ctx.beginPath(); ctx.arc(55, y - 18, 5, 0, Math.PI * 2); ctx.fill();
                rr(ctx, 46, y - 10, 18, 8, 4); ctx.fill();
        };

        // ----- user details -----
        section("USER DETAILS", 512, 375);
        const details = [
                ["EXP", `${info.current} / ${info.need}`],
                ["EXP Rank", `#${info.expRank}`],
                ["Money Rank", `#${info.moneyRank}`],
                ["Tasks", String(info.tasks)],
                ["Achievements", String(info.achievements)],
                ["VIP Status", info.vipText]
        ];
        details.forEach(([label, val], i) => {
                const x = i % 2 === 0 ? 35 : 615;
                const y = 550 + Math.floor(i / 2) * 88;
                ctx.fillStyle = "#14172e";
                rr(ctx, x, y, 550, 75, 18); ctx.fill();
                text(ctx, label, x + 22, y + 32, "bold 22px sans-serif", "#8b90a8");
                text(ctx, val, x + 528, y + 60, "bold 26px sans-serif", "#c07cff", "right");
        });

        // ----- game achievements -----
        section("GAME ACHIEVEMENTS", 880, 420);
        GAMES.forEach(([key, label], i) => {
                const x = i % 2 === 0 ? 35 : 615;
                const y = 915 + Math.floor(i / 2) * 123;
                const plays = info.plays[key] || 0;
                const color = GAME_COLORS[i % GAME_COLORS.length];

                ctx.fillStyle = "#14172e";
                rr(ctx, x, y, 550, 105, 20); ctx.fill();

                // icon badge (first letter)
                ctx.fillStyle = color;
                rr(ctx, x + 22, y + 16, 30, 30, 9); ctx.fill();
                text(ctx, label[0], x + 37, y + 39, "bold 20px sans-serif", "#14172e", "center");

                text(ctx, label, x + 64, y + 40, "bold 27px sans-serif", "#ffffff");
                text(ctx, `${plays} Plays`, x + 528, y + 40, "bold 23px sans-serif", "#f5c542", "right");

                // progress bar
                ctx.fillStyle = "#23274a";
                rr(ctx, x + 22, y + 56, 506, 12, 6); ctx.fill();
                if (plays > 0) {
                        const fw = Math.max(12, Math.min(1, plays / BAR_GOAL) * 506);
                        ctx.fillStyle = "#19e68c";
                        rr(ctx, x + 22, y + 56, fw, 12, 6); ctx.fill();
                }

                text(ctx, plays > 0 ? "ACTIVE PLAYER" : "NOT PLAYED", x + 22, y + 94, "bold 18px sans-serif", plays > 0 ? "#19e68c" : "#7d839c");
        });

        // footer
        text(ctx, `Updated: ${info.updated}`, W / 2, 1680, "23px sans-serif", "#6f7592", "center");

        return canvas.toBuffer("image/png");
}

module.exports = {
        config: {
                name: "spy",
                aliases: ["spyinfo", "whoami"],
                version: "2.0",
                author: "MahMUD",
                countDown: 10,
                role: 0,
                description: {
                        bn: "যেকোনো ইউজারের প্রোফাইল কার্ড (ছবি) দেখুন",
                        en: "Show a profile card image of any user",
                        vi: "Xem thẻ hồ sơ của bất kỳ người dùng nào"
                },
                category: "info",
                guide: {
                        bn: '   {pn}: নিজের তথ্য দেখুন\n   {pn} <@tag/reply/UID>: ইউজারের তথ্য দেখুন',
                        en: '   {pn}: See your card\n   {pn} <@tag/reply/UID>: Check user card',
                        vi: '   {pn}: Xem thẻ của bạn\n   {pn} <@tag/reply/UID>: Xem thẻ người dùng'
                }
        },

        langs: {
                bn: { error: "× তথ্য সংগ্রহ করতে সমস্যা হয়েছে: %1। প্রয়োজনে Contact MahMUD।" },
                en: { error: "× Failed to fetch info: %1. Contact MahMUD for help." },
                vi: { error: "× Lỗi lấy thông tin: %1. Liên hệ MahMUD để hỗ trợ." }
        },

        onStart: async function ({ event, message, api, args, usersData, getLang }) {
                const authorName = String.fromCharCode(77, 97, 104, 77, 85, 68);
                if (this.config.author !== authorName) {
                        return message.reply("You are not authorized to change the author name.");
                }

                const { senderID, mentions, type, messageReply, threadID } = event;
                let uid = type === "message_reply" ? messageReply.senderID : Object.keys(mentions)[0] || senderID;

                if (args[0] && !args[0].startsWith("--")) {
                        if (/^\d+$/.test(args[0])) uid = args[0];
                        else {
                                const match = args[0].match(/profile\.php\?id=(\d+)/);
                                if (match) uid = match[1];
                        }
                }

                const cacheDir = path.join(__dirname, "cache");
                const filePath = path.join(cacheDir, `spy_${uid}_${Date.now()}.png`);

                try {
                        await fs.ensureDir(cacheDir);

                        const allUsers = await usersData.getAll();
                        const userData = (await usersData.get(uid)) || {};
                        const data = userData.data || {};

                        let user = {};
                        try { user = (await api.getUserInfo(uid))[uid] || {}; } catch (e) {}

                        const money = userData.money || 0;
                        const exp = userData.exp || 0;
                        const { level, current, need } = getLevelInfo(exp);

                        const expRank = [...allUsers].sort((a, b) => (b.exp || 0) - (a.exp || 0)).findIndex(u => u.userID == uid) + 1;
                        const moneyRank = [...allUsers].sort((a, b) => (b.money || 0) - (a.money || 0)).findIndex(u => u.userID == uid) + 1;

                        // nickname in this chat
                        let nickname = "";
                        try {
                                const th = await api.getThreadInfo(threadID);
                                nickname = th.nicknames?.[uid] || "";
                        } catch (e) {}

                        // avatar
                        let avatar = null;
                        try {
                                const url = await usersData.getAvatarUrl(uid);
                                avatar = await loadImage(url);
                        } catch (e) {}

                        const plays = {};
                        let totalPlays = 0;
                        for (const [key] of GAMES) {
                                plays[key] = getPlays(data, key);
                                totalPlays += plays[key];
                        }

                        const botConfig = global.GoatBot.config;
                        const isVip = (botConfig.vipUser || []).includes(String(uid));
                        const isAdmin = (botConfig.adminBot || []).includes(String(uid));

                        const d = new Date();
                        const dateStr = d.toLocaleDateString("en-GB", { timeZone: "Asia/Dhaka" });
                        const timeStr = d.toLocaleTimeString("en-US", { timeZone: "Asia/Dhaka", hour: "2-digit", minute: "2-digit", hour12: true });

                        const buffer = await drawCard({
                                uid,
                                name: user.name || userData.name || "Unknown",
                                nickname,
                                avatar,
                                classText: isAdmin ? "BOT ADMIN" : isVip ? "VIP PLAYER" : "FREE PLAYER",
                                vipText: isVip ? "VIP" : "NORMAL",
                                level, current, need, exp, money,
                                expRank, moneyRank,
                                tasks: countOf(data.tasks),
                                achievements: countOf(data.achievements),
                                plays, totalPlays,
                                updated: `${dateStr} • ${timeStr}`
                        });

                        await fs.writeFile(filePath, buffer);
                        await sendFx(message, "", filePath);
                } catch (err) {
                        await sendFx(message, getLang("error", err.message));
                } finally {
                        fs.remove(filePath).catch(() => {});
                }
        }
};
