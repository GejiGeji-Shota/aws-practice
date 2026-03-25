import { APIGatewayProxyHandler } from "aws-lambda";
import { listFileMetadata } from "../services/dynamoService";
import { createResponse } from "../utils/response";

export const handler: APIGatewayProxyHandler = async () => {
  try {
    const files = await listFileMetadata();
    return createResponse(200, { files });
  } catch (error) {
    console.error("listFiles error:", error);
    return createResponse(500, { message: "Internal Server Error" });
  }
};
