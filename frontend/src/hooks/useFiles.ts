import { useState, useEffect, useCallback } from "react";
import { FileItem, UploadState } from "../types";
import { fetchFiles, uploadFile, downloadFile, deleteFile } from "../api/fileApi";

export const useFiles = () => {
  const [files, setFiles] = useState<FileItem[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [uploadState, setUploadState] = useState<UploadState>({
    status: "idle",
    progress: 0,
  });
  const [error, setError] = useState<string | null>(null);

  const loadFiles = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const fileList = await fetchFiles();
      setFiles(fileList);
    } catch (err) {
      setError("ファイル一覧の取得に失敗しました");
      console.error(err);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadFiles();
  }, [loadFiles]);

  const handleUpload = async (file: File) => {
    setUploadState({ status: "uploading", progress: 0 });
    try {
      await uploadFile(file, (progress) => {
        setUploadState({ status: "uploading", progress });
      });
      setUploadState({ status: "success", progress: 100 });
      await loadFiles();
      setTimeout(() => setUploadState({ status: "idle", progress: 0 }), 2000);
    } catch (err) {
      setUploadState({
        status: "error",
        progress: 0,
        error: "アップロードに失敗しました",
      });
      console.error(err);
    }
  };

  const handleDownload = async (fileId: string, fileName: string) => {
    try {
      await downloadFile(fileId, fileName);
    } catch (err) {
      setError("ダウンロードに失敗しました");
      console.error(err);
    }
  };

  const handleDelete = async (fileId: string) => {
    try {
      await deleteFile(fileId);
      await loadFiles();
    } catch (err) {
      setError("削除に失敗しました");
      console.error(err);
    }
  };

  return {
    files,
    isLoading,
    uploadState,
    error,
    loadFiles,
    handleUpload,
    handleDownload,
    handleDelete,
  };
};
