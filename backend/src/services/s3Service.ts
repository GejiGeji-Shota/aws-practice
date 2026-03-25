import {
  S3Client,
  HeadObjectCommand,
  DeleteObjectCommand,
  PutObjectCommand,
  GetObjectCommand,
} from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";

const s3Client = new S3Client({});
const BUCKET_NAME = process.env.STORAGE_BUCKET_NAME!;

export const generateUploadPresignedUrl = async (
  s3Key: string,
  contentType: string,
  expiresIn: number
): Promise<string> => {
  const command = new PutObjectCommand({
    Bucket: BUCKET_NAME,
    Key: s3Key,
    ContentType: contentType,
  });
  return getSignedUrl(s3Client, command, { expiresIn });
};

export const generateDownloadPresignedUrl = async (
  s3Key: string,
  expiresIn: number
): Promise<string> => {
  const command = new GetObjectCommand({
    Bucket: BUCKET_NAME,
    Key: s3Key,
  });
  return getSignedUrl(s3Client, command, { expiresIn });
};

export const checkObjectExists = async (s3Key: string): Promise<boolean> => {
  try {
    await s3Client.send(
      new HeadObjectCommand({ Bucket: BUCKET_NAME, Key: s3Key })
    );
    return true;
  } catch {
    return false;
  }
};

export const deleteObject = async (s3Key: string): Promise<void> => {
  await s3Client.send(
    new DeleteObjectCommand({ Bucket: BUCKET_NAME, Key: s3Key })
  );
};
