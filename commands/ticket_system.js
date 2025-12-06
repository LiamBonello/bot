const {
    SlashCommandBuilder,
    PermissionFlagsBits,
    EmbedBuilder,
    ButtonBuilder,
    ButtonStyle,
    ActionRowBuilder,
    ChannelType,
    PermissionsBitField
} = require('discord.js');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('create')
        .setDescription('Create ticket buttons.')
        .addSubcommand(sub =>
            sub
                .setName('ticket')
                .setDescription('Create a ticket card in the suggestions-and-feedback channel.')
                .addStringOption(opt =>
                    opt.setName('title')
                        .setDescription('Ticket title')
                        .setRequired(true))
                .addStringOption(opt =>
                    opt.setName('description')
                        .setDescription('Short description of what this ticket is for')
                        .setRequired(true))
        )
        .setDefaultMemberPermissions(PermissionFlagsBits.Administrator),

    async execute(interaction) {
        if (interaction.isChatInputCommand()) {
            const title = interaction.options.getString('title');
            const description = interaction.options.getString('description');

            const embed = new EmbedBuilder()
                .setTitle(title)
                .setDescription(description)
                .setColor('#2ecc71');

            const button = new ActionRowBuilder().addComponents(
                new ButtonBuilder()
                    .setCustomId(`open_ticket_${title.replace(/\s+/g, '_').toLowerCase()}`)
                    .setLabel('Open Ticket')
                    .setStyle(ButtonStyle.Success)
            );

            const suggestionsChannel = interaction.guild.channels.cache.get('1444692235936596102');

            await suggestionsChannel.send({ embeds: [embed], components: [button] });

            return interaction.reply({
                content: '✅ Ticket card created!',
                ephemeral: true
            });
        }

        // BUTTON: OPEN TICKET
        if (interaction.isButton() && interaction.customId.startsWith('open_ticket_')) {
            const ticketType = interaction.customId
                .replace('open_ticket_', '')
                .replace(/_/g, ' ');

            const categoryId = '1441314859303178271';

            const channel = await interaction.guild.channels.create({
                name: `ticket-${interaction.user.username}`,
                type: ChannelType.GuildText,
                parent: categoryId,
                permissionOverwrites: [
                    {
                        id: interaction.guild.id,
                        deny: [PermissionsBitField.Flags.ViewChannel]
                    },
                    {
                        id: interaction.user.id,
                        allow: [PermissionsBitField.Flags.ViewChannel, PermissionsBitField.Flags.SendMessages]
                    },
                    {
                        id: '1441314857566732363',
                        allow: [PermissionsBitField.Flags.ViewChannel, PermissionsBitField.Flags.SendMessages]
                    },
                    {
                        id: '1441314857566732364',
                        allow: [PermissionsBitField.Flags.ViewChannel, PermissionsBitField.Flags.SendMessages]
                    },
                    {
                        id: '1441314857566732365',
                        allow: [PermissionsBitField.Flags.ViewChannel, PermissionsBitField.Flags.SendMessages]
                    }
                ]
            });

            const embed = new EmbedBuilder()
                .setTitle(`New Ticket – ${ticketType}`)
                .setDescription(
                    `Hello ${interaction.user}, please explain your request in detail.\n` +
                    `A team member will be with you shortly.`
                )
                .setColor('#3498db');

            const closeRow = new ActionRowBuilder().addComponents(
                new ButtonBuilder()
                    .setCustomId('close_ticket')
                    .setLabel('Close Ticket')
                    .setStyle(ButtonStyle.Danger)
            );

            await channel.send({ embeds: [embed], components: [closeRow] });

            return interaction.reply({
                content: `📨 Your ticket has been opened: ${channel}`,
                ephemeral: true
            });
        }

        // BUTTON: CLOSE TICKET
        if (interaction.isButton() && interaction.customId === 'close_ticket') {

            const closedCategoryId = '1444702793469395118'; // Closed tickets category

            await interaction.reply({
                content: '📁 Moving ticket to the closed tickets category...',
                flags: 64 // ephemeral
            });

            // Move the ticket channel to the closed category
            try {
                await interaction.channel.setParent(closedCategoryId, { lockPermissions: false });
            } catch (err) {
                console.error("❌ Failed to move ticket channel:", err);
            }

            // Optional: rename to show it's closed
            try {
                await interaction.channel.setName(`closed-${interaction.channel.name}`);
            } catch (err) {
                console.error("❌ Failed to rename ticket channel:", err);
            }
        }


    }
};
