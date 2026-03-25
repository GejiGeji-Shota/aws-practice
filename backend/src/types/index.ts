export interface FileMetadata {
  fileId: string;
  fileName: string;
  fileSize: number;
  contentType: string;
  s3Key: string;
  uploadedAt: string;
  status: "uploaded" | "deleted";
}

export interface GetUploadUrlRequest {
  fileName: string;
  fileSize: number;
  contentType: string;
}

export interface GetUploadUrlResponse {
  fileId: string;
  uploadUrl: string;
  s3Key: string;
}

export interface RegisterFileRequest {
  fileName: string;
  fileSize: number;
  contentType: string;
  s3Key: string;
}

export interface ApiResponse<T> {
  statusCode: number;
  body: T;
}
