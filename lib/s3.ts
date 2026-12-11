import {
  CreateBucketCommand,
  GetObjectCommand,
  HeadBucketCommand,
  PutObjectCommand,
  S3Client,
} from '@aws-sdk/client-s3'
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
  await ensureBucket()
  const command = new PutObjectCommand({ Bucket: bucket(), Key: key, ContentType: contentType })
  return getSignedUrl(getClient(), command, { expiresIn })
}

export async function presignDownload(key: string, expiresIn = 3600) {
  const command = new GetObjectCommand({ Bucket: bucket(), Key: key })
  return getSignedUrl(getClient(), command, { expiresIn })
}

export async function uploadBuffer(key: string, body: Buffer, contentType: string) {
  await ensureBucket()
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

/**
 * Memastikan bucket tersedia. Dipakai saat bootstrap agar ekspor pertama
 * tidak gagal karena bucket belum dibuat di MinIO/S3.
 */
export async function ensureBucket() {
  const name = bucket()
  const s3 = getClient()
  try {
    await s3.send(new HeadBucketCommand({ Bucket: name }))
    return { created: false, bucket: name }
  } catch (error) {
    const status = (error as { $metadata?: { httpStatusCode?: number } }).$metadata?.httpStatusCode
    if (status !== 404) throw error
  }
  try {
    await s3.send(new CreateBucketCommand({ Bucket: name }))
    return { created: true, bucket: name }
  } catch (error) {
    const name2 = (error as { name?: string }).name
    if (name2 === 'BucketAlreadyOwnedByYou' || name2 === 'BucketAlreadyExists') {
      return { created: false, bucket: name }
    }
    throw error
  }
}
