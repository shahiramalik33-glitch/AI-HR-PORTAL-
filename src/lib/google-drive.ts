import { DriveFileSummary } from "@/types/hr.types";

const DEFAULT_FOLDER_ID = "1-xbHNe09GePFM_iCyLJbWcofyyW-P3zJ";

function getDriveConfig() {
  return {
    clientId: process.env.GOOGLE_DRIVE_CLIENT_ID || "",
    clientSecret: process.env.GOOGLE_DRIVE_CLIENT_SECRET || "",
    refreshToken: process.env.GOOGLE_DRIVE_REFRESH_TOKEN || "",
    folderId: process.env.GOOGLE_DRIVE_FOLDER_ID || DEFAULT_FOLDER_ID,
  };
}

export async function getDriveAccessToken(): Promise<{
  accessToken: string | null;
  error?: string;
}> {
  const { clientId, clientSecret, refreshToken } = getDriveConfig();
  if (!clientId || !clientSecret || !refreshToken) {
    return {
      accessToken: null,
      error:
        "Missing GOOGLE_DRIVE_CLIENT_ID, GOOGLE_DRIVE_CLIENT_SECRET, or GOOGLE_DRIVE_REFRESH_TOKEN in environment.",
    };
  }

  try {
    const res = await fetch("https://oauth2.googleapis.com/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        client_id: clientId,
        client_secret: clientSecret,
        refresh_token: refreshToken,
        grant_type: "refresh_token",
      }),
      cache: "no-store",
    });

    const data = await res.json();
    if (!res.ok || !data.access_token) {
      return {
        accessToken: null,
        error: `Google OAuth (${res.status}): ${data.error || "token_error"} - ${
          data.error_description || "Failed to refresh Google Drive access token."
        }`,
      };
    }

    return { accessToken: data.access_token };
  } catch (err: any) {
    return {
      accessToken: null,
      error: `Google OAuth network error: ${err.message}`,
    };
  }
}

export async function uploadCvToGoogleDrive(params: {
  fileName: string;
  mimeType: string;
  buffer: Buffer;
  folderId?: string;
}): Promise<{
  success: boolean;
  fileId?: string;
  webViewLink?: string;
  error?: string;
}> {
  const { accessToken, error: tokenError } = await getDriveAccessToken();
  if (!accessToken) {
    return { success: false, error: tokenError || "Drive authentication failed" };
  }

  const targetFolderId = params.folderId || getDriveConfig().folderId;
  const metadata = {
    name: params.fileName,
    parents: targetFolderId ? [targetFolderId] : [],
  };

  const boundary = "----AIHRPortalBoundary" + Date.now().toString(16);
  const metadataPart = Buffer.from(
    `--${boundary}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${JSON.stringify(
      metadata
    )}\r\n`,
    "utf-8"
  );
  const fileHeaderPart = Buffer.from(
    `--${boundary}\r\nContent-Type: ${params.mimeType || "application/octet-stream"}\r\n\r\n`,
    "utf-8"
  );
  const endPart = Buffer.from(`\r\n--${boundary}--`, "utf-8");

  const body = Buffer.concat([
    metadataPart,
    fileHeaderPart,
    params.buffer,
    endPart,
  ]);

  try {
    const uploadRes = await fetch(
      "https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id,name,webViewLink,webContentLink,mimeType,size",
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${accessToken}`,
          "Content-Type": `multipart/related; boundary=${boundary}`,
          "Content-Length": String(body.length),
        },
        body,
      }
    );

    const uploadData = await uploadRes.json();
    if (!uploadRes.ok || !uploadData.id) {
      return {
        success: false,
        error: `Google Drive upload failed (${uploadRes.status}): ${
          uploadData.error?.message || JSON.stringify(uploadData)
        }`,
      };
    }

    return {
      success: true,
      fileId: uploadData.id,
      webViewLink:
        uploadData.webViewLink ||
        `https://drive.google.com/file/d/${uploadData.id}/view`,
    };
  } catch (err: any) {
    return {
      success: false,
      error: `Google Drive upload error: ${err.message}`,
    };
  }
}

export async function listDriveCvs(folderId?: string): Promise<{
  files: DriveFileSummary[];
  folderId: string;
  error?: string;
}> {
  const targetFolderId = folderId || getDriveConfig().folderId;
  const { accessToken, error: tokenError } = await getDriveAccessToken();
  if (!accessToken) {
    return { files: [], folderId: targetFolderId, error: tokenError };
  }

  try {
    const q = encodeURIComponent(
      `'${targetFolderId}' in parents and trashed = false`
    );
    const res = await fetch(
      `https://www.googleapis.com/drive/v3/files?q=${q}&orderBy=createdTime%20desc&pageSize=100&fields=files(id,name,mimeType,size,webViewLink,createdTime)`,
      {
        headers: { Authorization: `Bearer ${accessToken}` },
        cache: "no-store",
      }
    );

    const data = await res.json();
    if (!res.ok) {
      return {
        files: [],
        folderId: targetFolderId,
        error: data.error?.message || `Drive API returned ${res.status}`,
      };
    }

    return {
      files: data.files || [],
      folderId: targetFolderId,
    };
  } catch (err: any) {
    return {
      files: [],
      folderId: targetFolderId,
      error: err.message,
    };
  }
}

export async function downloadDriveFile(fileId: string): Promise<{
  buffer?: Buffer;
  mimeType?: string;
  name?: string;
  error?: string;
}> {
  const { accessToken, error: tokenError } = await getDriveAccessToken();
  if (!accessToken) {
    return { error: tokenError };
  }

  try {
    const metaRes = await fetch(
      `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(
        fileId
      )}?fields=id,name,mimeType`,
      {
        headers: { Authorization: `Bearer ${accessToken}` },
        cache: "no-store",
      }
    );
    const meta = await metaRes.json();
    if (!metaRes.ok) {
      return { error: meta.error?.message || "Failed to read file metadata" };
    }

    // Handle Google Docs export vs binary download
    const isGoogleDoc = meta.mimeType === "application/vnd.google-apps.document";
    const downloadUrl = isGoogleDoc
      ? `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(
          fileId
        )}/export?mimeType=application/pdf`
      : `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(
          fileId
        )}?alt=media`;

    const fileRes = await fetch(downloadUrl, {
      headers: { Authorization: `Bearer ${accessToken}` },
      cache: "no-store",
    });

    if (!fileRes.ok) {
      return { error: `Drive download returned ${fileRes.status}` };
    }

    const arrayBuf = await fileRes.arrayBuffer();
    return {
      buffer: Buffer.from(arrayBuf),
      mimeType: isGoogleDoc ? "application/pdf" : meta.mimeType,
      name: meta.name,
    };
  } catch (err: any) {
    return { error: err.message };
  }
}

export async function checkDriveConnection(): Promise<{
  connected: boolean;
  folderId: string;
  folderUrl: string;
  folderName?: string;
  fileCount: number;
  error?: string;
}> {
  const folderId = getDriveConfig().folderId;
  const folderUrl = `https://drive.google.com/drive/folders/${folderId}`;
  const { accessToken, error: tokenError } = await getDriveAccessToken();
  if (!accessToken) {
    return {
      connected: false,
      folderId,
      folderUrl,
      fileCount: 0,
      error: tokenError,
    };
  }

  try {
    const folderRes = await fetch(
      `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(
        folderId
      )}?fields=id,name`,
      {
        headers: { Authorization: `Bearer ${accessToken}` },
        cache: "no-store",
      }
    );
    const folderData = await folderRes.json();
    if (!folderRes.ok) {
      return {
        connected: false,
        folderId,
        folderUrl,
        fileCount: 0,
        error: folderData.error?.message || `Folder lookup failed (${folderRes.status})`,
      };
    }

    const listed = await listDriveCvs(folderId);
    return {
      connected: !listed.error,
      folderId,
      folderUrl,
      folderName: folderData.name,
      fileCount: listed.files.length,
      error: listed.error,
    };
  } catch (err: any) {
    return {
      connected: false,
      folderId,
      folderUrl,
      fileCount: 0,
      error: err.message,
    };
  }
}
