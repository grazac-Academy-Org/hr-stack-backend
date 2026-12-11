const { S3Client } = require("@aws-sdk/client-s3");
const env = require("./env");

const s3Client = new S3Client({
  region: env.S3_REGION,
  endpoint: env.S3_ENDPOINT,
  forcePathStyle: true,
  credentials: {
    accessKeyId: env.S3_ACCESS_KEY,
    secretAccessKey: env.S3_SECRET_KEY,
  },
});

module.exports = { s3Client, bucketName: env.S3_BUCKET };
