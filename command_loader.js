// command_loader.js

const fs = require('fs');
const path = require('path');
const { REST, Routes, Collection } = require('discord.js');
const config = require('./config.json');

const commandsDir = path.join(__dirname, 'commands');

async function registerCommands(client, guildIds) {
  console.log("🔄 Registering commands...");

  client.commands = new Collection();
  const commandFiles = fs.readdirSync(commandsDir).filter(file => file.endsWith('.js'));
  const guildCommands = {};

  for (const guildId of guildIds) {
    guildCommands[guildId] = [];
  }

  for (const file of commandFiles) {
    const commandModule = require(path.join(commandsDir, file));
    const commands = Array.isArray(commandModule.data)
      ? commandModule.data
      : [commandModule.data];

    for (const cmd of commands) {
      if (!cmd?.name || !cmd?.toJSON) {
        console.warn(`⚠️ Skipping invalid command in ${file}`);
        continue;
      }

      client.commands.set(cmd.name, commandModule);
      for (const guildId of guildIds) {
        guildCommands[guildId].push(cmd.toJSON());
      }
    }
  }

  const rest = new REST({ version: '10' }).setToken(config.token);

  for (const guildId of guildIds) {
    try {
      await rest.put(
        Routes.applicationGuildCommands(config.clientId, guildId),
        { body: guildCommands[guildId] }
      );
      console.log(`✅ Registered ${guildCommands[guildId].length} commands to ${guildId}`);
    } catch (err) {
      console.error(`❌ Failed to register commands to guild ${guildId}:`, err);
    }
  }
}

module.exports = { registerCommands };
