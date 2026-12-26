import {defineBackend} from '@aws-amplify/backend';
import {Stack} from 'aws-cdk-lib';
import {Distribution, ViewerProtocolPolicy, ResponseHeadersPolicy} from 'aws-cdk-lib/aws-cloudfront';
import {S3BucketOrigin} from 'aws-cdk-lib/aws-cloudfront-origins';
import {PolicyStatement, Effect, AnyPrincipal} from 'aws-cdk-lib/aws-iam';
import {auth} from './auth/resource';
import {data} from './data/resource';
import {storage} from './storage/resource';
const backend = defineBackend({auth, data, storage});
backend.auth.resources.cfnResources.cfnUserPool.adminCreateUserConfig = {allowAdminCreateUserOnly: true};

const bucket = backend.storage.resources.bucket;
const cdn = new Distribution(Stack.of(bucket), 'MediaCdn', {defaultBehavior: {
  origin: S3BucketOrigin.withOriginAccessControl(bucket),
  viewerProtocolPolicy: ViewerProtocolPolicy.REDIRECT_TO_HTTPS,
  responseHeadersPolicy: ResponseHeadersPolicy.SECURITY_HEADERS,
}});
// Only these file extensions can be written.
bucket.addToResourcePolicy(new PolicyStatement({
  effect: Effect.DENY, principals: [new AnyPrincipal()], actions: ['s3:PutObject'],
  notResources: ['jpg','png','webp','mp4'].map(e => bucket.arnForObjects(`media/*.${e}`)),
}));
backend.addOutput({custom: {mediaUrl: `https://${cdn.distributionDomainName}`}});
