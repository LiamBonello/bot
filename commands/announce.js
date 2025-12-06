const { SlashCommandBuilder, PermissionFlagsBits, EmbedBuilder } = require('discord.js');
const fs = require('fs');

module.exports = {

    // =========================
    // COMMAND DEFINITION
    // =========================
    data: new SlashCommandBuilder()
        .setName('announce')
        .setDescription('Announcement system')

        // ----- DM GROUP -----
        .addSubcommandGroup(group =>
            group
                .setName('dm')
                .setDescription('Send direct messages')
                .addSubcommand(sub =>
                    sub
                        .setName('send')
                        .setDescription('Send a DM to a user or everyone.')
                        .addStringOption(opt =>
                            opt.setName('message')
                                .setDescription('Message to send')
                                .setRequired(true))
                        .addUserOption(opt =>
                            opt.setName('user')
                                .setDescription('User to DM'))
                        .addBooleanOption(opt =>
                            opt.setName('everyone')
                                .setDescription('DM everyone in the server')))
        )

        // ----- STREAM GROUP -----
        .addSubcommandGroup(group =>
            group
                .setName('stream')
                .setDescription('Stream announcements')
                .addSubcommand(sub =>
                    sub
                        .setName('start')
                        .setDescription('Start a stream announcement')
                        .addStringOption(opt =>
                            opt
                                .setName('platform')
                                .setDescription('Choose a platform')
                                .setRequired(true)
                                .addChoices({ name: 'Twitch', value: 'twitch' })
                        ))
                .addSubcommand(sub =>
                    sub
                        .setName('end')
                        .setDescription('End a stream announcement')
                        .addStringOption(opt =>
                            opt
                                .setName('platform')
                                .setDescription('Choose a platform')
                                .setRequired(true)
                                .addChoices({ name: 'Twitch', value: 'twitch' })
                        ))
        )

        // ----- RULES COMMAND -----
        .addSubcommand(sub =>
            sub
                .setName('rules')
                .setDescription('Post a rules embed with verification reaction.')
                .addStringOption(opt =>
                    opt.setName('message')
                        .setDescription('Rules text to post.')
                        .setRequired(true)
                )
        ),

    // =========================
    // COMMAND EXECUTION
    // =========================
    async execute(interaction) {

        // Safely detect group (rules has no group)
        let group = null;
        try { group = interaction.options.getSubcommandGroup(); } catch {}

        const sub = interaction.options.getSubcommand();


        // ============================================================
        // ======================== DM SYSTEM ==========================
        // ============================================================
        if (group === 'dm' && sub === 'send') {

            if (!interaction.member.permissions.has(PermissionFlagsBits.Administrator))
                return interaction.reply({ content: '❌ You do not have permission.', flags: 64 });

            const messageToSend = interaction.options.getString('message');
            const targetUser = interaction.options.getUser('user');
            const dmEveryone = interaction.options.getBoolean('everyone');

            // DM ONE USER
            if (targetUser) {
                try {
                    await targetUser.send(messageToSend);
                    return interaction.reply({ content: `📩 Sent to **${targetUser.tag}**`, flags: 64 });
                } catch {
                    return interaction.reply({ content: `❌ Could not DM **${targetUser.tag}**`, flags: 64 });
                }
            }

            // must enable everyone if no user selected
            if (!dmEveryone)
                return interaction.reply({ content: '❌ Choose a user OR enable **everyone**.', flags: 64 });

            // ⭐ IMMEDIATE REPLY — prevents "Unknown interaction" crash
            await interaction.reply({
                content: '📨 Mass DM started! Messages are sending in the background.',
                flags: 64
            });

            // ⭐ DM LOOP IN BACKGROUND — safe for slow Raspberry Pi
            (async () => {

                const members = await interaction.guild.members.fetch();
                const recipients = members.filter(m => !m.user.bot).map(m => m.user);

                let success = 0, failed = 0;

                for (const user of recipients) {

                    try {
                        await user.send(messageToSend);
                        success++;
                    } catch {
                        failed++;
                    }

                    // prevent rate limits
                    await new Promise(res => setTimeout(res, 700));
                }

                // optional: DM summary to the admin
                try {
                    await interaction.user.send(
                        `📊 **Mass DM Report:**\n✔ Sent: ${success}\n❌ Failed: ${failed}`
                    );
                } catch { }

            })();

            return; // command fully handled
        }


        // ============================================================
        // ===================== STREAM SYSTEM =========================
        // ============================================================
        const CONTENT_CREATOR_ROLE = '1444670259964416180';
        const ANNOUNCEMENTS_CHANNEL = '1441314859483664456';
        const MEMBERS_ROLE = '<@&1441314857566732362>';
        const TWITCH_LINK = 'https://www.twitch.tv/boogiebhoyy';

        if (group === 'stream') {

            if (!interaction.member.roles.cache.has(CONTENT_CREATOR_ROLE))
                return interaction.reply({ content: '❌ Only content creators may announce streams.', flags: 64 });

            const platform = interaction.options.getString('platform');
            const channel = interaction.guild.channels.cache.get(ANNOUNCEMENTS_CHANNEL);

            if (!channel)
                return interaction.reply({ content: '❌ Announcement channel not found.', flags: 64 });

            // STREAM START
            if (platform === 'twitch' && sub === 'start') {

                const announcement =
`${MEMBERS_ROLE} 🎉 **Boogey is NOW LIVE on Twitch!**
Come hang out and enjoy the stream!
👉 ${TWITCH_LINK}`;

                await channel.send(announcement);
                return interaction.reply({ content: '✅ Twitch start announcement posted!', flags: 64 });
            }

            // STREAM END
            if (platform === 'twitch' && sub === 'end') {

                const announcement =
`📺 **The Twitch stream has ended!**
Thanks for watching ❤️

💬 **Ideas or feedback?**
Share them in <#1444692235936596102> to help us grow!`;

                await channel.send(announcement);
                return interaction.reply({ content: '✅ Twitch end announcement posted!', flags: 64 });
            }
        }


        // ============================================================
        // ======================= RULES SYSTEM ========================
        // ============================================================
        if (sub === 'rules') {

            if (!interaction.member.permissions.has(PermissionFlagsBits.Administrator))
                return interaction.reply({ content: '❌ Only admins can post rules.', flags: 64 });

            const rulesText = interaction.options.getString('message');
            const RULES_CHANNEL = '1441314859303178279';

            const rulesChannel = interaction.guild.channels.cache.get(RULES_CHANNEL);

            if (!rulesChannel)
                return interaction.reply({ content: '❌ Rules channel not found.', flags: 64 });

            const embed = new EmbedBuilder()
                .setColor('#2ecc71')
                .setTitle('📜 Welcome to Boogie’s Community Server!')
                .setDescription(
                    rulesText
                        .split(/(?=\d+\.)/g)
                        .join('\n')
                )
                .setFooter({ text: 'Click the checkmark below to verify.' })
                .setTimestamp();

            const sent = await rulesChannel.send({ embeds: [embed] });

            await sent.react('✅');
            fs.writeFileSync('./rules_message_id.txt', sent.id);

            return interaction.reply({ content: '✅ Rules embed posted!', flags: 64 });
        }


        // ============================================================
        // ======================= UNSUPPORTED =========================
        // ============================================================
        return interaction.reply({ content: '⚠ Unsupported command.', flags: 64 });
    }
};
