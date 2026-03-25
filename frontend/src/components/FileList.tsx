import React from "react";
import { FileItem as FileItemType } from "../types";
import { FileItem } from "./FileItem";

interface Props {
  files: FileItemType[];
  isLoading: boolean;
  onDownload: (fileId: string, fileName: string) => void;
  onDelete: (fileId: string) => void;
}

export const FileList: React.FC<Props> = ({
  files,
  isLoading,
  onDownload,
  onDelete,
}) => {
  const handleDelete = (fileId: string, fileName: string) => {
    if (window.confirm(`"${fileName}" を削除しますか?`)) {
      onDelete(fileId);
    }
  };

  if (isLoading) {
    return (
      <div style={{ textAlign: "center", padding: "40px", color: "#6b7280" }}>
        <div style={{ fontSize: "32px", marginBottom: "8px" }}>⏳</div>
        <p>読み込み中...</p>
      </div>
    );
  }

  if (files.length === 0) {
    return (
      <div style={{ textAlign: "center", padding: "40px", color: "#9ca3af" }}>
        <div style={{ fontSize: "48px", marginBottom: "8px" }}>📂</div>
        <p>ファイルがありません</p>
      </div>
    );
  }

  return (
    <div style={{ overflowX: "auto" }}>
      <table style={{ width: "100%", borderCollapse: "collapse" }}>
        <thead>
          <tr style={{ backgroundColor: "#f9fafb" }}>
            <th style={{ padding: "12px", textAlign: "left", borderBottom: "2px solid #e5e7eb" }}>
              ファイル名
            </th>
            <th style={{ padding: "12px", textAlign: "left", borderBottom: "2px solid #e5e7eb" }}>
              サイズ
            </th>
            <th style={{ padding: "12px", textAlign: "left", borderBottom: "2px solid #e5e7eb" }}>
              アップロード日時
            </th>
            <th style={{ padding: "12px", textAlign: "left", borderBottom: "2px solid #e5e7eb" }}>
              操作
            </th>
          </tr>
        </thead>
        <tbody>
          {files.map((file) => (
            <FileItem
              key={file.fileId}
              file={file}
              onDownload={() => onDownload(file.fileId, file.fileName)}
              onDelete={() => handleDelete(file.fileId, file.fileName)}
            />
          ))}
        </tbody>
      </table>
    </div>
  );
};
