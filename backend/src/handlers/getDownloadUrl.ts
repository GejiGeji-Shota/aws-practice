import { APIGatewayProxyHandler } from "aws-lambda";
import { getFileMetadata } from "../services/dynamoService";
import { generateDownloadPresignedUrl } from "../services/s3Service";
import { createResponse } from "../utils/response";

const EXPIRES_IN = parseInt(process.env.PRESIGNED_URL_EXPIRES ?? "3600", 10);

export const handler: APIGatewayProxyHandler = async (event) => {
  try {
    const fileId = event.pathParameters?.fileId;
    if (!fileId) {
      return createResponse(400, { message: "Bad Request" });
    }

    const metadata = await getFileMetadata(fileId);
    if (!metadata || metadata.status === "deleted") {
      return createResponse(404, { message: "File not found" });
    }

    const downloadUrl = await generateDownloadPresignedUrl(metadata.s3Key, EXPIRES_IN);

    return createResponse(200, { downloadUrl });
  } catch (error) {
    console.error("getDownloadUrl error:", error);
    return createResponse(500, { message: "Internal Server Error" });
  }
};
