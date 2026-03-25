import { APIGatewayProxyHandler } from "aws-lambda";
import { v4 as uuidv4 } from "uuid";
import { generateUploadPresignedUrl } from "../services/s3Service";
import { createResponse } from "../utils/response";
import { GetUploadUrlRequest } from "../types";

const EXPIRES_IN = parseInt(process.env.PRESIGNED_URL_EXPIRES ?? "3600", 10);

export const handler: APIGatewayProxyHandler = async (event) => {
  try {
    const body = JSON.parse(event.body ?? "{}") as GetUploadUrlRequest;
    const { fileName, fileSize, contentType } = body;

    if (!fileName || !fileSize || !contentType) {
      return createResponse(400, { message: "Bad Request" });
    }

    const fileId = uuidv4();
    const s3Key = `uploads/${fileId}/${fileName}`;
    const uploadUrl = await generateUploadPresignedUrl(s3Key, contentType, EXPIRES_IN);

    return createResponse(200, { fileId, uploadUrl, s3Key });
  } catch (error) {
    console.error("getUploadUrl error:", error);
    return createResponse(500, { message: "Internal Server Error" });
  }
};
