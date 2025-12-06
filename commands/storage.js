const { SlashCommandBuilder, PermissionFlagsBits } = require('discord.js');
const bcrypt = require('bcryptjs');
const { db, bucket, encryptPassword, decryptPassword } = require('../firebaseutil');
const { activeDmContexts } = require('../globals');
const TECH_USER_ID = '249204177748754432'; // Replace with your Discord ID

module.exports = {
  data: [
    new SlashCommandBuilder()
      .setName('storage')
      .setDescription('Access your storage account.'),
    new SlashCommandBuilder()
      .setName('getstorages')
      .setDescription('List and manage all storage accounts (tech access only).')
      .setDefaultMemberPermissions(PermissionFlagsBits.Administrator)
  ],

  

  async execute(interaction) {
    if (interaction.commandName === 'storage') {
      const userId = await verifyStoragePasswordOrSelf(interaction);
      if (!userId) return;

      const dm = await interaction.user.createDM();
      activeDmContexts[interaction.user.id] = 'storage';

      const userRef = db.collection('users').doc(userId);
      const userDoc = await userRef.get();

      if (!userDoc.exists) {
        await dm.send('🔐 Please enter a password to secure your storage account:');
        const pwMsg = await waitForDm(interaction.client, interaction.user.id, 120);
        const pw = pwMsg.content.trim();
        const hash = await bcrypt.hash(pw, 10);
        await userRef.set({ password: hash, recovery: encryptPassword(pw), folders: {} });
        await dm.send('✅ Storage account created.');
      }

      while (true) {
        await dm.send(
          '**Select an option by number:**\n' +
          '1️⃣ Upload files\n' +
          '2️⃣ Get file\n' +
          '3️⃣ Delete file\n' +
          '4️⃣ Delete folder\n' +
          '❌ Type `exit` to quit.'
        );
        let choice;
        try {
          const msg = await waitForDm(interaction.client, interaction.user.id, 120);
          choice = msg.content.trim().toLowerCase();
        } catch {
          await dm.send('⏰ Timeout. Run `/storage` again to restart.');
          break;
        }

        if (choice === 'exit') {
          await dm.send('👋 Exiting storage.');
          break;
        }

        try {
          switch (choice) {
            case '1':
              await handleUpload(dm, userRef, userId, interaction.client);
              break;
            case '2':
              await handleGetFile(dm, userRef, interaction.client);
              break;
            case '3':
              await handleDeleteFile(dm, userRef, userId, interaction.client);
              break;
            case '4':
              await handleDeleteFolder(dm, userRef, userId, interaction.client);
              break;
            default:
              await dm.send('❌ Invalid selection.');
          }
        } catch (err) {
          console.error('[Storage Error]', err);
          await dm.send('❌ An error occurred.');
          break;
        }
      }

      delete activeDmContexts[interaction.user.id];
    }

      
    if (interaction.user.id !== TECH_USER_ID) {
        await interaction.reply({ content: '❌ You do not have permission to use this command.', ephemeral: true });
        return;
    }

    const dm = await interaction.user.createDM();
    await interaction.reply({ content: '📥 Check your DMs for the storage management menu.', ephemeral: true });

    const users = await db.collection('users').get();
    if (users.empty) {
        await dm.send('📂 No storage accounts found.');
        return;
    }

    const accountData = {};
    const lines = [];

    for (const doc of users.docs) {
        const uid = doc.id;
        const data = doc.data();
        accountData[uid] = data;

        let name = '(unknown user)';
        try {
        const user = await interaction.client.users.fetch(uid);
        name = `${user.username}#${user.discriminator}`;
        } catch {}

        lines.push(`🧑 ${name} — \`${uid}\` | Password: ${data.password ? '✅' : '❌'}`);
    }

    await dm.send('📦 **Storage Accounts:**\n' + lines.join('\n') + '\n\nReply with a **User ID** to manage, or type `exit`.');

    const selectMsg = await waitForDm(interaction.client, interaction.user.id, 120);
    const selectedId = selectMsg.content.trim();
    if (selectedId.toLowerCase() === 'exit') return;

    if (!accountData[selectedId]) {
        await dm.send('❌ Invalid user ID.');
        return;
    }

    const selectedRef = db.collection('users').doc(selectedId);
    const selectedData = accountData[selectedId];

    while (true) {
        await dm.send(
        `🔧 Tech Controls for \`${selectedId}\`:\n` +
        '1️⃣ Retrieve password\n' +
        '2️⃣ Delete account\n' +
        '3️⃣ View folders/files\n' +
        '❌ Type `exit` to quit'
        );

        const cmd = await waitForDm(interaction.client, interaction.user.id, 120);
        const action = cmd.content.trim();

        if (action === '1') {
        const encrypted = selectedData.recovery;
        const decrypted = encrypted ? decryptPassword(encrypted) : '❌ Not stored.';
        await dm.send(`🔑 Password: \`${decrypted}\``);

        } else if (action === '2') {
        await selectedRef.delete();
        await dm.send(`🗑️ Account \`${selectedId}\` deleted.`);
        break;

        } else if (action === '3') {
        const folders = selectedData.folders || {};
        const folderNames = Object.keys(folders);
        if (!folderNames.length) {
            await dm.send('📁 No folders found.');
            continue;
        }

        await dm.send('📂 Folders:\n' + folderNames.map((f, i) => `${i + 1}. \`${f}\``).join('\n') + '\nReply with a folder name:');
        const fmsg = await waitForDm(interaction.client, interaction.user.id, 60);
        const fname = fmsg.content.trim().toLowerCase();

        if (!folders[fname]) {
            await dm.send('❌ Folder not found.');
            continue;
        }

        const files = folders[fname];
        if (!files.length) {
            await dm.send('📂 Folder is empty.');
            continue;
        }

        await dm.send('📄 Files:\n' + files.map((f, i) => `${i + 1}. \`${f.filename}\``).join('\n') + '\nReply with number or `back`.');
        const fselect = await waitForDm(interaction.client, interaction.user.id, 60);
        if (fselect.content.trim().toLowerCase() === 'back') continue;

        const index = parseInt(fselect.content.trim()) - 1;
        if (files[index]) {
            await dm.send(`🔗 ${files[index].url}`);
        } else {
            await dm.send('❌ Invalid selection.');
        }

        } else if (action.toLowerCase() === 'exit') {
        await dm.send('👋 Exiting tech mode.');
        break;
        } else {
        await dm.send('❌ Invalid option.');
        }
    }


async function waitForDm(client, userId, timeout = 60) {
  return new Promise((resolve, reject) => {
    const filter = m => m.author.id === userId && m.channel.type === 1;
    client.once('messageCreate', msg => {
      if (filter(msg)) resolve(msg);
    });
    setTimeout(() => reject('timeout'), timeout * 1000);
  });
}

async function verifyStoragePasswordOrSelf(interaction) {
  const userId = interaction.user.id;
  const dm = await interaction.user.createDM();
  activeDmContexts[userId] = 'storage_auth';

  await interaction.reply({ content: '🔐 Check your DMs to continue.', ephemeral: true });
  await dm.send('Enter a shared storage password or type `skip` for your own account.');

  try {
    const msg = await waitForDm(interaction.client, userId, 120);
    const input = msg.content.trim();

    if (input.toLowerCase() === 'skip') return userId;

    const users = await db.collection('users').get();
    for (const doc of users.docs) {
      const data = doc.data();
      if (data.password && await bcrypt.compare(input, data.password)) {
        await dm.send('✅ Access granted.');
        return doc.id;
      }
    }

    await dm.send('❌ Invalid password.');
    return null;

  } catch {
    await dm.send('⏰ Timeout.');
    return null;

  } finally {
    delete activeDmContexts[userId];
  }
}

async function waitForMessage(client, userId, timeout = 60) {
  return new Promise((resolve, reject) => {
    const filter = m => m.author.id === userId && m.channel.type === 1;
    client.once('messageCreate', msg => {
      if (filter(msg)) resolve(msg);
    });
    setTimeout(() => reject(new Error('timeout')), timeout * 1000);
  });
}

async function handleUpload(dm, userRef, userId, client) {
  await dm.send('📂 Enter the folder to upload files to:');
  const folderMsg = await waitForMessage(client, dm.recipient.id, 60);
  const folderName = folderMsg.content.trim().toLowerCase();

  await dm.send('📎 Upload files. Send `done` when finished.');
  const files = [];

  while (true) {
    const msg = await waitForMessage(client, dm.recipient.id, 180);
    if (msg.content.toLowerCase() === 'done') break;

    if (!msg.attachments.size) {
      await dm.send('❌ No file attached. Try again or type `done`.');
      continue;
    }

    for (const attachment of msg.attachments.values()) {
      const buffer = await fetch(attachment.url).then(res => res.arrayBuffer());
      const blob = bucket.file(`${userId}/${folderName}/${attachment.name}`);
      await blob.save(Buffer.from(buffer), {
        contentType: attachment.contentType,
        public: true
      });
      const url = `https://storage.googleapis.com/${bucket.name}/${blob.name}`;

      const userDoc = (await userRef.get()).data();
      const folders = userDoc.folders || {};
      const folderFiles = folders[folderName] || [];

      folderFiles.push({
        filename: attachment.name,
        url,
        timestamp: new Date().toISOString()
      });
      folders[folderName] = folderFiles;
      await userRef.update({ folders });

      await dm.send(`✅ Uploaded: \`${attachment.name}\`\n🔗 ${url}`);
    }
  }

  await dm.send(`✅ Finished uploading to **${folderName}**.`);
}

async function handleGetFile(dm, userRef, userId, client) {
  const userDoc = (await userRef.get()).data();
  const folders = userDoc.folders || {};
  const folderNames = Object.keys(folders);

  if (!folderNames.length) {
    await dm.send('📁 No folders available.');
    return;
  }

  await dm.send(`📁 Available folders:\n${folderNames.map(n => `- \`${n}\``).join('\n')}\nReply with a folder name:`);
  const folderMsg = await waitForMessage(client, dm.recipient.id, 60);
  const folderName = folderMsg.content.trim().toLowerCase();

  const files = folders[folderName];
  if (!files?.length) {
    await dm.send('❌ Folder not found or empty.');
    return;
  }

  await dm.send(`📄 Files in \`${folderName}\`:\n${files.map((f, i) => `${i + 1}. ${f.filename}`).join('\n')}`);
  await dm.send('Reply with the file number:');
  const indexMsg = await waitForMessage(client, dm.recipient.id, 60);
  const index = parseInt(indexMsg.content.trim()) - 1;

  if (files[index]) {
    await dm.send(`📄 **${files[index].filename}**\n🔗 ${files[index].url}`);
  } else {
    await dm.send('❌ Invalid selection.');
  }
}

async function handleDeleteFile(dm, userRef, userId, client) {
  const userDoc = (await userRef.get()).data();
  const folders = userDoc.folders || {};
  const folderNames = Object.keys(folders);

  if (!folderNames.length) {
    await dm.send('📁 No folders available.');
    return;
  }

  await dm.send(`🗂 Select a folder to delete from:\n${folderNames.map(n => `- \`${n}\``).join('\n')}`);
  const folderMsg = await waitForMessage(client, dm.recipient.id, 60);
  const folderName = folderMsg.content.trim().toLowerCase();
  const files = folders[folderName];

  if (!files?.length) {
    await dm.send('❌ Folder not found or empty.');
    return;
  }

  await dm.send(`📄 Files in \`${folderName}\`:\n${files.map((f, i) => `${i + 1}. ${f.filename}`).join('\n')}\nType a number to delete or \`done\` to exit.`);
  while (true) {
    const msg = await waitForMessage(client, dm.recipient.id, 120);
    const content = msg.content.toLowerCase();
    if (content === 'done') break;

    const index = parseInt(content) - 1;
    const file = files[index];
    if (!file) {
      await dm.send('❌ Invalid number.');
      continue;
    }

    const blob = bucket.file(`${userId}/${folderName}/${file.filename}`);
    await blob.delete();

    files.splice(index, 1);
    folders[folderName] = files;
    await userRef.update({ folders });

    await dm.send(`🗑️ Deleted \`${file.filename}\`.`);
  }
}

async function handleDeleteFolder(dm, userRef, userId, client) {
  const userDoc = (await userRef.get()).data();
  const folders = userDoc.folders || {};
  const folderNames = Object.keys(folders);

  if (!folderNames.length) {
    await dm.send('📁 No folders to delete.');
    return;
  }

  await dm.send(`🧹 Which folder do you want to delete?\n${folderNames.map(n => `- \`${n}\``).join('\n')}`);
  const folderMsg = await waitForMessage(client, dm.recipient.id, 60);
  const folderName = folderMsg.content.trim().toLowerCase();

  const files = folders[folderName];
  if (!files) {
    await dm.send('❌ Folder not found.');
    return;
  }

  for (const f of files) {
    const blob = bucket.file(`${userId}/${folderName}/${f.filename}`);
    await blob.delete();
  }

  delete folders[folderName];
  await userRef.update({ folders });
  await dm.send(`🗑️ Folder \`${folderName}\` deleted.`);
}
  }
}