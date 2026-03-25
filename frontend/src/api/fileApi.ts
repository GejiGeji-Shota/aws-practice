import axios from "axios";
import { FileItem } from "../types";

const BASE_URL = import.meta.env.VITE_API_BASE_URL as string;

export const fetchFiles = async (): Promise<FileItem[]> => {
  const response = await axios.get<{ files: FileItem[] }>(`${BASE_URL}/files`);
  return response.data.files;
};

export const uploadFile = async (
  file: File,
  onProgress?: (progress: number) => void
): Promise<void> => {
  // 1. Pre-signed URL を取得
  const { data } = await axios.post<{
    fileId: string;
    uploadUrl: string;
    s3Key: string;
  }>(`${BASE_URL}/files/upload-url`, {
    fileName: file.name,
    fileSize: file.size,
    contentType: file.type || "application/octet-stream",
  });

  const { fileId, uploadUrl, s3Key } = data;

  // 2. S3 に直接アップロード
  await axios.put(uploadUrl, file, {
    headers: { "Content-Type": file.type || "application/octet-stream" },
    onUploadProgress: (progressEvent) => {
      if (onProgress && progressEvent.total) {
        onProgress(Math.round((progressEvent.loaded * 100) / progressEvent.total));
      }
    },
  });

  // 3. DynamoDB にメタデータ登録
  await axios.post(`${BASE_URL}/files/${fileId}/register`, {
    fileName: file.name,
    fileSize: file.size,
    contentType: file.type || "application/octet-stream",
    s3Key,
  });
};

export const downloadFile = async (
  fileId: string,
  fileName: string
): Promise<void> => {
  const { data } = await axios.get<{ downloadUrl: string }>(
    `${BASE_URL}/files/${fileId}/download-url`
  );

  const link = document.createElement("a");
  link.href = data.downloadUrl;
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
};

export const deleteFile = async (fileId: string): Promise<void> => {
  await axios.delete(`${BASE_URL}/files/${fileId}`);
};
