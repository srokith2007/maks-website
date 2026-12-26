import {defineStorage} from '@aws-amplify/backend';
export const storage = defineStorage({name: 'maksMedia', access: allow => ({
  'media/*': [allow.groups(['ADMINS']).to(['read','write','delete'])],
})});
