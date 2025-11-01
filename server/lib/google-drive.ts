import { google } from 'googleapis';

let connectionSettings: any;

async function getAccessToken() {
  if (connectionSettings && connectionSettings.settings.expires_at && new Date(connectionSettings.settings.expires_at).getTime() > Date.now()) {
    return connectionSettings.settings.access_token;
  }
  
  const hostname = process.env.REPLIT_CONNECTORS_HOSTNAME
  const xReplitToken = process.env.REPL_IDENTITY 
    ? 'repl ' + process.env.REPL_IDENTITY 
    : process.env.WEB_REPL_RENEWAL 
    ? 'depl ' + process.env.WEB_REPL_RENEWAL 
    : null;

  if (!xReplitToken) {
    throw new Error('X_REPLIT_TOKEN not found for repl/depl');
  }

  connectionSettings = await fetch(
    'https://' + hostname + '/api/v2/connection?include_secrets=true&connector_names=google-drive',
    {
      headers: {
        'Accept': 'application/json',
        'X_REPLIT_TOKEN': xReplitToken
      }
    }
  ).then(res => res.json()).then(data => data.items?.[0]);

  const accessToken = connectionSettings?.settings?.access_token || connectionSettings.settings?.oauth?.credentials?.access_token;

  if (!connectionSettings || !accessToken) {
    throw new Error('Google Drive not connected');
  }
  return accessToken;
}

export async function getUncachableGoogleDriveClient() {
  const accessToken = await getAccessToken();

  const oauth2Client = new google.auth.OAuth2();
  oauth2Client.setCredentials({
    access_token: accessToken
  });

  return google.drive({ version: 'v3', auth: oauth2Client });
}

export async function createFolder(name: string, parentId?: string) {
  const drive = await getUncachableGoogleDriveClient();
  
  const fileMetadata: any = {
    name,
    mimeType: 'application/vnd.google-apps.folder',
  };
  
  if (parentId) {
    fileMetadata.parents = [parentId];
  }
  
  const response = await drive.files.create({
    requestBody: fileMetadata,
    fields: 'id, name',
  });
  
  return response.data;
}

export async function findFolderByName(name: string, parentId?: string) {
  const drive = await getUncachableGoogleDriveClient();
  
  // Escape single quotes in the name to prevent query injection
  const escapedName = name.replace(/'/g, "\\'");
  
  let query = `mimeType='application/vnd.google-apps.folder' and name='${escapedName}' and trashed=false`;
  if (parentId) {
    query += ` and '${parentId}' in parents`;
  }
  
  const response = await drive.files.list({
    q: query,
    fields: 'files(id, name)',
    spaces: 'drive',
  });
  
  return response.data.files?.[0] || null;
}

export async function getOrCreateFolder(name: string, parentId?: string) {
  const existing = await findFolderByName(name, parentId);
  if (existing) {
    return existing;
  }
  return await createFolder(name, parentId);
}

export async function uploadEmailAsTextFile(
  fileName: string,
  content: string,
  folderId?: string
) {
  const drive = await getUncachableGoogleDriveClient();
  
  const fileMetadata: any = {
    name: fileName,
    mimeType: 'text/plain',
  };
  
  if (folderId) {
    fileMetadata.parents = [folderId];
  }
  
  const media = {
    mimeType: 'text/plain',
    body: content,
  };
  
  const response = await drive.files.create({
    requestBody: fileMetadata,
    media: media,
    fields: 'id, name, webViewLink',
  });
  
  return response.data;
}
