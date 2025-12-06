// command_loader.js

const fs = require('fs');
const path = require('path');
const { REST, Routes, Collection } = require('discord.js');

// ❌ Removed config.json (secrets no longer loaded from file)
// ✅ Use environment variables instead
const TOKEN = process.env.TOKEN;
const CLIENT_ID = process.env.CLIENT_ID;

const commandsDir = path.join(__dirname, 'commands');

async function registerCommands(client, guildIds) {
  console.log("🔄 Registering commands...");

  client.commands = new Collection();
  const commandFiles = fs.readdirSync(commandsDir).filter(file => file.endsWith('.js'));
  const guildCommands = {};

  // Prepare command storage per guild
  for (const guildId of guildIds) {
    guildCommands[guildId] = [];
  }

  // Load all commands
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

      // Save command in client collection
      client.commands.set(cmd.name, commandModule);

      // Register per guild
      for (const guildId of guildIds) {
        guildCommands[guildId].push(cmd.toJSON());
      }
    }
  }

  // REST client for Discord API
  const rest = new REST({ version: '10' }).setToken(TOKEN);

  // Register commands to each guild
  for (const guildId of guildIds) {
    try {
      await rest.put(
        Routes.applicationGuildCommands(CLIENT_ID, guildId),
        { body: guildCommands[guildId] }
      );
      console.log(`✅ Registered ${guildCommands[guildId].length} commands to guild ${guildId}`);
    } catch (err) {
      console.error(`❌ Failed to register commands to guild ${guildId}:`, err);
    }
  }
}

module.exports = { registerCommands };
