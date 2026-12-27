
import {a, defineData, type ClientSchema} from '@aws-amplify/backend';
import {submitAdmission} from '../functions/submit-admission/resource';

const rules = (allow: any) => [
  allow.guest().to(['read']),
  allow.group('ADMINS')
];

const schema = a.schema({

  AdmissionSubmissionResult: a.customType({
    id: a.id().required(),
    success: a.boolean().required()
  }),

  MediaGallery: a.model({
    path: a.string().required(),
    type: a.enum(['image', 'video']),
    caption: a.string()
  }).authorization(rules),

  Achievements: a.model({
    name: a.string().required(),
    className: a.string(),
    score: a.string(),
    title: a.string(),
    photoPath: a.string()
  }).authorization(rules),

  Courses: a.model({
    name: a.string().required(),
    group: a.string(),
    classes: a.string(),
    subjects: a.string(),
    description: a.string(),
    fee: a.string()
  }).authorization(rules),

  WebsiteContent: a.model({
    key: a.string().required(),
    name: a.string(),
    tagline: a.string(),
    history: a.string(),
    mission: a.string(),
    vision: a.string(),
    homepageHighlights: a.string(),
    address: a.string(),
    phone: a.string(),
    whatsapp: a.string(),
    email: a.string(),
    openingHours: a.string(),
    mapUrl: a.string(),
    socialLinks: a.string()
  }).authorization(rules),

  AdmissionEnquiries: a.model({
    studentName: a.string().required(),
    parentPhone: a.string().required(),
    studentClass: a.string().required(),
    board: a.string().required(),
    course: a.string(),
    message: a.string()
  }),

  AdmissionEnquiryStatuses: a.model({
    enquiryId: a.string().required(),
    status: a.enum(['PENDING', 'CONTACTED'])
  }).authorization(allow => [
    allow.group('ADMINS')
  ]),

  submitAdmission: a
    .mutation()
    .arguments({
      studentName: a.string().required(),
      parentPhone: a.string().required(),
      studentClass: a.string().required(),
      board: a.string().required(),
      course: a.string(),
      message: a.string()
    })
    .returns(a.ref('AdmissionSubmissionResult'))
    .authorization(allow => [allow.guest()])
    .handler(a.handler.function(submitAdmission))

}).authorization(allow => [
  allow.group('ADMINS'),
  allow.resource(submitAdmission).to(['mutate'])
]);

export type Schema = ClientSchema<typeof schema>;

export const data = defineData({
  schema,
  authorizationModes: {
    defaultAuthorizationMode: 'userPool'
  }
});
