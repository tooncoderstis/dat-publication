import { GetObjectCommand, PutObjectCommand, S3Client } from '@aws-sdk/client-s3'
import { getSignedUrl } from '@aws-sdk/s3-request-presigner'

let client: S3Client | null = null

function getClient() {
  if (client) return client
  const endpoint = process.env.S3_ENDPOINT
  const accessKeyId = process.env.S3_ACCESS_KEY
  const secretAccessKey = process.env.S3_SECRET_KEY
  if (!endpoint || !accessKeyId || !secretAccessKey) {
    throw new Error('Konfigurasi S3 belum lengkap')
  }
  client = new S3Client({
    region: process.env.S3_REGION ?? 'us-east-1',
    endpoint,
    forcePathStyle: process.env.S3_FORCE_PATH_STYLE !== 'false',
    credentials: { accessKeyId, secretAccessKey },
  })
  return client
}

function bucket() {
  const value = process.env.S3_BUCKET
  if (!value) throw new Error('S3_BUCKET belum diset')
  return value
}

export async function presignUpload(key: string, contentType: string, expiresIn = 600) {
  const command = new PutObjectCommand({ Bucket: bucket(), Key: key, ContentType: contentType })
  return getSignedUrl(getClient(), command, { expiresIn })
}

export async function presignDownload(key: string, expiresIn = 3600) {
  const command = new GetObjectCommand({ Bucket: bucket(), Key: key })
  return getSignedUrl(getClient(), command, { expiresIn })
}

export async function uploadBuffer(key: string, body: Buffer, contentType: string) {
  await getClient().send(
    new PutObjectCommand({ Bucket: bucket(), Key: key, Body: body, ContentType: contentType }),
  )
  return key
}

export function publicUrl(key: string) {
  const base = process.env.S3_PUBLIC_URL
  if (!base) return null
  return `${base.replace(/\/$/, '')}/${key.replace(/^\//, '')}`
}
