/// <reference types="node" />
import {Amplify} from 'aws-amplify';
import {generateClient} from 'aws-amplify/data';
import {getAmplifyDataClientConfig} from '@aws-amplify/backend/function/runtime';
import {DynamoDBClient} from '@aws-sdk/client-dynamodb';
import {DynamoDBDocumentClient, UpdateCommand} from '@aws-sdk/lib-dynamodb';
import {createHash} from 'node:crypto';
import {env} from '$amplify/env/submit-admission';
import type {Schema} from '../../data/resource';

const {resourceConfig, libraryOptions} =
  await getAmplifyDataClientConfig(env);

Amplify.configure(resourceConfig, libraryOptions);

const client = generateClient<Schema>();

const db = DynamoDBDocumentClient.from(new DynamoDBClient({}));
const tableName = process.env.RATE_LIMIT_TABLE!;

const allowedGrades = [
  'Pre-KG', 'LKG', 'UKG',
  ...Array.from({length: 12}, (_, i) => `Grade ${i + 1}`)
];

const allowedBoards = [
  'Tamil Nadu State Board', 'CBSE', 'ICSE', 'Other'
];

function clean(value: unknown, max: number): string {
  if (typeof value !== 'string') return '';

  const cleaned = value.trim();

  if (cleaned.length > max) {
    throw new Error('One or more fields exceed the allowed length.');
  }

  return cleaned;
}

async function checkRateLimit(ip: string) {
  const now = Date.now();
  const windowMs = 10 * 60 * 1000;
  const windowStart = Math.floor(now / windowMs) * windowMs;

  const id = createHash('sha256')
    .update(ip)
    .digest('hex') + `#${windowStart}`;

  try {
    await db.send(new UpdateCommand({
      TableName: tableName,
      Key: {id},
      UpdateExpression:
        'SET expiresAt = if_not_exists(expiresAt, :expiry) ADD requestCount :one',
      ConditionExpression:
        'attribute_not_exists(requestCount) OR requestCount < :limit',
      ExpressionAttributeValues: {
        ':expiry': Math.floor((windowStart + windowMs + 3600000) / 1000),
        ':one': 1,
        ':limit': 5
      }
    }));
  } catch (error: any) {
    if (error.name === 'ConditionalCheckFailedException') {
      throw new Error('Too many enquiries. Please try again after 10 minutes.');
    }
    throw error;
  }
}

export const handler: Schema['submitAdmission']['functionHandler'] =
  async (event) => {
    const identity = event.identity as any;
    const sourceIp = identity?.sourceIp;
    const sourceIps = identity?.sourceIps;
    const ip = Array.isArray(sourceIps)
      ? sourceIps[sourceIps.length - 1]
      : typeof sourceIp === 'string'
        ? sourceIp
        : typeof sourceIps === 'string'
          ? sourceIps
          : undefined;

    if (typeof ip !== 'string' || !ip) {
      throw new Error('Unable to verify your request. Please try again.');
    }

    await checkRateLimit(ip);

    const args = event.arguments;

    const studentName = clean(args.studentName, 60);
    const parentPhone = clean(args.parentPhone, 10);
    const studentClass = clean(args.studentClass, 20);
    const board = clean(args.board, 40);
    const course = clean(args.course, 60);
    const message = clean(args.message, 500);

    if (
      studentName.length < 2 ||
      !/^[\p{L}\p{M} .'-]+$/u.test(studentName)
    ) {
      throw new Error('Please enter a valid student name.');
    }

    if (!/^[6-9]\d{9}$/.test(parentPhone)) {
      throw new Error('Please enter a valid Indian mobile number.');
    }

    if (!allowedGrades.includes(studentClass)) {
      throw new Error('Please select a valid student grade.');
    }

    if (!allowedBoards.includes(board)) {
      throw new Error('Please select a valid school board.');
    }

    if (/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/.test(message)) {
      throw new Error('The message contains invalid characters.');
    }

    const {data, errors} =
      await client.models.AdmissionEnquiries.create({
        studentName,
        parentPhone,
        studentClass,
        board,
        course: course || undefined,
        message: message || undefined
      });

    if (errors?.length || !data) {
      throw new Error('Could not save your enquiry. Please try again.');
    }

    return {
      id: data.id,
      success: true
    };
  };
