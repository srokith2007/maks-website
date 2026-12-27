
import {defineFunction} from '@aws-amplify/backend';

export const submitAdmission = defineFunction({
  name: 'submit-admission',
  resourceGroupName: 'data'
});
