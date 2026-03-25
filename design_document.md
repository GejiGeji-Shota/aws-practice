# ファイル管理Webアプリケーション 設計書

> **対象読者:** Claude Code  
> **目的:** 本設計書をもとに、TypeScript + Vite(React) + AWS(APIGateway / Lambda / S3 / DynamoDB) 構成のファイル管理Webアプリを実装すること。

---

## 1. プロジェクト概要

### 1.1 アプリケーション概要

ユーザーがファイルをアップロード・ダウンロード・一覧表示・削除できるWebアプリケーション。

### 1.2 技術スタック

| レイヤー         | 技術                                              |
| ---------------- | ------------------------------------------------- |
| 言語             | TypeScript                                        |
| フロントエンド   | Vite + React                                      |
| バックエンド     | AWS API Gateway + AWS Lambda (Node.js/TypeScript) |
| ストレージ       | AWS S3                                            |
| データベース     | AWS DynamoDB                                      |
| 静的ホスティング | AWS S3 (Static Website Hosting)                   |
| インフラ管理     | AWS CDK (TypeScript)                              |

---

## 2. ディレクトリ構成

```
aws-practice/
├── frontend/                    # Vite + React フロントエンド
│   ├── src/
│   │   ├── components/
│   │   │   ├── FileList.tsx
│   │   │   ├── FileUpload.tsx
│   │   │   └── FileItem.tsx
│   │   ├── hooks/
│   │   │   └── useFiles.ts
│   │   ├── api/
│   │   │   └── fileApi.ts       # API Gateway呼び出し関数
│   │   ├── types/
│   │   │   └── index.ts
│   │   ├── App.tsx
│   │   └── main.tsx
│   ├── index.html
│   ├── vite.config.ts
│   └── package.json
│
├── backend/                     # Lambda関数群
│   ├── src/
│   │   ├── handlers/
│   │   │   ├── listFiles.ts
│   │   │   ├── getUploadUrl.ts
│   │   │   ├── getDownloadUrl.ts
│   │   │   ├── registerFile.ts
│   │   │   └── deleteFile.ts
│   │   ├── services/
│   │   │   ├── s3Service.ts
│   │   │   └── dynamoService.ts
│   │   └── types/
│   │       └── index.ts
│   ├── tsconfig.json
│   └── package.json
│
├── infra/                       # AWS CDK
│   ├── bin/
│   │   └── app.ts
│   ├── lib/
│   │   └── file-manager-stack.ts
│   ├── cdk.json
│   ├── tsconfig.json
│   └── package.json
│
└── README.md
```

---

## 3. インフラ設計 (AWS CDK)

### 3.1 CDKスタック構成 (`infra/lib/file-manager-stack.ts`)

```typescript
// 作成するAWSリソース一覧
// - S3バケット x2 (フロントホスティング用 / ファイルストレージ用)
// - DynamoDB テーブル x1
// - Lambda関数 x5
// - API Gateway (REST API) x1
// - CloudFront ディストリビューション x1 (フロント配信)
```

### 3.2 S3バケット

#### フロントエンドホスティング用バケット

```typescript
// バケット名: file-manager-frontend-{env}
// 設定:
//   - Static Website Hosting: 有効
//   - パブリックアクセス: CloudFront経由のみ許可
//   - OAC (Origin Access Control): 使用
```

#### ファイルストレージ用バケット

```typescript
// バケット名: file-manager-storage-{env}
// 設定:
//   - パブリックアクセス: 完全ブロック
//   - CORS: フロントエンドドメインからのPUT/GETを許可
//   - バージョニング: 有効
//   - サーバーサイド暗号化: AES-256 (SSE-S3)
//   - ライフサイクルポリシー: 不要ファイルの自動削除なし (要件に応じて設定)
```

#### CORS設定 (ストレージバケット)

```json
{
  "CORSRules": [
    {
      "AllowedOrigins": ["https://<cloudfront-domain>"],
      "AllowedMethods": ["GET", "PUT", "HEAD"],
      "AllowedHeaders": ["*"],
      "MaxAgeSeconds": 3000
    }
  ]
}
```

### 3.3 DynamoDB テーブル

```typescript
// テーブル名: FileMetadata
//
// スキーマ:
//   - パーティションキー: fileId (String) ※ UUID
//   - ソートキー: なし
//   - GSI: uploadedAt-index (uploadedAt を KeySchemaにしたGSI、一覧ソート用)
//
// 属性:
//   - fileId:      String  - ファイルの一意ID (UUID v4)
//   - fileName:    String  - 元のファイル名
//   - fileSize:    Number  - ファイルサイズ (バイト)
//   - contentType: String  - MIMEタイプ
//   - s3Key:       String  - S3上のオブジェクトキー
//   - uploadedAt:  String  - アップロード日時 (ISO8601)
//   - status:      String  - "uploaded" | "deleted"
//
// キャパシティ: PAY_PER_REQUEST (オンデマンド)
```

### 3.4 Lambda関数

| 関数名                 | ハンドラーファイル | メモリ | タイムアウト | 説明                             |
| ---------------------- | ------------------ | ------ | ------------ | -------------------------------- |
| ListFilesFunction      | listFiles.ts       | 256MB  | 30秒         | ファイル一覧取得                 |
| GetUploadUrlFunction   | getUploadUrl.ts    | 256MB  | 30秒         | S3 Pre-signed URL(PUT)発行       |
| RegisterFileFunction   | registerFile.ts    | 256MB  | 30秒         | アップロード完了後にDynamoDB登録 |
| GetDownloadUrlFunction | getDownloadUrl.ts  | 256MB  | 30秒         | S3 Pre-signed URL(GET)発行       |
| DeleteFileFunction     | deleteFile.ts      | 256MB  | 30秒         | ファイル削除(S3+DynamoDB)        |

#### Lambda共通設定

```typescript
// ランタイム: nodejs22.x
// 環境変数:
//   - STORAGE_BUCKET_NAME: ストレージS3バケット名
//   - DYNAMODB_TABLE_NAME: DynamoDBテーブル名
//   - PRESIGNED_URL_EXPIRES: 3600 (秒)
// IAMポリシー:
//   - S3: GetObject, PutObject, DeleteObject (ストレージバケットのみ)
//   - DynamoDB: GetItem, PutItem, UpdateItem, DeleteItem, Query, Scan
```

### 3.5 API Gateway

```typescript
// タイプ: REST API
// エンドポイントタイプ: REGIONAL
// CORS: 有効 (全Lambdaに適用)
// 認証: なし (必要に応じてCognito Authorizerを追加)
//
// ステージ: prod
// スロットリング:
//   - レートリミット: 1000 req/sec
//   - バーストリミット: 2000
```

#### APIエンドポイント一覧

| メソッド | パス                         | Lambda関数             | 説明                             |
| -------- | ---------------------------- | ---------------------- | -------------------------------- |
| GET      | /files                       | ListFilesFunction      | ファイル一覧取得                 |
| POST     | /files/upload-url            | GetUploadUrlFunction   | アップロード用Pre-signed URL取得 |
| POST     | /files/{fileId}/register     | RegisterFileFunction   | アップロード完了登録             |
| GET      | /files/{fileId}/download-url | GetDownloadUrlFunction | ダウンロード用Pre-signed URL取得 |
| DELETE   | /files/{fileId}              | DeleteFileFunction     | ファイル削除                     |

### 3.6 CloudFront

```typescript
// オリジン: フロントエンドS3バケット (OAC使用)
// デフォルトルートオブジェクト: index.html
// エラーページ設定:
//   - 403 → /index.html (SPAルーティング対応)
//   - 404 → /index.html
// キャッシュポリシー: CachingOptimized
// 価格クラス: PriceClass_100 (北米・欧州・アジア)
```

---

## 4. バックエンド設計 (Lambda)

### 4.1 型定義 (`backend/src/types/index.ts`)

```typescript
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
```

### 4.2 各Lambda実装方針

#### `listFiles.ts` (GET /files)

```
処理フロー:
1. DynamoDB Scan で status = "uploaded" のレコードを全件取得
2. uploadedAt の降順でソート
3. FileMetadata[] を返す

レスポンス:
  200: { files: FileMetadata[] }
  500: { message: "Internal Server Error" }
```

#### `getUploadUrl.ts` (POST /files/upload-url)

```
処理フロー:
1. リクエストボディから fileName, fileSize, contentType を取得
2. fileId = UUID v4 を生成
3. s3Key = `uploads/${fileId}/${fileName}` を生成
4. S3 putObject の Pre-signed URL を生成 (有効期限: 3600秒)
5. fileId, uploadUrl, s3Key を返す

レスポンス:
  200: { fileId, uploadUrl, s3Key }
  400: { message: "Bad Request" }
  500: { message: "Internal Server Error" }
```

#### `registerFile.ts` (POST /files/{fileId}/register)

```
処理フロー:
1. パスパラメータから fileId を取得
2. リクエストボディから fileName, fileSize, contentType, s3Key を取得
3. S3 headObject でアップロード済みを確認
4. DynamoDB に FileMetadata を PutItem
5. 登録したメタデータを返す

レスポンス:
  201: { file: FileMetadata }
  400: { message: "File not found in S3" }
  500: { message: "Internal Server Error" }
```

#### `getDownloadUrl.ts` (GET /files/{fileId}/download-url)

```
処理フロー:
1. パスパラメータから fileId を取得
2. DynamoDB GetItem でメタデータ取得
3. status が "deleted" ならば 404
4. S3 getObject の Pre-signed URL を生成 (有効期限: 3600秒)
5. downloadUrl を返す

レスポンス:
  200: { downloadUrl: string }
  404: { message: "File not found" }
  500: { message: "Internal Server Error" }
```

#### `deleteFile.ts` (DELETE /files/{fileId})

```
処理フロー:
1. パスパラメータから fileId を取得
2. DynamoDB GetItem でメタデータ取得
3. S3 deleteObject でファイル削除
4. DynamoDB UpdateItem で status を "deleted" に更新
5. 成功レスポンスを返す

レスポンス:
  200: { message: "Deleted successfully" }
  404: { message: "File not found" }
  500: { message: "Internal Server Error" }
```

### 4.3 S3サービス (`backend/src/services/s3Service.ts`)

```typescript
// 使用SDK: @aws-sdk/client-s3, @aws-sdk/s3-request-presigner
//
// 実装する関数:
//   - generateUploadPresignedUrl(s3Key, contentType, expiresIn): Promise<string>
//   - generateDownloadPresignedUrl(s3Key, expiresIn): Promise<string>
//   - checkObjectExists(s3Key): Promise<boolean>
//   - deleteObject(s3Key): Promise<void>
```

### 4.4 DynamoDBサービス (`backend/src/services/dynamoService.ts`)

```typescript
// 使用SDK: @aws-sdk/client-dynamodb, @aws-sdk/lib-dynamodb
//
// 実装する関数:
//   - putFileMetadata(metadata: FileMetadata): Promise<void>
//   - getFileMetadata(fileId: string): Promise<FileMetadata | null>
//   - listFileMetadata(): Promise<FileMetadata[]>
//   - updateFileStatus(fileId: string, status: string): Promise<void>
```

### 4.5 Lambdaレスポンスヘルパー

```typescript
// backend/src/utils/response.ts
// CORS対応のレスポンスオブジェクトを生成するヘルパー関数を実装すること

export const createResponse = (statusCode: number, body: unknown) => ({
  statusCode,
  headers: {
    "Content-Type": "application/json",
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Headers": "Content-Type",
    "Access-Control-Allow-Methods": "GET,POST,DELETE,OPTIONS",
  },
  body: JSON.stringify(body),
});
```

---

## 5. フロントエンド設計 (Vite + React)

### 5.1 型定義 (`frontend/src/types/index.ts`)

```typescript
export interface FileItem {
  fileId: string;
  fileName: string;
  fileSize: number;
  contentType: string;
  uploadedAt: string;
}

export interface UploadState {
  status: "idle" | "uploading" | "success" | "error";
  progress: number;
  error?: string;
}
```

### 5.2 API通信 (`frontend/src/api/fileApi.ts`)

```typescript
// ベースURL: 環境変数 VITE_API_BASE_URL から取得
//
// 実装する関数:
//   - fetchFiles(): Promise<FileItem[]>
//       GET /files
//
//   - uploadFile(file: File): Promise<void>
//       1. POST /files/upload-url でPre-signed URL取得
//       2. 取得したURLに直接PUTでファイルアップロード (axios/fetchで進捗取得)
//       3. POST /files/{fileId}/register でDynamoDB登録
//
//   - downloadFile(fileId: string, fileName: string): Promise<void>
//       1. GET /files/{fileId}/download-url でPre-signed URL取得
//       2. <a>タグでダウンロード開始
//
//   - deleteFile(fileId: string): Promise<void>
//       DELETE /files/{fileId}
```

### 5.3 コンポーネント

#### `App.tsx`

```
役割: ルートコンポーネント
- useFiles フックを呼び出し、状態とアクションをChildに渡す
- FileUpload コンポーネントと FileList コンポーネントを配置
```

#### `FileUpload.tsx`

```
Props:
  - onUpload: (file: File) => Promise<void>
  - uploadState: UploadState

UI:
  - ドラッグ&ドロップエリア
  - ファイル選択ボタン
  - アップロード進捗バー (uploading時)
  - エラーメッセージ表示
  - 対応拡張子の制限はなし (全ファイル対応)
  - 最大ファイルサイズ: 500MB
```

#### `FileList.tsx`

```
Props:
  - files: FileItem[]
  - isLoading: boolean
  - onDownload: (fileId: string, fileName: string) => void
  - onDelete: (fileId: string) => void

UI:
  - ファイル一覧テーブル (列: ファイル名, サイズ, アップロード日時, 操作)
  - ローディングスピナー
  - ファイルなし時の空状態表示
  - 削除確認ダイアログ
```

#### `FileItem.tsx`

```
Props:
  - file: FileItem
  - onDownload: () => void
  - onDelete: () => void

UI:
  - ファイルアイコン (MIMEタイプ別)
  - ファイル名
  - ファイルサイズ (人間が読みやすい形式: KB/MB)
  - アップロード日時
  - ダウンロードボタン
  - 削除ボタン
```

### 5.4 カスタムフック (`frontend/src/hooks/useFiles.ts`)

```typescript
// 管理する状態:
//   - files: FileItem[]
//   - isLoading: boolean
//   - uploadState: UploadState
//   - error: string | null
//
// 提供するアクション:
//   - loadFiles(): void          - ファイル一覧再取得
//   - handleUpload(file: File)   - アップロード処理
//   - handleDownload(fileId, fileName) - ダウンロード処理
//   - handleDelete(fileId)       - 削除処理
```

### 5.5 環境変数 (`frontend/.env.local`)

```
VITE_API_BASE_URL=https://<api-gateway-id>.execute-api.<region>.amazonaws.com/prod
```

### 5.6 `vite.config.ts`

```typescript
// 設定:
//   - base: "./" (S3静的ホスティング対応のための相対パス)
//   - build.outDir: "dist"
//   - ローカル開発時のプロキシ設定 (任意)
```

---

## 6. ファイルアップロードフロー

```
[フロントエンド]                [API Gateway + Lambda]         [AWS]
      |                                  |                        |
      |--POST /files/upload-url-------->|                        |
      |  {fileName, fileSize, mimeType} |                        |
      |                                  |--Generate UUID------->|
      |                                  |--S3 Pre-signed URL--->|
      |<--{fileId, uploadUrl, s3Key}----|                        |
      |                                  |                        |
      |--PUT {uploadUrl} (S3直接)------->|---------------------->| S3にファイル保存
      |  (ファイルバイナリ)               |                        |
      |<--200 OK------------------------|<------------------------|
      |                                  |                        |
      |--POST /files/{fileId}/register->|                        |
      |  {fileName, fileSize, ...}      |--DynamoDB PutItem----->|
      |<--201 {file: FileMetadata}------|<------------------------|
```

---

## 7. セキュリティ考慮事項

- **Pre-signed URL:** 有効期限1時間。URLが流出しても時間切れで無効になる
- **S3バケット:** パブリックアクセスブロック有効。直接アクセス不可
- **CORS:** CloudFrontドメインのみ許可（本番環境）
- **Lambda IAM:** 最小権限の原則。各Lambdaに必要なリソースのみアクセス許可
- **HTTPS:** CloudFront経由でHTTPS強制。HTTP→HTTPSリダイレクト設定
- **ファイルサイズ制限:** API Gatewayは10MBのペイロード制限あり。Pre-signed URLを使うことで大容量ファイルに対応

---

## 8. ローカル開発環境

### 8.1 フロントエンド起動

```bash
cd frontend
npm install
cp .env.example .env.local    # VITE_API_BASE_URLを設定
npm run dev
```

### 8.2 バックエンドビルド

```bash
cd backend
npm install
npm run build                   # tsc でdist/へコンパイル
```

### 8.3 CDKデプロイ

```bash
cd infra
npm install
npx cdk bootstrap               # 初回のみ
npx cdk deploy                  # スタック全体デプロイ

# デプロイ後の出力:
#   - ApiGatewayUrl: https://xxxx.execute-api.ap-northeast-1.amazonaws.com/prod
#   - CloudFrontUrl: https://xxxx.cloudfront.net
#   - FrontendBucketName: file-manager-frontend-xxxx
```

### 8.4 フロントエンドデプロイ

```bash
cd frontend
npm run build
aws s3 sync dist/ s3://<FrontendBucketName> --delete
aws cloudfront create-invalidation --distribution-id <ID> --paths "/*"
```

---

## 9. パッケージ依存関係

### フロントエンド (`frontend/package.json`)

```json
{
  "dependencies": {
    "react": "^18",
    "react-dom": "^18",
    "axios": "^1"
  },
  "devDependencies": {
    "@types/react": "^18",
    "@types/react-dom": "^18",
    "@vitejs/plugin-react": "^4",
    "typescript": "^5",
    "vite": "^5"
  }
}
```

### バックエンド (`backend/package.json`)

```json
{
  "dependencies": {
    "@aws-sdk/client-dynamodb": "^3",
    "@aws-sdk/client-s3": "^3",
    "@aws-sdk/lib-dynamodb": "^3",
    "@aws-sdk/s3-request-presigner": "^3",
    "uuid": "^9"
  },
  "devDependencies": {
    "@types/aws-lambda": "^8",
    "@types/uuid": "^9",
    "typescript": "^5",
    "esbuild": "^0.20"
  }
}
```

### インフラ (`infra/package.json`)

```json
{
  "dependencies": {
    "aws-cdk-lib": "^2",
    "constructs": "^10"
  },
  "devDependencies": {
    "aws-cdk": "^2",
    "typescript": "^5",
    "ts-node": "^10"
  }
}
```

---

## 10. 実装順序 (推奨)

1. `infra/` - CDKスタックを実装・デプロイしてAWSリソースを作成
2. `backend/` - Lambda関数を実装・ビルド・デプロイ
3. `frontend/` - React UIを実装・ビルド・S3へデプロイ
4. 動作確認: CloudFront URLにアクセスしてE2Eテスト

---

_以上が設計書の全内容です。各ディレクトリ・ファイル・型定義・フローに従って実装を進めてください。_
