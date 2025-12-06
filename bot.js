const { 
  Client, 
  GatewayIntentBits, 
  Partials, 
  Events, 
  ChannelType 
} = require('discord.js');

const { registerCommands } = require('./command_loader');
const { activeDmContexts } = require('./globals');
const fs = require('fs');
const path = require('path');

// ❌ Removed config.json (Token + Client ID now come from environment variables)
const setup = require('./setup.json');

// ✅ Load secrets from environment variables
const TOKEN = process.env.TOKEN;
const CLIENT_ID = process.env.CLIENT_ID;

// Guild IDs can still come from setup.json or env — keeping as-is unless you want to migrate it
const GUILD_IDS = process.env.GUILD_IDS
  ? process.env.GUILD_IDS.split(',')
  : setup.guildIds.map(id => id.toString());

const SUPPORT_CATEGORY_ID = setup.support_category_id;

const client = new Client({
  intents: [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildMessages,
    GatewayIntentBits.DirectMessages,
    GatewayIntentBits.MessageContent,
    GatewayIntentBits.GuildMembers,
    GatewayIntentBits.GuildMessageReactions
  ],
  partials: [
    Partials.Channel,
    Partials.Message,
    Partials.Reaction
  ]
});


// =============== READY EVENT ===============
client.once(Events.ClientReady, async () => {
  console.log(`Logged in as ${client.user.tag} (ID: ${client.user.id})`);
  console.log("🟢 Bot is online. Commands are registering...");
  await registerCommands(client, GUILD_IDS);
});


// =============== SLASH COMMAND + BUTTON HANDLING ===============
client.on(Events.InteractionCreate, async interaction => {

  // ---- SLASH COMMANDS ----
  if (interaction.isChatInputCommand()) {

    const command = client.commands.get(interaction.commandName);

    if (!command) {
      console.warn(`⚠️ No matching command for /${interaction.commandName}`);
      return;
    }

    try {
      await command.execute(interaction, client);
    } catch (error) {
      console.error(`❌ Error executing /${interaction.commandName}:`, error);

      const replyPayload = {
        content: '❌ There was an error while executing this command.',
        flags: 64 // ephemeral
      };

      if (interaction.deferred || interaction.replied) {
        await interaction.followUp(replyPayload);
      } else {
        await interaction.reply(replyPayload);
      }
    }

    return;
  }

  // ---- BUTTONS (Ticket System) ----
  if (interaction.isButton()) {

    const customId = interaction.customId;
    const isTicketButton =
      customId.startsWith('open_ticket_') ||
      customId === 'close_ticket';

    if (!isTicketButton) return;

    const ticketCommand = client.commands.get('create');

    if (!ticketCommand || typeof ticketCommand.execute !== 'function') {
      console.warn('⚠️ Ticket system command not found or missing execute()');
      return;
    }

    try {
      await ticketCommand.execute(interaction, client);
    } catch (err) {
      console.error('❌ Button Handler Error (ticket system):', err);
    }
  }
});


// =============== REACTION ROLE FOR RULES CHECKMARK ===============
const MEMBER_ROLE = '1441314857566732362';

client.on(Events.MessageReactionAdd, async (reaction, user) => {
  if (user.bot) return;

  if (reaction.partial) {
    try { await reaction.fetch(); } catch { return; }
  }

  let rulesMessageId;
  try {
    rulesMessageId = fs.readFileSync('./rules_message_id.txt', 'utf8');
  } catch {
    return;
  }

  if (reaction.message.id !== rulesMessageId) return;
  if (reaction.emoji.name !== '✅') return;

  const member = await reaction.message.guild.members.fetch(user.id);
  member.roles.add(MEMBER_ROLE).catch(() => {});
});

client.on(Events.MessageReactionRemove, async (reaction, user) => {
  if (user.bot) return;

  if (reaction.partial) {
    try { await reaction.fetch(); } catch { return; }
  }

  let rulesMessageId;
  try {
    rulesMessageId = fs.readFileSync('./rules_message_id.txt', 'utf8');
  } catch {
    return;
  }

  if (reaction.message.id !== rulesMessageId) return;
  if (reaction.emoji.name !== '✅') return;

  const member = await reaction.message.guild.members.fetch(user.id);
  member.roles.remove(MEMBER_ROLE).catch(() => {});
});


// =============== DM SUPPORT HANDLING ===============

function sanitizeUsername(username) {
  return username.toLowerCase().replace(/\W+/g, '-').replace(/^-+|-+$/g, '');
}

client.on(Events.MessageCreate, async (message) => {
  console.log(`Message received: ${message.content} (from ${message.author.tag})`);

  if (message.author.bot) return;

  if (message.channel.type === ChannelType.DM) {
    const ctx = activeDmContexts[message.author.id];
    console.log(`[DM Check] Message: ${message.content} | Context: ${ctx}`);

    if (!ctx) {
      await handleDm(message);
    } else {
      console.log(`🔒 Skipping DM from ${message.author.tag} — context: ${ctx}`);
    }
  }
});

async function handleDm(message) {
  console.log("Handling DM...");

  let guild = client.guilds.cache.find(g =>
    g.channels.cache.some(c => c.parentId === SUPPORT_CATEGORY_ID)
  );

  if (!guild) {
    console.error("❌ Guild not found with the support category!");
    return;
  }

  const supportCategory = guild.channels.cache.get(SUPPORT_CATEGORY_ID);
  if (!supportCategory) {
    console.error("❌ Support category not found!");
    return;
  }

  let channel = supportCategory.children.cache.find(
    ch => ch.topic === message.author.id.toString()
  );

  if (!channel) {
    try {
      const channelName = sanitizeUsername(`support-${message.author.username}`);
      channel = await guild.channels.create({
        name: channelName,
        type: ChannelType.GuildText,
        parent: supportCategory,
        topic: message.author.id.toString()
      });

      await channel.send(`🆕 New support ticket created for **<@${message.author.id}>**.`);
      await message.author.send("🆕 Your support request has been received! A team member will reply here.");
    } catch (e) {
      console.error(`❌ Failed to create support channel: ${e}`);
    }
  }

  if (channel) {
    await channel.send(`**${message.author.username}:** ${message.content}`);
  }
}


// =============== LOGIN BOT ===============
client.login(TOKEN);
