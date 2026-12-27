
import {defineBackend} from '@aws-amplify/backend';
import {Stack, RemovalPolicy} from 'aws-cdk-lib';
import {Table, AttributeType, BillingMode} from 'aws-cdk-lib/aws-dynamodb';
import {Distribution, ViewerProtocolPolicy, ResponseHeadersPolicy} from 'aws-cdk-lib/aws-cloudfront';
import {S3BucketOrigin} from 'aws-cdk-lib/aws-cloudfront-origins';
import {PolicyStatement, Effect, AnyPrincipal} from 'aws-cdk-lib/aws-iam';
import {CfnFunction} from 'aws-cdk-lib/aws-lambda';

import {auth} from './auth/resource';
import {data} from './data/resource';
import {storage} from './storage/resource';
import {submitAdmission} from './functions/submit-admission/resource';

const backend = defineBackend({
  auth,
  data,
  storage,
  submitAdmission
});

backend.auth.resources.cfnResources.cfnUserPool.adminCreateUserConfig = {
  allowAdminCreateUserOnly: true
};

const bucket = backend.storage.resources.bucket;

const rateLimitTable = new Table(Stack.of(bucket), 'AdmissionRateLimitTable', {
  partitionKey: {
    name: 'id',
    type: AttributeType.STRING
  },
  billingMode: BillingMode.PAY_PER_REQUEST,
  timeToLiveAttribute: 'expiresAt',
  removalPolicy: RemovalPolicy.RETAIN
});

const lambdaResource =
  backend.submitAdmission.resources.lambda.node.defaultChild as CfnFunction;

lambdaResource.addPropertyOverride(
  'Environment.Variables.RATE_LIMIT_TABLE',
  rateLimitTable.tableName
);

rateLimitTable.grantReadWriteData(
  backend.submitAdmission.resources.lambda
);

const cdn = new Distribution(Stack.of(bucket), 'MediaCdn', {
  defaultBehavior: {
    origin: S3BucketOrigin.withOriginAccessControl(bucket),
    viewerProtocolPolicy: ViewerProtocolPolicy.REDIRECT_TO_HTTPS,
    responseHeadersPolicy: ResponseHeadersPolicy.SECURITY_HEADERS,
  }
});

bucket.addToResourcePolicy(new PolicyStatement({
  effect: Effect.DENY,
  principals: [new AnyPrincipal()],
  actions: ['s3:PutObject'],
  notResources: ['jpg', 'png', 'webp', 'mp4'].map(
    extension => bucket.arnForObjects(`media/*.${extension}`)
  ),
}));

backend.addOutput({
  custom: {
    mediaUrl: `https://${cdn.distributionDomainName}`
  }
});
