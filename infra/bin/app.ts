import * as cdk from "aws-cdk-lib";
import { FileManagerStack } from "../lib/file-manager-stack";

const app = new cdk.App();

new FileManagerStack(app, "FileManagerStack", {
  env: {
    account: process.env.CDK_DEFAULT_ACCOUNT,
    region: process.env.CDK_DEFAULT_REGION ?? "ap-northeast-1",
  },
});
