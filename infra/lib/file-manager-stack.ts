import * as cdk from "aws-cdk-lib";
import { Construct } from "constructs";
import * as s3 from "aws-cdk-lib/aws-s3";
import * as dynamodb from "aws-cdk-lib/aws-dynamodb";
import * as lambda from "aws-cdk-lib/aws-lambda";
import * as apigateway from "aws-cdk-lib/aws-apigateway";
// TODO: CloudFrontは一時的にコメントアウト（アカウント認証後に有効化する）
// import * as cloudfront from "aws-cdk-lib/aws-cloudfront";
// import * as origins from "aws-cdk-lib/aws-cloudfront-origins";
import * as path from "path";

export class FileManagerStack extends cdk.Stack {
  constructor(scope: Construct, id: string, props?: cdk.StackProps) {
    super(scope, id, props);

    // ── S3: フロントエンドホスティング用 ──────────────────────────────
    const frontendBucket = new s3.Bucket(this, "FrontendBucket", {
      blockPublicAccess: s3.BlockPublicAccess.BLOCK_ALL,
      removalPolicy: cdk.RemovalPolicy.DESTROY,
      autoDeleteObjects: true,
    });

    // ── CloudFront ────────────────────────────────────────────────────
    // TODO: アカウント認証後にコメントアウトを解除する
    // const oai = new cloudfront.OriginAccessIdentity(this, "OAI");
    // frontendBucket.grantRead(oai);
    // const distribution = new cloudfront.Distribution(this, "Distribution", {
    //   defaultBehavior: {
    //     origin: new origins.S3Origin(frontendBucket, {
    //       originAccessIdentity: oai,
    //     }),
    //     viewerProtocolPolicy: cloudfront.ViewerProtocolPolicy.REDIRECT_TO_HTTPS,
    //     cachePolicy: cloudfront.CachePolicy.CACHING_OPTIMIZED,
    //   },
    //   defaultRootObject: "index.html",
    //   errorResponses: [
    //     { httpStatus: 403, responseHttpStatus: 200, responsePagePath: "/index.html" },
    //     { httpStatus: 404, responseHttpStatus: 200, responsePagePath: "/index.html" },
    //   ],
    //   priceClass: cloudfront.PriceClass.PRICE_CLASS_100,
    // });

    // ── S3: ファイルストレージ用 ──────────────────────────────────────
    const storageBucket = new s3.Bucket(this, "StorageBucket", {
      blockPublicAccess: s3.BlockPublicAccess.BLOCK_ALL,
      versioned: true,
      encryption: s3.BucketEncryption.S3_MANAGED,
      removalPolicy: cdk.RemovalPolicy.RETAIN,
      cors: [
        {
          // TODO: CloudFront有効化後は distribution.distributionDomainName に戻す
          allowedOrigins: ["*"],
          allowedMethods: [
            s3.HttpMethods.GET,
            s3.HttpMethods.PUT,
            s3.HttpMethods.HEAD,
          ],
          allowedHeaders: ["*"],
          maxAge: 3000,
        },
      ],
    });

    // ── DynamoDB ──────────────────────────────────────────────────────
    const table = new dynamodb.Table(this, "FileMetadataTable", {
      tableName: "FileMetadata",
      partitionKey: { name: "fileId", type: dynamodb.AttributeType.STRING },
      billingMode: dynamodb.BillingMode.PAY_PER_REQUEST,
      removalPolicy: cdk.RemovalPolicy.DESTROY,
    });

    table.addGlobalSecondaryIndex({
      indexName: "uploadedAt-index",
      partitionKey: {
        name: "uploadedAt",
        type: dynamodb.AttributeType.STRING,
      },
    });

    // ── Lambda 共通設定 ───────────────────────────────────────────────
    const lambdaEnv = {
      STORAGE_BUCKET_NAME: storageBucket.bucketName,
      DYNAMODB_TABLE_NAME: table.tableName,
      PRESIGNED_URL_EXPIRES: "3600",
    };

    const handlerDir = path.join(__dirname, "../../backend/dist/handlers");

    const createLambda = (id: string, handlerFile: string) =>
      new lambda.Function(this, id, {
        runtime: lambda.Runtime.NODEJS_22_X,
        memorySize: 256,
        timeout: cdk.Duration.seconds(30),
        environment: lambdaEnv,
        code: lambda.Code.fromAsset(handlerDir),
        handler: `${handlerFile}.handler`,
      });

    const listFilesFunction = createLambda("ListFilesFunction", "listFiles");
    const getUploadUrlFunction = createLambda("GetUploadUrlFunction", "getUploadUrl");
    const registerFileFunction = createLambda("RegisterFileFunction", "registerFile");
    const getDownloadUrlFunction = createLambda("GetDownloadUrlFunction", "getDownloadUrl");
    const deleteFileFunction = createLambda("DeleteFileFunction", "deleteFile");

    // ── IAM 権限付与 ──────────────────────────────────────────────────
    storageBucket.grantPut(getUploadUrlFunction);
    storageBucket.grantRead(registerFileFunction);
    storageBucket.grantRead(getDownloadUrlFunction);
    storageBucket.grantRead(deleteFileFunction);
    storageBucket.grantDelete(deleteFileFunction);

    table.grantReadData(listFilesFunction);
    table.grantReadWriteData(registerFileFunction);
    table.grantReadData(getDownloadUrlFunction);
    table.grantReadWriteData(deleteFileFunction);

    // ── API Gateway ───────────────────────────────────────────────────
    const api = new apigateway.RestApi(this, "FileManagerApi", {
      restApiName: "FileManagerApi",
      endpointTypes: [apigateway.EndpointType.REGIONAL],
      defaultCorsPreflightOptions: {
        allowOrigins: apigateway.Cors.ALL_ORIGINS,
        allowMethods: apigateway.Cors.ALL_METHODS,
        allowHeaders: ["Content-Type", "Authorization"],
      },
      deployOptions: {
        stageName: "prod",
        throttlingRateLimit: 1000,
        throttlingBurstLimit: 2000,
      },
    });

    const files = api.root.addResource("files");
    const uploadUrl = files.addResource("upload-url");
    const fileId = files.addResource("{fileId}");
    const register = fileId.addResource("register");
    const downloadUrl = fileId.addResource("download-url");

    files.addMethod("GET", new apigateway.LambdaIntegration(listFilesFunction));
    uploadUrl.addMethod("POST", new apigateway.LambdaIntegration(getUploadUrlFunction));
    register.addMethod("POST", new apigateway.LambdaIntegration(registerFileFunction));
    downloadUrl.addMethod("GET", new apigateway.LambdaIntegration(getDownloadUrlFunction));
    fileId.addMethod("DELETE", new apigateway.LambdaIntegration(deleteFileFunction));

    // ── Outputs ───────────────────────────────────────────────────────
    new cdk.CfnOutput(this, "ApiGatewayUrl", {
      value: api.url,
      description: "API Gateway URL",
    });

    // TODO: CloudFront有効化後にコメントアウトを解除する
    // new cdk.CfnOutput(this, "CloudFrontUrl", {
    //   value: `https://${distribution.distributionDomainName}`,
    //   description: "CloudFront URL",
    // });

    new cdk.CfnOutput(this, "FrontendBucketName", {
      value: frontendBucket.bucketName,
      description: "Frontend S3 Bucket Name",
    });
  }
}
