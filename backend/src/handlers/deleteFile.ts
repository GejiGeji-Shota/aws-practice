import { APIGatewayProxyHandler } from "aws-lambda";
import { getFileMetadata, updateFileStatus } from "../services/dynamoService";
import { deleteObject } from "../services/s3Service";
import { createResponse } from "../utils/response";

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

    await deleteObject(metadata.s3Key);
    await updateFileStatus(fileId, "deleted");

    return createResponse(200, { message: "Deleted successfully" });
  } catch (error) {
    console.error("deleteFile error:", error);
    return createResponse(500, { message: "Internal Server Error" });
  }
};
