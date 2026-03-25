import { DynamoDBClient } from "@aws-sdk/client-dynamodb";
import {
  DynamoDBDocumentClient,
  PutCommand,
  GetCommand,
  ScanCommand,
  UpdateCommand,
} from "@aws-sdk/lib-dynamodb";
import { FileMetadata } from "../types";

const client = new DynamoDBClient({});
const docClient = DynamoDBDocumentClient.from(client);
const TABLE_NAME = process.env.DYNAMODB_TABLE_NAME!;

export const putFileMetadata = async (metadata: FileMetadata): Promise<void> => {
  await docClient.send(
    new PutCommand({ TableName: TABLE_NAME, Item: metadata })
  );
};

export const getFileMetadata = async (
  fileId: string
): Promise<FileMetadata | null> => {
  const result = await docClient.send(
    new GetCommand({ TableName: TABLE_NAME, Key: { fileId } })
  );
  return (result.Item as FileMetadata) ?? null;
};

export const listFileMetadata = async (): Promise<FileMetadata[]> => {
  const result = await docClient.send(
    new ScanCommand({
      TableName: TABLE_NAME,
      FilterExpression: "#status = :status",
      ExpressionAttributeNames: { "#status": "status" },
      ExpressionAttributeValues: { ":status": "uploaded" },
    })
  );
  const items = (result.Items as FileMetadata[]) ?? [];
  return items.sort(
    (a, b) =>
      new Date(b.uploadedAt).getTime() - new Date(a.uploadedAt).getTime()
  );
};

export const updateFileStatus = async (
  fileId: string,
  status: string
): Promise<void> => {
  await docClient.send(
    new UpdateCommand({
      TableName: TABLE_NAME,
      Key: { fileId },
      UpdateExpression: "SET #status = :status",
      ExpressionAttributeNames: { "#status": "status" },
      ExpressionAttributeValues: { ":status": status },
    })
  );
};
