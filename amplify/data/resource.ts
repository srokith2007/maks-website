import {a, defineData, type ClientSchema} from '@aws-amplify/backend';
const rules = (allow: any) => [allow.guest().to(['read']), allow.group('ADMINS')];
const schema = a.schema({
  MediaGallery: a.model({path: a.string().required(), type: a.enum(['image','video']), caption: a.string()}).authorization(rules),
  Achievements: a.model({name: a.string().required(), className: a.string(), score: a.string(), title: a.string(), photoPath: a.string()}).authorization(rules),
  Courses: a.model({name: a.string().required(), group: a.string(), description: a.string(), fee: a.string()}).authorization(rules),
});
export type Schema = ClientSchema<typeof schema>;
export const data = defineData({schema, authorizationModes: {defaultAuthorizationMode: 'userPool'}});
