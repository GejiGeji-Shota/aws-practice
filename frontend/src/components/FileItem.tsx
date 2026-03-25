import React from "react";
import { FileItem as FileItemType } from "../types";

const formatFileSize = (bytes: number): string => {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
};

const getFileIcon = (contentType: string): string => {
  if (contentType.startsWith("image/")) return "🖼️";
  if (contentType.startsWith("video/")) return "🎬";
  if (contentType.startsWith("audio/")) return "🎵";
  if (contentType.includes("pdf")) return "📄";
  if (contentType.includes("zip") || contentType.includes("archive")) return "🗜️";
  if (contentType.includes("text")) return "📝";
  return "📁";
};

const buttonStyle = (color: string): React.CSSProperties => ({
  padding: "4px 12px",
  backgroundColor: color,
  color: "white",
  border: "none",
  borderRadius: "4px",
  cursor: "pointer",
  fontSize: "14px",
});

interface Props {
  file: FileItemType;
  onDownload: () => void;
  onDelete: () => void;
}

export const FileItem: React.FC<Props> = ({ file, onDownload, onDelete }) => (
  <tr style={{ borderBottom: "1px solid #e5e7eb" }}>
    <td style={{ padding: "12px" }}>
      <span style={{ marginRight: "8px" }}>{getFileIcon(file.contentType)}</span>
      {file.fileName}
    </td>
    <td style={{ padding: "12px", color: "#6b7280" }}>
      {formatFileSize(file.fileSize)}
    </td>
    <td style={{ padding: "12px", color: "#6b7280" }}>
      {new Date(file.uploadedAt).toLocaleString("ja-JP")}
    </td>
    <td style={{ padding: "12px", whiteSpace: "nowrap" }}>
      <button onClick={onDownload} style={{ ...buttonStyle("#0070f3"), marginRight: "8px" }}>
        ダウンロード
      </button>
      <button onClick={onDelete} style={buttonStyle("#ef4444")}>
        削除
      </button>
    </td>
  </tr>
);
