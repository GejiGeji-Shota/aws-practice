import React, { useRef, useState } from "react";
import { UploadState } from "../types";

const MAX_FILE_SIZE = 500 * 1024 * 1024; // 500MB

interface Props {
  onUpload: (file: File) => Promise<void>;
  uploadState: UploadState;
}

export const FileUpload: React.FC<Props> = ({ onUpload, uploadState }) => {
  const [isDragging, setIsDragging] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const isUploading = uploadState.status === "uploading";

  const handleFile = (file: File) => {
    if (file.size > MAX_FILE_SIZE) {
      alert("ファイルサイズは500MB以下にしてください");
      return;
    }
    onUpload(file);
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(true);
  };

  const handleDragLeave = () => setIsDragging(false);

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files[0];
    if (file) handleFile(file);
  };

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) handleFile(file);
    e.target.value = "";
  };

  return (
    <div style={{ marginBottom: "24px" }}>
      <div
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
        onClick={() => !isUploading && fileInputRef.current?.click()}
        style={{
          border: `2px dashed ${isDragging ? "#0070f3" : "#ccc"}`,
          borderRadius: "8px",
          padding: "40px",
          textAlign: "center",
          cursor: isUploading ? "not-allowed" : "pointer",
          backgroundColor: isDragging ? "#f0f7ff" : "#fafafa",
          transition: "all 0.2s",
        }}
      >
        <input
          ref={fileInputRef}
          type="file"
          style={{ display: "none" }}
          onChange={handleChange}
          disabled={isUploading}
        />

        {isUploading ? (
          <div>
            <p style={{ marginBottom: "8px" }}>
              アップロード中... {uploadState.progress}%
            </p>
            <div
              style={{
                width: "100%",
                backgroundColor: "#e5e7eb",
                borderRadius: "4px",
              }}
            >
              <div
                style={{
                  width: `${uploadState.progress}%`,
                  height: "8px",
                  backgroundColor: "#0070f3",
                  borderRadius: "4px",
                  transition: "width 0.3s",
                }}
              />
            </div>
          </div>
        ) : uploadState.status === "success" ? (
          <p style={{ color: "#22c55e", fontWeight: "bold" }}>
            アップロード完了!
          </p>
        ) : (
          <div>
            <p style={{ fontSize: "16px", color: "#555", margin: 0 }}>
              ファイルをドラッグ&ドロップ、またはクリックして選択
            </p>
            <p style={{ fontSize: "12px", color: "#999", marginTop: "8px" }}>
              最大ファイルサイズ: 500MB
            </p>
          </div>
        )}
      </div>

      {uploadState.status === "error" && (
        <p style={{ color: "#ef4444", marginTop: "8px" }}>
          {uploadState.error}
        </p>
      )}
    </div>
  );
};
