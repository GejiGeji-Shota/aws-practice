import { APIGatewayProxyHandler } from "aws-lambda";
import { checkObjectExists } from "../services/s3Service";
import { putFileMetadata } from "../services/dynamoService";
import { createResponse } from "../utils/response";
import { FileMetadata, RegisterFileRequest } from "../types";

export const handler: APIGatewayProxyHandler = async (event) => {
  try {
    const fileId = event.pathParameters?.fileId;
    if (!fileId) {
      return createResponse(400, { message: "Bad Request" });
    }

    const body = JSON.parse(event.body ?? "{}") as RegisterFileRequest;
    const { fileName, fileSize, contentType, s3Key } = body;

    if (!fileName || !fileSize || !contentType || !s3Key) {
      return createResponse(400, { message: "Bad Request" });
    }

    const exists = await checkObjectExists(s3Key);
    if (!exists) {
      return createResponse(400, { message: "File not found in S3" });
    }

    const metadata: FileMetadata = {
      fileId,
      fileName,
      fileSize,
      contentType,
      s3Key,
      uploadedAt: new Date().toISOString(),
      status: "uploaded",
    };

    await putFileMetadata(metadata);

    return createResponse(201, { file: metadata });
  } catch (error) {
    console.error("registerFile error:", error);
    return createResponse(500, { message: "Internal Server Error" });
  }
};
