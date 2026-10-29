/**
 * Google Drive Cloud Auto-Backup Service for CashFlow
 * Uses Google Identity Services (GIS) token client with the restricted `drive.file` scope.
 */

export const GOOGLE_DRIVE_SCOPE = 'https://www.googleapis.com/auth/drive.file';
export const DEFAULT_BACKUP_FOLDER_NAME = 'CashFlow Backups';

export const DEFAULT_GOOGLE_CLIENT_ID =
  '143214400846-pp5e5hmfop5soc2rg461oohtrb34hpmb.apps.googleusercontent.com';

const LEGACY_CLIENT_ID = '211871184785-8fd9fodnivuap9vgj21j2ibpi72u0o2m.apps.googleusercontent.com';

export function getActiveGoogleClientId(configuredId?: string | null): string {
  if (configuredId && configuredId.trim() && configuredId.trim() !== LEGACY_CLIENT_ID) {
    return configuredId.trim();
  }
  const envId = (import.meta.env?.VITE_GOOGLE_CLIENT_ID as string) || '';
  if (envId.trim() && envId.trim() !== LEGACY_CLIENT_ID) {
    return envId.trim();
  }
  return DEFAULT_GOOGLE_CLIENT_ID;
}

export interface DriveBackupFile {
  id: string;
  name: string;
  size?: number;
  createdTime: string;
  modifiedTime?: string;
}

export interface GoogleDriveSyncState {
  enabled: boolean;
  connectedEmail: string | null;
  lastBackupTime: string | null;
  cadence: 'daily' | 'weekly' | 'manual';
  folderId: string | null;
}

const STORAGE_KEY_SYNC_STATE = 'cashflow_gdrive_sync_state';
const STORAGE_KEY_ACCESS_TOKEN = 'cashflow_gdrive_access_token';
const STORAGE_KEY_TOKEN_EXPIRY = 'cashflow_gdrive_token_expiry';

export function getStoredSyncState(): GoogleDriveSyncState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY_SYNC_STATE);
    if (raw) {
      return JSON.parse(raw);
    }
  } catch {}
  return {
    enabled: false,
    connectedEmail: null,
    lastBackupTime: null,
    cadence: 'daily',
    folderId: null,
  };
}

export function saveStoredSyncState(state: Partial<GoogleDriveSyncState>): GoogleDriveSyncState {
  const current = getStoredSyncState();
  const next: GoogleDriveSyncState = { ...current, ...state };
  try {
    localStorage.setItem(STORAGE_KEY_SYNC_STATE, JSON.stringify(next));
  } catch {}
  return next;
}

/**
 * Load Google Identity Services client script if not already present.
 */
export async function loadGisScript(): Promise<void> {
  if (typeof window !== 'undefined' && (window as any).google?.accounts?.oauth2) {
    return;
  }
  return new Promise((resolve, reject) => {
    const existing = document.getElementById('google-gis-client');
    if (existing) {
      existing.addEventListener('load', () => resolve());
      existing.addEventListener('error', () => reject(new Error('Failed to load Google GIS')));
      return;
    }
    const script = document.createElement('script');
    script.id = 'google-gis-client';
    script.src = 'https://accounts.google.com/gsi/client';
    script.async = true;
    script.defer = true;
    script.onload = () => resolve();
    script.onerror = () => reject(new Error('Failed to load Google GIS script'));
    document.head.appendChild(script);
  });
}

/**
 * Request an OAuth 2.0 access token for Google Drive.
 */
export async function requestGoogleDriveAccessToken(
  clientId: string,
  userEmail?: string,
  prompt = 'consent'
): Promise<{ token: string; email?: string }> {
  await loadGisScript();

  return new Promise((resolve, reject) => {
    try {
      const google = (window as any).google;
      if (!google?.accounts?.oauth2) {
        reject(new Error('Google Identity Services not initialized'));
        return;
      }

      const client = google.accounts.oauth2.initTokenClient({
        client_id: clientId,
        scope: GOOGLE_DRIVE_SCOPE,
        hint: userEmail || undefined,
        prompt: prompt,
        callback: (response: any) => {
          if (response.error) {
            reject(new Error(response.error_description || response.error));
            return;
          }
          if (!response.access_token) {
            reject(new Error('No access token received from Google'));
            return;
          }

          // Cache token for 50 minutes (Google tokens last 60 mins)
          const expiryTime = Date.now() + (response.expires_in || 3600) * 1000 - 600000;
          localStorage.setItem(STORAGE_KEY_ACCESS_TOKEN, response.access_token);
          localStorage.setItem(STORAGE_KEY_TOKEN_EXPIRY, String(expiryTime));

          resolve({ token: response.access_token });
        },
        error_callback: (err: any) => {
          reject(new Error(err?.message || 'Google authorization cancelled or failed'));
        },
      });

      client.requestAccessToken();
    } catch (err: any) {
      reject(err);
    }
  });
}

/**
 * Get valid access token (uses cached if still valid, or re-prompts silently)
 */
export async function getValidDriveAccessToken(clientId: string, userEmail?: string): Promise<string> {
  const token = localStorage.getItem(STORAGE_KEY_ACCESS_TOKEN);
  const expiry = parseInt(localStorage.getItem(STORAGE_KEY_TOKEN_EXPIRY) || '0', 10);

  if (token && expiry > Date.now()) {
    return token;
  }

  // Attempt silent renewal first
  try {
    const res = await requestGoogleDriveAccessToken(clientId, userEmail, '');
    return res.token;
  } catch {
    // If silent renewal fails, require consent prompt
    const res = await requestGoogleDriveAccessToken(clientId, userEmail, 'consent');
    return res.token;
  }
}

/**
 * Find or create the "CashFlow Backups" folder in Google Drive.
 */
export async function getOrCreateBackupFolder(
  accessToken: string,
  folderName = DEFAULT_BACKUP_FOLDER_NAME
): Promise<string> {
  // Check stored folderId first
  const state = getStoredSyncState();
  if (state.folderId) {
    // Verify it still exists in Drive
    try {
      const checkRes = await fetch(
        `https://www.googleapis.com/drive/v3/files/${state.folderId}?fields=id,trashed`,
        { headers: { Authorization: `Bearer ${accessToken}` } }
      );
      if (checkRes.ok) {
        const checkData = await checkRes.json();
        if (!checkData.trashed) return state.folderId;
      }
    } catch {}
  }

  // Search by name
  const query = `mimeType = 'application/vnd.google-apps.folder' and name = '${folderName}' and trashed = false`;
  const searchRes = await fetch(
    `https://www.googleapis.com/drive/v3/files?q=${encodeURIComponent(query)}&fields=files(id,name)`,
    { headers: { Authorization: `Bearer ${accessToken}` } }
  );

  if (searchRes.ok) {
    const searchData = await searchRes.json();
    if (searchData.files && searchData.files.length > 0) {
      const existingId = searchData.files[0].id;
      saveStoredSyncState({ folderId: existingId });
      return existingId;
    }
  }

  // Create new folder in root
  const createRes = await fetch('https://www.googleapis.com/drive/v3/files', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      name: folderName,
      mimeType: 'application/vnd.google-apps.folder',
      description: 'Automated backups created by CashFlow',
    }),
  });

  if (!createRes.ok) {
    const errData = await createRes.json();
    throw new Error(errData?.error?.message || 'Failed to create CashFlow Backups folder in Drive');
  }

  const createdData = await createRes.json();
  saveStoredSyncState({ folderId: createdData.id });
  return createdData.id;
}

/**
 * Upload a JSON backup file to Google Drive.
 */
export async function uploadBackupToDrive(
  accessToken: string,
  backupData: any,
  clientId: string
): Promise<{ success: boolean; fileId: string; fileName: string }> {
  const folderId = await getOrCreateBackupFolder(accessToken);

  const todayIso = new Date().toISOString().split('T')[0];
  const fileName = `cashflow-backup-${todayIso}.json`;
  const fileContent = JSON.stringify(backupData, null, 2);

  // Check if a backup for today already exists in the folder
  const query = `'${folderId}' in parents and name = '${fileName}' and trashed = false`;
  const existingRes = await fetch(
    `https://www.googleapis.com/drive/v3/files?q=${encodeURIComponent(query)}&fields=files(id,name)`,
    { headers: { Authorization: `Bearer ${accessToken}` } }
  );

  let fileId = '';
  if (existingRes.ok) {
    const existingData = await existingRes.json();
    if (existingData.files && existingData.files.length > 0) {
      fileId = existingData.files[0].id;
    }
  }

  if (fileId) {
    // Update existing file content
    const updateRes = await fetch(
      `https://www.googleapis.com/upload/drive/v3/files/${fileId}?uploadType=media`,
      {
        method: 'PATCH',
        headers: {
          Authorization: `Bearer ${accessToken}`,
          'Content-Type': 'application/json',
        },
        body: fileContent,
      }
    );

    if (!updateRes.ok) {
      throw new Error('Failed to update today\'s backup file in Drive');
    }
  } else {
    // Create new file with multipart upload
    const metadata = {
      name: fileName,
      parents: [folderId],
      description: `Automated CashFlow workspace backup generated on ${todayIso}`,
    };

    const boundary = '-------314159265358979323846';
    const delimiter = `\r\n--${boundary}\r\n`;
    const closeDelimiter = `\r\n--${boundary}--`;

    const multipartRequestBody =
      delimiter +
      'Content-Type: application/json; charset=UTF-8\r\n\r\n' +
      JSON.stringify(metadata) +
      delimiter +
      'Content-Type: application/json\r\n\r\n' +
      fileContent +
      closeDelimiter;

    const createRes = await fetch(
      'https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart',
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${accessToken}`,
          'Content-Type': `multipart/related; boundary=${boundary}`,
        },
        body: multipartRequestBody,
      }
    );

    if (!createRes.ok) {
      const err = await createRes.json();
      throw new Error(err?.error?.message || 'Failed to upload backup to Google Drive');
    }

    const created = await createRes.json();
    fileId = created.id;
  }

  // Also maintain `cashflow-backup-latest.json`
  try {
    await updateLatestBackupFile(accessToken, folderId, fileContent);
  } catch {}

  // Prune older backups (rolling retention: keep last 10 backups)
  try {
    await pruneOldBackups(accessToken, folderId, 10);
  } catch {}

  const nowIso = new Date().toISOString();
  saveStoredSyncState({ lastBackupTime: nowIso });

  return { success: true, fileId, fileName };
}

/**
 * Keep a canonical "cashflow-backup-latest.json" file up-to-date.
 */
async function updateLatestBackupFile(
  accessToken: string,
  folderId: string,
  content: string
): Promise<void> {
  const query = `'${folderId}' in parents and name = 'cashflow-backup-latest.json' and trashed = false`;
  const res = await fetch(
    `https://www.googleapis.com/drive/v3/files?q=${encodeURIComponent(query)}&fields=files(id)`,
    { headers: { Authorization: `Bearer ${accessToken}` } }
  );

  let latestId = '';
  if (res.ok) {
    const data = await res.json();
    if (data.files && data.files.length > 0) {
      latestId = data.files[0].id;
    }
  }

  if (latestId) {
    await fetch(
      `https://www.googleapis.com/upload/drive/v3/files/${latestId}?uploadType=media`,
      {
        method: 'PATCH',
        headers: {
          Authorization: `Bearer ${accessToken}`,
          'Content-Type': 'application/json',
        },
        body: content,
      }
    );
  } else {
    const metadata = {
      name: 'cashflow-backup-latest.json',
      parents: [folderId],
      description: 'Freshest CashFlow workspace backup snapshot',
    };
    const boundary = '-------latest314159265358979323846';
    const body =
      `\r\n--${boundary}\r\n` +
      'Content-Type: application/json; charset=UTF-8\r\n\r\n' +
      JSON.stringify(metadata) +
      `\r\n--${boundary}\r\n` +
      'Content-Type: application/json\r\n\r\n' +
      content +
      `\r\n--${boundary}--`;

    await fetch('https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': `multipart/related; boundary=${boundary}`,
      },
      body,
    });
  }
}

/**
 * Prune old backup files in Drive to keep only the newest N files.
 */
export async function pruneOldBackups(
  accessToken: string,
  folderId: string,
  keepCount = 10
): Promise<number> {
  const query = `'${folderId}' in parents and name contains 'cashflow-backup-' and name != 'cashflow-backup-latest.json' and trashed = false`;
  const listRes = await fetch(
    `https://www.googleapis.com/drive/v3/files?q=${encodeURIComponent(query)}&orderBy=createdTime desc&fields=files(id,name,createdTime)`,
    { headers: { Authorization: `Bearer ${accessToken}` } }
  );

  if (!listRes.ok) return 0;
  const listData = await listRes.json();
  const files: Array<{ id: string; name: string }> = listData.files || [];

  if (files.length <= keepCount) return 0;

  const toDelete = files.slice(keepCount);
  let deletedCount = 0;

  for (const file of toDelete) {
    try {
      const delRes = await fetch(`https://www.googleapis.com/drive/v3/files/${file.id}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${accessToken}` },
      });
      if (delRes.ok) deletedCount++;
    } catch {}
  }

  return deletedCount;
}

/**
 * List all backup files in the CashFlow Backups folder.
 */
export async function listDriveBackups(accessToken: string): Promise<DriveBackupFile[]> {
  const folderId = await getOrCreateBackupFolder(accessToken);
  const query = `'${folderId}' in parents and trashed = false`;

  const res = await fetch(
    `https://www.googleapis.com/drive/v3/files?q=${encodeURIComponent(query)}&orderBy=createdTime desc&fields=files(id,name,size,createdTime,modifiedTime)`,
    { headers: { Authorization: `Bearer ${accessToken}` } }
  );

  if (!res.ok) {
    throw new Error('Failed to list backups from Google Drive');
  }

  const data = await res.json();
  return (data.files || []).map((f: any) => ({
    id: f.id,
    name: f.name,
    size: f.size ? parseInt(f.size, 10) : undefined,
    createdTime: f.createdTime,
    modifiedTime: f.modifiedTime,
  }));
}

/**
 * Download and parse a backup file from Google Drive.
 */
export async function downloadDriveBackup(accessToken: string, fileId: string): Promise<any> {
  const res = await fetch(`https://www.googleapis.com/drive/v3/files/${fileId}?alt=media`, {
    headers: { Authorization: `Bearer ${accessToken}` },
  });

  if (!res.ok) {
    throw new Error('Failed to download backup file from Google Drive');
  }

  return await res.json();
}

