const { SlashCommandBuilder, PermissionFlagsBits, EmbedBuilder } = require('discord.js');
const fs = require('fs');

module.exports = {

    data: new SlashCommandBuilder()
        .setName('announce')
        .setDescription('Announcement system')

        // ------------------ DM GROUP ------------------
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
                                .setDescription('DM everyone')))
        )

        // ---------------- STREAM GROUP ----------------
        .addSubcommandGroup(group =>
            group
                .setName('stream')
                .setDescription('Social / Stream announcements')
                .addSubcommand(sub =>
                    sub
                        .setName('start')
                        .setDescription('Post a start announcement')
                        .addStringOption(opt =>
                            opt.setName('platform')
                                .setDescription('Choose a platform')
                                .setRequired(true)
                                .addChoices(
                                    { name: 'Twitch', value: 'twitch' },
                                    { name: 'TikTok', value: 'tiktok' },
                                    { name: 'Instagram', value: 'instagram' },
                                    { name: 'YouTube', value: 'youtube' }
                                )))
                .addSubcommand(sub =>
                    sub
                        .setName('end')
                        .setDescription('Post an end announcement')
                        .addStringOption(opt =>
                            opt.setName('platform')
                                .setDescription('Choose a platform')
                                .setRequired(true)
                                .addChoices(
                                    { name: 'Twitch', value: 'twitch' },
                                    { name: 'TikTok', value: 'tiktok' },
                                    { name: 'Instagram', value: 'instagram' },
                                    { name: 'YouTube', value: 'youtube' }
                                )))
        )

        // ---------------- RULES COMMAND ----------------
        .addSubcommand(sub =>
            sub
                .setName('rules')
                .setDescription('Post a rules embed with verification')
                .addStringOption(opt =>
                    opt.setName('message')
                        .setDescription('Rules text')
                        .setRequired(true)
                )
        ),

    // ==================================================
    // COMMAND EXECUTION
    // ==================================================

    async execute(interaction) {

        let group = null;
        try { group = interaction.options.getSubcommandGroup(); } catch {}
        const sub = interaction.options.getSubcommand();

        // ==================================================
        // DM SYSTEM
        // ==================================================
        if (group === 'dm' && sub === 'send') {

            if (!interaction.member.permissions.has(PermissionFlagsBits.Administrator))
                return interaction.reply({ content: '❌ You do not have permission.', flags: 64 });

            const messageToSend = interaction.options.getString('message');
            const targetUser = interaction.options.getUser('user');
            const dmEveryone = interaction.options.getBoolean('everyone');

            if (targetUser) {
                try {
                    await targetUser.send(messageToSend);
                    return interaction.reply({ content: `📩 Sent to **${targetUser.tag}**`, flags: 64 });
                } catch {
                    return interaction.reply({ content: `❌ Could not DM **${targetUser.tag}**`, flags: 64 });
                }
            }

            if (!dmEveryone)
                return interaction.reply({ content: '❌ Choose a user OR enable **everyone**.', flags: 64 });

            await interaction.reply({
                content: '📨 Mass DM started! Sending messages...',
                flags: 64
            });

            (async () => {
                const members = await interaction.guild.members.fetch();
                const users = members.filter(m => !m.user.bot).map(m => m.user);

                let success = 0, failed = 0;

                for (const usr of users) {
                    try {
                        await usr.send(messageToSend);
                        success++;
                    } catch {
                        failed++;
                    }
                    await new Promise(r => setTimeout(r, 700));
                }

                try {
                    await interaction.user.send(
                        `📊 **Mass DM Report:**\n✔ Sent: ${success}\n❌ Failed: ${failed}`
                    );
                } catch { }
            })();

            return;
        }

        // ==================================================
        // SOCIAL / STREAM ANNOUNCEMENT SYSTEM
        // ==================================================
        const CONTENT_CREATOR_ROLE = '1444670259964416180';
        const ANNOUNCEMENTS_CHANNEL = '1441314859483664456';
        const MEMBERS_ROLE = '<@&1441314857566732362>';

        const LINKS = {
            twitch: 'https://www.twitch.tv/boogiebhoyy',
            tiktok: 'https://www.tiktok.com/@tobyraphael?lang=en-GB',
            instagram: 'https://www.instagram.com/tobyraphaell/',
            youtube: 'https://www.youtube.com/@BoogieBhoy'
        };

        if (group === 'stream') {

            if (!interaction.member.roles.cache.has(CONTENT_CREATOR_ROLE))
                return interaction.reply({ content: '❌ Only content creators can announce streams.', flags: 64 });

            const platform = interaction.options.getString('platform');
            const channel = interaction.guild.channels.cache.get(ANNOUNCEMENTS_CHANNEL);

            if (!channel)
                return interaction.reply({ content: '❌ Announcement channel not found.', flags: 64 });

            const link = LINKS[platform];

            // START ANNOUNCEMENT
            if (sub === 'start') {

                const startMsg =
`${MEMBERS_ROLE} 🚀 **New content just dropped on ${platform.toUpperCase()}!**
Check it out and show some love ❤️

👉 ${link}`;

                await channel.send(startMsg);
                return interaction.reply({ content: `✅ ${platform} start announcement posted!`, flags: 64 });
            }

            // END ANNOUNCEMENT
            if (sub === 'end') {

                const endMsg =
`📺 **${platform.toUpperCase()} update finished!**
Thanks for the support, everyone ❤️

Have ideas or feedback?  
Share them in <#1444692235936596102> to help us improve!

👉 ${link}`;

                await channel.send(endMsg);
                return interaction.reply({ content: `✅ ${platform} end announcement posted!`, flags: 64 });
            }
        }

        // ==================================================
        // RULES SYSTEM
        // ==================================================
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
                    rulesText.split(/(?=\d+\.)/g).join('\n')
                )
                .setFooter({ text: 'Click the checkmark below to verify.' })
                .setTimestamp();

            const sent = await rulesChannel.send({ embeds: [embed] });

            await sent.react('✅');
            fs.writeFileSync('./rules_message_id.txt', sent.id);

            return interaction.reply({ content: '✅ Rules embed posted!', flags: 64 });
        }

        return interaction.reply({ content: '⚠ Unsupported command.', flags: 64 });
    }
};
