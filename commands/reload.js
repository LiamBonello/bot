// commands/reload.js

const { SlashCommandBuilder, PermissionFlagsBits } = require('discord.js');
const { registerCommands } = require('../command_loader');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('reload')
    .setDescription('Reload all bot commands and sync them (admin only).')
    .setDefaultMemberPermissions(PermissionFlagsBits.Administrator),

  async execute(interaction) {
    if (!interaction.member.permissions.has(PermissionFlagsBits.Administrator)) {
      await interaction.reply({ content: '❌ You don’t have permission to run this command.', ephemeral: true });
      return;
    }

    await interaction.deferReply({ ephemeral: true });

    try {
      const guildIds = interaction.client.guilds.cache.map(g => g.id);
      await registerCommands(interaction.client, guildIds);
      await interaction.editReply('✅ Commands reloaded and synced successfully!');
    } catch (error) {
      console.error('❌ Error during /reload:', error);
      await interaction.editReply(`❌ An error occurred: ${error.message}`);
    }
  }
};