const { SlashCommandBuilder, PermissionFlagsBits, EmbedBuilder } = require("discord.js");
const fs = require("fs");

module.exports = {
    data: new SlashCommandBuilder()
        .setName("announce")
        .setDescription("Announcement system")

        // ---------------- DM GROUP ----------------
        .addSubcommandGroup(group =>
            group
                .setName("dm")
                .setDescription("Send direct messages")
                .addSubcommand(sub =>
                    sub
                        .setName("send")
                        .setDescription("Send a DM to a user or everyone.")
                        .addStringOption(opt =>
                            opt.setName("message")
                                .setDescription("Message to send")
                                .setRequired(true))
                        .addUserOption(opt =>
                            opt.setName("user")
                                .setDescription("User to DM"))
                        .addBooleanOption(opt =>
                            opt.setName("everyone")
                                .setDescription("DM everyone"))))
        
        // ---------------- STREAM GROUP ----------------
        .addSubcommandGroup(group =>
            group
                .setName("stream")
                .setDescription("Post streaming/social announcements")
                .addSubcommand(sub =>
                    sub
                        .setName("start")
                        .setDescription("Post a start announcement")
                        .addStringOption(opt =>
                            opt.setName("platform")
                                .setDescription("Choose a platform")
                                .setRequired(true)
                                .addChoices(
                                    { name: "Twitch", value: "twitch" },
                                    { name: "TikTok", value: "tiktok" },
                                    { name: "Instagram", value: "instagram" },
                                    { name: "YouTube", value: "youtube" }
                                )))

                .addSubcommand(sub =>
                    sub
                        .setName("end")
                        .setDescription("Post an end announcement")
                        .addStringOption(opt =>
                            opt.setName("platform")
                                .setDescription("Choose a platform")
                                .setRequired(true)
                                .addChoices(
                                    { name: "Twitch", value: "twitch" },
                                    { name: "TikTok", value: "tiktok" },
                                    { name: "Instagram", value: "instagram" },
                                    { name: "YouTube", value: "youtube" }
                                ))))

        // ---------------- RULES COMMAND ----------------
        .addSubcommand(sub =>
            sub
                .setName("rules")
                .setDescription("Post a rules embed with verification.")
                .addStringOption(opt =>
                    opt.setName("message")
                        .setDescription("Rules text")
                        .setRequired(true)))
    ,

    // ==================================================
    // EXECUTE
    // ==================================================
    async execute(interaction) {

        let group = null;
        try { group = interaction.options.getSubcommandGroup(); } catch {}
        const sub = interaction.options.getSubcommand();


        // ==================================================
        // DM SYSTEM
        // ==================================================
        if (group === "dm" && sub === "send") {

            if (!interaction.member.permissions.has(PermissionFlagsBits.Administrator))
                return interaction.reply({ content: "❌ You do not have permission.", flags: 64 });

            const msg = interaction.options.getString("message");
            const targetUser = interaction.options.getUser("user");
            const sendToAll = interaction.options.getBoolean("everyone");

            // DM single user
            if (targetUser) {
                try {
                    await targetUser.send(msg);
                    return interaction.reply({ content: `📩 Sent to **${targetUser.tag}**`, flags: 64 });
                } catch {
                    return interaction.reply({ content: `❌ Could not DM **${targetUser.tag}**`, flags: 64 });
                }
            }

            // Must select everyone if no user specified
            if (!sendToAll)
                return interaction.reply({ content: "❌ Choose a user OR enable **everyone**.", flags: 64 });

            // Start mass DM
            await interaction.reply({ content: "📨 Mass DM started!", flags: 64 });

            (async () => {
                const members = await interaction.guild.members.fetch();
                const users = members.filter(m => !m.user.bot).map(m => m.user);

                let success = 0, fail = 0;

                for (const u of users) {
                    try {
                        await u.send(msg);
                        success++;
                    } catch {
                        fail++;
                    }
                    await new Promise(r => setTimeout(r, 700));
                }

                try {
                    await interaction.user.send(
                        `📊 **Mass DM Result:**\n✔ Sent: ${success}\n❌ Failed: ${fail}`
                    );
                } catch {}
            })();

            return; // prevent fall-through
        }



        // ==================================================
        // STREAM / SOCIAL SYSTEM
        // ==================================================
        const ROLE = "1444670259964416180";
        const ANNOUNCE_CHANNEL = "1441314859483664456";
        const PING = "<@&1441314857566732362>";

        const LINKS = {
            twitch: "https://www.twitch.tv/boogiebhoyy",
            tiktok: "https://www.tiktok.com/@tobyraphael?lang=en-GB",
            instagram: "https://www.instagram.com/tobyraphaell/",
            youtube: "https://www.youtube.com/@BoogieBhoy"
        };


        if (group === "stream") {

            // Role check
            if (!interaction.member.roles.cache.has(ROLE))
                return interaction.reply({ content: "❌ Only content creators may announce streams.", flags: 64 });

            const platform = interaction.options.getString("platform");
            const link = LINKS[platform];

            const channel = interaction.guild.channels.cache.get(ANNOUNCE_CHANNEL);
            if (!channel) 
                return interaction.reply({ content: "❌ Announcement channel not found.", flags: 64 });

            // Format message
            let text = "";

            if (sub === "start") {
                text =
`${PING} 🚀 **New content on ${platform.toUpperCase()}!**
Go show support ❤️  

👉 ${link}`;
            }

            if (sub === "end") {
                text =
`📺 **${platform.toUpperCase()} content finished!**
Thanks for watching ❤️  

Got ideas or feedback?  
Share them in <#1444692235936596102>  

👉 ${link}`;
            }

            await channel.send(text);

            return interaction.reply({
                content: `✅ ${platform.toUpperCase()} announcement posted!`,
                flags: 64
            });
        }



        // ==================================================
        // RULES SYSTEM
        // ==================================================
        if (sub === "rules") {

            if (!interaction.member.permissions.has(PermissionFlagsBits.Administrator))
                return interaction.reply({ content: "❌ Only admins can post rules.", flags: 64 });

            const rulesText = interaction.options.getString("message");
            const RULE_CHANNEL = "1441314859303178279";

            const ch = interaction.guild.channels.cache.get(RULE_CHANNEL);
            if (!ch) 
                return interaction.reply({ content: "❌ Rules channel not found.", flags: 64 });

            const embed = new EmbedBuilder()
                .setColor("#2ecc71")
                .setTitle("📜 Welcome to Boogie’s Community Server!")
                .setDescription(rulesText.split(/(?=\d+\.)/g).join("\n"))
                .setFooter({ text: "Click the checkmark to verify." })
                .setTimestamp();

            const msg = await ch.send({ embeds: [embed] });

            await msg.react("✅");
            fs.writeFileSync("./rules_message_id.txt", msg.id);

            return interaction.reply({ content: "✅ Rules message posted!", flags: 64 });
        }



        // ==================================================
        // FALLBACK (NEVER HIT NOW)
        // ==================================================
        return interaction.reply({ content: "⚠ Unknown subcommand.", flags: 64 });
    }
};
