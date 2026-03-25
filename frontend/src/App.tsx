import React from "react";
import { useFiles } from "./hooks/useFiles";
import { FileUpload } from "./components/FileUpload";
import { FileList } from "./components/FileList";

const App: React.FC = () => {
  const {
    files,
    isLoading,
    uploadState,
    error,
    handleUpload,
    handleDownload,
    handleDelete,
  } = useFiles();

  return (
    <div style={{ maxWidth: "960px", margin: "0 auto", padding: "24px" }}>
      <h1 style={{ marginBottom: "24px", fontSize: "24px", fontWeight: "bold" }}>
        ファイル管理
      </h1>

      {error && (
        <div
          style={{
            backgroundColor: "#fef2f2",
            border: "1px solid #fecaca",
            borderRadius: "6px",
            padding: "12px 16px",
            marginBottom: "16px",
            color: "#dc2626",
          }}
        >
          {error}
        </div>
      )}

      <FileUpload onUpload={handleUpload} uploadState={uploadState} />

      <FileList
        files={files}
        isLoading={isLoading}
        onDownload={handleDownload}
        onDelete={handleDelete}
      />
    </div>
  );
};

export default App;
