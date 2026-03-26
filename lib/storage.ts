import { Storage } from "@google-cloud/storage";
import { randomUUID } from "crypto";

function getStorageClient(): Storage {
  const credentialsJson = process.env.GCS_CREDENTIALS;
  if (credentialsJson) {
    try {
      const credentials = JSON.parse(credentialsJson) as Record<string, unknown>;
      return new Storage({ credentials });
    } catch {
      throw new Error("GCS_CREDENTIALS is not valid JSON");
    }
  }
  return new Storage();
}

function getBucketName(): string {
  const bucket = process.env.GCS_BUCKET_NAME;
  if (!bucket) {
    throw new Error("GCS_BUCKET_NAME environment variable is not set");
  }
  return bucket;
}

export async function getPresignedUploadUrl(): Promise<{
  uploadURL: string;
  objectPath: string;
}> {
  const storage = getStorageClient();
  const bucketName = getBucketName();
  const objectPath = `uploads/${randomUUID()}`;

  const [uploadURL] = await storage
    .bucket(bucketName)
    .file(objectPath)
    .getSignedUrl({
      version: "v4",
      action: "write",
      expires: Date.now() + 15 * 60 * 1000,
    });

  return { uploadURL, objectPath };
}

export async function getPresignedDownloadUrl(
  objectPath: string
): Promise<string> {
  const storage = getStorageClient();
  const bucketName = getBucketName();

  const [downloadUrl] = await storage
    .bucket(bucketName)
    .file(objectPath)
    .getSignedUrl({
      version: "v4",
      action: "read",
      expires: Date.now() + 60 * 60 * 1000,
    });

  return downloadUrl;
}

export async function deleteObject(objectPath: string): Promise<void> {
  const storage = getStorageClient();
  const bucketName = getBucketName();

  await storage.bucket(bucketName).file(objectPath).delete();
}
