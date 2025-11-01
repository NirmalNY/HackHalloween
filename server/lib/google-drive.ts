import { google } from 'googleapis';

let connectionSettings: any;
let pdfParse: any;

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

export async function searchDriveFiles(query: string, maxResults: number = 10) {
  const drive = await getUncachableGoogleDriveClient();
  
  // Escape single quotes to prevent query injection
  const escapedQuery = query.replace(/'/g, "\\'");
  
  // Search in both file name and full text content
  const searchQuery = `(name contains '${escapedQuery}' or fullText contains '${escapedQuery}') and trashed=false`;
  
  const response = await drive.files.list({
    q: searchQuery,
    fields: 'files(id, name, mimeType, webViewLink, createdTime, modifiedTime, size)',
    spaces: 'drive',
    pageSize: maxResults,
    orderBy: 'modifiedTime desc',
  });
  
  return response.data.files || [];
}

export async function downloadFile(fileId: string) {
  const drive = await getUncachableGoogleDriveClient();
  
  const response = await drive.files.get(
    { fileId, alt: 'media' },
    { responseType: 'arraybuffer' }
  );
  
  return Buffer.from(response.data as ArrayBuffer);
}

export async function extractPdfText(pdfBuffer: Buffer): Promise<string> {
  try {
    // Dynamically import pdf-parse (CommonJS module)
    if (!pdfParse) {
      const pdfParseModule = await import('pdf-parse');
      pdfParse = pdfParseModule.default || pdfParseModule;
    }
    
    const data = await pdfParse(pdfBuffer);
    return data.text;
  } catch (error) {
    console.error('Error extracting PDF text:', error);
    return '';
  }
}

export async function extractTextFromFile(fileId: string, mimeType: string): Promise<string> {
  try {
    const fileBuffer = await downloadFile(fileId);
    
    if (mimeType === 'application/pdf') {
      return await extractPdfText(fileBuffer);
    } else if (mimeType === 'text/plain') {
      return fileBuffer.toString('utf-8');
    }
    
    return '';
  } catch (error) {
    console.error(`Error extracting text from file ${fileId}:`, error);
    return '';
  }
}

export async function getFileMetadata(fileId: string) {
  const drive = await getUncachableGoogleDriveClient();
  
  const response = await drive.files.get({
    fileId,
    fields: 'id, name, mimeType, webViewLink, createdTime, modifiedTime, size',
  });
  
  return response.data;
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
    fields: 'id, name, webViewLink, createdTime, modifiedTime',
  });
  
  return response.data;
}

export async function uploadFile(
  fileName: string,
  content: Buffer | string,
  mimeType: string,
  folderId?: string
) {
  const drive = await getUncachableGoogleDriveClient();
  const { Readable } = await import('stream');
  
  const fileMetadata: any = {
    name: fileName,
  };
  
  if (folderId) {
    fileMetadata.parents = [folderId];
  }
  
  // Convert content to stream
  const stream = Readable.from(typeof content === 'string' ? [content] : [content]);
  
  const media = {
    mimeType: mimeType,
    body: stream,
  };
  
  const response = await drive.files.create({
    requestBody: fileMetadata,
    media: media,
    fields: 'id, name, webViewLink, createdTime, modifiedTime, mimeType',
  });
  
  return response.data;
}

export async function listFilesInFolder(folderId: string) {
  const drive = await getUncachableGoogleDriveClient();
  
  const response = await drive.files.list({
    q: `'${folderId}' in parents and trashed=false`,
    fields: 'files(id, name, mimeType, webViewLink, createdTime, modifiedTime)',
    orderBy: 'createdTime desc',
    pageSize: 1000,
  });
  
  return response.data.files || [];
}

export async function listAllTopicFolders(inboxFolderId: string) {
  const drive = await getUncachableGoogleDriveClient();
  
  const response = await drive.files.list({
    q: `'${inboxFolderId}' in parents and mimeType='application/vnd.google-apps.folder' and trashed=false`,
    fields: 'files(id, name)',
    spaces: 'drive',
    pageSize: 1000,
  });
  
  return response.data.files || [];
}

export async function findBestMatchingFolder(
  topicName: string,
  alternativeTopics: string[],
  inboxFolderId: string
): Promise<{ id: string; name: string } | null> {
  const allFolders = await listAllTopicFolders(inboxFolderId);
  
  if (allFolders.length === 0) {
    return null;
  }
  
  // Normalize topic names for comparison
  const normalizedTopic = topicName.toLowerCase().trim();
  const normalizedAlternatives = alternativeTopics.map(t => t.toLowerCase().trim());
  
  // Check for exact match first
  const exactMatch = allFolders.find(f => 
    f.name?.toLowerCase().trim() === normalizedTopic
  );
  
  if (exactMatch && exactMatch.id && exactMatch.name) {
    return { id: exactMatch.id, name: exactMatch.name };
  }
  
  // Check alternative topics
  for (const alt of normalizedAlternatives) {
    const altMatch = allFolders.find(f => 
      f.name?.toLowerCase().trim() === alt
    );
    if (altMatch && altMatch.id && altMatch.name) {
      return { id: altMatch.id, name: altMatch.name };
    }
  }
  
  // Check for partial matches (folder name contains topic or vice versa)
  const partialMatch = allFolders.find(f => {
    const folderName = f.name?.toLowerCase().trim() || '';
    return folderName.includes(normalizedTopic) || normalizedTopic.includes(folderName);
  });
  
  if (partialMatch && partialMatch.id && partialMatch.name) {
    return { id: partialMatch.id, name: partialMatch.name };
  }
  
  return null;
}

export async function getFileContent(fileId: string) {
  const drive = await getUncachableGoogleDriveClient();
  
  const response = await drive.files.get({
    fileId,
    alt: 'media',
  }, {
    responseType: 'text',
  });
  
  return response.data as string;
}

export async function listFoldersInFolder(parentId?: string) {
  const drive = await getUncachableGoogleDriveClient();
  
  let query = `mimeType='application/vnd.google-apps.folder' and trashed=false`;
  if (parentId) {
    query += ` and '${parentId}' in parents`;
  }
  
  const response = await drive.files.list({
    q: query,
    fields: 'files(id, name, createdTime, modifiedTime)',
    orderBy: 'name',
    pageSize: 1000,
  });
  
  return response.data.files || [];
}

export async function getEmailsFromDrive(inboxEmail?: string) {
  const rootFolder = await findFolderByName('AgentMail Emails');
  if (!rootFolder) {
    return [];
  }

  const emails: Array<{
    id: string;
    fileName: string;
    content: string;
    from: string;
    to: string;
    subject: string;
    date: string;
    webViewLink?: string;
    createdTime: string;
  }> = [];

  let inboxFolders: Array<{ id?: string | null; name?: string | null }> = [];
  if (inboxEmail) {
    const inboxFolder = await findFolderByName(inboxEmail, rootFolder.id!);
    if (inboxFolder) {
      inboxFolders = [inboxFolder];
    }
  } else {
    inboxFolders = await listFoldersInFolder(rootFolder.id!);
  }

  for (const inboxFolder of inboxFolders) {
    const senderFolders = await listFoldersInFolder(inboxFolder.id!);
    
    for (const senderFolder of senderFolders) {
      const files = await listFilesInFolder(senderFolder.id!);
      
      for (const file of files) {
        if (file.mimeType === 'text/plain') {
          try {
            const content = await getFileContent(file.id!);
            
            const fromMatch = content.match(/^From: (.+)$/m);
            const toMatch = content.match(/^To: (.+)$/m);
            const subjectMatch = content.match(/^Subject: (.+)$/m);
            const dateMatch = content.match(/^Date: (.+)$/m);
            
            const bodyStartIndex = content.indexOf('\n\n');
            const body = bodyStartIndex !== -1 ? content.substring(bodyStartIndex + 2) : '';
            
            emails.push({
              id: file.id!,
              fileName: file.name!,
              content: body,
              from: fromMatch ? fromMatch[1] : senderFolder.name!,
              to: toMatch ? toMatch[1] : inboxFolder.name!,
              subject: subjectMatch ? subjectMatch[1] : file.name!.replace(/\.txt$/, ''),
              date: dateMatch ? dateMatch[1] : file.createdTime!,
              webViewLink: file.webViewLink || undefined,
              createdTime: file.createdTime!,
            });
          } catch (error) {
            console.error(`Error reading file ${file.id}:`, error);
          }
        }
      }
    }
  }

  return emails.sort((a, b) => new Date(b.createdTime).getTime() - new Date(a.createdTime).getTime());
}
