import {
  DeleteObjectCommand,
  GetObjectCommand,
  PutObjectCommand,
  S3Client,
} from "@aws-sdk/client-s3";

export function isS3Configured(): boolean {
  return Boolean(
    process.env.AWS_ENDPOINT_URL_S3 &&
      process.env.AWS_ACCESS_KEY_ID &&
      process.env.AWS_SECRET_ACCESS_KEY &&
      process.env.S3_BUCKET
  );
}

function getS3Client() {
  return new S3Client({
    region: process.env.AWS_REGION || "ap-southeast-1",
    endpoint: process.env.AWS_ENDPOINT_URL_S3!,
    forcePathStyle: true,
    credentials: {
      accessKeyId: process.env.AWS_ACCESS_KEY_ID!,
      secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY!,
    },
  });
}

export async function uploadPaymentProof(params: {
  key: string;
  body: Buffer;
  contentType: string;
}): Promise<string | null> {
  if (!isS3Configured()) return null;

  const bucket = process.env.S3_BUCKET!;
  const client = getS3Client();

  await client.send(
    new PutObjectCommand({
      Bucket: bucket,
      Key: params.key,
      Body: params.body,
      ContentType: params.contentType,
    })
  );

  return `/api/media/${params.key}`;
}

export async function getObjectFromS3(
  key: string
): Promise<{ body: Uint8Array; contentType: string } | null> {
  if (!isS3Configured()) return null;
  const bucket = process.env.S3_BUCKET!;
  const client = getS3Client();

  try {
    const res = await client.send(new GetObjectCommand({ Bucket: bucket, Key: key }));
    if (!res.Body) return null;
    const bytes = await res.Body.transformToByteArray();
    return {
      body: bytes,
      contentType: res.ContentType || "image/webp",
    };
  } catch {
    return null;
  }
}

export async function deleteObjectFromS3(key: string): Promise<void> {
  if (!isS3Configured() || !key) return;
  const bucket = process.env.S3_BUCKET!;
  const client = getS3Client();
  try {
    await client.send(new DeleteObjectCommand({ Bucket: bucket, Key: key }));
  } catch (err) {
    console.error("[s3:delete]", err);
  }
}
