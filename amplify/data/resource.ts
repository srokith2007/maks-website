
import {a, defineData, type ClientSchema} from '@aws-amplify/backend';

const rules = (allow: any) => [
  allow.guest().to(['read']),
  allow.group('ADMINS')
];


const schema = a.schema({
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
    message: a.string(),
    status: a.enum(['PENDING', 'CONTACTED'])
  }).authorization(allow => [
    allow.guest().to(['create']),
    allow.group('ADMINS')
  ])
});


export type Schema = ClientSchema<typeof schema>;

export const data = defineData({
  schema,
  authorizationModes: {
    defaultAuthorizationMode: 'userPool'
  }
});
