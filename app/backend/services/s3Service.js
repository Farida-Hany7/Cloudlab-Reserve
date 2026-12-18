const { S3Client, PutObjectCommand, GetObjectCommand } = require('@aws-sdk/client-s3');
const { getSignedUrl } = require('@aws-sdk/s3-request-presigner');

const BUCKET_NAME = process.env.S3_BUCKET_NAME;
const REGION = process.env.AWS_REGION || 'us-east-1';
const PRESIGNED_URL_EXPIRY = parseInt(process.env.PRESIGNED_URL_EXPIRY || '300', 10);

// Uses the default AWS credential chain: env vars -> shared credentials
// file -> EC2 IAM Instance Profile (LabRole). No hardcoded credentials.
const s3Client = new S3Client({ region: REGION });

function isConfigured() {
  return Boolean(BUCKET_NAME);
}

async function uploadManual(key, buffer, contentType) {
  await s3Client.send(
    new PutObjectCommand({
      Bucket: BUCKET_NAME,
      Key: key,
      Body: buffer,
      ContentType: contentType,
    })
  );
  return key;
}

async function getPresignedDownloadUrl(key) {
  const command = new GetObjectCommand({ Bucket: BUCKET_NAME, Key: key });
  return getSignedUrl(s3Client, command, { expiresIn: PRESIGNED_URL_EXPIRY });
}

module.exports = { isConfigured, uploadManual, getPresignedDownloadUrl };
