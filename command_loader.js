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

        // Support multiple-commands-per-file OR single command
        const dataArray = Array.isArray(commandModule.data)
            ? commandModule.data
            : [commandModule.data];

        const mainCommand = dataArray[0];

        if (!mainCommand?.name || !mainCommand?.toJSON) {
            console.warn(`⚠️ Invalid command in ${file}, skipping.`);
            continue;
        }

        // 💥 FIX: Only register the module ONCE for the main command
        client.commands.set(mainCommand.name, commandModule);

        // Register command JSON once per guild
        for (const guildId of guildIds) {
            guildCommands[guildId].push(mainCommand.toJSON());
        }
    }

    const rest = new REST({ version: '10' }).setToken(config.token);

    // Upload slash commands to guilds
    for (const guildId of guildIds) {
        try {
            await rest.put(
                Routes.applicationGuildCommands(config.clientId, guildId),
                { body: guildCommands[guildId] }
            );
            console.log(`✅ Registered ${guildCommands[guildId].length} commands to guild ${guildId}`);
        } catch (err) {
            console.error(`❌ Failed to register commands in guild ${guildId}:`, err);
        }
    }
}

module.exports = { registerCommands };
